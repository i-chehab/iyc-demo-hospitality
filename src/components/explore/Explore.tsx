"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { ModeToggle, useMode } from "../ModeProvider";
import { Icon } from "../Icons";
import { SPOTS, type SpotId } from "./geo";
import { SitePlan } from "./SitePlan";
import type { MaquetteApi, Projected } from "./scene";

type Status = "idle" | "loading" | "ready" | "fallback" | "error";

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Explore({ copy, mode: modeCopy, rtl, lede, asPage }: { copy: Dict["explore"]; mode: Dict["mode"]; rtl: boolean; lede?: string; asPage?: boolean }) {
  const { mode } = useMode();
  const [status, setStatus] = useState<Status>("idle");
  const [selected, setSelected] = useState<SpotId>("pool");
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<MaquetteApi | null>(null);
  const markers = useRef<Record<string, HTMLButtonElement | null>>({});
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const onProject = useCallback((pts: Projected[]) => {
    for (const p of pts) {
      const el = markers.current[p.id];
      if (!el) continue;
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      el.dataset.visible = p.visible ? "true" : "false";
    }
  }, []);

  // Decide between 3D and the plan, then lazy-load three.js when the section nears the viewport.
  useEffect(() => {
    if (!hasWebGL()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus("fallback");
      return;
    }
    const el = section.current;
    if (!el) return;
    let cancelled = false;
    const load = async () => {
      setStatus("loading");
      try {
        const { createMaquette } = await import("./scene");
        if (cancelled || !canvas.current) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        api.current = createMaquette(canvas.current, { mode: modeRef.current, reducedMotion: reduced, onProject });
        setStatus("ready");
      } catch (err) {
        console.warn("3D model unavailable, showing site plan instead.", err);
        if (!cancelled) setStatus("error");
      }
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void load();
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      api.current?.dispose();
      api.current = null;
    };
  }, [onProject]);

  useEffect(() => {
    api.current?.setMode(mode);
  }, [mode, status]);

  const select = (id: SpotId) => {
    setSelected(id);
    api.current?.focus(id);
  };

  const three = status === "ready" || status === "loading";
  const plan = status === "fallback" || status === "error" || status === "idle";
  const spot = copy.spots[selected];
  const labels = Object.fromEntries(SPOTS.map((s) => [s.id, copy.spots[s.id].name])) as Record<SpotId, string>;

  return (
    <section id="explore" ref={section} className="section explore" aria-labelledby="explore-title" data-mode={mode}>
      <div className="container">
        <header className="section-head">
          <p className="eyebrow">{copy.eyebrow}</p>
          {asPage ? (
            <h1 id="explore-title" className="section-title section-title--xl">
              {copy.title}
            </h1>
          ) : (
            <h2 id="explore-title" className="section-title">
              {copy.title}
            </h2>
          )}
          <p className="section-lede">{copy.lede}</p>
          {lede && <p className="fine-print">{lede}</p>}
        </header>

        <div className="explore__layout">
          <div className="explore__stage" data-status={status}>
            {three && (
              <div className="explore__canvas-wrap">
                <canvas ref={canvas} className="explore__canvas" aria-hidden="true" />
                {status === "ready" &&
                  SPOTS.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      className="explore__marker"
                      data-selected={selected === s.id ? "true" : "false"}
                      ref={(el) => {
                        markers.current[s.id] = el;
                      }}
                      onClick={() => select(s.id)}
                    >
                      {i + 1}
                    </button>
                  ))}
                {status === "loading" && (
                  <p className="explore__loading" role="status">
                    {copy.loading}
                  </p>
                )}
              </div>
            )}
            {plan && (
              <div className="explore__plan">
                <SitePlan title={copy.planTitle} selected={selected} onSelect={select} labels={labels} />
              </div>
            )}
            <p className="explore__caption">
              <span>{copy.modelLabel}</span>
              {status === "ready" && <span className="explore__hint">{copy.hint}</span>}
            </p>
            {(status === "fallback" || status === "error") && (
              <p className="explore__notice" role="note">
                {status === "fallback" ? copy.fallback : copy.loadError}
              </p>
            )}
          </div>

          <div className="explore__panel">
            <ModeToggle legend={modeCopy.legend} day={modeCopy.day} night={modeCopy.night} name="explore-light" />
            {status === "ready" && (
              <div className="explore__controls" role="group" aria-label={copy.modelLabel}>
                <button type="button" className="icon-btn" onClick={() => api.current?.rotate(rtl ? -0.5 : 0.5)} aria-label={copy.rotateLeft}>
                  <Icon name="chevron" className="flip-ltr" />
                </button>
                <button type="button" className="icon-btn" onClick={() => api.current?.rotate(rtl ? 0.5 : -0.5)} aria-label={copy.rotateRight}>
                  <Icon name="chevron" className="flip-rtl" />
                </button>
                <button type="button" className="icon-btn" onClick={() => api.current?.zoom(0.82)} aria-label={copy.zoomIn}>
                  <Icon name="plus" />
                </button>
                <button type="button" className="icon-btn" onClick={() => api.current?.zoom(1.22)} aria-label={copy.zoomOut}>
                  <Icon name="minus" />
                </button>
                <button type="button" className="icon-btn" onClick={() => api.current?.reset()} aria-label={copy.reset}>
                  <Icon name="reset" />
                </button>
              </div>
            )}
            <h2 className="explore__places-title">{copy.places}</h2>
            <ol className="explore__spots">
              {SPOTS.map((s, i) => (
                <li key={s.id}>
                  <button type="button" className="spot-btn" aria-pressed={selected === s.id} aria-controls="explore-detail" onClick={() => select(s.id)}>
                    <span className="spot-btn__num" aria-hidden="true">
                      {i + 1}
                    </span>
                    {copy.spots[s.id].name}
                  </button>
                </li>
              ))}
            </ol>
            <div id="explore-detail" className="explore__detail" aria-live="polite">
              <h3>{spot.name}</h3>
              <p>{spot.body}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
