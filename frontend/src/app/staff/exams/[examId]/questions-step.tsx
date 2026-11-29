import Link from "next/link";
import { plural } from "@/app/admin/_dashboard/blocks";
import { Field, TextInput } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import type { ExamVersion, ExamVersionContent, QuestionDetail } from "@/lib/api-types";
import { formatScoreText } from "@/lib/utils";
import { addPool } from "../actions";
import { ExamContents } from "./contents";
import { Block } from "./exam-blocks";
import { FormDialog } from "./form-dialog";
import { QuestionBank } from "./question-bank";

/** Step two: the bank on the left, what the exam holds on the right. */
export function QuestionsStep({ examId, version, content, questions, total, answered }: { examId: string; version: ExamVersion; content: ExamVersionContent; questions: QuestionDetail[]; total: number; answered: number }) {
  const sections = content.sections.toSorted((a, b) => a.position - b.position);
  const items = sections.flatMap((section) => section.items);
  return (
    <>
      <div className="grid items-start gap-3 xl:grid-cols-2">
        <Block title="Question bank" note="Published test questions. Tick as many as you need and add them together.">
          <QuestionBank
            examId={examId}
            versionId={version.id}
            added={items.map((item) => item.question_version_id)}
            sections={sections.map((section) => ({ id: section.id, label: section.draw_count !== null ? `${section.title} (pool, ${section.draw_count} each)` : section.title }))}
            questions={questions.map(({ question_version: question }) => ({
              id: question.id,
              title: question.title,
              difficulty: question.difficulty,
              kind: question.kind,
              tags: (question.tags ?? []).map((entry) => entry.name),
            }))}
          />
        </Block>
        <Block
          title="In this exam"
          note={items.length ? `${plural(answered, "question")} and ${formatScoreText(total)} marks for each student.` : "Nothing added yet."}
          actions={
            <FormDialog
              trigger={
                <Button type="button" variant="secondary" size="sm">
                  Add pool
                </Button>
              }
              title="Add a question pool"
              description="Each student gets a different random set of the pool's questions, the same set every time they open the exam. Give the pool's questions the same marks."
              action={addPool}
              submitLabel="Add pool"
            >
              <input type="hidden" name="exam_id" value={examId} />
              <input type="hidden" name="version_id" value={version.id} />
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <Field label="Title" htmlFor="pool-title">
                  <TextInput id="pool-title" name="title" defaultValue="Pool" maxLength={300} required />
                </Field>
                <Field label="Questions each" htmlFor="pool-draw">
                  <TextInput id="pool-draw" name="draw_count" type="number" min={1} max={100} defaultValue={1} required />
                </Field>
              </div>
            </FormDialog>
          }
        >
          <ExamContents examId={examId} version={version} content={content} editable />
        </Block>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="secondary" className="!rounded-[8px]">
          <Link href={`/staff/exams/${examId}?step=details`}>Back to details</Link>
        </Button>
        {items.length ? (
          <Button asChild className="!rounded-[8px]">
            <Link href={`/staff/exams/${examId}?step=review`}>Continue to review</Link>
          </Button>
        ) : (
          <p className="text-[13px] text-ink-muted">Add at least one question to continue.</p>
        )}
      </div>
    </>
  );
}
