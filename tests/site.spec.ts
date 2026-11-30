import { expect, test } from "@playwright/test";
import { ROUTES, expectNoHorizontalOverflow, trackErrors } from "./helpers";

for (const locale of ["en", "ar"] as const) {
  test(`home renders in ${locale} with disclosure and no console errors @mobile`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(`/${locale}/`);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", locale);
    await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    await expect(page.locator(".disclosure")).toBeVisible();
    await expect(page.locator(".disclosure")).toContainText(locale === "ar" ? "عرض مفاهيمي من IYC" : "IYC concept demo");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(locale === "ar" ? "حيث تنتهي الشرفة" : "Where the terrace ends");
    // every home section is present (the 3D model now lives on its own page)
    for (const id of ["suites", "island", "gallery", "home-dining-title", "home-spa-title", "offers-teaser-title", "exp-teaser-title", "explore-teaser-title"]) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
    });
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
}

test("metadata: language alternates, social preview and noindex", async ({ page, request }) => {
  await page.goto("/en/");
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute("href", /\/ar\/$/);
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", /\/en\/$/);
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toMatch(/\/og\/aelvora-og\.jpg$/);
  const res = await request.get("/og/aelvora-og.jpg");
  expect(res.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page).toHaveTitle(/Aelvora/);
});

test("root gateway redirects to a language", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL(/\/(en|ar)\/$/);
});

test("day/blue-hour switch works with keyboard and swaps the hero render", async ({ page }) => {
  await page.goto("/en/");
  const day = page.getByRole("radio", { name: "Day" }).first();
  const night = page.getByRole("radio", { name: "Blue hour" }).first();
  await expect(day).toBeChecked();
  await day.focus();
  await page.keyboard.press("ArrowRight");
  await expect(night).toBeChecked();
  await expect(page.locator(".hero")).toHaveAttribute("data-mode", "night");
  await expect(page.locator(".hero__layer--night img")).toHaveAttribute("alt", /blue hour/);
  // remembered across reloads and shared with the 3D explore page
  await page.reload();
  await expect(page.locator(".hero")).toHaveAttribute("data-mode", "night");
  await page.goto("/en/explore/");
  await expect(page.locator("#explore")).toHaveAttribute("data-mode", "night");
});

test("language switch keeps the current page and hash", async ({ page }) => {
  await page.goto("/en/#suites");
  await page.getByRole("link", { name: "Read this page in Arabic" }).click();
  await expect(page).toHaveURL(/\/ar\/#suites$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("mobile menu opens, closes with Escape and returns focus @mobile-only @mobile", async ({ page }) => {
  await page.goto("/en/");
  const btn = page.getByRole("button", { name: "Menu" });
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  const nav = page.getByRole("navigation", { name: "Main" }).first();
  for (const name of ["Rooms & Suites", "Dining", "Spa", "Experiences", "Offers", "The Island", "Gallery", "Explore in 3D", "FAQ", "Book"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await expect(btn).toBeFocused();
});

test("gallery lightbox: keyboard open, arrows, Escape, focus returns", async ({ page }) => {
  await page.goto("/en/#gallery");
  const first = page.getByRole("button", { name: /View larger: The pool terrace/ });
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Image viewer" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Image 1 of 6");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toContainText("Image 2 of 6");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toContainText("Image 6 of 6");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
});

test("gallery swipe changes image on touch @mobile-only @mobile", async ({ page }) => {
  await page.goto("/en/#gallery");
  await page.getByRole("button", { name: /View larger: The pool terrace/ }).click();
  const dialog = page.getByRole("dialog", { name: "Image viewer" });
  const fig = dialog.locator("figure");
  const box = (await fig.boundingBox())!;
  const y = box.y + box.height / 2;
  await fig.dispatchEvent("pointerdown", { clientX: box.x + box.width * 0.8, clientY: y, pointerType: "touch" });
  await fig.dispatchEvent("pointerup", { clientX: box.x + box.width * 0.2, clientY: y + 5, pointerType: "touch" });
  await expect(dialog).toContainText("Image 2 of 6");
});

test("all interactive controls have accessible names; images have alt @mobile", async ({ page }) => {
  for (const path of ["/en/", "/ar/", "/en/stay/", "/en/rooms/", "/ar/rooms/cliff-suite/", "/en/offers/", "/en/gallery/", "/ar/spa/", "/en/faq/"]) {
    await page.goto(path);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], input, select, [role=button]")]
        .filter((el) => !(el as HTMLElement).closest("[aria-hidden=true]"))
        .filter((el) => {
          const e = el as HTMLElement;
          if (e.getAttribute("type") === "hidden") return false;
          const label = e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.textContent?.trim() || (e as HTMLInputElement).labels?.length;
          return !label;
        })
        .map((el) => el.outerHTML.slice(0, 120)),
    );
    expect(unnamed, path).toEqual([]);
    const noAlt = await page.locator("img:not([alt])").count();
    expect(noAlt, path).toBe(0);
  }
});

test("no horizontal overflow at 320px in both languages", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const path of [
    "/en/",
    "/ar/",
    "/en/rooms/",
    "/ar/rooms/villa-calvessa/",
    "/en/dining/",
    "/ar/offers/",
    "/en/gallery/",
    "/ar/island/",
    "/en/faq/",
    "/en/stay/?in=2027-05-12&out=2027-05-16&room=sea-suite&step=2",
    "/ar/stay/?in=2027-05-12&out=2027-05-16&room=sea-suite&step=4",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalOverflow(page);
  }
  await ctx.close();
});

test("reduced motion disables transitions", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/en/");
  const d = await page.locator(".hero__layer--day").evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(parseFloat(d)).toBeLessThan(0.05);
  const sb = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
  expect(sb).toBe("auto");
  await ctx.close();
});

test("internal links and assets resolve", async ({ page, request }) => {
  const urls = new Set<string>();
  for (const path of ROUTES.flatMap((r) => [`/en/${r}`, `/ar/${r}`])) {
    await page.goto(path);
    const found = await page.evaluate(() => [
      ...[...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href),
      ...[...document.querySelectorAll("img")].flatMap((i) => [i.currentSrc || i.src, ...(i.srcset ? i.srcset.split(",").map((s) => new URL(s.trim().split(" ")[0], location.href).href) : [])]),
      ...[...document.querySelectorAll("source")].flatMap((s) => (s as HTMLSourceElement).srcset.split(",").map((x) => new URL(x.trim().split(" ")[0], location.href).href)),
      ...[...document.querySelectorAll("link[rel=icon], link[rel=stylesheet]")].map((l) => (l as HTMLLinkElement).href),
    ]);
    found.filter((u) => u.startsWith("http://localhost")).forEach((u) => urls.add(u.split("#")[0]));
  }
  const bad: string[] = [];
  for (const u of urls) {
    const r = await request.get(u);
    if (r.status() >= 400) bad.push(`${r.status()} ${u}`);
  }
  expect(bad).toEqual([]);
  expect(urls.size).toBeGreaterThan(150);
});

test("inquiry CTA points to iyc.global and opens safely", async ({ page }) => {
  await page.goto("/en/");
  const cta = page.getByRole("link", { name: /Talk to IYC/ });
  await expect(cta).toHaveAttribute("href", "https://iyc.global/");
  await expect(cta).toHaveAttribute("rel", /noopener/);
  // no forms submit anywhere except the GET hand-off to the local booking page
  const actions = await page.locator("form").evaluateAll((fs) => fs.map((f) => (f as HTMLFormElement).getAttribute("action")));
  expect(actions.every((a) => a === "/en/stay/")).toBe(true);
});
