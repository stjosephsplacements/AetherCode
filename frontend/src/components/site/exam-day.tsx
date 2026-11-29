import { Artwork } from "./artwork";
import { Eyebrow } from "./landing-bits";

const MOMENTS = [
  { time: "08:50", text: "The lab fills up. Someone opens the laptop check one last time, just to be sure. All green." },
  { time: "09:00", text: "The exam opens on every screen at once. The clock is the server's, so nobody's is running fast." },
  { time: "09:41", text: "A browser crashes mid-question. The code is still there when it reopens, saved a few seconds earlier." },
  { time: "10:15", text: "A student who joined late gets ten extra minutes. Faculty give it from the monitor, no walking over." },
  { time: "11:00", text: "Time's up. Every attempt hands itself in. Nobody chases a single submission." },
  { time: "later", text: "Marks are checked, the similarity report is read, and results go out with a verdict for every test." },
];

/** One exam morning, told as it happens. */
export function ExamDay() {
  return (
    <section className="py-16 sm:py-24">
      <Artwork slot="examDay" className="mx-auto mb-6 aspect-[2/1] max-w-5xl sm:aspect-[5/2]" imageClassName="object-top" />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Eyebrow>A morning in the lab</Eyebrow>
          <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
            <span className="block text-ink">What exam day feels like</span>
            <span className="block text-ink-subtle">when nothing goes wrong.</span>
          </h2>
          <p data-reveal className="mt-5 max-w-[30rem] text-[16px] leading-relaxed text-ink-muted">
            We built AetherCode in a college, for the people in that room: students who want a fair shot, and staff who want to go home on
            time.
          </p>
        </div>
        <ol className="relative border-l border-line">
          {MOMENTS.map((moment) => (
            <li key={moment.time} data-reveal className="relative pb-10 pl-8 last:pb-0">
              <span aria-hidden className="absolute -left-[5px] top-2 size-[9px] rounded-full bg-brand ring-4 ring-canvas" />
              <p className="font-mono text-[13px] text-ink-subtle">{moment.time}</p>
              <p className="mt-1 text-[1.15rem] leading-relaxed text-ink">{moment.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
