import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { deleteExam } from "@/app/staff/exams/actions";
import { BatchesDialog } from "@/app/staff/exams/batches-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import type { ExamVersion } from "@/lib/api-types";
import { collegeHref } from "@/lib/links";
import { cn, formatDuration, formatWindow } from "@/lib/utils";
import { CollegeLink } from "@/components/college-link";

export const STATE_LABEL = { draft: "Draft", live: "Live now", next: "Scheduled", closed: "Closed" } as const;

export function examState(version: ExamVersion, now: number): "draft" | "live" | "next" | "closed" {
  if (version.status !== "published") return "draft";
  return Date.parse(version.closes_at) <= now ? "closed" : Date.parse(version.opens_at) <= now ? "live" : "next";
}

/** Clicking an exam anywhere on the dashboard opens this, not a new page. */
export function ExamPeek({ exam, now, className, children, label }: { exam: { exam: { id: string }; version: ExamVersion; college?: { id: string; name: string } }; now: number; className?: string; children: React.ReactNode; label?: string }) {
  const { version } = exam;
  const state = examState(version, now);
  const id = exam.exam.id;
  return (
    <Dialog>
      <DialogTrigger aria-label={label} className={cn("text-left", className)}>
        {children}
      </DialogTrigger>
      <DialogContent title={version.title} description={formatWindow(version.opens_at, version.closes_at)}>
        <div className="p-6 pt-4">
          <dl className="flex flex-wrap gap-px overflow-hidden rounded-[8px] border border-line bg-line">
            {[
              ["State", STATE_LABEL[state]],
              ["Duration", formatDuration(version.duration_seconds)],
              ["Version", `v${version.version_number}`],
            ].map(([term, value]) => (
              <div key={term} className="flex-1 basis-28 bg-surface px-4 py-2.5">
                <dt className="text-[12px] text-ink-subtle">{term}</dt>
                <dd className={cn("mt-0.5 text-[13.5px] font-medium", term === "State" && state === "live" ? "text-warning" : "text-ink")}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <DialogFooter>
            <Button asChild>
              <CollegeLink href={collegeHref(`/staff/exams/${id}`, exam.college?.id)}>
                Open exam
              </CollegeLink>
            </Button>
            {state !== "draft" && !exam.college && (
              <BatchesDialog
                examId={id}
                version={version}
                closed={state === "closed"}
                trigger={
                  <Button type="button" variant="secondary">
                    Batches
                  </Button>
                }
              />
            )}
            {(state === "live" || state === "closed") && (
              <Button asChild variant="secondary">
                <CollegeLink href={collegeHref(`/staff/exams/${id}/monitor`, exam.college?.id)}>
                  Monitor
                </CollegeLink>
              </Button>
            )}
            {state === "closed" && (
              <Button asChild variant="secondary">
                <CollegeLink href={collegeHref(`/staff/exams/${id}/results`, exam.college?.id)}>
                  Results
                </CollegeLink>
              </Button>
            )}
            <Button asChild variant="secondary">
              <CollegeLink href={collegeHref(`/staff/exams/${id}/preview`, exam.college?.id)}>
                Preview
              </CollegeLink>
            </Button>
            {state === "draft" && !exam.college && (
              <ConfirmDelete
                label="Delete exam"
                title={`Delete ${version.title}?`}
                description="It has never been published. A published exam cannot be deleted."
                confirmText={version.title}
                // Bound, not wrapped: server pages render this too, and only a server action may cross to the dialog.
                onConfirm={deleteExam.bind(null, id)}
              />
            )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
