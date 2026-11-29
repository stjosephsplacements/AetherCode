import type { Metadata } from "next";
import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader, Table } from "@/components/staff/page-header";
import { STAFF_ROLES } from "@/lib/rbac";
import { inColleges } from "@/lib/server/colleges";
import { listPlacement } from "@/lib/server/directory";
import { describeAccounts, listRoleAssignments } from "@/lib/server/people";
import { listPlacementOfficers } from "@/lib/server/placement-officers";
import { placementDepartmentOptions, primaryPlacementOrganization } from "@/lib/server/placement-org";
import { requireAdmin } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { assignPlacementOfficer } from "../actions";
import { AssignOfficer, RemoveOfficerButton } from "./assign-officer";

export const metadata: Metadata = { title: "Placement officers" };

/** Assign college staff as placement officers on global tracks (ADR-0089). */
export default async function AdminPlacementOfficersPage() {
  const admin = await requireAdmin();
  let data;
  try {
    const placementDir = await listPlacement();
    const assigned = await listPlacementOfficers(admin.tenants);
    const colleges = admin.tenants.map((tenant) => ({ id: tenant.id, name: tenant.display_name }));

    const candidates = await inColleges(colleges, async (collegeId) => {
      const active = (await listRoleAssignments(collegeId)).filter(
        (a) => a.status === "active" && STAFF_ROLES.has(a.role_name),
      );
      const described = active.length ? await describeAccounts(collegeId, active.map((a) => a.principal_id)) : new Map();
      return [...new Set(active.map((a) => a.principal_id))].map((id) => ({
        id,
        name: described.get(id)?.display_name ?? "Unknown",
      }));
    }).then((result) => {
      const all = result.flatMap(({ value }) => value ?? []);
      const seen = new Set<string>();
      return all.filter((c) => {
        if (seen.has(c.id)) return false;
        seen.add(c.id);
        return true;
      });
    });

    data = { placementDir, assigned, candidates };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Officers" />
        <LoadError error={error} />
      </div>
    );
  }

  const tracks = placementDepartmentOptions(data.placementDir);
  const departmentName = new Map(tracks.map((track) => [track.id, track.label] as const));
  const officers = data.assigned.map((a) => ({
    assignmentId: a.id,
    principalId: a.principal_id,
    name: a.name,
    department: departmentName.get(a.scope_id ?? "") ?? (a.scope_kind === "platform" ? "Platform-wide" : a.scope_id?.slice(0, 8) ?? "Unknown"),
  }));
  const placementDepartments = tracks.map((track) => ({ id: track.id, name: track.label }));
  const existingPrincipalIds = new Set(officers.map((o) => o.principalId));
  const available = data.candidates.filter((c) => !existingPrincipalIds.has(c.id));

  // Coverage follows the Placement page: the tracks of the organisation in use.
  const coverage = (primaryPlacementOrganization(data.placementDir)?.departments ?? []).map((department) => ({
    ...department,
    count: data.assigned.filter((officer) => officer.scope_id === department.id || officer.scope_kind === "platform").length,
  }));
  const covered = coverage.filter((track) => track.count > 0).length;
  const figures = [
    { label: "Officers", value: existingPrincipalIds.size },
    { label: "Tracks covered", value: coverage.length ? `${covered}/${coverage.length}` : "–" },
    { label: "Staff available to assign", value: available.length },
  ];

  const assign = placementDepartments.length > 0 ? <AssignOfficer candidates={available} departments={placementDepartments} action={assignPlacementOfficer} /> : null;

  return (
    // Fills the work area edge to edge, like the Overview.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Officers</h1>
          <p className="text-[13px] text-ink-muted">College staff who run a placement track. They see that track only.</p>
        </div>
        {assign}
      </header>

      <dl className={cn(card, "grid grid-cols-3 gap-px overflow-hidden bg-line")}>
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col-reverse justify-end bg-surface px-6 py-4">
            <dt className="mt-1.5 text-[12.5px] text-ink-subtle">{figure.label}</dt>
            <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Assigned officers" className={cn(card, "flex flex-col overflow-hidden")}>
          {officers.length === 0 ? (
            <div className="grid flex-1 place-items-center px-6 py-14 text-center">
              <div className="flex flex-col items-center">
                <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">
                  {placementDepartments.length === 0 ? "Create a track first." : available.length === 0 ? "No staff to assign yet." : "Assign the first officer."}
                </h2>
                <p className="mb-6 mt-2 max-w-[46ch] text-[14px] text-ink-muted">
                  {placementDepartments.length === 0
                    ? "Officers are assigned to a placement department."
                    : available.length === 0
                      ? "Officers are chosen from college staff. Add staff accounts in a college, then come back."
                      : "Choose a member of college staff and the track they will run."}
                </p>
                {placementDepartments.length === 0 ? (
                  <Link href="/admin/placement/departments" className={action}>
                    Add a department
                  </Link>
                ) : available.length === 0 ? (
                  <Link href="/admin/explore" className={action}>
                    Open a college
                  </Link>
                ) : (
                  assign
                )}
              </div>
            </div>
          ) : (
            <>
              <h2 className="px-6 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">{plural(officers.length, "assignment")}</h2>
              <Table flush head={["Name", "Placement department", ""]}>
                {officers.map((officer) => (
                  <tr key={officer.assignmentId}>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className="font-medium text-ink">{officer.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{officer.department}</td>
                    <td className="px-4 py-2 text-right">
                      <RemoveOfficerButton assignmentId={officer.assignmentId} name={officer.name} />
                    </td>
                  </tr>
                ))}
              </Table>
            </>
          )}
        </section>

        <section aria-label="Track coverage" className={cn(card, "flex flex-col overflow-hidden")}>
          <div className="px-5 py-4">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Track coverage</h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">Every track needs someone to run it.</p>
          </div>
          {coverage.length === 0 ? (
            <p className="grid flex-1 place-items-center border-t border-line px-5 py-8 text-center text-[13px] text-ink-muted">No tracks yet.</p>
          ) : (
            <ul className="flex-1 divide-y divide-line border-t border-line">
              {coverage.map((track) => (
                <li key={track.id} className="flex items-center gap-3 px-5 py-3">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", track.count ? "bg-neon" : "bg-warning")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{track.name}</span>
                    <span className="mt-0.5 block font-mono text-[11.5px] text-ink-subtle">{track.code}</span>
                  </span>
                  <span className={cn("shrink-0 text-[12.5px]", track.count ? "text-ink-muted" : "text-warning")}>{track.count ? plural(track.count, "officer") : "No officer"}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/placement" className="border-t border-line px-5 py-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-hover">
            Back to placement
          </Link>
        </section>
      </div>
    </div>
  );
}

const action = "inline-flex h-10 items-center rounded-control bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85";
