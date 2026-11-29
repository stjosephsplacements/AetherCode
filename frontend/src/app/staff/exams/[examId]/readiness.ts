import type { ExamVersionContent } from "@/lib/api-types";

const questionCount = (count: number) => `${count} question${count === 1 ? "" : "s"}`;

export type Check = { id: string; state: "ok" | "warning" | "blocked"; text: string };

/**
 * What staff should look at before publishing, which cannot be undone. Only an exam with no questions is blocked
 * here; anything else the service refuses is reported when publishing.
 */
export function readiness(content: ExamVersionContent, opensAt: string, closesAt: string, now: number): Check[] {
  const items = content.sections.flatMap((section) => section.items);
  const checks: Check[] = [
    items.length
      ? { id: "questions", state: "ok", text: `${questionCount(items.length)} added.` }
      : { id: "questions", state: "blocked", text: "Add at least one question." },
  ];
  for (const section of content.sections) {
    if (section.draw_count !== null) {
      if (section.items.length < section.draw_count) {
        checks.push({ id: `pool-${section.id}`, state: "warning", text: `${section.title}: each student draws ${section.draw_count}, but it holds ${questionCount(section.items.length)}.` });
      } else if (new Set(section.items.map((item) => Number(item.maximum_score))).size > 1) {
        checks.push({ id: `marks-${section.id}`, state: "warning", text: `${section.title}: give every question in the pool the same marks.` });
      }
    } else if (section.items.length === 0 && content.sections.length > 1) {
      checks.push({ id: `empty-${section.id}`, state: "warning", text: `${section.title} has no questions.` });
    }
  }
  if (Date.parse(closesAt) <= now) checks.push({ id: "window", state: "warning", text: "The closing time has passed. Edit the details." });
  else if (Date.parse(opensAt) <= now) checks.push({ id: "window", state: "warning", text: "The opening time has passed, so students can start as soon as you assign it." });
  else checks.push({ id: "window", state: "ok", text: "The window opens in the future." });
  return checks;
}
