"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  ArrowsOutCardinal,
  CaretDown,
  Check,
  CheckCircle,
  Info,
  Plus,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { fieldClass } from "@/components/EnquiryForm";
import type { CatalogRank } from "@/modules/configurator/api";
import {
  ABACHI,
  lineLabel,
  money,
  noteName,
  pipeCount,
  rankName,
  type Configurator,
} from "./useConfigurator";

/*
 * The four panels of the configurator sidebar. Shape rule: panels and the frame 16px (rounded-2xl), option tiles and
 * fields 12px (rounded-xl), buttons and swatches full pill. Colours only from the page tokens (ink, line, surface, page).
 */

export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** Short descriptions for the rank library (from the standard setups in the catalog). */
export const RANK_NOTES: Record<string, string> = {
  Bourdon: "Stopped wooden flutes: round and warm",
  Flute: "Open wooden flutes: clear and bright",
  Violins: "Wooden string pipes: thin and singing",
};

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="px-6 py-6">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A choice in a radio group: a bordered tile, the chosen one in ink. */
function Tile({
  checked,
  onSelect,
  children,
  className,
}: {
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={clsx(
        "min-h-11 cursor-pointer rounded-xl border px-4 py-3 text-left transition-colors duration-150",
        checked
          ? "border-ink bg-page text-ink"
          : "border-line text-ink-muted hover:border-ink-muted hover:text-ink",
        focusRing,
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Swatch({
  color,
  label,
  checked,
  onSelect,
  texture,
}: {
  color: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
  texture?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={clsx(
        "grid size-11 cursor-pointer place-items-center rounded-full border-2 transition-colors",
        checked ? "border-ink" : "border-transparent hover:border-line",
        focusRing,
      )}
    >
      <span
        className="size-8 rounded-full ring-1 ring-ink/10"
        style={{
          background: texture
            ? `repeating-linear-gradient(100deg, ${color} 0 5px, color-mix(in srgb, ${color} 80%, #6b4a2a) 5px 7px)`
            : color,
        }}
      />
    </button>
  );
}

/* ---------- ranks ---------- */

/** Two handles on one track: lowest and highest note of a rank. Keyboard: arrows per note on each handle. */
export function NoteRange({
  cat,
  from,
  to,
  onChange,
  name,
}: {
  cat: CatalogRank;
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
  name: string;
}) {
  const span = cat.noteHigh - cat.noteLow || 1;
  const pct = (n: number) => ((n - cat.noteLow) / span) * 100;
  const thumb =
    "pointer-events-none absolute inset-0 h-11 w-full cursor-pointer appearance-none bg-transparent " +
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-page [&::-webkit-slider-thumb]:bg-ink " +
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-page [&::-moz-range-thumb]:bg-ink " +
    "focus-visible:outline-none [&:focus-visible::-webkit-slider-thumb]:ring-4 [&:focus-visible::-webkit-slider-thumb]:ring-ink/30";
  return (
    <div>
      <div className="relative h-11">
        <div className="absolute inset-x-2.5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink"
          style={{
            left: `calc(${pct(from)}% * (100% - 20px) / 100% + 10px)`,
            width: `calc(${pct(to) - pct(from)}% * (100% - 20px) / 100%)`,
          }}
        />
        <input
          type="range"
          aria-label={`${name}, lowest note`}
          aria-valuetext={noteName(from)}
          min={cat.noteLow}
          max={cat.noteHigh}
          value={from}
          onChange={(e) =>
            onChange(Math.min(Number(e.target.value), to - 1), to)
          }
          className={thumb}
        />
        <input
          type="range"
          aria-label={`${name}, highest note`}
          aria-valuetext={noteName(to)}
          min={cat.noteLow}
          max={cat.noteHigh}
          value={to}
          onChange={(e) =>
            onChange(from, Math.max(Number(e.target.value), from + 1))
          }
          className={thumb}
        />
      </div>
      <div className="flex justify-between text-sm text-ink-muted">
        <span>{noteName(from)}</span>
        <span>{noteName(to)}</span>
      </div>
    </div>
  );
}

export function RanksPanel({ c }: { c: Configurator }) {
  const { catalog, ranks, byTemplate, result, placing } = c;
  if (!catalog) return null;
  return (
    <>
      <Group
        title="Your ranks"
        hint="A rank is one register: a row of pipes, one pipe per note. Drag the handles to set its range; Arrange pipes changes how they stand on the chest."
      >
        {ranks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">
            No ranks yet. Add one from the library below.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {ranks.map((r, i) => {
              const cat = byTemplate.get(r.template);
              if (!cat) return null;
              const name = rankName(cat);
              const canPlace = !!(result?.ok && result.ranks?.[i]);
              return (
                <li key={i} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{name}</p>
                      <p className="text-sm text-ink-muted">
                        {pipeCount(r, cat)} pipes
                        {r.rows ? ", placed by you" : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={!canPlace}
                        onClick={() => c.togglePlacing(i)}
                        aria-pressed={placing === i}
                        className={clsx(
                          "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          placing === i
                            ? "border-ink bg-ink text-page"
                            : "border-line text-ink hover:border-ink-muted hover:bg-page",
                          focusRing,
                        )}
                      >
                        <ArrowsOutCardinal size={18} aria-hidden />
                        Arrange pipes
                      </button>
                      <button
                        type="button"
                        onClick={() => c.removeRank(i)}
                        aria-label={`Remove ${name}`}
                        title={`Remove ${name}`}
                        className={clsx(
                          "grid size-11 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-page hover:text-ink",
                          focusRing,
                        )}
                      >
                        <Trash size={18} aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2">
                    <NoteRange
                      cat={cat}
                      name={name}
                      from={r.from}
                      to={r.to}
                      onChange={(f, t) => c.updateRange(i, f, t)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {result && result.warnings.length > 0 && (
          <details className="group mt-4 rounded-xl bg-page text-sm text-ink-muted">
            <summary
              className={clsx(
                "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-4",
                focusRing,
              )}
            >
              <Info size={20} className="shrink-0 text-ink" aria-hidden />
              <span className="flex-1">How the pipes were placed</span>
              <CaretDown
                size={16}
                className="transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <ul className="space-y-1 px-4 pb-4 pl-12">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </details>
        )}
      </Group>

      <Group title="Add a rank">
        <ul className="space-y-2">
          {catalog.ranks.map((r) => {
            const name = rankName(r);
            return (
              <li key={r.template}>
                <button
                  type="button"
                  onClick={() => c.addRank(r)}
                  className={clsx(
                    "flex min-h-11 w-full cursor-pointer items-center gap-4 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-ink-muted",
                    focusRing,
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{name}</span>
                    <span className="block text-sm text-ink-muted">
                      {RANK_NOTES[name] ??
                        `${r.noteHigh - r.noteLow + 1} notes`}
                      , {noteName(r.noteLow)} to {noteName(r.noteHigh)}
                    </span>
                  </span>
                  <Plus size={20} className="shrink-0 text-ink" aria-hidden />
                  <span className="sr-only">Add</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Group>
    </>
  );
}

/* ---------- chest ---------- */

function parseSize(s: string) {
  const [x, y] = s.split("x").map(Number);
  return { x, y };
}

/** The chest footprint drawn to scale against the largest size: the size difference is visible, not only a number. */
function Footprint({ x, y, maxX }: { x: number; y: number; maxX: number }) {
  return (
    <div className="flex h-20 items-end">
      <div
        className="rounded-sm border border-current opacity-70"
        style={{
          width: `${Math.min(100, (x / maxX) * 100)}%`,
          aspectRatio: `${x} / ${y}`,
          maxHeight: "100%",
        }}
      />
    </div>
  );
}

export function ChestPanel({ c }: { c: Configurator }) {
  const { catalog, chestSize, useCustom, customChest, result } = c;
  if (!catalog) return null;
  const maxX = Math.max(
    ...catalog.chestSizes.map((s) => parseSize(s).x),
    customChest.x,
  );
  const tooShallow =
    result && result.placement.depthNeeded > result.placement.chest.y;
  return (
    <>
      <Group
        title="Chest size"
        hint="Width by depth of the pipe panel, in millimetres."
      >
        <div
          role="radiogroup"
          aria-label="Chest size"
          className="grid grid-cols-2 gap-3"
        >
          {catalog.chestSizes.map((s) => {
            const { x, y } = parseSize(s);
            const on = !useCustom && chestSize === s;
            return (
              <Tile key={s} checked={on} onSelect={() => c.chooseSize(s)}>
                <Footprint x={x} y={y} maxX={maxX} />
                <span className="mt-3 block font-semibold text-ink">
                  {x} x {y}
                </span>
              </Tile>
            );
          })}
          <Tile checked={useCustom} onSelect={() => c.chooseCustom()}>
            <Footprint x={customChest.x} y={customChest.y} maxX={maxX} />
            <span className="mt-3 block font-semibold text-ink">
              Custom size
            </span>
          </Tile>
        </div>
        {useCustom && (
          <div className="mt-5 grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-ink">
              Width (mm)
              <input
                type="number"
                inputMode="numeric"
                min={200}
                max={4000}
                step={10}
                value={customChest.x}
                onChange={(e) =>
                  c.chooseCustom({ ...customChest, x: Number(e.target.value) })
                }
                className={clsx(fieldClass, "mt-2")}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Depth (mm)
              <input
                type="number"
                inputMode="numeric"
                min={200}
                max={2000}
                step={10}
                value={customChest.y}
                onChange={(e) =>
                  c.chooseCustom({ ...customChest, y: Number(e.target.value) })
                }
                className={clsx(fieldClass, "mt-2")}
              />
            </label>
            <p className="col-span-2 text-sm text-ink-muted">
              Between 200 and 4000 mm wide, 200 and 2000 mm deep.
            </p>
          </div>
        )}
        {tooShallow && (
          <p className="mt-4 flex gap-3 rounded-xl bg-page px-4 py-3 text-sm text-ink-muted">
            <WarningCircle
              size={20}
              className="mt-0.5 shrink-0 text-ink"
              aria-hidden
            />
            These ranks need {result.placement.depthNeeded} mm of depth. Choose
            a deeper chest or fewer notes.
          </p>
        )}
      </Group>
      <OptionsGroup c={c} />
    </>
  );
}

/** An option the visitor can add or leave out: a tile that is a checkbox (Tony's options with a surcharge). */
function OptionTile({
  checked,
  onToggle,
  title,
  body,
}: {
  checked: boolean;
  onToggle: (v: boolean) => void;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
      className={clsx(
        "flex min-h-11 w-full cursor-pointer gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-150",
        checked ? "border-ink bg-page" : "border-line hover:border-ink-muted",
        focusRing,
      )}
    >
      <span
        className={clsx(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
          checked ? "border-ink bg-ink text-page" : "border-ink-muted",
        )}
      >
        {checked && <Check size={14} weight="bold" aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-muted">{body}</span>
      </span>
    </button>
  );
}

/** Transport lid and protective cover: extras with a surcharge, shown as separate lines in the estimate. */
function OptionsGroup({ c }: { c: Configurator }) {
  const o = c.options;
  return (
    <Group
      title="Transport and protection"
      hint="Extras for the road. The estimate shows what they add."
    >
      <div className="space-y-3">
        <OptionTile
          checked={!!o.lid}
          onToggle={(v) => c.changeOptions({ ...o, lid: v })}
          title="Transport lid"
          body="A lid in two parts over the pipes, latched to the chest and to each other, with handles. Open or close it in the 3D view."
        />
        <OptionTile
          checked={!!o.cover}
          onToggle={(v) => c.changeOptions({ ...o, cover: v })}
          title="Protective cover"
          body="A soft cover over the chest to protect the finish. Recommended with velvet sides."
        />
      </div>
    </Group>
  );
}

/* ---------- finish ---------- */

export function FinishPanel({ c }: { c: Configurator }) {
  const { catalog, finish } = c;
  const fin = catalog?.finishes;
  if (!fin)
    return (
      <Group title="Finish">The finishes are not available right now.</Group>
    );
  const velvet =
    fin.velvet.find((v) => v.name === finish.velvet) ?? fin.velvet[0];
  const stain = finish.stain ?? "Natural";
  return (
    <>
      <Group title="Chest sides">
        <div
          role="radiogroup"
          aria-label="Chest sides"
          className="grid grid-cols-3 gap-3"
        >
          {(
            [
              ["black", "Black", "#161616", false],
              ["wood", "Wood", ABACHI, true],
              ["velvet", "Velvet", velvet?.color ?? "#5c1020", false],
            ] as const
          ).map(([k, label, color, wood]) => (
            <Tile
              key={k}
              checked={finish.sides === k}
              onSelect={() =>
                c.changeFinish({
                  ...finish,
                  sides: k,
                  velvet:
                    k === "velvet"
                      ? (finish.velvet ??
                        (
                          fin.velvet.find((v) => !/black/i.test(v.name)) ??
                          fin.velvet[0]
                        )?.name)
                      : undefined,
                })
              }
              className="px-3"
            >
              <span
                className="block h-10 rounded-lg ring-1 ring-ink/10"
                style={{
                  background: wood
                    ? `repeating-linear-gradient(100deg, ${color} 0 6px, color-mix(in srgb, ${color} 82%, #6b4a2a) 6px 8px)`
                    : k === "velvet"
                      ? `radial-gradient(120% 90% at 30% 20%, color-mix(in srgb, ${color} 55%, #ffffff) 0%, ${color} 55%, color-mix(in srgb, ${color} 70%, #000000) 100%)`
                      : color,
                }}
              />
              <span className="mt-2 block text-sm font-semibold text-ink">
                {label}
              </span>
            </Tile>
          ))}
        </div>
        {finish.sides === "velvet" && (
          <div className="mt-5">
            <p className="text-sm text-ink-muted">
              Velvet colour:{" "}
              <span className="font-semibold text-ink">
                {finish.velvet ?? velvet?.name}
              </span>
            </p>
            <div
              role="radiogroup"
              aria-label="Velvet colour"
              className="mt-2 flex flex-wrap gap-1"
            >
              {fin.velvet.map((v) => (
                <Swatch
                  key={v.name}
                  color={v.color}
                  label={v.name}
                  checked={(finish.velvet ?? velvet?.name) === v.name}
                  onSelect={() => c.changeFinish({ ...finish, velvet: v.name })}
                />
              ))}
            </div>
          </div>
        )}
      </Group>

      <Group title="Pipe panel">
        <div
          role="radiogroup"
          aria-label="Pipe panel"
          className="grid grid-cols-2 gap-3"
        >
          {(
            [
              ["black", "Black", "#161616", false],
              ["wood", "Wood", ABACHI, true],
            ] as const
          ).map(([k, label, color, wood]) => (
            <Tile
              key={k}
              checked={finish.panel === k}
              onSelect={() => c.changeFinish({ ...finish, panel: k })}
              className="flex items-center gap-3"
            >
              <span
                className="size-8 shrink-0 rounded-lg ring-1 ring-ink/10"
                style={{
                  background: wood
                    ? `repeating-linear-gradient(100deg, ${color} 0 5px, color-mix(in srgb, ${color} 82%, #6b4a2a) 5px 7px)`
                    : color,
                }}
              />
              <span className="text-sm font-semibold text-ink">{label}</span>
            </Tile>
          ))}
        </div>
      </Group>

      <Group title="Pipes">
        <p className="text-sm text-ink-muted">
          Stain: <span className="font-semibold text-ink">{stain}</span>
        </p>
        <div
          role="radiogroup"
          aria-label="Pipe stain"
          className="mt-2 flex flex-wrap gap-1"
        >
          {fin.stains.map((s, i) => (
            <Swatch
              key={s.name}
              color={i === 0 ? ABACHI : s.color}
              texture
              label={s.name}
              checked={stain === s.name}
              onSelect={() => c.changeFinish({ ...finish, stain: s.name })}
            />
          ))}
        </div>
      </Group>
    </>
  );
}

/* ---------- estimate and question ---------- */

export function QuotePanel({ c }: { c: Configurator }) {
  const { result, enquiryState, enquiryNr } = c;
  const [sentTo, setSentTo] = useState("");
  if (!result) {
    return <Group title="Estimate">Add a rank to see the estimate.</Group>;
  }
  const q = result.quote;
  return (
    <>
      <Group
        title="Estimate"
        hint={`${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves, ${result.placement.chests} chest with ${result.placement.blowers} blower.`}
      >
        <dl className="divide-y divide-line border-y border-line text-sm">
          {q.lines.map((l, i) => (
            <div
              key={i}
              className="flex items-baseline justify-between gap-4 py-3"
            >
              <dt className="text-ink-muted">
                {lineLabel(l.item)}
                {l.qty > 1 && <span className="ml-1">x {l.qty}</span>}
              </dt>
              <dd className="text-ink">{money(l.total, q.currency)}</dd>
            </div>
          ))}
        </dl>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Total excl. VAT</dt>
            <dd className="font-semibold text-ink">
              {money(q.totalExcl, q.currency)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">VAT {q.vatPct}%</dt>
            <dd className="text-ink-muted">{money(q.vat, q.currency)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base">
            <dt className="font-semibold text-ink">Total incl. VAT</dt>
            <dd className="font-semibold text-ink">
              {money(q.totalIncl, q.currency)}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-ink-muted">
          This is an estimate, not a binding offer. Decap confirms the final
          price in your quote.
        </p>
        <p className="mt-1 text-xs break-all text-ink-muted">
          Configuration {result.id}
        </p>
      </Group>

      <Group
        title="Ask about this chest"
        hint="Send us this configuration with your question. We reply personally."
      >
        {enquiryState === "sent" ? (
          <div className="flex gap-3 rounded-xl bg-page px-4 py-4 text-sm">
            <CheckCircle
              size={22}
              weight="fill"
              className="shrink-0 text-ink"
              aria-hidden
            />
            <p className="text-ink-muted">
              <span className="block font-semibold text-ink">
                Thank you, your question is on its way
              </span>
              We received it{enquiryNr ? ` as ${enquiryNr}` : ""}
              {sentTo ? ` and will reply to ${sentTo}` : ""}.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setSentTo(String(data.get("email") ?? ""));
              void c.sendEnquiry(data);
            }}
            className="space-y-4"
          >
            <input
              tabIndex={-1}
              autoComplete="off"
              name="website"
              className="hidden"
              aria-hidden
            />
            <label className="block text-sm font-medium text-ink">
              Name
              <input
                name="name"
                required
                autoComplete="name"
                className={clsx(fieldClass, "mt-2")}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Email
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className={clsx(fieldClass, "mt-2")}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Phone{" "}
              <span className="font-normal text-ink-muted">(optional)</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                className={clsx(fieldClass, "mt-2")}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Your question{" "}
              <span className="font-normal text-ink-muted">(optional)</span>
              <textarea
                name="message"
                rows={4}
                className={clsx(fieldClass, "mt-2")}
                placeholder="Where will the chest stand, what will it play, any wishes?"
              />
            </label>
            <button
              type="submit"
              disabled={enquiryState === "sending"}
              className={clsx(
                "inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-page transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50",
                focusRing,
              )}
            >
              {enquiryState === "sending" ? "Sending" : "Send question"}
            </button>
            {enquiryState === "error" && (
              <p role="alert" className="text-sm text-ink">
                Your question could not be sent. Try again, or mail us at{" "}
                <a href="mailto:info@decap.be" className="underline">
                  info@decap.be
                </a>
                .
              </p>
            )}
          </form>
        )}
      </Group>
    </>
  );
}
