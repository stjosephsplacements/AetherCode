import Link from "next/link";
import { Artwork } from "./artwork";

/** The last ask, over a wide cinematic picture with the words on its darkened lower edge. */
export function Closing() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="relative isolate flex min-h-[34rem] flex-col items-center justify-end overflow-hidden rounded-panel border border-line bg-canvas px-6 pb-14 pt-48 text-center sm:min-h-[42rem]">
          <Artwork slot="closing" className="absolute! inset-x-0 top-0 -z-10 mx-auto aspect-video w-full sm:w-[82%]" />
          <h2 className="heading mx-auto max-w-[16ch] text-[3rem] leading-[1] text-ink sm:text-[5rem]">
            Let your code <em className="text-ink-subtle">do the talking.</em>
          </h2>
          <p data-reveal className="mx-auto mt-6 max-w-[30rem] text-[16px] leading-relaxed text-ink-muted">
            Sign in with the account your college gave you. Sitting your first exam soon? Check your laptop before the day.
          </p>
          <div data-reveal className="mt-9 flex flex-wrap justify-center gap-3 text-[15px] font-medium">
            <Link href="/login" className="rounded-control bg-ink px-5 py-2.5 text-canvas transition-opacity hover:opacity-85">
              Sign in
            </Link>
            <Link href="/system-check" className="rounded-control border border-line-strong px-5 py-2.5 text-ink transition-colors hover:bg-hover">
              Check my laptop
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
