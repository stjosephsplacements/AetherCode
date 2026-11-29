import type { Metadata } from "next";
import Link from "next/link";
import { card } from "@/app/admin/_dashboard/blocks";
import { Button } from "@/components/ui/button";
import { Ring } from "@/components/student/ring";
import type { Attempt, PracticeProgress } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { groupByPhase, listAssignments } from "@/lib/server/assignments";
import { listMyAttempts } from "@/lib/server/attempts";
import { gateway } from "@/lib/server/gateway";
import { requireViewer } from "@/lib/server/session";
import { currentStreak, weekGrid } from "@/lib/streak";
import { TIME_ZONE, cn, formatDateTime, formatDuration, formatWindow } from "@/lib/utils";
import { Countdown } from "./countdown";
import { SebQuitFromQuery } from "./seb-quit-from-query";

export const metadata: Metadata = { title: "Dashboard" };

const LEVELS = [
  { key: "easy", label: "Easy", bar: "stroke-success", dot: "bg-success" },
  { key: "medium", label: "Medium", bar: "stroke-warning", dot: "bg-warning" },
  { key: "hard", label: "Hard", bar: "stroke-danger", dot: "bg-danger" },
] as const;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }); // YYYY-MM-DD

export default async function StudentDashboard() {
  const viewer = await requireViewer();
  const [assignments, attempts, progress] = viewer.tenantId
    ? await Promise.all([
        listAssignments(viewer.tenantId).catch(() => []),
        listMyAttempts(viewer.tenantId).catch(() => [] as Attempt[]),
        gateway<PracticeProgress>(`/question-bank/v1/tenants/${viewer.tenantId}/practice/progress`).catch(() => null),
      ])
    : [[], [], null];
  const { live, upcoming, past } = groupByPhase(assignments);
  const attemptOf = new Map<string, Attempt>();
  for (const attempt of [...attempts].sort((a, b) => a.attempt_number - b.attempt_number)) attemptOf.set(attempt.candidate_assignment_id, attempt);

  const firstName = viewer.displayName.split(" ")[0] || viewer.username;
  const now = new Date();
  const today = DAY.format(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "numeric", hour12: false }).format(now)) % 24;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLine = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(now);
  const streak = progress ? currentStreak(progress.active_days, today) : 0;
  const week = progress ? weekGrid(progress.active_days, today, 1)[0]! : weekGrid([], today, 1)[0]!;
  const grid = progress ? weekGrid(progress.active_days, today, 14) : [];
  const examDays = new Set([...live, ...upcoming].map((assignment) => DAY.format(new Date(assignment.available_from))));
  const next = live[0] ?? upcoming[0];
  const resume = live[0] && attemptOf.get(live[0].id)?.lifecycle_state === "active";
  const ahead = [...live, ...upcoming];

  const status =
    live.length > 0
      ? live.length === 1
        ? "You have an exam open right now. Good luck."
        : `You have ${live.length} exams open right now. Good luck.`
      : upcoming[0]
        ? `Your next exam is ${upcoming[0].title}, on ${formatDateTime(upcoming[0].available_from)}.`
        : streak > 0
          ? `You are on a ${streak}-day practice streak. Keep it going.`
          : "Nothing is scheduled. A good day to practice.";
  const figures = [
    { label: "Exams ahead", value: ahead.length, note: live.length ? `${live.length} open now` : "assigned by faculty", href: "/student/exams" },
    { label: "Completed", value: past.length, note: past.length === 1 ? "exam finished" : "exams finished", href: "/student/completed" },
    { label: "Practice solved", value: progress ? progress.solved : "-", note: progress ? `of ${progress.available}` : "unavailable", href: "/student/practice" },
    { label: "Day streak", value: streak, note: streak > 0 ? "days in a row" : "practise today to start", href: "/student/performance" },
  ];
  const dayNumber = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "numeric" });
  const monthName = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, month: "short" });
  const head = "flex items-center justify-between gap-3 px-6 py-4";
  const title = "text-[15px] font-semibold tracking-[-0.01em] text-ink";
  const link = "shrink-0 text-[13px] font-medium text-ink underline underline-offset-4";

  return (
    <div className="animate-enter flex flex-col gap-3">
      <SebQuitFromQuery tenantId={viewer.tenantId} />
      <LiveRefresh topics={["attempts", "grading"]} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] text-ink-muted">{dateLine}</p>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">
            {greeting}, {firstName}
          </h1>
          <p className="text-[13px] text-ink-muted">{status}</p>
        </div>
        <Button asChild size="sm">
          <Link href={live[0] ? `/student/exams/${live[0].id}` : "/student/practice"}>{live[0] ? (resume ? "Resume exam" : "Start exam") : "Practice now"}</Link>
        </Button>
      </header>

      {next && (
        <section aria-label={live[0] ? "Open now" : "Next exam"} className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-neon/40 bg-neon/10 px-6 py-5">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-neon-text">{live[0] ? "Open now" : "Next exam"}</p>
            <h2 className="text-[19px] font-semibold text-ink [overflow-wrap:anywhere]">{next.title}</h2>
            <p className="text-[13px] text-ink-muted">
              {formatWindow(next.available_from, next.available_until)}, {formatDuration(next.duration_seconds)} limit
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12.5px] text-ink-muted">{live[0] ? "Closes in" : "Opens in"}</p>
            <Countdown to={live[0] ? next.available_until : next.available_from} className="text-[2.1rem] font-semibold leading-tight tabular-nums text-ink" />
          </div>
        </section>
      )}

      <nav aria-label="Where you stand" className={cn(card, "grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4")}>
        {figures.map((figure) => (
          <Link key={figure.label} href={figure.href} className="flex flex-col bg-surface px-6 py-4 transition-colors hover:bg-hover">
            <span className="text-[2.1rem] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</span>
            <span className="text-[13px] font-medium text-ink">{figure.label}</span>
            <span className="text-[12px] text-ink-subtle">{figure.note}</span>
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <section aria-label="This week" className={cn(card, "overflow-hidden")}>
            <div className={head}>
              <h2 className={title}>This week</h2>
              <Link href="/student/scheduled" className={link}>
                Full schedule
              </Link>
            </div>
            <div className="grid grid-cols-7 gap-px border-y border-line bg-line">
              {week.map((cell, index) => (
                <div key={cell.day} className={cn("flex flex-col items-center gap-1 py-3", cell.day === today ? "bg-surface shadow-[inset_0_-2px_0_var(--color-neon-text)]" : "bg-surface")}>
                  <span className="text-[11.5px] text-ink-subtle">{WEEKDAYS[index]}</span>
                  <span className={cn("text-[17px] font-semibold tabular-nums", cell.day === today ? "text-neon-text" : "text-ink")}>{Number(cell.day.slice(8))}</span>
                  <span className="flex h-2 items-center gap-1">
                    {examDays.has(cell.day) && <span className="size-1.5 rounded-pill bg-brand" />}
                    {cell.active && <span className="size-1.5 rounded-pill bg-neon-text" />}
                  </span>
                </div>
              ))}
            </div>
            <p className="flex flex-wrap items-center gap-4 px-6 py-2.5 text-[12px] text-ink-subtle">
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-pill bg-brand" /> exam</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-pill bg-neon-text" /> practised</span>
            </p>
          </section>

          <section aria-label="Coming up" className={cn(card, "overflow-hidden")}>
            <div className={head}>
              <h2 className={title}>Coming up</h2>
              <Link href="/student/exams" className={link}>
                All exams
              </Link>
            </div>
            {ahead.length === 0 ? (
              <div className="border-t border-line px-6 py-10 text-center">
                <p className="font-[family-name:var(--font-display-serif)] text-[1.8rem] text-ink">Nothing coming up</p>
                <p className="text-[13px] text-ink-muted">Exams your faculty assign show up here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {ahead.slice(0, 4).map((assignment) => {
                  const open = live.includes(assignment);
                  const date = new Date(assignment.available_from);
                  return (
                    <li key={assignment.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3.5">
                      <span className="w-10 shrink-0 text-center leading-tight">
                        <span className="block text-[18px] font-semibold tabular-nums text-ink">{dayNumber.format(date)}</span>
                        <span className="block text-[11.5px] text-ink-subtle">{monthName.format(date)}</span>
                      </span>
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="truncate text-[14px] font-medium text-ink">{assignment.title}</p>
                        <p className="text-[12.5px] text-ink-muted">{formatWindow(assignment.available_from, assignment.available_until)}</p>
                      </div>
                      <Button asChild size="sm" variant={open ? "primary" : "secondary"}>
                        <Link href={`/student/exams/${assignment.id}`}>{open ? (attemptOf.get(assignment.id)?.lifecycle_state === "active" ? "Resume" : "Start") : "Details"}</Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-label="Recent exams" className={cn(card, "overflow-hidden")}>
            <div className={head}>
              <h2 className={title}>Recent exams</h2>
              <Link href="/student/completed" className={link}>
                All completed
              </Link>
            </div>
            {past.length === 0 ? (
              <p className="border-t border-line px-6 py-5 text-[13px] text-ink-muted">Finished exams appear here with their results.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {past.slice(0, 4).map((assignment) => {
                  const attempt = attemptOf.get(assignment.id);
                  const unfinished = attempt && (attempt.lifecycle_state === "created" || attempt.lifecycle_state === "active");
                  return (
                    <li key={assignment.id} className="flex items-center gap-4 px-6 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-ink">{assignment.title}</p>
                        <p className="text-[12.5px] text-ink-muted">Finished {formatDateTime(assignment.available_until)}</p>
                      </div>
                      {attempt ? (
                        <Button asChild size="sm" variant="secondary">
                          <Link href={unfinished ? `/student/attempts/${attempt.id}` : `/student/results/${attempt.id}`}>{unfinished ? "Resume" : "View result"}</Link>
                        </Button>
                      ) : (
                        <span className="text-[12.5px] text-ink-subtle">{assignment.lifecycle_state === "expired" ? "Missed" : "Ended"}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-3">
          <section aria-label="Practice" className={cn(card, "overflow-hidden")}>
            <div className={head}>
              <h2 className={title}>Practice</h2>
              <Link href="/student/practice" className={link}>
                Open
              </Link>
            </div>
            {progress ? (
              <>
                <div className="grid grid-cols-3 gap-px border-y border-line bg-line">
                  {LEVELS.map((level) => {
                    const row = progress.by_difficulty[level.key];
                    return (
                      <div key={level.key} className="flex flex-col items-center gap-2 bg-surface py-4">
                        <Ring value={row?.solved ?? 0} max={row?.available ?? 0} size={60} stroke={6} barClass={level.bar}>
                          <span className="text-[13px] font-semibold tabular-nums text-ink">{row?.solved ?? 0}</span>
                        </Ring>
                        <span className="text-[12px] text-ink-muted">
                          {level.label}, of {row?.available ?? 0}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="px-6 py-4">
                  <p className="mb-2 text-[12.5px] text-ink-muted">Activity, last 14 weeks</p>
                  <div className="flex gap-[3px]" role="img" aria-label={`${progress.active_days.length} active days in the last year`}>
                    {grid.map((column) => (
                      <div key={column[0]!.day} className="flex flex-1 flex-col gap-[3px]">
                        {column.map((cell) => (
                          <span key={cell.day} title={cell.day} className={cn("aspect-square rounded-chip", cell.future ? "bg-transparent" : cell.active ? "bg-neon-text" : "bg-hover")} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="border-t border-line px-6 py-5 text-[13px] text-ink-muted">Practice progress is unavailable right now.</p>
            )}
          </section>

          <nav aria-label="Shortcuts" className={cn(card, "divide-y divide-line overflow-hidden")}>
            {[
              { href: "/student/interviews", label: "Interviews", note: "Real experiences" },
              { href: "/student/resume", label: "Resume", note: "Build and print" },
              { href: "/student/tasks", label: "My tasks", note: "Your to-do list" },
            ].map(({ href, label, note }) => (
              <Link key={href} href={href} className="flex items-baseline justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-hover">
                <span className="text-[14px] font-medium text-ink">{label}</span>
                <span className="text-[12.5px] text-ink-muted">{note}</span>
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}
