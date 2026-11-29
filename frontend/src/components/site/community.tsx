import { cn } from "@/lib/utils";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

// Illustrative examples, never real student data.
const PROBLEMS = [
  { name: "Two sums", level: "Easy", state: "Solved" },
  { name: "Balanced braces", level: "Easy", state: "Solved" },
  { name: "Second largest", level: "Easy", state: "Tried" },
  { name: "Merge intervals", level: "Medium", state: "New" },
  { name: "Longest substring", level: "Medium", state: "New" },
];

const STATE: Record<string, string> = {
  Solved: "bg-success-soft text-success",
  Tried: "bg-warning-soft text-warning",
  New: "border border-line text-ink-muted",
};

const BARS = [18, 26, 34, 28, 52, 62, 40, 70, 56, 68, 92, 84];

const EVENTS = [
  { name: "Weekend contest", when: "Sat, 10:00", saved: true },
  { name: "48-hour hackathon", when: "Open now", saved: true },
  { name: "Good first issue", when: "Open source", saved: false },
];

const STORIES = ["Round one: the aptitude test", "What the technical panel asked", "How I prepared in a month"];

function Card({ label, title, body, className, children }: { label: string; title: string; body: string; className?: string; children: React.ReactNode }) {
  return (
    <article data-reveal className={cn("flex min-w-0 flex-col justify-between gap-8 overflow-hidden rounded-panel border border-line bg-surface p-7", className)}>
      <div>
        <p className="text-[13px] font-medium text-brand">{label}</p>
        <h3 className="mt-3 text-[1.5rem] font-medium tracking-[-0.02em] text-ink">{title}</h3>
        <p className="mt-2 max-w-[34rem] text-[15px] leading-relaxed text-ink-muted">{body}</p>
      </div>
      <div aria-hidden>{children}</div>
    </article>
  );
}

const panel = "divide-y divide-line rounded-control border border-line bg-canvas text-[13.5px]";

/** Between exams: practice, progress, interview stories and contests, each shown as a small piece of the product. */
export function Community() {
  return (
    <section className="py-16 sm:py-24">
      <Scene slot="practice" words="left">
        <Eyebrow>Between exams</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">Exams are one day.</span>
          <span className="block text-ink-subtle">Getting good is every other day.</span>
        </h2>
      </Scene>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mt-8 grid gap-4 lg:grid-cols-6">
          <Card
            label="Practice"
            title="A practice catalogue in the same editor."
            body="The editor you sit exams in is the one you practise in, so exam day feels familiar."
            className="lg:col-span-4"
          >
            <ul className={panel}>
              {PROBLEMS.map((problem) => (
                <li key={problem.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_5rem]">
                  <span className="truncate text-ink">{problem.name}</span>
                  <span className="hidden text-ink-subtle sm:block">{problem.level}</span>
                  <span className={cn("justify-self-end rounded-pill px-2.5 py-0.5 text-[12px] font-medium", STATE[problem.state])}>{problem.state}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card label="Progress" title="See yourself get better." body="Your results and practice add up on your profile." className="lg:col-span-2">
            <div className="flex h-40 items-end gap-1.5 border-b border-line">
              {BARS.map((height, index) => (
                <span
                  key={index}
                  className={cn("flex-1 rounded-t-[4px]", index >= BARS.length - 2 ? "bg-brand" : "bg-brand/30")}
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </Card>

          <Card
            label="Interviews"
            title="Hear it from seniors."
            body="Interview experiences and blogs from people who went through placements, approved by staff before they appear."
            className="lg:col-span-3"
          >
            <ul className={panel}>
              {STORIES.map((story) => (
                <li key={story} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="truncate text-ink">{story}</span>
                  <span className="shrink-0 text-[12px] text-ink-subtle">Approved</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            label="Contests and hackathons"
            title="Everything worth entering, in one list."
            body="Browse and save contests, hackathons and open-source issues. Link your coding accounts and keep a task list."
            className="lg:col-span-3"
          >
            <ul className={panel}>
              {EVENTS.map((event) => (
                <li key={event.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_4.5rem]">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{event.name}</span>
                    <span className="block text-[12px] text-ink-subtle sm:hidden">{event.when}</span>
                  </span>
                  <span className="hidden text-ink-subtle sm:block">{event.when}</span>
                  <span className={cn("justify-self-end text-[12px] font-medium", event.saved ? "text-brand" : "text-ink-muted")}>
                    {event.saved ? "Saved" : "Save"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </section>
  );
}
