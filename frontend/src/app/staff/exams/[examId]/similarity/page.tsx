import type { Metadata } from "next";
import Link from "next/link";
import { LoadError, PageHeader, Table } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { Badge } from "@/components/ui/card";
import type { QuestionSimilarity } from "@/lib/api-types";
import { paginate } from "@/lib/paginate";
import { latestVersion } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { listAllStudents } from "@/lib/server/students";
import { languageName } from "@/lib/utils";
import { plural } from "@/app/admin/_dashboard/blocks";
import { Blank, Block, ExamHeader, examWrap } from "../exam-blocks";

export const metadata: Metadata = { title: "Similarity" };

export default async function SimilarityPage({ params, searchParams }: { params: Promise<{ examId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireCollege();
  const { examId } = await params;
  const query = await searchParams;
  let data;
  try {
    const version = await latestVersion(staff.tenantId, examId);
    if (!version) throw new Error("This exam has no version.");
    const [report, students] = await Promise.all([
      gateway<QuestionSimilarity[]>(`/submission/v1/tenants/${staff.tenantId}/exam-versions/${version.id}/similarity`),
      listAllStudents(staff.tenantId),
    ]);
    data = { version, report, roll: new Map(students.map((student) => [student.principal_id, student.enrollment_number])) };
  } catch (error) {
    return (
      <>
        <PageHeader title="Similarity" />
        <LoadError error={error} />
      </>
    );
  }
  const { version, report, roll } = data;
  const student = (program: QuestionSimilarity["pairs"][number]["a"]) => (
    <Link href={`/staff/exams/${examId}/attempts/${program.attempt_id}`} className="font-mono text-[13px] text-ink underline underline-offset-4">
      {roll.get(program.candidate_id) ?? program.candidate_id.slice(0, 8)}
    </Link>
  );

  return (
    <div className={examWrap}>
      <ExamHeader
        examId={examId}
        version={version}
        tab="similarity"
        title="Similarity"
        meta="Pairs whose latest code shares most of its unusual structure, ignoring names, comments and layout. A high score is a reason to look, not proof."
      />
      {report.length === 0 ? (
        <Block title="Pairs">
          <Blank title="No code saved yet." className="border-t border-line">
            Pairs are compared once students have written code.
          </Blank>
        </Block>
      ) : (
        report
          .toSorted((a, b) => (a.position ?? 0) - (b.position ?? 0))
          .map((question) => {
            // Each question pages its own pairs, under its own address parameter.
            const param = `pairs-${question.exam_item_id.slice(0, 8)}`;
            const pairs = paginate(question.pairs, query[param]);
            return (
              <Block
                key={question.exam_item_id}
                title={`${question.position ?? ""}${question.position ? ". " : ""}${question.title ?? "Question"}`}
                note={`${plural(question.programs, "program")} compared`}
              >
                {question.pairs.length === 0 ? (
                  <p className="border-t border-line px-6 py-5 text-[13px] text-ink-muted">No similar pairs.</p>
                ) : (
                  <Table flush head={["Similarity", "Student", "Student", "Languages", ""]}>
                    {pairs.rows.map((pair) => (
                      <tr key={`${pair.a.attempt_id}-${pair.b.attempt_id}`}>
                        <td className="px-4 py-2.5">
                          <Badge tone={pair.score >= 0.9 ? "danger" : "warning"}>{Math.round(pair.score * 100)}%</Badge>
                        </td>
                        <td className="px-4 py-2.5">{student(pair.a)}</td>
                        <td className="px-4 py-2.5">{student(pair.b)}</td>
                        <td className="px-4 py-2.5 text-ink-muted">
                          {languageName(pair.a.language)}
                          {pair.b.language !== pair.a.language && `, ${languageName(pair.b.language)}`}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/staff/exams/${examId}/similarity/compare?${new URLSearchParams({ a: pair.a.attempt_id, b: pair.b.attempt_id, item: question.exam_item_id })}`}
                            className="text-[13px] font-medium text-ink underline underline-offset-4"
                          >
                            Compare
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </Table>
                )}
                {pairs.pages > 1 && (
                  <div className="border-t border-line px-6 pb-3">
                    <Pager meta={pairs} param={param} noun="pairs" />
                  </div>
                )}
              </Block>
            );
          })
      )}
    </div>
  );
}
