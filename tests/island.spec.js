import { expect, test } from "@playwright/test";
import { defs } from "../src/settings.js";

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/island.html");
  await expect(page.locator("#view canvas")).toBeVisible();
  await expect(page.locator("#calls")).toHaveText(/^[1-9]/);
  await expect(page.locator("#tris")).toHaveText(/^[1-9]/);
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

test("live controls, protected A and persistent B", async ({ page }) => {
  await expect(page.locator("#controls input")).toHaveCount(
    Object.values(defs).flat().length,
  );
  await page.click("#a");
  await page.locator("#p-speed").press("ArrowLeft");
  await expect(page.locator("#b")).toHaveClass(/active/);
  await page.fill("#name", "QA");
  await page.click("#save");
  await page.reload();
  await page.selectOption("#presets", "QA");
  await page.click("#load");
  await expect(page.locator("#p-speed")).toHaveValue("11.5");
  await page.click("#a");
  await expect(page.locator("#p-speed")).toHaveValue("12");
});

test("benchmark cancellation", async ({ page }) => {
  await page.click("#bench-square");
  await expect(page.locator("#benchStatus")).toContainText(/Warm/i);
  await page.click("#bench-free");
  await expect(page.locator("#benchStatus")).not.toContainText(/Warm/i);
});
