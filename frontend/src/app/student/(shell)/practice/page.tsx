import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/staff/page-header";
import { Ring } from "@/components/student/ring";
import type { PracticeProblem, PracticeProgress } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { gateway } from "@/lib/server/gateway";
import { requireViewer } from "@/lib/server/session";
import { cn } from "@/lib/utils";
import { topicsOf } from "./topics";
import { TopicGrid } from "./topic-grid";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage() {
  const viewer = await requireViewer();
  if (!viewer.tenantId) redirect("/student");
  const base = `/question-bank/v1/tenants/${viewer.tenantId}/practice`;
  const [problems, progress] = await Promise.all([gateway<PracticeProblem[]>(`${base}/questions`), gateway<PracticeProgress>(`${base}/progress`).catch(() => null)]);
  const topics = topicsOf(problems);
  const next = problems.find((problem) => problem.attempted && !problem.solved) ?? problems.find((problem) => !problem.solved);
  const solved = problems.filter((problem) => problem.solved).length;
  const share = problems.length ? Math.round((solved / problems.length) * 100) : 0;

  return (
    <div className="animate-enter">
      <LiveRefresh topics={["grading"]} />
      <PageHeader
        title="Practice"
        description="Coding and multiple-choice problems by topic. Run or submit code, or answer MCQs and read the explanations. Nothing here counts for exams."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href="/student/practice/arena">Practice arena</Link>
          </Button>
        }
      />
      <section aria-label="Your progress" className="mb-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={cn(card, "flex flex-wrap items-center gap-6 px-6 py-5")}>
          <Ring value={solved} max={problems.length} size={96} stroke={9}>
            <span className="text-[19px] font-semibold tabular-nums text-ink">{share}%</span>
          </Ring>
          <div>
            <p className="text-[13px] text-ink-muted">Your progress</p>
            <p className="text-[2.1rem] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-neon-text">
              {solved}
              <span className="text-[19px] text-ink-subtle"> of {problems.length} solved</span>
            </p>
            <div className="mt-1 flex flex-wrap gap-x-4 text-[12.5px] capitalize text-ink-muted">
              {(["easy", "medium", "hard"] as const).map((level) => {
                const row = progress?.by_difficulty[level];
                return (
                  <span key={level}>
                    <span aria-hidden className={cn("mr-1.5 inline-block size-2 rounded-pill", level === "easy" ? "bg-success" : level === "medium" ? "bg-warning" : "bg-danger")} />
                    {level} {row?.solved ?? 0}/{row?.available ?? 0}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-panel border border-neon/40 bg-neon/10 px-6 py-5">
          <div>
            <p className="text-[12.5px] font-medium text-neon-text">{next ? (next.attempted ? "Pick up where you left off" : "Start with") : problems.length ? "All caught up" : "Nothing to solve yet"}</p>
            <p className="mt-1 line-clamp-2 text-[19px] font-semibold leading-snug text-ink">{next ? next.title : problems.length ? "You have solved every problem." : "No problems yet."}</p>
          </div>
          {next && (
            <Button asChild size="sm" className="w-fit">
              <Link href={`/student/practice/${next.question_id}`}>Solve it</Link>
            </Button>
          )}
        </div>
      </section>
      <div>
        <TopicGrid topics={topics} />
      </div>
    </div>
  );
}
