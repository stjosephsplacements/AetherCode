# ADR-0103: Exams are set up in four steps

- Status: accepted
- Date: 2026-11-29

## Context

Setting up an exam was spread over a modal, one long page and a second modal. Questions were added one at a time
from a dropdown, nothing said what came next, and a refused save emptied the new-exam form.

## Decision

The web app walks staff through Details, Questions, Review and publish, and Students.

- `/staff/exams/new` is step one and the only way to create an exam; the modal on the exams list and calendar is
  gone. The closing time follows the start plus one sitting and 30 minutes until staff pick their own, and every
  field survives a refused save.
- Each later step is the exam's page with `?step=`. A published exam with nobody assigned opens on Students.
- Questions are searched and ticked in a bank and added together with the same marks, one API call per question.
- Review lists what to check and publishes only after a confirmation. Only an exam with no questions is blocked in
  the web app; the service still decides.
- No API, schema or exam rule changed.

## Consequences

- The proctor policy is still chosen at creation: Assessment has no way to change it on a draft.
- Adding many questions spends one request each from the staff member's request budget (ADR-0100).
- Placement exams keep their own pages.
