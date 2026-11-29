import type { Metadata } from "next";
import { PageHeader } from "@/components/staff/page-header";
import { QuestionWizard } from "@/components/staff/question-wizard/question-wizard";
import { listCategories, listTagSuggestions } from "@/lib/server/categories";
import { listLanguages } from "@/lib/server/languages";
import { requirePlacement } from "@/lib/server/placement";
import { createDraft } from "../actions";

export const metadata: Metadata = { title: "New placement question" };

export default async function PlacementNewQuestionPage() {
  await requirePlacement();
  const [{ languages }, categories, tagSuggestions] = await Promise.all([listLanguages(), listCategories(), listTagSuggestions()]);
  return (
    <div className="animate-enter">
      <PageHeader
        title="New question"
        description="Shared question bank. Placement exams can draw from anything you publish here."
      />
      <QuestionWizard
        languages={languages}
        categories={categories}
        tagSuggestions={tagSuggestions}
        createDraft={createDraft}
        questionsPath="/placement/questions"
      />
    </div>
  );
}
