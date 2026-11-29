import { plural } from "@/app/admin/_dashboard/blocks";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Table } from "@/components/staff/page-header";
import type { ExamVersion, ExamVersionContent } from "@/lib/api-types";
import { formatScoreText } from "@/lib/utils";
import { removeExamItem, removeExamSection, updateExamItemMarks, updateExamSection } from "../actions";
import { Blank } from "./exam-blocks";
import { RemoveFromExam } from "./remove-button";

/** The questions of an exam, section by section; with `editable`, their marks, titles and removal. */
export function ExamContents({ examId, version, content, editable = false }: { examId: string; version: ExamVersion; content: ExamVersionContent; editable?: boolean }) {
  const sections = content.sections.toSorted((a, b) => a.position - b.position);
  if (sections.every((section) => section.items.length === 0) && sections.length < 2) {
    return (
      <Blank title="No questions yet." className="border-t border-line">
        {editable ? "Tick questions in the bank and add them." : undefined}
      </Blank>
    );
  }
  return (
    <>
      {sections.map((section) => (
        <div key={section.id}>
          {(sections.length > 1 || editable) && (
            <div className="flex min-h-11 items-center justify-between gap-3 border-t border-line bg-hover/40 px-6 py-1.5">
              <p className="text-[13px] font-medium text-ink">
                {section.title}
                {section.draw_count !== null && (
                  <span className="font-normal text-ink-muted">
                    {" "}
                    Pool: each student gets {section.draw_count} of {plural(section.items.length, "question")}
                  </span>
                )}
              </p>
              {editable && (
                <EditDialog
                  title={`Edit ${section.title}`}
                  fields={[
                    { name: "title", label: "Section title", value: section.title },
                    { name: "time_limit_minutes", label: "Time limit (minutes)", value: "", kind: "number", min: 1, max: 720, optional: true, hint: "Gives this section a limit of its own." },
                  ]}
                  onSave={async (changes) => {
                    "use server";
                    return updateExamSection(version.id, section.id, version.content_version, examId, changes);
                  }}
                />
              )}
            </div>
          )}
          {section.items.length === 0 ? (
            <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-5 text-[13px] text-ink-muted">
              <span>No questions in this {section.draw_count !== null ? "pool" : "section"} yet.</span>
              {editable && sections.length > 1 && (
                <RemoveFromExam
                  label={`Remove the ${section.title} section`}
                  remove={async () => {
                    "use server";
                    return removeExamSection(version.id, section.id, version.content_version, examId);
                  }}
                />
              )}
            </div>
          ) : (
            <Table flush head={editable ? ["#", "Question", "Marks", ""] : ["#", "Question", "Marks"]}>
              {section.items.map((item) => (
                <tr key={item.id}>
                  <td className="w-12 px-4 py-2.5 tabular-nums text-ink-muted">{item.position}</td>
                  <td className="px-4 py-2.5 font-medium text-ink">{item.question_title ?? "Question"}</td>
                  <td className="w-20 px-4 py-2.5 tabular-nums text-ink">{formatScoreText(Number(item.maximum_score))}</td>
                  {editable && (
                    <td className="w-36 whitespace-nowrap px-4 py-1.5 text-right">
                      <EditDialog
                        label="Marks"
                        title={`Marks for ${item.question_title ?? "this question"}`}
                        fields={[{ name: "marks", label: "Marks", value: String(Number(item.maximum_score)), kind: "number", min: 0.0001, max: 99999999, step: 0.5 }]}
                        onSave={async (changes) => {
                          "use server";
                          return updateExamItemMarks(version.id, section.id, item.id, version.content_version, examId, changes.marks ?? "");
                        }}
                      />
                      <RemoveFromExam
                        label={`Remove ${item.question_title ?? "this question"} from the exam`}
                        remove={async () => {
                          "use server";
                          return removeExamItem(version.id, section.id, item.id, version.content_version, examId);
                        }}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </Table>
          )}
        </div>
      ))}
    </>
  );
}
