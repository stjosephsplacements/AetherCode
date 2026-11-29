import { type ReactNode, isValidElement } from "react";
import { type HelpSection, MORE_HELP, STUDENT_HELP } from "@/content/help";

export type Audience = HelpSection["audience"];

// The order a student meets them: setting up, sitting the exam, then the details.
const ORDER = ["Before your exam", "During an exam", "Safe Exam Browser", "Writing your solution", "Languages", "For staff"];

export const TOPICS: HelpSection[] = [...STUDENT_HELP, ...MORE_HELP].sort((a, b) => ORDER.indexOf(a.title) - ORDER.indexOf(b.title));

export const topicId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The words of an answer, including those inside links and code spans. */
export function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return plainText(node.props.children);
  return "";
}

/** An audience's topics, keeping only the entries whose topic, question or answer holds the query. */
export function matching(audience: Audience, query: string): HelpSection[] {
  const needle = query.trim().toLowerCase();
  return TOPICS.filter((topic) => topic.audience === audience)
    .map((topic) => ({
      ...topic,
      entries: needle ? topic.entries.filter((entry) => `${topic.title} ${entry.question} ${plainText(entry.answer)}`.toLowerCase().includes(needle)) : topic.entries,
    }))
    .filter((topic) => topic.entries.length > 0);
}
