"use client";

import { useState } from "react";
import { Dialog, DialogCancel, DialogContent, DialogFooter, DialogTrigger, dialogFooter } from "@/components/ui/dialog";
import { plural } from "@/app/admin/_dashboard/blocks";
import type { ExamVersion } from "@/lib/api-types";
import { isoToCollegeTime } from "@/lib/utils";
import { AssignForm } from "./[examId]/assign-form";
import { type ExamAssignments, loadAssignments } from "./assignments";

/**
 * Which batches (or departments) write a published exam, and assigning more, without opening the exam. A closed
 * exam only lists them: nobody new can start it.
 */
export function BatchesDialog({ examId, version, closed, trigger }: { examId: string; version: ExamVersion; closed: boolean; trigger: React.ReactNode }) {
  const { id: versionId, title } = version;
  const [data, setData] = useState<ExamAssignments | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await loadAssignments(versionId);
    setError(result.error ?? null);
    if (result.data) setData(result.data);
  }

  return (
    <Dialog onOpenChange={(open) => open && void load()}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={`Who writes ${title}`} description={closed ? "This exam has closed." : "Students in an assigned batch see the exam on their dashboard."} className="w-[min(94vw,760px)]">
        <div className="relative min-h-0 space-y-4 overflow-y-auto p-6 pt-4">
          {error && (
            <p role="alert" className="rounded-[8px] bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
          {!data && !error && (
            <p role="status" className="py-6 text-center text-[13px] text-ink-muted">
              Loading
            </p>
          )}
          {data &&
            (data.assigned.length === 0 ? (
              <p className="rounded-[8px] border border-line px-4 py-3 text-[13px] text-warning">No batch is assigned yet, so no student can see this exam.</p>
            ) : (
              <ul aria-label="Assigned" className="divide-y divide-line overflow-hidden rounded-[8px] border border-line">
                {data.assigned.map((rule) => (
                  <li key={rule.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{rule.target}</span>
                      <span className="block text-[12px] text-ink-muted">{rule.window}</span>
                    </span>
                    <span className="text-[12.5px] tabular-nums text-ink-muted">{plural(rule.students, "student")}</span>
                  </li>
                ))}
              </ul>
            ))}
          {data && !closed && (
            <div className="border-t border-line pt-4">
              <AssignForm examId={examId} versionId={versionId} opens={isoToCollegeTime(version.opens_at)} closes={isoToCollegeTime(version.closes_at)} targets={data.targets} onAssigned={() => void load()} modal={{ cancel: <DialogCancel>Close</DialogCancel>, footerClassName: dialogFooter }} />
            </div>
          )}
        </div>
        {/* An open exam's form brings its own Close beside its submit button. */}
        {(closed || !data) && (
          <DialogFooter>
            <DialogCancel>Close</DialogCancel>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
