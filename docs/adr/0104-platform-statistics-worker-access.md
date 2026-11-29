# ADR-0104: What the platform statistics worker may read

- Status: accepted (owner decision, 2026-11-29)
- Date: 2026-11-29

## Context

The User service refreshes students' coding platform statistics with two database logins of its own. On the campus
database both lacked grants, because the roles were created after User 000058/000059 and Notification 000020 had
run. Even with those grants it did nothing: `users.students` has row security and no policy for the worker, so it
saw no student, and the Notification reader could execute its function but not use the schema holding it.

## Decision

- The worker reads `id`, `tenant_id`, `principal_id` and `deleted_at` of students that are not deleted, in every
  college, and no other column (User migration 000067). Its table-wide read of `users.students` is withdrawn.
- The Notification reader gets `USAGE` on the `notification` schema (Notification migration 000021). Its only way
  to data stays `notification.worker_profile_links`.
- Both migrations repeat the grants that are skipped when a role does not exist yet.

## Consequences

- A leaked worker credential exposes which accounts are students of which college, not their records.
- The roles must exist before these migrations run; otherwise the grants are skipped, as before.
