import { Warning } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Field, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { paginate } from "@/lib/paginate";
import { listPlacement } from "@/lib/server/directory";
import { listPlacementOfficers } from "@/lib/server/placement-officers";
import { primaryPlacementOrganization } from "@/lib/server/placement-org";
import { requireAdmin } from "@/lib/server/staff";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AddDialog } from "../../../staff/departments/add-dialog";
import {
  createPlacementDepartment,
  createPlacementOrganization,
  deletePlacementOrganization,
  updatePlacementOrganization,
} from "../actions";

export const metadata: Metadata = { title: "Placement organisation" };

/** Create the sole placement org and its global tracks (ADR-0080 / ADR-0089). */
export default async function AdminPlacementDepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const staff = await requireAdmin();
  let data;
  // The officers are extra detail on each card: without them the page still works.
  let officers = null;
  try {
    [data, officers] = await Promise.all([listPlacement(), listPlacementOfficers(staff.tenants).catch(() => null)]);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Organisation and departments" />
        <LoadError error={error} />
      </div>
    );
  }

  const organization = primaryPlacementOrganization(data);
  const extras = data.organizations.slice(1);
  const departments = organization?.departments ?? [];
  const paged = paginate(departments, (await searchParams).page);

  const addDepartment = organization ? (
    <AddDialog
      label="Add department"
      title="New placement department"
      description="Available to every college as soon as it is created."
      submitLabel="Create department"
      action={createPlacementDepartment}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Code" htmlFor="placement-code">
          <TextInput id="placement-code" name="code" required placeholder="ELITE" />
        </Field>
        <Field label="Name" htmlFor="placement-name" className="sm:col-span-2">
          <TextInput id="placement-name" name="name" required placeholder="ELITE track" />
        </Field>
      </div>
    </AddDialog>
  ) : null;

  return (
    // Fills the work area edge to edge, like the Overview.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Organisation and departments</h1>
          <p className="text-[13px] text-ink-muted">One organisation for the platform. Every college enrols students under its departments.</p>
        </div>
        {data.readable && addDepartment}
      </header>

      {!data.readable ? (
        <section className={cn(card, "grid flex-1 place-items-center px-6 py-16 text-center text-[14px] text-ink-muted")}>Could not load placement organisations.</section>
      ) : !organization ? (
        <section aria-label="No organisation" className={cn(card, "grid flex-1 place-items-center px-6 py-16 text-center")}>
          <div className="flex flex-col items-center">
            <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">Create the organisation.</h2>
            <p className="mb-6 mt-2 max-w-[46ch] text-[14px] text-ink-muted">There is only one. Once it exists, add departments such as ELITE or HOPE under it.</p>
            <AddDialog
              label="Create organisation"
              title="Placement organisation"
              description="There is only one. Every college will use its departments."
              submitLabel="Create organisation"
              action={createPlacementOrganization}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Code" htmlFor="organization-code">
                  <TextInput id="organization-code" name="code" required placeholder="SJPTC" />
                </Field>
                <Field label="Legal name" htmlFor="organization-name" className="sm:col-span-2">
                  <TextInput id="organization-name" name="legal_name" required placeholder="St. Joseph's Placements and Training Cell" />
                </Field>
              </div>
            </AddDialog>
          </div>
        </section>
      ) : (
        <div className={cn("grid items-start gap-3", extras.length > 0 && "xl:grid-cols-[minmax(0,1fr)_22rem]")}>
          <div className="flex min-w-0 flex-col gap-3">
            <section aria-label="Organisation" className={cn(card, "flex flex-col gap-4 p-6 md:flex-row md:items-end md:justify-between")}>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-muted">
                  <span aria-hidden className={cn("size-2 rounded-full", organization.status === "active" ? "bg-success" : "bg-warning")} />
                  <span className="capitalize">{organization.status}</span>
                  <span aria-hidden>·</span>
                  <span className="font-mono text-[12px]">{organization.code}</span>
                  <span aria-hidden>·</span>
                  <span>{plural(departments.length, "department")}</span>
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display-serif)] text-[2.2rem] font-normal leading-[1.1] tracking-[-0.015em] text-ink [overflow-wrap:anywhere] sm:text-[2.8rem]">
                  {organization.legal_name}
                </h2>
              </div>
              <div className="shrink-0 self-start md:self-auto">
                <EditDialog
                  title={`Edit ${organization.legal_name}`}
                  fields={[{ name: "legal_name", label: "Legal name", value: organization.legal_name }]}
                  onSave={async (changes) => {
                    "use server";
                    return updatePlacementOrganization(organization.id, changes);
                  }}
                />
              </div>
            </section>

            <section aria-label="Departments" className={cn(card, "overflow-hidden")}>
              <div className="px-6 py-5">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Departments</h2>
                <p className="mt-1 text-[13px] text-ink-muted">Global tracks. Students from any college enrol under these.</p>
              </div>
              {departments.length === 0 ? (
                <p className="border-t border-line px-6 py-8 text-center text-[13.5px] text-ink-muted">No departments yet. Add tracks such as ELITE, HOPE or PEP.</p>
              ) : (
                <ul className="divide-y divide-line border-t border-line">
                  {paged.rows.map((department) => {
                    const assigned = officers?.filter((officer) => officer.scope_id === department.id || officer.scope_kind === "platform") ?? null;
                    return (
                      <li key={department.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4">
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[14.5px] font-semibold text-ink">{department.name}</h3>
                          <p className="mt-0.5 font-mono text-[12px] text-ink-subtle">{department.code}</p>
                        </div>
                        {assigned && (
                          <Link href="/admin/placement/officers" className={cn("text-[12.5px] hover:underline", assigned.length ? "text-ink-muted" : "text-warning")}>
                            {assigned.length ? assigned.map((officer) => officer.name).join(", ") : "No officer"}
                          </Link>
                        )}
                        <span className="flex items-center gap-2 text-[12.5px] capitalize text-ink-muted">
                          <span aria-hidden className={cn("size-2 rounded-full", department.status === "active" ? "bg-success" : "bg-warning")} />
                          {department.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {paged.pages > 1 && (
                <div className="border-t border-line px-6 pb-4">
                  <Pager meta={paged} noun="departments" />
                </div>
              )}
            </section>
          </div>

          {extras.length > 0 && (
            <section aria-label="Extra organisations" className={cn(card, "flex flex-col overflow-hidden")}>
              <div className="bg-warning-soft px-5 py-4">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <Warning aria-hidden weight="fill" className="size-4 shrink-0 text-warning" />
                  {plural(extras.length, "extra organisation")}
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">Only {organization.legal_name} is used here. Delete the others if they were created by mistake.</p>
              </div>
              {/* A long list scrolls in place, beside the organisation in use. */}
              <ul className="max-h-96 divide-y divide-line overflow-y-auto border-t border-line xl:max-h-[calc(100dvh-15rem)]">
                {extras.map((extra) => (
                  <li key={extra.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{extra.legal_name}</span>
                      <span className="mt-0.5 block truncate font-mono text-[11.5px] text-ink-subtle">
                        {extra.code} · {plural(extra.departments.length, "department")}
                      </span>
                    </span>
                    <ConfirmDelete
                      title={`Delete ${extra.legal_name}?`}
                      description="Its placement departments go with it. Students already placed through it keep their records."
                      confirmText={extra.code}
                      onConfirm={async (reason) => {
                        "use server";
                        return deletePlacementOrganization(extra.id, reason);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
