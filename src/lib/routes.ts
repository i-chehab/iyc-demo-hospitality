import type { Locale } from "@/i18n";
import type { RoomId } from "./rooms";

/** Every content route of the site, relative to the locale root (trailing slash, static export). */
export const PAGES = ["rooms", "dining", "spa", "experiences", "offers", "island", "gallery", "explore", "faq", "stay"] as const;
export type PageKey = (typeof PAGES)[number];

export function href(locale: Locale, page?: PageKey | "", query = ""): string {
  return `/${locale}/${page ? `${page}/` : ""}${query}`;
}

export function roomHref(locale: Locale, id: RoomId): string {
  return `/${locale}/rooms/${id}/`;
}

/** Booking deep link; `query` is a ready-made query string such as "?room=sea-suite". */
export function bookHref(locale: Locale, query = ""): string {
  return href(locale, "stay", query);
}
