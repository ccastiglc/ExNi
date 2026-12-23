import { expect, test } from "@playwright/test";
import { defs } from "../src/settings.js";

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text() + " " + m.location().url);
    if (
      m.type() === "warning" &&
      /WebGPU|WGSL|GPUDevice|ShaderModule|validation error/i.test(m.text())
    )
      errors.push(m.text().slice(0, 500));
  });
});
async function openIsland(page, backend = "webgl") {
  await page.goto("/island.html?backend=" + backend);
  await expect(page.locator("#view canvas")).toBeVisible();
  await expect(page.locator("#calls")).toHaveText(/^[1-9]/);
  await expect(page.locator("#tris")).toHaveText(/^[1-9]/);
}
test("WebGPU forced fallback", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await openIsland(page, "webgpu");
  await expect(page.locator("#backend")).toContainText("WebGL 2 fallback");
});
test("native WebGPU island", async ({ page }) => {
  await openIsland(page, "webgpu");
  await expect(page.locator("#backend")).toHaveText(/^WebGPU /);
  await page.locator("#bench-ocean").dispatchEvent("click");
  await expect(page.locator("#benchStatus")).toContainText(/Warm/i);
  await expect(page.locator("#calls")).not.toHaveText("0");
  await page
    .locator("#view canvas")
    .screenshot({ path: "test-results/webgpu-ocean.png" });
  await page.locator("#a").dispatchEvent("click");
  await expect(page.locator("#a")).toHaveClass(/active/);
  await page
    .locator("#view canvas")
    .screenshot({ path: "test-results/webgpu-a.png" });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

for (const backend of ["webgl", "webgpu"]) {
  test(`scenery and preset reload on ${backend}`, async ({ page }) => {
    await openIsland(page, backend);
    await expect(page.locator("#" + backend)).toHaveClass(/active/);
    for (const id of ["grove", "meadow", "coast", "photoRock"])
      await page.locator("#p-" + id).press("ArrowRight");
    await page.locator("#p-shrubs").press("End");
    const status = page.locator("#terrainStatus");
    await expect(status).toContainText("Seaside rock PBR active");
    await page.fill("#name", "Coast");
    await page.locator("#save").dispatchEvent("click");
    await page.locator("#bench-temple").dispatchEvent("click");
    await expect(page.locator("#benchStatus")).toContainText(/Warm/i);
    await page
      .locator("#view canvas")
      .screenshot({ path: `test-results/${backend}-grove.png` });
    await page.locator("#a").dispatchEvent("click");
    await expect(page.locator("#p-grove")).toHaveValue("0");
    await page.reload();
    await page.selectOption("#presets", "Coast");
    await page.locator("#load").dispatchEvent("click");
    await expect(status).toContainText("Seaside rock PBR active");
    await expect(page.locator("#p-grove")).toHaveValue("1");
    await expect(page.locator("#p-shrubs")).toHaveValue("600");
    await page.locator("#reset").dispatchEvent("click");
    await expect(status).toBeEmpty();
  });
  test(`photographic terrain on ${backend}`, async ({ page }) => {
    const maps = [];
    page.on("request", (request) => {
      if (request.url().includes(".ktx2")) maps.push(request.url());
    });
    await openIsland(page, backend);
    await expect(page.locator("#" + backend)).toHaveClass(/active/);
    expect(maps).toHaveLength(0);
    await page.locator("#p-photoGround").press("End");
    const status = page.locator("#terrainStatus");
    await expect(status).toContainText("PBR active");
    await page
      .locator("#view canvas")
      .screenshot({ path: `test-results/${backend}-ground.png` });
    await page.locator("#a").dispatchEvent("click");
    await expect(status).toBeEmpty();
    await page.locator("#b").dispatchEvent("click");
    await expect(status).toContainText("PBR active");
    expect(maps).toHaveLength(3);
    await page.fill("#name", "Terrain");
    await page.locator("#save").dispatchEvent("click");
    await page.reload();
    await page.selectOption("#presets", "Terrain");
    await page.locator("#load").dispatchEvent("click");
    await expect(status).toContainText("PBR active");
    await page.locator("#p-detail").press("Home");
    await page.locator("#bench-square").dispatchEvent("click");
    await expect(page.locator("#benchStatus")).toContainText(
      "material inactive",
    );
  });
  test(`paving and architecture on ${backend}`, async ({ page }) => {
    await openIsland(page, backend);
    await expect(page.locator("#" + backend)).toHaveClass(/active/);
    const status = page.locator("#terrainStatus");
    await page.locator("#p-photoPaving").press("End");
    await expect(status).toHaveText("Paving PBR active");
    await page.locator("#p-pavingMeters").press("ArrowRight");
    await page.locator("#p-pavingNormal").press("ArrowLeft");
    for (const id of ["Plaster", "Roof", "Wood", "Stone"])
      await page.locator("#p-photo" + id).press("End");
    await expect(status).toHaveText(/^(\w+ PBR active \/ ){4}\w+ PBR active$/);
    await page.locator("#bench-square").dispatchEvent("click");
    await expect(page.locator("#benchStatus")).toContainText(/Warm/i);
    await page
      .locator("#view canvas")
      .screenshot({ path: `test-results/${backend}-paving.png` });
    await page.fill("#name", "Architecture");
    await page.locator("#save").dispatchEvent("click");
    await page.locator("#reset").dispatchEvent("click");
    await expect(status).toBeEmpty();
    await expect(page.locator("#p-photoPaving")).toHaveValue("0");
    await page.reload();
    await page.selectOption("#presets", "Architecture");
    await page.locator("#load").dispatchEvent("click");
    await expect(status).toHaveText(/^(\w+ PBR active \/ ){4}\w+ PBR active$/);
    await expect(page.locator("#p-pavingMeters")).toHaveValue("2.75");
    await expect(page.locator("#p-pavingNormal")).toHaveValue("0.95");
  });
}

test("live controls, protected A and persistent B", async ({ page }) => {
  await openIsland(page);
  await expect(page.locator("#controls input")).toHaveCount(
    Object.values(defs).flat().length,
  );
  await page.click("#a");
  await page.locator("#p-speed").press("ArrowLeft");
  await expect(page.locator("#b")).toHaveClass(/active/);
  await page.fill("#name", "QA");
  await page.locator("#save").dispatchEvent("click");
  await page.reload();
  await page.selectOption("#presets", "QA");
  await page.locator("#load").dispatchEvent("click");
  await expect(page.locator("#p-speed")).toHaveValue("11.5");
  await page.locator("#a").dispatchEvent("click");
  await expect(page.locator("#p-speed")).toHaveValue("12");
});

test("fixed-view draw accounting and benchmark cancellation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1357 + 340, height: 819 });
  await openIsland(page);
  await expect(page.locator("#view canvas")).toHaveAttribute("width", "2035");
  for (const view of ["square", "temple", "ocean"]) {
    const counts = await page.evaluate(
      (view) =>
        new Promise((resolve) => {
          const passes = document.getElementById("passes");
          const observer = new MutationObserver(() => {
            observer.disconnect();
            resolve({
              total: Number(document.getElementById("calls").textContent),
              split: passes.textContent.split(" / ").map(Number),
            });
          });
          observer.observe(passes, { childList: true });
          document.getElementById("bench-" + view).click();
        }),
      view,
    );
    console.log(view, counts);
    const [main, shadow] = counts.split;
    expect(main).toBeGreaterThan(0);
    expect(shadow).toBeGreaterThan(0);
    expect(main + shadow).toBe(counts.total);
  }
  await expect(page.locator("#benchStatus")).toContainText(/Warm/i);
  await page.locator("#bench-free").dispatchEvent("click");
  await expect(page.locator("#benchStatus")).not.toContainText(/Warm/i);
});
