"use client";

import { CaretRight, MagnifyingGlass, X } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { ExamPeek, examState } from "@/components/staff/exam-peek";
import { Select } from "@/components/staff/form";
import type { ExamVersion } from "@/lib/api-types";
import { useNow } from "@/lib/client/use-now";
import { collegeHref } from "@/lib/links";
import { cn, formatDuration, formatWindow } from "@/lib/utils";
import Link from "next/link";
import { CollegeLink } from "@/components/college-link";
import { Button } from "@/components/ui/button";
import { card } from "@/app/admin/_dashboard/blocks";
import { BatchesDialog } from "./batches-dialog";

export type BoardExam = { exam: { id: string; created_at: string }; version: ExamVersion | null; college?: { id: string; name: string }; authorName?: string };

type State = "live" | "next" | "draft" | "closed";
type Filter = "all" | State;

const GROUPS: { state: State; label: string; note: string }[] = [
  { state: "live", label: "Live now", note: "window open" },
  { state: "next", label: "Scheduled", note: "opens later" },
  { state: "draft", label: "Drafts", note: "not published" },
  { state: "closed", label: "Closed", note: "window over" },
];

// The second-last column is left empty in the row, for the Batches button laid over it.
const ROW = "grid grid-cols-[minmax(0,1fr)_6.5rem_1rem] items-center gap-x-6 px-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.3fr)_11rem_6.5rem_1rem]";

/** "in 2 d 4 h", "3 h ago": the nearest two units, enough to plan by. */
function relative(target: number, now: number): string {
  const minutes = Math.round(Math.abs(target - now) / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const text = days ? `${days} d${hours ? ` ${hours} h` : ""}` : hours ? `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}` : `${Math.max(minutes, 1)} min`;
  return target > now ? `in ${text}` : `${text} ago`;
}

function stateOf(entry: BoardExam, now: number): State {
  return entry.version ? examState(entry.version, now) : "draft";
}

/** Order inside a group: what needs attention soonest first. */
function compare(state: State) {
  return (a: BoardExam, b: BoardExam) => {
    const at = (entry: BoardExam, key: "opens_at" | "closes_at") => Date.parse(entry.version?.[key] ?? entry.exam.created_at);
    if (state === "live") return at(a, "closes_at") - at(b, "closes_at");
    if (state === "next") return at(a, "opens_at") - at(b, "opens_at");
    if (state === "closed") return at(b, "closes_at") - at(a, "closes_at");
    return Date.parse(b.exam.created_at) - Date.parse(a.exam.created_at);
  };
}

export function ExamBoard({ exams, renderedAt }: { exams: BoardExam[]; renderedAt: number }) {
  const now = useNow(30_000) ?? renderedAt;
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [college, setCollege] = useState("all");
  const colleges = [...new Map(exams.flatMap((entry) => (entry.college ? [[entry.college.id, entry.college.name] as const] : []))).entries()].sort((a, b) => a[1].localeCompare(b[1]));

  const needle = query.trim().toLowerCase();
  const matching = exams.filter((entry) => (college === "all" || entry.college?.id === college) && (!needle || (entry.version?.title ?? "untitled exam").toLowerCase().includes(needle) || entry.exam.id.startsWith(needle)));
  const grouped = Object.fromEntries(GROUPS.map(({ state }) => [state, matching.filter((entry) => stateOf(entry, now) === state).sort(compare(state))])) as Record<State, BoardExam[]>;
  const counts = Object.fromEntries(GROUPS.map(({ state }) => [state, exams.filter((entry) => stateOf(entry, now) === state).length])) as Record<State, number>;
  const shown = GROUPS.filter(({ state }) => (filter === "all" || filter === state) && grouped[state].length > 0);

  const tiles: { key: Filter; label: string; note: string; count: number }[] = [
    { key: "all", label: "All exams", note: "in this list", count: exams.length },
    ...GROUPS.map(({ state, label, note }) => ({ key: state, label, note: state === "live" && !counts.live ? "none running" : note, count: counts[state] })),
  ];
  const total = shown.reduce((sum, { state }) => sum + grouped[state].length, 0);
  const filtering = Boolean(needle) || college !== "all";

  if (exams.length === 0) return <FirstExam />;

  return (
    <>
      <div role="group" aria-label="Filter by state" className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
        {tiles.map((tile) => {
          const active = filter === tile.key;
          const live = tile.key === "live" && tile.count > 0;
          return (
            <button key={tile.key} type="button" aria-pressed={active} onClick={() => setFilter(tile.key)} className="group relative flex flex-1 basis-36 flex-col items-start bg-surface px-6 py-4 text-left">
              <span aria-hidden className={cn("absolute inset-0 transition-colors", active ? "bg-neon/10 shadow-[inset_0_-2px_0_var(--color-neon-text)]" : "group-hover:bg-hover")} />
              <span className={cn("relative text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums", live ? "text-warning" : "text-neon-text")}>{tile.count}</span>
              <span className="relative mt-1.5 flex items-center gap-2 text-[13px] font-medium text-ink">
                {live && <span aria-hidden className="size-1.5 animate-pulse rounded-pill bg-warning" />}
                {tile.label}
              </span>
              <span className="relative text-[12.5px] text-ink-muted">{tile.note}</span>
            </button>
          );
        })}
      </div>

      <div className={cn(card, "flex min-h-[26rem] flex-col overflow-hidden")}>
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-6 py-3.5">
          <div className="relative min-w-52 flex-1">
            <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title or exam ID"
              aria-label="Search exams"
              className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-9 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[6px] text-ink-subtle transition-colors hover:bg-hover hover:text-ink">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {colleges.length > 1 && (
            <Select aria-label="College" size="sm" className="w-52" value={college} onValueChange={setCollege}>
              <option value="all">Every college</option>
              {colleges.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
          <p className="text-[12.5px] tabular-nums text-ink-muted" aria-live="polite">
            {total} shown
          </p>
        </div>

        {shown.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">{filtering ? "No match" : "Nothing here"}</p>
            <p className="mt-1.5 max-w-[44ch] text-[13px] text-ink-muted">{filtering ? "No exam matches the search and filters." : "No exam is in this state."}</p>
          </div>
        ) : (
          <>
            <div aria-hidden className={cn(ROW, "border-b border-line py-2.5 text-[12px] font-medium text-ink-subtle")}>
              <span>Exam</span>
              <span className="hidden md:block">Window</span>
              <span className="hidden md:block">Timing</span>
              <span className="text-center">Batches</span>
              <span />
            </div>
            {shown.map(({ state, label }) => (
              <section key={state} aria-label={label}>
                {filter === "all" && (
                  <h2 className="flex items-center gap-2 border-b border-line bg-canvas px-6 py-1.5 text-[12px] font-medium text-ink-muted">
                    {label}
                    <span className="tabular-nums text-ink-subtle">{grouped[state].length}</span>
                  </h2>
                )}
                <ul className="divide-y divide-line border-b border-line">
                  {grouped[state].map((entry) => (
                    <li key={entry.exam.id} className="relative">
                      <Row entry={entry} state={state} now={now} />
                      {/* Over its column, not inside the row: a button cannot hold a button. */}
                      <span className="pointer-events-none absolute right-[4rem] top-1/2 flex w-[6.5rem] -translate-y-1/2 justify-center">
                        <Batches entry={entry} state={state} />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </>
  );
}

const RAIL: Record<State, string> = { live: "bg-warning", next: "bg-ink-muted", draft: "bg-line-strong", closed: "bg-transparent" };

function Row({ entry, state, now }: { entry: BoardExam; state: State; now: number }) {
  const { version } = entry;
  // A draft has one thing to do next, so its row goes straight there instead of opening a summary.
  const draft = state === "draft";
  const body = (
    <>
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-[3px]", RAIL[state])} />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-medium text-ink">{version?.title ?? "Untitled exam"}</span>
        <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">
          {[
            entry.college?.name,
            entry.exam.id.slice(0, 8),
            version && `v${version.version_number}`,
            version && formatDuration(version.duration_seconds),
            entry.authorName && entry.authorName !== "\u2014" && `by ${entry.authorName}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="hidden truncate text-[13px] text-ink-muted md:block">{version ? formatWindow(version.opens_at, version.closes_at) : "No window yet"}</span>
      <span className="hidden md:block">
        <When version={version} state={state} now={now} createdAt={entry.exam.created_at} />
      </span>
      <span />
      <CaretRight aria-hidden className="size-4 text-ink-subtle transition-transform group-hover:translate-x-0.5" />
    </>
  );
  const layout = cn(ROW, "group relative w-full py-3 text-left transition-colors hover:bg-hover");
  return version && !draft ? (
    <ExamPeek exam={{ exam: entry.exam, version, college: entry.college }} now={now} className={layout}>
      {body}
    </ExamPeek>
  ) : (
    <CollegeLink href={collegeHref(`/staff/exams/${entry.exam.id}`, entry.college?.id)} className={layout}>
      {body}
    </CollegeLink>
  );
}

const STARTING = [
  { label: "Details", text: "Name it, choose when it opens and how long each student gets." },
  { label: "Questions", text: "Tick published questions and give them marks." },
  { label: "Review and publish", text: "Check it over, add a lab lockdown if you need one." },
  { label: "Students", text: "Choose the batches that write it." },
];

/** What a college with no exam sees: the road ahead and the way onto it. */
function FirstExam() {
  return (
    <section aria-label="Create your first exam" className={cn(card, "flex flex-col items-center px-6 py-12 text-center")}>
      <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No exams yet</p>
      <p className="mt-1.5 text-[13px] text-ink-muted">Setting one up takes four steps. Nothing reaches students until the last two.</p>
      <ol className="mt-8 grid w-full max-w-[960px] gap-px overflow-hidden rounded-panel border border-line bg-line text-left sm:grid-cols-2 lg:grid-cols-4">
        {STARTING.map((step, index) => (
          <li key={step.label} className="bg-surface px-5 py-4">
            <span className="text-[1.6rem] font-medium leading-none tabular-nums text-neon-text">{index + 1}</span>
            <span className="mt-2 block text-[13.5px] font-medium text-ink">{step.label}</span>
            <span className="mt-0.5 block text-[12.5px] text-ink-muted">{step.text}</span>
          </li>
        ))}
      </ol>
      <Button asChild className="mt-8">
        <Link href="/staff/exams/new">Create your first exam</Link>
      </Button>
    </section>
  );
}

/** Who writes the exam. A draft cannot be assigned, and another college's exam is assigned from inside that college. */
function Batches({ entry, state }: { entry: BoardExam; state: State }) {
  const { version, exam, college } = entry;
  if (college) return null;
  // The row under this label is the link; the label only says what it does.
  if (!version || state === "draft") return <span className="text-center text-[12.5px] font-medium text-ink">Continue setup</span>;
  const closed = state === "closed";
  return (
    <BatchesDialog
      examId={exam.id}
      version={version}
      closed={closed}
      trigger={
        <button type="button" aria-label={`Batches writing ${version.title}`} className="pointer-events-auto h-8 rounded-[8px] border border-line bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-hover">
          {closed ? "View" : "Assign"}
        </button>
      }
    />
  );
}

/** When it matters: time left for live exams (with the window's progress), otherwise how far off it is. */
function When({ version, state, now, createdAt }: { version: ExamVersion | null; state: State; now: number; createdAt: string }) {
  if (!version || state === "draft") return <span className="text-[12.5px] text-ink-subtle">created {relative(Date.parse(createdAt), now)}</span>;
  const opens = Date.parse(version.opens_at);
  const closes = Date.parse(version.closes_at);
  if (state === "live") {
    const share = Math.min(1, Math.max(0, (now - opens) / (closes - opens)));
    return (
      <span className="block">
        <span className="block text-[12.5px] text-warning">closes {relative(closes, now)}</span>
        <span className="mt-1.5 block h-1 overflow-hidden rounded-pill bg-hover" role="img" aria-label={`${Math.round(share * 100)}% of the window has passed`}>
          <span className="block h-full rounded-pill bg-warning" style={{ width: `${share * 100}%` }} />
        </span>
      </span>
    );
  }
  return <span className="text-[12.5px] text-ink-muted">{state === "next" ? `opens ${relative(opens, now)}` : `closed ${relative(closes, now)}`}</span>;
}
