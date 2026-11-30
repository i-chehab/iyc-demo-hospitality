import type { Metadata } from "next";
import { formatEUR, getPages, isLocale, t, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { CallToAction } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";
import { bookHref } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).experiences;
  return pageMeta(locale, "experiences/", p.metaTitle, p.metaDescription);
}

export default async function ExperiencesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const p = getPages(locale);
  const x = p.experiences;
  const per = (k: string) => (k === "booking" ? p.common.perBooking : k === "adult" ? p.common.perAdult : p.common.perPerson);
  return (
    <>
      <PageHero locale={locale} image="jetty" alt={x.heroAlt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.experiences }]} />
      <nav className="container jump-links" aria-label={x.eyebrow}>
        <ul>
          {x.groups.map((g) => (
            <li key={g.id}>
              <a href={`#exp-${g.id}`}>{g.title}</a>
            </li>
          ))}
        </ul>
      </nav>
      {x.groups.map((g, gi) => (
        <section key={g.id} id={`exp-${g.id}`} className={`section${gi % 2 ? " section--sand" : ""}`} aria-labelledby={`exp-${g.id}-title`}>
          <div className="container">
            <h2 id={`exp-${g.id}-title`} className="section-title">
              {g.title}
            </h2>
            <ul className="card-list">
              {g.items.map((it) => (
                <li key={it.name} className="info-card">
                  <h3 className="info-card__title">{it.name}</h3>
                  <p>{it.body}</p>
                  <p className="info-card__meta">
                    <span>{it.duration}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{it.price === 0 ? p.common.included : <>{t(p.common.from, { price: formatEUR(it.price, locale) })} {per(it.per)}</>}</span>
                  </p>
                  {it.extra ? (
                    <a className="btn btn--outline btn--small" href={bookHref(locale, `?x=${it.extra}`)} aria-label={`${p.common.addToStay}: ${it.name}`}>
                      {p.common.addToStay}
                    </a>
                  ) : (
                    <p className="info-card__note">{p.common.askOnArrival}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <CallToAction locale={locale} />
    </>
  );
}
