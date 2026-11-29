"use client";

import { companiesIn, companyName, isCompanyTag, matchesCompany } from "@/lib/companies";
import { MagnifyingGlass, X } from "@phosphor-icons/react/ssr";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Select } from "@/components/staff/form";
import { LocalPager } from "@/components/staff/pager";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { Badge } from "@/components/ui/card";
import type { Category } from "@/lib/api-types";
import { inFolderOrder } from "@/lib/categories";
import { type Language, nameOf } from "@/lib/languages";
import { paginate } from "@/lib/paginate";
import { cn } from "@/lib/utils";
import { QuestionPeek } from "./question-peek";

export type QuestionRow = {
  versionId: string;
  title: string;
  slug: string;
  kind: "coding" | "mcq";
  difficulty: "easy" | "medium" | "hard";
  languages: string[];
  sample: number;
  hidden: number;
  options: number;
  categoryId: string;
  categoryName: string;
  tags: string[];
  versionNumber: number;
  prompt: string;
  timeMs: number;
  memoryMb: number;
  audience: "test" | "practice";
  status: "published" | "draft";
  inReview: boolean;
  forYou: boolean;
  authorName: string;
};

export type Lists = { tests: QuestionRow[]; practice: QuestionRow[]; drafts: QuestionRow[]; review: QuestionRow[] };
export type ListKey = keyof Lists;

const TABS: { key: ListKey; label: string; note: string; heading: string; empty: string }[] = [
  { key: "tests", label: "Tests", note: "published for exams", heading: "No test questions", empty: "Write a question and publish it." },
  { key: "practice", label: "Practice", note: "open to students", heading: "No practice problems", empty: "Open a published question and switch it to Practice." },
  { key: "drafts", label: "My drafts", note: "not published yet", heading: "No drafts", empty: "A new or imported question waits here until it is published." },
  { key: "review", label: "To review", note: "waiting on staff", heading: "All caught up", empty: "Nothing is waiting for a review." },
];

// The address value for the folder of questions that have no category.
const UNCATEGORISED = "uncategorised";
const LEVELS = ["easy", "medium", "hard"] as const;
const DOT = { easy: "bg-success", medium: "bg-warning", hard: "bg-danger" } as const;
const ROW = "grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-4 px-6 sm:grid-cols-[minmax(0,1fr)_5.5rem_9rem]";

export function QuestionBoard({ lists, languages, categories, initial }: { lists: Lists; languages: Language[]; categories: Category[]; initial: ListKey }) {
  const [tab, setTab] = useState<ListKey>(initial);
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("all");
  const [tag, setTag] = useState("all");
  const [company, setCompany] = useState("all");
  // The open folder lives in the address (?folder=<category id>), so Back closes it and a link opens it.
  const params = useSearchParams();
  const folder = params.get("folder");
  const openFolder = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("folder", id);
    else url.searchParams.delete("folder");
    window.history.pushState(null, "", url);
  };

  const needle = query.trim().toLowerCase();
  const base = lists[tab];
  const tagNames = [...new Set(base.flatMap((row) => row.tags))].filter((entry) => !isCompanyTag(entry)).sort();
  const companyNames = companiesIn(base.map((row) => row.tags));
  // A company chosen on another tab may not exist on this one: fall back to "all" so the list is not filtered by a hidden control.
  const selectedCompany = companyNames.includes(company) ? company : "all";
  const rows = base.filter(
    (row) =>
      (difficulty === "all" || row.difficulty === difficulty) &&
      (tag === "all" || row.tags.includes(tag)) &&
      matchesCompany(row.tags, selectedCompany) &&
      (!needle || row.title.toLowerCase().includes(needle) || row.slug.includes(needle) || row.tags.some((entry) => entry.includes(needle))),
  );
  // An older question bank has no categories; its questions sit in one "Uncategorised" folder, as the backfill files them.
  const entries = categories.length > 0 ? categories : [{ id: "", name: "Uncategorised", question_count: 0 }];
  // A folder holds its own questions and its sub-folders' (ADR-0058).
  const folders = inFolderOrder(entries).map(({ category, depth }) => {
    const ids = new Set([category.id, ...(depth === 0 ? entries.filter((child) => child.parent_id === category.id).map((child) => child.id) : [])]);
    return { id: category.id, name: category.name, parentId: depth === 1 ? category.parent_id : null, ids };
  });
  const open = folders.find((entry) => (entry.id || UNCATEGORISED) === folder) ?? null;
  const parentOfOpen = open?.parentId ? folders.find((entry) => entry.id === open.parentId) : undefined;
  const within = (list: QuestionRow[], ids: Set<string>) => list.filter((row) => ids.has(row.categoryId));
  const found = (open ? within(rows, open.ids) : [...rows]).sort((a, b) => LEVELS.indexOf(a.difficulty) - LEVELS.indexOf(b.difficulty));
  const filtering = Boolean(needle) || difficulty !== "all" || tag !== "all" || selectedCompany !== "all";
  const current = TABS.find((entry) => entry.key === tab)!;
  // With nothing but the built-in folder, a list of folders would only repeat "All questions".
  const hasFolders = categories.some((category) => category.name !== "Uncategorised");
  const mixRows = open ? within(lists[tab], open.ids) : lists[tab];
  const attention = attentionItems(lists);
  const hasAttention = attention.length > 0 || lists.review.length > 0;
  const hasAside = hasFolders || hasAttention || mixRows.length > 0;
  // Changing the list, a filter or the open folder starts at page 1 again.
  const resetKey = [tab, query, difficulty, tag, selectedCompany, folder ?? ""].join("\u0000");
  const [pageState, setPageState] = useState({ key: resetKey, page: 1 });
  const paged = paginate(found, pageState.key === resetKey ? pageState.page : 1);

  return (
    <>
      <div role="group" aria-label="Question lists" className={cn(card, "grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4")}>
        {TABS.map(({ key, label, note }) => {
          const active = key === tab;
          const urgent = key === "review" && lists.review.length > 0;
          return (
            <button key={key} type="button" aria-pressed={active} onClick={() => setTab(key)} className="group relative flex flex-col items-start bg-surface px-6 py-4 text-left">
              <span aria-hidden className={cn("absolute inset-0 transition-colors", active ? "bg-neon/10 shadow-[inset_0_-2px_0_var(--color-neon-text)]" : "group-hover:bg-hover")} />
              <span className={cn("relative text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums", urgent ? "text-warning" : "text-neon-text")}>{lists[key].length}</span>
              <span className="relative mt-1.5 text-[13px] font-medium text-ink">{label}</span>
              <span className="relative text-[12.5px] text-ink-muted">{key === "review" && !urgent ? "all caught up" : note}</span>
            </button>
          );
        })}
      </div>

      <div className={cn(card, "grid overflow-hidden", hasAside && "lg:grid-cols-[17rem_minmax(0,1fr)]")}>
        {/* Below lg the folders move into the filter bar, so the column only stays for what needs attention. */}
        {hasAside && (
        <aside className={cn("flex min-w-0 flex-col border-b border-line lg:border-b-0 lg:border-r", !hasAttention && "max-lg:hidden")}>
          {hasFolders && (
          <nav aria-label="Categories" className="p-3 max-lg:hidden">
            <h2 className="px-3 pb-1.5 pt-1 text-[12px] font-medium text-ink-subtle">Categories</h2>
            <ul className="relative max-h-[24rem] space-y-0.5 overflow-y-auto">
              <li>
                <FolderRow name="All questions" count={rows.length} active={!open} onOpen={() => openFolder(null)} />
              </li>
              {folders.map((entry) => (
                <li key={entry.id}>
                  <FolderRow
                    name={entry.name}
                    count={within(rows, entry.ids).length}
                    active={open?.id === entry.id}
                    child={Boolean(entry.parentId)}
                    onOpen={() => openFolder(entry.id || UNCATEGORISED)}
                  />
                </li>
              ))}
            </ul>
          </nav>
          )}
          {hasAttention && <Attention items={attention} waiting={lists.review.length} languages={languages} onOpen={setTab} />}
          <Mix rows={mixRows} languages={languages} />
        </aside>
        )}

        <section aria-label={open ? open.name : "All questions"} className="flex min-h-[26rem] min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-6 py-3.5">
            <div className="relative min-w-52 flex-1">
              <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, slug or tag"
                aria-label="Search questions"
                className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-9 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15 [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[6px] text-ink-subtle transition-colors hover:bg-hover hover:text-ink">
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {hasFolders && (
              <Select aria-label="Category" size="sm" className="w-40 lg:hidden max-sm:w-auto max-sm:flex-1" value={open ? open.id || UNCATEGORISED : "all"} onValueChange={(value) => openFolder(value === "all" ? null : value)}>
                <option value="all">All categories</option>
                {folders.map((entry) => (
                  <option key={entry.id} value={entry.id || UNCATEGORISED}>
                    {`${entry.parentId ? "– " : ""}${entry.name} (${within(rows, entry.ids).length})`}
                  </option>
                ))}
              </Select>
            )}
            {companyNames.length > 0 && (
              <Select aria-label="Company" size="sm" className="w-40 capitalize" value={selectedCompany} onValueChange={setCompany}>
                <option value="all">Any company</option>
                {companyNames.map((entry) => (
                  <option key={entry} value={entry}>
                    {companyName(entry)}
                  </option>
                ))}
              </Select>
            )}
            {tagNames.length > 0 && (
              <Select aria-label="Tag" size="sm" className="w-40" value={tag} onValueChange={setTag}>
                <option value="all">Any tag</option>
                {tagNames.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </Select>
            )}
            <Select aria-label="Difficulty" size="sm" className="w-40 max-sm:w-auto max-sm:flex-1" value={difficulty} onValueChange={setDifficulty}>
              <option value="all">Any difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-6 pb-2 pt-4">
            <h2 className="flex flex-wrap items-baseline gap-1.5 text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {parentOfOpen && (
                <>
                  <button type="button" onClick={() => openFolder(parentOfOpen.id)} className="font-medium text-ink-muted transition-colors hover:text-ink">
                    {parentOfOpen.name}
                  </button>
                  <span aria-hidden className="font-normal text-ink-subtle">/</span>
                </>
              )}
              {open ? open.name : "All questions"}
            </h2>
            <p className="text-[12.5px] tabular-nums text-ink-muted" aria-live="polite">
              {filtering ? "Showing " : ""}
              {plural(found.length, "question")}
            </p>
          </div>

          {found.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">
                {filtering ? "No match" : lists[tab].length === 0 ? current.heading : "Empty folder"}
              </p>
              <p className="mt-1.5 max-w-[44ch] text-[13px] text-ink-muted">
                {filtering ? "No question here matches the search and filters." : lists[tab].length === 0 ? current.empty : "Nothing in this list is filed here."}
              </p>
            </div>
          ) : (
            <>
              <div aria-hidden className={cn(ROW, "border-b border-line pb-2 text-[12px] font-medium text-ink-subtle")}>
                <span>Question</span>
                <span>Difficulty</span>
                <span className="hidden text-right sm:block">Checks</span>
              </div>
              <ul className="divide-y divide-line">
                {paged.rows.map((row) => (
                  <li key={row.versionId}>
                    <QuestionPeek row={row} languages={languages} className={cn(ROW, "w-full py-3 transition-colors hover:bg-hover")}>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[14px] font-medium text-ink">{row.title}</span>
                          {tab === "review" && row.forYou && <Badge tone="brand">For you</Badge>}
                          {tab === "drafts" && row.inReview && <Badge>In review</Badge>}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">
                          {[row.slug, row.authorName !== "—" && `by ${row.authorName}`, !open && hasFolders && row.categoryName, row.tags.slice(0, 3).join(", ") + (row.tags.length > 3 ? ` +${row.tags.length - 3}` : "")].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[12.5px] capitalize text-ink-muted">
                        <span aria-hidden className={cn("size-1.5 rounded-pill", DOT[row.difficulty])} />
                        {row.difficulty}
                      </span>
                      <span className={cn("hidden text-right text-[12.5px] tabular-nums sm:block", row.kind === "coding" && row.sample + row.hidden === 0 ? "text-warning" : "text-ink-muted")}>
                        {row.kind === "mcq" ? `MCQ, ${plural(row.options, "option")}` : row.sample + row.hidden === 0 ? "No tests" : `${row.sample} sample, ${row.hidden} hidden`}
                      </span>
                    </QuestionPeek>
                  </li>
                ))}
              </ul>
              {paged.pages > 1 && (
                <div className="mt-auto border-t border-line px-6 py-3.5 [&>nav]:mt-0">
                  <LocalPager meta={paged} onPage={(page) => setPageState({ key: resetKey, page })} noun="questions" />
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function FolderRow({ name, count, active, child = false, onOpen }: { name: string; count: number; active: boolean; child?: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={onOpen}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-[8px] border px-3 py-1.5 text-left text-[13.5px] transition-colors",
        active ? "border-neon/40 bg-neon/10 font-medium text-ink" : "border-transparent text-ink-muted hover:bg-hover hover:text-ink",
        child && "pl-7",
      )}
    >
      <span className="truncate">{name}</span>
      <span className={cn("text-[12px] tabular-nums", count === 0 ? "text-ink-subtle/60" : "text-ink-subtle")}>{count}</span>
    </button>
  );
}

/** The folder you are looking at, by difficulty and by language. Difficulty keeps the colours of the list's dots, each named beside it. */
function Mix({ rows, languages }: { rows: QuestionRow[]; languages: Language[] }) {
  const counts = LEVELS.map((key) => ({ key, fill: DOT[key], count: rows.filter((row) => row.difficulty === key).length }));
  const coding = rows.filter((row) => row.kind === "coding");
  const perLanguage = new Map<string, number>();
  for (const row of coding) for (const key of row.languages) perLanguage.set(key, (perLanguage.get(key) ?? 0) + 1);
  const top = [...perLanguage].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (rows.length === 0) return null;
  return (
    <div className="mt-auto space-y-4 border-t border-line px-6 py-4 first:mt-0 first:border-t-0 max-lg:hidden">
      <div>
        <h2 className="mb-2 text-[12px] font-medium text-ink-subtle">Difficulty</h2>
        <div className="flex h-2 gap-[2px]" role="img" aria-label={counts.map(({ key, count }) => `${count} ${key}`).join(", ")}>
          {counts.filter(({ count }) => count > 0).map(({ key, fill, count }) => (
            <span key={key} className={cn("h-full rounded-chip", fill)} style={{ flex: `${count} 1 0`, minWidth: 4 }} />
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap justify-between gap-x-3 text-[12px] text-ink-muted">
          {counts.map(({ key, fill, count }) => (
            <li key={key} className="flex items-center gap-1.5 capitalize">
              <span aria-hidden className={cn("size-2 rounded-chip", fill)} />
              {key}
              <span className="tabular-nums text-ink">{count}</span>
            </li>
          ))}
        </ul>
      </div>
      {top.length > 0 && (
        <div>
          <h2 className="mb-2 text-[12px] font-medium text-ink-subtle">Languages offered</h2>
          <ul className="space-y-1.5">
            {top.map(([key, count]) => (
              <li key={key} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-[12px]">
                <span className="truncate text-ink-muted">{nameOf(languages, key)}</span>
                <span className="h-1.5 overflow-hidden rounded-pill bg-hover">
                  <span className="block h-full rounded-pill bg-neon-text" style={{ width: `${(count / coding.length) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-ink">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Reviews sent to you and drafts with no tests, whatever list is open. */
function attentionItems(lists: Lists) {
  const forYou = lists.review.filter((row) => row.forYou);
  const untested = lists.drafts.filter((row) => row.kind === "coding" && row.sample + row.hidden === 0);
  return [
    ...forYou.map((row) => ({ row, why: "Sent to you for review" })),
    ...untested.map((row) => ({ row, why: "Draft with no tests yet" })),
  ].slice(0, 4);
}

function Attention({ items, waiting, languages, onOpen }: { items: ReturnType<typeof attentionItems>; waiting: number; languages: Language[]; onOpen: (tab: ListKey) => void }) {
  return (
    <div className="border-t border-line p-3 first:border-t-0">
      <h2 className="px-3 pb-1.5 pt-1 text-[12px] font-medium text-ink-subtle">Needs attention</h2>
      <ul className="space-y-0.5">
        {items.map(({ row, why }) => (
          <li key={`${row.versionId}-${why}`}>
            <QuestionPeek row={row} languages={languages} className="flex w-full flex-col rounded-[8px] px-3 py-1.5 transition-colors hover:bg-hover">
              <span className="w-full truncate text-[13px] font-medium text-ink">{row.title}</span>
              <span className="text-[12px] text-warning">{why}</span>
            </QuestionPeek>
          </li>
        ))}
      </ul>
      {waiting > 0 && (
        <button type="button" onClick={() => onOpen("review")} className="px-3 pt-1.5 text-left text-[12.5px] text-ink-muted transition-colors hover:text-ink">
          {waiting} waiting for review in total
        </button>
      )}
    </div>
  );
}
