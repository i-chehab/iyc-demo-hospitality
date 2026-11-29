import type { Metadata } from "next";
import { getDict, isLocale, type Locale } from "@/i18n";
import { Booking } from "@/components/booking/Booking";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const d = getDict(locale);
  return {
    title: d.meta.stayTitle,
    description: d.meta.stayDescription,
    alternates: { canonical: `/${locale}/stay/`, languages: { en: "/en/stay/", ar: "/ar/stay/", "x-default": "/en/stay/" } },
    openGraph: { title: d.meta.stayTitle, description: d.meta.stayDescription, url: `/${locale}/stay/` },
  };
}

export default async function StayPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  return <Booking locale={locale} copy={d.booking} rooms={d.rooms} />;
}
