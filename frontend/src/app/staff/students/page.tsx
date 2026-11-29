import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { card } from "@/app/admin/_dashboard/blocks";
import { LoadError } from "@/components/staff/page-header";
import { inColleges } from "@/lib/server/colleges";
import { departmentLabel, listBatches, listDepartments, listPlacement } from "@/lib/server/directory";
import { describeAccounts } from "@/lib/server/people";
import { placementDepartmentOptions } from "@/lib/server/placement-org";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { listRoster } from "@/lib/server/students";
import { cn } from "@/lib/utils";
import { EnrolDialog, ImportDialog } from "./panels";
import { Roster, type StudentRow } from "./roster";
import { RosterSkeleton } from "./skeleton";

export const metadata: Metadata = { title: "Students" };

/** When this request is being drawn; the roster counts "an hour ago" from it. */
const requestTime = () => Date.now();

export default async function StudentsPage() {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");
  return (
    // Edge to edge, like the admin pages; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 sm:-mx-4">
      <Suspense fallback={<RosterSkeleton />}>
        <StudentsContent staff={staff} />
      </Suspense>
    </div>
  );
}

async function StudentsContent({ staff }: { staff: Awaited<ReturnType<typeof requireStaff>> }) {
  let data;
  try {
    const colleges = collegesFor(staff);
    const [perCollege, placement] = await Promise.all([
      inColleges(colleges, async (collegeId) => {
        const [batches, departments] = await Promise.all([listBatches(collegeId), listDepartments(collegeId)]);
        const students = await listRoster(collegeId, batches.map((batch) => batch.id));
        const people = await describeAccounts(collegeId, students.flatMap((student) => [student.principal_id, ...student.mentor_principal_ids])).catch(() => new Map());
        return { batches, departments, students, people };
      }),
      listPlacement(),
    ]);
    data = { perCollege, placement, renderedAt: requestTime() };
  } catch (error) {
    return <LoadError error={error} />;
  }
  const { perCollege, placement, renderedAt } = data;
  const placements = placementDepartmentOptions(placement);
  const placementName = new Map(placements.map((option) => [option.id, option.label]));
  const batches = perCollege.flatMap(({ college, value }) => (value?.batches ?? []).map((batch) => ({ ...batch, collegeName: college.name })));
  const departments = perCollege.flatMap(({ value }) => value?.departments ?? []);
  const unreachable = perCollege.filter((entry) => entry.failed).map((entry) => entry.college.name);

  const rows: StudentRow[] = perCollege.flatMap(({ college, value }) => {
    if (!value) return [];
    const departmentOf = new Map(value.departments.map((department) => [department.id, departmentLabel(department)]));
    const batchOf = new Map(value.batches.map((batch) => [batch.id, batch]));
    return value.students.map((student) => {
      const person = value.people.get(student.principal_id);
      const batch = batchOf.get(student.batch_id ?? "");
      const mentors = student.mentor_principal_ids.map((id) => value.people.get(id)?.display_name).filter((name): name is string => Boolean(name));
      return {
        id: student.id,
        principalId: student.principal_id,
        tenantId: student.tenant_id,
        college: college.name,
        roll: student.enrollment_number,
        name: person?.display_name ?? student.profile_name ?? "",
        email: person?.email ?? "",
        phone: person?.phone ?? "",
        joinedAt: person?.created_at ?? "",
        lastSignIn: person?.last_authenticated_at ?? "",
        passwordState: person?.password_state ?? "",
        username: person?.username ?? student.enrollment_number.toLowerCase(),
        status: student.status,
        batchId: student.batch_id ?? "",
        batch: batch ? `${batch.name} (${batch.academic_year})` : "No batch",
        department: departmentOf.get(student.college_department_id ?? batch?.department_id ?? "") ?? "",
        mentors: mentors.join(", "),
        placementId: student.placement_department_id ?? "",
        placement: placementName.get(student.placement_department_id ?? "") ?? "Not visible to your role",
      };
    });
  });

  // placement_department_id is now optional — never block enrolment on missing placements
  const why = undefined;

  const dialogs = batches.length > 0 && (
    <>
      <ImportDialog batches={batches} placements={placements} departments={departments} disabledReason={why} />
      <EnrolDialog batches={batches} placements={placements} departments={departments} disabledReason={why} />
    </>
  );

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Students</h1>
          <p className="text-[13px] text-ink-muted">Enrol one by one or import a spreadsheet, and look after their accounts.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">{dialogs}</div>
      </header>
      {unreachable.length > 0 && (
        <p role="alert" className={cn(card, "px-6 py-3.5 text-[13.5px] text-warning")}>
          Some students could not be loaded. Reload the page.
        </p>
      )}
      {batches.length === 0 ? (
        <section className={cn(card, "px-6 py-14 text-center")}>
          <h2 className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">No batches yet.</h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            Students belong to a batch. Create one in{" "}
            <Link href="/staff/departments/batches" className="font-medium text-brand hover:underline">
              Batches
            </Link>{" "}
            first, then come back to import them.
          </p>
        </section>
      ) : (
        <Roster rows={rows} several={false} renderedAt={renderedAt} />
      )}
    </div>
  );
}
