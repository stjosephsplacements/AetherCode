import { describe, expect, it } from "vitest";
import { SLOTS, type Sample, append, serviceHistory, serviceTitle, summarize } from "./history";

const sample = (at: number, ms: number | null, ok = true): Sample => ({ at, website: { ok: true, ms: 1 }, exams: { ok, ms }, services: null });

describe("status history", () => {
  it("keeps only the newest rounds", () => {
    let samples: Sample[] = [];
    for (let at = 0; at < SLOTS + 5; at++) samples = append(samples, sample(at, at));
    expect(samples).toHaveLength(SLOTS);
    expect(samples[0]?.at).toBe(5);
  });

  it("times only the successful answers", () => {
    const summary = summarize([sample(1, 30), sample(2, 4000, false), sample(3, 10), sample(4, 20)], "exams");
    expect(summary).toMatchObject({ passed: 3, total: 4, median: 20, slowest: 30, latest: { ok: true, ms: 20 } });
  });

  it("has no times before anything is timed", () => {
    expect(summarize([sample(1, null, false)], "exams")).toMatchObject({ passed: 0, median: null, slowest: null });
    expect(summarize([], "website")).toMatchObject({ latest: null, total: 0 });
  });

  it("follows one service through the rounds that list it", () => {
    const listed: Sample = { ...sample(2, 1), services: [{ name: "user", ready: false, milliseconds: 9 }] };
    expect(serviceHistory([sample(1, 1), listed], "user")).toEqual([{ at: 2, ok: false, ms: 9 }]);
    expect(serviceHistory([listed], "tenant")).toEqual([]);
  });

  it("writes service names as words", () => {
    expect(serviceTitle("question-bank")).toBe("Question bank");
    expect(serviceTitle("seb")).toBe("Safe Exam Browser");
  });
});
