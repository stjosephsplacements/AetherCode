import { describe, expect, it } from "vitest";
import { openingsByDay } from "./exam-schedule";

const opening = (opensAt: string, title: string) => ({ opensAt, title, college: "C" });

describe("openingsByDay", () => {
  // 20:00 UTC on 28 November is already 29 November in Asia/Kolkata.
  const now = Date.parse("2026-11-28T20:00:00Z");

  it("starts on the college's today and keeps empty days", () => {
    expect(openingsByDay([], now, 3).map((day) => day.key)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
  });

  it("files each exam under the college day it opens, earliest first, and drops the rest", () => {
    const days = openingsByDay(
      [opening("2026-11-30T09:00:00Z", "late"), opening("2026-11-29T20:00:00Z", "early"), opening("2026-11-27T09:00:00Z", "past"), opening("2026-12-20T09:00:00Z", "far")],
      now,
      3,
    );
    expect(days.map((day) => day.openings.map((entry) => entry.title))).toEqual([[], ["early", "late"], []]);
  });
});
