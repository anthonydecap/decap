"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import clsx from "clsx";
import { useNotes } from "./noteNames";

/**
 * Choosing a range on a keyboard: every note of the rank is a key; the keys in the range are lit, the others dimmed.
 * Tap a key to move the nearest end there, or drag over the keys. The two ends above the keys are sliders for the
 * keyboard (arrows per note, Shift + arrows per octave).
 */

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);

export function PianoRange({
  low,
  high,
  from,
  to,
  onChange,
  name,
  lowestLabel = "lowest note",
  highestLabel = "highest note",
}: {
  /** the lowest and highest note the rank has */
  low: number;
  high: number;
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
  name: string;
  /** the handles' names for screen readers, in the visitor's language */
  lowestLabel?: string;
  highestLabel?: string;
}) {
  const notes = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const whites = notes.filter((n) => !isBlack(n));
  const W = 100 / whites.length; // width of a white key, % of the keyboard
  const whitesBelow = (n: number) => whites.filter((w) => w < n).length;
  /** centre of a key, % from the left */
  const centre = (n: number) => (isBlack(n) ? whitesBelow(n) * W : (whitesBelow(n) + 0.5) * W);
  const drag = useRef<"from" | "to" | null>(null);
  const { name: noteName, label } = useNotes();

  function set(end: "from" | "to", n: number) {
    if (end === "from") onChange(Math.max(low, Math.min(n, to - 1)), to);
    else onChange(from, Math.min(high, Math.max(n, from + 1)));
  }
  function noteAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-midi]");
    return el ? Number(el.dataset.midi) : null;
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    const n = noteAt(e.clientX, e.clientY);
    if (n === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = n <= from ? "from" : n >= to ? "to" : n - from <= to - n ? "from" : "to";
    set(drag.current, n);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const n = noteAt(e.clientX, e.clientY);
    if (n !== null) set(drag.current, n);
  }
  function key(end: "from" | "to") {
    return (e: KeyboardEvent<HTMLButtonElement>) => {
      const step = e.shiftKey ? 12 : 1;
      const v = end === "from" ? from : to;
      const next =
        e.key === "ArrowLeft" || e.key === "ArrowDown" ? v - step : e.key === "ArrowRight" || e.key === "ArrowUp" ? v + step : e.key === "Home" ? low : e.key === "End" ? high : null;
      if (next === null) return;
      e.preventDefault();
      set(end, next);
    };
  }

  const handle = (end: "from" | "to") => {
    const v = end === "from" ? from : to;
    return (
      <button
        type="button"
        role="slider"
        aria-label={`${name}, ${end === "from" ? lowestLabel : highestLabel}`}
        aria-valuemin={low}
        aria-valuemax={high}
        aria-valuenow={v}
        aria-valuetext={label(v)}
        onKeyDown={key(end)}
        className="absolute top-0 -translate-x-1/2 cursor-grab rounded-full whitespace-nowrap bg-ink px-2.5 py-1 text-xs font-semibold text-page tabular-nums shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ left: `${centre(v)}%` }}
      >
        {label(v)}
      </button>
    );
  };

  return (
    <div className="scrollbar-quiet overflow-x-auto pb-1">
      <div className="relative min-w-[560px] px-4 select-none">
        <div className="relative h-8">
          {/* the chosen range as a line between the two ends */}
          <span
            aria-hidden
            className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink"
            style={{ left: `${centre(from)}%`, width: `${centre(to) - centre(from)}%` }}
          />
          {handle("from")}
          {handle("to")}
        </div>
        <div
          className="relative mt-1 h-24 touch-none"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          aria-hidden
        >
          <div className="flex h-full overflow-hidden rounded-b-lg rounded-t-sm ring-1 ring-black/15">
            {whites.map((n) => {
              const on = n >= from && n <= to;
              return (
                <div
                  key={n}
                  data-midi={n}
                  className={clsx(
                    "relative h-full flex-1 cursor-pointer border-r border-black/10 transition-colors duration-150 last:border-r-0",
                    on ? "bg-white" : "bg-neutral-200",
                  )}
                >
                  {(n === from || n === to) && <span className="absolute inset-x-1 bottom-1.5 h-1 rounded-full bg-neutral-900" />}
                  {n % 12 === 0 && <span className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-[9px] text-neutral-500">{noteName(n)}</span>}
                </div>
              );
            })}
          </div>
          {notes.filter(isBlack).map((n) => {
            const on = n >= from && n <= to;
            return (
              <div
                key={n}
                data-midi={n}
                className={clsx(
                  "absolute top-0 h-[60%] cursor-pointer rounded-b-[3px] transition-colors duration-150",
                  on ? "bg-neutral-900" : "bg-neutral-400",
                )}
                style={{ left: `${centre(n) - W * 0.3}%`, width: `${W * 0.6}%` }}
              >
                {(n === from || n === to) && <span className="absolute inset-x-0.5 bottom-1 h-1 rounded-full bg-white" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
