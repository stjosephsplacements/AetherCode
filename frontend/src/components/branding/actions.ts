"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { ActionState } from "@/components/staff/form";
import { MAX_LOGO_BYTES, brandingPath } from "@/lib/branding";
import { gatewayURL } from "@/lib/server/config";
import { gateway, GatewayError } from "@/lib/server/gateway";
import { requireAdmin, requireStaff } from "@/lib/server/staff";
import { ACCESS_COOKIE } from "@/lib/server/tokens";

// Branding changes for the platform (an empty scope) or one college (ADR-0059).
// The scope arrives from the browser, so it is checked for shape here and the
// platform decides whether this member may change it.
async function target(scope: string): Promise<string> {
  if (scope === "") await requireAdmin();
  else await requireStaff();
  const path = brandingPath(scope);
  if (!path) throw new GatewayError(400, "invalid_argument", "Unknown college.");
  return path;
}

/** Runs one change, then refreshes every page, since the shells show the brand. */
async function change(failure: string, run: () => Promise<unknown>): Promise<ActionState> {
  try {
    await run();
  } catch (error) {
    // A redirect from a guard has to keep travelling.
    if (!(error instanceof GatewayError)) throw error;
    return { error: error.status === 403 ? "Your role cannot change this branding. Ask a college administrator." : error.message || failure };
  }
  revalidatePath("/", "layout");
  return { error: null, message: "Saved." };
}

export async function saveBranding(scope: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  return change("Branding could not be saved", async () => {
    const path = await target(scope);
    await gateway(path, {
      method: "PUT",
      body: {
        app_name: String(form.get("app_name") ?? "").trim(),
        accent_color: String(form.get("accent_color") ?? "").trim() || null,
      },
    });
  });
}

export async function uploadLogo(scope: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a logo file first." };
  if (file.size > MAX_LOGO_BYTES) return { error: "Logos must be 1 MB or smaller." };
  return change("The logo could not be uploaded", async () => {
    const path = await target(scope);
    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    if (!token) throw new GatewayError(401, "unauthenticated", "Your session has ended. Sign in again.");
    const body = new FormData();
    body.set("logo", file);
    body.set("alt_text", String(form.get("alt_text") ?? "").trim());
    // Multipart, so this goes around gateway(), which sends JSON.
    const response = await fetch(`${gatewayURL()}/api${path}/logos`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body, cache: "no-store" }).catch(() => null);
    if (!response) throw new GatewayError(502, "gateway_unreachable", "The exam server is not reachable.");
    if (!response.ok) {
      const problem = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
      throw new GatewayError(response.status, problem?.code ?? "error", problem?.message ?? `Upload failed (${response.status}).`);
    }
  });
}

export async function reorderLogos(scope: string, logoIds: string[]): Promise<ActionState> {
  return change("The logo order could not be saved", async () => {
    const path = await target(scope);
    await gateway(`${path}/logos/order`, { method: "PUT", body: { logo_ids: logoIds } });
  });
}

export async function deleteLogo(scope: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const logoId = String(form.get("logo_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(logoId)) return { error: "Missing logo." };
  return change("The logo could not be removed", async () => {
    const path = await target(scope);
    await gateway(`${path}/logos/${logoId}`, { method: "DELETE" });
  });
}
