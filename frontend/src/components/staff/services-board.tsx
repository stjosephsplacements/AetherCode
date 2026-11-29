"use client";

import { useServices } from "@/components/staff/live-services";
import type { HealthMessage } from "@/lib/client/realtime-protocol";
import { cn, formatTime } from "@/lib/utils";

const card = "min-w-0 overflow-hidden rounded-panel border border-line bg-surface";

/** Each service the gateway routes to, live: its state, what it does and how long it took to answer. */
export default function ServicesBoard({ initial, className }: { initial: HealthMessage | null; className?: string }) {
  const snapshot = useServices(initial);
  const slowest = Math.max(40, ...(snapshot?.services ?? []).map((service) => service.milliseconds));
  return (
    <section aria-label="Services" className={cn(card, "flex flex-col", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-6 py-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Services</h2>
        {snapshot && <p className="text-[12.5px] tabular-nums text-ink-subtle">Checked {formatTime(snapshot.checked_at)}</p>}
      </div>
      {!snapshot ? (
        <p className="border-t border-line px-6 py-4 text-[13.5px] text-ink-muted">The gateway did not return its service list. It needs the realtime endpoint (ADR-0050).</p>
      ) : (
        <ul className="flex flex-1 flex-col divide-y divide-line border-t border-line">
          {snapshot.services.map((service) => (
            <li key={service.name} className="@container flex flex-1 items-center">
              <div className="flex w-full items-center gap-3 px-6 py-3">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", service.ready ? "bg-success" : "bg-danger")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium capitalize text-ink">
                    {service.name.replaceAll("-", " ")}
                    <span className="sr-only">{service.ready ? ", ready" : ", not ready"}</span>
                  </p>
                  {service.description && <p className="mt-0.5 truncate text-[12px] text-ink-muted">{service.description}</p>}
                </div>
                <span aria-hidden className="hidden h-1 w-20 shrink-0 overflow-hidden rounded-pill bg-hover @[22rem]:block">
                  <span className="block h-full rounded-pill bg-neon" style={{ width: service.ready ? `${Math.max(4, (service.milliseconds / slowest) * 100)}%` : 0 }} />
                </span>
                <span className={cn("w-16 shrink-0 text-right text-[12.5px] tabular-nums", service.ready ? "text-ink-muted" : "font-medium text-danger")}>
                  {!service.ready ? "Down" : service.milliseconds < 1 ? "<1 ms" : `${service.milliseconds} ms`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
