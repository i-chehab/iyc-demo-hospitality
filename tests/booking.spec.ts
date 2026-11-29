import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow, freezeToday, trackErrors } from "./helpers";

async function open(page: Page, query = "", locale = "en") {
  await freezeToday(page);
  await page.goto(`/${locale}/stay/${query}`);
  await expect(page.locator(".booking")).toHaveAttribute("data-hydrated", "true");
}

async function setDates(page: Page, checkIn: string, checkOut: string) {
  await page.getByLabel("Arrival").fill(checkIn);
  await page.getByLabel("Departure").fill(checkOut);
}

test.describe("booking flow", () => {
  test("departure before arrival is rejected with an error summary", async ({ page }) => {
    await open(page);
    await setDates(page, "2027-05-12", "2027-05-10");
    await page.getByRole("button", { name: "Continue" }).click();
    const alert = page.locator(".error-summary");
    await expect(alert).toContainText("Departure must be at least one night after arrival.");
    await expect(page.getByLabel("Departure")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("heading", { name: /Dates & guests/ })).toBeVisible();
  });

  test("missing, past and out-of-season dates are explained", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator(".error-summary")).toContainText("Choose an arrival date.");
    await setDates(page, "2026-10-01", "2026-10-04");
    await expect(page.locator(".error-summary")).toContainText("Arrival can’t be in the past.");
    await setDates(page, "2027-12-01", "2027-12-04");
    await expect(page.locator(".error-summary")).toContainText("closed from November to March");
    // the suggestion fixes it
    await page.getByRole("button", { name: /^Try / }).click();
    await expect(page.getByLabel("Arrival")).toHaveValue("2027-05-12");
    await expect(page.locator(".error-summary")).toHaveCount(0);
  });

  test("peak-season minimum stay", async ({ page }) => {
    await open(page);
    await setDates(page, "2027-07-10", "2027-07-12");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator(".error-summary")).toContainText("at least 3 nights");
  });

  test("guest capacity disables suites that are too small", async ({ page }) => {
    await open(page, "?in=2027-05-12&out=2027-05-16");
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Increase Adults" }).click();
    await expect(page.locator("#field-adults output")).toHaveText("4");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("radio", { name: /Terrace Room/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: /Sea Suite/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: /Cliff Suite/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: /Villa Calvessa/ })).toBeEnabled();
    await expect(page.locator(".room-option").first()).toContainText("too small for your party");
    // cannot continue without a room
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator(".error-summary")).toContainText("Choose a suite to continue.");
  });

  test("guest steppers respect the 6-guest cap", async ({ page }) => {
    await open(page);
    const incA = page.getByRole("button", { name: "Increase Adults" });
    const incC = page.getByRole("button", { name: "Increase Children" });
    for (let i = 0; i < 6; i++) if (await incA.isEnabled()) await incA.click();
    await expect(page.locator("#field-adults output")).toHaveText("6");
    await expect(incA).toBeDisabled();
    await expect(incC).toBeDisabled();
  });

  test("price breakdown is calculated correctly", async ({ page }) => {
    // 2 high (29–30 Jun) + 2 peak (1–2 Jul) nights, Cliff Suite, 3 adults + 1 child, half board, sail + transfer + spa
    await open(page, "?in=2027-06-29&out=2027-07-03&a=3&c=1&room=cliff-suite&board=half&x=sail,transfer,spa&step=4");
    const total = page.getByTestId("total");
    await expect(total).toHaveText("€8,332");
    const summary = page.locator(".summary__table");
    await expect(summary).toContainText("2 nights × high season at €1,150");
    await expect(summary).toContainText("€2,300");
    await expect(summary).toContainText("2 nights × peak season at €1,380");
    await expect(summary).toContainText("€2,760");
    await expect(summary).toContainText("€840"); // extra adult + child
    await expect(summary).toContainText("€1,320"); // half board
    await expect(summary).toContainText("€42"); // levy
  });

  test("room selection, URL state, reload and language switch keep the configuration", async ({ page }) => {
    await open(page, "?in=2027-05-12&out=2027-05-16");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Sea Suite/ }).check({ force: true });
    await page.getByRole("radio", { name: /Half board/ }).check({ force: true });
    await expect(page).toHaveURL(/room=sea-suite/);
    await expect(page).toHaveURL(/board=half/);
    await expect(page).toHaveURL(/step=2/);
    await page.reload();
    await expect(page.getByRole("radio", { name: /Sea Suite/ })).toBeChecked();
    await expect(page.getByTestId("total")).toHaveText("€3,348");
    await page.getByRole("link", { name: "Read this page in Arabic" }).click();
    await expect(page).toHaveURL(/\/ar\/stay\/\?.*room=sea-suite/);
    await expect(page.locator(".booking")).toHaveAttribute("data-hydrated", "true");
    await expect(page.getByRole("radio", { name: /جناح البحر/ })).toBeChecked();
    await expect(page.getByTestId("total")).toContainText("3,348");
  });

  test("reset clears the form and the URL", async ({ page }) => {
    await open(page, "?in=2027-05-12&out=2027-05-16&room=sea-suite&step=3&x=sail");
    await expect(page.getByRole("checkbox", { name: /Sunset sail/ })).toBeChecked();
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByLabel("Arrival")).toHaveValue("");
    await expect(page).toHaveURL(/\/en\/stay\/$/);
    await expect(page.locator(".summary__empty")).toBeVisible();
  });

  test("invalid deep link falls back to step 1 with errors", async ({ page }) => {
    await open(page, "?in=2027-01-10&out=2027-01-12&room=sea-suite&step=4");
    await expect(page.getByRole("heading", { name: /Dates & guests/ })).toBeVisible();
    await expect(page.locator(".error-summary")).toContainText("closed from November to March");
  });

  test("complete mobile flow to the simulated confirmation @mobile", async ({ page }) => {
    const errors = trackErrors(page);
    await open(page);
    await setDates(page, "2027-09-20", "2027-09-24");
    await page.getByRole("button", { name: "Increase Children" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Cliff Suite/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("checkbox", { name: /Private terrace dinner/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: /Review your indicative stay/ })).toBeVisible();
    // bottom sheet with the total; details expand on demand
    const toggle = page.getByRole("button", { name: "Show price details" });
    if (await toggle.isVisible()) {
      await toggle.click();
      await expect(page.getByRole("button", { name: "Hide price details" })).toHaveAttribute("aria-expanded", "true");
    }
    // 4 high nights × 1150 + child 4×70 + breakfast 4×(2×35+18) + dinner 280 + levy 28
    await expect(page.getByTestId("total")).toHaveText("€5,540");
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Send simulated request" }).click();
    await expect(page.getByRole("heading", { name: "Simulation complete" })).toBeFocused();
    await expect(page.getByText(/AEL-DEMO-/)).toBeVisible();
    await expect(page.getByText("nothing has been sent, reserved or charged")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Arabic flow uses RTL and Arabic copy @mobile", async ({ page }) => {
    await open(page, "?in=2027-05-12&out=2027-05-14&a=1", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.getByRole("button", { name: "متابعة" }).click();
    await expect(page.getByRole("heading", { name: /اختر جناحًا/ })).toBeVisible();
    await expect(page.locator(".field__hint").first()).toContainText("بالغ واحد");
  });

  test("hero quick-booking hands dates to the booking page", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/");
    await page.getByLabel("Arrival").fill("2027-05-12");
    await page.getByLabel("Departure").fill("2027-05-15");
    await page.getByLabel("Adults").selectOption("3");
    await page.getByRole("button", { name: "See suites & prices" }).click();
    await expect(page).toHaveURL(/\/en\/stay\/\?.*in=2027-05-12/);
    await expect(page.getByRole("heading", { name: /Choose a suite/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Terrace Room/ })).toBeDisabled();
  });
});
