"use client";

import { MagnifyingGlass } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { LocalPager } from "@/components/staff/pager";
import { paginate } from "@/lib/paginate";
import { cn } from "@/lib/utils";

export type AuditRow = {
  key: string;
  at: string;
  day: string;
  time: string;
  college: string;
  who: string;
  username: string;
  what: string;
  on: string;
  resource: string;
  allowed: boolean;
};

const OUTCOMES = [
  { key: "all", label: "All" },
  { key: "allowed", label: "Allowed" },
  { key: "refused", label: "Refused" },
] as const;

/** The log grouped by day, with a search and an outcome filter over what is loaded, 25 entries to a page. */
export function AuditLog({ rows, several, older }: { rows: AuditRow[]; several: boolean; older: string | null }) {
  const [query, setQuery] = useState("");
  const [outcome, setOutcome] = useState<(typeof OUTCOMES)[number]["key"]>("all");
  const needle = useDeferredValue(query.trim().toLowerCase());
  const [pageState, setPageState] = useState({ key: "", page: 1 });
  const shown = useMemo(
    () =>
      rows.filter(
        (row) =>
          (outcome === "all" || (outcome === "allowed") === row.allowed) &&
          (!needle || `${row.who} ${row.username} ${row.what} ${row.college} ${row.resource}`.toLowerCase().includes(needle)),
      ),
    [rows, needle, outcome],
  );
  // A new search or outcome starts again at page 1.
  const filterKey = `${needle}\u0000${outcome}`;
  const paged = useMemo(() => paginate(shown, pageState.key === filterKey ? pageState.page : 1), [shown, pageState, filterKey]);
  const days = useMemo(() => {
    const groups = new Map<string, AuditRow[]>();
    for (const row of paged.rows) groups.set(row.day, [...(groups.get(row.day) ?? []), row]);
    return [...groups.entries()];
  }, [paged]);
  const refused = rows.filter((row) => !row.allowed).length;

  return (
    <section aria-label="Activity" className="min-w-0 overflow-hidden rounded-panel border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 px-6 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={several ? "Search who, what or which college" : "Search who or what"}
            aria-label="Search the audit log"
            className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15"
          />
        </div>
        <div role="group" aria-label="Outcome" className="inline-flex rounded-[8px] border border-line bg-canvas p-0.5 text-[13px]">
          {OUTCOMES.map((entry) => (
            <button
              key={entry.key}
              type="button"
              aria-pressed={outcome === entry.key}
              onClick={() => setOutcome(entry.key)}
              className={cn(
                "rounded-[6px] border px-3 py-1 transition-colors",
                outcome === entry.key ? "border-neon/40 bg-neon/10 font-medium text-ink" : "border-transparent text-ink-muted hover:text-ink",
              )}
            >
              {entry.label}
              {entry.key === "refused" && refused > 0 && <span className="ml-1.5 text-[11.5px] tabular-nums text-danger">{refused}</span>}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[12.5px] tabular-nums text-ink-subtle" aria-live="polite">
          {shown.length} shown
        </span>
      </div>

      {days.length === 0 ? (
        <p className="border-t border-line px-6 py-10 text-center text-[13.5px] text-ink-muted">Nothing matches.</p>
      ) : (
        days.map(([day, items]) => (
          <section key={day} aria-label={day}>
            <h2 className="border-t border-line bg-hover/40 px-6 py-2 text-[12.5px] font-medium text-ink-muted">{day}</h2>
            <ul className="divide-y divide-line border-t border-line">
              {items.map((row) => (
                <li
                  key={row.key}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-6 py-2.5 transition-colors hover:bg-hover lg:grid-cols-[5rem_minmax(0,15rem)_minmax(0,1fr)_minmax(0,17rem)_4.5rem]"
                >
                  <span className="order-3 text-[12.5px] tabular-nums text-ink-subtle lg:order-1" title={row.at}>
                    {row.time}
                  </span>
                  <div className="order-1 flex min-w-0 items-center gap-2.5 lg:order-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{row.who}</span>
                      {row.username && <span className="block truncate font-mono text-[11.5px] text-ink-subtle">{row.username}</span>}
                    </span>
                  </div>
                  <p className="order-4 col-span-2 text-[13.5px] text-ink lg:order-3 lg:col-span-1">{row.what}</p>
                  <p className="order-5 col-span-2 flex min-w-0 items-baseline gap-2 text-[12.5px] text-ink-muted lg:order-4 lg:col-span-1">
                    {several && <span className="truncate">{row.college}</span>}
                    {row.on && (
                      <span className="shrink-0 font-mono text-[11.5px] text-ink-subtle" title={row.resource}>
                        {row.on}
                      </span>
                    )}
                  </p>
                  {/* Only a refusal needs to stand out. */}
                  <span
                    className={cn(
                      "order-2 justify-self-end text-[12px] lg:order-5",
                      row.allowed ? "text-ink-subtle" : "rounded-pill border border-danger/40 bg-danger/10 px-2 py-0.5 font-medium text-danger",
                    )}
                  >
                    {row.allowed ? "Allowed" : "Refused"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {(paged.pages > 1 || older) && (
        <div className="space-y-3 border-t border-line px-6 py-3.5 [&>nav]:mt-0">
          <LocalPager meta={paged} onPage={(page) => setPageState({ key: filterKey, page })} noun="entries" />
          {older && (
            <Link href={older} className="inline-block text-[13px] font-medium text-brand hover:underline">
              Older entries
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
