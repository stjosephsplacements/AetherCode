"use client";

import { ArrowDown, Code, PaintBrush, ShieldCheck, Stack } from "@phosphor-icons/react";
import { useState } from "react";
import { LocalPager } from "@/components/staff/pager";
import { Scene } from "@/components/site/artwork";
import { Rule } from "@/components/site/landing-bits";
import { type ChangeTag, RELEASES } from "@/content/changelog";
import { paginate } from "@/lib/paginate";
import { cn } from "@/lib/utils";

const AREAS: Record<ChangeTag, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  Platform: Stack,
  UI: PaintBrush,
  Security: ShieldCheck,
  Compilers: Code,
};
const TAGS = Object.keys(AREAS) as ChangeTag[];

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = (date: string) => dateFormat.format(new Date(date));

/** The changelog: the newest release in the page's header, then every one, filtered by area. */
export function ReleaseList({ intro }: { intro: React.ReactNode }) {
  const [tag, setTag] = useState<ChangeTag | null>(null);
  const shown = tag ? RELEASES.filter((release) => release.tags.includes(tag)) : RELEASES;
  const [pageState, setPageState] = useState({ tag, page: 1 });
  const paged = paginate(shown, pageState.tag === tag ? pageState.page : 1, 10);
  const latest = RELEASES[0];

  return (
    <>
      <section className="py-6 sm:py-10">
        <Scene slot="changelog" words="right" priority>
          {intro}
          {latest && (
            <a href="#releases" className="group mt-8 block rounded-panel border border-line bg-surface p-5 transition-colors hover:border-line-strong sm:p-6">
              <span className="flex items-center gap-3 text-[13px] text-ink-subtle">
                <span className="rounded-pill bg-brand-soft px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brand">latest</span>
                {shortDate(latest.date)}
              </span>
              <span className="mt-3 flex items-center justify-between gap-4">
                <span className="text-[18px] font-medium leading-snug text-ink">{latest.title}</span>
                <ArrowDown aria-hidden className="size-5 shrink-0 text-ink-subtle transition-[transform,color] group-hover:translate-y-0.5 group-hover:text-brand" />
              </span>
            </a>
          )}
        </Scene>
      </section>

      <Rule />

      <section id="releases" className="scroll-mt-16 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="group" aria-label="Filter by area" className="flex flex-wrap gap-2">
              {[null, ...TAGS].map((value) => {
                const Icon = value ? AREAS[value] : null;
                const count = value ? RELEASES.filter((release) => release.tags.includes(value)).length : RELEASES.length;
                return (
                  <button
                    key={value ?? "all"}
                    type="button"
                    aria-pressed={tag === value}
                    onClick={() => setTag(value)}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-pill border px-4 text-[14px] transition-colors",
                      tag === value ? "border-ink bg-ink text-canvas" : "border-line text-ink-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {Icon && <Icon aria-hidden className="size-4" />}
                    {value ?? "Everything"}
                    <span className={cn("text-[12.5px] tabular-nums", tag === value ? "opacity-60" : "text-ink-subtle")}>{count}</span>
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className="text-[14px] text-ink-subtle">
              {shown.length} {shown.length === 1 ? "release" : "releases"}
            </p>
          </div>

          <ol className="mt-10">
            {paged.rows.map((release) => (
              <li key={release.date} id={release.date} className="grid scroll-mt-24 gap-x-12 gap-y-4 border-t border-line py-10 last:pb-0 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <div className="lg:sticky lg:top-24 lg:self-start">
                  {/* The date is the release's permanent address. */}
                  <a href={`#${release.date}`} className="text-[14px] text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                    <time dateTime={release.date}>{shortDate(release.date)}</time>
                  </a>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {release.tags.map((value) => {
                      const Icon = AREAS[value];
                      return (
                        <li key={value} className="inline-flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-[12.5px] text-ink-muted">
                          <Icon aria-hidden className="size-3.5 text-brand" />
                          {value}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <article className="rounded-panel border border-line bg-surface p-6 sm:p-8">
                  <h2 data-nosplit className="heading text-[1.9rem] leading-tight text-ink sm:text-[2.2rem]">
                    {release.title}
                  </h2>
                  <ul className="mt-5 divide-y divide-line">
                    {release.changes.map((change) => (
                      <li key={change} className="flex gap-4 py-3.5 text-[15.5px] leading-relaxed text-ink-muted last:pb-0">
                        <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-brand" />
                        {change}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <LocalPager meta={paged} onPage={(page) => setPageState({ tag, page })} noun="releases" />
          </div>
        </div>
      </section>
    </>
  );
}
