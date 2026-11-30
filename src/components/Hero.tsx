"use client";

import { useEffect, useState } from "react";
import type { Dict, Locale } from "@/i18n";
import { Picture } from "./Picture";
import { ModeToggle, useMode } from "./ModeProvider";
import { QuickBook } from "./QuickBook";

export function Hero({ locale, hero, quick, mode: modeCopy, cgi }: { locale: Locale; hero: Dict["hero"]; quick: Dict["quick"]; mode: Dict["mode"]; cgi: string }) {
  const { mode } = useMode();
  const [nightReady, setNightReady] = useState(false);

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
          <a className="btn btn--ghost-light" href={`/${locale}/rooms/`}>
            {hero.secondary}
          </a>
          <ModeToggle legend={modeCopy.legend} day={modeCopy.day} night={modeCopy.night} name="hero-light" className="mode-toggle--hero" />
        </div>
      </div>

      <QuickBook locale={locale} quick={quick} className="container" />
    </section>
  );
}
