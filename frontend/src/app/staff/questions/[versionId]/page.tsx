import { DownloadSimple } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { card } from "@/app/admin/_dashboard/blocks";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { ActionForm } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { type PathStep, questionPath } from "@/components/staff/question-wizard/model";
import { type Step, Stepper } from "@/components/staff/stepper";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import type { AccountSummary, ModelCheck, QuestionVersion } from "@/lib/api-types";
import { authorName } from "@/lib/author-name";
import { nameOf } from "@/lib/languages";
import { type CheckStatus, checkStatus, isVerified } from "@/lib/model-checks";
import { gateway } from "@/lib/server/gateway";
import { listCategories, listTagSuggestions } from "@/lib/server/categories";
import { listLanguages } from "@/lib/server/languages";
import { describeAccounts } from "@/lib/server/people";
import { reviewerChoices } from "@/lib/server/reviewers";
import { requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { deleteDraftVersion, draftNewVersion, updateQuestionDetails } from "../actions";
import { AudienceSwitch } from "./audience-switch";
import { ChoicesEditor } from "./choices-editor";
import { ModelCheckPanel } from "./model-check";
import { Organise } from "./organise";
import { PublishPanel, publishBlocker } from "./publish-panel";
import { TestsEditor } from "./tests-editor";
import { TemplatesEditor } from "./templates-editor";

export const metadata: Metadata = { title: "Question" };

const CHECK_NOTE: Record<CheckStatus, string> = {
  idle: "Not run yet",
  running: "Running now",
  verified: "Every test passes",
  failing: "Some tests fail",
  stale: "Tests changed, run again",
  unrunnable: "Could not run",
};

/** One card of the workbench, with its heading and a line of context. */
function Section({ title, note, action, children, className }: { title: string; note?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn(card, "flex flex-col", className)} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-6 pt-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {note && <p className="mt-0.5 text-[13px] text-ink-muted">{note}</p>}
        </div>
        {action}
      </div>
      <div className="flex flex-1 flex-col px-6 pb-5 pt-3">{children}</div>
    </section>
  );
}

export default async function QuestionPage({ params }: { params: Promise<{ versionId: string }> }) {
  const staff = await requireStaff();
  const { versionId } = await params;
  let version: QuestionVersion;
  let checks: ModelCheck[];
  let templates: Record<string, { starter: string; prefix: string; suffix: string }> = {};
  let requireReview: boolean;
  try {
    templates = await gateway<{ templates: typeof templates }>(`/question-bank/v1/question-versions/${versionId}/templates`).then((result) => result.templates ?? {}, () => ({}));
    [version, checks, requireReview] = await Promise.all([
      gateway<QuestionVersion>(`/question-bank/v1/question-versions/${versionId}`),
      gateway<ModelCheck[]>(`/question-bank/v1/question-versions/${versionId}/model-checks`).catch(() => []),
      gateway<{ require_review: boolean }>("/question-bank/v1/review-policy").then((policy) => policy.require_review, () => false),
    ]);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Question" />
        <LoadError error={error} />
      </div>
    );
  }
  const [{ languages }, categories, tagSuggestions] = await Promise.all([listLanguages(), listCategories(), listTagSuggestions()]);
  const named = version.created_by && staff.tenantId
    ? await describeAccounts(staff.tenantId, [version.created_by]).catch(() => new Map<string, AccountSummary>())
    : new Map<string, AccountSummary>();
  const byline = authorName(named, version.created_by);
  const filing = categories.length > 0 && (
    <Section title="Filing" note="The category and tags can change at any time.">
      <Organise
        questionId={version.question_id}
        versionId={version.id}
        categories={categories}
        tagSuggestions={tagSuggestions}
        initial={{ categoryId: version.category_id ?? categories[0]!.id, tags: (version.tags ?? []).map((tag) => tag.name) }}
      />
    </Section>
  );

  const draft = version.status === "draft";
  const mcq = version.kind === "mcq";
  // A multiple-choice draft has no languages until its options are saved (ADR-0035).
  const choice = mcq || version.supported_languages.length === 0;
  const tests = version.sample_test_case_count + version.hidden_test_case_count;
  const ready = choice ? mcq : version.sample_test_case_count > 0 && version.hidden_test_case_count > 0;
  const verified = isVerified(checks);
  const blocker = publishBlocker(version, verified);
  const reviewers = !blocker && requireReview && !version.review_requested_at ? await reviewerChoices(staff.tenantId, staff.viewer.principalId) : [];
  const status = checkStatus(checks);
  const limits = `${version.time_limit_ms / 1000} s, ${Math.round(version.memory_limit_kib / 1024)} MB`;

  const stepState: Record<PathStep, Pick<Step, "note" | "state">> = {
    details: { note: mcq ? version.difficulty : `${version.difficulty}, ${limits}`, state: "done" },
    content: {
      note: !ready ? "None saved yet" : choice ? "Saved" : `${version.sample_test_case_count} sample, ${version.hidden_test_case_count} hidden`,
      state: ready ? "done" : "current",
    },
    check: { note: CHECK_NOTE[status], state: !ready ? "todo" : verified || !draft ? "done" : "current" },
    publish: { note: draft ? (blocker ? "After a passing check" : "Ready") : "Published", state: !draft ? "done" : blocker ? "locked" : "current" },
  };
  const steps: Step[] = questionPath(choice).map(({ id, label }) => ({ id, label, ...stepState[id] }));

  const facts = mcq
    ? `Version ${version.version_number}, ${version.difficulty}, multiple choice`
    : `Version ${version.version_number}, ${version.difficulty}, ${limits}, ${version.supported_languages.map((key) => nameOf(languages, key)).join(", ")}`;
  const statement = (
    <Section title={draft ? "1. Statement" : "Statement"} className="flex-1">
      <Markdown>{version.prompt_markdown}</Markdown>
    </Section>
  );
  const publish = (
    <Section title={choice ? "3. Publish" : "4. Publish"} className={cn(choice && "flex-1", blocker && "border-dashed")}>
      <PublishPanel version={version} blocker={blocker} requireReview={requireReview} reviewers={reviewers} viewerId={staff.viewer.principalId} />
    </Section>
  );

  return (
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2.5 text-[22px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere]">
            {version.title}
            <Badge tone={draft ? "neutral" : "success"}>{draft ? (version.review_requested_at ? "In review" : "Draft") : "Published"}</Badge>
          </h1>
          <p className="text-[13px] text-ink-muted">{facts} · by {byline}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
            {!mcq && <AudienceSwitch questionId={version.question_id} versionId={version.id} initial={version.audience ?? "test"} />}
            {draft && (
              <EditDialog
                title="Edit question"
                description="Changing the time or memory limit means the model solution has to be checked again."
                fields={[
                  { name: "title", label: "Title", value: version.title },
                  { name: "prompt", label: "Statement", value: version.prompt_markdown, kind: "statement" },
                  {
                    name: "difficulty",
                    label: "Difficulty",
                    value: version.difficulty,
                    kind: "select",
                    options: [
                      { value: "easy", label: "Easy" },
                      { value: "medium", label: "Medium" },
                      { value: "hard", label: "Hard" },
                    ],
                  },
                  ...(mcq
                    ? []
                    : [
                        { name: "time_seconds", label: "Time limit (seconds)", value: String(version.time_limit_ms / 1000), kind: "number" as const, min: 0.05, max: 600, step: 0.05 },
                        { name: "memory_mb", label: "Memory limit (MB)", value: String(Math.round(version.memory_limit_kib / 1024)), kind: "number" as const, min: 1, max: 4096 },
                      ]),
                ]}
                onSave={async (changes) => {
                  "use server";
                  return updateQuestionDetails(versionId, version.version, changes);
                }}
              />
            )}
            {draft && (
              <ConfirmDelete
                label="Delete draft"
                title={`Delete ${version.title}?`}
                description="Only this draft goes. A question that was published before cannot be deleted, exams may pin it."
                redirectTo="/staff/questions"
                onConfirm={async (reason) => {
                  "use server";
                  return deleteDraftVersion(versionId, reason);
                }}
              />
            )}
            {/* Exports carry the hidden tests: administrators only, and each is logged (ADR-0032). */}
            {staff.canManageAccounts && !mcq && version.hidden_test_case_count > 0 && (
              <Button asChild variant="secondary" size="sm">
                <a href={`/api/question-bank/v1/question-versions/${version.id}/export`} download={`${version.title.replace(/[^A-Za-z0-9]+/g, "-")}.json`}>
                  <DownloadSimple />
                  Export
                </a>
              </Button>
            )}
        </div>
      </header>

      <Stepper steps={steps} label="Question steps" />

      {draft ? (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            {statement}
            {!choice && (
              <Section title="2. Test cases" note={ready ? `${version.sample_test_case_count} sample, ${version.hidden_test_case_count} hidden, saved encrypted` : "None saved yet"}>
                <div className="flex flex-wrap items-center gap-2">
                  <TestsEditor versionId={version.id} expectedVersion={version.version} existing={tests} />
                </div>
                <p className="mt-2 text-[12.5px] text-ink-muted">Saved tests cannot be shown again. Replacing them asks for a new check.</p>
              </Section>
            )}
            {filing}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            {choice ? (
              <Section title="2. Options">
                <ChoicesEditor versionId={version.id} expectedVersion={version.version} initial={{ choices: version.choices ?? [], correct: version.correct_choices ?? [], multiple: version.multiple_choice, explanations: version.choice_explanations ?? [] }} />
              </Section>
            ) : (
              <Section
                title="3. Solutions and check"
                note="Write a solution in one or more languages and check it. One that passes every test unlocks Publish."
                action={<TemplatesEditor versionId={version.id} languages={version.supported_languages} initial={templates} />}
                className="flex-1"
              >
                {ready ? (
                  <ModelCheckPanel versionId={version.id} languages={languages} supported={version.supported_languages} checks={checks} tests={tests} />
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                    <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No tests yet</p>
                    <p className="mt-1.5 text-[13px] text-ink-muted">Save at least one sample and one hidden test to unlock the editor.</p>
                  </div>
                )}
              </Section>
            )}
            {publish}
          </div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col">{statement}</div>
          <div className="flex min-w-0 flex-col gap-3">
            <Section
              title={mcq ? "Options" : "Test cases"}
              note={mcq ? `${version.multiple_choice ? "Several correct options" : "One correct option"}.` : `${version.sample_test_case_count} sample and ${version.hidden_test_case_count} hidden tests.`}
              className="flex-1"
            >
              {mcq && (
                <ol className="mb-4 divide-y divide-line text-[13.5px]">
                  {(version.choices ?? []).map((option, index) => (
                    <li key={index} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 text-ink">
                        <Markdown>{`${String.fromCharCode(65 + index)}\\. ${option}`}</Markdown>
                        {version.choice_explanations?.[index] && <span className="block text-[12.5px] text-ink-muted">{version.choice_explanations[index]}</span>}
                      </span>
                      {version.correct_choices?.includes(index) && <Badge tone="success">Correct</Badge>}
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-auto">
                <p className="text-[13px] text-ink-muted">
                  Add it to an exam from{" "}
                  <Link href="/staff/exams" className="font-medium text-ink underline underline-offset-4">
                    Exams
                  </Link>
                  . To change it, start a new draft version.
                </p>
                <ActionForm action={draftNewVersion} submitLabel="Edit as a new draft" className="mt-3">
                  <input type="hidden" name="question_id" value={version.question_id} />
                </ActionForm>
              </div>
            </Section>
            {filing}
          </div>
        </div>
      )}
    </div>
  );
}
