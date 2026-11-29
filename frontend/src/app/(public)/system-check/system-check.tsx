"use client";

import { ArrowClockwise, ArrowRight, Check, CircleNotch, Copy, Warning, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Scene } from "@/components/site/artwork";
import { Rule } from "@/components/site/landing-bits";
import { cn } from "@/lib/utils";
import { CHECKS, type CheckId, GROUPS, type Result, type Results, report, verdict } from "./summary";

const PING = "/system-check/ping";

const RUNNING: Results = Object.fromEntries(CHECKS.map((check) => [check.id, { state: "running", value: "Checking" }]));

function browserName(ua: string): string {
  if (/SEB\//.test(ua)) return "Safe Exam Browser";
  if (/Edg\//.test(ua)) return "Edge";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Your browser";
}

async function median(times: number, run: () => Promise<number>): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < times; i++) samples.push(await run());
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)] ?? 0;
}

async function runCheck(id: CheckId): Promise<Result> {
  switch (id) {
    case "browser": {
      // Features the exam screen and editor rely on.
      const modern = typeof structuredClone === "function" && typeof crypto.randomUUID === "function" && CSS.supports("selector(:has(*))");
      const name = browserName(navigator.userAgent);
      return modern
        ? { state: "pass", value: `${name} is up to date` }
        : { state: "fail", value: `${name} is too old`, advice: "Update to the latest Chrome, Edge, Firefox or Safari." };
    }
    case "storage": {
      let local = false;
      try {
        localStorage.setItem("aether-check", "1");
        localStorage.removeItem("aether-check");
        local = true;
      } catch {
        local = false;
      }
      if (!navigator.cookieEnabled) return { state: "fail", value: "Cookies are blocked", advice: "Allow cookies for this site, or you can't stay signed in." };
      if (!local || typeof indexedDB === "undefined")
        return { state: "warn", value: "Storage is blocked", advice: "Your code can't be kept on this device if the connection drops. Avoid private windows." };
      return { state: "pass", value: "Allowed" };
    }
    case "screen": {
      const width = window.screen.width;
      return width >= 1280
        ? { state: "pass", value: `${width} px wide` }
        : { state: "warn", value: `${width} px wide`, advice: "A laptop or desktop screen (1280 px or wider) makes the editor much easier to use." };
    }
    case "seb":
      return /SEB\//.test(navigator.userAgent)
        ? { state: "pass", value: "Detected" }
        : { state: "warn", value: "Not in use", advice: "Only needed if your exam says so. Install the version your college gives you." };
    case "latency": {
      try {
        const ms = await median(5, async () => {
          const started = performance.now();
          await fetch(`${PING}?kind=latency&t=${Math.random()}`, { cache: "no-store" });
          return performance.now() - started;
        });
        const rounded = Math.round(ms);
        if (rounded <= 150) return { state: "pass", value: `${rounded} ms` };
        if (rounded <= 400) return { state: "warn", value: `${rounded} ms`, advice: "Usable, but Run and Submit will feel slow. Move closer to the Wi-Fi or use a cable." };
        return { state: "fail", value: `${rounded} ms`, advice: "Your connection is very slow. Try another network before the exam." };
      } catch {
        return { state: "fail", value: "Can't reach AetherCode", advice: "Check you're online and that your network doesn't block this site." };
      }
    }
    case "platform": {
      try {
        const response = await fetch(`${PING}?kind=platform`, { cache: "no-store" });
        const body = (await response.json()) as { ok: boolean; ms: number };
        return body.ok
          ? { state: "pass", value: "Ready" }
          : { state: "fail", value: "Not ready", advice: "This isn't your computer: the exam servers are having trouble. Check the status page." };
      } catch {
        return { state: "fail", value: "Unknown", advice: "Couldn't ask the servers. Try again in a minute." };
      }
    }
    case "download": {
      try {
        const started = performance.now();
        const response = await fetch(`${PING}?kind=download&t=${Math.random()}`, { cache: "no-store" });
        const bytes = (await response.arrayBuffer()).byteLength;
        const mbps = (bytes * 8) / ((performance.now() - started) / 1000) / 1_000_000;
        const value = `${mbps >= 10 ? Math.round(mbps) : mbps.toFixed(1)} Mbps`;
        if (mbps >= 2) return { state: "pass", value };
        return { state: "warn", value, advice: "The editor may take a while to load. Open the exam a few minutes early." };
      } catch {
        return { state: "fail", value: "Failed", advice: "The download was interrupted. Check your connection." };
      }
    }
    case "fullscreen":
      return document.fullscreenEnabled
        ? { state: "pass", value: "Supported" }
        : { state: "warn", value: "Not available", advice: "Some exams ask you to stay in fullscreen. Use a different browser if your exam needs it." };
  }
}

const ICONS: Record<Result["state"], React.ReactNode> = {
  running: <CircleNotch aria-hidden className="size-[18px] animate-spin" />,
  pass: <Check aria-hidden weight="bold" className="size-[18px]" />,
  warn: <Warning aria-hidden weight="bold" className="size-[18px]" />,
  fail: <X aria-hidden weight="bold" className="size-[18px]" />,
};

const TONES: Record<Result["state"], string> = {
  running: "bg-hover text-ink-subtle",
  pass: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  fail: "bg-danger-soft text-danger",
};

// Said aloud by screen readers, which don't see the icon or its colour.
const SPOKEN: Record<Result["state"], string> = { running: "checking", pass: "passed", warn: "note", fail: "problem" };

const TIPS = [
  { title: "Same laptop, same network", body: "Run this where you will sit the exam. A pass on home Wi-Fi says little about the lab." },
  { title: "Sign in once beforehand", body: "If your college gave you a temporary password, you will be asked to replace it. Do that before the day." },
  { title: "Bring your charger", body: "Your code saves as you type, but the exam clock keeps running while a flat laptop restarts." },
];

const buttonClass =
  "inline-flex h-11 items-center gap-2 rounded-control px-4 text-[14.5px] font-medium transition-[opacity,background-color] disabled:opacity-50";

/** The laptop check: the verdict in the page's header, then every check with what to do about it. */
export function SystemCheck({ intro }: { intro: React.ReactNode }) {
  const [results, setResults] = useState<Results>(RUNNING);
  const [fullscreenTried, setFullscreenTried] = useState<"ok" | "failed" | null>(null);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const [round, setRound] = useState(0);

  // Network checks run one after another so they don't skew each other.
  useEffect(() => {
    let cancelled = false;
    CHECKS.reduce(
      (previous, check) =>
        previous.then(() =>
          runCheck(check.id).then((result) => {
            if (!cancelled) setResults((current) => ({ ...current, [check.id]: result }));
          }),
        ),
      Promise.resolve(),
    );
    return () => {
      cancelled = true;
    };
  }, [round]);

  const rerun = () => {
    setResults(RUNNING);
    setFullscreenTried(null);
    setCopied(null);
    setRound((current) => current + 1);
  };

  async function tryFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
      await document.exitFullscreen();
      setFullscreenTried("ok");
    } catch {
      setFullscreenTried("failed");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(report(results, new Date(), navigator.userAgent));
      setCopied("ok");
    } catch {
      // Clipboard blocked, as in Safe Exam Browser: the results stay on screen to read out.
      setCopied("failed");
    }
  }

  const summary = verdict(results);
  const running = summary.state === "running";

  return (
    <>
      <section className="py-6 sm:py-10">
        <Scene slot="systemCheck" words="left" priority>
          {intro}
          <div className="mt-8 rounded-panel border border-line bg-surface p-5 sm:p-6">
            <div aria-live="polite" className="flex items-start gap-4">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", TONES[summary.state])}>{ICONS[summary.state]}</span>
              <span>
                <span className="block text-[18px] font-medium leading-snug text-ink">{summary.title}</span>
                <span className="mt-1 block text-[14px] text-ink-muted">{summary.detail}</span>
              </span>
            </div>
            {/* One segment per check, filled in its result's colour as it answers. */}
            <div aria-hidden className="mt-5 flex gap-1">
              {CHECKS.map((check) => {
                const state = results[check.id]?.state ?? "running";
                return (
                  <span
                    key={check.id}
                    className={cn(
                      "h-1.5 flex-1 rounded-pill transition-colors duration-500",
                      state === "pass" ? "bg-success" : state === "warn" ? "bg-warning" : state === "fail" ? "bg-danger" : "bg-hover",
                    )}
                  />
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={rerun} disabled={running} className={cn(buttonClass, "bg-ink text-canvas hover:opacity-85")}>
                <ArrowClockwise aria-hidden className="size-4" />
                Check again
              </button>
              <button type="button" onClick={() => void copy()} disabled={running} className={cn(buttonClass, "border border-line-strong text-ink hover:bg-hover")}>
                <Copy aria-hidden className="size-4" />
                <span aria-live="polite">{copied === "ok" ? "Copied" : copied === "failed" ? "Copy was blocked" : "Copy results"}</span>
              </button>
            </div>
          </div>
        </Scene>
      </section>

      <Rule />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          {GROUPS.map((group) => (
            <section key={group.title} className="grid gap-x-12 gap-y-4 border-t border-line py-10 first:border-t-0 first:pt-0 last:pb-0 lg:grid-cols-[16rem_minmax(0,1fr)]">
              <h2 data-nosplit className="heading text-[1.9rem] leading-tight text-ink lg:sticky lg:top-24 lg:self-start">
                {group.title}
              </h2>
              <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                {group.checks.map((check) => {
                  const result = results[check.id];
                  const state = result?.state ?? "running";
                  return (
                    <li key={check.id} className="flex gap-4 px-5 py-5 sm:px-6">
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", TONES[state])}>
                        {ICONS[state]}
                        <span className="sr-only">{SPOKEN[state]}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                          <h3 className="text-[16px] font-medium text-ink">{check.title}</h3>
                          <p className={cn("text-[14px] tabular-nums", state === "fail" ? "text-danger" : state === "warn" ? "text-warning" : "text-ink-muted")}>
                            {result?.value ?? "Waiting"}
                          </p>
                        </div>
                        <p className="mt-1 text-[14px] text-ink-subtle">{check.why}</p>
                        {result?.advice && (
                          <p className={cn("mt-3 rounded-control px-4 py-3 text-[14px] leading-relaxed text-ink", state === "fail" ? "bg-danger-soft" : "bg-warning-soft")}>
                            {result.advice}
                          </p>
                        )}
                        {check.id === "fullscreen" && state === "pass" && (
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <button type="button" onClick={() => void tryFullscreen()} className="rounded-control border border-line-strong px-3 py-1.5 text-[13.5px] text-ink transition-colors hover:bg-hover">
                              Try fullscreen
                            </button>
                            {fullscreenTried && (
                              <span role="status" className={cn("text-[13.5px]", fullscreenTried === "ok" ? "text-success" : "text-danger")}>
                                {fullscreenTried === "ok" ? "Worked" : "Your browser refused. Check its settings."}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <Rule />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="heading text-[2.2rem] leading-[1.08] sm:text-[2.8rem]">
            <span className="block text-ink">Before exam day.</span>
            <span className="block text-ink-subtle">Three things worth doing.</span>
          </h2>
          <div className="mt-10 grid overflow-hidden rounded-panel border border-line md:grid-cols-3 md:divide-x md:divide-line">
            {TIPS.map((tip) => (
              <div key={tip.title} className="border-b border-line bg-surface p-7 last:border-b-0 md:border-b-0">
                <h3 className="text-[1.2rem] font-medium tracking-[-0.01em] text-ink">{tip.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{tip.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14.5px] text-ink-muted">
            Something failing?
            <Link href="/help" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Help center <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/status" className="group inline-flex items-center gap-1.5 font-medium text-ink hover:text-brand">
              Service status <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            Or tell your invigilator.
          </p>
        </div>
      </section>
    </>
  );
}
