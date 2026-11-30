"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t, type Dict } from "@/i18n";
import { isAiConcept, type AnyImageName as ImageName } from "@/lib/images";
import { Picture } from "./Picture";
import { Icon } from "./Icons";

export interface GalleryItem {
  image: string;
  caption: string;
  alt: string;
  category?: string;
}

interface Props {
  copy: Dict["gallery"];
  dir: string;
  items?: GalleryItem[];
  /** heading block; omit `title` when the page already provides the heading */
  title?: string;
  eyebrow?: string;
  lede?: string;
  id?: string;
  /** optional category filter: [id, label][] plus "all" label */
  filters?: { label: string; all: string; count: string; categories: [string, string][] };
  layout?: "mosaic" | "strip";
  headingLevel?: 2 | 3;
}

/** "CGI" for renders, the localized "AI concept" label for AI-generated editorial images. */
function MediaChip({ image, ai }: { image: string; ai: string }) {
  return isAiConcept(image) ? <span className="cgi-chip cgi-chip--inline cgi-chip--ai">{ai}</span> : <span className="cgi-chip cgi-chip--inline">CGI</span>;
}

/** Image grid with an accessible <dialog> lightbox (arrow keys follow reading direction, swipe). */
export function Gallery({ copy, dir, items: itemsProp, title, eyebrow, lede, id = "gallery", filters, layout = "mosaic", headingLevel = 2 }: Props) {
  const all: GalleryItem[] = itemsProp ?? copy.items;
  const [filter, setFilter] = useState<string>("all");
  const items = useMemo(() => (filter === "all" ? all : all.filter((i) => i.category === filter)), [all, filter]);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const n = items.length;
  const rtl = dir === "rtl";
  const H = `h${headingLevel}` as "h2" | "h3";

  const open = (i: number, btn: HTMLButtonElement) => {
    opener.current = btn;
    setIndex(i);
    dialog.current?.showModal();
  };
  const close = useCallback(() => dialog.current?.close(), []);
  const step = useCallback((delta: number) => setIndex((i) => (i === null ? i : (i + delta + n) % n)), [n]);

  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    const onClose = () => {
      setIndex(null);
      opener.current?.focus();
    };
    dlg.addEventListener("close", onClose);
    return () => dlg.removeEventListener("close", onClose);
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    // Arrow keys follow reading direction: in RTL, ArrowLeft moves forward.
    if (e.key === "ArrowRight") step(rtl ? -1 : 1);
    if (e.key === "ArrowLeft") step(rtl ? 1 : -1);
  };

  // Horizontal swipe; vertical movement is left to the browser (touch-action: pan-y).
  const start = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const forward = dx < 0;
      step(forward !== rtl ? 1 : -1);
    }
  };

  const item = index === null ? null : items[index];
  const titleId = `${id}-title`;

  return (
    <section id={id} className={`section gallery gallery--${layout}`} aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : copy.dialogLabel}>
      <div className="container">
        {title && (
          <header className="section-head">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <H id={titleId} className="section-title">
              {title}
            </H>
            {lede && <p className="section-lede">{lede}</p>}
          </header>
        )}
        {filters && (
          <div className="gallery__filters" role="group" aria-label={filters.label}>
            {[["all", filters.all] as [string, string], ...filters.categories].map(([key, label]) => (
              <button key={key} type="button" className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
            <p className="gallery__count" aria-live="polite">
              {t(filters.count, { n })}
            </p>
          </div>
        )}
        <ul className="gallery__grid">
          {items.map((g, i) => (
            <li key={g.image} className={`gallery__item gallery__item--${i % 6}`}>
              <button type="button" className="gallery__button" onClick={(e) => open(i, e.currentTarget)} aria-label={t(copy.open, { caption: g.caption })}>
                <Picture name={g.image as ImageName} alt={g.alt} sizes="(min-width: 960px) 33vw, (min-width: 600px) 50vw, 100vw" />
              </button>
              <p className="gallery__caption" aria-hidden="true">
                {g.caption} <MediaChip image={g.image} ai={copy.chipAi} />
              </p>
            </li>
          ))}
        </ul>
      </div>

      <dialog ref={dialog} className="lightbox" aria-label={copy.dialogLabel} onKeyDown={onKey}>
        {item && index !== null && (
          <div className="lightbox__inner">
            <div className="lightbox__bar">
              <p className="lightbox__counter" aria-live="polite">
                {t(copy.counter, { i: index + 1, n })}
              </p>
              <button type="button" className="icon-btn icon-btn--light" onClick={close} aria-label={copy.close}>
                <Icon name="close" />
              </button>
            </div>
            <figure className="lightbox__figure" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (start.current = null)}>
              <Picture key={item.image} name={item.image as ImageName} alt={item.alt} sizes="100vw" />
              <figcaption>
                {item.caption} <MediaChip image={item.image} ai={copy.chipAi} />
                <span className="lightbox__hint">{copy.swipe}</span>
              </figcaption>
            </figure>
            <div className="lightbox__nav">
              <button type="button" className="icon-btn icon-btn--light" onClick={() => step(-1)} aria-label={copy.prev}>
                <Icon name="chevron" className="flip-ltr" />
              </button>
              <button type="button" className="icon-btn icon-btn--light" onClick={() => step(1)} aria-label={copy.next}>
                <Icon name="chevron" className="flip-rtl" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
