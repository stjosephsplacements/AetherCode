import Link from "next/link";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

// From the README's architecture and AGENTS.md's security controls.
const CONTROLS = [
  { tag: "RLS", title: "Every college walled off", body: "Each service keeps its own PostgreSQL with forced row-level security, so one college can never read another's data." },
  { tag: "CAP", title: "Permission that expires in seconds", body: "Services act on signed authorization capabilities that expire after five seconds." },
  { tag: "mTLS", title: "Services prove who they are", body: "Internal traffic is mutually authenticated TLS: every service carries its own certificate." },
  { tag: "SBX", title: "Code runs in a sandbox", body: "Submissions compile and run with cgroup limits, syscall filters, a read-only filesystem and no network." },
  { tag: "SEB", title: "Locked-down exams", body: "Exams can require Safe Exam Browser and a lab network; the server checks every request." },
  { tag: "LOG", title: "An audit trail for everything", body: "Staff actions are logged for review after each exam, alongside the similarity report." },
];

/** The security underneath, as tagged cells. */
export function Trust() {
  return (
    <section className="py-16 sm:py-24">
      <Scene slot="security" words="left">
        <Eyebrow>Security underneath</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">Built like the marks matter.</span>
          <span className="block text-ink-subtle">Because they do.</span>
        </h2>
        <p data-reveal className="mt-6 max-w-[30rem] text-[16px] leading-relaxed text-ink-muted">
          Placement marks decide real things for real students. These controls are load-bearing, not features you can switch off.{" "}
          <Link href="/security" className="text-ink underline decoration-brand underline-offset-4 hover:text-brand">
            Read the security page
          </Link>
        </p>
      </Scene>
      <div className="mx-auto max-w-6xl px-6">
        <div data-reveal className="mt-8 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {CONTROLS.map((control) => (
            <article key={control.tag} className="bg-canvas p-7 transition-colors hover:bg-surface">
              <span className="inline-block rounded-chip border border-brand/40 bg-brand-soft px-2 py-0.5 font-mono text-[11px] tracking-[0.08em] text-brand">
                {control.tag}
              </span>
              <h3 className="mt-6 text-[1.15rem] font-medium tracking-[-0.01em] text-ink">{control.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{control.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
