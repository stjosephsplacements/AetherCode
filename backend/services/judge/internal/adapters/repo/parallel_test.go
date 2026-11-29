package repo

import (
	"errors"
	"sync/atomic"
	"testing"
)

func TestForEachParallelRunsEveryIndex(t *testing.T) {
	t.Parallel()
	var calls [50]atomic.Int64
	if err := forEachParallel(len(calls), func(index int) error { calls[index].Add(1); return nil }); err != nil {
		t.Fatalf("forEachParallel() error = %v", err)
	}
	for index := range calls {
		if count := calls[index].Load(); count != 1 {
			t.Fatalf("index %d ran %d times", index, count)
		}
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
