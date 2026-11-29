import { getDict, type Locale } from "@/i18n";
import { ModeProvider } from "@/components/ModeProvider";
import { Hero } from "@/components/Hero";
import { Narrative } from "@/components/Narrative";
import { Rooms } from "@/components/Rooms";
import { Explore } from "@/components/explore/Explore";
import { Gallery } from "@/components/Gallery";
import { Amenities, CallToAction, Experiences, Intro, Island, IycBand } from "@/components/Sections";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  return (
    <ModeProvider>
      <Hero locale={locale} hero={d.hero} quick={d.quick} mode={d.mode} cgi={d.cgi} />
      <Intro locale={locale} />
      <Narrative copy={d.narrative} />
      <Rooms locale={locale} />
      <Explore copy={d.explore} mode={d.mode} rtl={d.dir === "rtl"} />
      <Amenities locale={locale} />
      <Experiences locale={locale} />
      <Island locale={locale} />
      <Gallery copy={d.gallery} dir={d.dir} />
      <CallToAction locale={locale} />
      <IycBand locale={locale} />
    </ModeProvider>
  );
}
