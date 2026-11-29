import { describe, expect, it } from "vitest";
import { collegeTimeToISO } from "@/lib/utils";
import { addMinutes, scheduleProblem } from "./schedule";

const now = Date.parse(collegeTimeToISO("2026-11-30T08:00"));

describe("addMinutes", () => {
  it("carries into the next day, month and year", () => {
    expect(addMinutes("2026-12-31T23:30", 90)).toBe("2027-01-01T01:00");
  });
  it("answers nothing for an unfinished value", () => {
    expect(addMinutes("", 30)).toBe("");
    expect(addMinutes("2026-11-30T09:00", Number.NaN)).toBe("");
  });
});

describe("scheduleProblem", () => {
  const opens = "2026-11-30T09:00";
  it("accepts a window that holds one sitting", () => {
    expect(scheduleProblem(opens, "2026-11-30T10:00", 60, now)).toBeNull();
  });
  it("names each thing that is wrong", () => {
    expect(scheduleProblem("", "", 60, now)).toMatch(/opens/);
    expect(scheduleProblem("2026-11-30T07:00", "2026-11-30T10:00", 60, now)).toMatch(/passed/);
    expect(scheduleProblem(opens, "2026-11-30T10:00", 0, now)).toMatch(/1 to 720/);
    expect(scheduleProblem(opens, "", 60, now)).toMatch(/closes/);
    expect(scheduleProblem(opens, "2026-11-30T08:30", 60, now)).toMatch(/after it opens/);
    expect(scheduleProblem(opens, "2026-11-30T09:45", 60, now)).toMatch(/45 minutes/);
  });
});
