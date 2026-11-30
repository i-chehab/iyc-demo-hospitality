import en, { type Dict } from "./en";
import ar from "./ar";

export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v);
}

export function getDict(locale: Locale): Dict {
  return locale === "ar" ? ar : en;
}

/** Replace {placeholders} in a template string. */
export function t(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Intl locale tags. Arabic keeps Latin digits so prices match native date inputs and receipts. */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", ar: "ar-u-nu-latn" };

export function formatEUR(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function formatDate(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export type { Dict };

/** Plural-aware labels (Arabic has dual and 3–10 forms). */
export function nightsLabel(n: number, locale: Locale): string {
  if (locale === "ar") {
    if (n === 1) return "ليلة واحدة";
    if (n === 2) return "ليلتان";
    if (n >= 3 && n <= 10) return `${n} ليالٍ`;
    return `${n} ليلة`;
  }
  return n === 1 ? "1 night" : `${n} nights`;
}

export function guestsLabel(adults: number, children: number, locale: Locale): string {
  if (locale === "ar") {
    const a = adults === 1 ? "بالغ واحد" : adults === 2 ? "بالغان" : adults <= 10 ? `${adults} بالغين` : `${adults} بالغًا`;
    if (!children) return a;
    const c = children === 1 ? "طفل واحد" : children === 2 ? "طفلان" : children <= 10 ? `${children} أطفال` : `${children} طفلًا`;
    return `${a} و${c}`;
  }
  const a = adults === 1 ? "1 adult" : `${adults} adults`;
  if (!children) return a;
  return `${a}, ${children === 1 ? "1 child" : `${children} children`}`;
}

import pagesEn, { type PagesDict } from "./pages-en";
import pagesAr from "./pages-ar";
export type { PagesDict };

/** Copy for the inner pages (rooms, dining, spa, …). */
export function getPages(locale: Locale): PagesDict {
  return locale === "ar" ? pagesAr : pagesEn;
}
