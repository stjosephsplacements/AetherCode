import type { Metadata } from "next";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { Badge } from "@/components/ui/card";
import { latestVersion } from "@/lib/server/exams";
import { Block, ExamHeader, Figures, examWrap } from "../../exam-blocks";
import type { AttemptReview, Snapshot } from "@/lib/api-types";
import { paginate } from "@/lib/paginate";
import { GatewayError, gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { listAllStudents } from "@/lib/server/students";
import { formatDateTime, formatScoreText, formatTime, languageName } from "@/lib/utils";

export const metadata: Metadata = { title: "Attempt" };

/** The attempt's event log in staff words. Saves are not logged; submits and hand-in are. */
function describe(event: AttemptReview["events"][number]): string {
  const payload = event.payload;
  switch (event.event_type) {
    case "submission.attempt.started.v1":
      return "Started the exam";
    case "submission.attempt.deadline_extended.v1":
      return `Given ${Math.round(Number(payload.seconds) / 60)} minutes of extra time`;
    case "submission.attempt.submitted.v1":
      return payload.reason === "time_up" ? "Time ran out; the saved code was handed in" : "Ended the test";
    case "submission.attempt.grading.v1":
      return "Grading started";
    case "submission.attempt.graded.v1":
      return "Graded";
    case "submission.attempt.cancelled.v1":
      return "Attempt cancelled";
    case "submission.attempt.integrity.v1":
      return ({
        blur: "Left the exam window",
        paste: "Tried to paste from outside the exam (blocked)",
        fullscreen_exit: "Left fullscreen",
        phone_detected: "Phone detected (GPU)",
        multiple_faces: "Multiple people in frame",
        face_missing: "No face in frame",
        gaze_away: "Looking away from screen",
      } as Record<string, string>)[String(payload.kind)] ?? "Integrity event";
    default:
      return event.event_type.replace(/^submission\./, "").replace(/\.v\d+$/, "").replaceAll(/[._]/g, " ");
  }
}

/** The most snapshots the API returns for one attempt. */
const SNAPSHOT_LIMIT = 200;

export default async function AttemptPage({ params, searchParams }: { params: Promise<{ examId: string; attemptId: string }>; searchParams: Promise<{ events?: string; snapshots?: string }> }) {
  const staff = await requireCollege();
  const { examId, attemptId } = await params;
  let data;
  try {
    const [version, review, students, snapshots] = await Promise.all([
      latestVersion(staff.tenantId, examId),
      gateway<AttemptReview>(`/submission/v1/tenants/${staff.tenantId}/attempts/${attemptId}/review`),
      listAllStudents(staff.tenantId),
      // Webcam evidence is behind VIEW_STUDENT_PII: no permission (403) means no section, any other failure is shown.
      gateway<Snapshot[]>(`/submission/v1/tenants/${staff.tenantId}/attempts/${attemptId}/snapshots?limit=${SNAPSHOT_LIMIT}`).catch(
        (error: unknown) => {
          if (error instanceof GatewayError && error.status === 403) return null;
          throw error;
        },
      ),
    ]);
    if (!version) throw new Error("This exam has no version.");
    data = { version, review, roll: students.find((student) => student.principal_id === review.attempt.candidate_id)?.enrollment_number, snapshots };
  } catch (error) {
    return (
      <>
        <PageHeader title="Attempt" />
        <LoadError error={error} />
      </>
    );
  }
  const { version, review, roll, snapshots } = data;
  const pages = await searchParams;
  const snapshotPage = paginate(snapshots ?? [], pages.snapshots, 24);
  const eventPage = paginate(review.events, pages.events);
  const { attempt } = review;

  const state = attempt.lifecycle_state;

  return (
    <div className={examWrap}>
      <ExamHeader
        examId={examId}
        version={version}
        status={false}
        tab="monitor"
        title={roll ?? attempt.candidate_id.slice(0, 8)}
        meta={`${attempt.title ?? "Exam"}. Deadline ${formatDateTime(attempt.submission_deadline)}.`}
        back={{ href: `/staff/exams/${examId}/monitor`, label: "Live monitor" }}
        actions={<Badge tone={state === "graded" ? "success" : state === "active" ? "brand" : "neutral"}>{`Attempt ${state}`}</Badge>}
      />
      <Figures
        items={[
          review.score
            ? { label: "Score", value: formatScoreText(Number(review.score.score)), note: `out of ${formatScoreText(Number(review.score.maximum_score))}` }
            : { label: "Score", value: "-", note: "not graded yet" },
          { label: "Started", value: attempt.started_at ? formatTime(attempt.started_at) : "-", note: attempt.started_at ? formatDateTime(attempt.started_at) : "not started" },
          { label: "Handed in", value: attempt.submitted_at ? formatTime(attempt.submitted_at) : "-", note: attempt.submitted_at ? formatDateTime(attempt.submitted_at) : "still open or never handed in" },
          { label: "Events", value: review.events.length, note: "in the activity log" },
        ]}
      />

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {review.items.map((item, index) => (
            <Block
              key={item.exam_item_id}
              title={`${item.position ?? index + 1}. ${item.title ?? "Question"}`}
              note={item.latest_answer ? `${languageName(item.latest_answer.language)}, save ${item.latest_answer.revision_number}, ${formatDateTime(item.latest_answer.saved_at)}` : undefined}
              actions={
                <span className="text-[13px] tabular-nums text-ink-muted">
                  Best {item.best_score === null ? "-" : formatScoreText(Number(item.best_score))} of {formatScoreText(Number(item.maximum_score))} marks
                </span>
              }
            >
              {item.latest_answer ? (
                <pre className="max-h-[480px] overflow-auto border-t border-line bg-canvas px-6 py-4 font-mono text-[13px] leading-relaxed text-ink">{item.latest_answer.source}</pre>
              ) : (
                <p className="border-t border-line px-6 py-5 text-[13px] text-ink-muted">No code saved.</p>
              )}
              {item.evaluations.length > 0 && (
                <ul className="divide-y divide-line border-t border-line text-[13px]">
                  {item.evaluations.map((evaluation) => (
                    <li key={`${evaluation.queued_at}-${evaluation.revision_number}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2.5 text-ink-muted">
                      <span className="tabular-nums">{formatTime(evaluation.queued_at)}</span>
                      <span className="font-medium text-ink">{evaluation.origin === "item_submit" ? "Submit" : "Hand-in"}</span>
                      <span>save {evaluation.revision_number}</span>
                      <span>
                        {Object.entries(evaluation.verdict_counts)
                          .map(([verdict, count]) => `${count} ${verdict.replaceAll("_", " ")}`)
                          .join(", ") || evaluation.lifecycle_state}
                      </span>
                      {evaluation.score !== null && <span className="ml-auto tabular-nums text-ink">{formatScoreText(Number(evaluation.score))} marks</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Block>
          ))}

          {snapshots !== null && snapshots.length > 0 && (
            <Block title="Webcam snapshots" note={snapshots.length >= SNAPSHOT_LIMIT ? `Showing the newest ${SNAPSHOT_LIMIT} pictures; earlier ones are not listed.` : undefined}>
              <div className="flex flex-wrap gap-2 border-t border-line px-6 py-4">
                {snapshotPage.rows.map((snap) => (
                  <a key={snap.id} href={snap.url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived presigned URL */}
                    <img src={snap.url} width={120} height={90} title={snap.captured_at} alt={`Snapshot at ${snap.captured_at}`} className="rounded-[8px] border border-line object-cover" />
                  </a>
                ))}
              </div>
              {snapshotPage.pages > 1 && (
                <div className="border-t border-line px-6 pb-3">
                  <Pager meta={snapshotPage} param="snapshots" noun="snapshots" />
                </div>
              )}
            </Block>
          )}
        </div>

        <Block title="Activity">
          <ol className="divide-y divide-line border-t border-line">
            {eventPage.rows.map((event, index) => (
              <li key={index} className="px-6 py-2.5">
                <p className="text-[13.5px] text-ink">{describe(event)}</p>
                <p className="text-[12px] tabular-nums text-ink-subtle">{formatDateTime(event.occurred_at)}</p>
              </li>
            ))}
          </ol>
          {eventPage.pages > 1 && (
            <div className="border-t border-line px-6 pb-3">
              <Pager meta={eventPage} param="events" noun="events" />
            </div>
          )}
        </Block>
      </div>
    </div>
  );
}
