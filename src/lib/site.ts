/** Absolute origin used for metadata (OG URLs). Override with NEXT_PUBLIC_SITE_URL when hosting. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:4176").replace(/\/$/, "");

export const IYC_URL = "https://iyc.global/";

export const LOCALE_STORAGE_KEY = "aelvora-locale";
export const MODE_STORAGE_KEY = "aelvora-light";

export function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode, blocked) — state simply isn't remembered */
  }
}
