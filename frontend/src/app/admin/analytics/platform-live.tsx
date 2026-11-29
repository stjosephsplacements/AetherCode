"use client";

import { ArrowsOut } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { Dialog, DialogCancel, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import {
  type RangeKey,
  RANGES,
  type ServiceRow,
  type Series,
  type Snapshot,
  formatBytes,
  formatCores,
  formatCount,
  formatLatency,
  formatRate,
  formatShare,
} from "@/lib/platform-metrics";
import { cn } from "@/lib/utils";
import { SeriesTable, TimeSeries } from "./time-series";

const REFRESH_MS = 10_000;
type Tone = "good" | "warn" | "bad";
const DOT: Record<Tone, string> = { good: "bg-success", warn: "bg-warning", bad: "bg-danger" };

/**
 * The live Platform view: headline figures, charts per service and a service table, all from
 * Prometheus through the server. It refreshes every ten seconds while the tab is visible.
 * `sample` shows the layout with made-up numbers and never calls the server.
 */
export function PlatformLive({ initial, sample = false }: { initial: Snapshot; sample?: boolean }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [range, setRange] = useState<RangeKey>(initial.range);
  const [live, setLive] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  // Starts at the snapshot's own time, so the server and the first client render agree.
  const [now, setNow] = useState(initial.generatedAt);
  const first = useRef(true);

  const load = useCallback(
    async (next: RangeKey) => {
      if (sample) return;
      try {
        const response = await fetch(`/api/platform/metrics?range=${next}`, { cache: "no-store", credentials: "same-origin" });
        if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw new Error("session");
        setSnapshot((await response.json()) as Snapshot);
        setProblem(null);
      } catch {
        setProblem("Could not refresh. If you were signed out, reload the page.");
      }
    },
    [sample],
  );

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void load(range);
  }, [range, load]);

  useEffect(() => {
    if (!live || sample) return;
    const tick = () => {
      if (!document.hidden) void load(range);
    };
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [live, range, load, sample]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { stats, charts, services, appMetrics, prometheus } = snapshot;
  const connected = prometheus === "ok";
  const healthy = services.filter(isHealthy).length;
  const tracked = services.filter((row) => row.desired !== null).length;
  const age = Math.max(0, Math.round((now - snapshot.generatedAt) / 1000));

  const figures: { label: string; value: string; note: string; tone?: Tone }[] = [
    { label: "Services ready", value: tracked ? `${healthy}/${tracked}` : "–", note: "Replicas up", tone: tracked ? (healthy === tracked ? "good" : "bad") : undefined },
    { label: "Pods not ready", value: stats.podsNotReady === null ? "–" : String(Math.round(stats.podsNotReady)), note: "In the namespace", tone: stats.podsNotReady === null ? undefined : stats.podsNotReady === 0 ? "good" : "bad" },
    { label: "Restarts, 24 h", value: stats.restarts24h === null ? "–" : formatCount(stats.restarts24h), note: "Containers", tone: stats.restarts24h === null ? undefined : stats.restarts24h === 0 ? "good" : stats.restarts24h < 5 ? "warn" : "bad" },
    { label: "Cluster CPU", value: stats.clusterCpu === null ? "–" : formatShare(stats.clusterCpu), note: "All nodes", tone: load3(stats.clusterCpu) },
    { label: "Cluster memory", value: stats.clusterMemory === null ? "–" : formatShare(stats.clusterMemory), note: "All nodes", tone: load3(stats.clusterMemory) },
    // Figures the services themselves publish appear only once they are scraped.
    ...(appMetrics
      ? [
          { label: "Requests", value: stats.requestRate === null ? "–" : formatRate(stats.requestRate), note: "Last minute" },
          { label: "Server errors", value: stats.errorRate === null ? "–" : formatShare(stats.errorRate), note: "5xx share", tone: stats.errorRate === null ? undefined : ((stats.errorRate < 0.01 ? "good" : stats.errorRate < 0.05 ? "warn" : "bad") as Tone) },
          { label: "Latency, p95", value: stats.latencyP95 === null ? "–" : formatLatency(stats.latencyP95), note: "Slowest 5%", tone: stats.latencyP95 === null ? undefined : ((stats.latencyP95 < 0.5 ? "good" : stats.latencyP95 < 2 ? "warn" : "bad") as Tone) },
        ]
      : []),
  ];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Analytics</h1>
          <p className="text-[13px] text-ink-muted">Health and load of every service, from Prometheus.</p>
        </div>
        {prometheus !== "unconfigured" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-[12.5px] tabular-nums text-ink-subtle" aria-live="off">
              {sample ? "Sample data" : connected ? `Updated ${age} s ago` : "No answer"}
            </p>
            <div role="group" aria-label="Time range" className="inline-flex rounded-[8px] border border-line bg-surface p-0.5 text-[13px]">
              {(Object.keys(RANGES) as RangeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={range === key}
                  onClick={() => setRange(key)}
                  className={cn("rounded-[6px] border px-2.5 py-1 transition-colors", range === key ? "border-neon/40 bg-neon/10 font-medium text-ink" : "border-transparent text-ink-muted hover:text-ink")}
                >
                  {RANGES[key].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={live}
              onClick={() => setLive((value) => !value)}
              title={live ? "Pause the ten second refresh" : "Refresh every ten seconds"}
              className="flex h-[34px] items-center gap-2 rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <span aria-hidden className={cn("size-1.5 rounded-full", live ? "animate-pulse bg-success" : "bg-ink-subtle")} />
              {live ? "Live" : "Paused"}
            </button>
          </div>
        )}
      </header>

      {problem && (
        <p role="alert" className={cn(card, "px-6 py-4 text-[13.5px] text-warning")}>
          {problem}
        </p>
      )}

      {!connected ? (
        <section role="status" className={cn(card, "overflow-hidden")}>
          <div className="px-6 py-6">
            <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">
              {prometheus === "unconfigured" ? "Metrics are not connected." : "Prometheus did not answer."}
            </h2>
            <p className="mt-2 max-w-[62ch] text-[14px] text-ink-muted">
              {prometheus === "unconfigured"
                ? "Set PROMETHEUS_URL for the web UI so it can read Prometheus. Nothing here is guessed."
                : live
                  ? "The web UI could not reach Prometheus. It keeps trying while this page is open."
                  : "The web UI could not reach Prometheus. Turn Live on to keep trying."}
            </p>
          </div>
          <dl className="grid gap-px border-y border-line bg-line md:grid-cols-3">
            {[
              { term: "Service health", text: "Replicas ready, pods that are down and restarts over the last day." },
              { term: "Load", text: "CPU, memory and network traffic of every service over the range you pick." },
              { term: "Requests", text: "Request rate, server errors, response time and database connections." },
            ].map((item) => (
              <div key={item.term} className="bg-surface px-6 py-5">
                <dt className="text-[13.5px] font-medium text-ink">{item.term}</dt>
                <dd className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{item.text}</dd>
              </div>
            ))}
          </dl>
          <Link href="/admin/status" className="block px-6 py-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-hover">
            See which services answer on System status
          </Link>
        </section>
      ) : (
        <>
          <dl className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
            {figures.map((figure) => (
              <Stat key={figure.label} {...figure} />
            ))}
          </dl>

          {!appMetrics && (
            <div role="status" className={cn(card, "px-6 py-4")}>
              <p className="text-[14px] font-medium text-ink">Request metrics are not being collected yet</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                The services already publish request counts and latency; Prometheus just is not scraping them. They start once the services are redeployed with the new chart. Everything about pods, CPU and memory here is live now.
              </p>
            </div>
          )}

          <section aria-label="Charts" className="grid gap-3 xl:grid-cols-2">
            {appMetrics && (
              <>
                <Chart label="Requests per second" series={charts.requests} format={formatRate} note="By service." />
                <Chart label="Server errors" series={charts.errors} format={formatShare} note="Share of each service's requests that failed with a 5xx." />
                <Chart label="Latency, p95" series={charts.latency} format={formatLatency} note="Time within which 95% of requests finished." />
              </>
            )}
            <Chart label="CPU" series={charts.cpu} format={formatCores} note="Cores in use, summed over each service's pods." everyService />
            <Chart label="Memory" series={charts.memory} format={formatBytes} note="Working set, summed over each service's pods." everyService />
            {appMetrics && <Chart label="Database connections" series={charts.db} format={(value) => String(Math.round(value))} note="Connections in use from each service's pool." />}
            <Chart label="Network" series={charts.network} format={(value) => `${formatBytes(value)}/s`} note="All traffic into and out of the platform's pods." area className="xl:col-span-2" />
          </section>

          <section aria-label="Services" className={cn(card, "overflow-hidden")}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{plural(services.length, "service")}</h2>
              <p className="text-[12.5px] tabular-nums text-ink-subtle">
                {healthy} of {tracked} ready
              </p>
            </div>
            <div className="overflow-x-auto border-t border-line">
              <ServiceTable rows={services} appMetrics={appMetrics} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

const isHealthy = (row: ServiceRow) => row.desired !== null && row.available !== null && row.available >= row.desired && row.desired > 0;

const load3 = (share: number | null): Tone | undefined => (share === null ? undefined : share < 0.7 ? "good" : share < 0.9 ? "warn" : "bad");

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: Tone }) {
  return (
    <div className="flex flex-1 basis-36 flex-col bg-surface px-5 py-4">
      <dd className="order-1 text-[1.8rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{value}</dd>
      <dt className="order-2 mt-1.5 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
        {tone && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />}
        {label}
      </dt>
      <dd className="order-3 mt-0.5 text-[12px] text-ink-subtle">{note}</dd>
    </div>
  );
}

function Chart({
  label,
  series,
  format,
  note,
  area = false,
  everyService = false,
  className,
}: {
  label: string;
  series: Series[];
  format: (value: number) => string;
  note: string;
  area?: boolean;
  everyService?: boolean;
  className?: string;
}) {
  const shown = everyService ? 12 : undefined;
  return (
    <section aria-label={label} className={cn(card, "px-5 pb-4 pt-4", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">{label}</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">{note}</p>
        </div>
        {series.length > 0 && (
          <Dialog>
            <DialogTrigger
              aria-label={`Expand ${label.toLowerCase()}`}
              className="-mr-1 grid size-8 shrink-0 place-items-center rounded-[8px] text-ink-subtle transition-colors hover:bg-hover hover:text-ink"
            >
              <ArrowsOut className="size-4" />
            </DialogTrigger>
            <DialogContent title={label} description={note} className="w-[min(calc(100vw-32px),880px)]">
              <div className="min-h-0 space-y-5 overflow-y-auto p-6 pt-4">
                <TimeSeries series={series} format={format} height={300} area={area} label={label} shown={shown} />
                <SeriesTable series={series} format={format} />
              </div>
              <DialogFooter>
                <DialogCancel>Close</DialogCancel>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <TimeSeries series={series} format={format} area={area} label={label} shown={shown} />
    </section>
  );
}

function ServiceTable({ rows, appMetrics }: { rows: ServiceRow[]; appMetrics: boolean }) {
  const columns = ["Replicas", "CPU", "Memory", "Restarts, 24 h", ...(appMetrics ? ["Requests", "Errors", "p95"] : [])];
  if (rows.length === 0) {
    return <p className="px-6 py-4 text-[13.5px] text-ink-muted">No service rows yet.</p>;
  }
  const value = (text: string | null, tone?: string) => ({ text: text ?? "–", tone: text === null ? "text-ink-subtle" : tone });
  return (
    <table className="w-full min-w-[640px] text-left text-[13.5px]">
      <thead>
        <tr className="border-b border-line">
          {["Service", ...columns].map((label) => (
            <th key={label} scope="col" className="whitespace-nowrap px-3 py-2.5 text-[12px] font-medium text-ink-subtle first:pl-6 last:pr-6">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((row) => {
          const known = row.desired !== null;
          const cells = [
            value(known ? `${row.available ?? 0} / ${row.desired}` : null, known && !isHealthy(row) ? "text-danger" : undefined),
            value(row.cpu === null ? null : formatCores(row.cpu)),
            value(row.memory === null ? null : formatBytes(row.memory)),
            value(row.restarts === null ? null : String(Math.round(row.restarts)), row.restarts !== null && row.restarts > 0 ? "text-warning" : undefined),
            ...(appMetrics
              ? [
                  value(row.requests === null ? null : formatRate(row.requests)),
                  value(row.errors === null ? null : formatShare(row.errors), row.errors !== null && row.errors >= 0.05 ? "text-danger" : undefined),
                  value(row.latency === null ? null : formatLatency(row.latency)),
                ]
              : []),
          ];
          return (
            <tr key={row.name} className="transition-colors hover:bg-hover">
              <th scope="row" className="whitespace-nowrap py-2.5 pl-6 pr-3 font-medium text-ink">
                <span aria-hidden className={cn("mr-2 inline-block size-1.5 rounded-full align-middle", !known ? "bg-ink-subtle" : isHealthy(row) ? "bg-success" : "bg-danger")} />
                {row.name}
                <span className="sr-only">{!known ? ", unknown" : isHealthy(row) ? ", healthy" : ", not fully available"}</span>
              </th>
              {cells.map((cell, index) => (
                <td key={columns[index]} className={cn("whitespace-nowrap px-3 py-2.5 tabular-nums last:pr-6", cell.tone ?? "text-ink")}>
                  {cell.text}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
