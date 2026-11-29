"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/staff/form";
import type { Exam, ExamVersion, ExamVersionContent, ProctorPolicy, ProctorPolicyVersion } from "@/lib/api-types";
import { chosenPolicyVersionId } from "@/lib/proctor-policy-body";
import { actionError } from "@/lib/server/actions";
import { PREVIEW_PREFIX, copyExam } from "@/lib/server/exams";
import { gateway } from "@/lib/server/gateway";
import { listAllProctorPolicies, listProctorPolicyVersions } from "@/lib/server/proctor-policies";
import { requireCollege } from "@/lib/server/staff";
import { collegeTimeToISO } from "@/lib/utils";

const STANDARD_POLICY = "Standard";

/**
 * Fallback when the form does not name a published policy: reuse the college's
 * Standard published version, or mint Standard once.
 */
async function standardPolicyVersion(tenantId: string): Promise<string> {
  const base = `/assessment/v1/tenants/${tenantId}`;
  const policies = await listAllProctorPolicies(tenantId);
  for (const policy of policies) {
    if (policy.name !== STANDARD_POLICY) continue;
    const published = (await listProctorPolicyVersions(tenantId, policy.id, "published"))[0];
    if (published) return published.id;
  }
  const policy = await gateway<ProctorPolicy>(`${base}/proctor-policies`, { method: "POST", body: { name: STANDARD_POLICY } });
  const version = await gateway<ProctorPolicyVersion>(`${base}/proctor-policies/${policy.id}/versions`, {
    method: "POST",
    body: {
      expected_policy_version: policy.version,
      policy: { enabled: false, seb_required: false },
    },
  });
  await gateway(`${base}/proctor-policy-versions/${version.id}/publish`, { method: "POST", body: {} });
  return version.id;
}

export async function createExam(_previous: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireCollege();
  const tenantId = staff.tenantId;
  const base = `/assessment/v1/tenants/${tenantId}`;
  let examId: string;
  try {
    const opensAt = collegeTimeToISO(String(form.get("opens_at")));
    const closesAt = collegeTimeToISO(String(form.get("closes_at")));
    if (Date.parse(closesAt) <= Date.parse(opensAt)) return { error: "The window must close after it opens." };
    const policyVersionId = chosenPolicyVersionId(form) || (await standardPolicyVersion(tenantId));
    const exam = await gateway<Exam>(`${base}/exams`, { method: "POST", body: {} });
    const version = await gateway<ExamVersion>(`${base}/exams/${exam.id}/versions`, {
      method: "POST",
      body: {
        expected_exam_version: exam.version,
        title: String(form.get("title") ?? "").trim(),
        instructions_markdown: String(form.get("instructions_markdown") ?? "").trim() || "Solve every question. Your code saves automatically.",
        opens_at: opensAt,
        closes_at: closesAt,
        duration_seconds: Math.round(Number(form.get("duration_minutes")) * 60),
        proctor_policy_version_id: policyVersionId,
      },
    });
    await gateway(`${base}/exam-versions/${version.id}/sections`, {
      method: "POST",
      body: { expected_content_version: version.content_version, position: 1, title: "Questions", instructions_markdown: "", time_limit_seconds: null },
    });
    examId = exam.id;
  } catch (error) {
    return { error: error instanceof Error && !("status" in error) ? error.message : actionError(error) };
  }
  redirect(`/staff/exams/${examId}?step=questions`);
}

/** Adds every question ticked in the bank to one section, in the order shown, each with the same marks. */
export async function addQuestions(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const base = `/assessment/v1/tenants/${tenantId}/exam-versions/${String(form.get("version_id"))}`;
  const chosen = [...new Set(form.getAll("question_version_id").map(String).filter(Boolean))];
  if (chosen.length === 0) return { error: "Tick at least one question." };
  const marks = Number(form.get("maximum_score"));
  if (!(marks > 0)) return { error: "Give each question marks above zero." };
  let added = 0;
  let failure: string | null = null;
  try {
    const [version, content] = await Promise.all([gateway<ExamVersion>(base), gateway<ExamVersionContent>(`${base}/content`)]);
    let section = content.sections.find((candidate) => candidate.id === String(form.get("section_id") ?? "")) ?? content.sections[0];
    // Every change to a draft's content moves its content version on by one, which the next change has to name.
    let contentVersion = version.content_version;
    if (!section) {
      const created = await gateway<{ id: string }>(`${base}/sections`, {
        method: "POST",
        body: { expected_content_version: contentVersion, position: 1, title: "Questions", instructions_markdown: "", time_limit_seconds: null },
      });
      section = { id: created.id, position: 1, title: "Questions", draw_count: null, items: [] };
      contentVersion += 1;
    }
    let position = Math.max(0, ...section.items.map((item) => item.position));
    for (const questionVersionId of chosen) {
      await gateway(`${base}/sections/${section.id}/items`, {
        method: "POST",
        body: { expected_content_version: contentVersion, position: ++position, question_version_id: questionVersionId, maximum_score: String(marks) },
      });
      contentVersion += 1;
      added++;
    }
  } catch (error) {
    failure = actionError(error);
  }
  revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
  if (failure) return { error: added ? `Added ${added} of ${chosen.length}. ${failure}` : failure };
  return { error: null, message: added === 1 ? "Question added." : `${added} questions added.` };
}

export async function publishExam(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const base = `/assessment/v1/tenants/${tenantId}/exam-versions/${String(form.get("version_id"))}`;
  try {
    const version = await gateway<ExamVersion>(base);
    await gateway(`${base}/publish`, { method: "POST", body: { expected_content_version: version.content_version } });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
  revalidatePath("/staff/exams");
  redirect(`/staff/exams/${String(form.get("exam_id"))}?step=students`);
}

/** Assigns one exam version to every target ticked: a few batches, whole departments, placement departments. */
export async function assignExam(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const targetType = String(form.get("target_type"));
  const targets = [...new Set(form.getAll("target_id").map(String).filter(Boolean))];
  if (targets.length === 0) return { error: "Tick at least one to assign the exam to." };
  let from: string;
  let until: string;
  try {
    from = collegeTimeToISO(String(form.get("available_from")));
    until = collegeTimeToISO(String(form.get("available_until")));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The window is not valid." };
  }
  const extraMinutes = Math.max(0, Math.min(240, Number(form.get("extra_time_minutes") ?? 0) || 0));
  const accommodations = extraMinutes > 0 ? { extra_time_seconds: extraMinutes * 60 } : {};
  const failed: string[] = [];
  let assigned = 0;
  for (const targetId of targets) {
    try {
      await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${String(form.get("version_id"))}/assignment-rules`, {
        method: "POST",
        body: { target_type: targetType, target_id: targetId, available_from: from, available_until: until, accommodations },
      });
      assigned++;
    } catch (error) {
      // A target that already has the exam is not an error worth stopping for.
      failed.push(`${String(form.get(`label_${targetId}`) ?? targetId.slice(0, 8))}: ${error instanceof Error && !("status" in error) ? error.message : actionError(error)}`);
    }
  }
  revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
  if (assigned === 0) return { error: failed.slice(0, 3).join(" ") };
  const noun = targetType === "batch" ? "batch" : targetType === "department" ? "department" : "placement department";
  return { error: null, message: `Assigned to ${assigned} ${noun}${assigned === 1 ? "" : targetType === "batch" ? "es" : "s"}.${failed.length ? ` Not assigned: ${failed.slice(0, 3).join("; ")}.` : ""} Students see the exam on their dashboard within a few seconds.` };
}

export async function saveSebPolicy(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const keys = String(form.get("accepted_keys") ?? "")
    .split(/[\s,]+/)
    .map((key) => key.trim().toLowerCase())
    .filter(Boolean);
  const networks = String(form.get("allowed_networks") ?? "")
    .split(/[\s,]+/)
    .map((network) => network.trim())
    .filter(Boolean);
  const enabled = form.get("enabled") === "on";
  if (keys.some((key) => !/^[0-9a-f]{64}$/.test(key))) return { error: "Each key is 64 hexadecimal characters." };
  try {
    await gateway(`/seb/v1/tenants/${tenantId}/exams/${String(form.get("exam_id"))}/seb-policy`, {
      method: "PUT",
      body: { title: String(form.get("title") ?? "Exam"), enabled, accepted_keys: keys, allowed_networks: networks },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
  const where = networks.length ? ` Students can sit it only from ${networks.length === 1 ? "that network" : "those networks"}.` : "";
  return { error: null, message: (enabled ? "Locked to Safe Exam Browser." : "Safe Exam Browser lock is off.") + where };
}

/**
 * A new draft exam with the source's instructions, duration, policy and
 * questions with their marks, under a new title and window. Assignments and
 * Safe Exam Browser settings are not copied: the copy is for another sitting.
 */
export async function duplicateExam(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  let examId: string;
  try {
    const opensAt = collegeTimeToISO(String(form.get("opens_at")));
    const closesAt = collegeTimeToISO(String(form.get("closes_at")));
    if (Date.parse(closesAt) <= Date.parse(opensAt)) return { error: "The window must close after it opens." };
    const title = String(form.get("title") ?? "").trim();
    if (title.startsWith(PREVIEW_PREFIX)) return { error: "That title is reserved for previews." };
    examId = (await copyExam(tenantId, String(form.get("version_id")), title, opensAt, closesAt)).exam.id;
  } catch (error) {
    return { error: error instanceof Error && !("status" in error) ? error.message : actionError(error) };
  }
  revalidatePath("/staff/exams");
  redirect(`/staff/exams/${examId}`);
}

/**
 * Lets staff take an exam as a student (ADR-0046): a private copy, open from
 * now for the exam's duration plus ten minutes, assigned to the caller alone.
 * The real exam's attempts, results and statistics are untouched.
 */
export async function tryExam(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId, viewer } = await requireCollege();
  const base = `/assessment/v1/tenants/${tenantId}`;
  let target: string;
  try {
    const source = await gateway<ExamVersion>(`${base}/exam-versions/${String(form.get("version_id"))}`);
    // The service accepts a window that opened at most a minute ago.
    const opensAt = new Date(Date.now() - 20_000).toISOString();
    const closesAt = new Date(Date.now() + (source.duration_seconds + 600) * 1000).toISOString();
    const { exam, version } = await copyExam(tenantId, source.id, `${PREVIEW_PREFIX}${source.title}`, opensAt, closesAt);
    const copyBase = `${base}/exam-versions/${version.id}`;
    const draft = await gateway<ExamVersion>(copyBase);
    await gateway(`${copyBase}/publish`, { method: "POST", body: { expected_content_version: draft.content_version } });
    const rule = await gateway<{ id: string }>(`${copyBase}/assignment-rules`, {
      method: "POST",
      body: { target_type: "student", target_id: viewer.principalId, available_from: opensAt, available_until: closesAt, accommodations: {} },
    });
    const assignment = await gateway<{ id: string }>(`${base}/assignment-rules/${rule.id}/candidate-assignments`, {
      method: "POST",
      body: { candidate_id: viewer.principalId },
    });
    target = `/staff/exams/${exam.id}/try/${assignment.id}`;
  } catch (error) {
    return { error: error instanceof Error && !("status" in error) ? error.message : actionError(error) };
  }
  redirect(target);
}

/** A pool section: each student gets draw_count of its questions (ADR-0034). */
export async function addPool(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const base = `/assessment/v1/tenants/${tenantId}/exam-versions/${String(form.get("version_id"))}`;
  const drawCount = Number(form.get("draw_count"));
  if (!Number.isInteger(drawCount) || drawCount < 1 || drawCount > 100) return { error: "A pool gives each student 1 to 100 questions." };
  try {
    const [version, content] = await Promise.all([gateway<ExamVersion>(base), gateway<ExamVersionContent>(`${base}/content`)]);
    await gateway(`${base}/sections`, {
      method: "POST",
      body: {
        expected_content_version: version.content_version,
        position: Math.max(0, ...content.sections.map((section) => section.position)) + 1,
        title: String(form.get("title") ?? "").trim() || "Pool",
        instructions_markdown: "",
        time_limit_seconds: null,
        draw_count: drawCount,
      },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
  return { error: null, message: "Pool added. Add its questions below; give them all the same marks." };
}

/**
 * Regrade one item with a corrected version of its question (ADR-0039):
 * Assessment repins the item and re-sends every assignment, then Submission
 * evaluates every answer of the item again on the corrected tests.
 */
export async function regradeItem(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const versionId = String(form.get("version_id"));
  const itemId = String(form.get("item_id"));
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}/items/${itemId}/repin`, {
      method: "POST",
      body: { question_version_id: String(form.get("question_version_id")) },
    });
    // The re-sent assignments reach Submission through the event stream; give
    // them a moment before asking it to regrade.
    let result: { evaluations: number; attempts_regrading: number } | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      result = await gateway(`/submission/v1/tenants/${tenantId}/exam-versions/${versionId}/items/${itemId}/regrade`, { method: "POST", body: {} });
      if (result && result.evaluations > 0) break;
    }
    revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
    return {
      error: null,
      message: result?.evaluations
        ? `Regrading ${result.evaluations} answer${result.evaluations === 1 ? "" : "s"}; results update as they finish.`
        : "The item now uses the corrected version. No answers needed regrading yet; run it again if students had submitted.",
    };
  } catch (error) {
    return { error: actionError(error) };
  }
}

/** Moves an assignment's close time after publication (ADR-0040). */
export async function moveWindow(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  try {
    const until = collegeTimeToISO(String(form.get("available_until")));
    const { assignments_moved: moved } = await gateway<{ assignments_moved: number }>(
      `/assessment/v1/tenants/${tenantId}/assignment-rules/${String(form.get("rule_id"))}/window`,
      { method: "POST", body: { available_until: until } },
    );
    revalidatePath(`/staff/exams/${String(form.get("exam_id"))}`);
    return { error: null, message: `Moved for ${moved} student${moved === 1 ? "" : "s"}.` };
  } catch (error) {
    return { error: error instanceof Error && !("status" in error) ? error.message : actionError(error) };
  }
}

/** Deletes an exam that was never published; the database refuses one students may have been assigned (ADR-0053). */
export async function deleteExam(examId: string, reason: string): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  if (!reason.trim()) return { error: "A reason is needed to delete anything." };
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exams/${examId}`, { method: "DELETE", body: { reason: reason.trim() } });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath("/staff/exams");
  revalidatePath("/staff");
  revalidatePath("/staff/calendar");
  return { error: null, message: "Deleted." };
}

/** Takes a question out of a draft exam. */
export async function removeExamItem(versionId: string, sectionId: string, itemId: string, contentVersion: number, examId: string): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}/sections/${sectionId}/items/${itemId}`, {
      method: "DELETE",
      body: { expected_content_version: contentVersion },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${examId}`);
  return { error: null, message: "Removed." };
}

/** Takes an empty section out of a draft exam. */
export async function removeExamSection(versionId: string, sectionId: string, contentVersion: number, examId: string): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}/sections/${sectionId}`, {
      method: "DELETE",
      body: { expected_content_version: contentVersion },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${examId}`);
  return { error: null, message: "Removed." };
}

/** Edits a draft exam's title, instructions, window or duration. A published exam is refused (ADR-0054). */
export async function updateExamDetails(versionId: string, contentVersion: number, examId: string, changes: Record<string, string>): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const body: Record<string, string | number> = { expected_content_version: contentVersion };
  try {
    if ("title" in changes) body.title = changes.title!.trim();
    if ("instructions" in changes) body.instructions_markdown = changes.instructions!.trim();
    if ("opens_at" in changes) body.opens_at = collegeTimeToISO(changes.opens_at!);
    if ("closes_at" in changes) body.closes_at = collegeTimeToISO(changes.closes_at!);
    if ("duration_minutes" in changes) body.duration_seconds = Math.round(Number(changes.duration_minutes) * 60);
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}`, { method: "PATCH", body });
  } catch (error) {
    return { error: error instanceof Error && !("status" in error) ? error.message : actionError(error) };
  }
  revalidatePath(`/staff/exams/${examId}`);
  revalidatePath("/staff/exams");
  revalidatePath("/staff/calendar");
  return { error: null, message: "Saved." };
}

export async function updateExamSection(versionId: string, sectionId: string, contentVersion: number, examId: string, changes: Record<string, string>): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const body: Record<string, string | number | boolean> = { expected_content_version: contentVersion };
  if ("title" in changes) body.title = changes.title!.trim();
  if ("time_limit_minutes" in changes) {
    const minutes = changes.time_limit_minutes!.trim();
    if (minutes === "") body.clear_time_limit = true;
    else body.time_limit_seconds = Math.round(Number(minutes) * 60);
  }
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}/sections/${sectionId}`, { method: "PATCH", body });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${examId}`);
  return { error: null, message: "Saved." };
}

export async function updateExamItemMarks(versionId: string, sectionId: string, itemId: string, contentVersion: number, examId: string, marks: string): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  try {
    await gateway(`/assessment/v1/tenants/${tenantId}/exam-versions/${versionId}/sections/${sectionId}/items/${itemId}`, {
      method: "PATCH",
      body: { expected_content_version: contentVersion, maximum_score: marks.trim() },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidatePath(`/staff/exams/${examId}`);
  return { error: null, message: "Saved." };
}
