import { isAiConcept, type AnyImageName } from "@/lib/images";
import type { Locale } from "@/i18n";
import { getPages } from "@/i18n";
import { Picture } from "./Picture";

export interface Crumb {
  label: string;
  href?: string;
}

/** Breadcrumb trail; the last item is the current page. */
export function Breadcrumbs({ locale, items, light }: { locale: Locale; items: Crumb[]; light?: boolean }) {
  const p = getPages(locale).nav;
  const all: Crumb[] = [{ label: p.home, href: `/${locale}/` }, ...items];
  return (
    <nav aria-label={p.breadcrumb} className={`breadcrumbs${light ? " breadcrumbs--light" : ""}`}>
      <ol>
        {all.map((c, i) => (
          <li key={`${c.label}-${i}`}>
            {c.href && i < all.length - 1 ? <a href={c.href}>{c.label}</a> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Editorial page hero: full-bleed CGI render or labelled AI concept image with a reading scrim, breadcrumbs, title and lede. */
export function PageHero({
  locale,
  image,
  alt,
  eyebrow,
  title,
  lede,
  crumbs,
  children,
  compact,
}: {
  locale: Locale;
  image: AnyImageName;
  alt: string;
  eyebrow?: string;
  title: string;
  lede?: string;
  crumbs: Crumb[];
  children?: React.ReactNode;
  compact?: boolean;
}) {
  const common = getPages(locale).common;
  const ai = isAiConcept(image);
  return (
    <section className={`page-hero${compact ? " page-hero--compact" : ""}`} aria-labelledby="page-title">
      <div className="page-hero__media">
        <Picture name={image} alt={alt} sizes="100vw" priority />
        <div className="page-hero__scrim" aria-hidden="true" />
        <p className="cgi-badge" data-kind={ai ? "ai" : "cgi"}>
          {ai ? (
            <>
              <span className="cgi-badge__long">{common.aiNote}</span>
              <span className="cgi-badge__short">{common.aiNoteShort}</span>
            </>
          ) : (
            common.cgiNote
          )}
        </p>
      </div>
      <div className="container page-hero__content">
        <Breadcrumbs locale={locale} items={crumbs} light />
        {eyebrow && <p className="eyebrow eyebrow--light">{eyebrow}</p>}
        <h1 id="page-title" className="page-hero__title">
          {title}
        </h1>
        {lede && <p className="page-hero__lede">{lede}</p>}
        {children}
      </div>
    </section>
  );
}
