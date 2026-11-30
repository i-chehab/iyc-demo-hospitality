import type { Metadata } from "next";
import { getDict, getPages, isLocale, type Locale } from "@/i18n";
import { Booking } from "@/components/booking/Booking";
import { Breadcrumbs } from "@/components/PageHero";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const d = getDict(locale);
  return pageMeta(locale, "stay/", d.meta.stayTitle, d.meta.stayDescription);
}

export default async function StayPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  return (
    <>
      <div className="container booking-crumbs">
        <Breadcrumbs locale={locale} items={[{ label: p.nav.book }]} />
      </div>
      <Booking locale={locale} copy={d.booking} rooms={d.rooms} offers={p.offers} />
    </>
  );
}
