"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { card } from "@/app/admin/_dashboard/blocks";
import { Field, FormMessage, SubmitButton, TextArea, TextInput, initialActionState } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/client/use-now";
import { TIME_ZONE, cn, collegeTimeToISO, formatDuration, formatWindow, isoToCollegeTime } from "@/lib/utils";
import { createExam } from "../actions";
import { ExamPolicyField, type PublishedPolicyOption } from "../exam-policy-field";
import { START_GRACE_MINUTES, addMinutes, scheduleProblem } from "../schedule";

const LENGTHS = [30, 60, 90, 120, 180];
const chip = "h-9 rounded-[8px] border px-3 text-[13px] font-medium tabular-nums transition-colors";
const chipOn = "border-neon/40 bg-neon/10 text-ink";
const chipOff = "border-line text-ink-muted hover:border-line-strong hover:bg-hover hover:text-ink";

function Part({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn(card, "px-6 py-5")}>
      <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      <p className="mt-0.5 text-[13px] text-ink-muted">{note}</p>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/**
 * Step one of setting up an exam. Every field is held here, so a refused save keeps what was typed, and the closing
 * time follows the start and the length until staff choose their own.
 */
export function NewExamForm({ policies, renderedAt }: { policies: PublishedPolicyOption[]; renderedAt: number }) {
  const [state, action] = useActionState(createExam, initialActionState);
  const now = useNow(30_000) ?? renderedAt;
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [opens, setOpens] = useState("");
  const [minutes, setMinutes] = useState("90");
  const [chosenClose, setChosenClose] = useState<string | null>(null);
  const length = Number(minutes);
  const closes = chosenClose ?? (opens ? addMinutes(opens, length + START_GRACE_MINUTES) : "");
  const problem = scheduleProblem(opens, closes, length, now);
  const missing = !title.trim() ? "Name the exam." : problem;
  const tomorrow = `${addMinutes(`${isoToCollegeTime(new Date(now).toISOString()).slice(0, 10)}T09:00`, 1440)}`;

  return (
    <form action={action} className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <Part title="Name" note="What students and staff will see in their lists.">
          <Field label="Title" htmlFor="exam-title">
            <TextInput id="exam-title" name="title" required maxLength={300} placeholder="Data Structures, Lab Test 2" value={title} onChange={(event) => setTitle(event.target.value)} autoFocus />
          </Field>
          <Field label="Instructions (optional)" htmlFor="exam-instructions" hint="Shown on the exam's start page. Markdown.">
            <TextArea id="exam-instructions" name="instructions_markdown" value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder={"- Two questions, 90 minutes.\n- Run checks the sample tests; hidden tests decide marks."} />
          </Field>
        </Part>

        <Part title="Timing" note={`College time (${TIME_ZONE}). Each student's own timer starts when they start.`}>
          <div>
            <p id="exam-length-label" className="mb-1.5 text-[13px] font-medium text-ink">Time for each student</p>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-labelledby="exam-length-label" className="flex flex-wrap gap-2">
                {LENGTHS.map((value) => (
                  <button key={value} type="button" aria-pressed={length === value} onClick={() => setMinutes(String(value))} className={cn(chip, length === value ? chipOn : chipOff)}>
                    {value} min
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[13px] text-ink-muted">
                or
                <TextInput id="exam-duration" name="duration_minutes" type="number" min={1} max={720} required aria-label="Minutes for each student" className="w-28" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
                minutes
              </label>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Field label="Opens" htmlFor="exam-opens">
                <TextInput id="exam-opens" name="opens_at" type="datetime-local" required value={opens} onValueChange={setOpens} />
              </Field>
              <button type="button" onClick={() => setOpens(tomorrow)} className="text-[12.5px] font-medium text-ink-muted underline underline-offset-4 transition-colors hover:text-ink">
                Tomorrow at 9 am
              </button>
            </div>
            <div className="space-y-2">
              <Field label="Closes" htmlFor="exam-closes" hint="Nobody can start after this.">
                <TextInput id="exam-closes" name="closes_at" type="datetime-local" required value={closes} onValueChange={setChosenClose} />
              </Field>
              {chosenClose !== null && (
                <button type="button" onClick={() => setChosenClose(null)} className="text-[12.5px] font-medium text-ink-muted underline underline-offset-4 transition-colors hover:text-ink">
                  Close {START_GRACE_MINUTES} minutes after one sitting
                </button>
              )}
            </div>
          </div>
        </Part>

        <Part title="Proctoring" note="This choice is fixed once the exam is created. Lab lockdown comes later, before publishing.">
          <ExamPolicyField policies={policies} />
        </Part>
      </div>

      <aside aria-label="Summary" className={cn(card, "px-6 py-5 xl:sticky xl:top-3")}>
        <h2 className="text-[12px] font-medium text-ink-subtle">Summary</h2>
        <p className="mt-2 font-[family-name:var(--font-display-serif)] text-[1.9rem] leading-tight text-ink [overflow-wrap:anywhere]">{title.trim() || "Untitled exam"}</p>
        <dl className="mt-4 space-y-3 text-[13px]">
          <div>
            <dt className="text-ink-subtle">Open to start</dt>
            <dd className="text-ink">{opens && closes ? formatWindow(collegeTimeToISO(opens), collegeTimeToISO(closes)) : "Not chosen yet"}</dd>
          </div>
          <div>
            <dt className="text-ink-subtle">Each student gets</dt>
            <dd className="text-ink">{length >= 1 ? formatDuration(length * 60) : "Not chosen yet"}</dd>
          </div>
        </dl>
        <p role="status" className={cn("mt-4 border-t border-line pt-4 text-[13px]", missing ? "text-ink-muted" : "text-success")}>
          {missing ?? "Ready. Next, add the questions."}
        </p>
        <div className="mt-3 space-y-3">
          <FormMessage state={state} />
          <SubmitButton className="w-full !rounded-[8px]">Save and add questions</SubmitButton>
          <Button asChild variant="secondary" className="w-full !rounded-[8px]">
            <Link href="/staff/exams">Cancel</Link>
          </Button>
        </div>
      </aside>
    </form>
  );
}
