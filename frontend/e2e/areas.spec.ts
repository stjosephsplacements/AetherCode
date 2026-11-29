// A platform administrator lands in /admin, opens one college into /staff on purpose, and /placement is its own area.
import { expect, test } from "@playwright/test";
import { adminEmail, adminPassword, dismissOnboarding } from "./support";

test("areas are separate", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Roll number or username").fill(adminEmail);
  await page.locator("#password").fill(adminPassword);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/admin");

  // /staff is one college: without an opened college a platform administrator is sent to choose one.
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/admin\/explore$/);
  await page.goto("/staff/placements");
  // A platform administrator sets placement up from the console; /placement itself belongs to officers.
  await expect(page).toHaveURL(/\/admin\/placement$/);

  await page.goto("/admin/explore");
  await page.getByRole("link", { name: /Open workspace/ }).first().click();
  await expect(page).toHaveURL(/\/staff$/);
  await dismissOnboarding(page);
  await expect(page.getByRole("link", { name: "Back to explore" }).first()).toBeVisible();
  // No all-colleges lists inside a college.
  await expect(page.getByRole("combobox", { name: "College" })).toHaveCount(0);
});
