import { ArrowRight } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Scene } from "@/components/site/artwork";
import { Eyebrow, Frame, Rule } from "@/components/site/landing-bits";
import { contacts } from "@/lib/server/contacts";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "About",
  description: "Why AetherCode exists: fair coding assessments built by students and the St. Joseph's Placements and Training Cell.",
  alternates: { canonical: "/about" },
};

const STATS = [
  { value: SITE.stats.students, label: "students assessed" },
  { value: SITE.stats.runs, label: "code runs judged" },
  { value: String(SITE.languages.length), label: "languages supported" },
];

const PRINCIPLES = [
  { title: "The same exam.", body: "Everyone writes in the same editor and is marked against the same hidden tests." },
  { title: "The same judge.", body: "Every submission compiles and runs in the same sandbox, with the same limits." },
  { title: "The same clock.", body: "The deadline is kept by the server, so no laptop runs faster than another." },
];

const BUILDERS = [
  {
    name: "AlgoQX",
    role: "A student venture",
    body: "Built the first exam app for the cell's HOPE assessments, and builds and maintains AetherCode with the cell.",
  },
  {
    name: "St. Joseph's Placements and Training Cell",
    role: "St. Joseph's Group of Institutions",
    body: "Where AetherCode began: lab exams with real students on real laptops, and the people who run them.",
  },
];

const heading = "heading text-[2.2rem] leading-[1.08] sm:text-[3rem]";

// The contact comes from the environment at start-up, not from the image build.
export const dynamic = "force-dynamic";

export default function AboutPage() {
  const { support } = contacts();
  return (
    <div className="relative">
      <Frame />

      <section className="py-6 sm:py-10">
        <Scene slot="about" words="left" priority>
          <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
            <span className="block text-ink">Let your code</span>
            <span className="block text-ink-subtle">do the talking.</span>
          </h1>
          <p className="mt-6 max-w-[44ch] text-[17px] leading-[1.75] text-ink-muted">
            A placement shouldn&apos;t depend on which college you went to or who you know. It should depend on whether you can solve
            the problem in front of you.
          </p>
        </Scene>
      </section>

      <Rule />
      <dl className="mx-auto grid max-w-6xl sm:grid-cols-3">
        {STATS.map((stat, index) => (
          <div key={stat.label} className={cn("flex flex-col-reverse gap-2 px-6 py-10", index > 0 && "border-t border-line sm:border-l sm:border-t-0")}>
            <dt className="text-[14.5px] text-ink-subtle">{stat.label}</dt>
            <dd className="heading text-[3.6rem] leading-none text-ink">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <Rule />

      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>What we hold to</Eyebrow>
          <h2 className={cn(heading, "mt-5")}>
            <span className="block text-ink">Every student gets</span>
            <span className="block text-ink-subtle">the same fair shot.</span>
          </h2>
          <div data-reveal className="mt-12 grid overflow-hidden rounded-panel border border-line md:grid-cols-3 md:divide-x md:divide-line">
            {PRINCIPLES.map((principle) => (
              <div key={principle.title} className="border-b border-line bg-surface p-8 last:border-b-0 md:border-b-0">
                <h3 className="text-[1.6rem] font-medium tracking-[-0.02em] text-ink">{principle.title}</h3>
                <p className="mt-3 text-[15.5px] leading-relaxed text-ink-muted">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Rule />

      <section className="py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 px-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>Our story</Eyebrow>
            <h2 className={cn(heading, "mt-5")}>
              <span className="block text-ink">Built by students,</span>
              <span className="block text-ink-subtle">for students.</span>
            </h2>
          </div>
          <div data-reveal className="space-y-5 text-[17px] leading-[1.8] text-ink-muted">
            <p>
              AetherCode began as the exam app for the St. Joseph&apos;s Placements and Training Cell&apos;s HOPE assessments, built by
              AlgoQX, a student venture.
            </p>
            <p>
              It has since grown into a platform any college can run on its own servers, with Safe Exam Browser lockdown, sandboxed
              judging and results staff can trust.
            </p>
            <p>It is built and maintained by {SITE.operatorShort}.</p>
          </div>
        </div>
        <div className="mx-auto mt-14 grid max-w-6xl gap-4 px-6 md:grid-cols-2">
          {BUILDERS.map((builder) => (
            <article key={builder.name} data-reveal className="rounded-panel border border-line bg-surface p-8">
              <p className="text-[13.5px] text-brand">{builder.role}</p>
              <h3 className="mt-3 text-[1.5rem] font-medium leading-snug tracking-[-0.02em] text-ink">{builder.name}</h3>
              <p className="mt-3 text-[15.5px] leading-relaxed text-ink-muted">{builder.body}</p>
            </article>
          ))}
        </div>
      </section>

      <Rule />

      <section id="licensing" className="scroll-mt-16 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>For colleges</Eyebrow>
          <h2 className={cn(heading, "mt-5")}>
            <span className="block text-ink">Not a black box.</span>
            <span className="block text-ink-subtle">Yours to inspect.</span>
          </h2>
          <p data-reveal className="mt-6 max-w-[46rem] text-[16.5px] leading-[1.75] text-ink-muted">
            Colleges use AetherCode under a licence, hosted for them or installed on their own servers. Software that decides careers
            shouldn&apos;t be a mystery, so how marks are decided and how exams are kept honest is documented, and licensed colleges
            can audit the deployment they run.
          </p>
          <div data-reveal className="mt-9 flex flex-wrap items-center gap-3 text-[15px] font-medium">
            {support && (
              <a href={`mailto:${support}?subject=AetherCode%20licence`} className="rounded-control bg-ink px-5 py-2.5 text-canvas transition-opacity hover:opacity-85">
                Talk to us about a licence
              </a>
            )}
            <Link href="/security" className="rounded-control border border-line-strong px-5 py-2.5 text-ink transition-colors hover:bg-hover">
              How exams stay honest
            </Link>
            <Link href="/architecture" className="group inline-flex items-center gap-1.5 px-2 py-2.5 text-ink-muted transition-colors hover:text-ink">
              How it is built <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          {!support && (
            <p className="mt-6 text-[14.5px] text-ink-subtle">To license AetherCode, contact the placements and training cell of St. Joseph&apos;s Group of Institutions.</p>
          )}
        </div>
      </section>
    </div>
  );
}
