import Link from "next/link";
import { Artwork } from "./artwork";
import { Eyebrow, WindowStack } from "./landing-bits";

/** A small row of the exam list a student sees. */
function StudentView() {
  const rows = [
    { name: "DSA mid-term", state: "Live", tone: "text-success" },
    { name: "OOPs lab", state: "Tomorrow, 10:00", tone: "text-ink-muted" },
    { name: "Python basics", state: "Results out", tone: "text-brand" },
  ];
  return (
    <ul className="divide-y divide-line text-[13px]">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center justify-between py-2">
          <span className="text-ink">{row.name}</span>
          <span className={row.tone}>{row.state}</span>
        </li>
      ))}
    </ul>
  );
}

/** The model check a faculty member runs before publishing. */
function FacultyView() {
  return (
    <div className="text-[13px]">
      <p className="text-ink">Second largest</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <span className="rounded-chip border border-line px-2 py-1.5 text-ink-muted">2 sample tests</span>
        <span className="rounded-chip border border-line px-2 py-1.5 text-ink-muted">8 hidden tests</span>
      </div>
      <p className="mt-3 flex items-center gap-2 text-success">
        <span aria-hidden>✓</span> Model solution passes every test
      </p>
    </div>
  );
}

/** One run's verdicts, as the judge reports them. */
function CodeView() {
  const tests = ["accepted", "accepted", "accepted", "accepted"];
  return (
    <div className="text-[13px]">
      <p className="flex items-center justify-between text-ink">
        cpp17 <span className="text-ink-subtle">no network · 256 MB</span>
      </p>
      <div className="mt-3 flex gap-1.5">
        {tests.map((test, index) => (
          <span key={index} title={test} className="h-6 flex-1 rounded-[4px] bg-success/20" />
        ))}
      </div>
      <p className="mt-3 text-success">4 of 4 tests passed</p>
    </div>
  );
}

const COLUMNS = [
  {
    titles: ["OOPs lab", "DSA mid-term", "Your exams"] as [string, string, string],
    view: <StudentView />,
    title: "For students",
    body: "Sit exams in one calm editor, practise between them, and see a verdict for every test once results are out.",
    links: [
      { href: "/help", label: "Student guide" },
      { href: "/system-check", label: "Check my laptop" },
    ],
  },
  {
    titles: ["Monitor", "Results", "Question draft"] as [string, string, string],
    view: <FacultyView />,
    title: "For faculty",
    body: "Write questions with hidden tests, run the room live on exam day and release results you can stand behind.",
    links: [{ href: "/help", label: "Staff guide" }],
  },
  {
    titles: ["Worker 3", "Worker 2", "Sandbox"] as [string, string, string],
    view: <CodeView />,
    title: "For the code",
    body: "Every submission compiles and runs in an isolated sandbox with hard limits, judged the same way for the whole room.",
    links: [{ href: "/architecture", label: "How it works" }],
  },
];

/** Who AetherCode is for, as three joined columns, each over a stack of real-looking windows. */
export function Why() {
  return (
    <section className="py-16 sm:py-24">
      <Artwork slot="why" className="mx-auto mb-6 aspect-[2/1] max-w-5xl sm:aspect-[5/2]" imageClassName="object-top" />
      <div className="mx-auto max-w-6xl px-6">
        <Eyebrow>Why AetherCode</Eyebrow>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <h2 className="heading text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
            <span className="block text-ink">A fair exam is a calm exam.</span>
            <span className="block text-ink-subtle">For everyone in the room.</span>
          </h2>
          <p data-reveal className="text-[16px] leading-relaxed text-ink-muted">
            AetherCode was built inside a college placement cell, for lab exams with real students on real laptops. It takes care of the
            parts that used to go wrong.
          </p>
        </div>

        <div data-reveal className="mt-12 grid overflow-hidden rounded-panel border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-line">
          {COLUMNS.map((column) => (
            <article key={column.title} className="group flex flex-col border-b border-line pt-8 last:border-b-0 md:border-b-0">
              <WindowStack titles={column.titles}>{column.view}</WindowStack>
              <div className="flex flex-1 flex-col px-7 pb-7 pt-10">
                <h3 className="text-[1.5rem] font-medium tracking-[-0.02em] text-ink">{column.title}</h3>
                <p className="mt-3 flex-1 text-[15px] leading-relaxed text-ink-muted">{column.body}</p>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[14px] font-medium">
                  {column.links.map((link) => (
                    <Link key={link.label} href={link.href} className="text-ink transition-colors hover:text-brand">
                      {link.label} <span className="text-ink-subtle">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
