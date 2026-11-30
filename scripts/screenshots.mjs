#!/usr/bin/env node
/**
 * Captures the representative screenshots in docs/screenshots from a running preview.
 *   pnpm build && pnpm start   (in another terminal)   then   node scripts/screenshots.mjs
 * Chromium with software WebGL (SwiftShader) — fine for composition, says nothing about GPU speed.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, devices } from "@playwright/test";

const BASE = process.env.BASE_URL || "http://localhost:4176";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "docs", "screenshots");
fs.mkdirSync(OUT, { recursive: true });
const FROZEN = new Date("2026-11-29T10:00:00");

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const phone = { ...devices["Pixel 7"] };

const shots = [
  { name: "01-en-desktop-home-hero-day", ctx: desktop, url: "/en/" },
  { name: "02-en-desktop-home-hero-bluehour", ctx: desktop, url: "/en/?light=night", wait: 1500 },
  { name: "03-en-desktop-home-rooms-dining", ctx: desktop, url: "/en/", scrollTo: "#home-dining-title", offset: -420 },
  { name: "04-en-desktop-rooms-listing", ctx: desktop, url: "/en/rooms/", scrollTo: ".rooms__grid", offset: -120 },
  { name: "05-en-desktop-room-detail-hero", ctx: desktop, url: "/en/rooms/terrace-room/" },
  { name: "06-en-desktop-room-detail-rates-book", ctx: desktop, url: "/en/rooms/sea-suite/", scrollTo: "#rates-title", offset: -110 },
  { name: "07-en-desktop-dining", ctx: desktop, url: "/en/dining/" },
  { name: "08-en-desktop-spa", ctx: desktop, url: "/en/spa/" },
  { name: "09-en-desktop-offers", ctx: desktop, url: "/en/offers/", scrollTo: ".offer-grid", offset: -110 },
  { name: "10-en-desktop-gallery-filter", ctx: desktop, url: "/en/gallery/", scrollTo: ".gallery__filters", offset: -100, click: "Rooms" },
  { name: "11-en-desktop-explore-3d", ctx: desktop, url: "/en/explore/", waitFor: '.explore__stage[data-status="ready"]', click: "Sea-cave spa" },
  { name: "12-en-desktop-explore-fallback-nowebgl", ctx: desktop, url: "/en/explore/", args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] },
  { name: "13-en-desktop-booking-review-offer", ctx: desktop, url: "/en/stay/?in=2027-05-03&out=2027-05-10&room=sea-suite&offer=slow-spring&step=4" },
  { name: "14-ar-desktop-home-hero", ctx: desktop, url: "/ar/" },
  { name: "15-ar-desktop-room-detail", ctx: desktop, url: "/ar/rooms/cliff-suite/" },
  { name: "16-en-mobile-experiences", ctx: phone, url: "/en/experiences/" },
  { name: "17-ar-mobile-menu", ctx: phone, url: "/ar/rooms/", click: "القائمة" },
  { name: "18-ar-mobile-booking-summary", ctx: phone, url: "/ar/stay/?in=2027-09-20&out=2027-09-24&c=1&room=cliff-suite&x=dinner&step=4", click: "إظهار تفاصيل السعر" },
];

for (const s of shots) {
  const browser = await chromium.launch({ args: s.args ?? [] });
  const context = await browser.newContext(s.ctx);
  const page = await context.newPage();
  await page.clock.setFixedTime(FROZEN);
  await page.goto(BASE + s.url, { waitUntil: "networkidle" });
  if (s.scrollTo) {
    await page.locator(s.scrollTo).first().scrollIntoViewIfNeeded();
    await page.evaluate(([sel, off]) => {
      const el = document.querySelector(sel);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + off, behavior: "instant" });
    }, [s.scrollTo, s.offset ?? 0]);
  }
  if (s.waitFor) await page.locator(s.waitFor).waitFor({ timeout: 20000 });
  if (s.click) await page.getByRole("button", { name: s.click, exact: typeof s.click === "string" }).first().click();
  await page.waitForTimeout(s.wait ?? 1200);
  const file = path.join(OUT, `${s.name}.png`);
  await page.screenshot({ path: file });
  console.log("✓", path.relative(process.cwd(), file));
  await browser.close();
}
