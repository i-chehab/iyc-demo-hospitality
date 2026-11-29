"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { t, type Dict } from "@/i18n";
import type { ImageName } from "@/generated/images";
import { Picture } from "./Picture";
import { Icon } from "./Icons";

export function Gallery({ copy, dir }: { copy: Dict["gallery"]; dir: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const n = copy.items.length;
  const rtl = dir === "rtl";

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

  const item = index === null ? null : copy.items[index];

  return (
    <section id="gallery" className="section gallery" aria-labelledby="gallery-title">
      <div className="container">
        <header className="section-head">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2 id="gallery-title" className="section-title">
            {copy.title}
          </h2>
          <p className="section-lede">{copy.lede}</p>
        </header>
        <ul className="gallery__grid">
          {copy.items.map((g, i) => (
            <li key={g.image} className={`gallery__item gallery__item--${i}`}>
              <button type="button" className="gallery__button" onClick={(e) => open(i, e.currentTarget)} aria-label={t(copy.open, { caption: g.caption })}>
                <Picture name={g.image as ImageName} alt={g.alt} sizes="(min-width: 960px) 33vw, (min-width: 600px) 50vw, 100vw" />
              </button>
              <p className="gallery__caption" aria-hidden="true">
                {g.caption} <span className="cgi-chip cgi-chip--inline">CGI</span>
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
                {item.caption} <span className="cgi-chip cgi-chip--inline">CGI</span>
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
