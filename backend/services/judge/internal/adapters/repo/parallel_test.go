package repo

import (
	"errors"
	"sync/atomic"
	"testing"
)

func TestForEachParallelRunsEveryIndex(t *testing.T) {
	t.Parallel()
	var sum atomic.Int64
	if err := forEachParallel(50, func(index int) error { sum.Add(int64(index)); return nil }); err != nil {
		t.Fatalf("forEachParallel() error = %v", err)
	}
	if sum.Load() != 1225 {
		t.Fatalf("sum = %d", sum.Load())
	}
}

func TestForEachParallelStopsAfterAFailure(t *testing.T) {
	t.Parallel()
	broken := errors.New("broken")
	var calls atomic.Int64
	err := forEachParallel(1000, func(int) error { calls.Add(1); return broken })
	if !errors.Is(err, broken) || calls.Load() > 2*objectParallelism {
		t.Fatalf("error = %v, calls = %d", err, calls.Load())
	}
}
