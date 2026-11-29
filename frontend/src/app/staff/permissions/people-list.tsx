"use client";

import { MagnifyingGlass } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { cn } from "@/lib/utils";

export type Person = { principalId: string; collegeId: string; collegeName: string; name: string; labels: string[]; href: string };

/** The staff you can give permissions to: searchable, the chosen one marked. */
export function PeopleList({
  people,
  chosen,
  showCollege,
}: {
  people: Person[];
  chosen: { principalId: string; collegeId: string } | null;
  showCollege: boolean;
}) {
  const [query, setQuery] = useState("");
  const needle = useDeferredValue(query.trim().toLowerCase());
  const shown = needle ? people.filter((person) => `${person.name} ${person.collegeName} ${person.labels.join(" ")}`.toLowerCase().includes(needle)) : people;
  return (
    <nav aria-label="People" className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-surface">
      <div className="border-b border-line p-2.5">
        <div className="relative">
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${people.length} staff`}
            aria-label="Search staff"
            className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15"
          />
        </div>
      </div>
      <ul className="max-h-80 min-h-0 flex-1 space-y-1 overflow-y-auto p-2 xl:max-h-none" aria-label="Staff">
        {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-muted">No one matches.</li>}
        {shown.map((person) => {
          const current = chosen?.principalId === person.principalId && chosen.collegeId === person.collegeId;
          return (
            <li key={`${person.collegeId}-${person.principalId}`}>
              <Link
                href={person.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-control border p-2.5 transition-colors",
                  current ? "border-neon/40 bg-neon/10 text-ink" : "border-transparent text-ink-muted hover:bg-hover hover:text-ink",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[14px]", current ? "font-semibold text-ink" : "font-medium")}>{person.name}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">{[...person.labels, ...(showCollege ? [person.collegeName] : [])].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
