import { formatEUR, getDict, t, type Locale } from "@/i18n";
import { ROOMS } from "@/lib/rooms";
import type { ImageName } from "@/generated/images";
import { Picture } from "./Picture";

export function Rooms({ locale }: { locale: Locale }) {
  const d = getDict(locale).rooms;
  return (
    <section id="suites" className="section rooms" aria-labelledby="rooms-title">
      <div className="container">
        <header className="section-head">
          <p className="eyebrow">{d.eyebrow}</p>
          <h2 id="rooms-title" className="section-title">
            {d.title}
          </h2>
          <p className="section-lede">{d.lede}</p>
        </header>
        <ul className="rooms__grid">
          {ROOMS.map((room, i) => {
            const c = d.items[room.id];
            return (
              <li key={room.id} className="room-card" data-index={i}>
                <article aria-labelledby={`room-${room.id}`}>
                  <div className="room-card__media">
                    <Picture name={room.image as ImageName} alt={c.alt} sizes="(min-width: 1100px) 40vw, (min-width: 700px) 50vw, 100vw" />
                    <span className="cgi-chip">CGI</span>
                  </div>
                  <div className="room-card__body">
                    <h3 id={`room-${room.id}`} className="room-card__title">
                      {c.name}
                    </h3>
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
                        <span className="room-card__note">
                          {d.illustrative} · {t(d.inventory, { n: room.sampleInventory })}
                        </span>
                      </p>
                      <a className="btn btn--outline" href={`/${locale}/stay/?room=${room.id}`} aria-describedby={`room-${room.id}`}>
                        {d.select}
                      </a>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
