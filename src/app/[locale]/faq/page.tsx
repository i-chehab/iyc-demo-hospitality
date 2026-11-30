import type { Metadata } from "next";
import { getDict, getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { IycBand } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";
import { href } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).faq;
  return pageMeta(locale, "faq/", p.metaTitle, p.metaDescription);
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  const x = p.faq;
  return (
    <>
      <PageHero locale={locale} image="suite-night" alt={p.roomContent["sea-suite"].gallery[1].alt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.faq }]} compact />
      <div className="section">
        <div className="container faq">
          {x.groups.map((g, gi) => (
            <section key={g.title} className="faq__group" aria-labelledby={`faq-${gi}`}>
              <h2 id={`faq-${gi}`} className="subhead subhead--lg">
                {g.title}
              </h2>
              {g.items.map((it) => (
                <details key={it.q} className="faq__item">
                  <summary>{it.q}</summary>
                  <p>{it.a}</p>
                </details>
              ))}
            </section>
          ))}
          <p>
            <a className="btn btn--solid" href={href(locale, "stay")}>
              {d.booking.title}
            </a>
          </p>
        </div>
      </div>
      <IycBand locale={locale} />
    </>
  );
}
