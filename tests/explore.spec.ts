import { expect, test } from "@playwright/test";

test("3D maquette loads lazily, hotspots update the detail panel", async ({ page }) => {
  await page.goto("/en/");
  // three.js is not requested before the section approaches the viewport
  const before = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name));
  await page.locator("#explore").scrollIntoViewIfNeeded();
  await expect(page.locator(".explore__stage")).toHaveAttribute("data-status", "ready", { timeout: 20_000 });
  await expect(page.locator(".explore__canvas")).toBeVisible();
  const after = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name));
  expect(after.length).toBeGreaterThan(before.length);
  await page.getByRole("button", { name: "Sea-cave spa" }).click();
  await expect(page.getByRole("button", { name: "Sea-cave spa" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#explore-detail")).toContainText("natural grotto");
  await page.getByRole("button", { name: "Turn model left" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.locator("#explore").getByRole("radio", { name: "Night" }).check({ force: true });
  await expect(page.locator("#explore")).toHaveAttribute("data-mode", "night");
});

test("without WebGL the site plan fallback keeps every control working @nowebgl", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/en/#explore");
  await expect(page.locator(".explore__stage")).toHaveAttribute("data-status", "fallback");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Site plan of the Aelvora terrace/ })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Interactive 3D is not available");
  await page.getByRole("button", { name: "Pergola table" }).click();
  await expect(page.locator("#explore-detail")).toContainText("One long table");
  await expect(page.locator('.site-plan__spot[data-selected="true"] title')).toHaveText("Pergola table");
  await page.locator("#explore").getByRole("radio", { name: "Night" }).check({ force: true });
  await expect(page.locator("#explore")).toHaveAttribute("data-mode", "night");
  expect(errors).toEqual([]);
});
