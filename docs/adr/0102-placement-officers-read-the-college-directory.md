# ADR-0102: Placement officers read the college directory

- Status: accepted (owner decision, 2026-11-29)
- Date: 2026-11-29

## Context

The `placement_officer` role could not list colleges, placement departments, college departments or batches, and
the Tenant database would not open those reads for an officer anyway: it needs a platform grant for a global read
and a college grant for a college read, and an officer holds a college grant only where a student is already on
their track. Most placement pages were empty.

## Decision

A placement officer reads every college's name, departments and batches, and the placement organisations and
their departments. Read only.

- User allows `read` on Tenant `tenants`, `placement_organizations`, `departments` and `batches` for an active
  officer of a placement department, and nothing else on Tenant. The role holds the four read permissions
  (User migration 000066).
- User publishes one extra placement grant per officer track, with the all-ones UUID as its college. It names no
  college, so it opens nothing inside one. The nil UUID cannot be used: Analytics, Notification and SEB reject
  such a grant and the whole snapshot with it.
- Tenant (migration 000021) lets a context open for those four reads when the signed capability names a track the
  officer holds that grant for, and adds one read-only policy per table.

## Consequences

- Verified on an isolated stack: the officer reads both colleges; writes are refused; a department user is still
  refused other colleges; revoking the officer role closes the reads.
- Apply User 000066 and Tenant 000021 together with the new User image. Applying them republishes every
  officer's grants.
- Not covered: an officer still cannot read students or exams of a college with no student on their track
  ("permissions are still being updated"), and placing a first student there does not republish the officer's
  grants. The web shows the officer's own college first and reports the others as not loaded.
