package dispatcher

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

// maxJobTimeoutSeconds is one day: far above any job, far below what a time.Duration can hold.
const maxJobTimeoutSeconds = 24 * 60 * 60

// maxConcurrency bounds jobs in flight per replica. A job in flight only waits on the engine, so this can sit well
// above the replica's CPU count.
const maxConcurrency = 256

// Runtime holds validated dispatcher configuration loaded from the environment.
type Runtime struct {
	Enabled         bool
	EngineType      string
	Concurrency     int
	PollIntervalMS  int
	MaxPollAttempts int
	// JobTimeoutSeconds bounds one job (all its units) in the consumer, so a hung dependency fails and is requeued.
	JobTimeoutSeconds int
}

// LoadRuntime reads and validates dispatcher configuration from environment
// variables. Validation of engine-specific constraints is only applied when
// the dispatcher is enabled, so services that do not enable the dispatcher
// are not forced to supply engine-specific configuration.
func LoadRuntime() (Runtime, error) {
	env := func(name, def string) string {
		if v := os.Getenv(name); v != "" {
			return v
		}
		return def
	}
	intEnv := func(name string, def int) (int, error) {
		s := os.Getenv(name)
		if s == "" {
			return def, nil
		}
		v, err := strconv.Atoi(s)
		if err != nil {
			return 0, fmt.Errorf("dispatcher: %s must be an integer: %w", name, err)
		}
		return v, nil
	}

	r := Runtime{
		Enabled:    strings.EqualFold(env("JUDGE_DISPATCHER_ENABLED", "false"), "true"),
		EngineType: env("JUDGE_ENGINE", "stub"),
	}
	var err error
	if r.Concurrency, err = intEnv("JUDGE_WORKER_CONCURRENCY", 4); err != nil {
		return Runtime{}, err
	}
	if r.PollIntervalMS, err = intEnv("JUDGE_POLL_INTERVAL_MS", 2000); err != nil {
		return Runtime{}, err
	}
	if r.MaxPollAttempts, err = intEnv("JUDGE_MAX_POLL_ATTEMPTS", 30); err != nil {
		return Runtime{}, err
	}
	if r.JobTimeoutSeconds, err = intEnv("JUDGE_JOB_TIMEOUT_SECONDS", 900); err != nil {
		return Runtime{}, err
	}

	if r.Enabled {
		if r.EngineType != "stub" && r.EngineType != "aethercode" {
			return Runtime{}, fmt.Errorf("dispatcher: JUDGE_ENGINE must be stub or aethercode, got %q", r.EngineType)
		}
		if r.Concurrency < 1 || r.Concurrency > maxConcurrency {
			return Runtime{}, fmt.Errorf("dispatcher: JUDGE_WORKER_CONCURRENCY must be 1-%d", maxConcurrency)
		}
		if r.MaxPollAttempts < 1 || r.MaxPollAttempts > 10000 {
			return Runtime{}, fmt.Errorf("dispatcher: JUDGE_MAX_POLL_ATTEMPTS must be 1-10000")
		}
		// A zero or negative interval would poll in a tight loop.
		if r.PollIntervalMS < 1 || r.PollIntervalMS > 60000 {
			return Runtime{}, fmt.Errorf("dispatcher: JUDGE_POLL_INTERVAL_MS must be 1-60000")
		}
		// A job's units poll for up to MaxPollAttempts*PollIntervalMS each, so the deadline must not be shorter.
		// The upper bound keeps the seconds-to-Duration conversion and the comparison below from overflowing.
		if r.JobTimeoutSeconds < 30 || r.JobTimeoutSeconds > maxJobTimeoutSeconds ||
			int64(r.JobTimeoutSeconds)*1000 < int64(r.MaxPollAttempts)*int64(r.PollIntervalMS) {
			return Runtime{}, fmt.Errorf("dispatcher: JUDGE_JOB_TIMEOUT_SECONDS must be 30 to %d and at least one unit's polling time", maxJobTimeoutSeconds)
		}
	}
	return r, nil
}
