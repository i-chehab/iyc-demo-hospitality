"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import type { ImageName } from "@/generated/images";
import { Picture } from "./Picture";

const IMAGES: ImageName[] = ["suite", "hero-day", "dining", "hero-night"];

/**
 * Scroll narrative: on wide screens the image frame stays pinned while chapters scroll past
 * and cross-fade the frame; on narrow screens each chapter carries its own image.
 */
export function Narrative({ copy }: { copy: Dict["narrative"] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const els = refs.current.filter(Boolean) as HTMLElement[];
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="narrative" aria-labelledby="narrative-title">
      <div className="container narrative__head">
        <p className="eyebrow">{copy.eyebrow}</p>
        <h2 id="narrative-title" className="section-title">
          {copy.title}
        </h2>
      </div>
      <div className="container narrative__body">
        <div className="narrative__frame" aria-hidden="true">
          {IMAGES.map((img, i) => (
            <div key={img} className="narrative__frame-layer" data-active={i === active ? "true" : "false"}>
              <Picture name={img} alt="" sizes="(min-width: 960px) 55vw, 100vw" />
            </div>
          ))}
          <ol className="narrative__dots">
            {copy.chapters.map((c, i) => (
              <li key={c.time} data-active={i === active ? "true" : "false"} />
            ))}
          </ol>
        </div>
        <ol className="narrative__chapters">
          {copy.chapters.map((c, i) => (
            <li
              key={c.time}
              className="narrative__chapter"
              data-index={i}
              data-active={i === active ? "true" : "false"}
              ref={(el) => {
                refs.current[i] = el;
              }}
            >
              <div className="narrative__chapter-media">
                <Picture name={IMAGES[i]} alt="" sizes="100vw" />
              </div>
              <p className="narrative__time" dir="ltr">
                {c.time}
              </p>
              <h3 className="narrative__title">{c.title}</h3>
              <p className="narrative__text">{c.body}</p>
              <p className="visually-hidden">{c.alt}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
