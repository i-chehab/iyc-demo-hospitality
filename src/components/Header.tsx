"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Dict, Locale, PagesDict } from "@/i18n";
import { LOCALE_STORAGE_KEY, safeSet } from "@/lib/site";
import { href, type PageKey } from "@/lib/routes";
import { Logo } from "./Logo";

interface Props {
  locale: Locale;
  nav: Dict["nav"];
  pnav: PagesDict["nav"];
  brand: Dict["brand"];
  otherLangLabel: string;
  otherLangShort: string;
  switchLangAria: string;
}

/** Primary sections shown in the bar on wide screens; the drawer adds the secondary pages. */
const PRIMARY: PageKey[] = ["rooms", "dining", "spa", "experiences", "offers", "island", "gallery"];
const SECONDARY: PageKey[] = ["explore", "faq", "stay"];

export function Header({ locale, nav, pnav, brand, otherLangLabel, otherLangShort, switchLangAria }: Props) {
  const pathname = usePathname() || `/${locale}/`;
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const other: Locale = locale === "ar" ? "en" : "ar";
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, "") || "/";
  const otherHref = `/${other}${rest.startsWith("/") ? rest : `/${rest}`}`;
  const home = `/${locale}/`;
  // Every page opens on a dark image hero except the booking flow, which needs a solid bar.
  const hasHero = !rest.startsWith("/stay");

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

  const isActive = (key: PageKey) => rest === `/${key}/` || rest.startsWith(`/${key}/`) || rest === `/${key}`;
  const label = (key: PageKey) => (key === "stay" ? pnav.book : pnav[key as Exclude<PageKey, "stay">]);
  const item = (key: PageKey, secondary = false) => (
    <li key={key} className={secondary ? "site-nav__secondary" : undefined}>
      <a href={href(locale, key)} aria-current={isActive(key) ? "page" : undefined} onClick={() => setOpen(false)}>
        {label(key)}
      </a>
    </li>
  );

  return (
    <header className="site-header" data-solid={solid || open || !hasHero ? "true" : "false"}>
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
            {PRIMARY.map((k) => item(k))}
            {SECONDARY.map((k) => item(k, true))}
          </ul>
        </nav>
        <div className="site-header__actions">
          <a className="lang-switch" href={otherHref} hrefLang={other} lang={other} onClick={switchLang} aria-label={switchLangAria}>
            <span className="lang-switch__long">{otherLangLabel}</span>
            <span className="lang-switch__short" aria-hidden="true">
              {otherLangShort}
            </span>
          </a>
          <a className="btn btn--small btn--solid header-cta" href={href(locale, "stay")} aria-current={isActive("stay") ? "page" : undefined}>
            {pnav.book}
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
