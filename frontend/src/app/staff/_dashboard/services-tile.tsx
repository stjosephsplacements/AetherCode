"use client";

import { JudgeMetrics } from "@/components/staff/judge-metrics";
import { ServicesTable, useServices } from "@/components/staff/live-services";
import type { GradingQueue } from "@/lib/api-types";
import type { HealthMessage } from "@/lib/client/realtime-protocol";
import { Figure } from "./figure";

/** Ready services out of all the gateway routes to, updating with every probe. */
export function ServicesFigure({ initial, queue }: { initial: HealthMessage | null; queue: GradingQueue | null }) {
  const snapshot = useServices(initial);
  if (!snapshot) return <Figure label="Services ready" value="–" note="The gateway list is unavailable" />;
  const ready = snapshot.services.filter((service) => service.ready).length;
  const total = snapshot.services.length;
  return (
    <Figure
      label="Services ready"
      value={`${ready}/${total}`}
      note={ready === total ? "All ready" : `${total - ready} not ready`}
      tone={ready === total ? "good" : "bad"}
      expand={{
        title: "Services",
        description: "Live from the gateway, which checks every service it routes to.",
        content: (
          <div className="space-y-3">
            <ServicesTable initial={snapshot} />
            {queue && (
              <section aria-label="Judge" className="overflow-hidden rounded-panel border border-line">
                <JudgeMetrics queue={queue} className="p-6" />
              </section>
            )}
          </div>
        ),
      }}
    />
  );
}
