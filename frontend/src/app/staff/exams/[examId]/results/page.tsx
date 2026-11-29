import { Pager } from "@/components/staff/pager";
import { paginate } from "@/lib/paginate";
import type { Metadata } from "next";
import Link from "next/link";
import { LoadError, PageHeader, Table } from "@/components/staff/page-header";
import { Badge } from "@/components/ui/card";
import type { ExamResult, ExamVersionContent } from "@/lib/api-types";
import { LiveRefresh } from "@/lib/client/realtime";
import { latestVersion } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { listAllStudents } from "@/lib/server/students";
import { formatDateTime, formatScoreText } from "@/lib/utils";
import { Blank, Block, ExamHeader, Figures, examWrap } from "../exam-blocks";
import { ExportButton } from "./export-button";

export const metadata: Metadata = { title: "Results" };

export default async function ResultsPage({ params, searchParams }: { params: Promise<{ examId: string }>; searchParams: Promise<{ page?: string }> }) {
  const staff = await requireCollege();
  const { examId } = await params;
  let data;
  try {
    const version = await latestVersion(staff.tenantId, examId);
    if (!version) throw new Error("This exam has no version.");
    const [results, content, students] = await Promise.all([
      gateway<ExamResult[]>(`/analytics/v1/tenants/${staff.tenantId}/exam-results?exam_version_id=${version.id}&limit=5000`),
      gateway<ExamVersionContent>(`/assessment/v1/tenants/${staff.tenantId}/exam-versions/${version.id}/content`),
      listAllStudents(staff.tenantId),
    ]);
    data = { version, results, content, students };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Results" />
        <LoadError error={error} />
      </div>
    );
  }
  const { version, results, content, students } = data;
  const rollNumber = new Map(students.map((student) => [student.principal_id, student.enrollment_number]));
  const rows = results
    .map((result) => ({ ...result, roll: rollNumber.get(result.candidate_id) ?? result.candidate_id.slice(0, 8) }))
    .sort((a, b) => Number(b.score) - Number(a.score) || a.roll.localeCompare(b.roll));
  const assigned = content.assignment_rules.reduce((sum, rule) => sum + rule.assigned_candidates, 0);
  const paged = paginate(rows, (await searchParams).page);
  const scores = rows.map((row) => Number(row.score));
  const maximum = rows[0] ? Number(rows[0].maximum_score) : 0;
  const average = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;
  const out = (score: number) => (scores.length ? formatScoreText(score) : "-");
  return (
    <div className={examWrap}>
      <LiveRefresh topics={["grading"]} />
      <ExamHeader examId={examId} version={version} tab="results" title="Results" meta="Scores update live as students finish. The best submission per question counts." />
      <Figures
        items={[
          { label: "Assigned", value: assigned, note: "students with this exam" },
          { label: "Graded", value: rows.length, note: "submitted attempts" },
          { label: "Average", value: out(average), note: scores.length ? `out of ${formatScoreText(maximum)}` : "nothing graded yet" },
          { label: "Highest", value: out(Math.max(0, ...scores)), note: scores.length ? `out of ${formatScoreText(maximum)}` : "nothing graded yet" },
        ]}
      />
      <Block
        title="Scores"
        actions={
          rows.length > 0 && (
            <ExportButton
              filename={`${version.title.replace(/[^A-Za-z0-9]+/g, "-")}-results.csv`}
              rows={[
                ["roll_number", "score", "maximum_score", "status", "submitted_at"],
                ...rows.map((row) => [row.roll, row.score, row.maximum_score, row.lifecycle_state, row.submitted_at ?? ""]),
              ]}
            />
          )
        }
      >
        {rows.length === 0 ? (
          <Blank title="No graded attempts yet." className="border-t border-line">
            Scores appear here as students hand in.
          </Blank>
        ) : (
          <Table flush head={["Roll number", "Score", "Status", "Submitted"]}>
            {paged.rows.map((row) => (
              <tr key={row.attempt_id}>
                <td className="px-4 py-2.5 font-mono text-[13px] text-ink">
                  <Link href={`/staff/exams/${examId}/attempts/${row.attempt_id}`} className="underline underline-offset-4">
                    {row.roll}
                  </Link>
                </td>
                <td className="px-4 py-2.5 tabular-nums text-ink">
                  {formatScoreText(Number(row.score))} / {formatScoreText(Number(row.maximum_score))}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={row.lifecycle_state === "graded" ? "success" : "neutral"}>{row.lifecycle_state}</Badge>
                </td>
                <td className="px-4 py-2.5 text-ink-muted">{row.submitted_at ? formatDateTime(row.submitted_at) : "-"}</td>
              </tr>
            ))}
          </Table>
        )}
        {paged.pages > 1 && (
          <div className="border-t border-line px-6 pb-3">
            <Pager meta={paged} noun="attempts" />
          </div>
        )}
      </Block>
    </div>
  );
}
