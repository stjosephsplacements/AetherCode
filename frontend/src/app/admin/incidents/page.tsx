import { CaretRight, Warning, WarningCircle } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { card, CardHead, CohortBar, plural, SEGMENTS, ServiceList } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { LiveRefresh } from "@/lib/client/realtime";
import { type Incident, loadIncidents } from "@/lib/server/incidents";
import { requireAdmin } from "@/lib/server/staff";
import { cn, formatDateTime, formatTime } from "@/lib/utils";
import { ExamControls } from "./controls";

export const metadata: Metadata = { title: "Incidents" };

/** How long the oldest job has waited. */
function age(iso: string | null) {
  if (!iso) return "–";
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return seconds < 120 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

const examHref = (collegeId: string, examId: string, page = "") =>
  `/admin/open?college=${collegeId}&next=${encodeURIComponent(`/staff/exams/${examId}${page}`)}`;

export default async function IncidentsPage() {
  const staff = await requireAdmin();
  let board;
  try {
    board = await loadIncidents(staff);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Incidents" />
        <LoadError error={error} />
      </div>
    );
  }

  const open = board.incidents.length;
  const critical = board.incidents.filter((incident) => incident.severity === "critical").length;
  const warnings = open - critical;
  const services = board.health?.services ?? [];
  const ready = services.filter((service) => service.ready).length;
  const sum = (key: "inProgress" | "handedIn" | "notStarted" | "flags") => board.liveExams.reduce((total, exam) => total + exam[key], 0);
  const writing = sum("inProgress");
  const flags = sum("flags");
  const queued = board.queues.reduce((total, { queue }) => total + (queue ? queue.evaluations.queued + queue.runs.queued : 0), 0);
  const dispatched = board.queues.reduce((total, { queue }) => total + (queue ? queue.evaluations.dispatched + queue.runs.dispatched : 0), 0);
  const failed = board.queues.reduce((total, { queue }) => total + (queue?.evaluations.failed_last_hour ?? 0), 0);
  const graded = board.queues.reduce((total, { queue }) => total + (queue?.evaluations.completed_last_hour ?? 0), 0);
  const upcoming = board.exams
    .flatMap(({ exam, version, college }) =>
      version?.status === "published" && Date.parse(version.opens_at) > Date.parse(board.checkedAt) ? [{ exam, version, college }] : [],
    )
    .sort((a, b) => Date.parse(a.version.opens_at) - Date.parse(b.version.opens_at))[0];

  const figures = [
    { label: "Writing now", value: writing, note: board.liveExams.length ? plural(board.liveExams.length, "open exam") : "No exam open" },
    { label: "Waiting for the judge", value: queued, note: dispatched ? `${dispatched} with the judge` : "Nothing dispatched" },
    { label: "Graded in the last hour", value: graded, note: failed ? `${failed} failed` : "No failures", alert: failed > 0 },
    { label: "Flags in open exams", value: flags, note: flags ? "Review in the exam monitor" : "None raised" },
  ];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <LiveRefresh topics={["grading", "attempts"]} fallbackSeconds={15} />
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Incidents</h1>
          <p className="text-[13px] text-ink-muted">Problems across every college, and the controls for open exams.</p>
        </div>
        <p className="text-[12.5px] tabular-nums text-ink-subtle">
          Checked {formatTime(board.checkedAt)}. Updates while this page is open.
        </p>
      </header>

      <section aria-label="Platform state" className={cn(card, "overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-5">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", critical ? "bg-danger" : open ? "bg-warning" : "bg-success")} />
            <h2 className="font-[family-name:var(--font-display-serif)] text-[1.75rem] leading-tight text-ink">
              {open === 0 ? "All clear." : `${plural(open, "thing")} ${open === 1 ? "needs" : "need"} attention.`}
            </h2>
          </div>
          <p className="text-[13px] tabular-nums text-ink-muted">
            {critical > 0 && <span className="text-danger">{critical} critical · </span>}
            {warnings > 0 && <span className="text-warning">{plural(warnings, "warning")} · </span>}
            {board.health ? `${ready} of ${services.length} services ready` : "Service health unknown"}
          </p>
        </div>

        {open > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {board.incidents.map((incident, index) => (
              <li key={`${incident.title}-${index}`}>
                <IncidentRow incident={incident} />
              </li>
            ))}
          </ul>
        )}

        <dl className="grid grid-cols-2 gap-px border-t border-line bg-line md:grid-cols-4">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col bg-surface px-6 py-4">
              <dd className="order-1 text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
              <dt className="order-2 mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
              <dd className={cn("order-3 mt-0.5 text-[12px]", figure.alert ? "text-danger" : "text-ink-subtle")}>{figure.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <section aria-label="Exams in progress" className={cn(card, "overflow-hidden")}>
            <div className="px-6 py-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Exams in progress</h2>
              <p className="mt-1 text-[13px] text-ink-muted">Add time or announce to everyone still writing.</p>
            </div>
            {board.liveExams.length === 0 ? (
              <div className="border-t border-line px-6 py-4 text-[13.5px] text-ink-muted">
                <p>No exam is open right now.</p>
                {upcoming && (
                  <p className="mt-1 text-[13px] text-ink-subtle">
                    Next:{" "}
                    <CollegeLink href={examHref(upcoming.college.id, upcoming.exam.id)} className="font-medium text-brand hover:underline">
                      {upcoming.version.title}
                    </CollegeLink>{" "}
                    at {upcoming.college.name} opens {formatDateTime(upcoming.version.opens_at)}.
                  </p>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {board.liveExams.map((exam) => (
                  <li key={exam.versionId} className="px-6 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                      <div className="min-w-0">
                        <CollegeLink href={examHref(exam.collegeId, exam.examId, "/monitor")} className="text-[14.5px] font-semibold text-ink hover:text-brand">
                          {exam.title}
                        </CollegeLink>
                        <p className="mt-0.5 text-[12.5px] text-ink-muted">
                          {exam.collegeName} · closes {formatDateTime(exam.closesAt)}
                        </p>
                      </div>
                      <ExamControls tenantId={exam.collegeId} versionId={exam.versionId} title={exam.title} />
                    </div>
                    <CohortBar cohort={exam} className="mt-3 h-1.5" />
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] tabular-nums text-ink-muted">
                      {SEGMENTS.map((segment) => (
                        <span key={segment.key} className="inline-flex items-center gap-1.5">
                          <span aria-hidden className={cn("size-1.5 rounded-full", segment.fill)} />
                          {exam[segment.key]} {segment.label.toLowerCase()}
                        </span>
                      ))}
                      <span className={cn("ml-auto", exam.flags > 0 && "text-warning")}>{plural(exam.flags, "flag")}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Judge queue" className={cn(card, "overflow-hidden")}>
            <div className="px-6 py-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Judge queue</h2>
              <p className="mt-1 text-[13px] text-ink-muted">Code waiting to be graded or run, per college.</p>
            </div>
            {board.queues.length === 0 ? (
              <p className="border-t border-line px-6 py-4 text-[13.5px] text-ink-muted">No colleges to show queues for.</p>
            ) : (
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-line">
                      {["College", "State", "Grade queued", "With judge", "Oldest wait", "Failed (1 h)", "Runs queued", "Oldest run"].map((label) => (
                        <th key={label} scope="col" className="whitespace-nowrap px-3 py-2.5 text-[12px] font-medium text-ink-subtle first:pl-6 last:pr-6">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {board.queues.map(({ collegeId, collegeName, queue }) => {
                      const load = queue ? queue.evaluations.queued + queue.runs.queued + queue.evaluations.dispatched + queue.runs.dispatched : 0;
                      const state = !queue ? "Down" : load > 0 ? "Busy" : "Idle";
                      const cells = queue
                        ? [queue.evaluations.queued, queue.evaluations.dispatched, age(queue.evaluations.oldest_waiting_at), queue.evaluations.failed_last_hour, queue.runs.queued, age(queue.runs.oldest_waiting_at)]
                        : Array<string>(6).fill("–");
                      return (
                        <tr key={collegeId} className="transition-colors hover:bg-hover">
                          <th scope="row" className="min-w-44 py-3 pl-6 pr-3 font-medium text-ink">
                            {collegeName}
                          </th>
                          <td className="px-3 py-3">
                            <span className={cn("inline-flex items-center gap-1.5", state === "Busy" ? "text-warning" : state === "Down" ? "text-danger" : "text-ink-muted")}>
                              <span aria-hidden className={cn("size-1.5 rounded-full", state === "Busy" ? "bg-warning" : state === "Down" ? "bg-danger" : "bg-success")} />
                              {state}
                            </span>
                          </td>
                          {cells.map((cell, index) => (
                            <td key={index} className={cn("whitespace-nowrap px-3 py-3 tabular-nums last:pr-6", cell === 0 || cell === "–" ? "text-ink-subtle" : "text-ink")}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <section aria-label="Services" className={cn(card, "overflow-hidden")}>
          <CardHead title="Services" note="Response time of each check." href="/admin/status" link="System status" />
          {services.length === 0 ? (
            <p className="border-t border-line px-6 py-4 text-[13.5px] text-ink-muted">The health check did not answer.</p>
          ) : (
            <ServiceList services={services} />
          )}
        </section>
      </div>
    </div>
  );
}

function IncidentRow({ incident }: { incident: Incident }) {
  const critical = incident.severity === "critical";
  const Icon = critical ? WarningCircle : Warning;
  const className = cn("flex items-start gap-3 px-6 py-4", critical ? "bg-danger/5" : "bg-warning/5");
  const body = (
    <>
      <Icon aria-hidden weight="fill" className={cn("mt-0.5 size-4 shrink-0", critical ? "text-danger" : "text-warning")} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-ink">
          <span className="sr-only">{incident.severity}: </span>
          {incident.title}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-muted">{incident.detail}</span>
      </span>
    </>
  );
  return incident.href ? (
    <Link href={incident.href} className={cn(className, "transition-colors hover:bg-hover")}>
      {body}
      <CaretRight aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
