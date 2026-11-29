import Link from "next/link";
import { SITE } from "@/lib/site";
import { Artwork } from "./artwork";
import { ExamPreview } from "./exam-preview";
import { DecodeText, SlabLight } from "./hero-effects";
import { Rule } from "./landing-bits";

// Real figures only, from lib/site.ts.
const FACTS = [
  { value: SITE.stats.students, label: "students have sat exams here" },
  { value: SITE.stats.runs, label: "code runs judged" },
  { value: String(SITE.languages.length), label: "languages, compiled and sandboxed" },
  { value: "Sandboxed", label: "every run, with no network" },
];

/** Entrance order for the hero's pieces; each rises with this delay (ms). */
const rise = (delay: number) => ({ style: { animationDelay: `${delay}ms` } as React.CSSProperties });

/**
 * The hero, one composition in its own dark scope: a large centred headline
 * over its cinematic layer, the real exam screen lit the same way, and
 * a framed strip of facts. Pieces rise in order on load.
 */
export function Hero() {
  return (
    <section
      data-theme="dark"
      className="relative isolate -mt-16 overflow-hidden bg-canvas pt-16 text-ink"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[56rem] bg-[radial-gradient(34%_46%_at_50%_42%,color-mix(in_srgb,var(--canvas)_72%,transparent),transparent_80%)]" />
      <SlabLight />

      <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 pt-16 text-center sm:pt-[clamp(2.5rem,8vh,7rem)]">
        <Link
          href="/changelog"
          {...rise(0)}
          className="hero-rise inline-flex items-center gap-2 rounded-pill border border-line-strong py-1 pl-1 pr-3 text-[13px] text-ink-muted transition-colors hover:border-ink-subtle hover:text-ink"
        >
          <span className="rounded-pill bg-brand-soft px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brand">new</span>
          Live proctor grid for exam day
          <span aria-hidden className="text-ink-subtle">→</span>
        </Link>

        <h1 data-nosplit className="heading mt-7 max-w-5xl text-[3.2rem] leading-[1] sm:text-[5.4rem] lg:text-[clamp(4.5rem,11.5vh,6.6rem)]">
          <span {...rise(200)} className="hero-rise block text-ink">
            <DecodeText text="Coding exams" delay={200} />
          </span>
          <span {...rise(320)} className="hero-rise block text-ink-subtle">
            <em>
              <DecodeText text="students don't dread." delay={380} />
            </em>
          </span>
        </h1>

        <p {...rise(460)} className="hero-rise mt-7 max-w-[36rem] text-[17px] leading-relaxed text-ink-muted sm:text-[18px]">
          One calm editor, the same hidden tests for everyone and a timer nobody can bend. Staff get the questions, the live room and the
          results, without the spreadsheets.
        </p>

        <div {...rise(580)} className="hero-rise mt-9 flex flex-wrap items-center justify-center gap-3 text-[15px] font-medium">
          <Link href="/login" className="rounded-control bg-ink px-5 py-2.5 text-canvas transition-opacity hover:opacity-85">
            Sign in
          </Link>
          <Link href="#story" className="rounded-control border border-line-strong px-5 py-2.5 text-ink transition-colors hover:bg-hover">
            See how an exam runs
          </Link>
        </div>

        {/* Two laptops, kept inside the page frame: either side of the buttons on wide screens, below them on narrow ones. */}
        <Artwork
          slot="hero"
          priority
          className="mt-6 aspect-[16/7] w-[calc(100%+3rem)] lg:absolute! lg:inset-x-0 lg:-bottom-16 lg:-z-20 lg:mx-auto lg:mt-0 lg:aspect-video lg:w-full lg:max-w-[71rem] lg:[mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent),linear-gradient(to_bottom,black_82%,transparent_99%)]"
          imageClassName="object-bottom"
        />
      </div>

      {/* The exam screen, lit from above and fading into the page at its foot. */}
      <div {...rise(720)} className="hero-rise relative z-10 mx-auto mt-4 max-w-5xl px-4 [perspective:1800px] lg:mt-24">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-56 w-[85%] -translate-x-1/2 -translate-y-1/3 rounded-full bg-[color-mix(in_srgb,var(--ink)_7%,transparent)] blur-[100px]" />
        <div data-tilt className="relative origin-top rounded-panel bg-canvas [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
          <ExamPreview />
        </div>
      </div>

      <Rule />
      <dl {...rise(860)} className="hero-rise mx-auto grid max-w-6xl grid-cols-2 lg:grid-cols-4">
        {FACTS.map((fact, index) => (
          <div key={fact.label} className={`flex flex-col-reverse gap-1 px-6 py-7 ${index > 0 ? "lg:border-l lg:border-line" : ""} ${index % 2 === 1 ? "border-l border-line" : ""} ${index > 1 ? "border-t border-line lg:border-t-0" : ""}`}>
            <dt className="text-[13.5px] text-ink-subtle">{fact.label}</dt>
            <dd className="text-[1.9rem] font-medium tracking-[-0.03em] text-ink">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
