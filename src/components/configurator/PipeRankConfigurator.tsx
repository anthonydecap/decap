"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, CircleNotch, FilePdf, Printer, X } from "@phosphor-icons/react";
import { EnquiryForm } from "@/components/EnquiryForm";
import type { OrganBuild } from "@/modules/configurator/three/organScene";
import { downloadBlob } from "@/modules/configurator/ui/pdfExport";
import { useUiCopy } from "@/lib/ui-copy";
import { urlLangFromPathname } from "@/lib/prismic-link";
import { makeSheetPdf, printSheet, type SheetData } from "./exportSheet";
import { PianoRange } from "./PianoRange";
import { Bars } from "./PlaceRankPanel";
import { Swatch, focusRing } from "./panels";
import { ABACHI, rankName } from "./useConfigurator";
import { NoteNamesChoice, useNotes } from "./noteNames";
import { formatMoney, formatNumber } from "./format";

/**
 * The pipe configurator (organ pipes page): one rank of loose pipes at a time, no chest. Built like the chest
 * configurator: the 3D in the open on the page's own light, the controls as islands around it. The rank on top, the shape
 * of the row on the left, the range as a keyboard at the bottom, the summary with the estimate on the right. "Ask for a
 * quote" fills in the contact form on the same page (or opens a form here when the page has none).
 *
 * The pipes are Tony's pipe libraries (public/configurator/pipes), drawn by his scene builder with noChest; the sizes per
 * pipe come from his catalog (catalog.json) and the price per pipe from his price list (prices.server.json), both read on
 * the server by the slice.
 */

export type LoosePipe = { midi: number; w: number; d: number; h: number; footFromBack: number };
export type LooseRank = {
  template: string;
  name: string;
  pipeType: string;
  noteLow: number;
  noteHigh: number;
  /** price of one pipe, excl. VAT */
  price: number;
  pipes: LoosePipe[];
};
export type LoosePricing = { currency: string; vatPct: number };
/** a wood stain from the catalog (strength 0 = natural wood) */
export type LooseStain = { name: string; color: string; strength: number };

const StudioViewer = dynamic(() => import("./StudioViewer"), { ssr: false, loading: () => null });

const GAP = 20; // mm between two pipes in the row
const STAGE =
  "radial-gradient(ellipse 55% 50% at 45% 45%, color-mix(in srgb, var(--page-ink) 7%, var(--page-bg)) 0%, var(--page-bg) 72%)";
/** From a front corner (as the chest configurator): the small pipes in front, the big ones rising behind them. */
const VIEW: [number, number, number] = [-0.55, 0.36, -1];
const NO_LABELS: never[] = [];
/** The print sheet and PDF of a rank of pipes: a band in wood tones (its words come from ui-copy). */
const PIPES_BAR = ["#7a4a22", "#c8a165", "#ead2a2"];
const DEFAULT_FROM = 60; // C4
const DEFAULT_TO = 96; // C7
const DEBOUNCE_MS = 180; // a fast drag or quick clicks rebuild the 3D once, when they stop
// solid, no backdrop blur: on a long page every blurred island is a layer the browser redraws with the 3D under it
const island = "rounded-3xl border border-line bg-surface shadow-[0_18px_50px_rgb(0_0_0/0.12)]";

type Shape = "bigLeft" | "bigRight" | "roof" | "v";
/** The shapes of the row; their names are in ui-copy (pipes.shapes). */
const SHAPES: { id: Shape; bars: number[] }[] = [
  { id: "bigLeft", bars: [5, 4.4, 3.8, 3.2, 2.6, 2.1, 1.6] },
  { id: "bigRight", bars: [1.6, 2.1, 2.6, 3.2, 3.8, 4.4, 5] },
  { id: "roof", bars: [2, 3, 4, 5, 4, 3, 2] },
  { id: "v", bars: [5, 4, 3, 2, 3, 4, 5] },
];

/** The pipes from the biggest to the smallest, put in the order of the shape (left to right). */
function arrange<T>(bigFirst: T[], shape: Shape): T[] {
  const outsideIn = (list: T[]) => {
    // the first of the list at both ends, the last in the middle
    const left: T[] = [];
    const right: T[] = [];
    list.forEach((p, i) => (i % 2 ? right.unshift(p) : left.push(p)));
    return [...left, ...right];
  };
  if (shape === "bigRight") return [...bigFirst].reverse();
  if (shape === "v") return outsideIn(bigFirst);
  if (shape === "roof") return outsideIn([...bigFirst].reverse());
  return bigFirst;
}

/** The row as Tony's scene builder takes it: the centres on one line, x = 0 at the left end. */
function rowBuild(rank: LooseRank, from: number, to: number, shape: Shape, stain?: LooseStain): OrganBuild {
  const pipes = arrange(
    rank.pipes.filter((p) => p.midi >= from && p.midi <= to).sort((a, b) => a.midi - b.midi),
    shape,
  );
  const depth = Math.max(...pipes.map((p) => p.d), 1);
  let x = GAP;
  const placed = pipes.map((p) => {
    const at = { midi: p.midi, x: x + p.w / 2, z: GAP + (depth - p.d) / 2 + p.footFromBack, top: p.h };
    x += p.w + GAP;
    return at;
  });
  return {
    chest: { x, y: depth + 2 * GAP },
    ranks: [{ template: rank.template, pipes: placed }],
    finish: { sides: "black", panel: "black", stain: stain && stain.strength > 0 ? { color: stain.color, strength: stain.strength } : undefined },
    noChest: true,
    view: VIEW,
  };
}

/** True once the element comes near the screen: three.js and the pipes only load when the visitor gets there. */
function useNearScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return [ref, near] as const;
}

/** The value, but only after it has stopped changing for `ms`. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** A short, stable id for a configuration (shown on the sheet as "Configuration ..."). */
function shortId(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36).toUpperCase().padStart(7, "0").slice(0, 7);
}

// fixed separators per language (format.ts): rendered on the server too, so it must match the browser exactly
const metresIn = (locale: string) => (mm: number) => `${formatNumber(mm / 1000, locale, 2)} m`;
const moneyIn = (locale: string) => (v: number, currency: string) => formatMoney(v, currency, locale);

function Island({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={clsx(island, className)}>
      {children}
    </section>
  );
}

export function PipeRankConfigurator({ ranks, pricing, stains }: { ranks: LooseRank[]; pricing: LoosePricing; stains: LooseStain[] }) {
  const t = useUiCopy().pipes;
  // note names in the visitor's convention, always with the MIDI number ("C4 (60)"), as PipeCreator (Tony's notes.ts)
  const notes = useNotes();
  const urlLang = urlLangFromPathname(usePathname() ?? "/");
  const metres = metresIn(t.locale);
  const money = moneyIn(t.locale);
  /** The rank and stain names come from the catalog in English: shown in the visitor's language. */
  const rankLabel = (r: Pick<LooseRank, "name">) => t.rankNames[rankName(r)] ?? rankName(r);
  const stainLabel = (s?: LooseStain) => (s ? t.stainNames[s.name] ?? s.name : t.stainNames.Natural ?? "Natural");
  const [template, setTemplate] = useState(ranks[0]?.template ?? "");
  const rank = ranks.find((r) => r.template === template) ?? ranks[0];
  const [range, setRange] = useState<Record<string, [number, number]>>({});
  const [shape, setShape] = useState<Shape>("bigLeft");
  // until the visitor chooses: C4 to C7 (MIDI 60-96), within what the rank has
  const [from, to] = range[rank?.template ?? ""] ?? [
    Math.max(rank?.noteLow ?? 0, DEFAULT_FROM),
    Math.min(rank?.noteHigh ?? 0, DEFAULT_TO),
  ];
  const [stainName, setStainName] = useState(stains[0]?.name ?? "Natural");
  const stain = stains.find((x) => x.name === stainName);
  // the numbers follow every change at once; the 3D is rebuilt once the changes stop (no half-built rows in between)
  const key = `${rank?.template}|${from}|${to}|${shape}|${stainName}`;
  const shown = useDebounced(key, DEBOUNCE_MS);
  const pending = shown !== key;
  const build = useMemo(() => {
    const [t, f, tt, sh, st] = shown.split("|");
    const r = ranks.find((x) => x.template === t);
    return r ? rowBuild(r, Number(f), Number(tt), sh as Shape, stains.find((x) => x.name === st)) : null;
  }, [shown, ranks, stains]);
  const capture = useRef<(() => string | null) | null>(null);
  const onCapture = useMemo(() => (fn: () => string | null) => void (capture.current = fn), []);
  const [busy, setBusy] = useState<"print" | "pdf" | null>(null);
  const [stageRef, near] = useNearScreen<HTMLDivElement>();
  const [askHere, setAskHere] = useState(false);

  if (!rank) return null;
  const name = rankLabel(rank);
  const note = t.rankNotes[rankName(rank)];
  const inRange = rank.pipes.filter((p) => p.midi >= from && p.midi <= to);
  const count = inRange.length;
  const tallest = Math.max(...inRange.map((p) => p.h));
  const shortest = Math.min(...inRange.map((p) => p.h));
  const rowLength = inRange.reduce((s, p) => s + p.w, 0) + GAP * Math.max(0, count - 1);
  const rangeText = t.range(notes.label(from), notes.label(to));
  // the lowest frequency: unambiguous in every convention ("from 65 Hz")
  const rangeWithHz = `${rangeText}, ${t.fromHz(notes.hz(from))}`;
  const excl = count * rank.price;
  const incl = excl * (1 + pricing.vatPct / 100);
  const [shapeLabel] = t.shapes[shape];
  const stainText = !stain || stain.strength === 0 ? t.naturalWood : t.stainOf(stainLabel(stain));
  const message = t.message(
    [
      `${t.rank}${t.colon}${name}`,
      `${t.rangeLabel}${t.colon}${rangeWithHz}`,
      `${t.pipesLabel}${t.colon}${count}`,
      `${t.stain}${t.colon}${stainText}`,
      `${t.estimateOnSite}${t.colon}${money(excl, pricing.currency)} ${t.exclVat}`,
    ].join("\n"),
  );

  /** Everything the sheet (print and PDF) shows, with the 3D view as it is on screen now. */
  function sheet(): SheetData | null {
    const png = capture.current?.();
    if (!png) return null;
    return {
      title: `${name}, ${t.pipesCount(count)}`,
      subtitle: `${rangeText}, ${shapeLabel.toLowerCase()}, ${stainText.toLowerCase()}`,
      date: new Date().toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" }),
      id: shortId(key),
      image: png,
      specs: [
        { label: t.rank, value: name },
        { label: t.rangeLabel, value: rangeWithHz },
        { label: t.pipesLabel, value: String(count) },
        { label: t.sheet.tallest, value: metres(tallest) },
        { label: t.sheet.smallest, value: metres(shortest) },
        { label: t.inOneRow, value: `${metres(rowLength)}, ${shapeLabel.toLowerCase()}` },
      ],
      ranks: [{ name, range: rangeWithHz, pipes: t.pipesCount(count) }],
      finish: [{ label: t.pipesLabel, value: stainText, color: !stain || stain.strength === 0 ? ABACHI : stain.color, wood: true }],
      quote: [{ item: t.sheet.quoteLine(name, count), amount: money(excl, pricing.currency) }],
      totals: [
        { label: t.sheet.totalExcl, amount: money(excl, pricing.currency) },
        { label: t.sheet.vat(pricing.vatPct), amount: money(incl - excl, pricing.currency) },
      ],
      total: { label: t.sheet.totalIncl, amount: money(incl, pricing.currency) },
      note: t.sheet.note,
      brand: { heading: t.sheet.heading, docTitle: t.sheet.docTitle, link: `decap.be/${urlLang}/organ-pipes`, bar: PIPES_BAR, imageAlt: t.sheet.imageAlt },
      text: {
        configuration: t.sheet.configuration,
        ranks: t.sheet.ranks,
        finish: t.sheet.finish,
        estimate: t.sheet.estimate,
        configId: t.sheet.configId,
        continueAt: t.sheet.continueAt,
        country: t.sheet.country,
      },
    };
  }
  async function print() {
    const d = sheet();
    if (!d) return;
    setBusy("print");
    try {
      await printSheet(d);
    } catch (e) {
      console.error("print:", e);
    } finally {
      setBusy(null);
    }
  }
  async function pdf() {
    const d = sheet();
    if (!d) return;
    setBusy("pdf");
    try {
      const file = `${t.sheet.file}-${name}-${notes.name(from)}-${notes.name(to)}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      downloadBlob(await makeSheetPdf(d), `${file}.pdf`);
    } catch (e) {
      console.error("export pdf:", e);
    } finally {
      setBusy(null);
    }
  }

  /** Fill in the contact form on this page and go there; without one, open a form here. */
  function ask() {
    const form = document.getElementById("contact-form");
    const text = form?.querySelector<HTMLTextAreaElement>('textarea[name="message"]');
    if (!form || !text) {
      setAskHere(true);
      return;
    }
    text.value = message;
    const topic = form.querySelector<HTMLSelectElement>('select[name="topic"]');
    const wanted = [t.topic, "Organ pipes"].find((v) => topic && [...topic.options].some((o) => o.value === v));
    if (topic && wanted) topic.value = wanted;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => form.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true }), 600);
  }

  return (
    <div>
      <div ref={stageRef} className="relative flex flex-col gap-4 lg:block lg:h-[820px]" style={{ background: STAGE }}>
        {/* the rank, top centre */}
        <Island label={t.rank} className="order-1 self-center p-1 lg:absolute lg:top-0 lg:left-[calc((100%-340px)/2)] lg:-translate-x-1/2">
          <div role="radiogroup" aria-label={t.rank} className="flex flex-wrap justify-center gap-1">
            {ranks.map((r) => {
              const on = r.template === rank.template;
              return (
                <button
                  key={r.template}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setTemplate(r.template)}
                  className={clsx(
                    "min-h-10 cursor-pointer rounded-full px-5 text-sm whitespace-nowrap transition-colors",
                    on ? "bg-ink font-semibold text-page" : "text-ink-muted hover:bg-page hover:text-ink",
                    focusRing,
                  )}
                >
                  {rankLabel(r)}
                </button>
              );
            })}
          </div>
        </Island>

        {/* the 3D in the open: on a phone a box of its own, on a desktop the free middle of the stage */}
        <div className="relative order-2 h-[320px] sm:h-[400px] lg:absolute lg:inset-auto lg:top-16 lg:right-[340px] lg:bottom-[15.5rem] lg:left-28 lg:h-auto">
          {near && build && (
            <StudioViewer build={build} labels={NO_LABELS} onlyNodes={null} onCapture={onCapture} showFigure={false} loadingText={t.loading} embedded />
          )}
          {/* a change is waiting for the 3D (debounced): a quiet chip, the old row stays until the new one is there */}
          <div
            role="status"
            aria-live="polite"
            className={clsx(
              "pointer-events-none absolute inset-x-0 top-3 flex justify-center transition-opacity duration-200",
              pending ? "opacity-100" : "opacity-0",
            )}
          >
            <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink shadow-sm">
              <CircleNotch size={14} className="animate-spin" aria-hidden />
              {pending ? t.updating : ""}
            </span>
          </div>
          <p className="pointer-events-none absolute inset-x-0 bottom-1 px-4 text-center text-xs text-ink-muted">
            <span className="pointer-coarse:hidden">{t.viewHint}</span>
            <span className="hidden pointer-coarse:inline">{t.viewHintTouch}</span>
          </p>
        </div>

        {/* the shape of the row: a dock on the left (a row under the 3D on a phone) */}
        <Island label={t.shapeLabel} className="order-3 self-center p-1 lg:absolute lg:top-[calc(50%-6rem)] lg:left-0 lg:-translate-y-1/2">
          <div className="flex items-center gap-1 lg:flex-col">
          <div role="radiogroup" aria-label={t.shapeLabel} className="flex gap-1 lg:flex-col">
            {SHAPES.map((s) => {
              const on = shape === s.id;
              const [label, title] = t.shapes[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={label}
                  title={`${label}: ${title.toLowerCase()}`}
                  onClick={() => setShape(s.id)}
                  className={clsx(
                    "grid size-12 cursor-pointer place-items-center rounded-2xl transition-colors lg:size-14",
                    on ? "bg-ink text-page" : "text-ink hover:bg-page",
                    focusRing,
                  )}
                >
                  <Bars bars={s.bars} />
                </button>
              );
            })}
          </div>
          <span aria-hidden className="mx-1 h-8 w-px bg-line lg:mx-0 lg:my-1 lg:h-px lg:w-8" />
          {(
            [
              ["print", t.print, Printer],
              ["pdf", "PDF", FilePdf],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => void (id === "print" ? print() : pdf())}
              disabled={!build || busy !== null}
              title={id === "print" ? t.printTitle : t.pdfTitle}
              className={clsx(
                "flex size-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium lg:size-14 lg:gap-1 lg:text-xs text-ink transition-colors hover:bg-page disabled:cursor-not-allowed disabled:opacity-40",
                focusRing,
              )}
            >
              {busy === id ? <CircleNotch size={20} className="animate-spin" aria-hidden /> : <Icon size={20} aria-hidden />}
              {label}
            </button>
          ))}
          </div>
        </Island>

        {/* the range as a keyboard, bottom */}
        <Island label={t.rangeLabel} className="order-4 p-4 sm:p-5 lg:absolute lg:right-0 lg:bottom-0 lg:left-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                {t.rangeLabel} <span className="font-normal text-ink-muted">· {rangeWithHz}, {t.pipesCount(count)}</span>
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">{t.keysHint}</p>
            </div>
            <NoteNamesChoice label={t.noteNames} labels={t.middleC} />
          </div>
          <PianoRange low={rank.noteLow} high={rank.noteHigh} from={from} to={to} name={name} lowestLabel={t.lowest} highestLabel={t.highest} onChange={(f, t) => setRange((x) => ({ ...x, [rank.template]: [f, t] }))} />
        </Island>

        {/* the summary with the estimate, right */}
        <Island label={t.yourRank} className="order-5 p-6 lg:absolute lg:top-0 lg:right-0 lg:w-[320px]">
          <p className="text-sm text-ink-muted">{t.yourRank}</p>
          <p className="mt-0.5 text-xl font-semibold text-ink">{name}</p>
          {note && <p className="text-sm text-ink-muted">{note}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line pt-4 text-sm">
            <div className="col-span-2 flex justify-between gap-3">
              <dt className="text-ink-muted">{t.pipesLabel}</dt>
              <dd className="font-medium text-ink tabular-nums">
                {count}, {rangeText}
              </dd>
            </div>
            <div className="col-span-2 flex justify-between gap-3">
              <dt className="text-ink-muted">{t.tallestSmallest}</dt>
              <dd className="font-medium text-ink tabular-nums">
                {metres(tallest)} / {metres(shortest)}
              </dd>
            </div>
            <div className="col-span-2 flex justify-between gap-3">
              <dt className="text-ink-muted">{t.inOneRow}</dt>
              <dd className="font-medium text-ink tabular-nums">{metres(rowLength)}</dd>
            </div>
          </dl>
          {stains.length > 1 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-sm text-ink-muted">
                {t.stain}: <span className="font-medium text-ink">{stainLabel(stain)}</span>
              </p>
              <div role="radiogroup" aria-label={t.woodStain} className="mt-1.5 -ml-1.5 flex flex-wrap gap-0.5">
                {stains.map((x, i) => (
                  <Swatch key={x.name} color={i === 0 || x.strength === 0 ? ABACHI : x.color} texture label={stainLabel(x)} checked={stainName === x.name} onSelect={() => setStainName(x.name)} />
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-3xl font-semibold text-ink tabular-nums">{money(excl, pricing.currency)}</p>
            <p className="text-sm text-ink-muted">
              {t.estimate(money(incl, pricing.currency), pricing.vatPct)}
            </p>
          </div>
          <button
            type="button"
            onClick={ask}
            className={clsx(
              "mt-5 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-page transition hover:opacity-90 active:scale-[0.98]",
              focusRing,
            )}
          >
            {t.ask}
            <ArrowRight size={16} aria-hidden />
          </button>
          <p className="mt-3 text-xs text-ink-muted">{t.askNote}</p>
        </Island>
      </div>

      {askHere && (
        <Island label={t.ask} className="mt-6 p-6 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-ink">{t.ask}</h3>
              <p className="mt-1 text-sm text-ink-muted">
                {t.formIntro(`${name}, ${rangeText}, ${t.pipesCount(count)}`)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAskHere(false)}
              aria-label={t.close}
              className={clsx("grid size-10 cursor-pointer place-items-center rounded-full text-ink-muted hover:bg-page hover:text-ink", focusRing)}
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          <EnquiryForm
            to="decap"
            topics={[t.topic]}
            defaultTopic={t.topic}
            submitLabel={t.request}
            details={{ Rank: name, Range: rangeWithHz, Pipes: String(count), Estimate: `${money(excl, pricing.currency)} ${t.exclVat}` }}
            success={<p className="text-sm text-ink">{t.thanks}</p>}
          />
        </Island>
      )}
    </div>
  );
}
