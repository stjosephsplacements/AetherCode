import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { type CataloguePermission, groupResources } from "@/lib/permissions";
import { gateway } from "@/lib/server/gateway";
import { collegeFor, requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { NewRole, type RoleData, RoleList } from "./role-editor";

export const metadata: Metadata = { title: "Roles" };

/** Accept `{ roles }`, `{ items }`, a bare array, or a null/omitted list (nil Go slice → JSON null). */
function asRoles(payload: unknown): RoleData[] {
  if (Array.isArray(payload)) return payload as RoleData[];
  if (payload && typeof payload === "object") {
    const record = payload as { roles?: unknown; items?: unknown };
    if (Array.isArray(record.roles)) return record.roles as RoleData[];
    if (Array.isArray(record.items)) return record.items as RoleData[];
  }
  return [];
}

function asCatalogue(payload: unknown): CataloguePermission[] {
  if (Array.isArray(payload)) return payload as CataloguePermission[];
  if (payload && typeof payload === "object") {
    const record = payload as { permissions?: unknown; items?: unknown };
    if (Array.isArray(record.permissions)) return record.permissions as CataloguePermission[];
    if (Array.isArray(record.items)) return record.items as CataloguePermission[];
  }
  return [];
}

export default async function RolesPage() {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");
  const tenantId = collegeFor(staff);

  let data;
  try {
    const [rolesPayload, cataloguePayload] = await Promise.all([
      gateway<unknown>(`/user/v1/tenants/${tenantId}/roles`),
      gateway<unknown>("/user/v1/permission-catalogue"),
    ]);
    data = { roles: asRoles(rolesPayload), groups: groupResources(asCatalogue(cataloguePayload)) };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Roles" />
        <LoadError error={error} />
      </div>
    );
  }

  const { roles, groups } = data;
  const sorted = [...roles].sort((a, b) => a.tier - b.tier || a.position - b.position || a.name.localeCompare(b.name));
  const managed = sorted.filter((role) => role.managed).length;

  return (
    // Fills the window on wide screens, so the list and the permissions scroll by themselves at one height.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4 xl:-mb-12 xl:h-[calc(100%+4rem)]">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Roles</h1>
          <p className="text-[13px] text-ink-muted">
            {sorted.length} in this college: {managed} fixed by the system, {sorted.length - managed} your own. A role gives its permissions to whoever holds it.
          </p>
        </div>
        {staff.canManageAccounts && <NewRole groups={groups} />}
      </header>

      {sorted.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No roles yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">Roles are created when the college is set up. If there are none, the permission engine may not be active yet.</p>
        </section>
      ) : (
        <RoleList roles={sorted} groups={groups} canManage={staff.canManageAccounts} />
      )}
    </div>
  );
}
