import { collegeTimeToISO } from "@/lib/utils";

/** How long past one sitting the window stays open when staff have not chosen a closing time. */
export const START_GRACE_MINUTES = 30;

/** Adds minutes to a "YYYY-MM-DDTHH:mm" college wall-clock value. "" for anything else. */
export function addMinutes(local: string, minutes: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match || !Number.isFinite(minutes)) return "";
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [number, number, number, number, number];
  return new Date(Date.UTC(year, month - 1, day, hour, minute + minutes)).toISOString().slice(0, 16);
}

/**
 * What stops a schedule from being saved, in the order staff fill it in. The rules are Assessment's: a window that
 * opens no earlier than a minute ago, closes after it opens and is at least as long as one sitting of 1 to 720 minutes.
 */
export function scheduleProblem(opens: string, closes: string, minutes: number, now: number): string | null {
  if (!opens) return "Choose when the exam opens.";
  if (Date.parse(collegeTimeToISO(opens)) < now - 60_000) return "The opening time has passed. Choose a later one.";
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) return "Give each student 1 to 720 minutes.";
  if (!closes) return "Choose when the exam closes.";
  const window = (Date.parse(collegeTimeToISO(closes)) - Date.parse(collegeTimeToISO(opens))) / 60_000;
  if (window <= 0) return "The exam must close after it opens.";
  if (window < minutes) return `The window is ${Math.round(window)} minutes, shorter than the ${minutes} each student gets.`;
  return null;
}
