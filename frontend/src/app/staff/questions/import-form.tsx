"use client";

import { ActionForm, Field, FileInput } from "@/components/staff/form";
import { modalForm } from "@/components/ui/dialog";
import { importQuestion } from "./actions";

/** Import a question file another college exported (ADR-0032), or an exam-app (v1) question file. */
export function ImportQuestionForm() {
  return (
    <ActionForm action={importQuestion} submitLabel="Import as draft" {...modalForm}>
      <Field label="Question file" htmlFor="question_file" hint="A JSON export from another college or from the old exam app.">
        <FileInput id="question_file" name="file" accept=".json,application/json" required />
      </Field>
    </ActionForm>
  );
}
