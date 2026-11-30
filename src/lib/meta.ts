import type { Metadata } from "next";
import { getDict, type Locale } from "@/i18n";

/**
 * Per-route metadata: title, description, canonical + hreflang alternates and Open Graph.
 * `path` is relative to the locale root, e.g. "rooms/sea-suite/" ("" for home).
 * The site stays `noindex` (set in the locale layout) until the owner approves publication.
 */
export function pageMeta(locale: Locale, path: string, title: string, description: string, image = "/og/aelvora-og.jpg"): Metadata {
  const d = getDict(locale);
  const url = `/${locale}/${path}`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { en: `/en/${path}`, ar: `/ar/${path}`, "x-default": `/en/${path}` },
    },
    openGraph: {
      type: "website",
      siteName: "Aelvora (IYC concept demo)",
      title,
      description,
      url,
      locale: locale === "ar" ? "ar" : "en_GB",
      alternateLocale: locale === "ar" ? ["en_GB"] : ["ar"],
      images: [{ url: image, width: 1200, height: 630, alt: d.meta.ogAlt }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
