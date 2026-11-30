import { expect, test, type Page } from "@playwright/test";
import { ROUTES, expectNoHorizontalOverflow, trackErrors } from "./helpers";

/**
 * Editorial (AI-generated concept) image integration: placement, labelling, art direction, decoding,
 * loading behaviour and preservation of the CGI renders and interactive features.
 */

const AI_ALT = { en: /^AI-generated concept image/, ar: /^صورة مفاهيمية مولّدة بالذكاء الاصطناعي/ };
const AI_LABEL = { en: /AI-generated concept image|AI concept/, ar: /مولّدة بالذكاء الاصطناعي/ };
const CGI_BADGE = { en: "CGI render — not a photograph", ar: "صورة مولّدة حاسوبيًا — ليست صورة فوتوغرافية" };

/** Scroll the whole page so lazy images load, then wait until every <img> on it has decoded. */
async function loadAllImages(page: Page) {
  await page.evaluate(async () => {
    // instant: the site uses smooth scrolling, which would never reach lazy images in time
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForFunction(() => [...document.images].filter((i) => i.closest("dialog") === null && i.checkVisibility()).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15_000 });
}

/** Every rendered AI image: its URL, alt and whether a matching AI label sits in the same container. */
async function aiImages(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("img")]
      .filter((img) => (img.currentSrc || img.src).includes("/images/ai-"))
      .map((img) => {
        const box = img.closest(".hero__media, .page-hero__media, .feature__media, .room-card, .gallery__item, .lightbox__figure");
        const labels = box ? [...box.querySelectorAll(".cgi-chip, .cgi-badge")].map((e) => ({ text: e.textContent?.trim() ?? "", ai: e.classList.contains("cgi-chip--ai") || e.getAttribute("data-kind") === "ai" })) : [];
        return { src: img.currentSrc || img.src, alt: img.alt, box: box?.className ?? null, labels, decoded: img.complete && img.naturalWidth > 0 };
      }),
  );
}

for (const locale of ["en", "ar"] as const) {
  test(`home hero opens on the AI editorial image, decoded and labelled (${locale})`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(`/${locale}/`);
    const img = page.locator(".hero__layer--editorial img");
    await expect(img).toHaveAttribute("alt", AI_ALT[locale]);
    await expect(img).toHaveAttribute("fetchpriority", "high");
    await expect(img).toHaveAttribute("loading", "eager");
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const src = await img.evaluate((i: HTMLImageElement) => i.currentSrc);
    expect(src).toMatch(/\/images\/ai-hero-day-\d+\.avif$/); // landscape art direction on desktop, AVIF first
    await expect(page.locator(".hero .cgi-badge")).toHaveAttribute("data-kind", "ai");
    await expect(page.locator(".hero .cgi-badge")).toHaveText(AI_LABEL[locale]);
    // the matched CGI pair is not downloaded until the visitor reaches for the lighting switch
    await expect(page.locator(".hero__layer--day img, .hero__layer--night img")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`blue hour switches to the matched CGI pair and back (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    const night = page.locator('input[name="hero-light"][value="night"]');
    const day = page.locator('input[name="hero-light"][value="day"]');
    await night.check({ force: true });
    await expect(page.locator(".hero")).toHaveAttribute("data-mode", "night");
    const nightImg = page.locator(".hero__layer--night img");
    const dayImg = page.locator(".hero__layer--day img");
    await expect.poll(() => nightImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect.poll(() => dayImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    expect(await nightImg.evaluate((i: HTMLImageElement) => i.currentSrc)).toMatch(/\/images\/hero-night-\d+\./);
    expect(await dayImg.evaluate((i: HTMLImageElement) => i.currentSrc)).toMatch(/\/images\/hero-day-\d+\./);
    await expect(page.locator(".hero .cgi-badge")).toHaveText(CGI_BADGE[locale]);
    await expect.poll(() => page.locator(".hero__layer--editorial").evaluate((e) => getComputedStyle(e).opacity)).toBe("0");
    await expect(page.locator(".hero__layer--editorial")).toHaveAttribute("aria-hidden", "true");
    await day.check({ force: true });
    await expect.poll(() => page.locator(".hero__layer--editorial").evaluate((e) => getComputedStyle(e).opacity), { timeout: 5000 }).toBe("1");
    await expect(page.locator(".hero .cgi-badge")).toHaveAttribute("data-kind", "ai");
  });

  test(`every AI image is labelled in context and has localized alt text (${locale})`, async ({ page }) => {
    const seen = new Set<string>();
    for (const route of ROUTES) {
      await page.goto(`/${locale}/${route}`);
      await loadAllImages(page);
      for (const img of await aiImages(page)) {
        const where = `${route || "home"} ${img.src}`;
        seen.add(img.src.replace(/^.*\/images\/(ai-[a-z-]+?)-\d+\..*$/, "$1"));
        expect(img.decoded, where).toBe(true);
        expect(img.box, where).not.toBeNull();
        expect(img.labels.some((l) => l.ai && AI_LABEL[locale].test(l.text)), where).toBe(true);
        expect(img.labels.filter((l) => !l.ai), `${where} must not carry a CGI label`).toEqual([]);
        if (img.alt) expect(img.alt, where).toMatch(AI_ALT[locale]);
      }
    }
    // all five supplied images are placed somewhere
    for (const name of ["ai-hero-day", "ai-hero-night", "ai-suite", "ai-villa-dusk", "ai-dining"]) expect([...seen], name).toContain(name);
  });
}

test("villa, dining and gallery placements; CGI renders and booking thumbnails are kept", async ({ page }) => {
  // villa page: AI concept hero, CGI renders still in its gallery
  await page.goto("/en/rooms/villa-calvessa/");
  await expect(page.locator(".page-hero__media img")).toHaveAttribute("src", /\/images\/ai-villa-dusk-/);
  await expect(page.locator(".page-hero .cgi-badge__long")).toHaveText("AI-generated concept image — illustrative, not a photograph");
  await expect(page.locator(".page-hero .cgi-badge__long")).toBeVisible();
  const strip = page.locator("#room-gallery .gallery__item img");
  await expect(strip).toHaveCount(3);
  await expect(strip.nth(1)).toHaveAttribute("src", /\/images\/villa-dusk-/);
  await expect(strip.nth(2)).toHaveAttribute("src", /\/images\/card-villa-/);
  await expect(page.locator("#room-gallery .gallery__item").nth(1)).toContainText("CGI");
  // the Sea Suite keeps its CGI renders (the AI suite image is not presented as the Sea Suite)
  await page.goto("/en/rooms/sea-suite/");
  await expect(page.locator(".page-hero__media img")).toHaveAttribute("src", /\/images\/suite-\d+/);
  await expect(page.locator(".page-hero .cgi-badge")).toHaveText(CGI_BADGE.en);
  expect(await page.locator('.page-hero img[src*="/images/ai-"], #room-gallery img[src*="/images/ai-"]').count()).toBe(0);
  // rooms listing: villa card uses the AI crop with an AI chip; the others stay CGI
  await page.goto("/en/rooms/");
  const villaCard = page.locator(".room-card", { has: page.locator("#room-villa-calvessa") });
  await expect(villaCard.locator("img")).toHaveAttribute("src", /\/images\/ai-card-villa-/);
  await expect(villaCard.locator(".cgi-chip")).toHaveText("AI concept");
  await expect(page.locator(".room-card", { has: page.locator("#room-sea-suite") }).locator(".cgi-chip")).toHaveText("CGI");
  // dining: AI concept in the menu feature with a note; the CGI long-table hero is unchanged
  await page.goto("/en/dining/");
  await expect(page.locator(".page-hero__media img")).toHaveAttribute("src", /\/images\/dining-night-/);
  await expect(page.locator("#menu-title").locator("xpath=ancestor::section").locator(".feature__media img")).toHaveAttribute("src", /\/images\/ai-dining-/);
  await expect(page.getByText("not an exact view of Salina")).toBeVisible();
  // booking: room thumbnails (part of the booking step) are unchanged CGI cards
  await page.goto("/en/stay/?in=2027-09-20&out=2027-09-24&adults=2&step=2");
  const thumbs = await page.locator(".room-option__media img").evaluateAll((els) => els.map((e) => (e as HTMLImageElement).getAttribute("src")));
  expect(thumbs.length).toBe(4);
  expect(thumbs.every((s) => s && !s.includes("/images/ai-"))).toBe(true);
});

test("disclosure, FAQ and footer describe AI concept images accurately (en + ar)", async ({ page }) => {
  await page.goto("/en/faq/");
  await expect(page.locator(".disclosure")).toContainText("AI-generated concepts (labelled), not photographs");
  await expect(page.locator(".disclosure")).toContainText("fictional");
  await page.getByText("Are the images photographs?").click();
  await expect(page.getByText(/not exact representations of the rooms and not real client work/)).toBeVisible();
  await page.goto("/ar/faq/");
  await expect(page.locator(".disclosure")).toContainText("أو بالذكاء الاصطناعي كما هو موسوم");
  await expect(page.locator(".disclosure")).toContainText("من نسج الخيال");
  // pages stay out of search indexes
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("no remote requests while viewing pages with editorial images", async ({ page }) => {
  const remote: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith("http://localhost") && !u.startsWith("data:") && !u.startsWith("blob:")) remote.push(u);
  });
  for (const path of ["/en/", "/ar/", "/en/rooms/villa-calvessa/", "/en/dining/", "/ar/gallery/"]) {
    await page.goto(path);
    await loadAllImages(page);
  }
  expect(remote).toEqual([]);
});

for (const width of [320, 375, 412, 1440, 1536]) {
  test(`hero art direction, no overflow and no layout shift at ${width}px`, async ({ browser }) => {
    const height = width >= 1024 ? 900 : 800;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    for (const locale of ["en", "ar"]) {
      await page.goto(`/${locale}/`);
      await page.evaluate(() => document.fonts.ready);
      const img = page.locator(".hero__layer--editorial img");
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
      const src = await img.evaluate((i: HTMLImageElement) => i.currentSrc);
      // portrait crop on narrow screens (hero media is taller than 4:5), landscape on desktop
      if (width < 1024) expect(src, `${locale} ${width}`).toMatch(/ai-hero-day-portrait-\d+\.avif$/);
      else expect(src, `${locale} ${width}`).toMatch(/ai-hero-day-\d+\.avif$/);
      // the image fills its layer and the badge stays on screen
      const [pic, layer, badge] = await Promise.all([
        page.locator(".hero__layer--editorial .picture").boundingBox(),
        page.locator(".hero__layer--editorial").boundingBox(),
        page.locator(".hero .cgi-badge").boundingBox(),
      ]);
      expect(Math.abs((pic?.height ?? 0) - (layer?.height ?? 1))).toBeLessThan(2);
      expect(badge!.x).toBeGreaterThanOrEqual(0);
      expect(badge!.x + badge!.width).toBeLessThanOrEqual(width + 0.5);
      await expectNoHorizontalOverflow(page);
      // the editorial picture keeps its box from first paint (explicit dimensions, fixed-height layer)
      expect(Math.abs((pic?.width ?? 0) - (layer?.width ?? 1))).toBeLessThan(2);
      await page.waitForTimeout(300);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      test.info().annotations.push({ type: "cls", description: `${locale} ${width}px: ${cls.toFixed(3)}` });
      expect(cls, `${locale} ${width} CLS`).toBeLessThan(0.05);
    }
    await ctx.close();
  });
}

test("mobile device picks the portrait crop and no hidden-locale or CGI hero files @mobile-only @mobile", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  await page.goto("/en/");
  const img = page.locator(".hero__layer--editorial img");
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  expect(await img.evaluate((i: HTMLImageElement) => i.currentSrc)).toMatch(/ai-hero-day-portrait-753\.avif$/);
  await page.waitForLoadState("load");
  const heroFiles = requested.filter((u) => /\/images\/(ai-)?hero-(day|night)/.test(u));
  // exactly one hero file: the portrait AVIF. Not the landscape version, not the CGI pair.
  expect(heroFiles).toHaveLength(1);
});
