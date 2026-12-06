"use client";

import { useId, useSyncExternalStore } from "react";
import clsx from "clsx";
import { CaretDown } from "@phosphor-icons/react";
import { MIDDLE_C_OPTIONS, noteHz, noteLabel, noteName } from "@/modules/configurator/notes";

/**
 * The visitor's octave convention for note names (Tony's notes.ts, the same rules as PipeCreator): MIDI 60 is called C4
 * (scientific, the default), C3 (Yamaha, Cubase, Logic) or C5 (Cakewalk, FL Studio). Only the name changes; the MIDI
 * number, which is shown next to every name ("C4 (60)"), and every calculation stay the same. Remembered in this browser
 * and shared by the chest and the pipe configurator.
 */

export type MiddleC = 3 | 4 | 5;
const KEY = "decap.middleC";
const listeners = new Set<() => void>();

function read(): MiddleC {
  try {
    const v = Number(window.localStorage.getItem(KEY));
    return v === 3 || v === 5 ? v : 4;
  } catch {
    return 4; // storage blocked (a private window): the default
  }
}

export function setMiddleC(v: MiddleC) {
  try {
    window.localStorage.setItem(KEY, String(v));
  } catch {
    // not remembered, but still used on this page
  }
  current = v;
  listeners.forEach((l) => l());
}

let current: MiddleC | null = null;

/** The note-name helpers in the chosen convention. */
export function useNotes() {
  const middleC = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          current = read();
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    () => (current ??= read()),
    () => 4 as MiddleC,
  );
  return {
    middleC,
    /** "C4" */
    name: (n: number) => noteName(n, middleC),
    /** "C4 (60)" */
    label: (n: number) => noteLabel(n, middleC),
    /** the frequency of a note, rounded: 65 for C2 (36) */
    hz: (n: number) => Math.round(noteHz(n)),
  };
}

/** The choice itself: a small labelled select, with the three conventions. `labels` overrides the English option texts. */
export function NoteNamesChoice({ label = "Note names", labels, className }: { label?: string; labels?: readonly string[]; className?: string }) {
  const { middleC } = useNotes();
  const id = useId();
  return (
    <div className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      <label htmlFor={id} className="text-ink-muted">
        {label}
      </label>
      <span className="relative inline-flex">
        <select
          id={id}
          value={middleC}
          onChange={(e) => setMiddleC(Number(e.target.value) as MiddleC)}
          className="min-h-9 cursor-pointer appearance-none rounded-full border border-line bg-page py-1.5 pr-9 pl-3.5 text-sm text-ink transition-colors hover:border-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {MIDDLE_C_OPTIONS.map((o, i) => (
            <option key={o.middleC} value={o.middleC}>
              {labels?.[i] ?? o.label}
            </option>
          ))}
        </select>
        <CaretDown size={14} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-muted" aria-hidden />
      </span>
    </div>
  );
}
