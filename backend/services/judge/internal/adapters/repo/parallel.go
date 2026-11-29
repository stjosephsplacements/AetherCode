package repo

import "sync"

// objectParallelism bounds how many of one job's objects are read or written at once.
const objectParallelism = 8

// forEachParallel calls work for every index below count, at most objectParallelism at a time, waits for all of
// them and returns the first error by index. After a failure no further index is started.
func forEachParallel(count int, work func(int) error) error {
	failures := make([]error, count)
	slots := make(chan struct{}, objectParallelism)
	var failed sync.Once
	stop := make(chan struct{})
	var running sync.WaitGroup
loop:
	for index := range count {
		slots <- struct{}{}
		select {
		case <-stop:
			break loop
		default:
		}
		running.Add(1)
		go func() {
			defer running.Done()
			defer func() { <-slots }()
			if failures[index] = work(index); failures[index] != nil {
				failed.Do(func() { close(stop) })
			}
		}()
	}
	running.Wait()
	for _, err := range failures {
		if err != nil {
			return err
		}
	}
	return nil
}
