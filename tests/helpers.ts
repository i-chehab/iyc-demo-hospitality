import { expect, type Page } from "@playwright/test";

/** Freeze the visitor's clock so date validation is deterministic. */
export async function freezeToday(page: Page, iso = "2026-11-29T10:00:00") {
  await page.clock.setFixedTime(new Date(iso));
}

/** Collect console errors and uncaught exceptions for the page. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

export async function expectNoHorizontalOverflow(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw, "page should not scroll horizontally").toBeLessThanOrEqual(cw);
}

/** Every page of the site, relative to the locale root. */
export const ROUTES = [
  "",
  "rooms/",
  "rooms/terrace-room/",
  "rooms/sea-suite/",
  "rooms/cliff-suite/",
  "rooms/villa-calvessa/",
  "dining/",
  "spa/",
  "experiences/",
  "offers/",
  "gallery/",
  "explore/",
  "island/",
  "faq/",
  "stay/",
];
