import Link from "next/link";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { JudgeMetrics } from "@/components/staff/judge-metrics";
import ServicesBoard from "@/components/staff/services-board";
import type { GradingQueue, Tenant } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { fetchAllPages } from "@/lib/server/fetch-all";
import { gateway } from "@/lib/server/gateway";
import { serviceHealth } from "@/lib/server/status";
import { requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { type Figure, StatusSummary } from "./summary";

/** Shared by `/staff/status` and `/admin/status`, so each keeps its own shell. */
export async function StatusScreen({ basePath }: { basePath: "/staff/status" | "/admin/status" }) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");

  // A platform administrator's list of colleges names the one being checked, or supplies one.
  const tenants = staff.isPlatformAdmin ? await fetchAllPages<Tenant>("/tenant/v1/tenants").catch(() => [] as Tenant[]) : [];
  const fallback = staff.tenantId ? null : (tenants.find((tenant) => tenant.status === "active") ?? tenants[0] ?? null);
  const tenantId = staff.tenantId ?? fallback?.id ?? null;
  const college = tenants.find((tenant) => tenant.id === tenantId)?.display_name;

  const [health, queue] = await Promise.all([
    tenantId ? serviceHealth(tenantId).catch(() => null) : null,
    tenantId ? gateway<GradingQueue>(`/submission/v1/tenants/${tenantId}/grading-queue`).catch(() => null) : null,
  ]);

  const waiting = queue ? queue.evaluations.queued + queue.evaluations.dispatched + queue.runs.queued + queue.runs.dispatched : 0;
  const failedOpen = queue?.failed_open ?? 0;
  const figures: Figure[] = queue
    ? [
        { label: "Waiting for the judge", value: String(waiting), note: waiting ? "Submissions and sample runs" : "Nothing waiting" },
        {
          label: "Graded in the last hour",
          value: String(queue.evaluations.completed_last_hour),
          note: queue.evaluations.failed_last_hour ? `${queue.evaluations.failed_last_hour} failed` : "No failures",
          alert: queue.evaluations.failed_last_hour > 0,
        },
        { label: "Failed, awaiting review", value: String(failedOpen), note: failedOpen ? "Review and retry" : "Open the failed queue", href: `${basePath}/failed` },
      ]
    : [];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <LiveRefresh topics={["grading"]} />
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">System status</h1>
          <p className="text-[13px] text-ink-muted">Are the services up, and is the judge keeping up?</p>
        </div>
        <p className="text-[12.5px] text-ink-subtle">Updates while this page is open.</p>
      </header>

      {!tenantId ? (
        <section className={cn(card, "px-6 py-10 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No college yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            {staff.isPlatformAdmin ? (
              <>
                Services and judge queues are checked for a college.{" "}
                <Link href="/admin/colleges" className="font-medium text-brand hover:underline">
                  Add one in Colleges
                </Link>
                .
              </>
            ) : (
              "Your account is not tied to a college yet."
            )}
          </p>
        </section>
      ) : (
        <>
          <StatusSummary initial={health} figures={figures} />
          {/* Side by side the two cards share a height, their rows taking up the difference. */}
          <div className="grid gap-3 xl:grid-cols-2">
            <ServicesBoard initial={health} />
            <section aria-label="Judge queue" className={cn(card, "flex flex-col overflow-hidden")}>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-6 py-5">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Judge queue</h2>
                  <p className="mt-1 text-[13px] text-ink-muted">{college ? `For ${college}, ` : ""}the last hour of verdicts.</p>
                </div>
                {staff.isPlatformAdmin && (
                  <Link href="/admin/explore" className="shrink-0 text-[13px] font-medium text-brand hover:underline">
                    Change college
                  </Link>
                )}
              </div>
              {queue ? (
                <JudgeMetrics queue={queue} className="flex-1 gap-0 divide-y divide-line border-t border-line md:grid-cols-1 md:gap-0 [&>section]:px-6 [&>section]:py-5" />
              ) : (
                <p className="border-t border-line px-6 py-4 text-[13.5px] text-ink-muted">The judge queue could not be loaded for this college.</p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
