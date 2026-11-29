import { describe, expect, it } from "vitest";
import type { ExamVersionContent } from "@/lib/api-types";
import { readiness } from "./readiness";

const item = (id: string, marks: string) => ({ id, maximum_score: marks });
const content = (sections: object[]) => ({ sections, assignment_rules: [] }) as unknown as ExamVersionContent;
const section = (id: string, draw: number | null, items: object[]) => ({ id, title: id, position: 1, draw_count: draw, items });
const now = Date.parse("2026-11-30T00:00:00Z");
const check = (value: ExamVersionContent, opens = "2026-12-01T00:00:00Z", closes = "2026-12-02T00:00:00Z") => readiness(value, opens, closes, now);

describe("readiness", () => {
  it("blocks only an exam without questions", () => {
    expect(check(content([section("a", null, [])])).filter((entry) => entry.state === "blocked")).toHaveLength(1);
    expect(check(content([section("a", null, [item("1", "10")])])).every((entry) => entry.state === "ok")).toBe(true);
  });
  it("warns about a short pool and uneven pool marks", () => {
    expect(check(content([section("p", 3, [item("1", "10")])])).some((entry) => entry.id === "pool-p")).toBe(true);
    expect(check(content([section("p", 1, [item("1", "10"), item("2", "5")])])).some((entry) => entry.id === "marks-p")).toBe(true);
  });
  it("warns about a window that has opened or closed", () => {
    const full = content([section("a", null, [item("1", "10")])]);
    expect(check(full, "2026-11-29T00:00:00Z").at(-1)?.state).toBe("warning");
    expect(check(full, "2026-11-28T00:00:00Z", "2026-11-29T00:00:00Z").at(-1)?.text).toMatch(/closing time has passed/);
  });
});
