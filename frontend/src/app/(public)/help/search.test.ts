import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { TOPICS, matching, plainText, topicId } from "./search";

describe("help search", () => {
  it("reads the words inside links and code spans", () => {
    const answer = ["Press ", createElement("span", null, "Ctrl + R"), createElement("span", null, " to reload.")];
    expect(plainText(answer)).toBe("Press Ctrl + R to reload.");
  });

  it("finds an answer by words that are only in the answer", () => {
    const found = matching("students", "ctrl + r").flatMap((topic) => topic.entries.map((entry) => entry.question));
    expect(found).toEqual(["Safe Exam Browser shows a blank white screen."]);
  });

  it("keeps each audience to its own topics", () => {
    expect(matching("staff", "").map((topic) => topic.title)).toEqual(["For staff"]);
    expect(matching("students", "").map((topic) => topic.title)).not.toContain("For staff");
  });

  it("returns nothing for a query with no match", () => {
    expect(matching("students", "zzzz")).toEqual([]);
  });

  it("gives every topic its own anchor", () => {
    const ids = TOPICS.map((topic) => topicId(topic.title));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("safe-exam-browser");
  });
});
