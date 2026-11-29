"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { LocalPager } from "@/components/staff/pager";
import { Table } from "@/components/staff/page-header";
import { ActionForm, Checkbox, Field, FormMessage, SubmitButton, TextArea, TextInput, initialActionState } from "@/components/staff/form";
import { Badge } from "@/components/ui/card";
import type { ExamMonitor, MonitorCandidate } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { paginate } from "@/lib/paginate";
import { formatCountdown, useNow } from "@/lib/client/use-now";
import { formatDateTime, formatScoreText, formatTime } from "@/lib/utils";
import { Blank, Block, Figures } from "../exam-blocks";
import { extendTime, postAnnouncement, setIntegrity, setResultsRelease } from "./actions";

type Tone = "neutral" | "success" | "warning" | "danger" | "brand";
type Status = { label: string; tone: Tone; inProgress: boolean };

/**
 * How one candidate's row reads on the monitor. `now` is null during the
 * first render (server and hydration), so the clock must not decide the
 * status before the browser has a time.
 */
export function candidateStatus(candidate: MonitorCandidate, now: number | null): Status {
  switch (candidate.lifecycle_state) {
    case null:
      return { label: "Not started", tone: "neutral", inProgress: false };
    case "active": {
      const left = now === null || !candidate.submission_deadline ? null : Date.parse(candidate.submission_deadline) - now;
      // Past the deadline the expiry worker is about to close the attempt, and
      // the server refuses extra time, so the row stops offering it.
      if (left !== null && left <= 0) return { label: "Time up", tone: "warning", inProgress: false };
      return { label: "In progress", tone: left !== null && left < 5 * 60_000 ? "warning" : "brand", inProgress: true };
    }
    case "submitted":
    case "grading":
      return { label: "Grading", tone: "neutral", inProgress: false };
    case "graded":
      return { label: "Graded", tone: "success", inProgress: false };
    case "expired":
      return { label: "Time up", tone: "neutral", inProgress: false };
    default:
      return { label: "Cancelled", tone: "danger", inProgress: false };
  }
}

export function MonitorBoard({
  examId,
  versionId,
  monitor,
  rollNumber,
  authorNames = {},
  cameras,
}: {
  examId: string;
  versionId: string;
  monitor: ExamMonitor;
  rollNumber: Record<string, string>;
  authorNames?: Record<string, string>;
  /** The camera grid, placed under the students. */
  cameras: React.ReactNode;
}) {
  const now = useNow(1000);
  const [studentPage, setStudentPage] = useState(1);
  const [notePage, setNotePage] = useState(1);

  const rows = monitor.candidates
    .map((candidate) => ({ candidate, roll: rollNumber[candidate.candidate_id] ?? candidate.candidate_id.slice(0, 8), status: candidateStatus(candidate, now) }))
    .sort((a, b) => a.roll.localeCompare(b.roll));
  const counts = {
    assigned: rows.length,
    inProgress: rows.filter((row) => row.status.inProgress).length,
    finished: rows.filter((row) => row.candidate.submitted_at).length,
    notStarted: rows.filter((row) => !row.candidate.attempt_id).length,
  };
  const students = paginate(rows, studentPage);
  const notes = paginate(monitor.announcements, notePage);
  const hidden = (
    <>
      <input type="hidden" name="exam_id" value={examId} />
      <input type="hidden" name="exam_version_id" value={versionId} />
    </>
  );

  const full = "w-full !rounded-[8px]";

  return (
    <>
      <LiveRefresh topics={["attempts", "grading"]} fallbackSeconds={15} />
      <Figures
        items={[
          { label: "Assigned", value: counts.assigned },
          { label: "In progress", value: counts.inProgress },
          { label: "Handed in", value: counts.finished },
          { label: "Not started", value: counts.notStarted },
        ]}
      />

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <Block title="Students">
            {rows.length === 0 ? (
              <Blank title="Nobody is assigned yet." className="border-t border-line">
                Assign a batch to this exam in its setup page.
              </Blank>
            ) : (
              <Table flush head={["Roll number", "Status", "Time left", "Answered", "Flags", "Score", ""]}>
                {students.rows.map(({ candidate, roll, status }) => (
                  <tr key={candidate.candidate_id}>
                    <td className="px-4 py-2.5 font-mono text-[13px] text-ink">
                      {candidate.attempt_id ? (
                        <Link href={`/staff/exams/${examId}/attempts/${candidate.attempt_id}`} className="underline underline-offset-4">
                          {roll}
                        </Link>
                      ) : (
                        roll
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-ink-muted">
                      {status.inProgress && candidate.submission_deadline && now !== null
                        ? formatCountdown(Date.parse(candidate.submission_deadline) - now)
                        : candidate.submitted_at
                          ? formatDateTime(candidate.submitted_at)
                          : "-"}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-ink">{candidate.attempt_id ? candidate.items_answered : "-"}</td>
                    <td className="px-4 py-2.5">
                      {candidate.flags > 0 ? (
                        <Badge tone={candidate.flags >= 5 ? "danger" : "warning"} title="Left the window, left fullscreen or pasted from outside">
                          {candidate.flags}
                        </Badge>
                      ) : (
                        <span className="text-ink-subtle">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-ink">
                      {candidate.score === null ? "-" : formatScoreText(Number(candidate.score))}
                      {candidate.maximum_score !== null && <span className="text-ink-muted"> / {formatScoreText(Number(candidate.maximum_score))}</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {status.inProgress && candidate.attempt_id && <ExtendOne hidden={hidden} attemptId={candidate.attempt_id} roll={roll} />}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
            {students.pages > 1 && (
              <div className="border-t border-line px-6 pb-3">
                <LocalPager meta={students} onPage={setStudentPage} noun="students" />
              </div>
            )}
          </Block>
          {cameras}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Block title="Extra time for everyone" note="Added to every attempt still in progress, for example after a lab outage.">
            <div className="border-t border-line px-6 py-4">
              <ActionForm action={extendTime} submitLabel="Add time" submitVariant="secondary" submitClassName={full}>
                {hidden}
                <Field label="Minutes" htmlFor="extend-all">
                  <TextInput id="extend-all" name="minutes" type="number" min={1} max={240} defaultValue={10} required />
                </Field>
              </ActionForm>
            </div>
          </Block>

          <Block title="Announcement" note="Shown on every student's exam screen.">
            <div className="border-t border-line px-6 py-4">
              <ActionForm action={postAnnouncement} submitLabel="Send to everyone" submitVariant="secondary" submitClassName={full}>
                {hidden}
                <Field label="Message" htmlFor="announcement">
                  <TextArea id="announcement" name="body" maxLength={2000} required className="min-h-20" />
                </Field>
              </ActionForm>
            </div>
            {monitor.announcements.length > 0 && (
              <>
                <ul aria-label="Sent announcements" className="divide-y divide-line border-t border-line">
                  {notes.rows.map((note) => (
                    <li key={note.id} className="px-6 py-3">
                      <p className="whitespace-pre-wrap text-[13.5px] text-ink [overflow-wrap:anywhere]">{note.body}</p>
                      <p className="mt-0.5 text-[12px] text-ink-subtle">
                        {formatTime(note.created_at)}
                        {note.created_by && authorNames[note.created_by] && ` by ${authorNames[note.created_by]}`}
                      </p>
                    </li>
                  ))}
                </ul>
                {notes.pages > 1 && (
                  <div className="border-t border-line px-6 pb-3">
                    <LocalPager meta={notes} onPage={setNotePage} noun="announcements" />
                  </div>
                )}
              </>
            )}
          </Block>

          <ReleasePanel hidden={hidden} releasedAt={monitor.results_released_at} />

          <Block title="Integrity" note="Leaving the exam window is always flagged. Outside Safe Exam Browser you can also require these.">
            <div className="border-t border-line px-6 py-4">
              <ActionForm action={setIntegrity} submitLabel="Save integrity settings" submitVariant="secondary" submitClassName={full}>
                {hidden}
                <label className="flex items-center gap-2 text-sm text-ink">
                  <Checkbox name="require_fullscreen" defaultChecked={monitor.require_fullscreen} />
                  Require fullscreen
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <Checkbox name="block_external_paste" defaultChecked={monitor.block_external_paste} />
                  Block pasting from outside the exam
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <Checkbox name="webcam_required" defaultChecked={monitor.webcam_required} />
                  Require webcam (captures periodic snapshots)
                </label>
              </ActionForm>
            </div>
          </Block>
        </div>
      </div>
    </>
  );
}

function ExtendOne({ hidden, attemptId, roll }: { hidden: React.ReactNode; attemptId: string; roll: string }) {
  const [state, action] = useActionState(extendTime, initialActionState);
  return (
    <form action={action} className="flex items-center justify-end gap-2">
      {hidden}
      <input type="hidden" name="attempt_id" value={attemptId} />
      <FormMessage state={state} />
      <TextInput aria-label={`Minutes for ${roll}`} name="minutes" type="number" min={1} max={240} defaultValue={5} required className="h-8 w-16" />
      <SubmitButton variant="secondary" className="h-8 !rounded-[8px]">
        Add
      </SubmitButton>
    </form>
  );
}

function ReleasePanel({ hidden, releasedAt }: { hidden: React.ReactNode; releasedAt: string | null }) {
  const [state, action] = useActionState(setResultsRelease, initialActionState);
  return (
    <Block title="Results" note={releasedAt ? `Released ${formatDateTime(releasedAt)}. Students see their score per question.` : "Hidden. Students see only that they handed in."}>
      <form
        action={action}
        onSubmit={(event) => {
          if (!releasedAt && !confirm("Release results? Every student who handed in sees their score.")) event.preventDefault();
        }}
        className="space-y-3 border-t border-line px-6 py-4"
      >
        {hidden}
        <input type="hidden" name="released" value={releasedAt ? "false" : "true"} />
        <FormMessage state={state} />
        <SubmitButton variant={releasedAt ? "secondary" : "primary"} className="w-full !rounded-[8px]">
          {releasedAt ? "Hide results" : "Release results"}
        </SubmitButton>
      </form>
    </Block>
  );
}
