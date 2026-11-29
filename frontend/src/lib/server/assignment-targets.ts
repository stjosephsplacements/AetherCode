import "server-only";
import { departmentLabel, listBatches, listDepartments, listPlacement } from "@/lib/server/directory";
import { placementDepartmentOptions } from "@/lib/server/placement-org";

export type TargetOption = { id: string; label: string };
export type AssignmentTargets = { batch: TargetOption[]; department: TargetOption[]; placement_department: TargetOption[] };

/** Everything an exam of a college can be assigned to. */
export async function assignmentTargets(tenantId: string): Promise<AssignmentTargets> {
  const [batches, departments, placement] = await Promise.all([listBatches(tenantId), listDepartments(tenantId), listPlacement()]);
  // Departments often name their batches alike ("CSE A" in two of them), so each carries its department,
  // and its code where even that is not enough.
  const departmentName = new Map(departments.map((department) => [department.id, departmentLabel(department)]));
  const named = batches.map((batch) => ({ batch, label: [`${batch.name} (${batch.academic_year})`, departmentName.get(batch.department_id)].filter(Boolean).join(", ") }));
  const shared = new Set(named.map(({ label }) => label).filter((label, index, all) => all.indexOf(label) !== index));
  return {
    batch: named.map(({ batch, label }) => ({ id: batch.id, label: shared.has(label) ? `${label}, ${batch.code}` : label })),
    department: departments.filter((department) => department.department_type === "college").map((department) => ({ id: department.id, label: departmentLabel(department) })),
    placement_department: placementDepartmentOptions(placement),
  };
}
