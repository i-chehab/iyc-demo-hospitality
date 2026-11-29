"use client";

import { useEffect, useState } from "react";
import type { Dict, Locale } from "@/i18n";
import { addDays, localToday, nextOpenDate } from "@/lib/pricing";
import { Picture } from "./Picture";
import { ModeToggle, useMode } from "./ModeProvider";

export function Hero({ locale, hero, quick, mode: modeCopy, cgi }: { locale: Locale; hero: Dict["hero"]; quick: Dict["quick"]; mode: Dict["mode"]; cgi: string }) {
  const { mode } = useMode();
  const [nightReady, setNightReady] = useState(false);
  const [minDate, setMinDate] = useState<string | undefined>();
  const [checkIn, setCheckIn] = useState("");

  // Defer the night render until the page has loaded (or the visitor asks for it) to protect LCP.
  useEffect(() => {
    if (mode === "night") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNightReady(true);
      return;
    }
    const go = () => setNightReady(true);
    if (document.readyState === "complete") {
      const id = window.setTimeout(go, 600);
      return () => window.clearTimeout(id);
    }
    window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, [mode]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMinDate(nextOpenDate(localToday()));
  }, []);

  return (
    <section className="hero" aria-labelledby="hero-title" data-mode={mode}>
      <div className="hero__media">
        <div className="hero__layer hero__layer--day" aria-hidden={mode !== "day"}>
          <Picture name="hero-day" portrait="hero-day-portrait" alt={hero.altDay} sizes="100vw" priority />
        </div>
        <div className="hero__layer hero__layer--night" aria-hidden={mode !== "night"}>
          {nightReady && <Picture name="hero-night" portrait="hero-night-portrait" alt={hero.altNight} sizes="100vw" />}
        </div>
        <div className="hero__scrim" aria-hidden="true" />
        <p className="cgi-badge">{cgi}</p>
      </div>

      <div className="hero__content container">
        <p className="eyebrow eyebrow--light">{hero.eyebrow}</p>
        <h1 id="hero-title" className="hero__title">
          {hero.title}
        </h1>
        <p className="hero__lede">{hero.lede}</p>
        <div className="hero__actions">
          <a className="btn btn--light" href={`/${locale}/stay/`}>
            {hero.cta}
          </a>
          <a className="btn btn--ghost-light" href="#explore">
            {hero.secondary}
          </a>
          <ModeToggle legend={modeCopy.legend} day={modeCopy.day} night={modeCopy.night} name="hero-light" className="mode-toggle--hero" />
        </div>
      </div>

      <form className="quick-book container" action={`/${locale}/stay/`} method="get" aria-labelledby="quick-title">
        <h2 id="quick-title" className="visually-hidden">
          {quick.title}
        </h2>
        <input type="hidden" name="step" value="2" />
        <div className="quick-book__field">
          <label htmlFor="q-in">{quick.arrival}</label>
          <input id="q-in" name="in" type="date" min={minDate} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </div>
        <div className="quick-book__field">
          <label htmlFor="q-out">{quick.departure}</label>
          <input id="q-out" name="out" type="date" min={checkIn ? addDays(checkIn, 1) : minDate} />
        </div>
        <div className="quick-book__field quick-book__field--small">
          <label htmlFor="q-a">{quick.adults}</label>
          <select id="q-a" name="a" defaultValue="2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="quick-book__field quick-book__field--small">
          <label htmlFor="q-c">{quick.children}</label>
          <select id="q-c" name="c" defaultValue="0">
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn--solid quick-book__submit" type="submit">
          {quick.submit}
        </button>
        <p className="quick-book__note">{quick.note}</p>
      </form>
    </section>
  );
}
