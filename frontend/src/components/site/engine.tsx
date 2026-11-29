"use client";

import { useGSAP } from "@gsap/react";
import { Cpu, FileLock, FunnelSimple, WifiSlash } from "@phosphor-icons/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { Scene } from "./artwork";
import { Eyebrow } from "./landing-bits";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// One submission's live events, as the engine streams them over SSE.
const EVENTS = [
  { time: "00.000", step: "Queued", detail: "Submission received" },
  { time: "00.041", step: "Compiling", detail: "g++ -O2 -std=c++17" },
  { time: "00.612", step: "Running", detail: "In a sandbox with no network" },
  { time: "00.655", step: "Test 1", detail: "Accepted, 0.01 s, 3.1 MB" },
  { time: "00.690", step: "Test 2", detail: "Accepted, 0.02 s, 3.4 MB" },
  { time: "00.731", step: "Test 3", detail: "Accepted, 0.04 s, 5.0 MB" },
];

const GUARANTEES = [
  { icon: Cpu, title: "Hard limits", body: "Linux cgroups v2 cap CPU, memory and process count for every run." },
  { icon: FunnelSimple, title: "Filtered syscalls", body: "seccomp-bpf blocks the system calls a solution has no business making." },
  { icon: WifiSlash, title: "No network", body: "Each run sits in its own network namespace with nothing to talk to." },
  { icon: FileLock, title: "Read-only system", body: "The root filesystem cannot be written, and a wall-clock watchdog ends runaways." },
];

// From the engine's published load test (docs/benchmark-results.md).
const LOAD = [
  { value: "5,000", label: "concurrent clients" },
  { value: "15,000", label: "submissions" },
  { value: "121", label: "jobs per second" },
  { value: "0", label: "jobs lost" },
];

/**
 * The AetherCode Execution Engine, the sandbox that runs every submission
 * (ADR-0028): what isolates the code, one run streamed step by step (played
 * once when it scrolls in), and the published load test.
 */
export function Engine() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-event]", {
          autoAlpha: 0,
          y: 8,
          duration: 0.35,
          stagger: 0.28,
          ease: "power2.out",
          scrollTrigger: { trigger: root.current, start: "top 55%", once: true },
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section id="engine" ref={root} className="scroll-mt-20 py-16 sm:py-24">
      <Scene slot="engine" words="right">
        <Eyebrow>The execution engine</Eyebrow>
        <h2 className="heading mt-5 text-[2.5rem] leading-[1.04] sm:text-[3.5rem]">
          <span className="block text-ink">Untrusted code,</span>
          <span className="block text-ink-subtle">safely contained.</span>
        </h2>
        <p data-reveal className="mt-6 max-w-[30rem] text-[16px] leading-relaxed text-ink-muted">
          Every Run and Submit goes to a Go service that compiles and runs the code inside Linux kernel sandboxes, and streams each step
          back as it happens.
        </p>
      </Scene>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <ul className="grid gap-4 sm:grid-cols-2">
            {GUARANTEES.map((item) => (
              <li key={item.title} data-reveal className="flex flex-col justify-between rounded-panel border border-line bg-surface p-6">
                <item.icon aria-hidden className="size-7 text-brand" />
                <div className="mt-10">
                  <h3 className="text-[1.15rem] font-medium tracking-[-0.01em] text-ink">{item.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-ink-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>

          <div data-theme="dark" className="flex min-w-0 flex-col rounded-panel border border-line bg-surface text-ink">
            <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
              <p className="text-[14px] font-medium">One submission, live</p>
              <span className="rounded-pill border border-line px-2.5 py-0.5 font-mono text-[11.5px] text-ink-muted">C++17</span>
            </div>
            <ol aria-label="Events for one submission" className="flex-1 px-6 py-5">
              {EVENTS.map((event, index) => (
                <li key={event.step} data-event className="relative flex flex-wrap gap-x-4 pb-5 last:pb-0 sm:flex-nowrap">
                  {index < EVENTS.length - 1 && <span aria-hidden className="absolute bottom-0 left-[5px] top-4 w-px bg-line-strong" />}
                  <span aria-hidden className={cn("mt-1.5 size-[11px] shrink-0 rounded-full", index > 2 ? "bg-success" : "bg-brand")} />
                  <span className="w-24 shrink-0 text-[14px] font-medium">{event.step}</span>
                  <span className="order-last min-w-0 basis-full pl-[27px] text-[14px] text-ink-muted sm:order-none sm:flex-1 sm:basis-auto sm:truncate sm:pl-0">{event.detail}</span>
                  <span className="ml-auto shrink-0 font-mono text-[12px] tabular-nums text-ink-subtle sm:ml-0">{event.time}</span>
                </li>
              ))}
            </ol>
            <div data-event className="m-3 flex items-center justify-between rounded-surface bg-success-soft px-4 py-3 text-success">
              <p className="text-[14.5px] font-medium">✓ Accepted, 3 of 3 tests</p>
              <p className="font-mono text-[12px] tabular-nums">00.733</p>
            </div>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 overflow-hidden rounded-panel border border-line bg-surface lg:grid-cols-4">
          {LOAD.map((stat, index) => (
            <div
              key={stat.label}
              className={cn(
                "flex flex-col-reverse gap-1 px-6 py-7",
                index % 2 === 1 && "border-l border-line",
                index > 1 && "border-t border-line lg:border-t-0",
                index > 0 && "lg:border-l",
              )}
            >
              <dt className="text-[13.5px] text-ink-subtle">{stat.label}</dt>
              <dd className="heading text-[2.2rem] leading-none text-ink sm:text-[2.8rem]">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-ink-subtle">
          Published load test on a 256-thread host with 64 sandbox workers. Your numbers depend on your hardware.
        </p>
      </div>
    </section>
  );
}
