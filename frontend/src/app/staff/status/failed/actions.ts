"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/staff/form";
import { actionError } from "@/lib/server/actions";
import { gateway } from "@/lib/server/gateway";
import { requireCollege } from "@/lib/server/staff";

/** The same queue shows in the college and the admin shell. */
function revalidateStatus() {
  for (const path of ["/staff/status", "/staff/status/failed", "/admin/status", "/admin/status/failed"]) revalidatePath(path);
}

export async function retryFailedJob(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const jobId = String(form.get("job_id") ?? "");
  try {
    await gateway(`/submission/v1/tenants/${tenantId}/grading-queue/failed/${jobId}/retry`, { method: "POST" });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidateStatus();
  return { error: null, message: "Requeued." };
}

export async function retryAllFailedJobs(_previous: ActionState, _form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  try {
    const result = await gateway<{ retried?: number }>(`/submission/v1/tenants/${tenantId}/grading-queue/failed/retry-all`, {
      method: "POST",
    });
    revalidateStatus();
    return { error: null, message: `Requeued ${result.retried ?? 0}.` };
  } catch (error) {
    return { error: actionError(error) };
  }
}

export async function dismissFailedJob(_previous: ActionState, form: FormData): Promise<ActionState> {
  const { tenantId } = await requireCollege();
  const jobId = String(form.get("job_id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!reason) return { error: "Give a reason to dismiss this failure." };
  try {
    await gateway(`/submission/v1/tenants/${tenantId}/grading-queue/failed/${jobId}`, {
      method: "DELETE",
      body: { reason },
    });
  } catch (error) {
    return { error: actionError(error) };
  }
  revalidateStatus();
  return { error: null, message: "Dismissed." };
}
