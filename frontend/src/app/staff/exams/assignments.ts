"use server";

import type { ExamVersionContent } from "@/lib/api-types";
import { actionError } from "@/lib/server/actions";
import { type AssignmentTargets, assignmentTargets } from "@/lib/server/assignment-targets";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";
import { formatWindow } from "@/lib/utils";

export type Assigned = { id: string; target: string; window: string; students: number };
export type ExamAssignments = { assigned: Assigned[]; targets: AssignmentTargets };

const KIND = { batch: "Batch", department: "College department", placement_department: "Placement department", student: "Student" } as const;

/** Who writes this exam version now, and what else it can be assigned to. Read when the dialog opens. */
export async function loadAssignments(versionId: string): Promise<{ data: ExamAssignments; error?: undefined } | { data?: undefined; error: string }> {
  const { tenantId } = await requireCollege();
  try {
    const [content, targets] = await Promise.all([
      gateway<ExamVersionContent>(`/assessment/v1/tenants/${tenantId}/exam-versions/${encodeURIComponent(versionId)}/content`),
      assignmentTargets(tenantId),
    ]);
    const names = new Map(Object.values(targets).flat().map((option) => [option.id, option.label]));
    return {
      data: {
        assigned: content.assignment_rules.map((rule) => ({
          id: rule.id,
          target: `${KIND[rule.target_type]}: ${names.get(rule.target_id) ?? rule.target_id.slice(0, 8)}`,
          window: formatWindow(rule.available_from, rule.available_until),
          students: rule.assigned_candidates,
        })),
        targets,
      },
    };
  } catch (error) {
    return { error: actionError(error) };
  }
}
