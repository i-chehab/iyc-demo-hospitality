import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatEUR, getDict, getPages, isLocale, t, type Locale } from "@/i18n";
import { PageHero } from "@/components/PageHero";
import { RoomGrid } from "@/components/Rooms";
import { Gallery } from "@/components/Gallery";
import { QuickBook } from "@/components/QuickBook";
import { ROOM_IDS, getRoom, type RoomId, type Season } from "@/lib/rooms";
import { pageMeta } from "@/lib/meta";
import { bookHref } from "@/lib/routes";
import type { AnyImageName as ImageName } from "@/lib/images";

export const dynamicParams = false;

export function generateStaticParams() {
  return ROOM_IDS.map((room) => ({ room }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; room: string }> }): Promise<Metadata> {
  const { locale, room } = await params;
  const r = getRoom(room);
  if (!isLocale(locale) || !r) return {};
  const d = getDict(locale);
  const c = d.rooms.items[r.id];
  return pageMeta(locale, `rooms/${r.id}/`, `${c.name} — ${d.brand.name} (${d.disclosure.label})`, c.summary);
}

const SEASONS: Season[] = ["shoulder", "high", "peak"];

export default async function RoomPage({ params }: { params: Promise<{ locale: string; room: string }> }) {
  const { locale: l, room: id } = await params;
  const room = getRoom(id);
  if (!room || !isLocale(l)) notFound();
  const locale = l as Locale;
  const d = getDict(locale);
  const p = getPages(locale);
  const c = d.rooms.items[room.id];
  const x = p.roomContent[room.id as RoomId];
  const rp = p.roomPage;
  const name = c.name;
  return (
    <>
      <PageHero
        locale={locale}
        image={x.gallery[0].image as ImageName}
        alt={x.gallery[0].alt}
        eyebrow={x.tagline}
        title={name}
        lede={c.summary}
        crumbs={[{ label: p.nav.rooms, href: `/${locale}/rooms/` }, { label: name }]}
      >
        <p className="page-hero__price">
          {d.rooms.from}{" "}
          <strong>
            <bdi>{formatEUR(room.rates.shoulder, locale)}</bdi>
          </strong>{" "}
          {d.rooms.perNight} · {d.rooms.illustrative}
        </p>
        <div className="hero__actions">
          <a className="btn btn--light" href="#book">
            {t(p.common.bookRoom, { name })}
          </a>
          <a className="btn btn--ghost-light" href="#room-gallery">
            {rp.gallery}
          </a>
        </div>
      </PageHero>

      <section className="section room-overview" aria-labelledby="overview-title">
        <div className="container room-overview__grid">
          <div className="room-overview__text">
            <h2 id="overview-title" className="section-title">
              {rp.overview}
            </h2>
            {x.intro.map((para) => (
              <p key={para.slice(0, 24)}>{para}</p>
            ))}
            <h3 className="subhead">{rp.highlights}</h3>
            <ul className="ticks">
              {x.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
          <aside className="room-facts" aria-label={rp.overview}>
            <dl>
              <div>
                <dt>{d.rooms.size}</dt>
                <dd>
                  <bdi>{room.sizeM2} m²</bdi>
                </dd>
              </div>
              <div>
                <dt>{rp.capacity}</dt>
                <dd>{t(rp.capacityValue, { guests: room.maxGuests, adults: room.maxAdults })}</dd>
              </div>
              <div>
                <dt>{d.rooms.bedLabel}</dt>
                <dd>{c.bed}</dd>
              </div>
              <div>
                <dt>{d.rooms.viewLabel}</dt>
                <dd>{c.view}</dd>
              </div>
              <div>
                <dt>{rp.position}</dt>
                <dd>{x.position}</dd>
              </div>
              <div>
                <dt>{rp.idealFor}</dt>
                <dd>{x.idealFor}</dd>
              </div>
              <div>
                <dt>{rp.sampleInventory}</dt>
                <dd>{t(rp.sampleInventoryValue, { n: room.sampleInventory })}</dd>
              </div>
            </dl>
            <h3 className="subhead">{rp.amenities}</h3>
            <ul className="amenity-list">
              {x.amenities.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      <Gallery copy={{ ...d.gallery, open: rp.galleryOpen }} dir={d.dir} items={x.gallery} title={rp.gallery} id="room-gallery" layout="strip" />

      <section className="section rates" aria-labelledby="rates-title">
        <div className="container rates__grid">
          <div>
            <h2 id="rates-title" className="section-title">
              {rp.ratesTitle}
            </h2>
            <div className="table-scroll" role="region" aria-labelledby="rates-title" tabIndex={0}>
              <table className="data-table">
                <caption className="visually-hidden">{rp.ratesCaption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{rp.season}</th>
                    <th scope="col">{rp.months}</th>
                    <th scope="col">{rp.rate}</th>
                  </tr>
                </thead>
                <tbody>
                  {SEASONS.map((s) => (
                    <tr key={s}>
                      <th scope="row">{rp.seasonRows[s].name}</th>
                      <td>{rp.seasonRows[s].months}</td>
                      <td>
                        <bdi>{formatEUR(room.rates[s], locale)}</bdi>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="fine-print">{rp.extraGuests}</p>
          </div>
          <div id="book" className="book-panel">
            <h2 className="subhead subhead--lg">{t(rp.bookTitle, { name })}</h2>
            <p>{rp.bookBody}</p>
            <QuickBook locale={locale} quick={d.quick} room={room.id} idPrefix="rb" title={t(p.quick.titleRoom, { name })} submit={p.quick.submitRoom} className="quick-book--panel" />
            <a className="link-arrow" href={bookHref(locale, `?room=${room.id}`)}>
              {d.booking.title}
            </a>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="other-rooms-title">
        <div className="container">
          <header className="section-head section-head--split">
            <h2 id="other-rooms-title" className="section-title">
              {rp.otherRooms}
            </h2>
            <a className="link-arrow" href={`/${locale}/rooms/`}>
              {p.common.allRooms}
            </a>
          </header>
          <RoomGrid locale={locale} exclude={room.id} />
        </div>
      </section>
    </>
  );
}
