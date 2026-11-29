import type { Icon } from "@phosphor-icons/react";
import { ArrowRight, Broadcast, Door, Lock, Package, Rocket, ShieldCheck } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Scene } from "@/components/site/artwork";
import { Eyebrow, Frame, Rule } from "@/components/site/landing-bits";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Architecture",
  description: "How AetherCode is built: a gateway in front of isolated services, row-level security per college, and a sandboxed judge.",
  alternates: { canonical: "/architecture" },
};

const SERVICES = [
  ["identity", "Sign-in, passwords, sessions"],
  ["tenant", "Colleges, departments, batches"],
  ["user", "Accounts, roles, permissions"],
  ["question-bank", "Questions, test cases, practice"],
  ["assessment", "Exams, pools, schedules"],
  ["submission", "Attempts, runs, grading"],
  ["seb", "Safe Exam Browser lockdown"],
  ["notification", "Notices, community"],
  ["analytics", "Results, reports"],
] as const;

/** One box in the diagram; the brand tint marks the parts that guard the way in and the code. */
function Node({ title, children, strong, note }: { title: string; children: ReactNode; strong?: boolean; note?: string }) {
  return (
    <div className={cn("flex h-full flex-col rounded-control border px-4 py-3.5", strong ? "border-brand/50 bg-brand-soft" : "border-line bg-canvas")}>
      <p className="text-[15px] font-medium text-ink">{title}</p>
      <p className="mt-1 text-[13px] leading-snug text-ink-muted">{children}</p>
      {note && <p className="mt-3 w-fit rounded-chip border border-line px-1.5 py-0.5 font-mono text-[10.5px] text-ink-subtle">{note}</p>}
    </div>
  );
}

/** One band of the diagram: its name on the left, its boxes on the right. */
function Layer({ label, line, children }: { label: string; line: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="lg:pt-5">
        <p className="heading text-[1.6rem] leading-tight text-ink">{label}</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-subtle">{line}</p>
      </div>
      <div className="rounded-panel border border-line bg-surface p-3 sm:p-4">{children}</div>
    </div>
  );
}

/** How one band reaches the next. */
function Connector({ label }: { label: string }) {
  return (
    <div className="grid gap-x-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="flex flex-col items-center py-1 lg:col-start-2">
        <span className="h-5 w-px bg-gradient-to-b from-line to-brand" />
        <span className="rounded-pill border border-brand/40 px-3 py-1 font-mono text-[11.5px] text-ink-muted">{label}</span>
        <span className="h-5 w-px bg-gradient-to-b from-brand to-line" />
      </div>
    </div>
  );
}

const FACTS = [
  ["9", "services, each with its own database"],
  ["mTLS", "on every call between services"],
  ["RLS", "row-level security per college"],
  ["0", "network access for submitted code"],
];

const PRINCIPLES: { icon: Icon; title: string; body: string }[] = [
  {
    icon: Door,
    title: "One door in",
    body: "Browsers only ever talk to the web app, and the web app only talks to the gateway. The gateway checks sessions, rate limits and Safe Exam Browser keys before anything reaches a service.",
  },
  {
    icon: ShieldCheck,
    title: "Colleges can't see each other",
    body: "Every row carries its college, and PostgreSQL row-level security enforces it inside the database. Each service has its own database and least-privilege role.",
  },
  {
    icon: Package,
    title: "Code runs in a box",
    body: "Submissions are queued to the judge, which runs them in the execution engine with no network, fresh workspaces and hard CPU, memory and time limits. Hidden tests never leave it.",
  },
  {
    icon: Lock,
    title: "Services trust certificates, not networks",
    body: "Every service has its own certificate and identity, and every call between them is mutual TLS.",
  },
  {
    icon: Broadcast,
    title: "Events, not shared tables",
    body: "Services publish changes on NATS JetStream through an outbox, so a slow consumer never blocks a student's submit.",
  },
  {
    icon: Rocket,
    title: "Ships safely",
    body: "Runs on one server with Docker Compose or on Kubernetes with Helm. Releases migrate first, then roll out each service and roll back automatically if it fails to come up.",
  },
];

const heading = "heading text-[2.2rem] leading-[1.08] sm:text-[3rem]";

export default function ArchitecturePage() {
  return (
    <div className="relative">
      <Frame />

      <section className="py-6 sm:py-10">
        <Scene slot="architecture" words="right" priority>
          <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
            <span className="block text-ink">How it is built.</span>
            <span className="block text-ink-subtle">One door in.</span>
          </h1>
          <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.75] text-ink-muted">
            For colleges and recruiters deciding whether to trust AetherCode with their exams. The full design, with the reasoning
            behind each decision, is available to licensed colleges on request.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-[15px] font-medium">
            <a href="#diagram" className="rounded-control bg-ink px-5 py-2.5 text-canvas transition-opacity hover:opacity-85">
              See the diagram
            </a>
            <Link href="/security" className="rounded-control border border-line-strong px-5 py-2.5 text-ink transition-colors hover:bg-hover">
              Security
            </Link>
          </div>
        </Scene>
      </section>

      <Rule />
      <dl className="mx-auto grid max-w-6xl grid-cols-2 lg:grid-cols-4">
        {FACTS.map(([value, label], index) => (
          <div
            key={label}
            className={cn("flex flex-col-reverse justify-end gap-2 px-6 py-10", index % 2 === 1 && "border-l border-line", index > 1 && "border-t border-line lg:border-t-0", index > 0 && "lg:border-l lg:border-line")}
          >
            <dt className="text-[14.5px] leading-snug text-ink-subtle">{label}</dt>
            <dd className="heading text-[3.2rem] leading-none text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <Rule />

      <section id="diagram" className="scroll-mt-16 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>The whole system</Eyebrow>
          <h2 className={cn(heading, "mt-5")}>
            <span className="block text-ink">From a student&apos;s screen</span>
            <span className="block text-ink-subtle">to the sandbox and back.</span>
          </h2>
          <figure className="mt-12">
            <figcaption className="sr-only">
              Students and staff use the web app, which calls the gateway. The gateway routes to nine services, each with its own
              database. The submission service sends code to the judge, which runs it in the sandboxed execution engine.
            </figcaption>
            <div data-reveal>
              <Layer label="People" line="Everyone comes in through the same site.">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Node title="Students">Exams, practice, results</Node>
                  <Node title="Staff">Authoring, monitoring, grading</Node>
                </div>
              </Layer>
            </div>
            <Connector label="HTTPS" />
            <div data-reveal>
              <Layer label="Edge" line="The only part a browser ever reaches.">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Node title="Web app">Next.js, server-rendered. Holds no data of its own.</Node>
                  <Node title="Gateway" strong>
                    Sessions, rate limits, Safe Exam Browser key checks, lab network rules
                  </Node>
                </div>
              </Layer>
            </div>
            <Connector label="mutual TLS" />
            <div data-reveal>
              <Layer label="Services" line="Nine of them, none able to read another's data.">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {SERVICES.map(([name, purpose]) => (
                    <Node key={name} title={name} note="PostgreSQL + RLS">
                      {purpose}
                    </Node>
                  ))}
                </div>
                <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
                  <Node title="NATS JetStream">Events between services</Node>
                  <Node title="MinIO">Encrypted files and exports</Node>
                </div>
              </Layer>
            </div>
            <Connector label="submission queues code" />
            <div data-reveal>
              <Layer label="Execution" line="Where untrusted code runs, boxed in.">
                <div className="grid gap-3 sm:grid-cols-[1fr_1.2fr]">
                  <Node title="Judge">Own database and queue, retries, weighted scoring</Node>
                  <Node title="Execution engine" strong>
                    Sandboxed runs: no network, hard CPU, memory and time limits
                  </Node>
                </div>
              </Layer>
            </div>
          </figure>
        </div>
      </section>

      <Rule />

      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>The decisions behind it</Eyebrow>
          <h2 className={cn(heading, "mt-5")}>
            <span className="block text-ink">Six rules</span>
            <span className="block text-ink-subtle">the design keeps.</span>
          </h2>
          <div data-reveal className="mt-12 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {PRINCIPLES.map(({ icon: Icon, title, body }) => (
              <article key={title} className="bg-surface p-8">
                <Icon aria-hidden className="size-7 text-brand" />
                <h3 className="mt-8 text-[1.2rem] font-medium leading-snug tracking-[-0.01em] text-ink">{title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{body}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14.5px] text-ink-muted">
            How to report a weakness is on the security page.
            <Link href="/security" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Security <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/status" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Service status <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
