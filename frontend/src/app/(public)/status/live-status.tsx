"use client";

import { ArrowClockwise, Check, CircleNotch, Pause, Play, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Scene } from "@/components/site/artwork";
import { Rule } from "@/components/site/landing-bits";
import { cn } from "@/lib/utils";
import { type ComponentId, type Probe, SLOTS, type Sample, type Service, append, serviceHistory, serviceTitle, summarize, tally } from "./history";

const EVERY_MS = 10_000;
const PING = "/system-check/ping";

const COMPONENTS: { id: ComponentId; name: string; detail: string; timed: string }[] = [
  { id: "website", name: "Website", detail: "Pages, the sign-in screen and the code editor.", timed: "Round trip from this browser" },
  { id: "exams", name: "Exams, grading and sign-in", detail: "The gateway and every service behind it: sign-in, exams, code execution and results.", timed: "Answer time inside the server" },
];

/** A health check inside the network often answers in under a millisecond. */
const answered = (ms: number | null | undefined) => (ms === null || ms === undefined ? "–" : ms < 1 ? "<1 ms" : `${ms} ms`);

const clock = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: process.env.NEXT_PUBLIC_TIME_ZONE || "Asia/Kolkata", timeZoneName: "short" });

/** One round: reach the website from here, then ask it about the exam services behind it. */
async function probe(): Promise<Sample> {
  const options = () => ({ cache: "no-store" as const, signal: AbortSignal.timeout(6000) });
  try {
    const started = performance.now();
    const reached = await fetch(`${PING}?kind=latency&t=${Math.random()}`, options());
    const website: Probe = { ok: reached.ok, ms: Math.round(performance.now() - started) };
    const [exams, services] = await Promise.all([
      fetch(`${PING}?kind=platform&t=${Math.random()}`, options()).then((response) => response.json() as Promise<{ ok: boolean; ms: number }>),
      fetch(`/status/services?t=${Math.random()}`, options()).then((response) => response.json() as Promise<{ services: Service[] | null }>),
    ]);
    return { at: Date.now(), website, exams: { ok: exams.ok, ms: exams.ms }, services: services.services };
  } catch {
    // Nothing answered: from here, neither can be said to work.
    return { at: Date.now(), website: { ok: false, ms: null }, exams: { ok: false, ms: null }, services: null };
  }
}

/**
 * The status page's live half: the server's first answer, then a fresh round
 * every ten seconds while the tab is visible. The history is only what this
 * visit has seen.
 */
export function LiveStatus({ intro, initial, initialTime }: { intro: React.ReactNode; initial: Sample; initialTime: string }) {
  const [samples, setSamples] = useState<Sample[]>([initial]);
  const [paused, setPaused] = useState(false);
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    const sample = await probe();
    setSamples((current) => append(current, sample));
    busy.current = false;
    setChecking(false);
  }, []);

  useEffect(() => {
    if (paused) return;
    const tick = () => {
      if (!document.hidden) void check();
    };
    tick();
    const timer = setInterval(tick, EVERY_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [paused, check]);

  const latest = samples.at(-1) ?? initial;
  // A round that failed to list the services keeps the last list on screen, marked by its own history.
  const services = [...samples].reverse().find((sample) => sample.services)?.services ?? null;
  const down = latest.services?.filter((service) => !service.ready) ?? [];
  const healthy = latest.website.ok && latest.exams.ok && down.length === 0;
  const checkedAt = samples.length === 1 ? initialTime : clock.format(latest.at);

  return (
    <>
      <section className="py-6 sm:py-10">
        <Scene slot="status" words="left" priority>
          {intro}
          <div className="mt-8 rounded-panel border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span aria-hidden className={cn("relative grid size-11 shrink-0 place-items-center rounded-full", healthy ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
                {!paused && <span className="absolute inset-0 rounded-full bg-current opacity-20 motion-safe:animate-ping" />}
                {healthy ? <Check weight="bold" className="size-[18px]" /> : <X weight="bold" className="size-[18px]" />}
              </span>
              <span>
                {/* Only the verdict is announced; the time changes every few seconds. */}
                <span role="status" className="block text-[18px] font-medium leading-snug text-ink">
                  {healthy ? "Everything is working" : down.length > 0 ? `Not working: ${down.map((service) => serviceTitle(service.name)).join(", ")}` : "Some things aren't working"}
                </span>
                {latest.services && (
                  <span className="mt-1 block text-[14px] text-ink-muted">
                    {latest.services.length - down.length} of {latest.services.length} services ready
                  </span>
                )}
                <span className="mt-1 block text-[14px] tabular-nums text-ink-muted">
                  Checked at {checkedAt}. {paused ? "Live updates are paused." : "Updates every 10 seconds."}
                </span>
              </span>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void check()}
                disabled={checking}
                className="inline-flex h-11 items-center gap-2 rounded-control bg-ink px-4 text-[14.5px] font-medium text-canvas transition-opacity hover:opacity-85 disabled:opacity-60"
              >
                {checking ? <CircleNotch aria-hidden className="size-4 animate-spin" /> : <ArrowClockwise aria-hidden className="size-4" />}
                Check now
              </button>
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                className="inline-flex h-11 items-center gap-2 rounded-control border border-line-strong px-4 text-[14.5px] font-medium text-ink transition-colors hover:bg-hover"
              >
                {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
                {paused ? "Resume" : "Pause"}
              </button>
            </div>
          </div>
        </Scene>
      </section>

      <Rule />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 data-nosplit className="heading text-[1.9rem] leading-tight text-ink">
              Live checks
            </h2>
            <p className="text-[14px] text-ink-subtle">Since you opened this page. Nothing here is stored.</p>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {COMPONENTS.map((component) => (
              <Component key={component.id} {...component} samples={samples} />
            ))}
          </div>
        </div>
      </section>

      {services && (
        <>
          <Rule />
          <section className="py-14 sm:py-20">
            <div className="mx-auto max-w-6xl px-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 data-nosplit className="heading text-[1.9rem] leading-tight text-ink">
                  Every service
                </h2>
                <p className="text-[14px] text-ink-subtle">As the gateway sees them, with the time each took to answer it.</p>
              </div>
              <ul className="mt-6 divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                {services.map((service) => (
                  <ServiceRow key={service.name} service={service} samples={samples} />
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function Component({ id, name, detail, timed, samples }: (typeof COMPONENTS)[number] & { samples: Sample[] }) {
  const summary = summarize(samples, id);
  const ok = summary.latest?.ok ?? false;
  const ms = summary.latest?.ms;
  const figures = [
    { label: "Now", value: ms === null || ms === undefined ? "–" : `${ms} ms` },
    { label: "Typical", value: summary.median === null ? "–" : `${summary.median} ms` },
    { label: "Slowest", value: summary.slowest === null ? "–" : `${summary.slowest} ms` },
    { label: "Checks passed", value: `${summary.passed} of ${summary.total}` },
  ];

  return (
    <article className="overflow-hidden rounded-panel border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-[17px] font-medium text-ink">{name}</h3>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">{detail}</p>
        </div>
        <Pill ok={ok} />
      </div>

      <div className="px-5 sm:px-6">
        <History label={`${name}: ${summary.passed} of ${summary.total} checks passed`} probes={samples.map((sample) => ({ at: sample.at, ...sample[id] }))} slots={SLOTS} className="h-24 border-b border-line" />
        <p className="mt-2 text-[12.5px] text-ink-subtle">{timed}</p>
      </div>

      <dl className="mt-5 grid grid-cols-2 border-t border-line">
        {figures.map((figure, index) => (
          <div key={figure.label} className={cn("flex flex-col-reverse gap-1 px-5 py-4 sm:px-6", index % 2 === 1 && "border-l border-line", index > 1 && "border-t border-line")}>
            <dt className="text-[12.5px] text-ink-subtle">{figure.label}</dt>
            <dd className="text-[1.35rem] font-medium tabular-nums tracking-[-0.02em] text-ink">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

function Pill({ ok }: { ok: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-pill px-3 py-1 text-[13.5px] font-medium", ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {ok ? "Operational" : "Down"}
    </span>
  );
}

/** One bar per remembered round, newest on the right; a failed round fills its bar in red. */
function History({ label, probes, slots, className }: { label: string; probes: (Probe & { at: number })[]; slots: number; className?: string }) {
  const shown = probes.slice(-slots);
  // The floor keeps very fast answers from looking dramatic.
  const scale = Math.max(50, ...shown.map((probe) => (probe.ok ? (probe.ms ?? 0) : 0)));
  return (
    <div role="img" aria-label={label} className={cn("flex items-end gap-[2px]", className)}>
      {Array.from({ length: slots }, (_, slot) => {
        const probe = shown[slot - (slots - shown.length)];
        return (
          <span
            key={slot}
            title={probe ? `${clock.format(probe.at)}: ${probe.ok ? (probe.ms === null ? "working" : `${probe.ms} ms`) : "down"}` : undefined}
            className={cn("flex-1 rounded-t-[2px] transition-[height] duration-500", !probe ? "bg-hover" : probe.ok ? "bg-success/70" : "bg-danger")}
            style={{ height: !probe ? "3px" : !probe.ok ? "100%" : `${Math.max(30, ((probe.ms ?? 0) / scale) * 100)}%` }}
          />
        );
      })}
    </div>
  );
}

function ServiceRow({ service, samples }: { service: Service; samples: Sample[] }) {
  const probes = serviceHistory(samples, service.name);
  const summary = tally(probes);
  const title = serviceTitle(service.name);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_11rem_5rem_8rem] sm:px-6">
      <div className="order-1 min-w-0">
        <h3 className="text-[15.5px] font-medium text-ink">{title}</h3>
        {service.description && <p className="mt-0.5 text-[13.5px] text-ink-muted">{service.description}</p>}
      </div>
      <History label={`${title}: ${summary.passed} of ${summary.total} checks passed`} probes={probes} slots={30} className="order-3 h-8 sm:order-2" />
      <span className="order-4 justify-self-end text-[13.5px] tabular-nums text-ink-subtle sm:order-3">{answered(summary.latest?.ms)}</span>
      <span className="order-2 justify-self-end sm:order-4">
        <Pill ok={summary.latest?.ok ?? service.ready} />
      </span>
    </li>
  );
}
