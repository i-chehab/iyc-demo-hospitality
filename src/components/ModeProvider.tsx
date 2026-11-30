"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MODE_STORAGE_KEY, safeGet, safeSet } from "@/lib/site";

export type LightMode = "day" | "night";

const Ctx = createContext<{ mode: LightMode; setMode: (m: LightMode) => void }>({ mode: "day", setMode: () => {} });

/** Shares the day/night choice between the hero and the 3D model; remembered per visitor. */
export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<LightMode>("day");

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("light");
    const stored = fromUrl === "night" || fromUrl === "day" ? fromUrl : safeGet(MODE_STORAGE_KEY);
    // Restoring a persisted preference after hydration (storage is unavailable during SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === "night" || stored === "day") setModeState(stored);
  }, []);

  const setMode = useCallback((m: LightMode) => {
    setModeState(m);
    safeSet(MODE_STORAGE_KEY, m);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.light = mode;
  }, [mode]);

  return <Ctx.Provider value={{ mode, setMode }}>{children}</Ctx.Provider>;
}

export function useMode() {
  return useContext(Ctx);
}

/** Accessible two-option radio group (native radios: arrow keys work out of the box). */
export function ModeToggle({ legend, day, night, name, className, onIntent }: { legend: string; day: string; night: string; name: string; className?: string; onIntent?: () => void }) {
  const { mode, setMode } = useMode();
  return (
    <fieldset className={["mode-toggle", className].filter(Boolean).join(" ")} onPointerEnter={onIntent} onFocus={onIntent} onTouchStart={onIntent}>
      <legend className="mode-toggle__legend">{legend}</legend>
      <div className="mode-toggle__options">
        {(["day", "night"] as const).map((m) => (
          <label key={m} className="mode-toggle__option" data-checked={mode === m ? "true" : "false"}>
            <input type="radio" name={name} value={m} checked={mode === m} onChange={() => setMode(m)} />
            <span aria-hidden="true" className={`mode-toggle__icon mode-toggle__icon--${m}`} />
            <span>{m === "day" ? day : night}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
