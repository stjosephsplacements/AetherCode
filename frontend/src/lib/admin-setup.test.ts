import { describe, expect, it } from "vitest";
import { type Readiness, doneParts, nextCollegeGap } from "./admin-setup";

const college = (id: string, departments: boolean | null, batches: boolean | null, students: boolean | null, exams: boolean | null): Readiness => ({
  id,
  name: id,
  parts: { departments, batches, students, exams },
});

describe("college readiness", () => {
  it("counts only what is known to exist", () => {
    expect(doneParts(college("a", true, null, false, true))).toBe(2);
  });

  it("points at the earliest missing part of the first unfinished college", () => {
    const gap = nextCollegeGap([college("done", true, true, true, true), college("b", true, false, false, true)]);
    expect([gap?.college.id, gap?.part.key]).toEqual(["b", "batches"]);
  });

  it("does not call an unanswered part missing", () => {
    expect(nextCollegeGap([college("a", null, null, true, true)])).toBeNull();
    expect(nextCollegeGap([])).toBeNull();
  });
});
