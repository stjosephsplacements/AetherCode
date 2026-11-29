import { Broadcast, Compass, EyeSlash, LockKey, SealCheck, Timer } from "@phosphor-icons/react/ssr";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

const FEATURES = [
  { icon: EyeSlash, title: "Hidden tests stay hidden", body: "Students run on the samples. Hidden tests are never shown and never reach a sample run." },
  { icon: Timer, title: "A timer nobody can bend", body: "The deadline lives on the server. Work autosaves and the exam hands itself in at time-up." },
  { icon: LockKey, title: "Lab lockdown", body: "Lock an exam to Safe Exam Browser and the lab's network, launched from the exam page." },
  { icon: Broadcast, title: "The whole room, live", body: "Who is in, how far they got, any violations. Announce or grant extra time from your desk." },
  { icon: SealCheck, title: "Results you can stand behind", body: "Similarity report, audit log and regrading before release. A verdict for every test." },
  { icon: Compass, title: "Something between exams", body: "Practice problems, interview experiences from seniors, contests and a profile that grows." },
];

/** What the platform takes care of, as one bordered grid of cells. */
export function Features() {
  return (
    <section className="py-16 sm:py-24">
      <Scene slot="features" words="right">
        <Eyebrow>What it takes care of</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">The parts of exam day</span>
          <span className="block text-ink-subtle">nobody wants to think about.</span>
        </h2>
      </Scene>
      <div className="mx-auto max-w-6xl px-6">
        <div data-reveal className="mt-8 grid overflow-hidden rounded-panel border border-line sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="group relative -mb-px -mr-px border-b border-r border-line bg-surface/60 p-8 backdrop-blur transition-colors hover:bg-surface"
            >
              <feature.icon aria-hidden className="size-7 text-brand transition-transform duration-300 group-hover:-translate-y-0.5" />
              <h3 className="mt-8 text-[1.15rem] font-medium tracking-[-0.01em] text-ink">{feature.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{feature.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
