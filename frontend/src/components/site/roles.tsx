import Link from "next/link";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

// From docs/GETTING-STARTED.md: what each role does first.
const ROLES = [
  { glyph: "@", role: "Student", line: "Sit exams, practise, read released results with a verdict for every test.", href: "/help" },
  { glyph: "&", role: "Faculty", line: "Write questions with hidden tests, schedule exams, run the monitor, release results.", href: "/help" },
  { glyph: "%", role: "Mentor", line: "Read students, progress and results across your scope, without changing exams.", href: "/help" },
  { glyph: "#", role: "College admin", line: "Departments, batches, student imports, staff accounts and the audit trail.", href: "/help" },
  { glyph: "$", role: "Placement officer", line: "Placement departments, targeted exams and placement analytics.", href: "/help" },
  { glyph: "*", role: "Platform admin", line: "Colleges, status and incidents during exams, backups and upgrades.", href: "/help" },
];

/** One cell per role, each with what that person does first. */
export function Roles() {
  return (
    <section className="py-16 sm:py-24">
      <Scene slot="roles" words="left">
        <Eyebrow>Made for every desk</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">Six roles, one platform.</span>
          <span className="block text-ink-subtle">Each sees only what it needs.</span>
        </h2>
        <p data-reveal className="mt-6 max-w-[30rem] text-[16px] leading-relaxed text-ink-muted">
          Access follows the role and its scope: a mentor reads, faculty author, a college admin manages their college. Nobody gets more
          than the job needs.
        </p>
      </Scene>
      <div className="mx-auto max-w-6xl px-6">
        <div data-reveal className="mt-8 grid overflow-hidden rounded-panel border border-line sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((item) => (
            <Link
              key={item.role}
              href={item.href}
              className="group relative -mb-px -mr-px flex min-h-52 flex-col justify-between border-b border-r border-line bg-surface/50 p-7 backdrop-blur transition-colors hover:bg-surface"
            >
              <div className="flex items-start justify-between">
                <span aria-hidden className="grid size-11 place-items-center rounded-control border border-line-strong font-mono text-[1.3rem] text-brand transition-colors group-hover:border-brand group-hover:bg-brand-soft">
                  {item.glyph}
                </span>
                <span aria-hidden className="font-mono text-[12px] text-ink-subtle transition-transform group-hover:translate-x-1 group-hover:text-brand">
                  →
                </span>
              </div>
              <div>
                <h3 className="mt-10 text-[1.3rem] font-medium tracking-[-0.01em] text-ink">{item.role}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{item.line}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
