# ADR-0101: Analytics joins memberships to results by principal, and department staff read their batches

- Status: accepted
- Date: 2026-11-29

## Context

A batch membership names the student record (`users.students.id`). Assignments, attempts and grades name the
account (principal id). Analytics joined one to the other, so batch progress, department slices and placement
rollups were always empty.

Fixing the join exposed a second gap. Analytics migrations 000017 and 000019 let a node-scoped capability read
a batch rollup only when it names the batch. A department user's capability names the department, so department
staff read nothing. Department slices were also built only for students with a placement department.

## Decision

- Analytics keeps `student_identity_projections` (record id, principal id, college department id), filled from
  the enrollment and membership events and backfilled from the retained event facts (migration 000028). Every
  rebuild joins through it. Public identifiers do not change.
- Department staff read a batch's progress when every active member's college department is in their
  capability. One member from another department, or with an unknown department, keeps the whole row hidden.
- Department slices use the college department from enrollment, so every student counts.
- Assignment, attempt and enrollment events refresh the department and mentor rollups with the batch rollup.
- `rebuild_medallion_gold` takes a lock signature that exists.

## Consequences

- This widens reads: department users now see progress for their own department's batches. Verified on an
  isolated stack: their own department reads the rows, another department reads none.
- The college department is not carried by membership events. A student moved to another department keeps the
  old one here until an event names the new one; the batch stays hidden from department staff meanwhile.
- Apply the migration before the new Analytics image, which writes the new table.
