"use client";

import { useCallback, useEffect, useState } from "react";
import type { Dict, Locale } from "@/i18n";
import { Picture } from "./Picture";
import { ModeToggle, useMode } from "./ModeProvider";
import { QuickBook } from "./QuickBook";

/**
 * Home hero. Day shows the AI-generated editorial concept image (the LCP image). The lighting switch
 * keeps its matched-geometry CGI pair: choosing Blue hour cuts briefly to the CGI day render, then
 * cross-fades to the CGI blue-hour render from the same camera; Day reverses it and returns to the
 * editorial image. The two AI images are never cross-faded as if they were one view.
 */
export function Hero({ locale, hero, quick, mode: modeCopy, cgi, ai, aiShort }: { locale: Locale; hero: Dict["hero"]; quick: Dict["quick"]; mode: Dict["mode"]; cgi: string; ai: string; aiShort: string }) {
  const { mode } = useMode();
  const [pairReady, setPairReady] = useState(false);
  const loadPair = useCallback(() => setPairReady(true), []);

  // The CGI pair is only needed for Blue hour: load it when that mode is active or the visitor
  // reaches for the switch (hover, focus or touch), so first visits download just the editorial image.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mode === "night") setPairReady(true);
  }, [mode]);

  return (
    <section className="hero" aria-labelledby="hero-title" data-mode={mode}>
      <div className="hero__media">
        <div className="hero__layer hero__layer--day" aria-hidden="true">
          {pairReady && <Picture name="hero-day" portrait="hero-day-portrait" alt={hero.altDay} sizes="100vw" />}
        </div>
        <div className="hero__layer hero__layer--night" aria-hidden={mode !== "night"}>
          {pairReady && <Picture name="hero-night" portrait="hero-night-portrait" alt={hero.altNight} sizes="100vw" />}
        </div>
        <div className="hero__layer hero__layer--editorial" aria-hidden={mode !== "day"}>
          <Picture name="ai-hero-day" portrait="ai-hero-day-portrait" alt={hero.altEditorial} sizes="100vw" priority />
        </div>
        <div className="hero__scrim" aria-hidden="true" />
        <p className="cgi-badge" data-kind={mode === "night" ? "cgi" : "ai"}>
          {mode === "night" ? (
            cgi
          ) : (
            <>
              <span className="cgi-badge__long">{ai}</span>
              <span className="cgi-badge__short">{aiShort}</span>
            </>
          )}
        </p>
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
          <ModeToggle legend={modeCopy.legend} day={modeCopy.day} night={modeCopy.night} name="hero-light" className="mode-toggle--hero" onIntent={loadPair} />
        </div>
      </div>

      <QuickBook locale={locale} quick={quick} className="container" />
    </section>
  );
}
