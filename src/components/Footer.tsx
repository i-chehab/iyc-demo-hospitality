import { getDict, type Locale } from "@/i18n";
import { IYC_URL } from "@/lib/site";
import { Logo } from "./Logo";

export function Footer({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const other = getDict(locale === "ar" ? "en" : "ar");
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <Logo size={44} />
          <p className="site-footer__name">{d.brand.name}</p>
          <p className="muted">{d.brand.tagline}</p>
        </div>
        <nav aria-label={d.nav.label} className="site-footer__nav">
          <ul>
            <li><a href={`/${locale}/#suites`}>{d.nav.suites}</a></li>
            <li><a href={`/${locale}/#experiences`}>{d.nav.experiences}</a></li>
            <li><a href={`/${locale}/#island`}>{d.nav.island}</a></li>
            <li><a href={`/${locale}/stay/`}>{d.nav.reserve}</a></li>
            <li>
              <a href={`/${other.locale}/`} hrefLang={other.locale} lang={other.locale}>
                {other.langName}
              </a>
            </li>
            <li>
              <a href={IYC_URL} target="_blank" rel="noopener">
                iyc.global <span className="visually-hidden">{d.iyc.external}</span>
              </a>
            </li>
          </ul>
        </nav>
        <div className="site-footer__legal">
          <p>{d.footer.rights}</p>
          <p className="muted">{d.footer.credits}</p>
          <p className="muted" lang={other.locale} dir={other.dir}>
            {other.disclosure.label} — {other.disclosure.text}
          </p>
          <a className="link-arrow" href="#main">
            {d.footer.backToTop}
          </a>
        </div>
      </div>
    </footer>
  );
}
