import type { Metadata } from "next";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "./globals.css";
import en from "@/i18n/en";
import ar from "@/i18n/ar";
import pagesEn from "@/i18n/pages-en";
import pagesAr from "@/i18n/pages-ar";

export const metadata: Metadata = {
  title: `${pagesEn.notFound.metaTitle} · ${pagesAr.notFound.metaTitle}`,
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

/** Bilingual 404 for any unknown URL (static export serves it as 404.html). */
export default function GlobalNotFound() {
  const blocks = [
    { d: en, p: pagesEn, lang: "en" as const },
    { d: ar, p: pagesAr, lang: "ar" as const },
  ];
  return (
    <html lang="en">
      <body>
        <aside className="disclosure" aria-label={en.disclosure.label}>
          <p>
            <strong>{en.disclosure.label}</strong> — {en.disclosure.text}{" "}
            <span lang="ar" dir="rtl" className="disclosure__other">
              · {ar.disclosure.label}
            </span>
          </p>
        </aside>
        <main id="main" className="not-found container">
          {blocks.map(({ d, p, lang }) => (
            <section key={lang} lang={lang} dir={d.dir} className="not-found__block" aria-labelledby={`nf-${lang}`}>
              <p className="eyebrow">404 · {d.brand.name}</p>
              {lang === "en" ? (
                <h1 id={`nf-${lang}`} className="section-title">
                  {d.notFound.title}
                </h1>
              ) : (
                <h2 id={`nf-${lang}`} className="section-title">
                  {d.notFound.title}
                </h2>
              )}
              <p>{d.notFound.body}</p>
              <p className="subhead">{p.notFound.links}</p>
              <ul className="not-found__links">
                <li>
                  <a href={`/${lang}/`}>{d.notFound.home}</a>
                </li>
                <li>
                  <a href={`/${lang}/rooms/`}>{p.nav.rooms}</a>
                </li>
                <li>
                  <a href={`/${lang}/offers/`}>{p.nav.offers}</a>
                </li>
                <li>
                  <a href={`/${lang}/stay/`}>{p.nav.book}</a>
                </li>
              </ul>
            </section>
          ))}
        </main>
      </body>
    </html>
  );
}
