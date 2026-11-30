import type { Metadata } from "next";
import { getDict, getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { Gallery } from "@/components/Gallery";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).galleryPage;
  return pageMeta(locale, "gallery/", p.metaTitle, p.metaDescription);
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  const g = p.galleryPage;
  const cats = Object.entries(g.categories) as [string, string][];
  return (
    <>
      <PageHero locale={locale} image="hero-day" alt={d.hero.altDay} eyebrow={d.gallery.eyebrow} title={d.gallery.title} lede={d.gallery.lede} crumbs={[{ label: p.nav.gallery }]} compact />
      <Gallery copy={d.gallery} dir={d.dir} items={g.items} id="gallery" filters={{ label: g.filterLabel, all: g.all, count: g.count, categories: cats }} />
    </>
  );
}
