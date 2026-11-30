import { formatEUR, getDict, getPages, t, type Locale } from "@/i18n";
import { ROOMS, type Room } from "@/lib/rooms";
import { bookHref, roomHref } from "@/lib/routes";
import { baseImage, isAiConcept, type AnyImageName } from "@/lib/images";
import { ROOM_CARD_EDITORIAL } from "@/lib/editorial";
import { Picture } from "./Picture";


export function RoomCard({ locale, room, index, level = 3 }: { locale: Locale; room: Room; index: number; level?: 2 | 3 }) {
  const d = getDict(locale).rooms;
  const p = getPages(locale);
  const c = d.items[room.id];
  const extra = p.roomContent[room.id];
  const H = `h${level}` as "h2" | "h3";
  const detail = roomHref(locale, room.id);
  // presentation only: the booking flow keeps room.image (the CGI card)
  const image = (ROOM_CARD_EDITORIAL[room.id] ?? room.image) as AnyImageName;
  const ai = isAiConcept(image);
  const alt = extra.gallery.find((g) => g.image === image || g.image === baseImage(image))?.alt ?? c.alt;
  return (
    <li className="room-card" data-index={index}>
      <article aria-labelledby={`room-${room.id}`}>
        <a className="room-card__media" href={detail} tabIndex={-1} aria-hidden="true">
          <Picture name={image} alt="" sizes="(min-width: 1100px) 40vw, (min-width: 700px) 50vw, 100vw" />
          {ai ? <span className="cgi-chip cgi-chip--ai">{p.common.ai}</span> : <span className="cgi-chip">CGI</span>}
        </a>
        <p className="visually-hidden">{alt}</p>
        <div className="room-card__body">
          <p className="room-card__tagline">{extra.tagline}</p>
          <H id={`room-${room.id}`} className="room-card__title">
            <a href={detail}>{c.name}</a>
          </H>
          <p className="room-card__summary">{c.summary}</p>
          <dl className="room-card__facts">
            <div>
              <dt>{d.size}</dt>
              <dd>
                <bdi>{room.sizeM2} m²</bdi>
              </dd>
            </div>
            <div>
              <dt>{d.sleeps}</dt>
              <dd>{t(d.sleepsValue, { guests: room.maxGuests, adults: room.maxAdults })}</dd>
            </div>
            <div>
              <dt className="visually-hidden">{d.bedLabel}</dt>
              <dd>{c.bed}</dd>
            </div>
            <div>
              <dt className="visually-hidden">{d.viewLabel}</dt>
              <dd>{c.view}</dd>
            </div>
          </dl>
          <div className="room-card__foot">
            <p className="room-card__price">
              <span className="room-card__from">{d.from}</span>{" "}
              <strong>
                <bdi>{formatEUR(room.rates.shoulder, locale)}</bdi>
              </strong>{" "}
              <span>{d.perNight}</span>
              <span className="room-card__note">{d.illustrative}</span>
            </p>
            <div className="room-card__actions">
              <a className="btn btn--outline btn--small" href={detail} aria-describedby={`room-${room.id}`}>
                {p.common.learnMore}
              </a>
              <a className="btn btn--solid btn--small" href={bookHref(locale, `?room=${room.id}`)} aria-describedby={`room-${room.id}`}>
                {d.select}
              </a>
            </div>
          </div>
        </div>
      </article>
    </li>
  );
}

export function RoomGrid({ locale, level = 3, exclude }: { locale: Locale; level?: 2 | 3; exclude?: Room["id"] }) {
  return (
    <ul className="rooms__grid">
      {ROOMS.filter((r) => r.id !== exclude).map((room, i) => (
        <RoomCard key={room.id} locale={locale} room={room} index={i} level={level} />
      ))}
    </ul>
  );
}

/** Home-page rooms section. */
export function Rooms({ locale }: { locale: Locale }) {
  const d = getDict(locale).rooms;
  const p = getPages(locale).home;
  return (
    <section id="suites" className="section rooms" aria-labelledby="rooms-title">
      <div className="container">
        <header className="section-head section-head--split">
          <div>
            <p className="eyebrow">{d.eyebrow}</p>
            <h2 id="rooms-title" className="section-title">
              {d.title}
            </h2>
            <p className="section-lede">{p.roomsLede}</p>
          </div>
          <a className="link-arrow" href={`/${locale}/rooms/`}>
            {p.roomsLink}
          </a>
        </header>
        <RoomGrid locale={locale} />
      </div>
    </section>
  );
}
