import { Artwork } from "./artwork";
import { Eyebrow } from "./landing-bits";

const PROMISES = [
  {
    title: "Same editor.",
    line: "Every student writes in the same editor, in practice and on exam day.",
    visual: (
      <p className="font-mono text-[13px] leading-[1.9] text-ink-muted">
        <span className="text-accent">def </span>
        <span className="text-lavender">solve</span>(nums):
        <br />
        <span className="text-accent">{"    return "}</span>sorted(nums)
        <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-brand" />
      </p>
    ),
  },
  {
    title: "Same tests.",
    line: "Every answer runs against the same hidden tests, in the same sandbox.",
    visual: (
      <div className="w-full">
        <div className="flex gap-1.5">
          {Array.from({ length: 8 }, (_, index) => (
            <span key={index} className="grid h-9 flex-1 place-items-center rounded-[6px] bg-success-soft text-[12px] text-success">
              ✓
            </span>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-ink-subtle">8 hidden tests, run for everyone</p>
      </div>
    ),
  },
  {
    title: "Same clock.",
    line: "The deadline lives on the server, so nobody's laptop is running fast.",
    visual: (
      <div>
        <p className="font-mono text-[2.1rem] tabular-nums leading-none text-ink">
          00:42<span className="text-ink-subtle">:17</span>
        </p>
        <p className="mt-3 text-[13px] text-ink-subtle">left, by the server&apos;s clock</p>
      </div>
    ),
  },
];

/**
 * What fair means here, said three ways: one contained dark panel (its own
 * theme scope) with a brand light from above, a small piece of the product
 * over each promise. Nothing runs past the frame.
 */
export function Band() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-6">
        <Eyebrow>What fair means here</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">One standard,</span>
          <span className="block text-ink-subtle">for every seat in the lab.</span>
        </h2>

        <div
          data-theme="dark"
          data-reveal
          className="mt-14 grid overflow-hidden rounded-panel border border-line bg-canvas text-ink md:grid-cols-3"
        >
          <Artwork slot="fairness" className="aspect-[2/1] sm:aspect-[3/1] md:col-span-3" imageClassName="object-top" />
          {PROMISES.map((promise) => (
            <div key={promise.title} className="flex flex-col items-center border-t border-line p-8 text-center md:border-l md:first-of-type:border-l-0">
              <div aria-hidden className="flex h-28 w-full items-center justify-center">
                {promise.visual}
              </div>
              <h3 className="mt-6 text-[1.6rem] font-medium tracking-[-0.02em]">{promise.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{promise.line}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
