"use client";

import Link from "next/link";
import { useServices } from "@/components/staff/live-services";
import type { HealthMessage } from "@/lib/client/realtime-protocol";
import { cn } from "@/lib/utils";

export type Figure = { label: string; value: string; note: string; href?: string; alert?: boolean };

/** The answer first: are the services up, live, followed by how the judge is keeping up. */
export function StatusSummary({ initial, figures }: { initial: HealthMessage | null; figures: Figure[] }) {
  const snapshot = useServices(initial);
  const total = snapshot?.services.length ?? 0;
  const ready = snapshot?.services.filter((service) => service.ready).length ?? 0;
  const down = total - ready;
  const slowest = Math.max(0, ...(snapshot?.services ?? []).map((service) => service.milliseconds));
  const all: Figure[] = [
    { label: "Services ready", value: snapshot ? `${ready}/${total}` : "–", note: !snapshot ? "Not reported" : slowest < 1 ? "All answered within 1 ms" : `Slowest answered in ${slowest} ms`, alert: down > 0 },
    ...figures,
  ];

  return (
    <section aria-label="Platform state" className="min-w-0 overflow-hidden rounded-panel border border-line bg-surface">
      <div className="flex items-center gap-3 px-6 py-5">
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", !snapshot ? "bg-warning" : down ? "bg-danger" : "bg-success")} />
        <h2 role="status" className="font-[family-name:var(--font-display-serif)] text-[1.75rem] leading-tight text-ink">
          {!snapshot ? "Service health is unknown." : down === 0 ? "All services ready." : `${down} ${down === 1 ? "service is" : "services are"} not ready.`}
        </h2>
      </div>
      <dl className="flex flex-wrap gap-px border-t border-line bg-line">
        {all.map((figure) => (
          <div key={figure.label} className="flex flex-1 basis-40 flex-col bg-surface px-6 py-4">
            <dd className="order-1 text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
            <dt className="order-2 mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
            <dd className={cn("order-3 mt-0.5 text-[12px]", figure.alert ? "text-danger" : "text-ink-subtle")}>
              {figure.href ? (
                <Link href={figure.href} className="font-medium text-brand hover:underline">
                  {figure.note}
                </Link>
              ) : (
                figure.note
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
