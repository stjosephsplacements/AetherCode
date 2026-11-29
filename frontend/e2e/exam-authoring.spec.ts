// Staff set up an exam through the browser in its four steps: details, questions picked from the bank,
// review and publish, then assigning it to a batch.
import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { setUp } from "./seed";
import { adminEmail, adminPassword, dismissCookies, dismissOnboarding, pickDateTime } from "./support";

const run = randomBytes(3).toString("hex").toUpperCase();

test("staff create, build and publish an exam through the UI", async ({ page }) => {
  test.setTimeout(300_000);
  const seed = await setUp(run, 3_600_000);
  // The seed spends the administrator's request budget (the gateway limits each signed-in user); let it refill before the UI runs.
  await new Promise((resolve) => setTimeout(resolve, 15_000));

  await page.goto("/login");
  await page.getByLabel("Roll number or username").fill(adminEmail);
  await page.locator("#password").fill(adminPassword);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/admin");
  await page.goto(`/admin/open?college=${seed.tenant}&next=${encodeURIComponent("/staff")}`);
  await dismissOnboarding(page);

  // Create the exam through the new-exam form.
  const title = `UI exam ${run}`;
  await page.goto("/staff/exams/new");
  await dismissCookies(page);
  await page.getByLabel("Title").fill(title);
  const onFiveMinutes = (d: Date) => {
    const rounded = new Date(d);
    rounded.setMinutes(Math.round(rounded.getMinutes() / 5) * 5, 0, 0);
    return rounded;
  };
  const opens = onFiveMinutes(new Date(Date.now() + 600_000));
  const closes = onFiveMinutes(new Date(opens.getTime() + 7_200_000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  await pickDateTime(page, "exam-opens", local(opens));
  await pickDateTime(page, "exam-closes", local(closes));
  await page.locator("#exam-duration").fill("60");
  await page.getByRole("button", { name: "Save and add questions" }).click();
  await page.waitForURL((url) => url.pathname.match(/\/staff\/exams\/[0-9a-f-]+$/) !== null, { timeout: 60_000 });

  // Step two: a draft with no questions yet.
  await expect(page.getByText("Draft").first()).toBeVisible();
  await expect(page.getByText("No questions yet.")).toBeVisible();

  // Tick the seeded question in the bank and add it.
  const bank = page.getByRole("group", { name: "Question bank" });
  await expect(bank).toBeVisible({ timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search the question bank" }).fill(seed.questionTitle);
  await bank.getByRole("button", { name: new RegExp(seed.questionTitle) }).click();
  await page.locator("#add-marks").fill("15");
  await page.getByRole("button", { name: "Add question" }).click();
  const questionRow = page.getByRole("row").filter({ hasText: seed.questionTitle });
  await expect(questionRow).toBeVisible({ timeout: 30_000 });
  await expect(questionRow.getByRole("cell", { name: "15", exact: true })).toBeVisible();
  await expect(bank.getByRole("button", { name: new RegExp(seed.questionTitle) })).toBeDisabled();

  // Step three: review, then publish after confirming.
  await page.getByRole("link", { name: "Continue to review" }).click();
  await expect(page.getByRole("list", { name: "Checks" })).toContainText("1 question added.", { timeout: 30_000 });
  await page.getByRole("button", { name: "Publish exam" }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.waitForURL((url) => url.searchParams.get("step") === "students", { timeout: 60_000 });
  await expect(page.getByText("Published").first()).toBeVisible({ timeout: 60_000 });

  // Step four: assign to the seeded batch.
  // Batches are ticked as tiles; the window defaults to the exam's own.
  // A page that loads while the administrator's request budget is spent shows "rate limit exceeded"; reload until it renders.
  const batchTiles = page.getByRole("group", { name: /^batch/i });
  await expect(async () => {
    if (!(await batchTiles.isVisible())) await page.reload();
    await expect(batchTiles).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 90_000 });
  await batchTiles.getByRole("button", { name: new RegExp(`E2E-${run}`) }).click();
  await page.getByRole("button", { name: "Assign to 1 selected" }).click();
  await expect(page.getByText("Assigned to 1 batch.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("All set. Assigned students see this exam")).toBeVisible({ timeout: 30_000 });

  // The exam appears in the staff exam list.
  await expect(async () => {
    await page.goto("/staff/exams");
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 90_000 });
});
