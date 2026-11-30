import type { Metadata } from "next";
import { getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { Feature } from "@/components/Feature";
import { CallToAction } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";
import { bookHref } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).dining;
  return pageMeta(locale, "dining/", p.metaTitle, p.metaDescription);
}

export default async function DiningPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const p = getPages(locale);
  const x = p.dining;
  return (
    <>
      <PageHero locale={locale} image="dining-night" alt={x.heroAlt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.dining }]} />
      <section className="section" aria-labelledby="moments-title">
        <div className="container">
          <h2 id="moments-title" className="section-title">
            {x.momentsTitle}
          </h2>
          <ol className="moments">
            {x.moments.map((m) => (
              <li key={m.name} className="moment">
                <p className="moment__time">
                  <bdi>{m.time}</bdi>
                </p>
                <h3 className="moment__name">{m.name}</h3>
                <p>{m.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <Feature id="menu" image="ai-dining" alt={x.menuImageAlt} aiChip={p.common.ai} title={x.menuTitle} tone="sand">
        <ul className="menu-list">
          {x.menu.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className="fine-print">{x.menuNote}</p>
        <p className="fine-print">{x.menuImageNote}</p>
      </Feature>
      <section className="section" aria-labelledby="plans-title">
        <div className="container plans">
          <div>
            <h2 id="plans-title" className="section-title">
              {x.plansTitle}
            </h2>
            <p className="section-lede">{x.plansLede}</p>
            <dl className="plan-list">
              {x.plans.map((pl) => (
                <div key={pl.id}>
                  <dt>{pl.name}</dt>
                  <dd>{pl.price}</dd>
                </div>
              ))}
            </dl>
            <a className="btn btn--solid" href={bookHref(locale, "?board=half")}>
              {x.plansCta}
            </a>
          </div>
          <div>
            <h2 className="subhead subhead--lg">{x.notesTitle}</h2>
            <ul className="ticks">
              {x.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <CallToAction locale={locale} />
    </>
  );
}
