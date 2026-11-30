import { expect, test, type Page } from "@playwright/test";
import { ROUTES, expectNoHorizontalOverflow, freezeToday, trackErrors } from "./helpers";

async function booking(page: Page) {
  await expect(page.locator(".booking")).toHaveAttribute("data-hydrated", "true");
}

test.describe("routes", () => {
  for (const locale of ["en", "ar"] as const) {
    test(`every ${locale} route loads directly with one h1, metadata and no console errors @mobile`, async ({ page }) => {
      const errors = trackErrors(page);
      for (const r of ROUTES) {
        const path = `/${locale}/${r}`;
        const res = await page.goto(path);
        expect(res?.status(), path).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(page.locator("h1"), path).toHaveCount(1);
        await expect(page).toHaveTitle(/Aelvora|إيلفورا/);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/${locale}/${r.replace(/\//g, "\\/")}$`));
        await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute("href", new RegExp(`/ar/${r.replace(/\//g, "\\/")}$`));
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
        await expect(page.locator(".disclosure")).toBeVisible();
        if (r && r !== "stay/" && r !== "explore/") await expect(page.locator(".page-hero .breadcrumbs")).toBeVisible();
      }
      expect(errors).toEqual([]);
    });
  }

  test("primary navigation marks the current page", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const [path, name] of [
      ["/en/rooms/", "Rooms & Suites"],
      ["/en/rooms/sea-suite/", "Rooms & Suites"],
      ["/en/dining/", "Dining"],
      ["/en/spa/", "Spa"],
      ["/en/experiences/", "Experiences"],
      ["/en/offers/", "Offers"],
      ["/en/island/", "The Island"],
      ["/en/gallery/", "Gallery"],
    ] as const) {
      await page.goto(path);
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    }
  });

  test("every primary nav link navigates to its page", async ({ page }) => {
    await page.goto("/en/");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const [name, h1] of [
      ["Rooms & Suites", /all facing west/],
      ["Dining", /One long table/],
      ["Spa", /sea-cave spa/i],
      ["Experiences", /Small things/],
      ["Offers", /Reasons to come/],
      ["The Island", /Calvessa/],
      ["Gallery", /Light, lime and water/],
    ] as const) {
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText(h1);
    }
  });

  test("language switch on a room page keeps the room", async ({ page }) => {
    await page.goto("/en/rooms/cliff-suite/");
    await page.getByRole("link", { name: "Read this page in Arabic" }).click();
    await expect(page).toHaveURL(/\/ar\/rooms\/cliff-suite\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("جناح الجرف");
    await page.getByRole("link", { name: "اقرأ هذه الصفحة بالإنجليزية" }).click();
    await expect(page).toHaveURL(/\/en\/rooms\/cliff-suite\/$/);
  });

  test("breadcrumbs lead back up the hierarchy", async ({ page }) => {
    await page.goto("/en/rooms/villa-calvessa/");
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Villa Calvessa");
    await crumbs.getByRole("link", { name: "Rooms & Suites" }).click();
    await expect(page).toHaveURL(/\/en\/rooms\/$/);
    await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/en\/$/);
  });
});

test.describe("journeys", () => {
  test("discover a room, check dates on its page and land on the booking flow with the room selected", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Rooms & Suites", exact: true }).click();
    await page.getByRole("heading", { name: "Sea Suite", level: 2 }).getByRole("link").click();
    await expect(page).toHaveURL(/\/en\/rooms\/sea-suite\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sea Suite");
    // seasonal rate table matches the catalogue
    const rates = page.locator(".rates .data-table");
    await expect(rates).toContainText("€640");
    await expect(rates).toContainText("€820");
    await expect(rates).toContainText("€980");
    await page.getByRole("link", { name: "Check dates for Sea Suite" }).click();
    await page.getByLabel("Arrival").fill("2027-05-12");
    await page.getByLabel("Departure").fill("2027-05-16");
    await page.getByRole("button", { name: "See price for these dates" }).click();
    await expect(page).toHaveURL(/\/en\/stay\/\?.*room=sea-suite/);
    await booking(page);
    await expect(page.getByRole("heading", { name: /Choose a suite/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Sea Suite/ })).toBeChecked();
    // 4 × €640 + breakfast 4 × 2 × €35 + levy 2 × 4 × €3.50
    await expect(page.getByTestId("total")).toHaveText("€2,868");
  });

  test("room card 'Choose this suite' preselects the room", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/rooms/");
    await page.getByRole("link", { name: "Choose this suite" }).nth(2).click();
    await expect(page).toHaveURL(/room=cliff-suite/);
    await booking(page);
    await page.getByLabel("Arrival").fill("2027-09-20");
    await page.getByLabel("Departure").fill("2027-09-23");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("radio", { name: /Cliff Suite/ })).toBeChecked();
  });

  test("an offer opens the booking review with the discount itemised; removing it restores the price", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/offers/");
    await page.locator("#offer-slow-spring").getByRole("link", { name: "Try this offer" }).click();
    await booking(page);
    await expect(page.getByRole("heading", { name: /Review your indicative stay/ })).toBeVisible();
    await expect(page.locator(".offer-notice")).toContainText("Seven nights, pay six is applied");
    // 7 × €640 + breakfast 7 × 2 × €35 + levy 2 × 7 × €3.50 = €5,019; seventh night free (−€640)
    await expect(page.getByTestId("offer-line")).toContainText("−€640");
    await expect(page.getByTestId("total")).toHaveText("€4,379");
    await page.getByRole("button", { name: "Remove offer" }).click();
    await expect(page.getByTestId("total")).toHaveText("€5,019");
    await expect(page).not.toHaveURL(/offer=/);
  });

  test("an offer that does not apply explains why and adds no discount", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/stay/?in=2027-06-01&out=2027-06-08&room=sea-suite&offer=slow-spring&step=4");
    await booking(page);
    await expect(page.locator(".offer-notice")).toContainText("doesn’t apply");
    await expect(page.locator(".offer-notice")).toContainText("all nights must fall in the offer’s months");
    await expect(page.getByTestId("offer-line")).toContainText("—");
    // 7 high nights × €820 + breakfast 490 + levy 49
    await expect(page.getByTestId("total")).toHaveText("€6,279");
  });

  test("autumn and arrive-by-sea offers apply their own rules", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/offers/");
    await page.locator("#offer-autumn-table").getByRole("link", { name: "Try this offer" }).click();
    await booking(page);
    // 4 × €560 + half board 4 × 2 × €95 + levy €28 = €3,028; half board at breakfast price (−€480)
    await expect(page.getByTestId("offer-line")).toContainText("−€480");
    await expect(page.getByTestId("total")).toHaveText("€2,548");
    await page.goto("/en/offers/");
    await page.locator("#offer-arrive-by-sea").getByRole("link", { name: "Try this offer" }).click();
    await booking(page);
    // 4 × €1,150 + breakfast €280 + transfer €240 + levy €28 = €5,148; transfer included (−€240)
    await expect(page.getByTestId("offer-line")).toContainText("−€240");
    await expect(page.getByTestId("total")).toHaveText("€4,908");
    // switching to a room outside the offer explains why it no longer applies
    await page.getByRole("button", { name: /Edit\s*Suite/ }).click();
    await page.getByRole("radio", { name: /Sea Suite/ }).check({ force: true });
    await expect(page.locator(".offer-notice")).toContainText("available in other rooms only");
  });

  test("browser Back and Forward walk through the booking steps", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/stay/?in=2027-05-12&out=2027-05-16");
    await booking(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: /Choose a suite/ })).toBeVisible();
    await page.getByRole("radio", { name: /Sea Suite/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: /Optional extras/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: /Choose a suite/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Sea Suite/ })).toBeChecked();
    await page.goBack();
    await expect(page.getByRole("heading", { name: /Dates & guests/ })).toBeVisible();
    await expect(page.getByLabel("Arrival")).toHaveValue("2027-05-12");
    await page.goForward();
    await expect(page.getByRole("heading", { name: /Choose a suite/ })).toBeVisible();
    await expect(page.getByTestId("total")).toHaveText("€2,868");
  });

  test("experience and spa pages add extras to a stay", async ({ page }) => {
    await freezeToday(page);
    await page.goto("/en/experiences/");
    await page.getByRole("link", { name: "Add to a stay: Sunset sail to Faro di Ponente" }).click();
    await expect(page).toHaveURL(/\/en\/stay\/\?x=sail$/);
    await booking(page);
    await page.goto("/en/stay/?in=2027-05-12&out=2027-05-16&room=sea-suite&x=sail&step=3");
    await booking(page);
    await expect(page.getByRole("checkbox", { name: /Sunset sail/ })).toBeChecked();
    await page.goto("/en/spa/");
    await page.getByRole("link", { name: "Add to a stay: Sea-cave ritual" }).click();
    await expect(page).toHaveURL(/x=spa/);
  });

  test("gallery page filters by category and the lightbox follows the filter", async ({ page }) => {
    await page.goto("/en/gallery/");
    const items = page.locator(".gallery__item");
    // 13 CGI renders + 5 labelled AI concept images (one of them in Dining)
    await expect(items).toHaveCount(18);
    await page.getByRole("button", { name: "Dining", exact: true }).click();
    await expect(page.getByRole("button", { name: "Dining", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(items).toHaveCount(4);
    await expect(page.locator(".gallery__count")).toHaveText("4 images");
    await page.getByRole("button", { name: /View larger: The long table, late afternoon/ }).click();
    const dialog = page.getByRole("dialog", { name: "Image viewer" });
    await expect(dialog).toContainText("Image 1 of 4");
    await page.keyboard.press("ArrowLeft");
    await expect(dialog).toContainText("Image 4 of 4");
    await expect(dialog).toContainText("AI concept");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(items).toHaveCount(18);
  });

  test("room page gallery opens every image of that room", async ({ page }) => {
    await page.goto("/en/rooms/sea-suite/");
    await page.getByRole("button", { name: /View larger: Sea Suite, blue hour/ }).click();
    const dialog = page.getByRole("dialog", { name: "Image viewer" });
    await expect(dialog).toContainText("Image 2 of 3");
    await expect(dialog.locator("img")).toHaveAttribute("alt", /blue hour/);
  });

  test("FAQ answers expand and collapse", async ({ page }) => {
    await page.goto("/en/faq/");
    const q = page.getByText("Is there a minimum stay?");
    await q.click();
    await expect(page.getByText(/at least three nights for stays that include July or August/)).toBeVisible();
    await q.click();
    await expect(page.getByText(/at least three nights for stays that include July or August/)).toBeHidden();
  });

  test("Arabic room page: RTL, Arabic copy and isolated prices", async ({ page }) => {
    await page.goto("/ar/rooms/sea-suite/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("جناح البحر");
    await expect(page.locator(".rates .data-table bdi").first()).toContainText("640");
    await expect(page.getByRole("navigation", { name: "مسار التنقّل" })).toBeVisible();
  });
});

test.describe("mobile", () => {
  test("drawer navigation reaches inner pages @mobile-only @mobile", async ({ page }) => {
    await page.goto("/en/");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Spa", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/spa\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The sea-cave spa");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Book", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/stay\/$/);
  });

  for (const width of [320, 375, 412]) {
    test(`no horizontal overflow at ${width}px across inner pages`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 760 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      for (const path of ["/en/rooms/sea-suite/", "/ar/rooms/cliff-suite/", "/en/offers/", "/ar/experiences/", "/en/spa/", "/ar/gallery/", "/en/explore/", "/ar/faq/", "/ar/dining/"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await expectNoHorizontalOverflow(page);
      }
      // open drawer fits too
      await page.goto("/ar/");
      await page.getByRole("button", { name: "القائمة" }).click();
      await expectNoHorizontalOverflow(page);
      await ctx.close();
    });
  }
});
