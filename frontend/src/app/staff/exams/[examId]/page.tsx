import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { plural } from "@/app/admin/_dashboard/blocks";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { ActionForm, Field, Select, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader, Table } from "@/components/staff/page-header";
import { Button } from "@/components/ui/button";
import { fieldStyles } from "@/components/ui/dialog";
import type { ExamVersionContent, Page, QuestionDetail, QuestionVersion, SebPolicy } from "@/lib/api-types";
import { assignmentTargets } from "@/lib/server/assignment-targets";
import { latestVersion } from "@/lib/server/exams";
import { fetchAllPages } from "@/lib/server/fetch-all";
import { GatewayError, gateway } from "@/lib/server/gateway";
import { clientIP } from "@/lib/server/request";
import { requireCollege } from "@/lib/server/staff";
import { cn, formatDuration, formatScoreText, formatWindow, isoToCollegeTime } from "@/lib/utils";
import { deleteExam, duplicateExam, regradeItem, tryExam } from "../actions";
import { type SetupStep, SetupSteps } from "../setup-steps";
import { AssignDialog } from "./assign-dialog";
import { ExamContents } from "./contents";
import { DetailsStep } from "./details-step";
import { Block, ExamHeader, Figures, examWrap, hasClosed } from "./exam-blocks";
import { FormDialog } from "./form-dialog";
import { Lockdown } from "./lockdown";
import { MoveWindow } from "./move-window";
import { QuestionsStep } from "./questions-step";
import { ReviewStep } from "./review-step";
import { StudentsStep } from "./students-step";

export const metadata: Metadata = { title: "Exam" };

const TARGET_LABEL = { batch: "Batch", department: "College department", placement_department: "Placement department", student: "Student" };

async function sebPolicy(tenantId: string, examId: string): Promise<SebPolicy | null> {
  try {
    return await gateway<SebPolicy>(`/seb/v1/tenants/${tenantId}/exams/${examId}/seb-policy`);
  } catch (error) {
    if (error instanceof GatewayError && error.status === 404) return null;
    throw error;
  }
}

export default async function ExamPage({ params, searchParams }: { params: Promise<{ examId: string }>; searchParams: Promise<{ step?: string }> }) {
  const staff = await requireCollege();
  const viewerIP = clientIP(await headers());
  const { examId } = await params;
  const requested = (await searchParams).step;
  const now = new Date().getTime();
  let data;
  try {
    const version = await latestVersion(staff.tenantId, examId);
    if (!version) throw new Error("This exam has no version.");
    const [content, questions, targets, seb] = await Promise.all([
      gateway<ExamVersionContent>(`/assessment/v1/tenants/${staff.tenantId}/exam-versions/${version.id}/content`),
      fetchAllPages<QuestionDetail>("/question-bank/v1/questions"),
      assignmentTargets(staff.tenantId),
      sebPolicy(staff.tenantId, examId),
    ]);
    // For a published exam: items whose question has a newer published version
    // can be regraded with it (ADR-0039).
    const regradable =
      version.status === "draft"
        ? []
        : (
            await Promise.all(
              content.sections
                .flatMap((section) => section.items)
                .map(async (item) => {
                  const pinned = await gateway<QuestionVersion>(`/question-bank/v1/question-versions/${item.question_version_id}`).catch(() => null);
                  if (!pinned || pinned.kind === "mcq") return null;
                  const versions = await gateway<Page<QuestionVersion>>(`/question-bank/v1/questions/${pinned.question_id}/versions?limit=50`).catch(() => null);
                  const newer = (versions?.items ?? []).filter((candidate) => candidate.status === "published" && candidate.version_number > pinned.version_number);
                  return newer.length ? { item, pinned, newer } : null;
                }),
            )
          ).filter((entry) => entry !== null);
    // Practice problems are public to students, so exams use test questions only (ADR-0041).
    data = { version, content, questions: questions.filter(({ question }) => question.audience !== "practice"), targets, seb, regradable };
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Exam" />
        <LoadError error={error} />
      </div>
    );
  }
  const { version, content, questions, targets, seb, regradable } = data;
  const draft = version.status === "draft";
  const items = content.sections.flatMap((section) => section.items);
  const sections = content.sections.toSorted((a, b) => a.position - b.position);
  // What each student is marked out of: a pool counts only the questions it draws.
  const total = sections.reduce(
    (sum, section) =>
      sum +
      (section.draw_count
        ? section.draw_count * Number(section.items[0]?.maximum_score ?? 0)
        : section.items.reduce((sectionSum, item) => sectionSum + Number(item.maximum_score), 0)),
    0,
  );
  const answered = sections.reduce((sum, section) => sum + (section.draw_count ?? section.items.length), 0);
  const assigned = content.assignment_rules.reduce((sum, rule) => sum + rule.assigned_candidates, 0);
  const targetName = new Map(Object.values(targets).flat().map((option) => [option.id, option.label]));
  const closed = hasClosed(version.closes_at);
  // A draft walks through its steps; a published exam with nobody assigned is still on the last one.
  const step: SetupStep | null = draft
    ? requested === "details" || requested === "review"
      ? requested
      : "questions"
    : !closed && (requested === "students" || content.assignment_rules.length === 0)
      ? "students"
      : null;
  const done: SetupStep[] = draft ? ["details", ...(items.length ? (["questions"] as const) : [])] : ["details", "questions", "review"];
  const assignedAny = content.assignment_rules.length > 0;
  // The last step stays on its own address, so the result of an assignment is still on screen after it saves.
  if (step === "students" && requested !== "students") redirect(`/staff/exams/${examId}?step=students`);

  const assignments = content.assignment_rules.length === 0 ? (
      <p className="border-t border-line px-6 py-5 text-[13px] text-warning">No batch is assigned yet, so no student can see this exam.</p>
    ) : (
      <Table flush head={["Target", "Students", "Close at"]}>
        {content.assignment_rules.map((rule) => (
          <tr key={rule.id}>
            <td className="px-4 py-2.5">
              <span className="block font-medium text-ink">{targetName.get(rule.target_id) ?? rule.target_id.slice(0, 8)}</span>
              <span className="block text-[12px] text-ink-muted">
                {TARGET_LABEL[rule.target_type]}, {formatWindow(rule.available_from, rule.available_until)}
              </span>
            </td>
            <td className="px-4 py-2.5 tabular-nums text-ink">{rule.assigned_candidates}</td>
            <td className="px-4 py-2.5">
              <MoveWindow examId={examId} ruleId={rule.id} closes={isoToCollegeTime(rule.available_until)} />
            </td>
          </tr>
        ))}
      </Table>
    );

  return (
    <div className={cn(examWrap, fieldStyles)}>
      <ExamHeader
        examId={examId}
        version={version}
        tab="setup"
        title={version.title}
        meta={`${formatWindow(version.opens_at, version.closes_at)}, ${formatDuration(version.duration_seconds)} per student`}
        actions={
          <>
            <FormDialog
              trigger={
                <Button type="button" variant="secondary" size="sm">
                  Duplicate
                </Button>
              }
              title="Duplicate exam"
              description="A new draft with these questions, marks, instructions and duration. Assignments and lab lock are not copied."
              action={duplicateExam}
              submitLabel="Duplicate exam"
            >
              <input type="hidden" name="version_id" value={version.id} />
              <Field label="Title" htmlFor="copy-title">
                <TextInput id="copy-title" name="title" defaultValue={`${version.title} (copy)`} maxLength={300} required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Opens" htmlFor="copy-opens">
                  <TextInput id="copy-opens" name="opens_at" type="datetime-local" defaultValue={isoToCollegeTime(version.opens_at)} required />
                </Field>
                <Field label="Closes" htmlFor="copy-closes">
                  <TextInput id="copy-closes" name="closes_at" type="datetime-local" defaultValue={isoToCollegeTime(version.closes_at)} required />
                </Field>
              </div>
            </FormDialog>
            {draft && (
              <ConfirmDelete
                label="Delete exam"
                title={`Delete ${version.title}?`}
                description="It has never been published, so nobody has been assigned or taken it. A published exam cannot be deleted."
                confirmText={version.title}
                redirectTo="/staff/exams"
                onConfirm={async (reason) => {
                  "use server";
                  return deleteExam(examId, reason);
                }}
              />
            )}
          </>
        }
      />

      {step && <SetupSteps examId={examId} current={step} published={!draft} done={done} notes={{ questions: items.length ? plural(items.length, "question") : undefined }} />}

      {step === "details" && <DetailsStep examId={examId} version={version} />}
      {step === "questions" && <QuestionsStep examId={examId} version={version} content={content} questions={questions} total={total} answered={answered} />}
      {step === "review" && <ReviewStep tenantId={staff.tenantId} examId={examId} version={version} content={content} seb={seb} viewerIP={viewerIP} total={total} answered={answered} now={now} />}
      {step === "students" && assignedAny && (
        <p role="status" className="rounded-panel border border-success/40 bg-success-soft px-6 py-3 text-[13.5px] text-success">
          All set. Assigned students see this exam on their dashboard. Add more below if you need to.
        </p>
      )}
      {step === "students" && (
        <StudentsStep assigned={assignedAny} examId={examId} versionId={version.id} opens={isoToCollegeTime(version.opens_at)} closes={isoToCollegeTime(version.closes_at)} targets={targets}>
          {assignedAny && <Block title="Assigned so far">{assignments}</Block>}
        </StudentsStep>
      )}

      {!draft && step === null && (
        <>
          <Figures
            items={[
              { label: "Questions each", value: answered, note: items.length === answered ? "everyone gets all of them" : `drawn from ${items.length}` },
              { label: "Marks", value: formatScoreText(total), note: "for each student" },
              { label: "Minutes", value: Math.round(version.duration_seconds / 60), note: "each student's own timer" },
              { label: "Students", value: assigned, note: content.assignment_rules.length ? `in ${plural(content.assignment_rules.length, "assignment")}` : "nobody assigned yet" },
            ]}
          />

          <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
            <div className="flex min-w-0 flex-col gap-3">
              <Block
                title="Assigned to"
                note={
                  hasClosed(version.closes_at)
                    ? "This exam has closed. Move a close time to reopen it, or duplicate the exam for another sitting."
                    : "Students in a target see the exam on their dashboard. New students who join later get it too."
                }
                actions={
                  !closed && (
                    <AssignDialog examId={examId} versionId={version.id} opens={isoToCollegeTime(version.opens_at)} closes={isoToCollegeTime(version.closes_at)} targets={targets} />
                  )
                }
              >
                {assignments}
              </Block>

              {regradable.length > 0 && (
                <Block title="Regrade with a corrected question" note="A newer version of these questions was published, for example with fixed tests. Using it re-runs every student's answers on the new tests; marks stay the same.">
                  {regradable.map(({ item, pinned, newer }) => (
                    <div key={item.id} className="border-t border-line px-6 py-4">
                      <ActionForm action={regradeItem} submitLabel="Use it and regrade" submitVariant="secondary">
                        <input type="hidden" name="exam_id" value={examId} />
                        <input type="hidden" name="version_id" value={version.id} />
                        <input type="hidden" name="item_id" value={item.id} />
                        <Field label={`${item.position}. ${item.question_title ?? pinned.title} (now version ${pinned.version_number})`} htmlFor={`regrade-${item.id}`}>
                          <Select id={`regrade-${item.id}`} name="question_version_id">
                            {newer
                              .toSorted((a, b) => b.version_number - a.version_number)
                              .map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  Version {candidate.version_number}, {candidate.sample_test_case_count} sample and {candidate.hidden_test_case_count} hidden tests
                                </option>
                              ))}
                          </Select>
                        </Field>
                      </ActionForm>
                    </div>
                  ))}
                </Block>
              )}

              <Block title="Questions" note="Fixed since the exam was published.">
                <ExamContents examId={examId} version={version} content={content} />
              </Block>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
              <Block title="Try as a student" note="Sit a private copy, open for the exam's duration plus ten minutes. Its marks never reach this exam's results.">
                <div className="border-t border-line px-6 py-4">
                  <ActionForm action={tryExam} submitLabel="Try this exam" submitVariant="secondary" submitClassName="w-full !rounded-[8px]">
                    <input type="hidden" name="version_id" value={version.id} />
                  </ActionForm>
                </div>
              </Block>
              <Lockdown tenantId={staff.tenantId} examId={examId} title={version.title} seb={seb} viewerIP={viewerIP} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
