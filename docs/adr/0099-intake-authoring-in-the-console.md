# ADR-0099: Question intake's authoring tools in the console

- Status: accepted
- Date: 2026-11-28

## Context

Authors found question intake (ADR-0069) quicker than the console: it turned pasted text into the statement
format, took a model solution in every language, and offered function stubs while writing.

## Decision

The console gets the same tools, with no change to any service or contract.

- The statement formatter is copied into `frontend/src/lib/statement-format.ts` (the two apps still share no
  code). The preview shows the converted text, and creating or editing a question saves it. Multiple-choice
  options and explanations get the maths conversion only.
- A question follows one path, shown with the same step bar throughout: Details, Test cases, Solutions and check,
  Publish. The wizard does the first two and saves the draft; solutions and function stubs are written on the
  question's own page, the only place with a solution editor.
- That page shows every language's state and can run all written solutions, three at a time, which is the
  Question Bank limit on waiting checks. It asks again every few seconds while one is waiting.

The publish rule does not change: a passing check on the current tests in any language (ADR-0047). A failing
solution in another language is shown as a warning. Intake required every solution to pass; doing the same
would need a change in Question Bank.

## Consequences

- Model solutions are still not stored with the draft. On another device they have to be written again.
- A change to the formatter has to be made in both apps while intake is in use.
