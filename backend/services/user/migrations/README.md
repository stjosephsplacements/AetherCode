# User migrations

Apply these `golang-migrate` files only through the
`aether_user_migrator` credential:

```sh
make migrate SVC=user DIR=up
```

The migrator temporarily assumes non-login `aether_user_owner`. The request
runtime, authorization reader, and projection worker are separate roles; none
may own a schema or bypass RLS. Provision an audience-matched HMAC key before
using signed contexts.

`000001` establishes the signed authorization context and projection boundary.
`000002` creates user/role/affiliation data and synchronous authorization
revision outbox events. `000003` seeds the canonical Casbin policy baseline and
advances active assignees' revisions when a policy changes. Roll back in
reverse order and use a new expand/backfill/contract migration for any
production data change.

`000012_authorization_projection_resync` adds the authority-side grant
projection recovery protocol. Its local target state begins deny-by-default;
the User process writes an application-generated UUIDv7 request through its
outbox and only becomes ready after the User-issued batch manifest is complete.
The migration also provides the canonical rate-limited, deduplicated request
processor used exclusively by `aether_user_projection_worker`.

`000014_authorization_resync_identity_target` extends the canonical target
allow-list and its database check constraint with `identity`. Its rollback
refuses to discard durable identity resync history.

`000015_seb_validation_self_policy` permits a student to request only their
own `validation_events` authorization resource. SEB independently binds the
signed context actor to the attempt session's candidate, so this policy grants
no access to another candidate's opaque session ID.

`000027_snapshot_placement_department` adds
`users.student_placement_department`, so the batch affiliation snapshot names
the student's placement department (ADR-0026).

`000028_practice_self_policy` lets students read and write
`practice_submissions` in their own `self` scope (ADR-0041); Question Bank
binds every practice row to the signed actor.

`000029_staff_audit` adds the audit log of staff actions (ADR-0043):
`staff_audit`, `record_staff_action` (the only thing the authorization role
may call), `list_staff_audit` for college administrators, and
`tenant_readable_principals`, the read-only twin of
`tenant_account_principals`, used to name accounts. Rollback drops them.

`000031_staff_audit_event` makes `users.record_staff_action` also write
`user.staff_audit_recorded.v1` to the outbox in the same call when the action
names a college, so the staff console refreshes its activity feed live
(ADR-0050). The payload is only `{"allowed": bool}`.

`000066_placement_directory_read` gives the placement officer role read access to colleges, placement
organisations, departments and batches, publishes the directory grant Tenant checks, and republishes every
officer's grants (ADR-0102). Apply with Tenant `000021`.

`000067_platform_stats_worker_students` repeats the statistics worker's grants, narrows its read of students to the
four columns it matches on and adds its row policy (ADR-0104).
