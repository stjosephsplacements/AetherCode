"use client";

import { ArrowRight, BracketsCurly, CaretDown, ChalkboardTeacher, Code, Laptop, LockKey, MagnifyingGlass, Timer, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Scene } from "@/components/site/artwork";
import { Rule } from "@/components/site/landing-bits";
import { cn } from "@/lib/utils";
import { type Audience, matching, topicId } from "./search";

const ICONS: Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  "Before your exam": Laptop,
  "During an exam": Timer,
  "Safe Exam Browser": LockKey,
  "Writing your solution": Code,
  Languages: BracketsCurly,
  "For staff": ChalkboardTeacher,
};

const SUGGESTIONS = ["timer", "Safe Exam Browser", "Java", "password"];

const NEXT_STEPS = [
  { href: "/system-check", title: "Check my laptop", body: "Run it a day before, on the laptop and network you will use." },
  { href: "/status", title: "Service status", body: "See whether the website and the judge are working right now." },
  { href: "/login", title: "Sign in", body: "Open your exams, practice and released results." },
];

/** The help center: search in the page's header, topics, then every answer. */
export function HelpCenter({ intro }: { intro: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<Audience>("students");
  const input = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(query.trim());
  const searching = deferred.length > 0;

  const topics = matching(audience, deferred);
  const count = topics.reduce((total, topic) => total + topic.entries.length, 0);
  const other: Audience = audience === "students" ? "staff" : "students";
  const elsewhere = searching && count === 0 ? matching(other, deferred).reduce((total, topic) => total + topic.entries.length, 0) : 0;

  // The answers sit under the header, so Enter and the suggestions bring them into view.
  const showAnswers = () => document.getElementById("answers")?.scrollIntoView({ block: "start" });

  // "/" jumps to the search box, as on most documentation sites.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <section className="py-6 sm:py-10">
        <Scene slot="help" words="left" priority>
          {intro}
          <div className="relative mt-8">
            <label htmlFor="help-search" className="sr-only">
              Search help
            </label>
            <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-subtle" />
            <input
              id="help-search"
              ref={input}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
                if (event.key === "Enter") showAnswers();
              }}
              placeholder="Search the answers"
              autoComplete="off"
              className="h-14 w-full rounded-control border border-line-strong bg-surface pl-12 pr-14 text-[16px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:ring-4 focus:ring-brand/20 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-ink-subtle transition-colors hover:bg-hover hover:text-ink"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : (
              <kbd aria-hidden className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-chip border border-line-strong px-2 py-0.5 font-mono text-[12px] text-ink-subtle sm:block">
                /
              </kbd>
            )}
          </div>
          {searching && (
            <a href="#answers" className="mt-4 inline-block text-[14px] text-brand underline-offset-4 hover:underline">
              {count === 0 ? "No answers found. See below." : `See ${count} ${count === 1 ? "answer" : "answers"} below`}
            </a>
          )}
          <div className={cn("mt-4 flex flex-wrap items-center gap-2 text-[13px]", searching && "hidden")}>
            <span className="text-ink-subtle">Try</span>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setQuery(suggestion);
                  showAnswers();
                }}
                className="rounded-pill border border-line px-3 py-1 text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </Scene>
      </section>

      <Rule />

      <section id="answers" className="scroll-mt-16 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="group" aria-label="Who is asking" className="inline-flex gap-1 rounded-pill border border-line p-1 text-[14px]">
              {(["students", "staff"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={audience === value}
                  onClick={() => setAudience(value)}
                  className={cn("h-9 rounded-pill px-5 capitalize transition-colors", audience === value ? "bg-ink text-canvas" : "text-ink-muted hover:text-ink")}
                >
                  {value}
                </button>
              ))}
            </div>
            <p aria-live="polite" className="text-[14px] text-ink-subtle">
              {searching ? `${count} ${count === 1 ? "answer" : "answers"} for “${deferred}”` : `${count} answers`}
            </p>
          </div>

          {!searching && topics.length > 1 && (
            <nav aria-label="Topics" className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
              {topics.map((topic) => {
                const Icon = ICONS[topic.title] ?? Code;
                return (
                  <a key={topic.title} href={`#${topicId(topic.title)}`} className="group flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:gap-8 sm:p-5">
                    <Icon aria-hidden className="size-7 text-brand transition-transform duration-300 group-hover:-translate-y-0.5" />
                    <span>
                      <span className="block text-[15px] font-medium text-ink">{topic.title}</span>
                      <span className="mt-1 block text-[13px] text-ink-subtle">
                        {topic.entries.length} {topic.entries.length === 1 ? "answer" : "answers"}
                      </span>
                    </span>
                  </a>
                );
              })}
            </nav>
          )}

          {topics.length === 0 ? (
            <div className="mt-10 flex flex-col items-center rounded-panel border border-line bg-surface px-6 py-16 text-center">
              <MagnifyingGlass aria-hidden className="size-8 text-ink-subtle" />
              <p className="mt-5 text-[18px] font-medium text-ink">No answers match “{deferred}”</p>
              <p className="mt-2 max-w-[40ch] text-[14.5px] text-ink-muted">Try a shorter word, or ask your invigilator or exam administrator.</p>
              {elsewhere > 0 && (
                <button type="button" onClick={() => setAudience(other)} className="mt-6 rounded-control border border-line-strong px-4 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-hover">
                  Show {elsewhere} for {other}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-14">
              {topics.map((topic) => (
                <section key={topic.title} id={topicId(topic.title)} className="grid scroll-mt-24 gap-x-12 gap-y-4 border-t border-line py-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
                  <h2 className="heading text-[1.9rem] leading-tight text-ink lg:sticky lg:top-24 lg:self-start" data-nosplit>
                    {topic.title}
                  </h2>
                  <div className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                    {topic.entries.map((entry) => (
                      // Browsing keeps one answer open at a time; a search opens every match.
                      <details key={`${searching}-${entry.question}`} name={searching ? undefined : "help"} open={searching || undefined} className="group">
                        <summary className="flex list-none items-center justify-between gap-6 px-6 py-5 text-[16px] font-medium text-ink transition-colors hover:bg-hover [&::-webkit-details-marker]:hidden">
                          {entry.question}
                          <CaretDown aria-hidden className="size-4 shrink-0 text-ink-subtle transition-transform duration-300 group-open:rotate-180" />
                        </summary>
                        <div className="px-6 pb-6 pr-14 text-[15px] leading-relaxed text-ink-muted">{entry.answer}</div>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>

      <Rule />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="heading text-[2.2rem] leading-[1.08] sm:text-[2.8rem]">
            <span className="block text-ink">Still stuck?</span>
            <span className="block text-ink-subtle">In an exam, tell your invigilator first.</span>
          </h2>
          <div className="mt-10 grid overflow-hidden rounded-panel border border-line md:grid-cols-3 md:divide-x md:divide-line">
            {NEXT_STEPS.map((step) => (
              <Link key={step.href} href={step.href} className="group flex flex-col justify-between gap-10 border-b border-line bg-surface p-7 transition-colors last:border-b-0 hover:bg-surface-2 md:border-b-0">
                <span>
                  <span className="block text-[1.2rem] font-medium tracking-[-0.01em] text-ink">{step.title}</span>
                  <span className="mt-2 block text-[15px] leading-relaxed text-ink-muted">{step.body}</span>
                </span>
                <ArrowRight aria-hidden className="size-5 text-ink-subtle transition-[transform,color] group-hover:translate-x-1 group-hover:text-brand" />
              </Link>
            ))}
          </div>
          <p className="mt-6 text-[14px] text-ink-subtle">
            Forgot your password? Your exam administrator or faculty can reset it from your student page.
          </p>
        </div>
      </section>
    </>
  );
}
