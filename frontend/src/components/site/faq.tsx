import { CaretDown } from "@phosphor-icons/react/ssr";
import { SITE } from "@/lib/site";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

const QUESTIONS = [
  {
    q: "Do I need to install anything?",
    a: "A modern browser is enough for most exams. Open the laptop check before exam day. If an exam needs Safe Exam Browser, the exam page has a button that launches it.",
  },
  { q: "Which languages can I write in?", a: `${SITE.languages.join(", ")}. Each one compiles and runs in the same sandbox.` },
  {
    q: "What if my laptop crashes mid-exam?",
    a: "Your work saves as you type. Sign back in and your code is where you left it. The timer lives on the server, so it keeps counting either way.",
  },
  { q: "Can anyone see the hidden tests?", a: "No. Students run their code on the sample tests only. Hidden tests are never shown and never sent to a sample run." },
  { q: "When do I see my results?", a: "Once staff release them, under My results, with a verdict for every test of every answer." },
  { q: "I forgot my password.", a: "Your college administrator can reset it from your student page. If email reset is turned on for your college, use the link on the sign-in page." },
  { q: "Who runs AetherCode?", a: `${SITE.operatorShort}. It was built for supervised college lab exams.` },
];

/** Plain answers to the questions students and staff actually ask, as an accordion that works without JavaScript. */
export function Faq() {
  return (
    <section className="py-16 sm:py-24">
      <Scene slot="faq" words="left">
        <Eyebrow>Questions</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">Asked before</span>
          <span className="block text-ink-subtle">every first exam.</span>
        </h2>
      </Scene>
      <div className="mx-auto mt-8 max-w-3xl px-6">
        <div className="border-t border-line">
          {QUESTIONS.map((item) => (
            <details key={item.q} name="faq" data-reveal className="group border-b border-line">
              <summary className="flex list-none items-center justify-between gap-6 py-5 text-[1.1rem] font-medium text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <CaretDown aria-hidden className="size-4 shrink-0 text-ink-subtle transition-transform duration-300 group-open:rotate-180" />
              </summary>
              <p className="pb-6 pr-10 text-[15px] leading-relaxed text-ink-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
