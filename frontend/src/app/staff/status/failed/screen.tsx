import { ArrowLeft } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { redirect } from "next/navigation";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { ActionForm } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import type { FailedGradingJobsPage } from "@/lib/api-types";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { cn, formatDateTime } from "@/lib/utils";
import { retryAllFailedJobs, retryFailedJob } from "./actions";
import { DismissJob } from "./dismiss-job";

const KIND = { evaluation: "Submission", run: "Sample run" } as const;

/** Grading jobs that gave up, for `/staff/status/failed` and `/admin/status/failed`. */
export async function FailedGradingScreen({ basePath }: { basePath: "/staff/status" | "/admin/status" }) {
  const staff = await requireCollege();
  if (!staff.canManageAccounts) redirect(basePath);

  let data: FailedGradingJobsPage;
  try {
    data = await gateway<FailedGradingJobsPage>(`/submission/v1/tenants/${staff.tenantId}/grading-queue/failed?limit=100`);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Failed grading" />
        <LoadError error={error} />
      </div>
    );
  }

  return (
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <Link href={basePath} aria-label="Back to System status" className="grid size-8 shrink-0 place-items-center self-center rounded-[8px] text-ink-subtle transition-colors hover:bg-hover hover:text-ink">
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Failed grading</h1>
          <p className="text-[13px] text-ink-muted">Summaries never include candidate source.</p>
        </div>
        {data.total > 0 && (
          <ActionForm action={retryAllFailedJobs} submitLabel="Retry all" className="flex flex-wrap items-center gap-3 space-y-0">
            <span className="sr-only">Retry every open failure</span>
          </ActionForm>
        )}
      </header>

      {data.items.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No open failures.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">A grading job that gives up appears here, to retry or dismiss.</p>
        </section>
      ) : (
        <section aria-label="Open failures" className={cn(card, "overflow-hidden")}>
          <h2 className="px-6 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">
            {plural(data.total, "open failure")}
            {data.total > data.items.length && <span className="font-normal text-ink-muted">, showing {data.items.length}</span>}
          </h2>
          <ul className="divide-y divide-line border-t border-line">
            {data.items.map((job) => (
              <li key={job.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-6 py-4">
                <div className="min-w-0 flex-1 basis-80">
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] tabular-nums text-ink-subtle">
                    <span className="rounded-pill border border-warning/40 bg-warning/10 px-2 py-0.5 text-[11.5px] font-medium text-warning">{KIND[job.kind] ?? job.kind}</span>
                    <span>{job.failed_at ? formatDateTime(job.failed_at) : "Time unknown"}</span>
                    <span>{plural(job.dispatch_attempts, "attempt")}</span>
                  </p>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">{job.error_summary}</p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <ActionForm action={retryFailedJob} submitLabel="Retry" submitVariant="secondary" className="space-y-2">
                    <input type="hidden" name="job_id" value={job.id} />
                  </ActionForm>
                  <DismissJob jobId={job.id} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
