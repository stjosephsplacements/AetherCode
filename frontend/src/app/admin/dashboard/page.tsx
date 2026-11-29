import type { Metadata } from "next";
import Link from "next/link";
import { CardHead, type Cohort, CohortBar, SEGMENTS, card, plural } from "@/app/admin/_dashboard/blocks";
import { ScheduleChart } from "@/app/admin/_dashboard/schedule-chart";
import { CollegeLink } from "@/components/college-link";
import { Table } from "@/components/staff/page-header";
import type { QueueStats } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { openingsByDay } from "@/lib/exam-schedule";
import { collegeHref } from "@/lib/links";
import { loadIncidents } from "@/lib/server/incidents";
import { requireAdmin } from "@/lib/server/staff";
import { cn, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const SCHEDULE_DAYS = 14;
const SHOWN_OPEN = 3;
const SHOWN_NEXT = 4;

const seconds = (value: number | null) => (value === null ? "–" : `${value.toFixed(1)} s`);
const examHref = (collegeId: string, examId: string, page: string) => `/admin/open?college=${collegeId}&next=${encodeURIComponent(`/staff/exams/${examId}${page}`)}`;

/** The platform in numbers: what is scheduled, who is sitting, how judging is keeping up and each college's share. */
export default async function AdminDashboardPage() {
  const staff = await requireAdmin();
  const board = await loadIncidents(staff).catch(() => null);
  const now = board ? Date.parse(board.checkedAt) : 0;
  const incidents = board?.incidents ?? [];
  const critical = incidents.filter((incident) => incident.severity === "critical").length;
  const services = board?.health?.services ?? [];
  const ready = services.filter((service) => service.ready).length;

  const live = board?.liveExams ?? [];
  const cohort: Cohort = {
    handedIn: live.reduce((sum, exam) => sum + exam.handedIn, 0),
    inProgress: live.reduce((sum, exam) => sum + exam.inProgress, 0),
    notStarted: live.reduce((sum, exam) => sum + exam.notStarted, 0),
  };
  const assigned = live.reduce((sum, exam) => sum + exam.assigned, 0);
  const flags = live.reduce((sum, exam) => sum + exam.flags, 0);

  const upcoming = (board?.exams ?? [])
    .flatMap(({ exam, version, college }) =>
      version?.status === "published" && Date.parse(version.opens_at) > now
        ? [{ examId: exam.id, versionId: version.id, title: version.title, opensAt: version.opens_at, collegeId: college.id, college: college.name }]
        : [],
    )
    .sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt));
  // With nothing open or ahead, the card shows what finished last instead of standing empty.
  const closed = (board?.exams ?? [])
    .flatMap(({ exam, version, college }) =>
      version?.status === "published" && Date.parse(version.closes_at) <= now
        ? [{ examId: exam.id, versionId: version.id, title: version.title, closesAt: version.closes_at, collegeId: college.id, college: college.name }]
        : [],
    )
    .sort((a, b) => Date.parse(b.closesAt) - Date.parse(a.closesAt));
  const recent = live.length === 0 && upcoming.length === 0 ? closed.slice(0, SHOWN_NEXT) : [];
  // The chart counts every window that opens in the period, including today's that are already open or over.
  const days = openingsByDay(
    (board?.exams ?? []).flatMap(({ version, college }) => (version?.status === "published" ? [{ title: version.title, opensAt: version.opens_at, college: college.name }] : [])),
    now,
    SCHEDULE_DAYS,
  );
  const scheduled = days.reduce((sum, day) => sum + day.openings.length, 0);

  const colleges = staff.tenants.map((tenant) => {
    const queue = board?.queues.find((entry) => entry.collegeId === tenant.id)?.queue ?? null;
    return {
      id: tenant.id,
      name: tenant.display_name,
      status: tenant.status,
      queue,
      open: live.filter((exam) => exam.collegeId === tenant.id).length,
      upcoming: upcoming.filter((exam) => exam.collegeId === tenant.id).length,
      waiting: queue ? queue.evaluations.queued + queue.evaluations.dispatched + queue.runs.queued + queue.runs.dispatched : 0,
    };
  });
  const answered = colleges.flatMap((college) => (college.queue ? [college.queue] : []));
  const total = (kind: "evaluations" | "runs", pick: (stats: QueueStats) => number) => answered.reduce((sum, queue) => sum + pick(queue[kind]), 0);
  // A percentile cannot be summed across colleges, so the slowest college's is shown.
  const slowest = (kind: "evaluations" | "runs", pick: (stats: QueueStats) => number | null) => {
    const values = answered.map((queue) => pick(queue[kind])).filter((value): value is number => typeof value === "number");
    return values.length ? Math.max(...values) : null;
  };
  // With no college answering, a zero would read as a quiet judge.
  const shown = (value: number) => (answered.length ? value : "–");
  const failedOpen = answered.reduce((sum, queue) => sum + (queue.failed_open ?? 0), 0);
  const failedHour = total("evaluations", (stats) => stats.failed_last_hour) + total("runs", (stats) => stats.failed_last_hour);
  const active = colleges.filter((college) => college.status === "active").length;

  const figures = [
    { label: "Colleges", value: colleges.length, note: colleges.length ? `${active} active` : "none yet", href: "/admin/colleges" },
    { label: "Exams open now", value: board ? live.length : "–", note: upcoming.length ? `${upcoming.length} upcoming` : "none upcoming", href: "/admin/incidents" },
    { label: "Students writing", value: board ? cohort.inProgress : "–", note: live.length ? `of ${assigned} assigned` : "no exam open", href: "/admin/incidents" },
    {
      label: "Graded, last hour",
      value: shown(total("evaluations", (stats) => stats.completed_last_hour)),
      note: answered.length ? plural(total("runs", (stats) => stats.completed_last_hour), "sample run") : "no reading",
      href: "/admin/status",
    },
    { label: "Failed jobs open", value: shown(failedOpen), note: failedHour ? `${failedHour} failed in the last hour` : "none in the last hour", href: "/admin/status/failed", bad: failedOpen > 0 },
  ];

  const judging: { label: string; of: (kind: "evaluations" | "runs") => string | number; warn?: boolean }[] = [
    { label: "Queued", of: (kind) => shown(total(kind, (stats) => stats.queued)) },
    { label: "With the judge", of: (kind) => shown(total(kind, (stats) => stats.dispatched)) },
    { label: "Completed", of: (kind) => shown(total(kind, (stats) => stats.completed_last_hour)) },
    { label: "Failed", of: (kind) => shown(total(kind, (stats) => stats.failed_last_hour)), warn: true },
    { label: "Median time", of: (kind) => seconds(slowest(kind, (stats) => stats.median_seconds_last_hour)) },
    { label: "95th percentile", of: (kind) => seconds(slowest(kind, (stats) => stats.p95_seconds_last_hour)) },
  ];

  return (
    // Fills the work area edge to edge, like the Overview: the two middle rows take the spare height.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col gap-3 sm:-mx-4">
      <LiveRefresh topics={["grading", "attempts", "activity"]} fallbackSeconds={20} />

      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Dashboard</h1>
          <p className="text-[13px] text-ink-muted">{board ? `As of ${formatDateTime(board.checkedAt)}` : "The platform did not answer. Reload, or check system status."}</p>
        </div>
        {board && (
          <div className="flex flex-wrap gap-2 text-[13px] font-medium">
            <Link href="/admin/status" className={pill}>
              <span aria-hidden className={cn("size-2 rounded-full", !services.length ? "bg-line-strong" : ready === services.length ? "bg-success" : "bg-danger")} />
              {services.length ? `${ready}/${services.length} services ready` : "No service reading"}
            </Link>
            <Link href="/admin/incidents" className={pill}>
              <span aria-hidden className={cn("size-2 rounded-full", critical ? "bg-danger" : incidents.length ? "bg-warning" : "bg-success")} />
              {incidents.length ? `${plural(incidents.length, "incident")}${critical ? `, ${critical} critical` : ""}` : "No incidents"}
            </Link>
          </div>
        )}
      </header>

      <ul aria-label="Headline figures" className={cn(card, "grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-3 xl:grid-cols-5")}>
        {figures.map((figure) => (
          // An odd count leaves a gap in the narrower grids, so the last tile stretches over it.
          <li key={figure.label} className="bg-surface last:col-span-2 md:last:col-span-2 xl:last:col-span-1">
            <Link href={figure.href} className="block h-full px-6 py-4 transition-colors hover:bg-hover">
              <span className="block text-[13px] text-ink-muted">{figure.label}</span>
              <span className={cn("mt-2 block text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums", figure.bad ? "text-danger" : "text-neon-text")}>{figure.value}</span>
              <span className="mt-1.5 block truncate text-[12.5px] text-ink-subtle">{figure.note}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid flex-1 gap-3 xl:grid-cols-3 xl:grid-rows-[minmax(17rem,1fr)_minmax(auto,1fr)]">
        <section aria-label="Exam schedule" className={cn(card, "flex flex-col xl:col-span-2")}>
          <CardHead title={`Exam windows, next ${SCHEDULE_DAYS} days`} note={scheduled ? `${plural(scheduled, "exam")} by the day the window opens, today's finished ones included.` : undefined} href="/admin/incidents" link="Exam controls" />
          <ScheduleChart days={days} />
        </section>

        <section aria-label="Open and upcoming exams" className={cn(card, "flex flex-col overflow-hidden")}>
          <CardHead
            title={live.length ? "Open now" : recent.length ? "Recently closed" : "Next up"}
            note={live.length ? `${plural(assigned, "student")} assigned, ${plural(flags, "flag")} raised.` : undefined}
            href="/admin/incidents"
            link="All"
          />
          {live.length === 0 && upcoming.length === 0 && recent.length === 0 ? (
            <p className="grid flex-1 place-items-center border-t border-line px-6 py-8 text-center text-[13.5px] text-ink-muted">No exam has been scheduled. Colleges schedule exams from their workspace.</p>
          ) : (
            <ul className="flex-1 divide-y divide-line border-t border-line">
              {live.slice(0, SHOWN_OPEN).map((exam) => (
                <li key={exam.versionId} className="px-6 py-3">
                  <CollegeLink href={examHref(exam.collegeId, exam.examId, "/monitor")} className="block truncate text-[13.5px] font-medium text-ink hover:text-brand">
                    {exam.title}
                  </CollegeLink>
                  <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
                    {exam.collegeName}, closes {formatDateTime(exam.closesAt)}
                  </p>
                  <CohortBar cohort={exam} className="mt-2 h-1.5" />
                </li>
              ))}
              {upcoming.slice(0, Math.max(0, SHOWN_NEXT - live.length)).map((exam) => (
                <li key={exam.versionId} className="px-6 py-3">
                  <CollegeLink href={examHref(exam.collegeId, exam.examId, "")} className="block truncate text-[13.5px] font-medium text-ink hover:text-brand">
                    {exam.title}
                  </CollegeLink>
                  <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
                    {exam.college}, opens {formatDateTime(exam.opensAt)}
                  </p>
                </li>
              ))}
              {recent.map((exam) => (
                <li key={exam.versionId} className="px-6 py-3">
                  <CollegeLink href={examHref(exam.collegeId, exam.examId, "/results")} className="block truncate text-[13.5px] font-medium text-ink hover:text-brand">
                    {exam.title}
                  </CollegeLink>
                  <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
                    {exam.college}, closed {formatDateTime(exam.closesAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {live.length > 0 && (
            <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-6 py-3">
              {SEGMENTS.map((segment) => (
                <li key={segment.key} className="flex items-center gap-2 text-[12.5px] text-ink-muted">
                  <span aria-hidden className={cn("size-2 rounded-full", segment.fill)} />
                  {segment.label}
                  <span className="font-medium tabular-nums text-ink">{cohort[segment.key]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Colleges" className={cn(card, "flex flex-col overflow-hidden xl:col-span-2")}>
          <CardHead title="Colleges" note="Exams, and judging over the last hour." href="/admin/colleges" link="Manage colleges" />
          {colleges.length === 0 ? (
            <p className="grid flex-1 place-items-center border-t border-line px-6 py-8 text-[13.5px] text-ink-muted">No colleges yet. Add one to see its numbers here.</p>
          ) : (
            <div className="max-h-96 flex-1 overflow-y-auto">
              <Table flush head={["College", "Open", "Upcoming", "Waiting", "Graded", "Failed", "Median"]}>
                {colleges.map((college) => (
                  <tr key={college.id}>
                    <td className="px-4 py-3 font-medium text-ink">
                      <CollegeLink href={collegeHref("/staff", college.id)} className="hover:text-brand">
                        {college.name}
                      </CollegeLink>
                      {college.status !== "active" && <span className="ml-2 text-[12px] font-normal capitalize text-warning">{college.status}</span>}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink">{college.open}</td>
                    <td className="px-4 py-3 tabular-nums text-ink">{college.upcoming}</td>
                    {college.queue ? (
                      <>
                        <td className="px-4 py-3 tabular-nums text-ink">{college.waiting}</td>
                        <td className="px-4 py-3 tabular-nums text-ink">{college.queue.evaluations.completed_last_hour}</td>
                        <td className={cn("px-4 py-3 tabular-nums", college.queue.evaluations.failed_last_hour ? "text-danger" : "text-ink")}>
                          {college.queue.evaluations.failed_last_hour}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink-muted">{seconds(college.queue.evaluations.median_seconds_last_hour)}</td>
                      </>
                    ) : (
                      <td colSpan={4} className="px-4 py-3 text-ink-subtle">
                        No answer
                      </td>
                    )}
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </section>

        <section aria-label="Judging" className={cn(card, "flex flex-col overflow-hidden")}>
          <CardHead title="Judging" note="Last hour. Times are the slowest college's." href="/admin/status/failed" link="Failed jobs" />
          <table className="w-full flex-1 border-t border-line text-[13.5px]">
            <thead>
              <tr className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
                <th scope="col" className="px-6 py-2 text-left font-normal">
                  <span className="sr-only">Measure</span>
                </th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Grading</th>
                <th scope="col" className="px-6 py-2 text-right font-normal">Runs</th>
              </tr>
            </thead>
            <tbody>
              {judging.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="px-6 py-2 text-left font-normal text-ink-muted">{row.label}</th>
                  {(["evaluations", "runs"] as const).map((kind) => {
                    const value = row.of(kind);
                    return (
                      <td key={kind} className={cn("py-2 text-right tabular-nums last:px-6", kind === "evaluations" && "px-3", row.warn && Number(value) > 0 ? "font-medium text-danger" : "text-ink")}>
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

const pill = "inline-flex h-9 items-center gap-2 rounded-control border border-line-strong px-3 text-ink transition-colors hover:bg-hover";
