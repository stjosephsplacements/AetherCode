"use client";

import { useMemo, useState } from "react";
import { Checkbox, Field, TextArea, TextInput } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createContest } from "./actions";

export type ContestQuestionOption = {
  id: string;
  title: string;
  kind?: string;
  tags: string[];
};

const MAX_CONTEST_QUESTIONS = 20;

export function CreateContestForm({ collegeId, questions }: { collegeId: string; questions: ContestQuestionOption[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const questionIds = useMemo(() => [...selected].join(","), [selected]);
  const atMax = selected.size >= MAX_CONTEST_QUESTIONS;
  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_CONTEST_QUESTIONS) next.add(id);
      return next;
    });
  };

  return (
    <form className="grid gap-4 border-t border-line px-6 py-5 md:grid-cols-2" action={createContest.bind(null, collegeId)}>
      <Field label="Title" htmlFor="contest-title" className="md:col-span-2">
        <TextInput id="contest-title" name="title" required />
      </Field>
      <input type="hidden" name="question_ids" value={questionIds} />
      <fieldset className="md:col-span-2 space-y-2">
        <legend className="text-sm font-medium text-ink">
          Practice problems {atMax ? `(max ${MAX_CONTEST_QUESTIONS})` : ""}
        </legend>
        {questions.length === 0 ? (
          <p className="text-sm text-ink-muted">No practice problems in the catalogue yet.</p>
        ) : (
          <ul className="max-h-64 space-y-2 overflow-y-auto rounded border border-line p-2">
            {questions.map((question) => {
              const checked = selected.has(question.id);
              const disabled = !checked && atMax;
              return (
                <li key={question.id}>
                  <label
                    className={cn(
                      "flex items-start gap-3 rounded p-2 text-sm",
                      disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-canvas",
                      checked && "bg-canvas",
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={() => toggle(question.id)}
                      aria-label={question.title}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-ink">{question.title}</span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {question.kind ?? "coding"}
                        {question.tags.length ? ` · ${question.tags.join(", ")}` : ""}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>
      <Field label="Starts" htmlFor="contest-starts">
        <TextInput id="contest-starts" name="starts_at" type="datetime-local" required />
      </Field>
      <Field label="Ends" htmlFor="contest-ends">
        <TextInput id="contest-ends" name="ends_at" type="datetime-local" required />
      </Field>
      <Field label="Description" htmlFor="contest-description" className="md:col-span-2">
        <TextArea id="contest-description" name="description" rows={3} />
      </Field>
      <div className="md:col-span-2">
        <Button type="submit" disabled={selected.size === 0}>
          Create contest
        </Button>
      </div>
    </form>
  );
}