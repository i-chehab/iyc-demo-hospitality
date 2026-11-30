import { getDict, getPages, type Locale } from "@/i18n";
import { IYC_URL } from "@/lib/site";
import { href, type PageKey } from "@/lib/routes";
import { Logo } from "./Logo";

export function Footer({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const p = getPages(locale).nav;
  const other = getDict(locale === "ar" ? "en" : "ar");
  const cols: [string, PageKey[]][] = [
    [p.footerStay, ["rooms", "offers", "stay"]],
    [p.footerDiscover, ["dining", "spa", "experiences", "gallery", "explore"]],
    [p.footerPlan, ["island", "faq"]],
  ];
  const label = (k: PageKey) => (k === "stay" ? p.book : p[k as Exclude<PageKey, "stay">]);
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <Logo size={44} />
          <p className="site-footer__name">{d.brand.name}</p>
          <p className="muted">{d.brand.tagline}</p>
        </div>
        {cols.map(([title, keys]) => (
          <nav key={title} aria-label={title} className="site-footer__nav">
            <h2 className="site-footer__heading">{title}</h2>
            <ul>
              {keys.map((k) => (
                <li key={k}>
                  <a href={href(locale, k)}>{label(k)}</a>
                </li>
              ))}
              {title === p.footerPlan && (
                <>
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
                </>
              )}
            </ul>
          </nav>
        ))}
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
