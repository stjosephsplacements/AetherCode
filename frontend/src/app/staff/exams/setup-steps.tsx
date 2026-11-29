import { Stepper, type Step } from "@/components/staff/stepper";

export type SetupStep = "details" | "questions" | "review" | "students";

const STEPS: { id: SetupStep; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "questions", label: "Questions" },
  { id: "review", label: "Review and publish" },
  { id: "students", label: "Students" },
];

/**
 * The four stages of setting up an exam. Without `examId` the exam does not exist yet, so only the first is open.
 * A published exam cannot change, so its first three steps are done and closed.
 */
export function SetupSteps({
  examId,
  current,
  published = false,
  done = [],
  notes = {},
}: {
  examId?: string;
  current: SetupStep | null;
  published?: boolean;
  done?: SetupStep[];
  notes?: Partial<Record<SetupStep, string>>;
}) {
  const steps: Step[] = STEPS.map(({ id, label }) => {
    const finished = done.includes(id);
    const closed = !examId || (published ? id !== "students" : id === "students");
    const state = id === current ? "current" : finished ? "done" : closed ? "locked" : "todo";
    return { id, label, note: notes[id], state, href: closed ? undefined : `/staff/exams/${examId}?step=${id}` };
  });
  return <Stepper label="Exam setup" steps={steps} />;
}
