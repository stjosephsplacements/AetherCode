import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { auditAction } from "@/lib/audit";
import { asAuditEntries } from "@/lib/audit-entries";
import { LiveRefresh } from "@/lib/client/realtime";
import { inColleges } from "@/lib/server/colleges";
import { gateway } from "@/lib/server/gateway";
import { describeAccounts } from "@/lib/server/people";
import type { CollegeRef, StaffContext } from "@/lib/server/staff";
import { TIME_ZONE, cn, formatDateTime } from "@/lib/utils";
import { AuditLog, type AuditRow } from "./audit-log";

/** The most entries one view holds; older ones are a link away. */
const LIMIT = 100;

/** The staff audit, newest first: one college for `/staff/audit`, every college for `/admin/audit`. */
export async function AuditScreen({
  staff,
  colleges,
  platform = false,
  before,
}: {
  staff: StaffContext;
  colleges: CollegeRef[];
  platform?: boolean;
  before?: string;
}) {
  let data;
  try {
    const perCollege = await inColleges(colleges, async (collegeId) => {
      const body = await gateway<unknown>(`/user/v1/tenants/${collegeId}/staff-audit${before ? `?before=${encodeURIComponent(before)}` : ""}`);
      const found = asAuditEntries(body);
      const people = found.length ? await describeAccounts(collegeId, found.map((entry) => entry.principal_id)).catch(() => new Map()) : new Map();
      return { found, people };
    });
    const entries = perCollege
      .flatMap(({ college, value }) =>
        (value?.found ?? []).map((entry) => ({
          ...entry,
          collegeName: college.name,
          person: value?.people.get(entry.principal_id),
        })),
      )
      .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
      .slice(0, LIMIT);
    data = { entries, unreachable: perCollege.filter((entry) => entry.failed).map((entry) => entry.college.name) };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Audit log" />
        <LoadError error={error} />
      </div>
    );
  }

  const { entries, unreachable } = data;
  const last = entries.at(-1);
  const dayOf = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const timeOf = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });
  const rows: AuditRow[] = entries.map((entry, index) => {
    const resourceId = entry.resource_id?.trim() || "";
    const own = entry.principal_id === staff.viewer.principalId;
    return {
      key: `${entry.occurred_at}-${index}`,
      at: formatDateTime(entry.occurred_at),
      day: dayOf.format(new Date(entry.occurred_at)),
      time: timeOf.format(new Date(entry.occurred_at)),
      college: entry.collegeName,
      who: entry.person?.display_name ?? (own ? staff.viewer.displayName : "Unknown account"),
      username: entry.person?.username ?? (own ? staff.viewer.username : ""),
      what: auditAction(entry),
      on: resourceId ? resourceId.slice(0, 8) : "",
      resource: resourceId,
      allowed: entry.allowed !== false,
    };
  });

  const refused = rows.filter((row) => !row.allowed).length;
  const figures = [
    { label: before ? "Older entries shown" : "Latest entries", value: rows.length },
    { label: "Refused", value: refused, alert: refused > 0 },
    { label: "People", value: new Set(entries.map((entry) => entry.principal_id)).size },
    ...(platform ? [{ label: "Colleges checked", value: colleges.length - unreachable.length }] : []),
  ];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      {!before && <LiveRefresh topics={["activity"]} />}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Audit log</h1>
          <p className="text-[13px] text-ink-muted">
            Every change staff made{platform ? " in any college" : " in this college"}, refused attempts included. Kept for 400 days.
          </p>
        </div>
        {before && (
          <Link href="?" className="text-[13px] font-medium text-brand hover:underline">
            Back to newest
          </Link>
        )}
      </header>

      {unreachable.length > 0 && (
        <p role="alert" className={cn(card, "px-6 py-3.5 text-[13.5px] text-warning")}>
          Could not load {plural(unreachable.length, "college")}: {unreachable.join(", ")}.
        </p>
      )}

      {rows.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">{before ? "No older entries." : "Nothing recorded yet."}</h2>
          <p className="mt-2 text-[14px] text-ink-muted">A change made by staff appears here.</p>
        </section>
      ) : (
        <>
          <dl className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
            {figures.map((figure) => (
              <div key={figure.label} className="flex flex-1 basis-40 flex-col-reverse justify-end bg-surface px-6 py-4">
                <dt className="mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
                <dd className={cn("text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums", figure.alert ? "text-danger" : "text-neon-text")}>{figure.value}</dd>
              </div>
            ))}
          </dl>
          <AuditLog rows={rows} several={platform} older={last && rows.length >= LIMIT ? `?before=${encodeURIComponent(last.occurred_at)}` : null} />
        </>
      )}
    </div>
  );
}
