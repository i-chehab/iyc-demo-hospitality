import { expect, test } from "@playwright/test";

test("3D maquette loads lazily, hotspots update the detail panel", async ({ page }) => {
  await page.goto("/en/explore/");
  // three.js is not part of the page's initial scripts: it arrives as a separate, dynamically imported chunk
  const initial = await page.evaluate(() => [...document.querySelectorAll("script[src]")].map((s) => (s as HTMLScriptElement).src));
  await page.locator("#explore").scrollIntoViewIfNeeded();
  await expect(page.locator(".explore__stage")).toHaveAttribute("data-status", "ready", { timeout: 20_000 });
  await expect(page.locator(".explore__canvas")).toBeVisible();
  const loaded = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.endsWith(".js")));
  expect(loaded.filter((u) => !initial.includes(u)).length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Sea-cave spa" }).click();
  await expect(page.getByRole("button", { name: "Sea-cave spa" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#explore-detail")).toContainText("natural grotto");
  await page.getByRole("button", { name: "Turn model left" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.locator("#explore").getByRole("radio", { name: "Blue hour" }).check({ force: true });
  await expect(page.locator("#explore")).toHaveAttribute("data-mode", "night");
});

test("the home page does not load three.js", async ({ page }) => {
  await page.goto("/en/");
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await page.waitForLoadState("networkidle");
  expect(await page.locator("canvas").count()).toBe(0);
});

test("without WebGL the site plan fallback keeps every control working @nowebgl", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/en/explore/");
  await expect(page.locator(".explore__stage")).toHaveAttribute("data-status", "fallback");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Site plan of the Aelvora terrace/ })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Interactive 3D is not available");
  await page.getByRole("button", { name: "Pergola table" }).click();
  await expect(page.locator("#explore-detail")).toContainText("One long table");
  await expect(page.locator('.site-plan__spot[data-selected="true"] title')).toHaveText("Pergola table");
  await page.locator("#explore").getByRole("radio", { name: "Blue hour" }).check({ force: true });
  await expect(page.locator("#explore")).toHaveAttribute("data-mode", "night");
  expect(errors).toEqual([]);
});
