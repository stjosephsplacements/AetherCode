import { ArrowRight, Buildings, CheckCircle, Scroll, UserGear, WarningCircle, Wrench } from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { Metadata } from "next";
import Link from "next/link";
import { CardHead, CohortBar, ServiceList, card, plural } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { LiveRefresh } from "@/lib/client/realtime";
import { loadIncidents } from "@/lib/server/incidents";
import { requireAdmin } from "@/lib/server/staff";
import { cn, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

const SHORTCUTS: { href: string; title: string; text: string; Icon: Icon }[] = [
  { href: "/admin/colleges", title: "Colleges", text: "Add a college or open its workspace", Icon: Buildings },
  { href: "/admin/admins", title: "Administrators", text: "Choose who runs the platform", Icon: UserGear },
  { href: "/admin/status/failed", title: "Failed jobs", text: "Grading that needs another try", Icon: Wrench },
  { href: "/admin/audit", title: "Audit log", text: "See what staff changed, and when", Icon: Scroll },
];

const SHOWN_INCIDENTS = 3;
const SHOWN_EXAMS = 3;

export default async function AdminHome() {
  const staff = await requireAdmin();
  const board = await loadIncidents(staff).catch(() => null);
  const services = board?.health?.services ?? [];
  const ready = services.filter((service) => service.ready).length;
  const incidents = board?.incidents ?? [];
  const critical = incidents.filter((incident) => incident.severity === "critical").length;
  const live = board?.liveExams ?? [];
  const writing = live.reduce((sum, exam) => sum + exam.inProgress, 0);
  const queues = (board?.queues ?? []).map(({ collegeName, queue }) => ({
    name: collegeName,
    waiting: queue ? queue.evaluations.queued + queue.evaluations.dispatched + queue.runs.queued + queue.runs.dispatched : null,
  }));
  const busiest = Math.max(1, ...queues.map((queue) => queue.waiting ?? 0));
  const gradedHour = (board?.queues ?? []).reduce((sum, { queue }) => sum + (queue?.evaluations.completed_last_hour ?? 0), 0);
  const failedHour = (board?.queues ?? []).reduce((sum, { queue }) => sum + (queue?.evaluations.failed_last_hour ?? 0), 0);
  const colleges = staff.tenants.length;
  const activeColleges = staff.tenants.filter((tenant) => tenant.status === "active").length;

  const verdict = !board
    ? { tone: "danger", title: "The overview did not load.", text: "The platform did not answer. Reload, or check system status." }
    : incidents.length > 0
      ? {
          tone: critical > 0 ? "danger" : "warning",
          title: incidents.length === 1 ? "One thing needs you." : `${incidents.length} things need you.`,
          text: critical > 0 ? `${plural(critical, "problem")} marked critical. Start at the top of the list.` : "Nothing critical, but worth a look.",
        }
      : colleges === 0
        ? { tone: "brand", title: "Add your first college.", text: "Departments, students and exams all belong to a college. Health and queues appear once one exists." }
        : {
            tone: "success",
            title: "All clear.",
            text: live.length ? `${plural(live.length, "exam")} open and nothing is waiting on you.` : "No exam is open and nothing is waiting on you.",
          };

  const vitals = [
    { label: "Writing now", value: writing, note: live.length ? `across ${plural(live.length, "open exam")}` : "no exam open", href: "/admin/incidents" },
    { label: "Graded in the last hour", value: gradedHour, note: failedHour ? `${failedHour} failed` : "no failures", href: "/admin/status" },
    {
      label: "Services ready",
      value: services.length ? `${ready}/${services.length}` : "–",
      note: services.length ? (ready === services.length ? "all answering" : `${services.length - ready} not answering`) : "no reading yet",
      href: "/admin/status",
    },
    { label: "Colleges", value: colleges, note: colleges ? `${activeColleges} active` : "none yet", href: "/admin/colleges" },
  ];

  return (
    // Fills the work area edge to edge: the shell's padding is pulled in, and the middle row takes the spare height.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col sm:-mx-4">
      <LiveRefresh topics={["grading", "attempts", "activity"]} fallbackSeconds={20} />

      <div className="grid flex-1 gap-3 lg:grid-cols-2 xl:grid-cols-3 xl:grid-rows-[auto_minmax(14rem,1fr)_auto]">
        <section aria-label="Platform status" className={cn(card, "flex flex-col overflow-hidden lg:col-span-2")}>
          <div className="flex flex-1 flex-col gap-5 p-6 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2.5 text-[13px] text-ink-muted">
                <span
                  aria-hidden
                  className={cn(
                    "size-2.5 rounded-full ring-4",
                    verdict.tone === "success" && "bg-success ring-success-soft",
                    verdict.tone === "warning" && "bg-warning ring-warning-soft",
                    verdict.tone === "danger" && "bg-danger ring-danger-soft",
                    verdict.tone === "brand" && "bg-brand ring-brand-soft",
                  )}
                />
                {board ? `Checked ${formatDateTime(board.checkedAt)}` : "Not checked"}
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-display-serif)] text-[2.4rem] font-normal leading-[1.05] tracking-[-0.015em] text-ink [text-wrap:balance] sm:text-[3.2rem]">
                {verdict.title}
              </h1>
              <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-muted [text-wrap:pretty]">{verdict.text}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 text-[14px] font-medium">
              {board && colleges === 0 && (
                <Link href="/admin/colleges" className="inline-flex h-10 items-center rounded-control bg-ink px-4 text-canvas transition-opacity hover:opacity-85">
                  Add a college
                </Link>
              )}
              <Link href="/admin/incidents" className="inline-flex h-10 items-center rounded-control border border-line-strong px-4 text-ink transition-colors hover:bg-hover">
                Incident board
              </Link>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-px border-t border-line bg-line md:grid-cols-4">
            {vitals.map((vital) => (
              <li key={vital.label} className="bg-surface">
                <Link href={vital.href} className="group block h-full px-6 py-4 transition-colors hover:bg-hover">
                  <span className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
                    {vital.label}
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                  </span>
                  <span className="mt-2 block text-[2rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{vital.value}</span>
                  <span className="mt-1.5 block text-[12.5px] text-ink-subtle">{vital.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className={cn(card, "flex flex-col overflow-hidden lg:col-span-2 xl:col-span-1 xl:row-span-2")}>
          <CardHead title="Services" note="Time each took to answer the gateway." href="/admin/analytics" link="Analytics" />
          {services.length === 0 ? (
            <Quiet>{colleges === 0 ? "Readings start once a college exists." : "The gateway sent no reading."}</Quiet>
          ) : (
            <ServiceList services={services} className="flex-1 auto-rows-fr md:grid-cols-3 xl:grid-cols-1" />
          )}
        </section>

        <section className={cn(card, "flex flex-col overflow-hidden")}>
          <CardHead title="Needs attention" href="/admin/incidents" link="All incidents" />
          {incidents.length === 0 ? (
            <Quiet>
              {board ? (
                <CheckCircle aria-hidden weight="fill" className="size-8 text-success" />
              ) : (
                <WarningCircle aria-hidden weight="fill" className="size-8 text-danger" />
              )}
              {board ? "Nothing is waiting on you." : "Incidents could not be read."}
            </Quiet>
          ) : (
            <ul className="flex flex-1 flex-col divide-y divide-line border-t border-line">
              {incidents.slice(0, SHOWN_INCIDENTS).map((incident, index) => (
                <li key={`${incident.title}-${index}`} className="flex flex-1">
                  <Link href={incident.href ?? "/admin/incidents"} className="group flex flex-1 items-center gap-4 px-6 py-3 transition-colors hover:bg-hover">
                    <span
                      className={cn(
                        "inline-flex h-6 w-[4.75rem] shrink-0 items-center justify-center rounded-pill text-[12px] font-medium capitalize",
                        incident.severity === "critical" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
                      )}
                    >
                      {incident.severity}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-ink">{incident.title}</span>
                      <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-muted">{incident.detail}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
              {incidents.length > SHOWN_INCIDENTS && (
                <li className="px-6 py-3 text-[13px] text-ink-subtle">And {incidents.length - SHOWN_INCIDENTS} more on the incident board.</li>
              )}
            </ul>
          )}
        </section>

        <section className={cn(card, "flex flex-col overflow-hidden")}>
          <CardHead title="Exams in progress" href="/admin/dashboard" link={live.length > SHOWN_EXAMS ? `All ${live.length}` : "Dashboard"} />
          {live.length === 0 ? (
            <Quiet>No exam is open right now.</Quiet>
          ) : (
            <ul className="flex flex-1 flex-col divide-y divide-line border-t border-line">
              {live.slice(0, SHOWN_EXAMS).map((exam) => (
                <li key={exam.versionId} className="flex flex-1 flex-col justify-center px-6 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <CollegeLink href={`/admin/open?college=${exam.collegeId}&next=${encodeURIComponent(`/staff/exams/${exam.examId}/monitor`)}`} className="truncate text-[14px] font-medium text-ink hover:text-brand">
                      {exam.title}
                    </CollegeLink>
                    <span className="shrink-0 text-[12.5px] tabular-nums text-ink-muted">
                      {exam.handedIn + exam.inProgress} of {exam.assigned} started
                    </span>
                  </div>
                  <CohortBar cohort={exam} className="mt-2 h-1.5" />
                  <p className="mt-1.5 truncate text-[12.5px] text-ink-subtle">
                    {exam.collegeName}, closes {formatDateTime(exam.closesAt)}
                    {exam.flags > 0 && <span className="text-warning">, {plural(exam.flags, "flag")}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cn(card, "flex flex-col overflow-hidden lg:col-span-2 xl:col-span-1")}>
          <CardHead title="Judge queue" note="Waiting or running, by college." href="/admin/status" link="System status" />
          {queues.length === 0 ? (
            <Quiet>No college queues yet.</Quiet>
          ) : (
            <ul className="flex flex-1 flex-col justify-end gap-3 px-6 pb-5">
              {queues.map((queue) => (
                <li key={queue.name} className="grid grid-cols-[minmax(0,1.4fr)_minmax(3rem,1fr)_auto] items-center gap-4 text-[13.5px]">
                  <span className="truncate text-ink">{queue.name}</span>
                  <span aria-hidden className="h-1.5 overflow-hidden rounded-pill bg-hover">
                    <span className="block h-full rounded-pill bg-neon" style={{ width: `${((queue.waiting ?? 0) / busiest) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-ink-muted">
                    {queue.waiting === null ? "No answer" : queue.waiting === 0 ? "Idle" : queue.waiting}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <nav aria-label="Shortcuts" className="min-w-0 lg:col-span-2">
          <ul className="grid h-full grid-cols-2 gap-3 md:grid-cols-4">
            {SHORTCUTS.map(({ href, title, text, Icon }) => (
              <li key={href}>
                <Link href={href} className={cn(card, "group flex h-full flex-col justify-between gap-4 p-5 transition-colors hover:border-line-strong hover:bg-hover")}>
                  <span className="flex items-center justify-between">
                    <Icon aria-hidden className="size-5 text-neon-text" />
                    <ArrowRight aria-hidden className="size-3.5 text-ink-subtle transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span>
                    <span className="block text-[14.5px] font-medium text-ink">{title}</span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-ink-muted">{text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

/** An empty card's message, centred in whatever height the grid gives it. */
function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-6 pt-2 text-center text-[14px] text-ink-muted">{children}</p>;
}
