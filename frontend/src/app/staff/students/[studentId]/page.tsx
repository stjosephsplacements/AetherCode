import { Blank, Block } from "@/app/staff/exams/[examId]/exam-blocks";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { EditDialog } from "@/components/staff/edit-dialog";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Badge } from "@/components/ui/card";
import type { AccountSummary, ProfileLink, Student } from "@/lib/api-types";
import { listDepartments, departmentLabel } from "@/lib/server/directory";
import { communityList } from "@/lib/server/community";
import { describeAccounts } from "@/lib/server/people";
import { platformStats } from "@/lib/server/platforms";
import { gateway } from "@/lib/server/gateway";
import { collegeFor, requireStaff } from "@/lib/server/staff";
import { ActionForm, Field, TextInput } from "@/components/staff/form";
import { deleteStudent, updateStudent } from "../actions";
import { StudentActions } from "../panels";
import { issueTalentCard } from "./talent-card-actions";

export const metadata: Metadata = { title: "Student profile" };

export default async function StudentDetailPage({ params }: { params: Promise<{ studentId: string }> }) {
  const staff = await requireStaff();
  const collegeId = collegeFor(staff);
  if (!staff.canManageAccounts) redirect("/staff");
  const { studentId } = await params;

  let data;
  try {
    const [departments, student] = await Promise.all([
      listDepartments(collegeId),
      gateway<Student>(`/user/v1/tenants/${collegeId}/students/${studentId}`).catch(() => null),
    ]);

    const [accountMap, links] = student
      ? await Promise.all([
          describeAccounts(collegeId, [student.principal_id]).catch(() => new Map<string, AccountSummary>()),
          communityList<ProfileLink>(collegeId, "profile-links").catch(() => [] as ProfileLink[]),
        ])
      : [new Map<string, AccountSummary>(), [] as ProfileLink[]];
    const stats = await platformStats(links.filter((link) => link.handle));

    data = { student, account: student ? accountMap.get(student.principal_id) : undefined, departments, stats };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Student Profile" />
        <LoadError error={error} />
      </div>
    );
  }

  // notFound() throws a route-control error, so it must run outside the try.
  if (!data.student) notFound();
  const { student, account, departments, stats } = data;
  const deptMap = new Map(departments.map((d) => [d.id, departmentLabel(d)]));
  const dept = deptMap.get(student.college_department_id || "") || "General Engineering";

  return (
    <div className="animate-enter flex flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href="/staff/students" className="text-[12.5px] font-medium text-ink-muted transition-colors hover:text-ink">
            Students
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere]">{account?.display_name || student.enrollment_number}</h1>
            <Badge tone={student.status === "active" ? "success" : "danger"}>{student.status}</Badge>
          </div>
          <p className="text-[13px] text-ink-muted">
            {student.enrollment_number}, {dept}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EditDialog
            title="Edit student"
            description="Name and email belong to the account. The roll number must be unique in this college."
            fields={[{ name: "enrollment_number", label: "Roll number", value: student.enrollment_number }]}
            onSave={async (changes) => {
              "use server";
              return updateStudent(collegeId, student.id, changes);
            }}
          />
          <ConfirmDelete
            title={`Delete ${student.enrollment_number}?`}
            description="The student record is removed. To stop someone signing in without losing anything, turn their account off instead."
            confirmText={student.enrollment_number}
            redirectTo="/staff/students"
            onConfirm={async (reason) => {
              "use server";
              return deleteStudent(collegeId, student.id, reason);
            }}
          />
        </div>
      </header>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <Block
            title="Account"
            note="Reset the password or turn sign-in on and off."
            actions={<StudentActions principalId={student.principal_id} username={account?.username || student.enrollment_number} collegeId={collegeId} status={account?.status ?? student.status} />}
          >
            <dl className="divide-y divide-line border-t border-line">
              {[
                ["Username", account?.username || student.enrollment_number],
                ["Email", account?.email || "Not specified"],
                ["Roll number", student.enrollment_number],
                ["Department", dept],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 px-6 py-3">
                  <dt className="text-[12.5px] text-ink-muted">{label}</dt>
                  <dd className="text-sm text-ink [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          </Block>

          <Block title="Coding profiles" note="External platforms the student has linked.">
            {stats.length === 0 ? (
              <Blank title="Nothing linked yet." className="border-t border-line">
                Students link their handles from their own profile.
              </Blank>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {stats.map((stat) => (
                  <li key={stat.platform} className="px-6 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold capitalize text-ink">{stat.platform}</span>
                      <a href={stat.url} target="_blank" rel="noopener noreferrer" className="truncate text-[12.5px] text-ink underline underline-offset-4">
                        {stat.handle}
                      </a>
                    </div>
                    <p className="mt-1 text-[12px] text-ink-muted">{stat.lines && stat.lines.length > 0 ? stat.lines.join(", ") : "Profile linked"}</p>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </div>

        <Block title="Talent card" note="Issue a signed card a recruiter can verify online. Needs permission to see student personal data.">
          <div className="border-t border-line px-6 py-5">
            <ActionForm action={issueTalentCard} submitLabel="Issue talent card">
              <input type="hidden" name="student_id" value={studentId} />
              <div className="grid gap-3">
                <Field label="Display name" htmlFor="tc-name">
                  <TextInput id="tc-name" name="display_name" defaultValue={account?.display_name ?? ""} />
                </Field>
                <Field label="Roll number" htmlFor="tc-roll">
                  <TextInput id="tc-roll" name="roll_number" defaultValue={student.enrollment_number} />
                </Field>
                <Field label="College" htmlFor="tc-college">
                  <TextInput id="tc-college" name="college" defaultValue={staff.tenants.find((college) => college.id === collegeId)?.display_name ?? ""} />
                </Field>
                <Field label="Department" htmlFor="tc-dept">
                  <TextInput id="tc-dept" name="department" defaultValue={dept} />
                </Field>
              </div>
            </ActionForm>
          </div>
        </Block>
      </div>
    </div>
  );
}
