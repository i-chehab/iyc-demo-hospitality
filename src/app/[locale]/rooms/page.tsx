import type { Metadata } from "next";
import { formatEUR, getDict, getPages, isLocale, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { RoomGrid } from "@/components/Rooms";
import { CallToAction } from "@/components/Sections";
import { ROOMS } from "@/lib/rooms";
import { pageMeta } from "@/lib/meta";
import { roomHref } from "@/lib/routes";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = getPages(locale).roomsPage;
  return pageMeta(locale, "rooms/", p.metaTitle, p.metaDescription);
}

export default async function RoomsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const d = getDict(locale);
  const p = getPages(locale);
  const r = p.roomsPage;
  return (
    <>
      <PageHero locale={locale} image="terrace-room" alt={p.roomContent["terrace-room"].gallery[0].alt} eyebrow={r.eyebrow} title={r.title} lede={r.lede} crumbs={[{ label: p.nav.rooms }]} />
      <section className="section rooms" aria-label={r.eyebrow}>
        <div className="container">
          <RoomGrid locale={locale} level={2} />
        </div>
      </section>
      <section className="section compare" aria-labelledby="compare-title">
        <div className="container">
          <h2 id="compare-title" className="section-title">
            {r.compareTitle}
          </h2>
          <div className="table-scroll" role="region" aria-labelledby="compare-title" tabIndex={0}>
            <table className="data-table">
              <caption className="visually-hidden">{r.compareCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">{r.colRoom}</th>
                  <th scope="col">{r.colSize}</th>
                  <th scope="col">{r.colGuests}</th>
                  <th scope="col">{r.colBed}</th>
                  <th scope="col">{r.colFrom}</th>
                </tr>
              </thead>
              <tbody>
                {ROOMS.map((room) => (
                  <tr key={room.id}>
                    <th scope="row">
                      <a href={roomHref(locale, room.id)}>{d.rooms.items[room.id].name}</a>
                    </th>
                    <td>
                      <bdi>{room.sizeM2} m²</bdi>
                    </td>
                    <td>{room.maxGuests}</td>
                    <td>{d.rooms.items[room.id].bed}</td>
                    <td>
                      <bdi>{formatEUR(room.rates.shoulder, locale)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine-print">{r.seasonsNote}</p>
        </div>
      </section>
      <CallToAction locale={locale} />
    </>
  );
}
