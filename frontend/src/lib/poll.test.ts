import { describe, expect, it } from "vitest";
import { pollDelay } from "./poll";

describe("pollDelay", () => {
  it("starts fast and backs off as the wait grows", () => {
    expect(pollDelay(0)).toBe(100);
    expect(pollDelay(7)).toBe(1000);
    expect(pollDelay(19)).toBe(1500);
    expect(pollDelay(20)).toBe(3000);
    expect(pollDelay(500)).toBe(3000);
  });
});
