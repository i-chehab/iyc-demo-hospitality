import { formatEUR, getDict, getPages, t, type Locale } from "@/i18n";
import { OFFERS, OFFER_IDS } from "@/lib/offers";
import { bookHref, href } from "@/lib/routes";
import type { ImageName } from "@/generated/images";
import { Picture } from "./Picture";
import { Icon } from "./Icons";

/** Offer cards; used on the home page (compact) and the offers page (with terms). */
export function OfferCards({ locale, withTerms, level = 3 }: { locale: Locale; withTerms?: boolean; level?: 2 | 3 }) {
  const o = getPages(locale).offers;
  const H = `h${level}` as "h2" | "h3";
  return (
    <ul className={`offer-grid${withTerms ? " offer-grid--full" : ""}`}>
      {OFFER_IDS.map((id) => {
        const c = o.items[id];
        const def = OFFERS[id];
        return (
          <li key={id} className="offer-card" id={`offer-${id}`}>
            <article aria-labelledby={`offer-${id}-title`}>
              <div className="offer-card__media">
                <Picture name={def.image as ImageName} alt={withTerms ? c.imageAlt : ""} sizes="(min-width: 960px) 33vw, 100vw" />
                <span className="cgi-chip">CGI</span>
              </div>
              <div className="offer-card__body">
                <p className="offer-card__tag">{c.tag}</p>
                <H id={`offer-${id}-title`} className="offer-card__title">
                  {c.name}
                </H>
                <p>{c.body}</p>
                {withTerms && (
                  <>
                    <h4 className="offer-card__terms-title">{o.termsTitle}</h4>
                    <ul className="ticks">
                      {c.terms.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </>
                )}
                <a className="btn btn--outline btn--small" href={bookHref(locale, def.sampleQuery + "&step=4")} aria-describedby={`offer-${id}-title`}>
                  {o.cta}
                </a>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

/** Three experiences on the home page. */
export function ExperienceTeaser({ locale }: { locale: Locale }) {
  const p = getPages(locale);
  const d = getDict(locale).experiences;
  const picks = [p.experiences.groups[0].items[0], p.experiences.groups[1].items[0], p.experiences.groups[2].items[0]];
  return (
    <section className="section exp-teaser" aria-labelledby="exp-teaser-title">
      <div className="container">
        <header className="section-head section-head--split">
          <div>
            <p className="eyebrow">{d.eyebrow}</p>
            <h2 id="exp-teaser-title" className="section-title">
              {p.home.expTitle}
            </h2>
          </div>
          <a className="link-arrow" href={href(locale, "experiences")}>
            {p.home.expLink}
          </a>
        </header>
        <ol className="exp-teaser__list">
          {picks.map((x, i) => (
            <li key={x.name} className="experience">
              <span className="experience__num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="experience__name">{x.name}</h3>
                <p className="experience__body">{x.body}</p>
                <p className="experience__meta">
                  <span>{x.duration}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{x.price === 0 ? d.included : t(d.fromPerPerson, { price: formatEUR(x.price, locale) })}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Link to the 3D explore page, illustrated with the hero render (the model itself stays lazy). */
export function ExploreTeaser({ locale }: { locale: Locale }) {
  const p = getPages(locale).home;
  return (
    <section className="section explore-teaser" aria-labelledby="explore-teaser-title">
      <div className="container explore-teaser__inner">
        <div>
          <p className="eyebrow">{p.exploreEyebrow}</p>
          <h2 id="explore-teaser-title" className="section-title">
            {p.exploreTitle}
          </h2>
          <p className="section-lede">{p.exploreBody}</p>
          <a className="btn btn--solid" href={href(locale, "explore")}>
            {p.exploreLink} <Icon name="arrow" size={18} className="flip-rtl" />
          </a>
        </div>
        <svg className="explore-teaser__art" viewBox="0 0 200 140" aria-hidden="true" focusable="false">
          {Array.from({ length: 7 }, (_, k) => (
            <path key={k} d={`M${10 + k * 6},${120 - k * 12} Q100,${92 - k * 13} ${190 - k * 6},${120 - k * 12}`} fill="none" stroke="currentColor" strokeWidth="1" opacity={0.25 + k * 0.1} />
          ))}
          <rect x="62" y="40" width="40" height="22" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <rect x="106" y="52" width="34" height="10" rx="1" fill="currentColor" opacity="0.35" />
        </svg>
      </div>
    </section>
  );
}
