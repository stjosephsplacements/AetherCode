import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Field, Select, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { paginate } from "@/lib/paginate";
import { departmentLabel, listBatches, listDepartments } from "@/lib/server/directory";
import { collegeFor, requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { AddDialog } from "../add-dialog";
import { createBatch, deleteBatch, updateBatch } from "../actions";

export const metadata: Metadata = { title: "Batches" };

const BASE = "/staff/departments/batches";

export default async function BatchesPage({ searchParams }: { searchParams: Promise<{ department?: string; bp?: string }> }) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");
  const collegeId = collegeFor(staff);
  const { department: departmentParam, bp } = await searchParams;

  let data;
  try {
    const [departments, batches] = await Promise.all([listDepartments(collegeId), listBatches(collegeId)]);
    data = {
      departments: departments.filter((department) => department.department_type === "college"),
      batches,
    };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Batches" />
        <LoadError error={error} />
      </div>
    );
  }

  const { departments, batches } = data;
  const byId = new Map(departments.map((department) => [department.id, department]));
  const selected = (departmentParam && byId.get(departmentParam)) || null;
  // With no department chosen, every academic department's batches are listed.
  const academic = batches.filter((batch) => byId.has(batch.department_id));
  const scoped = selected ? academic.filter((batch) => batch.department_id === selected.id) : academic;
  const paged = paginate(scoped, bp);
  const countIn = (departmentId: string) => academic.filter((batch) => batch.department_id === departmentId).length;
  const figures = [
    { label: selected ? `Batches in ${selected.code}` : "Batches", value: scoped.length },
    { label: "Academic years", value: new Set(scoped.map((batch) => batch.academic_year)).size },
    { label: "Departments without a batch", value: departments.filter((department) => countIn(department.id) === 0).length },
  ];
  const filters = [
    { key: "all", label: "All departments", title: "All departments", count: academic.length, href: BASE, active: !selected },
    ...departments.map((department) => ({
      key: department.id,
      label: department.code,
      title: department.name,
      count: countIn(department.id),
      href: `${BASE}?department=${department.id}`,
      active: selected?.id === department.id,
    })),
  ];

  const addBatch = (
    <AddDialog
      label="Add batch"
      title="New batch"
      description={selected ? `Students enrol into a batch under ${selected.name}.` : "Students enrol into a batch under a department."}
      submitLabel="Create batch"
      action={createBatch}
      disabledReason={departments.length === 0 ? "Add a department first" : undefined}
    >
      {selected ? (
        <input type="hidden" name="department_id" value={`${collegeId}:${selected.id}`} />
      ) : (
        <Field label="Department" htmlFor="batch-department">
          <Select id="batch-department" name="department_id" required>
            {departments.map((department) => (
              <option key={department.id} value={`${collegeId}:${department.id}`}>
                {departmentLabel(department)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Name" htmlFor="batch-name">
        <TextInput id="batch-name" name="name" required placeholder={selected ? `${selected.code} A` : "CSE A"} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code" htmlFor="batch-code">
          <TextInput id="batch-code" name="code" required placeholder={selected ? `${selected.code}-A` : "CSE-A"} />
        </Field>
        <Field label="Academic year" htmlFor="batch-year">
          <TextInput id="batch-year" name="academic_year" required placeholder="2026-2027" pattern="\d{4}-\d{4}" />
        </Field>
      </div>
    </AddDialog>
  );

  return (
    // Edge to edge, like the admin pages; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Batches</h1>
          <p className="text-[13px] text-ink-muted">The groups students enrol into, one department and year at a time.</p>
        </div>
        {departments.length > 0 && addBatch}
      </header>

      {departments.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No departments yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            Create a department first, then come back to add batches.{" "}
            <Link href="/staff/departments" className="font-medium text-brand hover:underline">
              Open departments
            </Link>
          </p>
        </section>
      ) : (
        <>
          <dl className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
            {figures.map((figure) => (
              <div key={figure.label} className="flex flex-1 basis-40 flex-col-reverse justify-end bg-surface px-6 py-4">
                <dt className="mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
                <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
              </div>
            ))}
          </dl>

          <section aria-label="Batches" className={cn(card, "overflow-hidden")}>
            <nav aria-label="Department" className="flex flex-wrap gap-2 px-6 py-4">
              {filters.map((filter) => (
                <Link
                  key={filter.key}
                  href={filter.href}
                  title={filter.title}
                  aria-current={filter.active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[13px] transition-colors",
                    filter.active ? "border-neon/40 bg-neon/10 font-medium text-ink" : "border-line-strong text-ink-muted hover:bg-hover hover:text-ink",
                  )}
                >
                  {filter.label}
                  <span className="text-[12px] tabular-nums text-ink-subtle">{filter.count}</span>
                </Link>
              ))}
            </nav>

            {scoped.length === 0 ? (
              <div className="border-t border-line px-6 py-12 text-center">
                <h2 className="font-[family-name:var(--font-display-serif)] text-[2rem] leading-tight text-ink">No batches yet.</h2>
                <p className="mt-2 text-[14px] text-ink-muted">Create a batch so students have somewhere to enrol{selected ? ` under ${selected.name}` : ""}.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {paged.rows.map((batch) => {
                  const department = byId.get(batch.department_id)!;
                  return (
                    <li key={batch.id} className="grid items-center gap-x-6 gap-y-3 px-6 py-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_8rem_13rem]">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-semibold text-ink" title={batch.name}>
                            {batch.name}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[12px] text-ink-subtle">{batch.code}</p>
                        </div>
                      </div>
                      <p className="truncate text-[13px] text-ink-muted" title={department.name}>
                        {department.name}
                      </p>
                      <p className="text-[13px] tabular-nums text-ink-muted">{batch.academic_year}</p>
                      <div className="flex flex-wrap items-center gap-1 lg:justify-end">
                        <EditDialog
                          title={`Edit ${batch.name}`}
                          fields={[
                            { name: "name", label: "Name", value: batch.name },
                            { name: "code", label: "Code", value: batch.code },
                            { name: "academic_year", label: "Academic year", value: batch.academic_year, hint: "Like 2026-2030." },
                          ]}
                          onSave={async (changes) => {
                            "use server";
                            return updateBatch(collegeId, batch.id, changes);
                          }}
                        />
                        <ConfirmDelete
                          title={`Delete ${batch.name}?`}
                          description="A batch that still has students cannot be deleted: move them first."
                          onConfirm={async (reason) => {
                            "use server";
                            return deleteBatch(collegeId, batch.id, reason);
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {paged.pages > 1 && (
              <div className="border-t border-line px-6 py-3.5 [&>nav]:mt-0">
                <Pager meta={paged} param="bp" noun="batches" />
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
