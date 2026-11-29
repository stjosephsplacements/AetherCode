// Shared by the browser specs: the platform administrator's credentials, API calls and page helpers.
import { expect, type Page } from "@playwright/test";
import { adminEmail, adminPassword } from "./admin-credentials";

// Keep test credentials on the local platform; never let an environment
// override redirect authentication requests to an external gateway.
export const GATEWAY = "http://127.0.0.1:8380/api";

export { adminEmail, adminPassword };

export async function call<T>(method: string, path: string, body?: unknown, token?: string, expectStatus = 200): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(GATEWAY + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(method === "GET" ? {} : { "Idempotency-Key": crypto.randomUUID() }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // 503: projections settling. 429: the seed spent the caller's request budget; nothing was processed.
    if ((response.status === 503 || response.status === 429) && attempt < 15) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      continue;
    }
    const payload = await response.json().catch(() => null);
    if (response.status !== expectStatus) throw new Error(`${method} ${path}: HTTP ${response.status} ${JSON.stringify(payload)}`);
    return payload as T;
  }
}

/** The administrator's access token. */
export async function adminSession(): Promise<string> {
  const pair = await call<{ access_token: string }>("POST", "/identity/v1/auth/login", { identifier: adminEmail, password: adminPassword });
  return pair.access_token;
}

/** The "Get started" checklist opens over a college that is still being set up; close it if it shows. */
export async function dismissOnboarding(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "Get started" });
  const shown = await dialog.waitFor({ state: "visible", timeout: 8_000 }).then(() => true, () => false);
  if (!shown) return;
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
}

/** Sets a staff date-time picker (the popover that replaced the native datetime-local field) to a local "YYYY-MM-DDTHH:mm". Minutes are rounded to five in the UI. */
export async function pickDateTime(page: Page, id: string, value: string): Promise<void> {
  const [day, time] = value.split("T");
  const [hour, minute] = time!.split(":").map(Number);
  if (minute! % 5 !== 0) {
    throw new Error(`pickDateTime only supports five-minute steps; got ${value}`);
  }
  // While the page is still streaming in, a hidden copy of the field can be in the document.
  await page.locator(`#${id}`).filter({ visible: true }).click();
  const dialog = page.getByRole("dialog").last();
  const dayButton = dialog.getByRole("button", { name: day!, exact: true });
  if (!(await dayButton.isVisible())) await dialog.getByRole("button", { name: "Next month" }).click();
  await dayButton.click();
  await dialog.getByRole("combobox", { name: "Hour" }).click();
  await page.getByRole("option", { name: `${hour! % 12 || 12} ${hour! < 12 ? "am" : "pm"}`, exact: true }).click();
  // The minute list is every five minutes plus the current value; pick the nearest multiple of five.
  const nearest = String(Math.min(55, Math.round(minute! / 5) * 5)).padStart(2, "0");
  await dialog.getByRole("combobox", { name: "Minute" }).click();
  await page.getByRole("option", { name: nearest, exact: true }).click();
  await dialog.getByRole("button", { name: "Done" }).click();
}

/** The cookie notice floats over the bottom of the page and can sit on top of a primary button; choose essential only. */
export async function dismissCookies(page: Page): Promise<void> {
  const choice = page.getByRole("button", { name: "Essential only" });
  const shown = await choice.waitFor({ state: "visible", timeout: 3_000 }).then(() => true, () => false);
  if (shown) await choice.click();
}

/** The college the specs work in: E2E_TENANT_SLUG when set (use a small dedicated college), otherwise the first one. */
export async function testTenantId(token: string): Promise<string> {
  const slug = process.env.E2E_TENANT_SLUG;
  let cursor = "";
  // The list is paged (newest first); follow the cursor until the slug is found or the pages end.
  for (let page = 0; page < 100; page++) {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    const result = await call<{ items: { id: string; slug: string }[]; next_cursor?: string }>("GET", `/tenant/v1/tenants${query}`, undefined, token);
    const tenant = slug ? result.items.find((item) => item.slug === slug) : result.items[0];
    if (tenant) return tenant.id;
    if (!result.next_cursor) break;
    cursor = result.next_cursor;
  }
  throw new Error(slug ? `no college with slug ${slug}` : "no college exists");
}
