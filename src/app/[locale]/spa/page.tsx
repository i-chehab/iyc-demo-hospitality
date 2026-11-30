import type { Metadata } from "next";
import { formatEUR, getPages, isLocale, t, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { Feature } from "@/components/Feature";
import { CallToAction } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";
import { bookHref } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).spa;
  return pageMeta(locale, "spa/", p.metaTitle, p.metaDescription);
}

export default async function SpaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const p = getPages(locale);
  const x = p.spa;
  return (
    <>
      <PageHero locale={locale} image="spa-grotto" alt={x.heroAlt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.spa }]} />
      <section className="section" aria-labelledby="spa-intro-title">
        <div className="container intro__grid">
          <h2 id="spa-intro-title" className="section-title section-title--xl">
            {x.introTitle}
          </h2>
          <div className="intro__body">
            {x.intro.map((para) => (
              <p key={para.slice(0, 24)}>{para}</p>
            ))}
          </div>
        </div>
      </section>
      <section className="section rituals" aria-labelledby="rituals-title">
        <div className="container">
          <header className="section-head">
            <h2 id="rituals-title" className="section-title">
              {x.ritualsTitle}
            </h2>
            <p className="fine-print">{x.ritualsNote}</p>
          </header>
          <ul className="card-list">
            {x.rituals.map((r) => (
              <li key={r.name} className="info-card">
                <h3 className="info-card__title">{r.name}</h3>
                <p>{r.body}</p>
                <p className="info-card__meta">
                  <span>{r.duration}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{r.price === 0 ? p.common.included : <>{t(p.common.from, { price: formatEUR(r.price, locale) })} {p.common.perAdult}</>}</span>
                </p>
                {r.extra && (
                  <a className="btn btn--outline btn--small" href={bookHref(locale, `?x=${r.extra}`)} aria-label={`${p.common.addToStay}: ${r.name}`}>
                    {p.common.addToStay}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Feature id="grotto" image="jetty" alt={x.imageAlt2} title={x.facilitiesTitle} tone="sand" reverse>
        <ul className="ticks">
          {x.facilities.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <h3 className="subhead">{x.hoursTitle}</h3>
        <p>{x.hours}</p>
        <a className="btn btn--solid" href={bookHref(locale, "?x=spa")}>
          {x.cta}
        </a>
      </Feature>
      <CallToAction locale={locale} />
    </>
  );
}
