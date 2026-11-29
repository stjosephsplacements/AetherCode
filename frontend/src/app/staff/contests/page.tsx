import type { Metadata } from "next";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { Badge } from "@/components/ui/card";
import { PageHeader } from "@/components/staff/page-header";
import type { PracticeProblem } from "@/lib/api-types";
import { gateway } from "@/lib/server/gateway";
import { collegeFor, requireStaff } from "@/lib/server/staff";
import { cn, formatDateTime } from "@/lib/utils";
import { CreateContestForm } from "./form";

export const metadata: Metadata = { title: "College contests" };

type Contest = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  lifecycle: string;
  question_ids: string[];
};

export default async function StaffContestsPage() {
  const staff = await requireStaff();
  const collegeId = collegeFor(staff);
  const [contestsRaw, practiceRaw] = await Promise.all([
    gateway<Contest[] | { items?: Contest[] }>(`/question-bank/v1/tenants/${collegeId}/contests`).catch(() => [] as Contest[]),
    gateway<PracticeProblem[] | { items?: PracticeProblem[] }>(`/question-bank/v1/tenants/${collegeId}/practice/questions`).catch(
      () => [] as PracticeProblem[],
    ),
  ]);
  const contests = Array.isArray(contestsRaw) ? contestsRaw : Array.isArray(contestsRaw?.items) ? contestsRaw.items : [];
  const practice = Array.isArray(practiceRaw) ? practiceRaw : Array.isArray(practiceRaw?.items) ? practiceRaw.items : [];
  const questions = practice.map((row) => ({
    id: row.question_id,
    title: row.title,
    kind: row.kind,
    tags: row.tags,
  }));
  return (
    <div className="animate-enter">
      <PageHeader title="College contests" description="Schedule timed practice contests for students in your college." />
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="New contest" className={cn(card, "overflow-hidden")}>
          <h2 className="px-6 py-4 text-[15px] font-semibold text-ink">New contest</h2>
          <CreateContestForm collegeId={collegeId} questions={questions} />
        </section>
        <section aria-label="Contests" className={cn(card, "overflow-hidden")}>
          <h2 className="px-6 py-4 text-[15px] font-semibold text-ink">Scheduled</h2>
          {contests.length === 0 ? (
            <div className="border-t border-line px-6 py-12 text-center">
              <p className="font-[family-name:var(--font-display-serif)] text-[1.8rem] text-ink">No contests yet</p>
              <p className="text-[13px] text-ink-muted">A contest you create shows here and to your students.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {contests.map((contest) => (
                <li key={contest.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-ink">{contest.title}</p>
                    <p className="text-[12.5px] text-ink-muted">
                      {formatDateTime(contest.starts_at)} to {formatDateTime(contest.ends_at)}, {plural(contest.question_ids.length, "problem")}
                    </p>
                  </div>
                  <Badge tone="neutral">{contest.lifecycle}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
