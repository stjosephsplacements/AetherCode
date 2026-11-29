"use client";

import { Check, MagnifyingGlass } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Field, Select, TextInput } from "@/components/staff/form";
import { companiesIn, companyName, matchesCompany } from "@/lib/companies";
import { cn } from "@/lib/utils";
import { addQuestions } from "../actions";

export type BankQuestion = { id: string; title: string; difficulty: "easy" | "medium" | "hard"; kind: "coding" | "mcq"; tags: string[] };

const DOT = { easy: "bg-success", medium: "bg-warning", hard: "bg-danger" } as const;
/** Enough to scan; searching narrows the rest. */
const SHOWN = 50;

/**
 * The published questions an exam can draw on: search, tick as many as you want, and add them in one go with the
 * same marks. Questions already in the exam stay listed, marked, so staff can see what they have used.
 */
export function QuestionBank({
  examId,
  versionId,
  questions,
  added,
  sections,
}: {
  examId: string;
  versionId: string;
  questions: BankQuestion[];
  added: string[];
  sections: { id: string; label: string }[];
}) {
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("all");
  const [kind, setKind] = useState("all");
  const [company, setCompany] = useState("all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [marks, setMarks] = useState("10");
  const [section, setSection] = useState(sections[0]?.id ?? "");
  const used = new Set(added);
  const companies = companiesIn(questions.map((question) => question.tags));
  const needle = query.trim().toLowerCase();
  const matching = questions.filter(
    (question) =>
      (difficulty === "all" || question.difficulty === difficulty) &&
      (kind === "all" || question.kind === kind) &&
      matchesCompany(question.tags, company) &&
      (!needle || question.title.toLowerCase().includes(needle) || question.tags.some((tag) => tag.includes(needle))),
  );
  // A tick survives filtering, but not being added: the action's own refresh moves it to "In exam".
  const picked = chosen.filter((id) => !used.has(id));
  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));

  if (questions.length === 0) {
    return (
      <p className="border-t border-line px-6 py-5 text-[13px] text-ink-muted">
        Publish a question first, in{" "}
        <Link href="/staff/questions" className="font-medium text-ink underline underline-offset-4">
          Questions
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="border-t border-line">
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        <div className="relative min-w-52 flex-1">
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or tag"
            aria-label="Search the question bank"
            className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15"
          />
        </div>
        <Select aria-label="Difficulty" size="sm" className="w-36 max-sm:flex-1" value={difficulty} onValueChange={setDifficulty}>
          <option value="all">Any difficulty</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </Select>
        <Select aria-label="Type" size="sm" className="w-36 max-sm:flex-1" value={kind} onValueChange={setKind}>
          <option value="all">Any type</option>
          <option value="coding">Coding</option>
          <option value="mcq">Multiple choice</option>
        </Select>
        {companies.length > 0 && (
          <Select aria-label="Company" size="sm" className="w-36 capitalize max-sm:flex-1" value={company} onValueChange={setCompany}>
            <option value="all">Any company</option>
            {companies.map((entry) => (
              <option key={entry} value={entry}>
                {companyName(entry)}
              </option>
            ))}
          </Select>
        )}
      </div>

      {matching.length === 0 ? (
        <p className="border-t border-line px-6 py-8 text-center text-[13px] text-ink-muted">No question matches the search and filters.</p>
      ) : (
        <ul role="group" aria-label="Question bank" className="relative max-h-[28rem] divide-y divide-line overflow-y-auto border-y border-line">
          {matching.slice(0, SHOWN).map((question) => {
            const inExam = used.has(question.id);
            const on = picked.includes(question.id);
            return (
              <li key={question.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={inExam}
                  onClick={() => toggle(question.id)}
                  className={cn("flex w-full items-center gap-3 px-6 py-2.5 text-left transition-colors", on ? "bg-neon/10" : "enabled:hover:bg-hover", inExam && "cursor-default")}
                >
                  <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-neon-text bg-neon-text text-canvas" : "border-line-strong", inExam && "border-transparent text-success")}>
                    {(on || inExam) && <Check className="size-3" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[13.5px] font-medium", inExam ? "text-ink-muted" : "text-ink")}>{question.title}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] capitalize text-ink-subtle">
                      <span aria-hidden className={cn("size-1.5 rounded-pill", DOT[question.difficulty])} />
                      {question.difficulty}, {question.kind === "mcq" ? "multiple choice" : "coding"}
                    </span>
                  </span>
                  {inExam && <span className="shrink-0 text-[12px] text-ink-subtle">In exam</span>}
                </button>
              </li>
            );
          })}
          {matching.length > SHOWN && <li className="px-6 py-2.5 text-[12.5px] text-ink-muted">{matching.length - SHOWN} more. Search to narrow the list.</li>}
        </ul>
      )}

      <div className="px-6 py-4">
        <ActionForm action={addQuestions} submitLabel={picked.length > 1 ? `Add ${picked.length} questions` : "Add question"} onSuccess={() => setChosen([])} submitDisabled={picked.length === 0} submitClassName="!rounded-[8px]">
          <input type="hidden" name="exam_id" value={examId} />
          <input type="hidden" name="version_id" value={versionId} />
          {picked.map((id) => (
            <input key={id} type="hidden" name="question_version_id" value={id} />
          ))}
          <div className="flex flex-wrap items-end gap-3">
            <p className="mr-auto self-center text-[13px] tabular-nums text-ink-muted" aria-live="polite">
              {picked.length ? `${picked.length} ticked` : "Tick questions above"}
              {picked.length > 0 && (
                <button type="button" onClick={() => setChosen([])} className="ml-2 font-medium text-ink underline underline-offset-4">
                  Clear
                </button>
              )}
            </p>
            {sections.length > 1 && (
              <Field label="Into" htmlFor="add-section" className="w-48">
                <Select id="add-section" name="section_id" value={section} onValueChange={setSection}>
                  {sections.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Marks each" htmlFor="add-marks" className="w-28">
              <TextInput id="add-marks" name="maximum_score" type="number" min={1} max={1000} required value={marks} onChange={(event) => setMarks(event.target.value)} />
            </Field>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
