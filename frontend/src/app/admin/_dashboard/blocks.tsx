import Link from "next/link";
import type { HealthMessage } from "@/lib/client/realtime-protocol";
import type { LiveExam } from "@/lib/server/incidents";
import { cn } from "@/lib/utils";

/** Pieces the admin Overview and Dashboard share. */
export const card = "min-w-0 rounded-panel border border-line bg-surface";

/** A probe slower than this is called out. */
const SLOW_MS = 40;

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function CardHead({ title, note, href, link }: { title: string; note?: string; href: string; link: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 py-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {note && <p className="mt-1 text-[13px] text-ink-muted">{note}</p>}
      </div>
      <Link href={href} className="shrink-0 text-[13px] font-medium text-brand hover:underline">
        {link}
      </Link>
    </div>
  );
}

/** Each service with its state and how long it took to answer, slowest bar full. */
export function ServiceList({ services, className }: { services: HealthMessage["services"]; className?: string }) {
  const slowest = Math.max(SLOW_MS, ...services.map((service) => service.milliseconds));
  return (
    <ul className={cn("-mb-px grid border-t border-line", className)}>
      {services.map((service) => {
        const slow = service.milliseconds > SLOW_MS;
        return (
          // A narrow cell drops the bar rather than cutting the name short.
          <li key={service.name} className="@container flex border-b border-line">
            <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-6 py-3 text-[13.5px] @[18rem]:grid-cols-[auto_minmax(0,1fr)_4rem_3.5rem]">
              <span aria-hidden className={cn("size-2 rounded-full", !service.ready ? "bg-danger" : slow ? "bg-warning" : "bg-success")} />
              <span className="truncate capitalize text-ink">
                {service.name.replaceAll("-", " ")}
                <span className="sr-only">{service.ready ? ", ready" : ", not ready"}</span>
              </span>
              <span aria-hidden className="hidden h-1 overflow-hidden rounded-pill bg-hover @[18rem]:block">
                <span className={cn("block h-full rounded-pill", slow ? "bg-warning" : "bg-neon")} style={{ width: service.ready ? `${Math.max(4, (service.milliseconds / slowest) * 100)}%` : 0 }} />
              </span>
              <span className={cn("text-right tabular-nums", service.ready ? "text-ink-muted" : "text-danger")}>
                {!service.ready ? "Down" : service.milliseconds < 1 ? "<1 ms" : `${service.milliseconds} ms`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export const SEGMENTS = [
  { key: "handedIn", label: "Handed in", fill: "bg-neon" },
  { key: "inProgress", label: "Writing", fill: "bg-brand" },
  { key: "notStarted", label: "Not started", fill: "bg-line-strong" },
] as const;

export type Cohort = Pick<LiveExam, (typeof SEGMENTS)[number]["key"]>;

/** Where a group of students stands, as one proportional bar. */
export function CohortBar({ cohort, className }: { cohort: Cohort; className?: string }) {
  const total = SEGMENTS.reduce((sum, segment) => sum + cohort[segment.key], 0);
  return (
    <div
      role="img"
      aria-label={SEGMENTS.map((segment) => `${cohort[segment.key]} ${segment.label.toLowerCase()}`).join(", ")}
      className={cn("flex overflow-hidden rounded-pill bg-hover", className)}
    >
      {total > 0 &&
        SEGMENTS.map((segment) => <span key={segment.key} className={segment.fill} style={{ width: `${(cohort[segment.key] / total) * 100}%` }} />)}
    </div>
  );
}
