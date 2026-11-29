/** What a college needs before its first exam, in the order it has to be created. */
export const COLLEGE_PARTS = [
  { key: "departments", label: "Departments", verb: "add a department", page: "/staff/departments" },
  { key: "batches", label: "Batches", verb: "add a batch", page: "/staff/departments/batches" },
  { key: "students", label: "Students", verb: "enrol students", page: "/staff/students" },
  { key: "exams", label: "Exams", verb: "schedule an exam", page: "/staff/exams" },
] as const;

export type CollegePart = (typeof COLLEGE_PARTS)[number];

/** Whether each part exists; null when its service did not answer, which is neither done nor missing. */
export type Readiness = { id: string; name: string; parts: Record<CollegePart["key"], boolean | null> };

export const doneParts = (college: Readiness) => COLLEGE_PARTS.filter((part) => college.parts[part.key] === true).length;

/** The first college, in the order given, with a part known to be missing, and the earliest such part. */
export function nextCollegeGap(colleges: Readiness[]): { college: Readiness; part: CollegePart } | null {
  for (const college of colleges) {
    const part = COLLEGE_PARTS.find((candidate) => college.parts[candidate.key] === false);
    if (part) return { college, part };
  }
  return null;
}
