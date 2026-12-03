import { useSyncExternalStore } from "react";

/**
 * Starts the downloads the 3D view will need before it asks for them, so they run in parallel with the catalog and
 * the first calculation instead of after them: the flightcase parts, the person and the studio light at once, the
 * pipes of the chosen setup as soon as the catalog is there, the other pipes when the browser is idle. The 3D loaders
 * then find the files in the HTTP cache (next.config.ts gives /configurator/* a cache lifetime).
 *
 * The bytes of the files the first chest needs are counted, so the loading card can show real progress
 * (useAssetProgress); the idle downloads of the rest of the library are not counted.
 */

type Entry = { loaded: number; total: number; done: boolean; counted: boolean };
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
type Progress = { pct: number; done: boolean; started: boolean };
let snapshot: Progress = { pct: 0, done: false, started: false };

function publish() {
  let loaded = 0;
  let total = 0;
  let done = true;
  let started = false;
  for (const e of entries.values()) {
    if (!e.counted) continue;
    started = true;
    loaded += e.loaded;
    total += e.total;
    done &&= e.done;
  }
  // never backwards: a file's size is only known once its download starts, so the total can still grow
  const pct = Math.max(snapshot.pct, total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0);
  if (
    pct === snapshot.pct &&
    done === snapshot.done &&
    started === snapshot.started
  )
    return;
  snapshot = { pct, done: started && done, started };
  listeners.forEach((l) => l());
}

async function prefetch(url: string, priority: "high" | "low", count: boolean) {
  if (typeof window === "undefined") return;
  const known = entries.get(url);
  if (known) {
    if (count && !known.counted) {
      known.counted = true;
      publish();
    }
    return;
  }
  const entry: Entry = { loaded: 0, total: 0, done: false, counted: count };
  entries.set(url, entry);
  publish();
  try {
    // `priority` is a hint (Chrome, Edge); other browsers ignore it
    const res = await fetch(url, { priority } as RequestInit);
    entry.total = Number(res.headers.get("content-length")) || 0;
    const reader = res.body?.getReader();
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        entry.loaded += value.byteLength;
        if (entry.loaded > entry.total) entry.total = entry.loaded;
        publish();
      }
    }
  } catch {
    // a failed prefetch is not an error: the 3D loader asks for the file again itself
  }
  entry.loaded = entry.total = Math.max(entry.loaded, entry.total, 1);
  entry.done = true;
  publish();
}

/** Right away on mount: the files every chest uses. Low priority, so the small catalog and calculation requests go
 *  first (the 3D code itself is already fetched early by Next.js for the dynamic import). */
export function preloadStatic() {
  void prefetch("/configurator/flightcase/parts.glb", "low", true);
  void prefetch("/configurator/studio.hdr", "low", true);
  void prefetch("/configurator/person.glb", "low", true);
}

export const pipeUrl = (template: string) =>
  `/configurator/pipes/${template}.glb`;

/** The pipe models of the ranks on screen now (counted in the progress). */
export function preloadPipes(templates: string[]) {
  for (const t of templates) void prefetch(pipeUrl(t), "high", true);
}

/** The rest of the library, when the browser has nothing better to do: another setup then opens at once. */
export function preloadPipesIdle(templates: string[]) {
  const run = () =>
    templates.forEach((t) => void prefetch(pipeUrl(t), "low", false));
  if ("requestIdleCallback" in window)
    window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

/** Progress of the files the first chest needs: pct 0..100, done, started. */
export function useAssetProgress(): Progress {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
}
