import type { Metadata } from "next";
import { getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { OfferCards } from "@/components/Teasers";
import { CallToAction } from "@/components/Sections";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).offers;
  return pageMeta(locale, "offers/", p.metaTitle, p.metaDescription);
}

export default async function OffersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const p = getPages(locale);
  const x = p.offers;
  return (
    <>
      <PageHero locale={locale} image="cliff-plunge" alt={p.roomContent["cliff-suite"].gallery[0].alt} eyebrow={x.eyebrow} title={x.title} lede={x.lede} crumbs={[{ label: p.nav.offers }]} />
      <section className="section" aria-label={x.eyebrow}>
        <div className="container">
          <p className="notice" role="note">
            {x.disclaimer}
          </p>
          <OfferCards locale={locale} withTerms level={2} />
        </div>
      </section>
      <CallToAction locale={locale} />
    </>
  );
}
