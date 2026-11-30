"use client";

import { useEffect, useState } from "react";
import { formatDate, formatEUR, guestsLabel, nightsLabel, t, type Dict, type Locale } from "@/i18n";
import type { Quote } from "@/lib/pricing";
import type { BookingState } from "@/lib/url-state";

interface Props {
  locale: Locale;
  copy: Dict["booking"];
  roomName: string | null;
  roomHref: string | null;
  offerName: string | null;
  state: BookingState;
  quote: Quote | null;
}

/** Indicative price breakdown: sticky aside on wide screens, collapsible bottom sheet on phones. */
export function Summary({ locale, copy, roomName, roomHref, offerName, state, quote: q }: Props) {
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const eur = (n: number) => formatEUR(n, locale);

  // Announce total changes politely, debounced so steppers don't flood screen readers.
  useEffect(() => {
    const id = window.setTimeout(() => setAnnounce(q ? t(copy.liveUpdate, { total: eur(q.total) }) : ""), 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.total]);

  return (
    <aside className="summary" aria-labelledby="summary-title" data-open={open ? "true" : "false"}>
      <div className="summary__bar">
        <h2 id="summary-title" className="summary__title">
          {copy.summary}
        </h2>
        <p className="summary__total-mini" data-testid="total-mini">
          {q ? <bdi>{eur(q.total)}</bdi> : "—"}
        </p>
        <button type="button" className="summary__toggle" aria-expanded={open} aria-controls="summary-details" onClick={() => setOpen((v) => !v)}>
          {open ? copy.hideDetails : copy.showDetails}
        </button>
      </div>
      <div className="summary__details" id="summary-details">
        {state.checkIn && state.checkOut && (
          <p className="summary__stay">
            {formatDate(state.checkIn, locale, { day: "numeric", month: "short" })} – {formatDate(state.checkOut, locale, { day: "numeric", month: "short", year: "numeric" })}
            <br />
            {guestsLabel(state.adults, state.children, locale)}
            {roomName && (
              <>
                <br />
                <strong>{roomHref ? <a href={roomHref}>{roomName}</a> : roomName}</strong>
              </>
            )}
          </p>
        )}
        {!q ? (
          <p className="summary__empty">{copy.summaryEmpty}</p>
        ) : (
          <>
            <table className="summary__table">
              <tbody>
                {q.seasonGroups.map((g) => (
                  <tr key={g.season}>
                    <th scope="row">{t(copy.lineNights, { n: nightsLabel(g.nights, locale), season: copy.season[g.season], rate: eur(g.rate) })}</th>
                    <td>
                      <bdi>{eur(g.amount)}</bdi>
                    </td>
                  </tr>
                ))}
                {q.extraGuests > 0 && (
                  <tr>
                    <th scope="row">{copy.lineExtraGuests}</th>
                    <td>
                      <bdi>{eur(q.extraGuests)}</bdi>
                    </td>
                  </tr>
                )}
                {q.board > 0 && (
                  <tr>
                    <th scope="row">
                      {copy.lineBoard} · {copy.boards[state.board].name}
                    </th>
                    <td>
                      <bdi>{eur(q.board)}</bdi>
                    </td>
                  </tr>
                )}
                {q.extras.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{copy.extras[x.id].name}</th>
                    <td>
                      <bdi>{eur(x.amount)}</bdi>
                    </td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">{copy.lineLevy}</th>
                  <td>
                    <bdi>{eur(q.levy)}</bdi>
                  </td>
                </tr>
                {q.offer && offerName && (
                  <>
                    <tr className="summary__subtotal">
                      <th scope="row">{copy.subtotal}</th>
                      <td>
                        <bdi>{eur(q.subtotal)}</bdi>
                      </td>
                    </tr>
                    <tr className={`summary__offer${q.offer.discount ? "" : " summary__offer--na"}`} data-testid="offer-line">
                      <th scope="row">{t(copy.offerLine, { name: offerName })}</th>
                      <td>
                        <bdi>{q.offer.discount ? `−${eur(q.offer.discount)}` : "—"}</bdi>
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{copy.total}</th>
                  <td data-testid="total">
                    <bdi>{eur(q.total)}</bdi>
                  </td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
        <p className="summary__vat">{copy.vat}</p>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </aside>
  );
}
