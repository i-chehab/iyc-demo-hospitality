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
  { name: "01-en-desktop-hero-day", ctx: desktop, url: "/en/" },
  { name: "02-en-desktop-hero-night", ctx: desktop, url: "/en/?light=night", wait: 1500 },
  { name: "03-en-desktop-narrative", ctx: desktop, url: "/en/", scrollTo: ".narrative__chapter:nth-child(3)" },
  { name: "04-en-desktop-suites", ctx: desktop, url: "/en/", scrollTo: "#suites" },
  { name: "05-en-desktop-explore-3d", ctx: desktop, url: "/en/", scrollTo: "#explore", waitFor: '.explore__stage[data-status="ready"]', click: "Sea-cave spa" },
  { name: "06-en-desktop-explore-fallback-nowebgl", ctx: desktop, url: "/en/", scrollTo: "#explore", args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] },
  { name: "07-en-desktop-booking-review", ctx: desktop, url: "/en/stay/?in=2027-06-29&out=2027-07-03&a=3&c=1&room=cliff-suite&board=half&x=sail,transfer&step=4" },
  { name: "08-ar-desktop-hero", ctx: desktop, url: "/ar/" },
  { name: "09-ar-desktop-booking-suite", ctx: desktop, url: "/ar/stay/?in=2027-05-12&out=2027-05-16&a=4&step=2" },
  { name: "10-en-mobile-hero", ctx: phone, url: "/en/" },
  { name: "11-en-mobile-booking-errors", ctx: phone, url: "/en/stay/?in=2027-12-01&out=2027-12-04&step=2" },
  { name: "12-ar-mobile-booking-summary", ctx: phone, url: "/ar/stay/?in=2027-09-20&out=2027-09-24&c=1&room=cliff-suite&x=dinner&step=4", click: "إظهار تفاصيل السعر" },
  { name: "13-ar-mobile-gallery-lightbox", ctx: phone, url: "/ar/", scrollTo: "#gallery", click: /عرض بحجم أكبر: شرفة المسبح/ },
];

for (const s of shots) {
  const browser = await chromium.launch({ args: s.args ?? [] });
  const context = await browser.newContext(s.ctx);
  const page = await context.newPage();
  await page.clock.setFixedTime(FROZEN);
  await page.goto(BASE + s.url, { waitUntil: "networkidle" });
  if (s.scrollTo) {
    await page.locator(s.scrollTo).first().scrollIntoViewIfNeeded();
    await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: "start" }), s.scrollTo);
  }
  if (s.waitFor) await page.locator(s.waitFor).waitFor({ timeout: 20000 });
  if (s.click) await page.getByRole("button", { name: s.click }).first().click();
  await page.waitForTimeout(s.wait ?? 1200);
  const file = path.join(OUT, `${s.name}.png`);
  await page.screenshot({ path: file });
  console.log("✓", path.relative(process.cwd(), file));
  await browser.close();
}
