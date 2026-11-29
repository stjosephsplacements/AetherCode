package judgedispatch

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"
)

// DispatchStore is deliberately smaller than the PostgreSQL adapter so the
// claim/submit/mark sequence can be unit tested without Judge or a database.
type DispatchStore interface {
	Claim(context.Context, uint32, uint32) ([]Claim, error)
	MarkDispatched(context.Context, Claim, string) error
	MarkFailed(context.Context, Claim, string) error
	Ping(context.Context) error
}

// Worker moves queued evaluation requests into Judge. Retries need no loop of
// their own: a request whose submission failed keeps its lease, and the claim
// routine hands it out again when the lease (doubling per attempt, capped at
// five minutes) lapses.
type Worker struct {
	client   Client
	store    DispatchStore
	runtime  Runtime
	logger   *slog.Logger
	mu       sync.RWMutex
	lastGood time.Time
}

func NewWorker(client Client, store DispatchStore, runtime Runtime, logger *slog.Logger) (*Worker, error) {
	if client == nil || store == nil || logger == nil || !runtime.Enabled {
		return nil, fmt.Errorf("enabled Judge dispatch client, store, runtime, and logger are required")
	}
	return &Worker{client: client, store: store, runtime: runtime, logger: logger}, nil
}

// ProcessOnce claims one batch and dispatches it. Only a failed claim is an
// error: a single request's trouble must not hold up the rest of the batch, so
// it is logged and left to its lease.
func (worker *Worker) ProcessOnce(contextValue context.Context) error {
	_, err := worker.cycle(contextValue)
	return err
}

// cycle is ProcessOnce that also reports whether more work is probably waiting:
// the batch was full and every request in it went through. After a failure the
// worker waits for the next tick, so a Judge outage does not claim the whole
// queue and push every request onto a long lease.
func (worker *Worker) cycle(contextValue context.Context) (bool, error) {
	claims, err := worker.store.Claim(contextValue, worker.runtime.BatchSize, worker.runtime.LeaseSeconds)
	if err != nil {
		return false, err
	}
	// A long batch against a slow Judge is still progress: readiness follows the claim and each hand-off.
	worker.progressed()
	var failed atomic.Bool
	var running sync.WaitGroup
	slots := make(chan struct{}, max(1, worker.runtime.Concurrency))
	for _, claim := range claims {
		slots <- struct{}{}
		running.Add(1)
		go func() {
			defer running.Done()
			defer func() { <-slots }()
			if err := worker.dispatch(contextValue, claim); err != nil {
				failed.Store(true)
				worker.logger.Error("Judge dispatch will retry", "kind", claim.Kind.String(), "id", claim.ID, "error", err)
				return
			}
			worker.progressed()
		}()
	}
	running.Wait()
	worker.progressed()
	return len(claims) >= int(worker.runtime.BatchSize) && !failed.Load(), nil
}

func (worker *Worker) progressed() {
	worker.mu.Lock()
	defer worker.mu.Unlock()
	worker.lastGood = time.Now().UTC()
}

func (worker *Worker) dispatch(contextValue context.Context, claim Claim) error {
	request, err := buildRequest(claim)
	if errors.Is(err, errNotExecutable) {
		worker.logger.Error("claim cannot be executed", "kind", claim.Kind.String(), "id", claim.ID, "error", err)
		return worker.store.MarkFailed(contextValue, claim, failureNotExecutable)
	}
	if err != nil {
		return err
	}
	jobID, err := worker.client.Submit(contextValue, request)
	var permanent *PermanentError
	if errors.As(err, &permanent) {
		worker.logger.Error("Judge rejected a claim", "kind", claim.Kind.String(), "id", claim.ID, "error", err)
		return worker.store.MarkFailed(contextValue, claim, failureJudgeRejected)
	}
	if err != nil {
		return err
	}
	return worker.store.MarkDispatched(contextValue, claim, jobID)
}

func (worker *Worker) Run(contextValue context.Context) {
	ticker := time.NewTicker(worker.runtime.PollInterval)
	defer ticker.Stop()
	for {
		more, err := worker.cycle(contextValue)
		if err != nil && contextValue.Err() == nil {
			worker.logger.Error("Judge dispatch claim failed", "error", err)
		}
		if more && contextValue.Err() == nil {
			continue
		}
		select {
		case <-contextValue.Done():
			return
		case <-ticker.C:
		}
	}
}

// Ready fails closed when no claim cycle has completed recently: queued
// evaluation requests would otherwise wait unnoticed.
func (worker *Worker) Ready(contextValue context.Context) error {
	if worker == nil {
		return fmt.Errorf("judge dispatch worker is not initialized")
	}
	if err := worker.store.Ping(contextValue); err != nil {
		return err
	}
	worker.mu.RLock()
	lastGood := worker.lastGood
	worker.mu.RUnlock()
	if lastGood.IsZero() || time.Since(lastGood) > worker.runtime.ReadyWindow() {
		return fmt.Errorf("judge dispatch has not completed a recent claim cycle")
	}
	return nil
}
