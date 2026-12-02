"use client";

import { useState } from "react";
import clsx from "clsx";
import { fieldClass } from "@/components/EnquiryForm";
import type { PlacedRank, RowAlign, RowShape, RowSpec } from "@/modules/configurator/api";

/**
 * Placement of one rank: rows (groups) from the back to the front, per row the shape, alignment, distances and, for
 * "custom order", the pipe numbers from left to right. The web version of PipeCreator's 3D panel "Place rank".
 * Every change calls onChange(rows) at once; the parent re-runs the configuration (the API places, the 3D follows).
 */

const SHAPES: { value: RowShape; label: string }[] = [
  { value: "carat", label: "^  big pipe in the middle" },
  { value: "v", label: "V  big pipes at the sides" },
  { value: "slashRight", label: "/  big pipes right" },
  { value: "slashLeft", label: "\\  big pipes left" },
  { value: "equal", label: "=  equal spaced (keep order)" },
  { value: "custom", label: "Custom order (list below)" },
  { value: "free", label: "Free (leave as is)" },
];
const ALIGNS: { value: RowAlign; label: string }[] = [
  { value: "back", label: "Back" },
  { value: "front", label: "Front" },
  { value: "center", label: "Feet center" },
];

const smallField = clsx(fieldClass, "px-2 py-1.5 text-sm");

function parseOrder(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function PlacementPanel({
  rank,
  rows,
  showNumbers,
  onToggleNumbers,
  onlyThisRank,
  onToggleOnly,
  onChange,
  onClose,
  busy,
  info,
}: {
  rank: PlacedRank;
  rows: RowSpec[];
  showNumbers: boolean;
  onToggleNumbers: (v: boolean) => void;
  onlyThisRank: boolean;
  onToggleOnly: (v: boolean) => void;
  onChange: (rows: RowSpec[]) => void;
  onClose: () => void;
  busy: boolean;
  info: string;
}) {
  const n = rank.pipes.length;
  const noteOf = (nr: number) => rank.pipes.find((p) => p.nr === nr)?.note ?? "";
  // drafts while typing in an order field; otherwise the field shows what the API placed
  const [drafts, setDrafts] = useState<Record<number, string | undefined>>({});
  const [swap, setSwap] = useState<Record<number, { a: number; b: number }>>({});
  const orderValue = (i: number) => drafts[i] ?? rank.rows[i]?.order.join(",") ?? "";

  function rowBounds(i: number): [number, number] {
    const from = i === 0 ? 1 : rows[i].firstPipe;
    const to = i === rows.length - 1 ? n : rows[i + 1].firstPipe - 1;
    return [from, to];
  }
  function update(i: number, patch: Partial<RowSpec>) {
    const next = rows.map((r, k) => (k === i ? { ...r, ...patch } : r));
    onChange(next);
  }
  function addRow() {
    if (rows.length >= Math.min(8, n)) return;
    const last = rows[rows.length - 1];
    onChange([...rows, { ...last, firstPipe: n, order: undefined }]);
  }
  function removeRow() {
    if (rows.length <= 1) return;
    onChange(rows.slice(0, -1));
  }
  function applyOrder(i: number) {
    update(i, { order: parseOrder(orderValue(i)) });
    setDrafts((d) => ({ ...d, [i]: undefined }));
  }
  function doSwap(i: number) {
    const s = swap[i];
    if (!s || s.a === s.b) return;
    const current = [...(rank.rows[i]?.order ?? [])];
    const ia = current.indexOf(s.a);
    const ib = current.indexOf(s.b);
    if (ia < 0 || ib < 0) return;
    current[ia] = s.b;
    current[ib] = s.a;
    update(i, { order: current });
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold text-ink">Place rank: {rank.name}</h3>
        <div className="flex items-center gap-4 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showNumbers} onChange={(e) => onToggleNumbers(e.target.checked)} />
            Show pipe numbers
          </label>
          <label className="flex items-center gap-2" title="Hide the other ranks in the 3D view, as in PipeCreator">
            <input type="checkbox" checked={onlyThisRank} onChange={(e) => onToggleOnly(e.target.checked)} />
            Show only this rank
          </label>
          <button type="button" onClick={onClose} className="rounded-full border border-line px-3 py-1 text-sm hover:border-accent">
            Close
          </button>
        </div>
      </div>
      <p className="mt-1 text-xs text-ink-muted">
        {n} pipes · rank at Y {Math.round(rank.yFrom)}..{Math.round(rank.yTo)} mm from the back. Rows = groups, from the back to the front.
        Every change places the rank again at once.
      </p>

      <div className="mt-4 space-y-4">
        {rows.map((row, i) => {
          const [from, to] = rowBounds(i);
          return (
            <div key={i} className="rounded-xl border border-line p-3">
              <div className="text-sm font-semibold text-ink">
                Row {i + 1}: pipes {from}..{to} ({noteOf(from)}..{noteOf(to)})
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
                <label className="text-xs text-ink-muted">
                  first pipe
                  {i === 0 ? (
                    <div className={clsx(smallField, "bg-transparent text-ink-muted")}>1</div>
                  ) : (
                    <input
                      type="number"
                      min={2}
                      max={n}
                      value={row.firstPipe}
                      onChange={(e) => update(i, { firstPipe: Math.max(2, Math.min(n, Number(e.target.value))) })}
                      className={smallField}
                    />
                  )}
                </label>
                <label className="text-xs text-ink-muted sm:col-span-2">
                  shape of the row
                  <select value={row.shape} onChange={(e) => update(i, { shape: e.target.value as RowShape })} className={smallField}>
                    {SHAPES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-ink-muted">
                  alignment
                  <select value={row.align} onChange={(e) => update(i, { align: e.target.value as RowAlign })} className={smallField}>
                    {ALIGNS.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>
                {(["back", "left", "right"] as const).map((k) => (
                  <label key={k} className="text-xs text-ink-muted">
                    from {k} (mm)
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      step={5}
                      value={row[k] ?? rank.rows[i]?.[k] ?? 0}
                      onChange={(e) => update(i, { [k]: Number(e.target.value) })}
                      className={smallField}
                    />
                  </label>
                ))}
              </div>
              {row.shape === "custom" && (
                <div className="mt-2 space-y-2">
                  <label className="block text-xs text-ink-muted">
                    order from left (pipe numbers)
                    <input
                      data-order-row={i}
                      value={orderValue(i)}
                      onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))}
                      onBlur={() => applyOrder(i)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          applyOrder(i);
                        }
                      }}
                      className={smallField}
                      placeholder="e.g. 8,16,5,3,20"
                    />
                  </label>
                  <div className="flex flex-wrap items-end gap-2 text-xs text-ink-muted">
                    <label>
                      swap pipe
                      <input
                        type="number"
                        min={1}
                        max={n}
                        value={swap[i]?.a ?? 1}
                        onChange={(e) => setSwap((s) => ({ ...s, [i]: { a: Number(e.target.value), b: s[i]?.b ?? 2 } }))}
                        className={clsx(smallField, "w-20")}
                      />
                    </label>
                    <label>
                      with pipe
                      <input
                        type="number"
                        min={1}
                        max={n}
                        value={swap[i]?.b ?? 2}
                        onChange={(e) => setSwap((s) => ({ ...s, [i]: { a: s[i]?.a ?? 1, b: Number(e.target.value) } }))}
                        className={clsx(smallField, "w-20")}
                      />
                    </label>
                    <button type="button" onClick={() => doSwap(i)} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-accent">
                      Swap
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={addRow} disabled={rows.length >= Math.min(8, n)} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-accent disabled:opacity-40">
          + row
        </button>
        <button type="button" onClick={removeRow} disabled={rows.length <= 1} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-accent disabled:opacity-40">
          − row
        </button>
        <button type="button" onClick={() => onChange([])} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-accent">
          Automatic again
        </button>
        {busy && <span className="text-xs text-ink-muted">placing…</span>}
      </div>
      {info && <p className="mt-3 text-xs text-ink-muted">{info}</p>}
    </section>
  );
}
