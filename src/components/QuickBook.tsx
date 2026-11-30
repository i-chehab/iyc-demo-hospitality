"use client";

import { useEffect, useState } from "react";
import type { Dict, Locale } from "@/i18n";
import { addDays, localToday, nextOpenDate } from "@/lib/pricing";
import type { RoomId } from "@/lib/rooms";

/**
 * GET hand-off to the booking page (works without JavaScript). With a room, the booking flow opens
 * on the suite step with that room preselected; otherwise on the suite step for the chosen party.
 */
export function QuickBook({
  locale,
  quick,
  room,
  title,
  submit,
  idPrefix = "q",
  className,
}: {
  locale: Locale;
  quick: Dict["quick"];
  room?: RoomId;
  title?: string;
  submit?: string;
  idPrefix?: string;
  className?: string;
}) {
  const [minDate, setMinDate] = useState<string | undefined>();
  const [checkIn, setCheckIn] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the visitor's clock is only known on the client
    setMinDate(nextOpenDate(localToday()));
  }, []);
  const id = (s: string) => `${idPrefix}-${s}`;
  return (
    <form className={["quick-book", className].filter(Boolean).join(" ")} action={`/${locale}/stay/`} method="get" aria-labelledby={id("title")}>
      <h2 id={id("title")} className="visually-hidden">
        {title ?? quick.title}
      </h2>
      <input type="hidden" name="step" value="2" />
      {room && <input type="hidden" name="room" value={room} />}
      <div className="quick-book__field">
        <label htmlFor={id("in")}>{quick.arrival}</label>
        <input id={id("in")} name="in" type="date" min={minDate} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      </div>
      <div className="quick-book__field">
        <label htmlFor={id("out")}>{quick.departure}</label>
        <input id={id("out")} name="out" type="date" min={checkIn ? addDays(checkIn, 1) : minDate} />
      </div>
      <div className="quick-book__field quick-book__field--small">
        <label htmlFor={id("a")}>{quick.adults}</label>
        <select id={id("a")} name="a" defaultValue="2">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="quick-book__field quick-book__field--small">
        <label htmlFor={id("c")}>{quick.children}</label>
        <select id={id("c")} name="c" defaultValue="0">
          {[0, 1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <button className="btn btn--solid quick-book__submit" type="submit">
        {submit ?? quick.submit}
      </button>
      <p className="quick-book__note">{quick.note}</p>
    </form>
  );
}
