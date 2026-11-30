import type { Metadata } from "next";
import { getDict, getPages, isLocale, type Locale } from "@/i18n";
import { Breadcrumbs } from "@/components/PageHero";
import { ModeProvider } from "@/components/ModeProvider";
import { Explore } from "@/components/explore/Explore";
import { pageMeta } from "@/lib/meta";
import { href } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).explorePage;
  return pageMeta(locale, "explore/", p.metaTitle, p.metaDescription);
}

export default async function ExplorePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  return (
    <ModeProvider>
      <div className="explore-page">
        <div className="container explore-page__head">
          <Breadcrumbs locale={locale} items={[{ label: p.nav.explore }]} light />
        </div>
        <Explore copy={d.explore} mode={p.mode} rtl={d.dir === "rtl"} lede={p.explorePage.lede} asPage />
        <nav className="container explore-page__next" aria-labelledby="explore-next">
          <h2 id="explore-next" className="subhead subhead--lg">
            {p.explorePage.nextTitle}
          </h2>
          <ul>
            <li>
              <a className="link-arrow" href={href(locale, "rooms")}>
                {p.nav.rooms}
              </a>
            </li>
            <li>
              <a className="link-arrow" href={href(locale, "spa")}>
                {p.nav.spa}
              </a>
            </li>
            <li>
              <a className="link-arrow" href={href(locale, "dining")}>
                {p.nav.dining}
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </ModeProvider>
  );
}
