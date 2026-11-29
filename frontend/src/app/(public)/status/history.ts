/** One component's answer in one round of checks. `ms` is unknown when nothing was timed. */
export type Probe = { ok: boolean; ms: number | null };
export type Service = { name: string; description?: string; ready: boolean; milliseconds: number };
/** `services` is null where the per-service list is not published (ADR-0095). */
export type Sample = { at: number; website: Probe; exams: Probe; services: Service[] | null };
export type ComponentId = "website" | "exams";

/** How many rounds the page remembers and draws. */
export const SLOTS = 40;

export const append = (samples: Sample[], next: Sample): Sample[] => [...samples, next].slice(-SLOTS);

export type Summary = { latest: Probe | null; passed: number; total: number; median: number | null; slowest: number | null };

/** The middle of sorted times: the mean of the two middle ones when there are two. */
function median(times: number[]): number | null {
  if (times.length === 0) return null;
  const middle = Math.floor(times.length / 2);
  return times.length % 2 ? times[middle]! : Math.round((times[middle - 1]! + times[middle]!) / 2);
}

/** What a run of probes adds up to. Only successful, timed answers count towards the times. */
export function tally(probes: Probe[]): Summary {
  const times = probes.flatMap((probe) => (probe.ok && probe.ms !== null ? [probe.ms] : [])).sort((a, b) => a - b);
  return {
    latest: probes.at(-1) ?? null,
    passed: probes.filter((probe) => probe.ok).length,
    total: probes.length,
    median: median(times),
    slowest: times.at(-1) ?? null,
  };
}

/** One overall component's remembered rounds. */
export const summarize = (samples: Sample[], id: ComponentId): Summary => tally(samples.map((sample) => sample[id]));

/** One service's remembered rounds; a round that did not list it has no entry. */
export const serviceHistory = (samples: Sample[], name: string): (Probe & { at: number })[] =>
  samples.flatMap((sample) => {
    const service = sample.services?.find((item) => item.name === name);
    return service ? [{ at: sample.at, ok: service.ready, ms: service.milliseconds }] : [];
  });

/** "question-bank" reads as "Question bank". */
export const serviceTitle = (name: string) => (name === "seb" ? "Safe Exam Browser" : name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " "));
