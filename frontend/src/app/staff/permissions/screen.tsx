import type { RoleName, Tenant } from "@/lib/api-types";
import { Lock } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { type CataloguePermission, groupResources } from "@/lib/permissions";
import { ROLE_SHORT, STAFF_ROLES } from "@/lib/rbac";
import { inColleges } from "@/lib/server/colleges";
import { fetchAllPages } from "@/lib/server/fetch-all";
import { gateway } from "@/lib/server/gateway";
import { describeAccounts, listRoleAssignments, listSuperAdmins } from "@/lib/server/people";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { savePermissions } from "./actions";
import { PermissionEditor } from "./editor";
import { PeopleList } from "./people-list";

function asCatalogue(payload: unknown): CataloguePermission[] {
  if (Array.isArray(payload)) return payload as CataloguePermission[];
  if (payload && typeof payload === "object") {
    const record = payload as { permissions?: unknown; items?: unknown };
    if (Array.isArray(record.permissions)) return record.permissions as CataloguePermission[];
    if (Array.isArray(record.items)) return record.items as CataloguePermission[];
  }
  return [];
}

/** Shared permissions console for college staff (`/staff/permissions`) and platform admins (`/admin/permissions`). */
export async function PermissionsScreen({
  basePath,
  searchParams,
  defaultScope = "college",
}: {
  basePath: "/staff/permissions" | "/admin/permissions";
  searchParams: Promise<{ person?: string; scope?: string; college?: string }>;
  defaultScope?: "college" | "platform";
}) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect(basePath.startsWith("/admin") ? "/admin" : "/staff");
  const { person, scope: scopeParam, college: collegeParam } = await searchParams;
  // Only the admin console grants platform-wide. The college workspace deals in this college's staff and nothing wider.
  const platformView = basePath === "/admin/permissions" && staff.isPlatformAdmin;
  let data;
  try {
    const colleges = collegesFor(staff);
    const [cataloguePayload, perCollege] = await Promise.all([
      gateway<unknown>("/user/v1/permission-catalogue"),
      inColleges(colleges, async (collegeId) => {
        const active = (await listRoleAssignments(collegeId)).filter((assignment) => assignment.status === "active" && STAFF_ROLES.has(assignment.role_name));
        const roles = new Map<string, string[]>();
        for (const assignment of active) {
          roles.set(assignment.principal_id, [...(roles.get(assignment.principal_id) ?? []), ROLE_SHORT[assignment.role_name as RoleName] ?? assignment.role_name]);
        }
        const names = roles.size ? await describeAccounts(collegeId, [...roles.keys()]) : new Map();
        return [...roles.entries()].map(([principalId, labels]) => ({
          principalId,
          labels: [...new Set(labels)],
          name: names.get(principalId)?.display_name ?? names.get(principalId)?.username ?? principalId.slice(0, 8),
        }));
      }),
    ]);
    const catalogue = asCatalogue(cataloguePayload);
    // The working college arrives without a name; a platform administrator holds the list that has it.
    const tenants = platformView ? await fetchAllPages<Tenant>("/tenant/v1/tenants").catch(() => []) : [];
    const superAdmins = platformView ? await listSuperAdmins(tenants, staff.viewer).catch(() => []) : [];
    const collegeName = (id: string) => tenants.find((tenant) => tenant.id === id)?.display_name ?? "";
    const people = [
      ...superAdmins.map((admin) => ({
        principalId: admin.principalId,
        collegeId: "platform",
        collegeName: "Platform",
        name: admin.name,
        labels: [admin.root ? "Root" : "Super admin"],
        root: admin.root,
      })),
      ...perCollege
        .flatMap(({ college, value }) => (value ?? []).map((entry) => ({ ...entry, collegeId: college.id, collegeName: college.name || collegeName(college.id), root: false })))
        .sort((a, b) => a.name.localeCompare(b.name) || a.collegeName.localeCompare(b.collegeName)),
    ];
    const chosen =
      people.find((entry) => entry.principalId === person && (!collegeParam ? entry.collegeId !== "platform" || scopeParam === "platform" || defaultScope === "platform" : entry.collegeId === collegeParam)) ??
      null;
    const viewerIsRoot = superAdmins.some((admin) => admin.root && admin.principalId === staff.viewer.principalId);
    // A college member's grants stay in their college unless "Every college" is asked for.
    const scope: "college" | "platform" =
      platformView && (scopeParam === "platform" || collegeParam === "platform" || chosen?.collegeId === "platform") ? "platform" : "college";
    const path =
      scope === "platform"
        ? `/user/v1/staff/${chosen?.principalId}/permissions`
        : `/user/v1/tenants/${chosen?.collegeId}/staff/${chosen?.principalId}/permissions`;
    const held = chosen && !chosen.root ? ((await gateway<{ permissions?: string[]; items?: string[] }>(path).catch(() => ({ permissions: [] })))?.permissions ?? []) : [];
    data = { groups: groupResources(catalogue), people, scope, chosen, held, viewerIsRoot, catalogueCount: catalogue.length };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Permissions" />
        <LoadError error={error} />
      </div>
    );
  }

  const { groups, people, scope, chosen, held, viewerIsRoot, catalogueCount } = data;
  const href = (principalId: string, collegeId: string, scopeKind = collegeId === "platform" ? "platform" : "college") =>
    `${basePath}?person=${principalId}&college=${collegeId}${scopeKind === "platform" ? "&scope=platform" : ""}`;
  const list = people.map((entry) => ({ ...entry, href: href(entry.principalId, entry.collegeId) }));
  const verbCount = groups.reduce((sum, group) => sum + group.resources.reduce((inner, resource) => inner + resource.verbs.length, 0), 0);

  const editorNote = chosen?.root
    ? { title: "Every permission, fixed.", text: "The root administrator holds every permission across every college. It cannot be edited or removed." }
    : chosen && chosen.collegeId === "platform" && !viewerIsRoot
      ? { title: "Managed by the root.", text: "Only the root administrator edits a super admin's permissions." }
      : null;

  return (
    // Fills the window on wide screens, so each column scrolls by itself and Save stays in view.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4 xl:-mb-12 xl:h-[calc(100%+4rem)]">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Permissions</h1>
        <p className="text-[13px] text-ink-muted">
          {people.length} {people.length === 1 ? "person" : "people"}, {verbCount || catalogueCount} permissions to grant. Grants add to what a role already allows.
        </p>
      </header>

      {people.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No staff yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">Create a staff account first, then come back to give them permissions.</p>
        </section>
      ) : (
        <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[18rem_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
          <PeopleList people={list} chosen={chosen} showCollege={platformView} />

          {!chosen ? (
            /* As tall as the list beside it: the prompt in the middle, how grants work along the foot. */
            <section aria-label="How grants work" className={cn(card, "flex flex-col overflow-hidden")}>
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">Choose a person.</h2>
                <p className="mt-2 max-w-[56ch] text-[14px] text-ink-muted">Pick someone from the list to see and change what they can do beyond their role.</p>
              </div>
              <dl className="grid gap-px border-t border-line bg-line md:grid-cols-3">
                {[
                  { term: "On top of the role", text: "A grant adds access. It never takes away what the role already allows." },
                  { term: "See comes along", text: "Giving Change or Delete also gives See, which they depend on." },
                  { term: platformView ? "One college or all" : "This college only", text: platformView ? "A grant applies to one college, or to every college when you choose that." : "A grant given here applies inside this college." },
                ].map((item) => (
                  <div key={item.term} className="bg-surface px-6 py-5">
                    <dt className="text-[13.5px] font-medium text-ink">{item.term}</dt>
                    <dd className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{item.text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <div className="flex min-h-0 min-w-0 flex-col gap-3">
              <section aria-label="Selected person" className={cn(card, "flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4")}>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">{chosen.name}</h2>
                  <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
                    {[...chosen.labels, ...(platformView ? [chosen.collegeName] : []), ...(chosen.root ? [] : [`${held.length} extra`])].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {platformView && chosen.collegeId !== "platform" && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-[12.5px] text-ink-muted">Grants apply to</span>
                    <div className="inline-flex rounded-[8px] border border-line bg-canvas p-0.5 text-[13px]" role="group" aria-label="Where these apply">
                      {(["college", "platform"] as const).map((kind) => (
                        <Link
                          key={kind}
                          href={href(chosen.principalId, chosen.collegeId, kind)}
                          aria-current={scope === kind ? "true" : undefined}
                          className={cn("rounded-[6px] border px-3 py-1.5 transition-colors", scope === kind ? "border-neon/40 bg-neon/10 font-medium text-ink" : "border-transparent text-ink-muted hover:text-ink")}
                        >
                          {kind === "college" ? "This college" : "Every college"}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {editorNote ? (
                <section aria-label="Permission editor" className={cn(card, "px-6 py-8")}>
                  <h3 className="flex items-center gap-3 font-[family-name:var(--font-display-serif)] text-[2rem] leading-tight text-ink">
                    <Lock aria-hidden className="size-6 text-ink-subtle" />
                    {editorNote.title}
                  </h3>
                  <p className="mt-2 max-w-[60ch] text-[14px] text-ink-muted">{editorNote.text}</p>
                </section>
              ) : (
                <PermissionEditor
                  key={`${chosen.collegeId}-${chosen.principalId}-${scope}`}
                  groups={groups}
                  initial={held}
                  canGrantPlatformOnly={platformView}
                  onSave={async (permissions) => {
                    "use server";
                    return savePermissions(chosen.principalId, scope, permissions, basePath);
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
