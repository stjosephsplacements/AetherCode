import { ArrowRight } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Frame, Rule } from "@/components/site/landing-bits";
import { gatewayURL } from "@/lib/server/config";
import { publicServices } from "@/lib/server/public-status";
import { LiveStatus } from "./live-status";

export const metadata: Metadata = {
  title: "Status",
  description: "Live health of AetherCode: the web app and the services behind exams, grading and sign-in.",
  alternates: { canonical: "/status" },
};

// Always live: a cached "operational" would be worse than none.
export const dynamic = "force-dynamic";

/** The gateway's own readiness probes every service behind it (identity, judge, grading...). */
async function platformCheck(): Promise<{ ok: boolean; ms: number | null }> {
  const started = performance.now();
  try {
    const response = await fetch(`${gatewayURL()}/readyz`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    return { ok: response.ok, ms: Math.round(performance.now() - started) };
  } catch {
    return { ok: false, ms: null };
  }
}

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: process.env.NEXT_PUBLIC_TIME_ZONE || "Asia/Kolkata", timeZoneName: "short" });

const IF_DOWN = [
  { title: "Your code is kept", body: "It saves on your device while you are offline and syncs when the connection is back." },
  { title: "The clock keeps running", body: "The timer is kept by the server. If you lose time, staff can add it back." },
  { title: "Tell your invigilator", body: "Say what you saw and when. Staff see a detailed view of every service in their console." },
];

export default async function StatusPage() {
  const [exams, services] = await Promise.all([platformCheck(), publicServices()]);
  const now = new Date();

  return (
    <div className="relative">
      <Frame />

      {/* This page rendering is itself the web app's first check. */}
      <LiveStatus
        initial={{ at: now.getTime(), website: { ok: true, ms: null }, exams, services }}
        initialTime={timeFormat.format(now)}
        intro={
          <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
            <span className="block text-ink">Service status.</span>
            <span className="block text-ink-subtle">As it is right now.</span>
          </h1>
        }
      />

      <Rule />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="heading text-[2.2rem] leading-[1.08] sm:text-[2.8rem]">
            <span className="block text-ink">Something down</span>
            <span className="block text-ink-subtle">during your exam?</span>
          </h2>
          <div className="mt-10 grid overflow-hidden rounded-panel border border-line md:grid-cols-3 md:divide-x md:divide-line">
            {IF_DOWN.map((item) => (
              <div key={item.title} className="border-b border-line bg-surface p-7 last:border-b-0 md:border-b-0">
                <h3 className="text-[1.2rem] font-medium tracking-[-0.01em] text-ink">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14.5px] text-ink-muted">
            Planned maintenance is announced by your college.
            <Link href="/system-check" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Check my laptop <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/help" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Help center <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
