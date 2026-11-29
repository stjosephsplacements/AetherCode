import type { ReactNode } from "react";
import type { ArtworkSlot } from "@/assets/cinematic";
import { Scene } from "./artwork";
import { Contents } from "./contents";
import { Frame, Rule } from "./landing-bits";

export type DocSection = { id: string; title: string; body: ReactNode };

/** A card that jumps to one section, for pages worth skimming first. */
export type DocHighlight = { section: string; icon: ReactNode; title: string; body: string };

/** A long-form page (policy, terms, security): a pictured header, then contents beside the sections. */
export function DocumentPage({
  title,
  subtitle,
  intro,
  updated,
  art,
  action,
  highlights,
  sections,
}: {
  title: string;
  subtitle: string;
  intro: ReactNode;
  updated?: string;
  art: ArtworkSlot;
  /** What most visitors came to do, under the introduction. */
  action?: ReactNode;
  highlights?: DocHighlight[];
  sections: DocSection[];
}) {
  return (
    <div className="relative">
      <Frame />

      <section className="py-6 sm:py-10">
        <Scene slot={art} words="left" priority>
          <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
            <span className="block text-ink">{title}</span>
            <span className="block text-ink-subtle">{subtitle}</span>
          </h1>
          <div className="mt-6 max-w-[46ch] text-[16px] leading-[1.75] text-ink-muted [&_a]:text-ink [&_a]:underline [&_a]:decoration-brand [&_a]:underline-offset-4">{intro}</div>
          {updated && <p className="mt-4 text-[13.5px] text-ink-subtle">Last updated {updated}</p>}
          {action && <div className="mt-8">{action}</div>}
        </Scene>
      </section>

      <Rule />

      {highlights && (
        <>
          <section className="py-14 sm:py-20">
            <ul data-reveal className="mx-auto grid max-w-6xl gap-3 px-6 sm:grid-cols-2 lg:grid-cols-3">
              {highlights.map((highlight) => (
                <li key={highlight.section}>
                  <a href={`#${highlight.section}`} className="group flex h-full flex-col gap-4 sm:gap-8 rounded-panel border border-line bg-surface p-6 transition-colors hover:border-line-strong">
                    <span aria-hidden className="text-brand transition-transform duration-300 group-hover:-translate-y-0.5">
                      {highlight.icon}
                    </span>
                    <span>
                      <span className="block text-[1.15rem] font-medium tracking-[-0.01em] text-ink">{highlight.title}</span>
                      <span className="mt-2 block text-[14.5px] leading-relaxed text-ink-muted">{highlight.body}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <Rule />
        </>
      )}

      <div className="mx-auto grid max-w-6xl gap-x-12 px-6 py-14 sm:py-20 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className="text-[13.5px] font-medium text-ink">On this page</p>
            <Contents sections={sections.map(({ id, title: name }) => ({ id, title: name }))} />
          </div>
        </nav>
        <div className="min-w-0">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0 last:pb-0">
              <h2 data-nosplit className="heading text-[2rem] leading-tight text-ink">
                {section.title}
              </h2>
              <div className="prose-doc mt-5 max-w-[46rem]">{section.body}</div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
