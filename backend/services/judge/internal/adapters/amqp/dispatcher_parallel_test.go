package amqp

import (
	"context"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/rabbitmq/amqp091-go"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/evalbundle"
	"github.com/stjosephsplacements/AetherCode/services/judge/internal/dispatcher"
)

// oneUnitStore gives every job a single unit whose source is the job id, and reports which jobs finish.
type oneUnitStore struct{ completed chan string }

func (oneUnitStore) FetchQueuedJob(_ context.Context, jobID string) (*dispatcher.DispatchJob, error) {
	return &dispatcher.DispatchJob{ID: jobID, Units: []dispatcher.DispatchUnit{{ID: jobID, SourceCode: jobID, Language: "python3"}}}, nil
}
func (oneUnitStore) RecordToken(context.Context, string, string) error { return nil }
func (oneUnitStore) RecordVerdict(context.Context, string, dispatcher.UnitVerdict, *evalbundle.UnitOutput) error {
	return nil
}
func (store oneUnitStore) MarkJobComplete(_ context.Context, jobID string) error {
	store.completed <- jobID
	return nil
}
func (oneUnitStore) FetchIncompleteTokens(context.Context) ([]dispatcher.PendingUnit, error) {
	return nil, nil
}

// silentEngine never answers for one job, like an engine that drops a verdict stream; it accepts every other job.
type silentEngine struct{ silent string }

func (engine silentEngine) Submit(ctx context.Context, request dispatcher.UnitRequest) (string, error) {
	if request.SourceCode == engine.silent {
		<-ctx.Done()
		return "", ctx.Err()
	}
	return request.SourceCode, nil
}
func (silentEngine) Poll(context.Context, string) (*dispatcher.UnitVerdict, error) {
	return &dispatcher.UnitVerdict{Status: "accepted"}, nil
}

type lockedAck struct {
	mu   sync.Mutex
	seen recordingAck
}

func (a *lockedAck) Ack(tag uint64, multiple bool) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.seen.Ack(tag, multiple)
}
func (a *lockedAck) Nack(tag uint64, multiple, requeue bool) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.seen.Nack(tag, multiple, requeue)
}
func (a *lockedAck) Reject(uint64, bool) error { return nil }

func TestASilentJobDoesNotHoldUpTheJobsBehindIt(t *testing.T) {
	t.Parallel()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	stuck, second, third := uuid.NewString(), uuid.NewString(), uuid.NewString()
	store := oneUnitStore{completed: make(chan string, 3)}
	worker, err := dispatcher.NewWorker(store, silentEngine{silent: stuck},
		dispatcher.Runtime{Enabled: true, PollIntervalMS: 1, MaxPollAttempts: 1, JobTimeoutSeconds: 60}, logger)
	if err != nil {
		t.Fatal(err)
	}
	consumer := &Consumer{worker: worker, tracker: failingTracker{}, concurrency: 2, logger: logger}
	ack := &lockedAck{}
	deliveries := make(chan amqp091.Delivery, 3)
	for _, jobID := range []string{stuck, second, third} {
		deliveries <- amqp091.Delivery{Acknowledger: ack, Body: []byte(pointer(t, uuid.NewString(), jobID))}
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var running sync.WaitGroup
	stopped := make(chan struct{})
	go func() {
		defer close(stopped)
		_ = consumer.consume(ctx, deliveries, make(chan error), &running)
	}()

	finished := map[string]bool{}
	for range 2 {
		select {
		case jobID := <-store.completed:
			finished[jobID] = true
		case <-time.After(5 * time.Second):
			t.Fatalf("finished %d of the 2 jobs behind the silent one", len(finished))
		}
	}
	if !finished[second] || !finished[third] {
		t.Fatalf("finished = %v, want the two answered jobs", finished)
	}

	// Shutting down hands the unfinished job back to the queue before the consumer's connection closes.
	cancel()
	<-stopped
	running.Wait()
	ack.mu.Lock()
	defer ack.mu.Unlock()
	if ack.seen.acks != 2 || ack.seen.requeues != 1 {
		t.Fatalf("acks=%d requeues=%d, want 2 acks and the silent job requeued", ack.seen.acks, ack.seen.requeues)
	}
}
