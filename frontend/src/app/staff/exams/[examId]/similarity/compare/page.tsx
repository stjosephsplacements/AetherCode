import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import type { AttemptReview } from "@/lib/api-types";
import { latestVersion } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { listAllStudents } from "@/lib/server/students";
import { card } from "@/app/admin/_dashboard/blocks";
import type { ExamVersion } from "@/lib/api-types";
import { cn, languageName } from "@/lib/utils";
import { ExamHeader, examWrap } from "../../exam-blocks";
import { SimilarityAlignPanel } from "./align-panel";

export const metadata: Metadata = { title: "Compare code" };

type Program = { attemptId: string; roll: string; language: string; source: string; title: string; position: number };

function programOf(review: AttemptReview, examItemId: string, roll: string): Program | null {
  const index = review.items.findIndex((item) => item.exam_item_id === examItemId);
  const item = review.items[index];
  if (!item?.latest_answer?.source) return null;
  return {
    attemptId: review.attempt.id,
    roll,
    language: item.latest_answer.language,
    source: item.latest_answer.source,
    title: item.title ?? "Question",
    position: item.position ?? index + 1,
  };
}

export default async function SimilarityComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ a?: string; b?: string; item?: string }>;
}) {
  const staff = await requireCollege();
  const { examId } = await params;
  const { a, b, item } = await searchParams;
  if (!a || !b || !item) notFound();

  let data: { version: ExamVersion; left: Program; right: Program };
  try {
    const version = await latestVersion(staff.tenantId, examId);
    if (!version) throw new Error("This exam has no version.");
    const students = await listAllStudents(staff.tenantId);
    const roll = new Map(students.map((student) => [student.principal_id, student.enrollment_number]));
    const [leftReview, rightReview] = await Promise.all([
      gateway<AttemptReview>(`/submission/v1/tenants/${staff.tenantId}/attempts/${a}/review`),
      gateway<AttemptReview>(`/submission/v1/tenants/${staff.tenantId}/attempts/${b}/review`),
    ]);
    const left = programOf(leftReview, item, roll.get(leftReview.attempt.candidate_id) ?? a.slice(0, 8));
    const right = programOf(rightReview, item, roll.get(rightReview.attempt.candidate_id) ?? b.slice(0, 8));
    if (!left || !right) notFound();
    data = { version, left, right };
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    return (
      <div className="animate-enter">
        <PageHeader title="Compare code" />
        <LoadError error={error} />
      </div>
    );
  }

  const { version, left, right } = data;

  return (
    <div className={examWrap}>
      <ExamHeader
        examId={examId}
        version={version}
        status={false}
        tab="similarity"
        title={`${left.roll} vs ${right.roll}`}
        meta={`Question ${left.position}. Each student's latest saved code, side by side.`}
        back={{ href: `/staff/exams/${examId}/similarity`, label: "All similar pairs" }}
      />
      <div className="grid gap-3 lg:grid-cols-2">
        {[left, right].map((program) => (
          <section key={program.attemptId} aria-label={`Code by ${program.roll}`} className={cn(card, "flex flex-col overflow-hidden")}>
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 text-[13px]">
              <Link href={`/staff/exams/${examId}/attempts/${program.attemptId}`} className="font-mono font-semibold text-ink underline underline-offset-4">
                {program.roll}
              </Link>
              <span className="text-ink-muted">{languageName(program.language)}</span>
            </div>
            <pre className="max-h-[70vh] flex-1 overflow-auto bg-canvas px-4 py-3 font-mono text-[13px] leading-relaxed text-ink">
              {program.source.split("\n").map((line, index) => (
                <div key={index} className="flex">
                  <span className="w-10 shrink-0 select-none pr-3 text-right text-ink-subtle">{index + 1}</span>
                  <span>{line}</span>
                </div>
              ))}
            </pre>
          </section>
        ))}
      </div>
      <SimilarityAlignPanel tenantId={staff.tenantId} versionId={version.id} examItemId={item} attemptA={a} attemptB={b} />
    </div>
  );
}
