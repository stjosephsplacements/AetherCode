import { TIME_ZONE } from "./utils";

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const DAY = 86_400_000;

export type Opening = { opensAt: string; title: string; college: string };
export type ScheduleDay<T extends Opening> = { key: string; openings: T[] };

/** The next `days` college days, today first, each with the exams that open on it, earliest first. */
export function openingsByDay<T extends Opening>(openings: T[], now: number, days: number): ScheduleDay<T>[] {
  const today = Date.parse(dayKey.format(new Date(now)));
  const schedule = Array.from({ length: days }, (_, index): ScheduleDay<T> => ({ key: new Date(today + index * DAY).toISOString().slice(0, 10), openings: [] }));
  const byKey = new Map(schedule.map((day) => [day.key, day]));
  for (const opening of [...openings].sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt))) {
    byKey.get(dayKey.format(new Date(opening.opensAt)))?.openings.push(opening);
  }
  return schedule;
}
