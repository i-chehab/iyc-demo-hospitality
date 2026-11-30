import { formatEUR, getDict, t, type Locale } from "@/i18n";
import { IYC_URL } from "@/lib/site";
import { Icon } from "./Icons";
import { Picture } from "./Picture";
import { IslandMap } from "./IslandMap";

export function Intro({ locale }: { locale: Locale }) {
  const d = getDict(locale).intro;
  return (
    <section className="section intro" aria-labelledby="intro-title">
      <div className="container intro__grid">
        <div>
          <p className="eyebrow">{d.eyebrow}</p>
          <h2 id="intro-title" className="section-title section-title--xl">
            {d.title}
          </h2>
        </div>
        <div className="intro__body">
          {d.body.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
          <dl className="facts">
            {d.facts.map((f) => (
              <div key={f.label} className="facts__item">
                <dt>{f.label}</dt>
                <dd>
                  <bdi>{f.value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <p className="fine-print">{d.factsNote}</p>
        </div>
      </div>
    </section>
  );
}

export function Amenities({ locale }: { locale: Locale }) {
  const d = getDict(locale).amenities;
  return (
    <section className="section amenities" aria-labelledby="amenities-title">
      <div className="container">
        <header className="section-head">
          <p className="eyebrow">{d.eyebrow}</p>
          <h2 id="amenities-title" className="section-title">
            {d.title}
          </h2>
        </header>
        <ul className="amenities__grid">
          {d.items.map((a) => (
            <li key={a.icon} className="amenity">
              <Icon name={a.icon} size={30} />
              <h3 className="amenity__name">{a.name}</h3>
              <p className="amenity__body">{a.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Experiences({ locale }: { locale: Locale }) {
  const d = getDict(locale).experiences;
  return (
    <section id="experiences" className="section experiences" aria-labelledby="experiences-title">
      <div className="container experiences__grid">
        <header className="section-head experiences__head">
          <p className="eyebrow">{d.eyebrow}</p>
          <h2 id="experiences-title" className="section-title">
            {d.title}
          </h2>
          <p className="section-lede">{d.lede}</p>
          <div className="experiences__image">
            <Picture name="detail-table" alt="" sizes="(min-width: 960px) 30vw, 90vw" />
          </div>
        </header>
        <ol className="experiences__list">
          {d.items.map((x, i) => (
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

export function Island({ locale, linkLabel }: { locale: Locale; linkLabel?: string }) {
  const d = getDict(locale).island;
  return (
    <section id="island" className="section island" aria-labelledby="island-title">
      <div className="container island__grid">
        <div className="island__text">
          <p className="eyebrow">{d.eyebrow}</p>
          <h2 id="island-title" className="section-title">
            {d.title}
          </h2>
          {d.body.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
          <ul className="island__places">
            {d.places.map((p) => (
              <li key={p.id}>
                <span className="island__place-name">{p.name}</span>
                <span className="island__place-detail">{p.detail}</span>
              </li>
            ))}
          </ul>
          <p className="fine-print">{d.mapNote}</p>
          {linkLabel && (
            <a className="link-arrow" href={`/${locale}/island/`}>
              {linkLabel}
            </a>
          )}
        </div>
        <figure className="island__map">
          <IslandMap title={d.mapTitle} places={d.places} compass={d.compass} />
          <figcaption className="fine-print">{d.mapNote}</figcaption>
        </figure>
      </div>
    </section>
  );
}

export function CallToAction({ locale }: { locale: Locale }) {
  const d = getDict(locale).cta;
  return (
    <section className="cta-band" aria-labelledby="cta-title">
      <div className="cta-band__media" aria-hidden="true">
        <Picture name="hero-night" alt="" sizes="100vw" />
      </div>
      <div className="container cta-band__inner">
        <h2 id="cta-title" className="section-title section-title--light">
          {d.title}
        </h2>
        <p>{d.body}</p>
        <a className="btn btn--light" href={`/${locale}/stay/`}>
          {d.button}
        </a>
      </div>
    </section>
  );
}

export function IycBand({ locale }: { locale: Locale }) {
  const d = getDict(locale).iyc;
  return (
    <section className="section iyc" aria-labelledby="iyc-title">
      <div className="container iyc__inner">
        <p className="eyebrow">{d.eyebrow}</p>
        <h2 id="iyc-title" className="section-title">
          {d.title}
        </h2>
        <p className="section-lede">{d.body}</p>
        <a className="btn btn--solid" href={IYC_URL} target="_blank" rel="noopener">
          {d.button} <span className="visually-hidden">{d.external}</span>
          <Icon name="arrow" size={18} className="flip-rtl" />
        </a>
      </div>
    </section>
  );
}
