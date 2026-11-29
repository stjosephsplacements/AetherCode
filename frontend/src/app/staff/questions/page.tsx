import { Plus } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Button } from "@/components/ui/button";
import type { AccountSummary, QuestionDetail } from "@/lib/api-types";
import { authorName } from "@/lib/author-name";
import { listCategories } from "@/lib/server/categories";
import { fetchAllPages } from "@/lib/server/fetch-all";
import { listLanguages } from "@/lib/server/languages";
import { describeAccounts } from "@/lib/server/people";
import { requireStaff } from "@/lib/server/staff";
import { ImportDialog } from "./import-dialog";
import { loadIntakeTopics } from "./actions";
import { ManageCategories } from "./manage-categories";
import { type ListKey, type Lists, QuestionBoard, type QuestionRow } from "./question-board";

export const metadata: Metadata = { title: "Questions" };

async function fetchList(status: "" | "draft" | "review") {
  return fetchAllPages<QuestionDetail>(`/question-bank/v1/questions${status ? `?status=${status}` : ""}`);
}

const toRow = (viewerId: string, names: Map<string, AccountSummary>) => ({ question, question_version: version }: QuestionDetail): QuestionRow => ({
  versionId: version.id,
  title: version.title,
  slug: question.slug,
  kind: version.kind,
  difficulty: version.difficulty,
  languages: version.supported_languages,
  sample: version.sample_test_case_count,
  hidden: version.hidden_test_case_count,
  options: version.choices?.length ?? 0,
  categoryId: question.category?.id ?? question.category_id ?? "",
  categoryName: question.category?.name ?? "",
  tags: (version.tags ?? []).map((entry) => entry.name),
  versionNumber: version.version_number,
  prompt: version.prompt_markdown,
  timeMs: version.time_limit_ms,
  memoryMb: Math.round(version.memory_limit_kib / 1024),
  audience: question.audience === "practice" ? "practice" : "test",
  status: version.status === "published" ? "published" : "draft",
  inReview: Boolean(version.review_requested_at),
  forYou: version.assigned_reviewer_id === viewerId,
  authorName: authorName(names, version.created_by),
});

const TABS: ListKey[] = ["tests", "practice", "drafts", "review"];

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const staff = await requireStaff();
  const requested = (await searchParams).tab;
  const initial = TABS.find((tab) => tab === requested) ?? "tests";
  let published: QuestionDetail[];
  try {
    published = await fetchList("");
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Questions" />
        <LoadError error={error} />
      </div>
    );
  }
  // The other lists are separate requests; a role that cannot read one still gets the rest.
  const [drafts, review, { languages }, categories, intakeTopics] = await Promise.all([
    fetchList("draft").catch(() => null),
    fetchList("review").catch(() => null),
    listLanguages(),
    listCategories(),
    loadIntakeTopics().catch(() => []),
  ]);
  const authorIds = [...published, ...(drafts ?? []), ...(review ?? [])]
    .map(({ question_version }) => question_version.created_by)
    .filter((id): id is string => Boolean(id));
  const names = staff.tenantId && authorIds.length
    ? await describeAccounts(staff.tenantId, authorIds).catch(() => new Map<string, AccountSummary>())
    : new Map<string, AccountSummary>();
  const row = toRow(staff.viewer.principalId, names);
  // Practice problems are published questions marked for practice (ADR-0041).
  const lists: Lists = {
    tests: published.filter(({ question }) => question.audience !== "practice").map(row),
    practice: published.filter(({ question }) => question.audience === "practice").map(row),
    drafts: (drafts ?? []).map(row),
    review: (review ?? []).map(row),
  };
  const total = lists.tests.length + lists.practice.length + lists.drafts.length + lists.review.length;

  return (
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Questions</h1>
          <p className="text-[13px] text-ink-muted">
            {plural(total, "question")} shared across colleges. One publishes once its model solution passes every test.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:gap-1.5 max-sm:[&>*]:flex-auto max-sm:[&>*]:px-2.5 max-sm:[&>*]:text-[13px]">
          {staff.canManageAccounts && categories.length > 0 && <ManageCategories categories={categories} />}
          <ImportDialog intakeTopics={intakeTopics} />
          <Button asChild>
            <Link href="/staff/questions/new">
              <Plus />
              New question
            </Link>
          </Button>
        </div>
      </header>

      <QuestionBoard lists={lists} languages={languages} categories={categories} initial={initial} />
    </div>
  );
}
