import { getDict, getPages, type Locale } from "@/i18n";
import { ModeProvider } from "@/components/ModeProvider";
import { Hero } from "@/components/Hero";
import { Narrative } from "@/components/Narrative";
import { Rooms } from "@/components/Rooms";
import { Gallery } from "@/components/Gallery";
import { Feature } from "@/components/Feature";
import { ExperienceTeaser, ExploreTeaser, OfferCards } from "@/components/Teasers";
import { CallToAction, Intro, Island, IycBand } from "@/components/Sections";
import { href } from "@/lib/routes";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  return (
    <ModeProvider>
      <Hero locale={locale} hero={d.hero} quick={d.quick} mode={p.mode} cgi={d.cgi} ai={d.aiConcept} aiShort={d.aiConceptShort} />
      <Intro locale={locale} />
      <Rooms locale={locale} />
      <Feature id="home-dining" image="dining-night" alt={p.dining.heroAlt} eyebrow={p.home.diningEyebrow} title={p.home.diningTitle} tone="sand">
        <p className="section-lede">{p.home.diningBody}</p>
        <a className="link-arrow" href={href(locale, "dining")}>
          {p.home.diningLink}
        </a>
      </Feature>
      <Feature id="home-spa" image="spa-grotto" alt={p.spa.heroAlt} eyebrow={p.home.spaEyebrow} title={p.home.spaTitle} reverse>
        <p className="section-lede">{p.home.spaBody}</p>
        <a className="link-arrow" href={href(locale, "spa")}>
          {p.home.spaLink}
        </a>
      </Feature>
      <Narrative copy={d.narrative} />
      <ExperienceTeaser locale={locale} />
      <section className="section offers-teaser" aria-labelledby="offers-teaser-title">
        <div className="container">
          <header className="section-head section-head--split">
            <div>
              <p className="eyebrow">{p.offers.eyebrow}</p>
              <h2 id="offers-teaser-title" className="section-title">
                {p.home.offersTitle}
              </h2>
              <p className="section-lede">{p.home.offersLede}</p>
            </div>
            <a className="link-arrow" href={href(locale, "offers")}>
              {p.home.offersLink}
            </a>
          </header>
          <OfferCards locale={locale} />
        </div>
      </section>
      <Gallery copy={d.gallery} dir={d.dir} eyebrow={d.gallery.eyebrow} title={p.home.galleryTitle} lede={d.gallery.lede} />
      <div className="container gallery-more">
        <a className="link-arrow" href={href(locale, "gallery")}>
          {p.home.galleryLink}
        </a>
      </div>
      <ExploreTeaser locale={locale} />
      <Island locale={locale} linkLabel={p.home.islandLink} />
      <CallToAction locale={locale} />
      <IycBand locale={locale} />
    </ModeProvider>
  );
}
