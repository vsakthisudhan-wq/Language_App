import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * One family's whole life in the app, on a fresh temporary database:
 * setup → accessibility of every page → practice → child mode + PIN →
 * settings → export → reset → delete everything. Runs once per project
 * (desktop and phone); the last step deletes the family so setup is open again.
 */
test.describe.configure({ mode: "serial" });

// Throwaway test values for the temporary database only.
const email = "parent@e2e.test";
const password = `e2e-${randomBytes(9).toString("base64url")}`;
const pin = "4826";

async function expectAccessible(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.flatMap((v) => v.nodes.map((n) => `${path}: ${v.id} ${n.target.join(" ")}`));
  // Soft: every page is checked and all problems are listed together.
  expect.soft(summary, summary.join("\n")).toEqual([]);
}

async function answerOnce(page: Page) {
  const typed = page.locator("#answer");
  const choices = page.getByRole("group", { name: "Answers" }).getByRole("button");
  await expect(typed.or(choices.first())).toBeVisible();
  if (await typed.isVisible()) {
    await typed.fill("xyz");
  } else {
    await choices.first().click();
  }
  const check = page.getByRole("button", { name: "Check" });
  if (await check.isVisible()) await check.click();
  await expect(page.getByText(/Bravo|Not quite|Almost|accent/i).first()).toBeVisible();
}

test("setup, pages, practice, child mode, settings, export, reset and delete", async ({ page }) => {
  // First-run setup.
  await expectAccessible(page, "/setup");
  await page.getByLabel("Your email (parent)").fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByLabel("Parent PIN (4 to 6 digits)").fill(pin);
  await page.getByLabel("Child's first name or nickname").fill("Maya");
  await page.getByRole("button", { name: "Create our family space" }).click();
  await expect(page).toHaveURL(/\/parent$/);

  // Every main page passes the automatic accessibility checks.
  for (const path of [
    "/parent",
    "/parent/settings",
    "/learn",
    "/learn/words",
    "/learn/words/family",
    "/learn/sentences",
    "/learn/verbs",
    "/learn/grammar",
    "/learn/reading",
    "/learn/speaking",
    "/learn/practice",
    "/learn/tests",
    "/learn/progress",
  ]) {
    await expectAccessible(page, path);
  }

  // One practice answer is saved.
  await page.goto("/learn/practice/family");
  await answerOnce(page);
  await expectAccessible(page, "/learn/practice/family");

  // Child mode can't open the parent area without the PIN.
  await page.goto("/parent");
  await page.getByRole("button", { name: /Start child mode/ }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/parent/settings");
  await expect(page).toHaveURL(/\/learn$/);
  expect((await page.request.get("/parent/export?format=json", { maxRedirects: 0 })).status()).toBe(307);
  await expectAccessible(page, "/unlock");
  await page.getByLabel("Parent PIN").fill("0000");
  await page.getByRole("button", { name: "Unlock parent area" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("not right");
  await page.getByLabel("Parent PIN").fill(pin);
  await page.getByRole("button", { name: "Unlock parent area" }).click();
  await expect(page).toHaveURL(/\/parent$/);

  // Settings: rename the child.
  await page.getByRole("link", { name: /Settings/ }).first().click();
  await expect(page).toHaveURL(/\/parent\/settings$/);
  await page.getByLabel("Child's first name or nickname").fill("Mimi");
  await page.getByLabel("Time zone").selectOption("America/Vancouver");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  // A wrong password is refused for the PIN change.
  await page.getByRole("button", { name: "Change PIN" }).scrollIntoViewIfNeeded();
  const pinCard = page.locator("section", { hasText: "Parent PIN" });
  await pinCard.getByLabel("Your password").fill("not-the-password");
  await pinCard.getByLabel("New PIN (4 to 6 digits)").fill("1357");
  await pinCard.getByLabel("New PIN again").fill("1357");
  await pinCard.getByRole("button", { name: "Change PIN" }).click();
  await expect(pinCard.getByRole("alert")).toContainText("not right");

  // Export: JSON has the data, no secrets; CSV opens in Excel.
  const json = await page.request.get("/parent/export?format=json");
  expect(json.status()).toBe(200);
  expect(json.headers()["content-disposition"]).toContain("attachment");
  const data = await json.json();
  expect(data.parent.email).toBe(email);
  expect(data.children[0].profile).toMatchObject({ displayName: "Mimi", timeZone: "America/Vancouver" });
  expect(data.children[0].answers.length).toBeGreaterThan(0);
  expect(JSON.stringify(data)).not.toMatch(/scrypt|passwordHash|pinHash/);
  const csv = await page.request.get("/parent/export?format=csv");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await csv.text()).startsWith('﻿"date","time_utc"')).toBe(true);
  expect((await page.request.get("/parent/export?format=xml")).status()).toBe(400);

  // Reset learning history: needs the typed word.
  const reset = page.locator("section", { hasText: "Clear learning history" });
  await reset.getByLabel("Your password").fill(password);
  await reset.getByLabel("Type RESET to confirm").fill("nope");
  await reset.getByRole("button", { name: "Clear learning history" }).click();
  await expect(reset.getByRole("alert")).toContainText("Type RESET");
  await reset.getByLabel("Your password").fill(password);
  await reset.getByLabel("Type RESET to confirm").fill("RESET");
  await reset.getByRole("button", { name: "Clear learning history" }).click();
  await expect(reset.getByText("learning history has been cleared")).toBeVisible();
  const after = await (await page.request.get("/parent/export?format=json")).json();
  expect(after.children[0].answers).toHaveLength(0);
  expect(after.children[0].profile.displayName).toBe("Mimi");

  // Delete everything: back to setup, signed out.
  const del = page.locator("section", { hasText: "Delete everything" });
  await del.getByLabel("Your password").fill(password);
  await del.getByLabel("Type DELETE to confirm").fill("DELETE");
  await del.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL(/\/setup\?deleted=1$/);
  await expect(page.getByRole("status")).toContainText("have been deleted");
  await page.goto("/parent");
  // Signed out, and with no account left the app goes back to first-time setup.
  await expect(page).toHaveURL(/\/setup$/);
});
