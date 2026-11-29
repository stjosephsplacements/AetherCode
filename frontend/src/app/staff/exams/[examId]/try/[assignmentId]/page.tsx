import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { listAssignments } from "@/lib/server/assignments";
import { requireCollege } from "@/lib/server/staff";
import { cn, formatDuration, formatWindow } from "@/lib/utils";
import { card } from "@/app/admin/_dashboard/blocks";
import { examWrap } from "../../exam-blocks";
import { StartExam } from "@/app/student/(shell)/exams/[assignmentId]/start-exam";

export const metadata: Metadata = { title: "Try an exam" };

/** The lobby of a staff member's private copy of an exam (ADR-0046). */
export default async function TryExamPage({ params }: { params: Promise<{ examId: string; assignmentId: string }> }) {
  const { examId, assignmentId } = await params;
  const staff = await requireCollege();
  let assignment;
  try {
    assignment = (await listAssignments(staff.tenantId)).find((candidate) => candidate.id === assignmentId);
  } catch (error) {
    return (
      <>
        <PageHeader title="Try an exam" />
        <LoadError error={error} />
      </>
    );
  }
  if (!assignment) notFound();

  return (
    <div className={examWrap}>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3">
        <header>
          <Link href={`/staff/exams/${examId}`} className="text-[12.5px] font-medium text-ink-muted transition-colors hover:text-ink">
            This private copy
          </Link>
          <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.025em] text-ink">Try as a student</h1>
        </header>
        <p className="rounded-panel border border-neon/40 bg-neon/10 px-5 py-3 text-[13px] text-ink">
          You are trying a private copy. Your marks are in its results, not in the real exam&apos;s. When you finish you return to the staff area; your result is under{" "}
          <Link href={`/staff/exams/${examId}/results`} className="font-medium underline underline-offset-4">
            this copy&apos;s results
          </Link>
          .
        </p>
        <section aria-label="Before you start" className={cn(card, "px-6 py-6 sm:px-8")}>
          <h2 className="display text-[2.1rem] text-ink [overflow-wrap:anywhere]">{assignment.title}</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {formatWindow(assignment.available_from, assignment.available_until)}, {formatDuration(assignment.duration_seconds)}
          </p>
          <Markdown className="mt-5">{assignment.instructions_markdown}</Markdown>
          <StartExam assignment={assignment} signature={staff.viewer.username} />
        </section>
      </div>
    </div>
  );
}
