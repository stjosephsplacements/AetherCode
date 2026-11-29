"use client";

import { ArrowLeft, ArrowRight, Check, CircleNotch } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createDraft as staffCreateDraft, type CreatedDraft, type NewQuestion } from "@/app/staff/questions/actions";
import { Checkbox, Field, Radio, RadioGroup, Select, TextInput } from "@/components/staff/form";
import { CategoryPicker } from "@/components/staff/category-picker";
import { StatementField } from "@/components/staff/statement-field";
import { type Step, Stepper } from "@/components/staff/stepper";
import { type TagSuggestion, TagInput } from "@/components/staff/tag-input";
import { Button } from "@/components/ui/button";
import { card } from "@/app/admin/_dashboard/blocks";
import { fieldStyles } from "@/components/ui/dialog";
import type { CategoryRef } from "@/lib/api-types";
import type { Language } from "@/lib/languages";
import { toPlatformMarkdown } from "@/lib/statement-format";
import { cn } from "@/lib/utils";
import { ChoicesFields, blankChoices } from "./choices-fields";
import { type Details, type Difficulty, type PathStep, LIMITS, type TestDraft, blankDetails, blankTest, choicesProblem, detailsProblem, questionPath, slugOf, summarizeTests, testsProblem } from "./model";
import { TestCasesEditor } from "./test-cases-editor";

// Writing happens in the first two steps of the path; the rest is on the saved question's page.
type StepId = "details" | "content";

const KINDS = [
  { value: "coding", label: "Coding", hint: "Students write code. Tests decide the marks." },
  { value: "mcq", label: "Multiple choice", hint: "Students pick one or more options." },
] as const;

/**
 * The first two steps of a question's path: details, then the tests (or the
 * options). Nothing is saved until the second is done. Saving creates the draft
 * once and opens its page, where a coding question gets its solutions checked
 * before it can be published, so nothing here can reach students untested.
 */
export function QuestionWizard({
  languages,
  categories: initialCategories,
  tagSuggestions,
  createDraft = staffCreateDraft,
  questionsPath = "/staff/questions",
}: {
  languages: Language[];
  categories: CategoryRef[];
  tagSuggestions: TagSuggestion[];
  createDraft?: (input: NewQuestion) => Promise<CreatedDraft>;
  /** Where a saved draft opens. A string, because a server page passes it. */
  questionsPath?: string;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [details, setDetails] = useState<Details>(() => blankDetails(languages.map((language) => language.key)));
  const [tests, setTests] = useState<TestDraft[]>(() => [{ ...blankTest(true) }, { ...blankTest(false) }]);
  const [choices, setChoices] = useState(blankChoices);
  const [step, setStep] = useState<StepId>("details");
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, startSaving] = useTransition();

  const mcq = details.kind === "mcq";
  const at = step === "details" ? 0 : 1;
  const change = (patch: Partial<Details>) => {
    setDetails((current) => ({ ...current, ...patch }));
    setError(null);
  };

  // Nothing is saved until the second step is done, so warn before the work is lost.
  const dirty = !done && (details.title.trim() !== "" || details.prompt.trim() !== "");
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const summary = summarizeTests(tests);
  const notes: Record<PathStep, string> = {
    details: details.title.trim() || "Title, statement, limits",
    content: mcq ? "The answer key" : `${summary.sample} sample, ${summary.hidden} hidden`,
    check: "After saving",
    publish: "Last",
  };
  const steps: Step[] = questionPath(mcq).map(({ id, label }, index) => ({ id, label, note: notes[id], state: index < at ? "done" : index === at ? "current" : "todo" }));

  function next() {
    const problem = detailsProblem(details, { categories: categories.length > 0 });
    if (problem) return setError(problem);
    setError(null);
    // Show the author the text as it will be saved.
    change({ prompt: toPlatformMarkdown(details.prompt).markdown });
    setStep("content");
  }

  function save() {
    const problem = mcq ? choicesProblem(choices) : testsProblem(tests);
    if (problem) return setError(problem);
    setError(null);
    startSaving(async () => {
      const result = await createDraft({ details, tests: mcq ? undefined : tests, choices: mcq ? choices : undefined });
      if (result.versionId) setSavedId(result.versionId);
      if (result.error) return setError(result.error);
      setDone(true);
      router.push(`${questionsPath}/${result.versionId!}`);
    });
  }

  return (
    <div className={cn("flex flex-col gap-3", fieldStyles)}>
      <Stepper steps={steps} label="Question steps" onSelect={(id) => setStep(id as StepId)} />

      {step === "details" && (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-label="Question" className={cn(card, "flex flex-col gap-4 p-6")}>
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-medium text-ink">Type</legend>
              <RadioGroup value={details.kind} onValueChange={(value) => change({ kind: value as Details["kind"] })} className="grid gap-2 sm:grid-cols-2">
                {KINDS.map((kind) => (
                  <label
                    key={kind.value}
                    className="flex cursor-pointer items-start gap-3 rounded-[8px] border border-line bg-canvas px-4 py-3 transition-colors hover:border-line-strong has-[[data-state=checked]]:border-neon/40 has-[[data-state=checked]]:bg-neon/10"
                  >
                    <Radio value={kind.value} className="mt-0.5" />
                    <span>
                      <span className="block text-sm font-medium text-ink">{kind.label}</span>
                      <span className="block text-xs text-ink-muted">{kind.hint}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            </fieldset>

            <Field label="Title" htmlFor="question-title">
              <TextInput id="question-title" value={details.title} onChange={(event) => change({ title: event.target.value })} maxLength={300} placeholder="Sum of two numbers" autoFocus />
            </Field>

            <StatementField id="question-prompt" value={details.prompt} onChange={(prompt) => change({ prompt })} />
          </section>

          <section aria-label="Settings" className={cn(card, "flex flex-col gap-4 p-6")}>
            <Field label="Difficulty" htmlFor="question-difficulty">
              <Select id="question-difficulty" value={details.difficulty} onValueChange={(value) => change({ difficulty: value as Difficulty })}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </Field>
            {categories.length > 0 && (
              <Field label="Category" htmlFor="question-category" hint="Where staff find it. Difficulty and tags tell questions apart inside it.">
                <CategoryPicker
                  id="question-category"
                  categories={categories}
                  value={details.categoryId}
                  onChange={(categoryId) => change({ categoryId })}
                  onCreated={(category) => setCategories((list) => [...list.filter((entry) => entry.id !== category.id), category])}
                />
              </Field>
            )}
            <Field label="Tags" htmlFor="question-tags">
              <TagInput id="question-tags" value={details.tags} onChange={(tags) => change({ tags })} suggestions={tagSuggestions} />
            </Field>

            {!mcq && (
              <>
                <fieldset className="border-t border-line pt-4">
                  <legend className="float-left mb-2 w-full text-[13px] font-medium text-ink">Languages students may use</legend>
                  <div className="clear-left grid grid-cols-2 gap-2">
                    {languages.map((language) => (
                      <label
                        key={language.key}
                        className="flex cursor-pointer items-center gap-2 rounded-[8px] border border-line bg-canvas px-3 py-2 text-[13px] text-ink transition-colors hover:border-line-strong has-[[data-state=checked]]:border-neon/40 has-[[data-state=checked]]:bg-neon/10"
                      >
                        <Checkbox
                          checked={details.languages.includes(language.key)}
                          onCheckedChange={(checked) => change({ languages: checked === true ? [...details.languages, language.key] : details.languages.filter((key) => key !== language.key) })}
                        />
                        {language.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Time limit (s)" htmlFor="question-time">
                    <TextInput id="question-time" type="number" min={LIMITS.timeSeconds.min} max={LIMITS.timeSeconds.max} step={0.1} value={details.timeSeconds} onChange={(event) => change({ timeSeconds: Number(event.target.value) })} />
                  </Field>
                  <Field label="Memory limit (MB)" htmlFor="question-memory">
                    <TextInput id="question-memory" type="number" min={LIMITS.memoryMb.min} max={LIMITS.memoryMb.max} value={details.memoryMb} onChange={(event) => change({ memoryMb: Number(event.target.value) })} />
                  </Field>
                </div>
              </>
            )}

            <Field label="Slug (optional)" htmlFor="question-slug" className="border-t border-line pt-4" hint={`A short unique id. Made from the title if empty${details.title.trim() ? `: ${slugOf(details) || "needs a title"}` : "."}`}>
              <TextInput id="question-slug" value={details.slug} onChange={(event) => change({ slug: event.target.value.toLowerCase() })} placeholder="sum-of-two-numbers" />
            </Field>
          </section>
        </div>
      )}

      {step === "content" && (
        <>
          <div className="px-1 pt-1">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{mcq ? "Options and the correct answer" : "Test cases"}</h2>
            <p className="mt-0.5 max-w-[90ch] text-[13px] text-ink-muted">
              {mcq
                ? "Students see the options in a shuffled order. Saving opens the question, ready to publish."
                : "Sample tests are shown to students when they run their code. Hidden tests decide the marks. Saving opens the question, where a model solution has to pass them before you can publish."}
            </p>
          </div>
          {mcq ? (
            <div className={cn(card, "p-6")}>
              <ChoicesFields value={choices} onChange={(value) => { setChoices(value); setError(null); }} />
            </div>
          ) : (
            <TestCasesEditor tests={tests} onChange={(value) => { setTests(value); setError(null); }} />
          )}
        </>
      )}

      {error && (
        <p role="alert" className="rounded-[8px] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}{" "}
          {savedId && (
            <Link href={`${questionsPath}/${savedId}`} className="font-medium underline underline-offset-4">
              Open the draft
            </Link>
          )}
        </p>
      )}

      <div className={cn(card, "flex items-center justify-between gap-3 px-6 py-3.5")}>
        <Button type="button" variant="ghost" onClick={() => setStep("details")} disabled={at === 0 || saving} className={cn(at === 0 && "invisible")}>
          <ArrowLeft />
          Back
        </Button>
        <p className="ml-auto text-[12.5px] text-ink-muted max-sm:hidden">Nothing is saved until step 2 is done.</p>
        {step === "content" ? (
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? <CircleNotch className="animate-spin" /> : <Check />}
            {mcq ? "Save and review" : "Save and write solutions"}
          </Button>
        ) : (
          <Button type="button" onClick={next}>
            Continue
            <ArrowRight />
          </Button>
        )}
      </div>
    </div>
  );
}
