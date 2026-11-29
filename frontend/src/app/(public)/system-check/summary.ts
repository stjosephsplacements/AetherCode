export type Result = { state: "running" | "pass" | "warn" | "fail"; value: string; advice?: string };
export type CheckId = "browser" | "storage" | "screen" | "seb" | "latency" | "platform" | "download" | "fullscreen";
export type Check = { id: CheckId; title: string; why: string };
export type Group = { title: string; checks: Check[] };

export const GROUPS: Group[] = [
  {
    title: "This laptop",
    checks: [
      { id: "browser", title: "Browser", why: "The exam screen and editor need a current one." },
      { id: "storage", title: "Cookies and storage", why: "Keeps you signed in and holds your code if the connection drops." },
      { id: "screen", title: "Screen size", why: "The question and the editor sit side by side." },
      { id: "fullscreen", title: "Fullscreen", why: "Some exams ask you to stay in it." },
      { id: "seb", title: "Safe Exam Browser", why: "Needed only for exams that say so." },
    ],
  },
  {
    title: "The connection",
    checks: [
      { id: "latency", title: "Connection to AetherCode", why: "How long each save, Run and Submit takes to get there." },
      { id: "platform", title: "Exam services", why: "Whether the servers behind the exam are answering." },
      { id: "download", title: "Download speed", why: "How quickly the editor loads." },
    ],
  },
];

export const CHECKS: Check[] = GROUPS.flatMap((group) => group.checks);

export type Results = Partial<Record<CheckId, Result>>;

export type Verdict = { state: Result["state"]; title: string; detail: string; done: number };

/** What the run so far adds up to: the worst result wins once everything has answered. */
export function verdict(results: Results): Verdict {
  const states = CHECKS.map((check) => results[check.id]?.state ?? "running");
  const done = states.filter((state) => state !== "running").length;
  if (done < CHECKS.length) return { state: "running", title: "Checking your setup", detail: `${done} of ${CHECKS.length} checked`, done };
  const failures = states.filter((state) => state === "fail").length;
  const warnings = states.filter((state) => state === "warn").length;
  if (failures > 0)
    return { state: "fail", title: `${failures} ${failures === 1 ? "problem" : "problems"} to fix before your exam`, detail: "What to do is written under each one.", done };
  if (warnings > 0)
    return { state: "warn", title: "You're good to go", detail: `With ${warnings} ${warnings === 1 ? "thing" : "things"} to note below.`, done };
  return { state: "pass", title: "You're ready for your exam", detail: "Every check passed.", done };
}

/** The results as plain text, to read out or send to an invigilator. */
export function report(results: Results, when: Date, userAgent: string): string {
  const lines = CHECKS.map((check) => {
    const result = results[check.id];
    return `${check.title}: ${result ? `${result.state}, ${result.value}` : "not checked"}`;
  });
  return ["AetherCode system check", when.toISOString(), ...lines, `Browser: ${userAgent}`].join("\n");
}
