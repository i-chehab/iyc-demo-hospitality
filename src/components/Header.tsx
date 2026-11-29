"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Dict, Locale } from "@/i18n";
import { LOCALE_STORAGE_KEY, safeSet } from "@/lib/site";
import { Logo } from "./Logo";

interface Props {
  locale: Locale;
  nav: Dict["nav"];
  brand: Dict["brand"];
  otherLangLabel: string;
  otherLangShort: string;
  switchLangAria: string;
}

export function Header({ locale, nav, brand, otherLangLabel, otherLangShort, switchLangAria }: Props) {
  const pathname = usePathname() || `/${locale}/`;
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const other: Locale = locale === "ar" ? "en" : "ar";
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, "") || "/";
  const otherHref = `/${other}${rest.startsWith("/") ? rest : `/${rest}`}`;
  const home = `/${locale}/`;
  const onHome = rest === "/" || rest === "";
  const anchor = (id: string) => (onHome ? `#${id}` : `${home}#${id}`);

  useEffect(() => {
    safeSet(LOCALE_STORAGE_KEY, locale);
  }, [locale]);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  /** Keep the current query (booking state) and hash when switching language. */
  const switchLang = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    safeSet(LOCALE_STORAGE_KEY, other);
    // Full navigation on purpose: <html lang/dir> and the font set change with the language.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(otherHref + window.location.search + window.location.hash);
  };

  const links: [string, string][] = [
    [anchor("suites"), nav.suites],
    [anchor("explore"), nav.explore],
    [anchor("experiences"), nav.experiences],
    [anchor("island"), nav.island],
    [anchor("gallery"), nav.gallery],
  ];

  return (
    <header className="site-header" data-solid={solid || open || !onHome ? "true" : "false"}>
      <div className="site-header__inner">
        <a className="brand" href={home} aria-label={nav.home}>
          <Logo />
          <span className="brand__text">
            <span className="brand__name">{brand.name}</span>
            <span className="brand__tag">{brand.tagline}</span>
          </span>
        </a>
        <nav aria-label={nav.label} className="site-nav" data-open={open ? "true" : "false"} id="site-nav">
          <ul>
            {links.map(([href, label]) => (
              <li key={href}>
                <a href={href} onClick={() => setOpen(false)}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header__actions">
          <a className="lang-switch" href={otherHref} hrefLang={other} lang={other} onClick={switchLang} aria-label={switchLangAria}>
            <span className="lang-switch__long">{otherLangLabel}</span>
            <span className="lang-switch__short" aria-hidden="true">
              {otherLangShort}
            </span>
          </a>
          <a className="btn btn--small btn--solid header-cta" href={`/${locale}/stay/`}>
            {nav.reserve}
          </a>
          <button
            ref={menuBtn}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="menu-toggle__bars" aria-hidden="true" />
            <span className="visually-hidden">{open ? nav.close : nav.menu}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
