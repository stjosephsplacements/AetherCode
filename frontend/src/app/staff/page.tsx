import { ROLE_NAMES } from "@/lib/rbac";
import type { Metadata } from "next";
import Link from "next/link";
import { JudgeMetrics } from "@/components/staff/judge-metrics";
import { card } from "@/app/admin/_dashboard/blocks";
import { Button } from "@/components/ui/button";
import type { ExamMonitor, ExamResult, GradingQueue, Page, QuestionDetail, QueueStats } from "@/lib/api-types";
import { asAuditEntries } from "@/lib/audit-entries";
import { LiveRefresh } from "@/lib/client/realtime";
import { brandFor } from "@/lib/server/branding";
import { inColleges } from "@/lib/server/colleges";
import { listExams, mapLimit } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { describeAccounts } from "@/lib/server/people";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { serviceHealth } from "@/lib/server/status";
import { PASS_SHARE } from "@/lib/results";
import { TIME_ZONE, cn, formatDateTime } from "@/lib/utils";
import { ActivityTile, DAY, DAYS, type Floor, LiveTile, type Outcome, ResultsTile, type Scheduled, TimelineTile, UpcomingTile, WeekDetail } from "./_dashboard/blocks";
import { Figure } from "./_dashboard/figure";
import { Clock } from "./_dashboard/live";
import { ServicesFigure } from "./_dashboard/services-tile";

export const metadata: Metadata = { title: "Dashboard" };

/** Closed exams whose results the dashboard charts. */
const RECENT = 6;

async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

const mostOf = (values: (number | null)[]) => values.reduce<number | null>((worst, value) => (value === null ? worst : worst === null || value > worst ? value : worst), null);

/** One summary for all the colleges: counts add up, the oldest wait is the oldest anywhere, and slow times show the slowest college. */
function mergeStats(all: QueueStats[]): QueueStats {
  const waiting = all.flatMap((stats) => (stats.oldest_waiting_at ? [stats.oldest_waiting_at] : [])).sort();
  return {
    queued: all.reduce((sum, stats) => sum + stats.queued, 0),
    dispatched: all.reduce((sum, stats) => sum + stats.dispatched, 0),
    oldest_waiting_at: waiting[0] ?? null,
    completed_last_hour: all.reduce((sum, stats) => sum + stats.completed_last_hour, 0),
    failed_last_hour: all.reduce((sum, stats) => sum + stats.failed_last_hour, 0),
    median_seconds_last_hour: mostOf(all.map((stats) => stats.median_seconds_last_hour)),
    p95_seconds_last_hour: mostOf(all.map((stats) => stats.p95_seconds_last_hour)),
  };
}

function sumQueues(perCollege: { value: GradingQueue | null }[]): GradingQueue | null {
  const answered = perCollege.flatMap(({ value }) => (value ? [value] : []));
  if (answered.length === 0) return null;
  return { checked_at: answered[0]!.checked_at, evaluations: mergeStats(answered.map((queue) => queue.evaluations)), runs: mergeStats(answered.map((queue) => queue.runs)) };
}

const zoned = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** The wall clock in the college's time zone, and midnight at the start of its day as epoch ms. */
function clock(at: Date): { hour: number; midnight: number } {
  const part: Record<string, number> = {};
  for (const { type, value } of zoned.formatToParts(at)) part[type] = Number(value);
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = part;
  const offset = Math.round((Date.UTC(year, month - 1, day, hour, minute, second) - at.getTime()) / 60_000) * 60_000;
  return { hour, midnight: Date.UTC(year, month - 1, day) - offset };
}

export default async function Dashboard() {
  const staff = await requireStaff();
  const tenantId = staff.tenantId;
  const admin = staff.canManageAccounts;
  const now = new Date();
  const { hour, midnight: start } = clock(now);
  const end = start + DAYS * DAY;
  const firstName = staff.viewer.displayName.split(" ")[0] || staff.viewer.username;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const roles = [...new Set(staff.viewer.roles)].map((role) => ROLE_NAMES[role] ?? role).join(", ");

  const colleges = collegesFor(staff);
  const [exams, questions, queue, health, auditEntries, brand] = await Promise.all([
    tenantId ? settle(listExams(tenantId)) : Promise.resolve(null),
    settle(gateway<Page<QuestionDetail>>("/question-bank/v1/questions?limit=100")),
    admin ? settle(inColleges(colleges, (collegeId) => gateway<GradingQueue>(`/submission/v1/tenants/${collegeId}/grading-queue`)).then(sumQueues)) : Promise.resolve(null),
    tenantId && admin ? settle(serviceHealth(tenantId)) : Promise.resolve(null),
    admin
      ? settle(
          inColleges(colleges, async (collegeId) => {
            const found = asAuditEntries(await gateway<unknown>(`/user/v1/tenants/${collegeId}/staff-audit`));
            const people = found.length ? await describeAccounts(collegeId, found.map((entry) => entry.principal_id)).catch(() => new Map()) : new Map();
            return { found, people };
          }),
        )
      : Promise.resolve(null),
    brandFor(tenantId),
  ]);
  const audit = (auditEntries ?? []).flatMap(({ value }) => value?.found ?? []).sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));
  const knownNames = new Map<string, { display_name?: string }>((auditEntries ?? []).flatMap(({ value }) => [...(value?.people ?? [])]));
  // A platform administrator has no profile in the college, but their own name is known.
  if (!knownNames.has(staff.viewer.principalId)) knownNames.set(staff.viewer.principalId, { display_name: staff.viewer.displayName });

  const published = (exams ?? []).filter((entry): entry is Scheduled => entry.version?.status === "published");
  const opens = (entry: Scheduled) => Date.parse(entry.version.opens_at);
  const closes = (entry: Scheduled) => Date.parse(entry.version.closes_at);
  const live = published.filter((entry) => opens(entry) <= now.getTime() && closes(entry) > now.getTime());
  const week = published.filter((entry) => opens(entry) < end && closes(entry) > start).sort((a, b) => opens(a) - opens(b));
  const upcoming = published.filter((entry) => opens(entry) > now.getTime()).sort((a, b) => opens(a) - opens(b));
  const recent = published.filter((entry) => closes(entry) <= now.getTime()).sort((a, b) => closes(b) - closes(a)).slice(0, RECENT);
  const drafts = (exams ?? []).filter(({ version }) => version?.status === "draft").length;
  const activity = audit.slice(0, 20);

  const [floors, outcomes] = tenantId
    ? await Promise.all([
        mapLimit(live, 4, async (entry): Promise<Floor | null> => {
          const monitor = await settle(gateway<ExamMonitor>(`/submission/v1/tenants/${entry.college?.id ?? tenantId}/exam-versions/${entry.version.id}/monitor`));
          if (!monitor) return null;
          const candidates = monitor.candidates;
          return {
            exam: entry,
            waiting: candidates.filter((candidate) => !candidate.attempt_id).length,
            writing: candidates.filter((candidate) => candidate.attempt_id && !candidate.submitted_at).length,
            submitted: candidates.filter((candidate) => candidate.submitted_at).length,
            flags: candidates.reduce((sum, candidate) => sum + candidate.flags, 0),
          };
        }),
        mapLimit(recent, 6, async (entry): Promise<Outcome | null> => {
          const rows =
            (await settle(
              gateway<ExamResult[]>(`/analytics/v1/tenants/${entry.college?.id ?? tenantId}/exam-results?exam_version_id=${entry.version.id}&limit=5000`),
            )) ?? [];
          const shares = rows.filter((row) => Number(row.maximum_score) > 0).map((row) => Number(row.score) / Number(row.maximum_score));
          if (shares.length === 0) return null;
          return {
            exam: entry,
            attempts: shares.length,
            average: shares.reduce((sum, share) => sum + share, 0) / shares.length,
            pass: shares.filter((share) => share >= PASS_SHARE).length / shares.length,
          };
        }),
      ])
    : [[], []];

  const floor = floors.filter((entry): entry is Floor => entry !== null);
  const graded = outcomes.filter((entry): entry is Outcome => entry !== null);
  const attempts = graded.reduce((sum, entry) => sum + entry.attempts, 0);
  const average = attempts ? graded.reduce((sum, entry) => sum + entry.average * entry.attempts, 0) / attempts : null;
  const passed = attempts ? graded.reduce((sum, entry) => sum + entry.pass * entry.attempts, 0) / attempts : null;
  const waiting = queue ? queue.evaluations.queued + queue.evaluations.dispatched + queue.runs.queued + queue.runs.dispatched : null;
  const writingNow = floor.reduce((sum, entry) => sum + entry.writing, 0);

  return (
    // Edge to edge, like the admin pages; cards in a row share its height.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <LiveRefresh topics={["attempts", "grading", "activity"]} />
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Dashboard</h1>
          <p className="text-[13px] text-ink-muted">
            {greeting}, {firstName}. {roles}
            {brand.name ? ` · ${brand.name}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-1 text-[12.5px] tabular-nums text-ink-subtle">
            <Clock initial={now.toISOString()} />
          </p>
          {tenantId && admin && (
            <Button asChild variant="secondary">
              <Link href="/staff/students">Import students</Link>
            </Button>
          )}
          {tenantId && (
            <Button asChild>
              <Link href={staff.isPlatformAdmin ? "/staff/exams" : "/staff/exams/new"}>New exam</Link>
            </Button>
          )}
        </div>
      </header>

      {!tenantId ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No college yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            {staff.isPlatformAdmin ? (
              <>
                Open a college from{" "}
                <Link href="/admin/explore" className="font-medium text-brand hover:underline">
                  Explore
                </Link>{" "}
                to see its dashboard.
              </>
            ) : (
              "Your account is not tied to a college yet."
            )}
          </p>
        </section>
      ) : (
        <>
          <ul aria-label="Headline figures" className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
            <Figure
              label="Exams this week"
              value={String(week.length)}
              note={upcoming[0] ? `Next ${formatDateTime(upcoming[0].version.opens_at)}` : "Nothing scheduled"}
              expand={{ title: "This week", description: `Published exams over the next ${DAYS} days.`, content: <WeekDetail exams={week} now={now.getTime()} /> }}
            />
            <Figure label="Writing now" value={String(writingNow)} note={floor.length ? `In ${floor.length} live exam${floor.length === 1 ? "" : "s"}` : "No exam open"} />
            <Figure
              label="Average score"
              value={average === null ? "–" : `${Math.round(average * 100)}%`}
              note={passed === null ? "No graded exams yet" : `${Math.round(passed * 100)}% pass, last ${graded.length}`}
            />
            {admin ? (
              <>
                {queue ? (
                  <Figure
                    label="Waiting for the judge"
                    value={String(waiting ?? 0)}
                    note={waiting ? "Submissions and sample runs" : `${queue.evaluations.completed_last_hour} graded in the last hour`}
                    tone={waiting ? "warn" : "good"}
                    expand={{ title: "Judge queue", description: "Code waiting for the judge in this college, and how fast verdicts came back in the last hour.", content: <JudgeMetrics queue={queue} /> }}
                  />
                ) : (
                  <Figure label="Waiting for the judge" value="–" note="The judge queue is unavailable" />
                )}
                <ServicesFigure initial={health} queue={queue} />
              </>
            ) : (
              <>
                <Figure label="Drafts" value={String(drafts)} note="Exams not yet published" />
                <Figure label="Questions" value={questions ? `${questions.items.length}${questions.next_cursor ? "+" : ""}` : "–"} note="In the shared bank" />
              </>
            )}
          </ul>

          <div className="grid gap-3 xl:grid-cols-3">
            <LiveTile floors={floor} next={upcoming[0]} now={now.getTime()} className="xl:col-span-2" />
            <UpcomingTile exams={upcoming.slice(0, 20)} now={now.getTime()} />
          </div>

          <TimelineTile start={start} now={now.getTime()} exams={week} />

          <div className="grid gap-3 xl:grid-cols-3">
            <ResultsTile outcomes={graded} now={now.getTime()} className={admin ? "xl:col-span-2" : "xl:col-span-3"} />
            {admin && <ActivityTile entries={activity} names={knownNames} now={now.getTime()} />}
          </div>
        </>
      )}
    </div>
  );
}
