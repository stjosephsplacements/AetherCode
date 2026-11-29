import { ArrowRight } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Field, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { paginate } from "@/lib/paginate";
import { inColleges } from "@/lib/server/colleges";
import { listBatches, listDepartments } from "@/lib/server/directory";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { AddDialog } from "./add-dialog";
import { createDepartment, deleteDepartment, updateDepartment } from "./actions";

export const metadata: Metadata = { title: "Departments" };

/** Batch codes shown on a row before the rest are counted. */
const SHOWN_BATCHES = 4;

export default async function OrganisationPage({ searchParams }: { searchParams: Promise<{ dp?: string }> }) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");
  let data;
  try {
    const query = await searchParams;
    const perCollege = await inColleges(collegesFor(staff), async (collegeId) => ({ departments: await listDepartments(collegeId), batches: await listBatches(collegeId) }));
    data = {
      departments: perCollege.flatMap(({ college, value }) =>
        (value?.departments ?? []).filter((department) => department.department_type === "college").map((department) => ({ ...department, collegeId: college.id })),
      ),
      batches: perCollege.flatMap(({ value }) => value?.batches ?? []),
      unreachable: perCollege.some((entry) => entry.failed),
      query,
    };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Departments" />
        <LoadError error={error} />
      </div>
    );
  }
  const { departments, batches, unreachable, query } = data;
  const pagedDepartments = paginate(departments, query.dp);
  const batchesIn = (departmentId: string) => batches.filter((batch) => batch.department_id === departmentId);
  const emptyDepartments = departments.filter((department) => batchesIn(department.id).length === 0).length;
  const figures = [
    { label: "Departments", value: departments.length },
    { label: "Batches", value: batches.length },
    { label: "Departments without a batch", value: emptyDepartments },
    { label: "Academic years", value: new Set(batches.map((batch) => batch.academic_year)).size },
  ];

  const addDepartment = (
    <AddDialog label="Add department" title="New department" description="Students and batches are filed under it." submitLabel="Create department" action={createDepartment}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Code" htmlFor="department-code">
          <TextInput id="department-code" name="code" required maxLength={32} placeholder="CSE" />
        </Field>
        <Field label="Name" htmlFor="department-name" className="sm:col-span-2">
          <TextInput id="department-name" name="name" required placeholder="Computer Science" />
        </Field>
      </div>
    </AddDialog>
  );

  return (
    // Edge to edge, like the admin pages; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Departments</h1>
          <p className="text-[13px] text-ink-muted">The college&apos;s academic departments. Each one holds its batches.</p>
        </div>
        {addDepartment}
      </header>

      {unreachable && (
        <p role="alert" className={cn(card, "px-6 py-3.5 text-[13.5px] text-warning")}>
          The departments could not be loaded. Reload the page.
        </p>
      )}

      <dl className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-1 basis-40 flex-col-reverse justify-end bg-surface px-6 py-4">
            <dt className="mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
            <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
          </div>
        ))}
      </dl>

      {departments.length === 0 ? (
        !unreachable && (
          <section className={cn(card, "px-6 py-14 text-center")}>
            <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No departments yet.</h2>
            <p className="mt-2 text-[14px] text-ink-muted">Add the first academic department, then create its batches.</p>
          </section>
        )
      ) : (
        <section aria-label="Academic departments" className={cn(card, "overflow-hidden")}>
          <div className="flex flex-wrap items-baseline justify-between gap-3 px-6 py-5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{plural(departments.length, "department")}</h2>
            <Link href="/staff/departments/batches" className="text-[13px] font-medium text-brand hover:underline">
              All batches
            </Link>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {pagedDepartments.rows.map((department) => {
              const inside = batchesIn(department.id);
              return (
                <li key={department.id} className="grid items-center gap-x-6 gap-y-3 px-6 py-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_7rem_14rem]">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-semibold text-ink" title={department.name}>
                        {department.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[12px] text-ink-subtle">{department.code}</p>
                    </div>
                  </div>
                  {inside.length === 0 ? (
                    <p className="text-[12.5px] text-ink-subtle">No batches yet</p>
                  ) : (
                    <ul aria-label={`Batches of ${department.name}`} className="flex min-w-0 flex-wrap gap-1.5" title={inside.map((batch) => batch.code).join(", ")}>
                      {inside.slice(0, SHOWN_BATCHES).map((batch) => (
                        <li key={batch.id} className="max-w-[8rem] truncate rounded-pill border border-line-strong px-2 py-0.5 font-mono text-[11.5px] text-ink-muted">
                          {batch.code}
                        </li>
                      ))}
                      {inside.length > SHOWN_BATCHES && <li className="py-0.5 text-[12px] text-ink-subtle">+{inside.length - SHOWN_BATCHES}</li>}
                    </ul>
                  )}
                  <Link href={`/staff/departments/batches?department=${department.id}`} className="inline-flex items-center gap-1.5 justify-self-start text-[13px] font-medium tabular-nums text-brand hover:underline">
                    {inside.length} batch{inside.length === 1 ? "" : "es"}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                  <div className="flex flex-wrap items-center gap-1 lg:justify-end">
                    <EditDialog
                      title={`Edit ${department.name}`}
                      fields={[
                        { name: "name", label: "Name", value: department.name },
                        { name: "code", label: "Code", value: department.code, hint: "Unique within the college." },
                      ]}
                      onSave={async (changes) => {
                        "use server";
                        return updateDepartment(department.collegeId, department.id, changes);
                      }}
                    />
                    {inside.length > 0 ? (
                      <span className="whitespace-nowrap px-3 text-[12px] text-ink-subtle">Delete batches first</span>
                    ) : (
                      <ConfirmDelete
                        title={`Delete ${department.name}?`}
                        description="It has no batches. Students and staff already filed under it are not changed."
                        onConfirm={async (reason) => {
                          "use server";
                          return deleteDepartment(department.collegeId, department.id, reason);
                        }}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {pagedDepartments.pages > 1 && (
            <div className="border-t border-line px-6 py-3.5 [&>nav]:mt-0">
              <Pager meta={pagedDepartments} param="dp" noun="departments" />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
