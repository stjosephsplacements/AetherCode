"use client";

import { cn } from "@/lib/utils";

/** The small bordered label above a section heading. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p data-reveal className={cn("inline-block rounded-chip border border-line-strong px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted", className)}>
      {children}
    </p>
  );
}

/**
 * Three windows stacked in depth, the front one holding the content. The
 * back two only show their title bars.
 */
export function WindowStack({ titles, children }: { titles: [string, string, string]; children: React.ReactNode }) {
  return (
    <div aria-hidden className="relative h-56 [perspective:900px]">
      {titles.map((title, index) => (
        <div
          key={title}
          className="absolute inset-x-6 overflow-hidden rounded-control border border-line bg-canvas transition-transform duration-500 ease-out group-hover:[transform:translateY(calc(var(--lift)*-1))]"
          style={{ top: `${index * 22}px`, zIndex: index, opacity: 0.55 + index * 0.225, ["--lift" as string]: `${(2 - index) * 10}px`, bottom: index === 2 ? 0 : undefined, height: index === 2 ? undefined : "3rem" }}
        >
          <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-[12px] text-ink-subtle">
            <span className="flex gap-1">
              <i className="size-1.5 rounded-full bg-line-strong" />
              <i className="size-1.5 rounded-full bg-line-strong" />
              <i className="size-1.5 rounded-full bg-line-strong" />
            </span>
            <span className="mx-auto pr-6">{title}</span>
          </div>
          {index === 2 && <div className="p-3">{children}</div>}
        </div>
      ))}
    </div>
  );
}

/** A full-width hairline between sections. */
export function Rule({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-px bg-line", className)} />;
}

/** The page frame: two hairlines running the full height at the content edges. */
export function Frame() {
  return <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-full max-w-6xl -translate-x-1/2 border-x border-line" />;
}
