"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowsLeftRight,
  Check,
  Hand,
  Info,
  ListNumbers,
  Minus,
  Plus,
} from "@phosphor-icons/react";
import { fieldClass } from "@/components/EnquiryForm";
import type { PlacedRank, RowAlign, RowShape, RowSpec } from "@/modules/configurator/api";
import { focusRing } from "./panels";
import { useNotes } from "./noteNames";
import { useCfgCopy } from "./copy";

/**
 * Arranging the pipes of one rank (website UI), in the choices panel so the 3D stays free. The same data and behaviour
 * as Tony's PlacementPanel (src/modules/configurator/ui/PlacementPanel.tsx, the web version of PipeCreator's "Place
 * rank"): rows from the back to the front, per row the shape, the alignment, the distances and, for "your own order",
 * the pipe numbers from left to right. Every change calls onChange(rows) at once; the API places the rank again and the
 * 3D follows.
 */

const SHAPES: { value: RowShape; label: string; bars?: number[]; icon?: ReactNode }[] = [
  { value: "carat", label: "Biggest pipes in the middle", bars: [2, 3, 4, 5, 4, 3, 2] },
  { value: "v", label: "Biggest pipes at the sides", bars: [5, 4, 3, 2, 3, 4, 5] },
  { value: "slashLeft", label: "Biggest pipes on the left", bars: [5, 4.4, 3.8, 3.2, 2.6, 2.1, 1.6] },
  { value: "slashRight", label: "Biggest pipes on the right", bars: [1.6, 2.1, 2.6, 3.2, 3.8, 4.4, 5] },
  { value: "equal", label: "In order, with equal gaps", bars: [3, 3, 3, 3, 3, 3, 3] },
  { value: "custom", label: "Your own order", icon: <ListNumbers size={20} aria-hidden /> },
  { value: "free", label: "Leave them where they are", icon: <Hand size={20} aria-hidden /> },
];

const ALIGNS: { value: RowAlign; label: string }[] = [
  { value: "back", label: "Back" },
  { value: "center", label: "Centre" },
  { value: "front", label: "Front" },
];

/** A small picture of a row: seven pipes, their heights in the order they stand. */
export function Bars({ bars }: { bars: number[] }) {
  return (
    <svg viewBox="0 0 28 22" className="h-5 w-7" aria-hidden>
      {bars.map((h, i) => (
        <rect key={i} x={1 + i * 3.8} y={21 - h * 4} width={2.4} height={h * 4} rx={0.8} fill="currentColor" />
      ))}
    </svg>
  );
}

/** A number with − and + beside it (mm or a pipe number); typing works too. */
function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  inline,
  onChange,
}: {
  label: string;
  /** label left, field right (a list of distances) instead of label above */
  inline?: boolean;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  const p = useCfgCopy().place;
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)));
  const btn = clsx(
    "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-30",
    focusRing,
  );
  return (
    <div className={clsx(inline && "flex items-center justify-between gap-3")}>
      <span className={clsx("block text-ink-muted", inline ? "text-sm" : "text-xs")}>{label}</span>
      <div className={clsx("flex items-center rounded-full border border-line bg-page p-0.5", inline ? "w-36 shrink-0" : "mt-1")}>
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(clamp(value - step))} aria-label={p.less(label)}>
          <Minus size={14} aria-hidden />
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v) && e.target.value !== "") onChange(clamp(v));
          }}
          className="w-full min-w-0 [appearance:textfield] bg-transparent text-center text-sm font-medium text-ink tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {suffix && <span className="-ml-1 pr-1 text-xs text-ink-muted">{suffix}</span>}
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(clamp(value + step))} aria-label={p.more(label)}>
          <Plus size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** An on/off pill for the view settings. */
function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={clsx(
        "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm transition-colors",
        on ? "border-ink bg-ink text-page" : "border-line text-ink-muted hover:border-ink-muted hover:text-ink",
        focusRing,
      )}
    >
      <span className={clsx("grid size-4 place-items-center rounded-full border", on ? "border-page" : "border-current")}>
        {on && <Check size={10} weight="bold" aria-hidden />}
      </span>
      {children}
    </button>
  );
}

function parseOrder(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function PlaceRankPanel({
  rank,
  name,
  rows,
  showNumbers,
  onToggleNumbers,
  onlyThisRank,
  onToggleOnly,
  onChange,
  onDone,
  busy,
  info,
}: {
  rank: PlacedRank;
  /** the rank's display name (Bourdon, Flute, ...) */
  name: string;
  rows: RowSpec[];
  showNumbers: boolean;
  onToggleNumbers: (v: boolean) => void;
  onlyThisRank: boolean;
  onToggleOnly: (v: boolean) => void;
  onChange: (rows: RowSpec[]) => void;
  onDone: () => void;
  busy: boolean;
  info: string;
}) {
  const n = rank.pipes.length;
  const { label } = useNotes();
  const t = useCfgCopy().place;
  // the name from the MIDI number in the visitor's convention ("C2 (36)"), not the engine's note text
  const noteOf = (nr: number) => {
    const midi = rank.pipes.find((p) => p.nr === nr)?.midi;
    return midi === undefined ? "" : label(midi);
  };
  // drafts while typing an order; otherwise the field shows what the API placed
  const [drafts, setDrafts] = useState<Record<number, string | undefined>>({});
  const [swap, setSwap] = useState<Record<number, { a: number; b: number }>>({});
  const orderValue = (i: number) => drafts[i] ?? rank.rows[i]?.order.join(", ") ?? "";
  const maxRows = Math.min(8, n);

  function bounds(i: number): [number, number] {
    const from = i === 0 ? 1 : rows[i].firstPipe;
    const to = i === rows.length - 1 ? n : rows[i + 1].firstPipe - 1;
    return [from, to];
  }
  function update(i: number, patch: Partial<RowSpec>) {
    onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  }
  function addRow() {
    if (rows.length >= maxRows) return;
    const last = rows[rows.length - 1];
    // the new front row takes the smallest pipes: the second half of the last row
    const [from, to] = bounds(rows.length - 1);
    const first = Math.max(from + 1, Math.ceil((from + to) / 2) + 1);
    onChange([...rows, { ...last, firstPipe: Math.min(n, first), order: undefined }]);
  }
  function applyOrder(i: number) {
    update(i, { order: parseOrder(orderValue(i)) });
    setDrafts((d) => ({ ...d, [i]: undefined }));
  }
  function doSwap(i: number) {
    const s = swap[i] ?? { a: 1, b: 2 };
    if (s.a === s.b) return;
    const current = [...(rank.rows[i]?.order ?? [])];
    const ia = current.indexOf(s.a);
    const ib = current.indexOf(s.b);
    if (ia < 0 || ib < 0) return;
    current[ia] = s.b;
    current[ib] = s.a;
    update(i, { order: current });
  }

  const pill = clsx(
    "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm text-ink transition-colors hover:border-ink-muted disabled:cursor-not-allowed disabled:opacity-40",
    focusRing,
  );

  return (
    <div className="px-6 pt-2 pb-6">
      <button
        type="button"
        onClick={onDone}
        className={clsx("-ml-2 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-2 text-sm text-ink-muted transition-colors hover:text-ink", focusRing)}
      >
        <ArrowLeft size={16} aria-hidden />
        {t.back}
      </button>

      <h3 className="mt-2 text-lg font-semibold text-ink">{t.title(name)}</h3>
      <p className="mt-1 text-sm text-ink-muted">
        {t.intro(n, rows.length)}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Toggle on={showNumbers} onChange={onToggleNumbers}>
          {t.numbers}
        </Toggle>
        <Toggle on={onlyThisRank} onChange={onToggleOnly}>
          {t.onlyThis}
        </Toggle>
      </div>

      <ol className="mt-5 space-y-3">
        {rows.map((row, i) => {
          const [from, to] = bounds(i);
          const shape = SHAPES.find((s) => s.value === row.shape) ?? SHAPES[0];
          const where = rows.length === 1 ? "" : i === 0 ? t.back_ : i === rows.length - 1 ? t.front_ : "";
          const shapeLabel = t.shapes[shape.value] ?? shape.label;
          return (
            <li key={i} className="rounded-2xl border border-line bg-page/40 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold text-ink">
                  {t.row(i + 1)}
                  <span className="font-normal text-ink-muted">{where}</span>
                </p>
                <p className="text-sm text-ink-muted tabular-nums">
                  {t.rowPipes(from, to, noteOf(from), noteOf(to))}
                </p>
              </div>

              {i > 0 && (
                <div className="mt-3 max-w-[11rem]">
                  <Stepper
                    label={t.startsAt}
                    value={row.firstPipe}
                    min={rows[i - 1].firstPipe + 1}
                    max={(rows[i + 1]?.firstPipe ?? n + 1) - 1}
                    onChange={(v) => update(i, { firstPipe: v })}
                  />
                </div>
              )}

              <p className="mt-4 text-xs text-ink-muted">{t.shape}</p>
              <div role="radiogroup" aria-label={t.shapeOf(i + 1)} className="mt-1 grid grid-cols-7 gap-1">
                {SHAPES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={row.shape === s.value}
                    aria-label={t.shapes[s.value] ?? s.label}
                    title={t.shapes[s.value] ?? s.label}
                    onClick={() => update(i, { shape: s.value })}
                    className={clsx(
                      "grid aspect-square cursor-pointer place-items-center rounded-xl border transition-colors",
                      row.shape === s.value ? "border-ink bg-ink text-page" : "border-line text-ink-muted hover:border-ink-muted hover:text-ink",
                      focusRing,
                    )}
                  >
                    {s.bars ? <Bars bars={s.bars} /> : s.icon}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-ink">{shapeLabel}</p>

              {row.shape === "custom" && (
                <div className="mt-3 space-y-3 rounded-xl bg-page p-3">
                  <label className="block text-xs text-ink-muted">
                    {t.order}
                    <input
                      value={orderValue(i)}
                      onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))}
                      onBlur={() => applyOrder(i)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          applyOrder(i);
                        }
                      }}
                      placeholder={t.orderPlaceholder}
                      className={clsx(fieldClass, "mt-1 py-2 text-sm")}
                    />
                  </label>
                  <div className="flex items-end gap-2">
                    <Stepper label={t.swap} value={swap[i]?.a ?? from} min={1} max={n} onChange={(v) => setSwap((s) => ({ ...s, [i]: { a: v, b: s[i]?.b ?? from + 1 } }))} />
                    <Stepper label={t.with} value={swap[i]?.b ?? from + 1} min={1} max={n} onChange={(v) => setSwap((s) => ({ ...s, [i]: { a: s[i]?.a ?? from, b: v } }))} />
                    <button type="button" onClick={() => doSwap(i)} aria-label={t.swapTitle} title={t.swapTitle} className={clsx(pill, "px-3")}>
                      <ArrowsLeftRight size={16} aria-hidden />
                    </button>
                  </div>
                </div>
              )}

              <p className="mt-4 text-xs text-ink-muted">{t.align}</p>
              <div role="radiogroup" aria-label={t.alignOf(i + 1)} className="mt-1 grid grid-cols-3 gap-1 rounded-full border border-line p-0.5">
                {ALIGNS.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    role="radio"
                    aria-checked={row.align === a.value}
                    onClick={() => update(i, { align: a.value })}
                    className={clsx(
                      "min-h-9 cursor-pointer rounded-full text-sm transition-colors",
                      row.align === a.value ? "bg-ink font-semibold text-page" : "text-ink-muted hover:text-ink",
                      focusRing,
                    )}
                  >
                    {t.aligns[a.value] ?? a.label}
                  </button>
                ))}
              </div>

              <p className="mt-4 text-xs text-ink-muted">{t.distances}</p>
              <div className="mt-1 space-y-1.5">
                {(["back", "left", "right"] as const).map((k) => (
                  <Stepper
                    key={k}
                    inline
                    label={k === "back" ? t.fromBack : k === "left" ? t.fromLeft : t.fromRight}
                    suffix="mm"
                    value={row[k] ?? rank.rows[i]?.[k] ?? 0}
                    min={0}
                    max={5000}
                    step={5}
                    onChange={(v) => update(i, { [k]: v })}
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={addRow} disabled={rows.length >= maxRows} className={pill}>
          <Plus size={16} aria-hidden />
          {t.addRow}
        </button>
        <button type="button" onClick={() => onChange(rows.slice(0, -1))} disabled={rows.length <= 1} className={pill}>
          <Minus size={16} aria-hidden />
          {t.removeRow}
        </button>
        <button type="button" onClick={() => onChange([])} className={pill}>
          <ArrowCounterClockwise size={16} aria-hidden />
          {t.automatic}
        </button>
      </div>

      <p aria-live="polite" className="mt-3 min-h-5 text-sm text-ink-muted">
        {busy ? t.placing : ""}
      </p>

      {info && (
        <p className="mt-1 flex gap-3 rounded-xl bg-page px-4 py-3 text-sm text-ink-muted">
          <Info size={20} className="shrink-0 text-ink" aria-hidden />
          <span>{info}</span>
        </p>
      )}

      <button
        type="button"
        onClick={onDone}
        className={clsx(
          "mt-5 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-page transition hover:opacity-90 active:scale-[0.98]",
          focusRing,
        )}
      >
        {t.done}
      </button>
    </div>
  );
}
