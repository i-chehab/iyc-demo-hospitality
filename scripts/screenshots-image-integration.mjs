#!/usr/bin/env node
/**
 * Review evidence for the AI editorial image integration, written to docs/screenshots/image-integration/
 * (never touches the earlier evidence in docs/screenshots/).
 *   pnpm build && pnpm start   (in another terminal)   then   node scripts/screenshots-image-integration.mjs
 * Each shot waits until every visible <img> in the viewport has decoded. Chromium only, software
 * WebGL (SwiftShader); says nothing about GPU performance or other browsers.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, devices } from "@playwright/test";

const BASE = process.env.BASE_URL || "http://localhost:4176";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "docs", "screenshots", "image-integration");
fs.mkdirSync(OUT, { recursive: true });

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const w375 = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const w320 = { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const pixel7 = { ...devices["Pixel 7"] }; // 412 CSS px

const shots = [
  { name: "01-en-desktop-home-hero-ai-day", ctx: desktop, url: "/en/" },
  { name: "02-ar-desktop-home-hero-ai-day", ctx: desktop, url: "/ar/" },
  { name: "03-en-desktop-home-hero-bluehour-cgi-pair", ctx: desktop, url: "/en/", check: 'input[name="hero-light"][value="night"]', wait: 2200 },
  { name: "04-en-mobile375-home-hero-ai-portrait", ctx: w375, url: "/en/" },
  { name: "05-ar-mobile320-home-hero-ai-portrait", ctx: w320, url: "/ar/" },
  { name: "06-en-pixel7-home-hero-ai-portrait", ctx: pixel7, url: "/en/" },
  { name: "07-en-desktop-villa-hero-ai", ctx: desktop, url: "/en/rooms/villa-calvessa/" },
  { name: "08-ar-desktop-villa-hero-ai", ctx: desktop, url: "/ar/rooms/villa-calvessa/" },
  { name: "09-en-desktop-villa-gallery-ai-and-cgi", ctx: desktop, url: "/en/rooms/villa-calvessa/", scrollTo: "#room-gallery", offset: -90 },
  { name: "10-en-desktop-rooms-listing-villa-card-ai", ctx: desktop, url: "/en/rooms/", scrollTo: "#room-cliff-suite", offset: -380 },
  { name: "11-en-desktop-dining-menu-feature-ai", ctx: desktop, url: "/en/dining/", scrollTo: "#menu-title", offset: -260 },
  { name: "12-ar-desktop-dining-menu-feature-ai", ctx: desktop, url: "/ar/dining/", scrollTo: "#menu-title", offset: -260 },
  { name: "13-en-desktop-gallery-ai-items", ctx: desktop, url: "/en/gallery/", scrollTo: ".gallery__item:nth-child(14)", offset: -100 },
  { name: "14-en-desktop-gallery-lightbox-ai-suite", ctx: desktop, url: "/en/gallery/", open: "View larger: A suite opening onto a pool terrace" },
  { name: "15-ar-desktop-gallery-lightbox-ai-bluehour", ctx: desktop, url: "/ar/gallery/", open: "عرض بحجم أكبر: شرفة مسبح في الساعة الزرقاء (منظر مستقلّ)" },
  { name: "16-en-pixel7-villa-hero-ai", ctx: pixel7, url: "/en/rooms/villa-calvessa/" },
  { name: "17-en-desktop-sea-suite-hero-cgi-unchanged", ctx: desktop, url: "/en/rooms/sea-suite/" },
  { name: "18-en-desktop-explore-3d-unchanged", ctx: desktop, url: "/en/explore/", waitFor: '.explore__stage[data-status="ready"]' },
];

async function imagesDecoded(page) {
  await page.waitForFunction(
    () =>
      [...document.images]
        .filter((i) => {
          if (!i.checkVisibility()) return false;
          const r = i.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
        })
        .every((i) => i.complete && i.naturalWidth > 0),
    null,
    { timeout: 20_000 },
  );
}

const browser = await chromium.launch();
for (const s of shots) {
  const ctx = await browser.newContext({ ...s.ctx, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(BASE + s.url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  if (s.waitFor) await page.waitForSelector(s.waitFor, { timeout: 30_000 });
  if (s.check) await page.locator(s.check).check({ force: true });
  if (s.scrollTo) {
    await page.evaluate(({ sel, off }) => {
      const el = document.querySelector(sel);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + off, behavior: "instant" });
    }, { sel: s.scrollTo, off: s.offset ?? 0 });
  }
  if (s.open) await page.getByRole("button", { name: s.open }).click();
  await page.waitForTimeout(s.wait ?? 600);
  await imagesDecoded(page);
  await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
  console.log("✓", s.name);
  await ctx.close();
}
await browser.close();
