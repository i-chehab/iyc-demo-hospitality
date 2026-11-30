import type { Metadata } from "next";
import { getDict, getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { Amenities, Island, IycBand } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).about;
  return pageMeta(locale, "island/", p.metaTitle, p.metaDescription);
}

export default async function IslandPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  const x = p.about;
  return (
    <>
      <PageHero locale={locale} image="hero-night" alt={x.heroAlt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.island }]} />
      <section className="section" aria-labelledby="house-title">
        <div className="container intro__grid">
          <h2 id="house-title" className="section-title section-title--xl">
            {x.houseTitle}
          </h2>
          <div className="intro__body">
            {x.house.map((para) => (
              <p key={para.slice(0, 24)}>{para}</p>
            ))}
            <dl className="facts">
              {d.intro.facts.map((f) => (
                <div key={f.label} className="facts__item">
                  <dt>{f.label}</dt>
                  <dd>
                    <bdi>{f.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="fine-print">{d.intro.factsNote}</p>
          </div>
        </div>
      </section>
      <Island locale={locale} />
      <section className="section section--sand" aria-labelledby="getting-title">
        <div className="container">
          <h2 id="getting-title" className="section-title">
            {x.gettingTitle}
          </h2>
          <ul className="card-list card-list--3">
            {x.getting.map((g) => (
              <li key={g.mode} className="info-card">
                <h3 className="info-card__title">{g.mode}</h3>
                <p>{g.body}</p>
              </li>
            ))}
          </ul>
          <p className="fine-print">{x.gettingNote}</p>
        </div>
      </section>
      <section className="section" aria-labelledby="season-title">
        <div className="container">
          <h2 id="season-title" className="section-title">
            {x.seasonTitle}
          </h2>
          <dl className="season-list">
            {x.seasons.map((s) => (
              <div key={s.name}>
                <dt>{s.name}</dt>
                <dd>{s.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <Amenities locale={locale} />
      <IycBand locale={locale} />
    </>
  );
}
