import type { Opening, ScheduleDay } from "@/lib/exam-schedule";
import { TIME_ZONE, cn, formatTime } from "@/lib/utils";

const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const initial = new Intl.DateTimeFormat("en-IN", { weekday: "narrow", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
/** The scale never shrinks below this, so a single exam does not read as a full day. */
const MIN_SCALE = 4;
const SHOWN = 3;

const count = (openings: unknown[]) => `${openings.length} ${openings.length === 1 ? "exam" : "exams"}`;

/** How many exams open on each coming day, one column a day, with the exams named on hover or focus. */
export function ScheduleChart({ days }: { days: ScheduleDay<Opening>[] }) {
  const scale = Math.max(MIN_SCALE, ...days.map((day) => day.openings.length));
  const empty = days.every((day) => day.openings.length === 0);
  return (
    <div className="relative flex flex-1 flex-col px-4 pb-4">
      <ol className="flex min-h-36 flex-1 items-stretch gap-[2px]">
        {days.map((day, index) => {
          const date = new Date(`${day.key}T00:00:00Z`);
          const total = day.openings.length;
          return (
            <li key={day.key} tabIndex={total ? 0 : undefined} className="group/day relative flex min-w-0 flex-1 flex-col rounded-control outline-none hover:bg-hover focus-visible:bg-hover">
              <span className="sr-only">{`${longDay.format(date)}: ${count(day.openings)}${total ? `, ${day.openings.map((exam) => exam.title).join(", ")}` : ""}`}</span>
              <span aria-hidden className="flex flex-1 flex-col items-center justify-end border-b border-line-strong pt-6">
                {total > 0 && (
                  <>
                    <span className="mb-1 text-[12px] font-medium tabular-nums text-ink">{total}</span>
                    <span className="w-full max-w-6 rounded-t-[4px] bg-neon" style={{ height: `${(total / scale) * 80}%` }} />
                  </>
                )}
              </span>
              <span aria-hidden className={cn("pt-2 text-center leading-tight", index === 0 ? "text-ink" : "text-ink-subtle")}>
                {/* Fourteen columns leave a phone room for the initial only. */}
                <span className="block text-[11px] sm:hidden">{initial.format(date)}</span>
                <span className="hidden truncate text-[11px] sm:block">{weekday.format(date)}</span>
                <span className={cn("mx-auto mt-0.5 grid size-5 place-items-center rounded-pill text-[11px] tabular-nums sm:size-6 sm:text-[12px]", index === 0 && "bg-ink font-semibold text-canvas")}>{date.getUTCDate()}</span>
              </span>
              {total > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute top-1 z-10 w-max max-w-60 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-[12px] text-ink opacity-0 shadow-[var(--shadow-overlay)] transition-opacity group-hover/day:opacity-100 group-focus-visible/day:opacity-100",
                    // Beside its column, towards the middle, so it covers neither its bar nor the card's edge.
                    index < days.length / 2 ? "left-full ml-1" : "right-full mr-1",
                  )}
                >
                  <span className="block font-medium">{longDay.format(date)}</span>
                  {day.openings.slice(0, SHOWN).map((exam) => (
                    <span key={`${exam.title}-${exam.opensAt}-${exam.college}`} className="mt-1 block truncate text-ink-muted">
                      {formatTime(exam.opensAt)} · {exam.title}, {exam.college}
                    </span>
                  ))}
                  {total > SHOWN && <span className="mt-1 block text-ink-subtle">and {total - SHOWN} more</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {empty && <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-[13.5px] text-ink-muted">No exam opens in the next {days.length} days.</p>}
      <p className="sr-only">Times are in {TIME_ZONE}.</p>
    </div>
  );
}
