import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ExamVersion, ExamVersionContent, SebPolicy } from "@/lib/api-types";
import { cn, formatDuration, formatScoreText, formatWindow } from "@/lib/utils";
import { publishExam } from "../actions";
import { ExamContents } from "./contents";
import { Block } from "./exam-blocks";
import { FormDialog } from "./form-dialog";
import { Lockdown } from "./lockdown";
import { readiness } from "./readiness";

const ICON = { ok: CheckCircle, warning: WarningCircle, blocked: XCircle } as const;
const TONE = { ok: "text-success", warning: "text-warning", blocked: "text-danger" } as const;

/** Step three: read the exam as a whole, set the lab lockdown if wanted, and publish, which cannot be undone. */
export function ReviewStep({
  tenantId,
  examId,
  version,
  content,
  seb,
  viewerIP,
  total,
  answered,
  now,
}: {
  tenantId: string;
  examId: string;
  version: ExamVersion;
  content: ExamVersionContent;
  seb: SebPolicy | null;
  viewerIP: string | null;
  total: number;
  answered: number;
  now: number;
}) {
  const checks = readiness(content, version.opens_at, version.closes_at, now);
  const blocked = checks.some((check) => check.state === "blocked");
  const facts = [
    { label: "Open to start", value: formatWindow(version.opens_at, version.closes_at) },
    { label: "Each student gets", value: formatDuration(version.duration_seconds) },
    { label: "Questions each", value: String(answered) },
    { label: "Marks", value: formatScoreText(total) },
  ];
  return (
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <Block
          title={version.title}
          note="This is what you are publishing."
          actions={
            <>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/staff/exams/${examId}?step=details`}>Edit details</Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/staff/exams/${examId}?step=questions`}>Edit questions</Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/staff/exams/${examId}/preview`}>See as a student</Link>
              </Button>
            </>
          }
        >
          <dl className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="bg-surface px-6 py-3">
                <dt className="text-[12.5px] text-ink-muted">{fact.label}</dt>
                <dd className="text-[14px] font-medium text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
          <ExamContents examId={examId} version={version} content={content} />
        </Block>
        <Lockdown tenantId={tenantId} examId={examId} title={version.title} seb={seb} viewerIP={viewerIP} />
      </div>

      <Block title="Publish" note="A published exam cannot change. You choose who writes it next." className="xl:sticky xl:top-3">
        <ul aria-label="Checks" className="space-y-2 border-t border-line px-6 py-4">
          {checks.map((check) => {
            const Icon = ICON[check.state];
            return (
              <li key={check.id} className="flex items-start gap-2 text-[13px] text-ink">
                <Icon aria-hidden weight="fill" className={cn("mt-0.5 size-4 shrink-0", TONE[check.state])} />
                <span>
                  <span className="sr-only">{check.state === "ok" ? "Ready: " : check.state === "warning" ? "Check: " : "Needed: "}</span>
                  {check.text}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-line px-6 py-4">
          {blocked ? (
            <Button asChild className="w-full !rounded-[8px]">
              <Link href={`/staff/exams/${examId}?step=questions`}>Add questions</Link>
            </Button>
          ) : (
            <FormDialog
              trigger={
                <Button type="button" className="w-full !rounded-[8px]">
                  Publish exam
                </Button>
              }
              title={`Publish ${version.title}?`}
              description="Questions, marks, timing and instructions are fixed from now on. Students see nothing until you assign it."
              action={publishExam}
              submitLabel="Publish now"
            >
              <input type="hidden" name="exam_id" value={examId} />
              <input type="hidden" name="version_id" value={version.id} />
            </FormDialog>
          )}
        </div>
      </Block>
    </div>
  );
}
