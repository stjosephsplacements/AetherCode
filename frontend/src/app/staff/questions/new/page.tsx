import type { Metadata } from "next";
import { QuestionWizard } from "@/components/staff/question-wizard/question-wizard";
import { listCategories, listTagSuggestions } from "@/lib/server/categories";
import { listLanguages } from "@/lib/server/languages";
import { requireStaff } from "@/lib/server/staff";

export const metadata: Metadata = { title: "New question" };

export default async function NewQuestionPage() {
  await requireStaff();
  const [{ languages }, categories, tagSuggestions] = await Promise.all([listLanguages(), listCategories(), listTagSuggestions()]);
  return (
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="px-1">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">New question</h1>
        <p className="text-[13px] text-ink-muted">Add the details and tests and save. Then check a solution and publish.</p>
      </header>
      <QuestionWizard languages={languages} categories={categories} tagSuggestions={tagSuggestions} />
    </div>
  );
}
