import { ArrowRight, Check, Plus } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Field, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { COLLEGE_PARTS, type CollegePart, doneParts } from "@/lib/admin-setup";
import type { Tenant } from "@/lib/api-types";
import { collegeHref } from "@/lib/links";
import { paginate } from "@/lib/paginate";
import { inColleges } from "@/lib/server/colleges";
import { listBatches, listDepartments } from "@/lib/server/directory";
import { fetchAllPages } from "@/lib/server/fetch-all";
import { collegeReadiness } from "@/lib/server/readiness";
import { requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { AddDialog } from "../../staff/departments/add-dialog";
import { createCollege, deleteCollege, updateCollege } from "./actions";

export const metadata: Metadata = { title: "Colleges" };

const PART_PAGES = Object.fromEntries(COLLEGE_PARTS.map((part) => [part.key, part.page])) as Record<CollegePart["key"], string>;

export default async function CollegesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const staff = await requireStaff();
  if (!staff.isPlatformAdmin) redirect("/staff");
  let tenants: Tenant[];
  try {
    tenants = await fetchAllPages<Tenant>("/tenant/v1/tenants");
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Colleges" />
        <LoadError error={error} />
      </div>
    );
  }
  const counts = new Map(
    (
      await inColleges(
        tenants.map((tenant) => ({ id: tenant.id, name: tenant.display_name })),
        async (id) => ({
          departments: (await listDepartments(id)).filter((department) => department.department_type === "college").length,
          batches: (await listBatches(id)).length,
        }),
      )
    ).map(({ college, value }) => [college.id, value]),
  );
  const paged = paginate(tenants, (await searchParams).page);
  const readiness = new Map((await collegeReadiness(paged.rows)).map((college) => [college.id, college]));
  const active = tenants.filter((tenant) => tenant.status === "active").length;
  // A college that did not answer is left out of the totals, and its card shows a dash.
  const answered = [...counts.values()].flatMap((value) => (value ? [value] : []));
  const figures = [
    { label: "Colleges", value: tenants.length },
    { label: "Active", value: active },
    { label: "Departments", value: answered.length ? answered.reduce((sum, value) => sum + value.departments, 0) : "–" },
    { label: "Batches", value: answered.length ? answered.reduce((sum, value) => sum + value.batches, 0) : "–" },
  ];

  const addCollege = (
    <AddDialog
      label="Add college"
      title="New college"
      description="Departments, batches, staff and students are filed under it."
      submitLabel="Create college"
      action={createCollege}
    >
      <Field label="Display name" hint="Shown across the console and to students." htmlFor="college-display">
        <TextInput id="college-display" name="display_name" maxLength={255} required placeholder="St. Joseph's College of Engineering" />
      </Field>
      <Field label="Legal name" hint="The registered name, as on official documents." htmlFor="college-legal">
        <TextInput id="college-legal" name="legal_name" maxLength={255} required placeholder="St. Joseph's College of Engineering" />
      </Field>
      <Field label="Short name" hint="Lowercase letters, digits and dashes. It cannot be changed later." htmlFor="college-slug">
        <TextInput id="college-slug" name="slug" pattern="[a-z0-9][a-z0-9-]{1,62}" maxLength={63} required placeholder="sjce" autoCapitalize="none" spellCheck={false} />
      </Field>
    </AddDialog>
  );

  return (
    // Fills the work area edge to edge, like the Overview: the cards take the spare height.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Colleges</h1>
          <p className="text-[13px] text-ink-muted">Open a workspace to manage a college.</p>
        </div>
        {tenants.length > 0 && addCollege}
      </header>

      {tenants.length === 0 ? (
        <section aria-label="No colleges" className={cn(card, "grid flex-1 place-items-center px-6 py-16 text-center")}>
          <div className="flex flex-col items-center">
            <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">Add your first college.</h2>
            <p className="mb-6 mt-2 max-w-[46ch] text-[14px] text-ink-muted">Departments, students and exams are all filed under a college.</p>
            {addCollege}
          </div>
        </section>
      ) : (
        <>
          <dl className={cn(card, "grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4")}>
            {figures.map((figure) => (
              <div key={figure.label} className="flex flex-col-reverse bg-surface px-6 py-4">
                <dt className="mt-1.5 text-[12.5px] text-ink-subtle">{figure.label}</dt>
                <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
              </div>
            ))}
          </dl>

          <ul aria-label="College directory" className="grid flex-1 auto-rows-fr gap-3 lg:grid-cols-2">
            {paged.rows.map((tenant) => {
              const count = counts.get(tenant.id);
              const ready = readiness.get(tenant.id);
              const done = ready ? doneParts(ready) : 0;
              const cells = [
                { key: "departments", label: "Departments", value: count?.departments },
                { key: "batches", label: "Batches", value: count?.batches },
                { key: "students", label: "Students" },
                { key: "exams", label: "Exams" },
              ] as const;
              return (
                <li key={tenant.id} className={cn(card, "flex flex-col overflow-hidden")}>
                  <div className="flex items-start gap-4 p-5">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[18px] font-semibold tracking-[-0.015em] text-ink">
                        <CollegeLink href={collegeHref("/staff", tenant.id)} className="hover:text-brand">
                          {tenant.display_name}
                        </CollegeLink>
                      </h2>
                      <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
                        {tenant.legal_name === tenant.display_name ? "" : `${tenant.legal_name} · `}
                        <span className="font-mono text-[12px]">{tenant.slug}</span>
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-2 text-[12.5px] capitalize text-ink-muted">
                      <span aria-hidden className={cn("size-2 rounded-full", tenant.status === "active" ? "bg-success" : "bg-warning")} />
                      {tenant.status}
                    </span>
                  </div>

                  <ul className="grid flex-1 grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
                    {cells.map((cell) => {
                      const state = ready?.parts[cell.key] ?? null;
                      return (
                        <li key={cell.key} className="bg-surface">
                          <CollegeLink href={collegeHref(PART_PAGES[cell.key], tenant.id)} className="flex h-full flex-col justify-end gap-2 px-5 py-3 transition-colors hover:bg-hover">
                            {"value" in cell ? (
                              <span className="text-[1.6rem] font-medium leading-none tabular-nums text-ink">{cell.value ?? "–"}</span>
                            ) : state ? (
                              <span className="flex h-[1.6rem] items-center gap-1.5 text-[13px] font-medium text-neon-text">
                                <Check aria-hidden weight="bold" className="size-4" />
                                Added
                              </span>
                            ) : state === false ? (
                              <span className="flex h-[1.6rem] items-center gap-1.5 text-[13px] text-ink-muted">
                                <Plus aria-hidden className="size-4" />
                                Add
                              </span>
                            ) : (
                              <span className="text-[1.6rem] leading-none text-ink-subtle">–</span>
                            )}
                            <span className="text-[12.5px] text-ink-subtle">{cell.label}</span>
                          </CollegeLink>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="px-5 pt-4">
                    <div className="flex gap-1" role="img" aria-label={`${done} of ${COLLEGE_PARTS.length} setup parts added`}>
                      {COLLEGE_PARTS.map((part) => (
                        <span key={part.key} className={cn("h-1 flex-1 rounded-pill", ready?.parts[part.key] ? "bg-neon" : "bg-line-strong")} />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 px-5 py-4">
                    <CollegeLink
                      href={collegeHref("/staff", tenant.id)}
                      className="inline-flex h-9 items-center gap-2 rounded-control bg-ink px-3.5 text-[13px] font-medium text-canvas transition-opacity hover:opacity-85"
                    >
                      Open workspace
                      <ArrowRight aria-hidden className="size-3.5" />
                    </CollegeLink>
                    <div className="ml-auto flex items-center gap-0.5">
                  <EditDialog
                    title={`Edit ${tenant.display_name}`}
                    description="Only changed fields are saved."
                    fields={[
                      { name: "display_name", label: "Display name", value: tenant.display_name },
                      { name: "legal_name", label: "Legal name", value: tenant.legal_name },
                    ]}
                    onSave={async (changes) => {
                      "use server";
                      return updateCollege(tenant.id, changes);
                    }}
                  />
                  <ConfirmDelete
                    title={`Delete ${tenant.display_name}?`}
                    description="The college and everything filed under it stop appearing. Its students can no longer sign in. This is for a college that should not exist; turn accounts off to pause one."
                    confirmText={tenant.slug}
                    onConfirm={async (reason) => {
                      "use server";
                      return deleteCollege(tenant.id, reason);
                    }}
                  />
                    </div>
                  </div>
                </li>
              );
            })}
            {/* An odd count leaves a hole in the two-column grid; adding the next college fills it. */}
            {paged.rows.length % 2 === 1 && (
              <li className="grid place-items-center rounded-panel border border-dashed border-line-strong px-6 py-10 text-center">
                <div className="flex flex-col items-center">
                  <h2 className="font-[family-name:var(--font-display-serif)] text-[1.9rem] leading-tight text-ink">Add another college.</h2>
                  <p className="mb-5 mt-2 max-w-[40ch] text-[13.5px] text-ink-muted">It gets its own departments, students, exams and branding.</p>
                  {addCollege}
                </div>
              </li>
            )}
          </ul>
          <Pager meta={paged} noun="colleges" />
        </>
      )}
    </div>
  );
}
