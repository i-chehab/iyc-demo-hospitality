import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "../globals.css";
import { LOCALES, getDict, getPages, isLocale, type Locale } from "@/i18n";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Disclosure } from "@/components/Disclosure";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3eee6" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1b22" },
  ],
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const d = getDict(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: d.meta.title,
    description: d.meta.description,
    applicationName: "Aelvora — IYC concept demo",
    // A fictional resort should never be mistaken for a real listing in search results.
    robots: { index: false, follow: false },
    icons: { icon: "/favicon.svg" },
    alternates: {
      canonical: `/${locale}/`,
      languages: { en: "/en/", ar: "/ar/", "x-default": "/en/" },
    },
    openGraph: {
      type: "website",
      siteName: "Aelvora (IYC concept demo)",
      title: d.meta.title,
      description: d.meta.description,
      locale: locale === "ar" ? "ar" : "en_GB",
      alternateLocale: locale === "ar" ? ["en_GB"] : ["ar"],
      url: `/${locale}/`,
      images: [{ url: "/og/aelvora-og.jpg", width: 1200, height: 630, alt: d.meta.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: d.meta.title,
      description: d.meta.description,
      images: ["/og/aelvora-og.jpg"],
    },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale as Locale);
  return (
    <html lang={locale} dir={d.dir} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          {d.skip}
        </a>
        <Disclosure locale={locale as Locale} />
        <Header locale={locale as Locale} nav={d.nav} pnav={getPages(locale as Locale).nav} brand={d.brand} otherLangLabel={d.otherLangLabel} otherLangShort={d.otherLangShort} switchLangAria={d.switchLangAria} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer locale={locale as Locale} />
      </body>
    </html>
  );
}
