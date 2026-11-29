# 0100. The web server waits out the request budget

Status: accepted (2026-11-29)

## Context

The gateway gives each signed-in user 60 requests, refilled at 10 per second. A staff page makes 15 to 100
server-side requests, so quick navigation ran out and the page failed with "rate limit exceeded". The existing
retry for 503 did not work during a page render either: React answers an identical `fetch` with the first
response, so every retry received the same refusal until the attempts ran out.

## Decision

- `lib/server/gateway.ts` retries a signed-in 429 (nothing was processed) as it already retries 503, up to 15
  times with a random spread. Anonymous calls, such as sign-in, are not retried.
- Every retry carries an `AbortSignal`, which takes it out of React's per-render memoisation.
- Loops that cost one request per record on common pages are removed where a list read or a lazy load does the
  job (analytics batch membership, proctor policies in the New exam dialog).

## Consequences

A busy page loads late instead of failing. The gateway limit is unchanged. Pages that still cost one request per
exam or live exam (staff and admin dashboards, analytics results) get slower as a college grows; bulk reads in
the services would fix that.
