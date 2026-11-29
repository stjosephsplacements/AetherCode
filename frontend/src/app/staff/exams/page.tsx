import type { Metadata } from "next";
import { plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import type { AccountSummary } from "@/lib/api-types";
import { authorName } from "@/lib/author-name";
import { LiveRefresh } from "@/lib/client/realtime";
import { type ExamWithVersion, listExams } from "@/lib/server/exams";
import { describeAccounts } from "@/lib/server/people";
import { requireCollege } from "@/lib/server/staff";
import { ExamBoard } from "./exam-board";
import { Plus } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Exams" };

export default async function ExamsPage() {
  const staff = await requireCollege();
  const renderedAt = new Date().getTime();
  let exams: (ExamWithVersion & { college?: { id: string; name: string } })[];
  try {
    exams = await listExams(staff.tenantId);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Exams" />
        <LoadError error={error} />
      </div>
    );
  }
  const authorIds = exams.flatMap(({ exam, version }) => [exam.created_by, version?.created_by].filter((id): id is string => Boolean(id)));
  const names = authorIds.length
    ? await describeAccounts(staff.tenantId, authorIds).catch(() => new Map<string, AccountSummary>())
    : new Map<string, AccountSummary>();

  return (
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <LiveRefresh topics={["attempts"]} />
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Exams</h1>
          <p className="text-[13px] text-ink-muted">{plural(exams.length, "exam")}. Add questions, publish, then assign to students.</p>
        </div>
        <Button asChild>
          <Link href="/staff/exams/new">
            <Plus />
            New exam
          </Link>
        </Button>
      </header>

      <ExamBoard
        exams={exams.map(({ exam, version, college }) => ({
          exam: { id: exam.id, created_at: exam.created_at },
          version,
          college,
          authorName: authorName(names, version?.created_by ?? exam.created_by),
        }))}
        renderedAt={renderedAt}
      />
    </div>
  );
}
