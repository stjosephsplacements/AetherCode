import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { STAFF_ROLES } from "@/lib/rbac";
import { inColleges } from "@/lib/server/colleges";
import { listBatches, listDepartments, listPlacement } from "@/lib/server/directory";
import { describeAccounts, listRoleAssignments } from "@/lib/server/people";
import { placementDepartmentOptions } from "@/lib/server/placement-org";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { CreateStaffDialog } from "./create-staff-form";
import { ImportStaffDialog } from "./import-staff-dialog";
import type { RoleChip } from "./roles";
import { StaffFilter, type StaffRow } from "./staff-filter";

export const metadata: Metadata = { title: "Staff accounts" };

export default async function StaffAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ college?: string; page?: string }>;
}) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");

  let data;
  try {
    const query = await searchParams;
    const colleges = collegesFor(staff);
    const [perCollege, placement] = await Promise.all([
      inColleges(colleges, async (collegeId) => {
        const [allDepartments, batches, assignments] = await Promise.all([
          listDepartments(collegeId),
          listBatches(collegeId),
          listRoleAssignments(collegeId),
        ]);
        const active = assignments.filter((assignment) => assignment.status === "active" && STAFF_ROLES.has(assignment.role_name));
        const names = active.length ? await describeAccounts(collegeId, active.map((assignment) => assignment.principal_id)) : new Map();
        return {
          departments: allDepartments.filter((department) => department.department_type === "college"),
          batches,
          active,
          names,
          rawAssignments: assignments,
        };
      }),
      listPlacement(),
    ]);
    data = { perCollege, placement, page: query.page };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Staff accounts" />
        <LoadError error={error} />
      </div>
    );
  }

  const { perCollege, placement, page } = data;
  const several = false; // /staff is one college (cross-college lists live in /admin), so no college picker or column

  const placementList = placementDepartmentOptions(placement).map((department) => ({
    id: department.id,
    name: department.label,
  }));

  const unreachable = perCollege.filter((entry) => entry.failed).map((entry) => entry.college.name);
  const loaded = perCollege.flatMap(({ college, value }) => (value ? [{ college, ...value }] : []));
  const departments = loaded.flatMap((entry) =>
    entry.departments.map((department) => ({ ...department, collegeId: entry.college.id, collegeName: entry.college.name })),
  );

  // One row per person per college, with that college's roles and scopes.
  const staffRows: StaffRow[] = loaded.flatMap((entry) => {
    const scopeName = new Map<string, string>([
      ...entry.departments.map((department) => [department.id, department.name] as const),
      ...entry.batches.map((batch) => [batch.id, batch.name] as const),
      ...placementList.map((option) => [option.id, option.name] as const),
    ]);

    const label = (role: string, scope?: string) =>
      role === "college_admin"
        ? "College administrator"
        : role === "placement_user"
          ? `Placement officer, ${scopeName.get(scope ?? "") ?? "Placement"}`
          : `${role === "mentor" ? "Mentor" : "Faculty"}, ${scopeName.get(scope ?? "") ?? "another scope"}`;

    const people = new Map<string, { roles: RoleChip[]; roleTypes: Set<string> }>();
    for (const assignment of entry.active) {
      const prev = people.get(assignment.principal_id) ?? { roles: [], roleTypes: new Set() };
      prev.roles.push({ id: assignment.id, label: label(assignment.role_name, assignment.scope_id) });
      prev.roleTypes.add(assignment.role_name);
      people.set(assignment.principal_id, prev);
    }

    return [...people].map(([principalId, { roles, roleTypes }]) => {
      const person = entry.names.get(principalId);
      return {
        collegeId: entry.college.id,
        collegeName: entry.college.name,
        principalId,
        displayName: person?.display_name ?? "Unknown account",
        username: person?.username ?? person?.email ?? principalId.slice(0, 8),
        email: person?.email,
        status: person?.status ?? "active",
        roles,
        roleTypes: [...roleTypes],
        departments: entry.departments.map((department) => ({ id: department.id, name: department.name })),
        batches: entry.batches
          .filter((batch) => batch.status === "active")
          .map((batch) => ({ id: batch.id, name: `${batch.name} (${batch.academic_year})`, departmentId: batch.department_id })),
      };
    });
  });

  staffRows.sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    // Edge to edge, like the admin pages; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Staff accounts</h1>
          <p className="text-[13px] text-ink-muted">Who works in this college, and the roles that control what they can do.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportStaffDialog departments={departments} />
          <CreateStaffDialog departments={departments} />
        </div>
      </header>

      {unreachable.length > 0 && (
        <p role="alert" className={cn(card, "px-6 py-3.5 text-[13.5px] text-warning")}>
          Staff accounts could not be loaded. Reload the page.
        </p>
      )}

      <StaffFilter staffRows={staffRows} placementList={placementList} severalColleges={several} currentPage={page} />
    </div>
  );
}
