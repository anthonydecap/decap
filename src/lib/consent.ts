"use client";

import { useEffect, useState } from "react";

/**
 * The visitor's cookie choice, kept in localStorage (no cookie of its own). Necessary storage
 * (language, shop session, this choice) needs no consent; the categories below do.
 *
 * - statistics: Google Analytics (only offered when NEXT_PUBLIC_GA_ID is set)
 * - videos: YouTube and Vimeo players, which may set their own cookies
 */
export type Consent = { statistics: boolean; videos: boolean };

const STORAGE_KEY = "decap-consent";
const LEGACY_KEY = "decap-analytics-consent";
const CHANGED = "decap:consent";
const OPEN = "decap:cookie-settings";

/** The stored choice, or null when the visitor has not chosen yet. */
export function readConsent(): Consent | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      return { statistics: v.statistics === true, videos: v.videos === true };
    }
    // Choice made with the earlier analytics-only banner.
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    if (legacy === "granted" || legacy === "denied") return { statistics: legacy === "granted", videos: false };
  } catch {
    // Blocked storage or a damaged value: ask again.
  }
  return null;
}

export function saveConsent(consent: Consent) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Private mode or blocked storage: the choice lasts for this page view only.
  }
  window.dispatchEvent(new CustomEvent<Consent>(CHANGED, { detail: consent }));
}

/** Adds to the stored choice, e.g. `{ videos: true }` when the visitor plays a YouTube video. */
export function grantConsent(part: Partial<Consent>) {
  saveConsent({ ...(readConsent() ?? { statistics: false, videos: false }), ...part });
}

/** Reopens the cookie banner (footer link "Cookie settings"). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN));
}

export function onOpenCookieSettings(handler: () => void) {
  window.addEventListener(OPEN, handler);
  return () => window.removeEventListener(OPEN, handler);
}

/** The current choice, updated live; null before mount and while the visitor has not chosen. */
export function useConsent(): Consent | null {
  const [consent, setConsent] = useState<Consent | null>(null);
  useEffect(() => {
    // localStorage only exists in the browser: read it after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(readConsent());
    const update = (e: Event) => setConsent((e as CustomEvent<Consent>).detail);
    window.addEventListener(CHANGED, update);
    return () => window.removeEventListener(CHANGED, update);
  }, []);
  return consent;
}
