package amqp

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rabbitmq/amqp091-go"
	"github.com/stjosephsplacements/AetherCode/services/judge/internal/app"
	"github.com/stjosephsplacements/AetherCode/services/judge/internal/dispatcher"
)

const consumerTag = "judge-dispatcher"

// Consumer reads admission pointers from the judge admission queue and
// dispatches each job through the Worker, up to concurrency jobs at once. It
// reconnects automatically after connection failures.
type Consumer struct {
	url         string
	worker      *dispatcher.Worker
	tracker     AdmissionTracker
	concurrency int
	logger      *slog.Logger
}

// requeuePause is how long a pointer waits before going back to the queue when it could not be marked consumed.
const requeuePause = time.Second

// retryPauseStep and maxRetryPause space out a job that keeps failing.
const (
	retryPauseStep = 500 * time.Millisecond
	maxRetryPause  = 30 * time.Second
)

// retryPause is how long a failed job waits before going back to the queue. The first failure is retried at once;
// after that the wait grows with the broker's redelivery count, so a job that cannot succeed does not spin through
// the queue and the engine as fast as they answer.
func retryPause(headers amqp091.Table) time.Duration {
	count, _ := headers["x-delivery-count"].(int64)
	if count <= 0 {
		return 0
	}
	return time.Duration(min(count, int64(maxRetryPause/retryPauseStep))) * retryPauseStep
}

// AdmissionTracker records that a consumer handled an admission pointer.
type AdmissionTracker interface {
	MarkAdmissionConsumed(ctx context.Context, eventID string) error
}

// NewConsumer validates configuration and creates a Consumer. The rawURL must
// be the same JUDGE_RABBITMQ_URL used by the admission publisher so that the
// consumer reads from the same quorum queue.
func NewConsumer(rawURL string, worker *dispatcher.Worker, tracker AdmissionTracker, concurrency int, logger *slog.Logger) (*Consumer, error) {
	if worker == nil {
		return nil, fmt.Errorf("dispatcher consumer worker is required")
	}
	if logger == nil {
		return nil, fmt.Errorf("dispatcher consumer logger is required")
	}
	parsed, err := url.Parse(strings.TrimSpace(rawURL))
	if err != nil || (parsed.Scheme != "amqp" && parsed.Scheme != "amqps") || parsed.Host == "" {
		return nil, fmt.Errorf("JUDGE_RABBITMQ_URL must be a valid amqp or amqps URL")
	}
	if tracker == nil {
		return nil, fmt.Errorf("dispatcher consumer admission tracker is required")
	}
	if concurrency < 1 {
		return nil, fmt.Errorf("dispatcher consumer concurrency must be at least 1")
	}
	return &Consumer{url: parsed.String(), worker: worker, tracker: tracker, concurrency: concurrency, logger: logger}, nil
}

// Start connects to RabbitMQ and dispatches admission messages until ctx is
// cancelled. It reconnects automatically on transient connection failures.
// The returned error is always ctx.Err() on a clean shutdown.
func (c *Consumer) Start(ctx context.Context) error {
	for ctx.Err() == nil {
		if err := c.runConnection(ctx); err != nil && ctx.Err() == nil {
			c.logger.Error("dispatcher consumer connection failed, reconnecting", "error", err)
		}
		waitForRetry(ctx, time.Second)
	}
	return ctx.Err()
}

func (c *Consumer) runConnection(ctx context.Context) error {
	conn, err := amqp091.Dial(c.url)
	if err != nil {
		return fmt.Errorf("dial RabbitMQ: %w", err)
	}
	defer func() { _ = conn.Close() }()

	ch, err := conn.Channel()
	if err != nil {
		return fmt.Errorf("open RabbitMQ channel: %w", err)
	}
	defer func() { _ = ch.Close() }()

	if _, err := ch.QueueDeclare(admissionQueue, true, false, false, false, amqp091.Table{
		"x-queue-type": "quorum",
	}); err != nil {
		return fmt.Errorf("declare judge admission quorum queue: %w", err)
	}

	// Hold only what is being worked on: a pointer waiting here behind a slow job could not be
	// taken by another replica. This also bounds the jobs in flight, one per unacknowledged pointer.
	if err := ch.Qos(c.concurrency, 0, false); err != nil {
		return fmt.Errorf("set dispatcher prefetch: %w", err)
	}
	deliveries, err := ch.Consume(admissionQueue, consumerTag, false, false, false, false, nil)
	if err != nil {
		return fmt.Errorf("register dispatcher consumer: %w", err)
	}

	closeCh := conn.NotifyClose(make(chan *amqp091.Error, 1))
	// A job can run for many seconds. The connection watcher cancels it when the broker goes
	// away, so the loop reconnects instead of waiting on work whose acknowledgement is lost.
	jobCtx, cancelJobs := context.WithCancel(ctx)
	// Deferred calls run last first: cancel the jobs, wait for them to hand their pointers back, then close.
	var running sync.WaitGroup
	defer running.Wait()
	defer cancelJobs()
	connErr := make(chan error, 1)
	go func() {
		select {
		case amqpErr, open := <-closeCh:
			if !open || amqpErr == nil {
				connErr <- fmt.Errorf("AMQP connection closed unexpectedly")
			} else {
				connErr <- fmt.Errorf("AMQP connection error: %w", amqpErr)
			}
			cancelJobs()
		case <-jobCtx.Done():
		}
	}()

	return c.consume(jobCtx, deliveries, connErr, &running)
}

// consume starts each delivery on its own goroutine, so a slow job does not hold up the ones behind it. The broker's
// prefetch limit is what bounds how many run at once. It returns when ctx ends or the connection fails.
func (c *Consumer) consume(ctx context.Context, deliveries <-chan amqp091.Delivery, connErr <-chan error, running *sync.WaitGroup) error {
	for {
		select {
		case <-ctx.Done():
			// The watcher cancels ctx right after reporting a lost connection; prefer that report.
			select {
			case err := <-connErr:
				return err
			default:
				return ctx.Err()
			}
		case err := <-connErr:
			return err
		case delivery, open := <-deliveries:
			if !open {
				return fmt.Errorf("AMQP delivery channel closed")
			}
			running.Add(1)
			go func() {
				defer running.Done()
				c.handleDelivery(ctx, delivery)
			}()
		}
	}
}

type admissionPointer struct {
	EventID string `json:"event_id"`
	JobID   string `json:"job_id"`
}

func (c *Consumer) handleDelivery(ctx context.Context, delivery amqp091.Delivery) {
	var msg admissionPointer
	if err := json.Unmarshal(delivery.Body, &msg); err != nil {
		c.logger.Error("dispatcher: malformed admission pointer, discarding", "error", err)
		// Non-recoverable message format error: do not requeue.
		_ = delivery.Nack(false, false)
		return
	}
	if strings.TrimSpace(msg.JobID) == "" {
		c.logger.Error("dispatcher: admission pointer missing job_id, discarding")
		_ = delivery.Nack(false, false)
		return
	}

	// Handing the pointer to this worker is the durable hand-off: from here the broker redelivers it if this consumer
	// dies before acknowledging, so the publisher's stale sweep must not publish it again while the job runs. Nothing
	// claims the job itself, so a pointer that could not be marked is not dispatched at all: it goes back to the queue
	// (after a pause, so a database outage does not spin) and is retried once the mark can be written.
	if _, err := uuid.Parse(msg.EventID); err != nil {
		c.logger.Error("dispatcher: admission pointer has no valid event_id, discarding", "job_id", msg.JobID)
		_ = delivery.Nack(false, false)
		return
	}
	markCtx, markCancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	markErr := c.tracker.MarkAdmissionConsumed(markCtx, msg.EventID)
	markCancel()
	if errors.Is(markErr, app.ErrAdmissionUnknown) {
		c.logger.Error("dispatcher: admission pointer has no outbox row, discarding", "job_id", msg.JobID)
		_ = delivery.Nack(false, false)
		return
	}
	if markErr != nil {
		c.logger.Warn("dispatcher: could not record the admission as consumed, requeuing without dispatch", "job_id", msg.JobID, "error", markErr)
		select {
		case <-ctx.Done():
		case <-time.After(requeuePause):
		}
		_ = delivery.Nack(false, true)
		return
	}

	jobCtx, cancel := context.WithTimeout(ctx, c.worker.JobTimeout())
	defer cancel()
	if err := c.worker.DispatchJob(jobCtx, msg.JobID); err != nil {
		pause := retryPause(delivery.Headers)
		c.logger.Error("dispatcher: job dispatch failed, requeuing", "job_id", msg.JobID, "error", err, "retry_in", pause)
		select {
		case <-ctx.Done():
		case <-time.After(pause):
		}
		_ = delivery.Nack(false, true)
		return
	}

	_ = delivery.Ack(false)
}
