import type { Metadata } from "next";
import { Markdown } from "@/components/markdown";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import type { ExamVersionContent, QuestionVersion } from "@/lib/api-types";
import { latestVersion } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { cn, formatDuration, formatScoreText, formatWindow, languageName } from "@/lib/utils";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { Blank, ExamHeader, examWrap } from "../exam-blocks";

export const metadata: Metadata = { title: "Preview" };

/** The exam as a student reads it: instructions, then each question in order. */
export default async function PreviewPage({ params }: { params: Promise<{ examId: string }> }) {
  const staff = await requireCollege();
  const { examId } = await params;
  let data;
  try {
    const version = await latestVersion(staff.tenantId, examId);
    if (!version) throw new Error("This exam has no version.");
    const content = await gateway<ExamVersionContent>(`/assessment/v1/tenants/${staff.tenantId}/exam-versions/${version.id}/content`);
    const items = content.sections
      .toSorted((a, b) => a.position - b.position)
      .flatMap((section) =>
        section.items.toSorted((a, b) => a.position - b.position).map((item) => ({ ...item, pool: section.draw_count === null ? null : { title: section.title, draw: section.draw_count, of: section.items.length } })),
      );
    const questions = await Promise.all(items.map((item) => gateway<QuestionVersion>(`/question-bank/v1/question-versions/${item.question_version_id}`)));
    data = { version, items, questions };
  } catch (error) {
    return (
      <>
        <PageHeader title="Preview" />
        <LoadError error={error} />
      </>
    );
  }
  const { version, items, questions } = data;

  const chip = "rounded-[6px] border border-line px-2 py-0.5";

  return (
    <div className={examWrap}>
      <ExamHeader examId={examId} version={version} tab="preview" title="Preview" meta="This is what students read. Nothing here is saved." />
      <div className="mx-auto flex w-full max-w-[860px] flex-col gap-3">
        <section aria-label="Instructions" className={cn(card, "px-6 py-6 sm:px-8")}>
          <h2 className="display text-[2.1rem] text-ink [overflow-wrap:anywhere]">{version.title}</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {formatWindow(version.opens_at, version.closes_at)}, {formatDuration(version.duration_seconds)}, {plural(questions.length, "question")}
          </p>
          <Markdown className="mt-5">{version.instructions_markdown}</Markdown>
        </section>

        {questions.length === 0 && (
          <section className={card}>
            <Blank title="No questions yet.">Add them on the setup page.</Blank>
          </section>
        )}

        {questions.map((question, index) => (
          <article key={items[index]!.id} className={cn(card, "px-6 py-6 sm:px-8")}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-ink-muted">
              <p>
                Question {index + 1} of {questions.length}
              </p>
              <p className="font-medium tabular-nums text-neon-text">{formatScoreText(Number(items[index]!.maximum_score))} marks</p>
            </div>
            <h2 className="display mt-1.5 text-[1.75rem] text-ink [overflow-wrap:anywhere]">{question.title}</h2>
            {(question.kind !== "mcq" || items[index]!.pool) && (
              <p className="mt-3 flex flex-wrap gap-2 text-[12.5px] text-ink-muted">
                {question.kind !== "mcq" && (
                  <>
                    <span className={chip}>Time limit {question.time_limit_ms / 1000} s</span>
                    <span className={chip}>Memory {Math.round(question.memory_limit_kib / 1024)} MB</span>
                    <span className={chip}>{question.supported_languages.map(languageName).join(", ")}</span>
                  </>
                )}
                {items[index]!.pool && (
                  <span className="rounded-[6px] bg-warning-soft px-2 py-0.5 text-warning">
                    {items[index]!.pool!.title}: each student gets {items[index]!.pool!.draw} of {items[index]!.pool!.of}
                  </span>
                )}
              </p>
            )}
            <Markdown className="mt-5">{question.prompt_markdown}</Markdown>
            {question.kind === "mcq" ? (
              <>
                <ol className="mt-4 space-y-1.5 text-sm">
                  {(question.choices ?? []).map((option, optionIndex) => (
                    <li key={optionIndex} className="rounded-[8px] border border-line px-4 py-2.5 text-ink">
                      {String.fromCharCode(65 + optionIndex)}. {option}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-[13px] text-ink-subtle">
                  {question.multiple_choice ? "Students choose every correct option." : "Students choose one option."} Each student sees them in a shuffled order.
                </p>
              </>
            ) : (
              <p className="mt-4 border-t border-line pt-3 text-[13px] text-ink-subtle">
                {plural(question.sample_test_case_count, "sample test")} shown to students on Run, {question.hidden_test_case_count} hidden.
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
