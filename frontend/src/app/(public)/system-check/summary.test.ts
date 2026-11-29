import { describe, expect, it } from "vitest";
import { CHECKS, type Result, type Results, report, verdict } from "./summary";

const all = (state: Result["state"]): Results => Object.fromEntries(CHECKS.map((check) => [check.id, { state, value: "ok" }]));

describe("system check summary", () => {
  it("counts progress while checks are still running", () => {
    expect(verdict({ browser: { state: "pass", value: "ok" } })).toMatchObject({ state: "running", done: 1, detail: "1 of 8 checked" });
  });

  it("is ready when everything passes", () => {
    expect(verdict(all("pass"))).toMatchObject({ state: "pass", done: 8 });
  });

  it("lets a failure outweigh a warning", () => {
    const results: Results = { ...all("pass"), screen: { state: "warn", value: "small" }, storage: { state: "fail", value: "blocked" } };
    expect(verdict(results)).toMatchObject({ state: "fail", title: "1 problem to fix before your exam" });
  });

  it("notes warnings without blocking", () => {
    expect(verdict({ ...all("pass"), seb: { state: "warn", value: "Not in use" } })).toMatchObject({ state: "warn", title: "You're good to go" });
  });

  it("writes every check into the copied report", () => {
    const text = report({ browser: { state: "pass", value: "Chrome is up to date" } }, new Date("2026-01-02T03:04:05Z"), "UA");
    expect(text).toContain("Browser: pass, Chrome is up to date");
    expect(text).toContain("Download speed: not checked");
    expect(text).toContain("2026-01-02T03:04:05.000Z");
    expect(text.endsWith("Browser: UA")).toBe(true);
  });
});
