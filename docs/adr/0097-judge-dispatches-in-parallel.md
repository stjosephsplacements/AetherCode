# ADR-0097: A Judge replica dispatches several jobs at once

**Status:** accepted
**Date:** 2026-11-28

## Context

`JUDGE_WORKER_CONCURRENCY` was documented as the number of concurrent dispatch goroutines and validated at startup,
but the admission consumer never read it: each replica dispatched one job at a time. A job waiting on a slow or silent
engine (up to `AETHERCODE_TIMEOUT_SECONDS` per request and `JUDGE_JOB_TIMEOUT_SECONDS` per job) held up every pointer
behind it.

## Decision

The consumer sets its RabbitMQ prefetch to `JUDGE_WORKER_CONCURRENCY` and runs each delivery on its own goroutine.
The prefetch limit bounds the jobs in flight.
The shipped Compose and Helm settings drop from 32 to 8, matching the campus engine's sandbox parallelism. When the consumer stops or loses its connection it cancels the running
jobs and waits for them before closing the channel.

## Consequences

- A slow job occupies one slot instead of the whole replica.
- The engine now receives up to concurrency times replicas jobs at once. Deployments that set 32 without it ever
  taking effect should choose a value their engine can run, and watch for time-limit verdicts caused by contention,
  before upgrading.
- Jobs can finish in a different order from the one they arrived in.
- Unchanged: the timeouts, and a failed job being requeued without a retry limit. Each such job now holds a slot while
  it runs; as many permanently failing jobs as there are slots would still stall a replica.
