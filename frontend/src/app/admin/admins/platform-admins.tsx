import { Crown, Lock, ShieldCheck, UserGear } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { Field, Select } from "@/components/staff/form";
import type { SuperAdmin } from "@/lib/server/people";
import { cn } from "@/lib/utils";
import { makeSuperAdmin, removeSuperAdmin } from "../../staff/accounts/actions";
import { AddDialog } from "../../staff/departments/add-dialog";

/**
 * Platform administrators. The root administrator holds everything and is fixed.
 * A super admin the root adds holds every permission to begin with, and only the
 * root can narrow or remove them.
 */
export function PlatformAdmins({
  admins,
  candidates,
  viewerIsRoot,
}: {
  admins: SuperAdmin[];
  candidates: { id: string; label: string }[];
  viewerIsRoot: boolean;
}) {
  const pickable = candidates.filter((candidate) => !admins.some((admin) => admin.principalId === candidate.id));

  const addAdmin =
    viewerIsRoot ? (
      <AddDialog
        label="Add super admin"
        title="Add a super admin"
        description="They start with every permission. Narrow them on the Permissions page."
        submitLabel="Make super admin"
        action={makeSuperAdmin}
        disabledReason={pickable.length === 0 ? "Add a staff account first" : undefined}
      >
        <Field label="Staff member" htmlFor="super-admin-person" hint={`${pickable.length} can be made a super admin.`}>
          <Select id="super-admin-person" name="principal_id" required>
            {pickable.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.label}
              </option>
            ))}
          </Select>
        </Field>
      </AddDialog>
    ) : null;

  const rootCount = admins.filter((admin) => admin.root).length;
  const figures = [
    { label: "Administrators", value: admins.length },
    { label: "Root", value: rootCount },
    { label: "Super admins", value: admins.length - rootCount },
    { label: "Staff who can be added", value: pickable.length },
  ];
  const roles = [
    { name: "Root", Icon: Crown, text: "Holds every permission. It cannot be edited or removed, and only it can add, narrow or remove super admins." },
    { name: "Super admin", Icon: ShieldCheck, text: "A staff member given platform-wide access. Starts with every permission until the root narrows it." },
  ];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Administrators</h1>
          <p className="text-[13px] text-ink-muted">Who runs the platform, across every college.</p>
        </div>
        {addAdmin}
      </header>

      <dl className={cn(card, "grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4")}>
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col-reverse justify-end bg-surface px-6 py-4">
            <dt className="mt-1.5 text-[12.5px] text-ink-subtle">{figure.label}</dt>
            <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Platform administrators" className={cn(card, "overflow-hidden")}>
          <h2 className="px-6 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">{plural(admins.length, "administrator")}</h2>
          {admins.length === 0 ? (
            <p className="border-t border-line px-6 py-10 text-center text-[13.5px] text-ink-muted">No platform administrators yet.</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {admins.map((admin) => (
                <li key={admin.assignmentId} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-ink">
                      <span className="truncate">{admin.name}</span>
                      <span className={cn("inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-[11.5px] font-medium", admin.root ? "border-neon/40 bg-neon/10 text-neon-text" : "border-line-strong text-ink-muted")}>
                        {admin.root ? <Crown aria-hidden className="size-3" /> : <ShieldCheck aria-hidden className="size-3" />}
                        {admin.root ? "Root" : "Super admin"}
                      </span>
                    </p>
                    {admin.username && <p className="mt-0.5 truncate font-mono text-[12px] text-ink-subtle">@{admin.username}</p>}
                  </div>

                  {admin.root ? (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-subtle">
                      <Lock aria-hidden className="size-3.5" />
                      Fixed
                    </span>
                  ) : viewerIsRoot ? (
                    <div className="flex items-center gap-1">
                      <CollegeLink
                        href={`/admin/permissions?person=${admin.principalId}&college=platform&scope=platform`}
                        className="rounded-pill px-3 py-1.5 text-[13px] font-medium text-brand transition-colors hover:bg-hover"
                      >
                        Permissions
                      </CollegeLink>
                      <ConfirmDelete
                        title={`Remove ${admin.name} as super admin?`}
                        description="They keep their staff account but lose every platform-wide permission."
                        confirmText={admin.username || admin.name}
                        onConfirm={async () => {
                          "use server";
                          const form = new FormData();
                          form.set("role_assignment_id", admin.assignmentId);
                          return removeSuperAdmin({ error: null }, form);
                        }}
                      />
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-subtle">
                      <UserGear aria-hidden className="size-3.5" />
                      Managed by root
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside aria-label="Roles" className={cn(card, "overflow-hidden")}>
          <h2 className="px-5 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">What each role can do</h2>
          <dl className="divide-y divide-line border-t border-line">
            {roles.map(({ name, Icon, text }) => (
              <div key={name} className="px-5 py-4">
                <dt className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
                  <Icon aria-hidden className="size-4 text-neon-text" />
                  {name}
                </dt>
                <dd className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{text}</dd>
              </div>
            ))}
          </dl>
          <Link href="/admin/permissions" className="block border-t border-line px-5 py-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-hover">
            Open permissions
          </Link>
        </aside>
      </div>
    </div>
  );
}
