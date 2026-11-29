import "server-only";
import type { RoleAssignment } from "@/lib/api-types";
import { fetchAllPages } from "./fetch-all";
import { describeAccounts } from "./people";

export type PlacementOfficer = RoleAssignment & { name: string };

/**
 * Everyone holding an active placement assignment, named. Accounts are described college by college,
 * since each answers only for its own; someone no college names keeps the start of their ID.
 */
export async function listPlacementOfficers(tenants: { id: string }[]): Promise<PlacementOfficer[]> {
  const assignments = (await fetchAllPages<RoleAssignment>("/user/v1/role-assignments?role_name=placement_user")).filter((assignment) => assignment.status === "active");
  const principalIds = [...new Set(assignments.map((assignment) => assignment.principal_id))];
  const names = new Map<string, string>();
  if (principalIds.length > 0) {
    for (const tenant of tenants) {
      const described = await describeAccounts(tenant.id, principalIds).catch(() => new Map<string, { display_name: string }>());
      for (const [id, account] of described) names.set(id, account.display_name);
    }
  }
  return assignments.map((assignment) => ({ ...assignment, name: names.get(assignment.principal_id) ?? assignment.principal_id.slice(0, 8) }));
}
