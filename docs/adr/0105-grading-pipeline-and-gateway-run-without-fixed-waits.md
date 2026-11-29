# ADR-0105: Grading runs without fixed waits or serial steps

- Status: proposed
- Date: 2026-11-29

## Context

A 1,000-student load test on the single-server stack answered every page request in under 15 ms (p99), yet a code
run waited up to 36 s for its result while the grader was mostly idle. The waits were in the platform's own
plumbing: Submission sent claimed work to Judge one request at a time, 20 per one-second tick; it recorded results
one at a time, and one failure left the rest of the pull leased for 60 s; the Judge publisher idled for 250 ms;
test case files were written and read one by one; and the exam screen asked for a result after 700 ms at the
earliest. The gateway also held at most 40 requests open to each service.

## Decision

- Submission dispatches and records 16 items at a time (`JUDGE_DISPATCH_CONCURRENCY`,
  `JUDGE_COMPLETION_CONCURRENCY`), takes the next batch at once while batches come back full and clean, and
  otherwise looks again after 50 ms. After a dispatch failure it waits for the next tick, so a Judge outage does not
  push the whole queue onto long leases.
- The Judge publisher takes 100 admissions at a time and idles for 25 ms. A job's test case objects are written and
  read eight at a time. A replica may run up to 256 jobs at once.
- A failed hand-off to Judge, and a result that could not be recorded yet, are retried after 15 s instead of 30 s and
  60 s, above the 10 s call timeout. Both receivers already accept a repeat safely. Readiness follows each hand-off, so a long batch stays ready.
- A college's submission limit at Judge may now be set high enough for 10000 candidates (the default is unchanged).
- A grading job that fails again and again waits longer before each retry (up to 30 s) instead of looping.
- A lockdown check that cannot be made (busy or unreachable) still refuses the request, now as 503 with Retry-After
  so the browser tries again, not as 403.
- `DB_ASYNC_READ_COMMIT` (default off) lets read-only tenant transactions commit without waiting for the disk
  (see `libs/pkg/database/README.md` for what a database crash can then lose). Transactions authorized to write are
  unaffected. Reusing a
  permission for several requests was rejected: it would remove the one-use check in every service's database.
- Judge keeps its connections to the engine open; the gateway allows 256 per service.
- The web app asks for a result after 100 ms, backs off to 1.5 s and, after about 20 s, to 3 s.

Polling with a short interval was kept instead of database notifications: it needs no migration and no new path
between services, and an idle claim query is a single indexed read.

## Measured limit

With these changes the single server grades about 450 small program runs per second at most: the code sandbox creates
and removes a Linux control group for every run, and the kernel serialises that, so more sandbox processes or CPUs do
not raise it. Raising it needs a change to the host or the sandbox, or a second grading machine.

Submission also indexes evaluation requests by attempt and attempts by assignment (migration 000057): without them
every check for a result read all requests ever made.

## Consequences

- An idle platform runs a few hundred small queue queries per second (replicas x 20 per queue).
- Submission and Judge use their database pools harder under load; pool size is the next limit to watch.
- Verdicts, scoring, test case isolation are unchanged; retry waits are shorter.
- A run still costs what the program costs: compiling Java or C++ takes hundreds of milliseconds or more.
