"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Catalog, CatalogRank, ChestOptions, ConfigureResponse, Finish, PlacedRow, RowSpec, Setup } from "@/modules/configurator/api";
import { designFromLocation, type Design, type DesignChoice } from "@/modules/configurator/ui/designStore";
import type { NodeRange, ViewerLabel } from "@/modules/configurator/ui/OrganViewer";
import type { OrganBuild } from "@/modules/configurator/three/organScene";
import { downloadBlob } from "@/modules/configurator/ui/pdfExport";
import { CHEST_BRAND, makeSheetPdf, printSheet, type SheetData } from "./exportSheet";
import { preloadPipes, preloadPipesIdle, preloadStatic } from "./preload";
import { noteHz, noteLabel as noteLabelOf, noteName, rangeLabel } from "@/modules/configurator/notes";
import { useNotes } from "./noteNames";
import { formatMoney } from "./format";
import { cfgCopy, useCfgCopy, type Cfg } from "./copy";

/**
 * State and actions of the chest configurator (website UI, src/components/configurator). The calculation, the 3D and
 * the design store are Tony's module (src/modules/configurator); this hook is the same flow as its ConfiguratorApp
 * (every choice calculates again by itself; options with a surcharge; the lid in 3D; My designs), except that the page
 * opens on a standard setup, or on the design in the link (#design=...).
 */

export type RankChoice = { template: string; from: number; to: number; rows?: RowSpec[]; y?: number };
export type ChestSpec = { size: string } | { x: number; y: number };
export type Result = Omit<ConfigureResponse, "glbUrl" | "photoUrl"> & { modelUrl?: string; photoUrl?: string };
export type EnquiryState = "idle" | "sending" | "sent" | "error";

export const DEFAULT_FINISH: Finish = { sides: "black", panel: "black", stain: "Natural" };
/** Swatch colour for natural (unstained) abachi. */
export const ABACHI = "#d9b98a";

/** [2026-12-06] Note names are Tony's helper (src/modules/configurator/notes.ts): the octave convention is the visitor's
 *  choice (noteNames.tsx), and on screen a name always comes with its MIDI number, "C4 (60)". */
export { noteName };

/** A whole amount in the visitor's language, the same on the server and in every browser (format.ts). */
export function money(v: number, currency: string, locale = "en-BE") {
  return formatMoney(v, currency, locale);
}

/** "DecapBourdon" -> "Bourdon": the catalog names carry the brand, the UI does not need it twice. */
export function rankName(r: Pick<CatalogRank, "name">) {
  return r.name.replace(/^Decap\s*/, "");
}

export function pipeCount(r: RankChoice, cat: CatalogRank) {
  return Math.max(0, Math.min(r.to, cat.noteHigh) - Math.max(r.from, cat.noteLow) + 1);
}

/** Quote lines come from the engine ("DecapBourdon 36-96 (Decap_StandardStoppedFlute)"): readable names and notes, the
 *  range with its MIDI numbers and the lowest frequency, which no convention can make ambiguous:
 *  "Bourdon C2 (36) to C7 (96), from 65 Hz". */
export function lineLabel(item: string, middleC = 4, t: Cfg = cfgCopy("en")) {
  const clean = item.replace(/\s*\(Decap_[^)]*\)/g, "").replace(/\bDecap(?=[A-Z])/g, "").trim();
  // [2026-12-06] the engine's fixed lines (English in Tony's quote.ts) in the visitor's language
  const chest = /^Chest (\d+)x(\d+) mm incl\. 1 blower$/.exec(clean);
  if (chest) return t.quote.lines.chest(`${chest[1]} x ${chest[2]}`);
  const fixed: Record<string, string> = {
    "Transport lid (two parts)": t.quote.lines.lid,
    "Protective cover": t.quote.lines.cover,
    "Velvet sides": t.quote.lines.velvet,
    "Extra blower": t.quote.lines.blower,
  };
  if (fixed[clean]) return fixed[clean];
  // a rank: "Bourdon 36-96" -> its name in the visitor's language, the range with MIDI numbers and the lowest frequency
  const rank = /^(.*?)\s*\b(\d{2,3})-(\d{2,3})\b$/.exec(clean);
  if (rank) {
    const a = Number(rank[2]);
    const name = t.shared.rankNames[rank[1]] ?? rank[1];
    return `${name} ${t.shared.range(noteLabelOf(a, middleC), noteLabelOf(Number(rank[3]), middleC))}, ${t.shared.fromHz(Math.round(noteHz(a)))}`;
  }
  return clean.replace(/\bsmartvalve\b/gi, "smARTvalve").replace(/(\d+)x(\d+) mm/, "$1 x $2 mm");
}

/** The lid of the flightcase in the 3D: none, the back part only, or both parts (closed). */
export type LidView = "open" | "back" | "closed";

function buildBody(rs: RankChoice[], chest: ChestSpec, finish?: Finish, options?: ChestOptions) {
  return {
    chest,
    ...(finish ? { finish } : {}),
    ...(options && (options.lid || options.cover) ? { options } : {}),
    ranks: rs.map((r) => {
      const rows = r.rows && r.rows.length > 0 ? r.rows : undefined;
      const placement = rows || r.y ? { ...(r.y ? { y: r.y } : {}), ...(rows ? { rows } : {}) } : undefined;
      return { template: r.template, from: Math.min(r.from, r.to), to: Math.max(r.from, r.to), ...(placement ? { placement } : {}) };
    }),
  };
}

/** A row as the engine placed it -> a row the visitor can change (order only for a custom row). */
function toRowSpec(r: PlacedRow): RowSpec {
  return { firstPipe: r.firstPipe, shape: r.shape, align: r.align, back: r.back, left: r.left, right: r.right, order: r.shape === "custom" ? r.order : undefined };
}

export function useConfigurator() {
  const { middleC } = useNotes();
  const t = useCfgCopy();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [ranks, setRanks] = useState<RankChoice[]>([]);
  const [chestSize, setChestSize] = useState("");
  const [customChest, setCustomChest] = useState({ x: 1200, y: 700 });
  const [useCustom, setUseCustom] = useState(false);
  const [finish, setFinish] = useState<Finish>(DEFAULT_FINISH);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [placing, setPlacing] = useState<number | null>(null);
  const [showNumbers, setShowNumbers] = useState(true);
  const [onlyRank, setOnlyRank] = useState(false);
  const [view, setView] = useState<"photo" | "3d">("3d");
  const [enquiryState, setEnquiryState] = useState<EnquiryState>("idle");
  const [enquiryNr, setEnquiryNr] = useState("");
  const [startFrom, setStartFrom] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  // options with a surcharge (transport lid, protective cover): in a ref too, so calculate sends the latest choice
  const [options, setOptions] = useState<ChestOptions>({});
  const optionsRef = useRef<ChestOptions>({});
  const [lid, setLid] = useState<{ back: boolean; front: boolean }>({ back: false, front: false });
  const [designName, setDesignName] = useState<string | null>(null); // the saved design on screen, if one was opened
  const [notice, setNotice] = useState("");

  const finishRef = useRef<Finish>(DEFAULT_FINISH);
  const lastBody = useRef("");
  const editSeq = useRef(0); // an answer to an older placement edit must not overwrite a newer one
  const timer = useRef<number | undefined>(undefined);
  const captureRef = useRef<(() => string | null) | null>(null);

  const byTemplate = useMemo(() => {
    const m = new Map<string, CatalogRank>();
    catalog?.ranks.forEach((r) => m.set(r.template, r));
    return m;
  }, [catalog]);

  const chestNow: ChestSpec = useMemo(() => (useCustom ? { x: customChest.x, y: customChest.y } : { size: chestSize }), [useCustom, customChest, chestSize]);

  const calculate = useCallback(async (rs: RankChoice[], chest: ChestSpec) => {
    if (rs.length === 0) return;
    const body = JSON.stringify(buildBody(rs, chest, finishRef.current, optionsRef.current));
    const seq = editSeq.current;
    lastBody.current = body;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/configurator/configure", { method: "POST", headers: { "content-type": "application/json" }, body });
      const data = (await res.json()) as Result & { error?: string };
      // errors are kept as a code; the screen shows them in the visitor's language (copy.ts errors)
      if (!res.ok) throw new Error("calc");
      if (lastBody.current === body) {
        setResult(data);
        // A rank placed by hand takes over the rows as the engine really placed them (as PipeCreator's "Place rank").
        if (data.ok && data.ranks && editSeq.current === seq) {
          setRanks((xs) => xs.map((x, k) => (x.rows && data.ranks[k] ? { ...x, rows: data.ranks[k].rows.map(toRowSpec) } : x)));
        }
      }
    } catch (e) {
      if (lastBody.current === body) setError(e instanceof Error && e.message === "calc" ? "calc" : "generic");
    } finally {
      if (lastBody.current === body) setBusy(false);
    }
  }, []);

  /** Calculate again shortly after a change (sliders and number fields fire per step). No ranks: clear the result. */
  const schedule = useCallback(
    (rs: RankChoice[], chest: ChestSpec, delay = 250) => {
      window.clearTimeout(timer.current);
      if (rs.length === 0) {
        editSeq.current += 1;
        lastBody.current = "";
        setResult(null);
        setBusy(false);
        setError("");
        return;
      }
      timer.current = window.setTimeout(() => void calculate(rs, chest), delay);
    },
    [calculate],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const loadSetup = useCallback(
    (s: Setup, cat: Catalog | null = catalog) => {
      if (!cat) return;
      const known = new Set(cat.ranks.map((r) => r.template));
      const rs: RankChoice[] = s.ranks
        .filter((r) => known.has(r.template))
        .map((r) => ({ template: r.template, from: r.from, to: r.to, rows: r.placement?.rows?.length ? r.placement.rows : undefined, y: r.placement?.y }));
      const size = s.chest.size ?? (s.chest.x && s.chest.y ? `${s.chest.x}x${s.chest.y}` : "");
      let chest: ChestSpec = { size: cat.chestSizes[0] ?? "" };
      if (size && cat.chestSizes.includes(size)) {
        setChestSize(size);
        setUseCustom(false);
        chest = { size };
      } else if (s.chest.x && s.chest.y) {
        setCustomChest({ x: s.chest.x, y: s.chest.y });
        setUseCustom(true);
        chest = { x: s.chest.x, y: s.chest.y };
      }
      editSeq.current += 1;
      setRanks(rs);
      setPlacing(null);
      setEnquiryState("idle");
      setStartFrom(s.id);
      setDesignName(null);
      setNotice("");
      schedule(rs, chest, 0);
    },
    [catalog, schedule],
  );

  /** Opens a saved design (My designs, a file or a link): chest, ranks, placement, finish, options and lid as saved,
   *  calculated at once. A rank whose template left the library is skipped, with a notice (as Tony's ConfiguratorApp). */
  const loadDesign = useCallback(
    (d: Design, cat: Catalog | null = catalog) => {
      if (!cat) return;
      const templates = new Set(cat.ranks.map((r) => r.template));
      const rs: RankChoice[] = d.ranks
        .filter((r) => templates.has(r.template))
        .map((r) => ({ template: r.template, from: r.from, to: r.to, rows: r.rows?.length ? r.rows : undefined, y: r.y }));
      const missing = d.ranks.length - rs.length;
      let chest: ChestSpec = { size: cat.chestSizes[0] ?? "" };
      if ("size" in d.chest && cat.chestSizes.includes(d.chest.size)) {
        setChestSize(d.chest.size);
        setUseCustom(false);
        chest = { size: d.chest.size };
      } else if ("x" in d.chest) {
        setCustomChest({ x: d.chest.x, y: d.chest.y });
        setUseCustom(true);
        chest = { x: d.chest.x, y: d.chest.y };
      }
      const f: Finish = { sides: d.finish.sides, panel: d.finish.panel, velvet: d.finish.velvet, stain: d.finish.stain };
      setFinish(f);
      finishRef.current = f;
      const o: ChestOptions = { lid: !!d.options?.lid, cover: !!d.options?.cover };
      setOptions(o);
      optionsRef.current = o;
      setLid({ back: !!d.lid?.back, front: !!d.lid?.front });
      editSeq.current += 1;
      setRanks(rs);
      setPlacing(null);
      setEnquiryState("idle");
      setStartFrom(null);
      setDesignName(d.name);
      // a code, shown in the visitor's language by the screen (copy.ts designs.missing)
      setNotice(missing > 0 ? `missing:${missing}` : "");
      schedule(rs, chest, 0);
    },
    [catalog, schedule],
  );

  // the catalog, then open the standard setup (or the first one) so the stage never starts empty
  useEffect(() => {
    let cancelled = false;
    // the 3D code, flightcase, person and studio light start downloading now, alongside the catalog
    preloadStatic();
    fetch("/api/configurator/catalog")
      .then(async (r) => {
        if (!r.ok) throw new Error("unavailable");
        return (await r.json()) as Catalog;
      })
      .then((c) => {
        if (cancelled) return;
        setCatalog(c);
        setChestSize(c.chestSizes[Math.min(3, c.chestSizes.length - 1)] ?? "");
        // a link with a design in it (#design=...) opens that design; otherwise the standard setup
        const linked = designFromLocation();
        const first = c.setups?.find((s) => /standard/i.test(s.id)) ?? c.setups?.[0];
        // the pipes of what opens first, now (before the calculation is back); the rest of the library when idle
        preloadPipes((linked ?? first)?.ranks.map((r) => r.template) ?? []);
        preloadPipesIdle(c.ranks.map((r) => r.template));
        if (linked) {
          loadDesign(linked, c);
          return;
        }
        if (first) loadSetup(first, c);
      })
      .catch(() => !cancelled && setCatalogError("unavailable"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once
  }, []);

  function startBlank() {
    editSeq.current += 1;
    setRanks([]);
    setPlacing(null);
    setEnquiryState("idle");
    setStartFrom("blank");
    setDesignName(null);
    setNotice("");
    schedule([], chestNow);
  }

  function addRank(r: CatalogRank) {
    const next = [...ranks, { template: r.template, from: r.noteLow, to: r.noteHigh }];
    editSeq.current += 1;
    setRanks(next);
    setPlacing(null);
    schedule(next, chestNow, 0);
  }

  function updateRange(i: number, from: number, to: number) {
    // another range: the engine places the rank again (rows set by hand no longer fit)
    const next = ranks.map((x, k) => (k === i ? { template: x.template, from, to } : x));
    editSeq.current += 1;
    setRanks(next);
    if (placing === i) setPlacing(null);
    schedule(next, chestNow);
  }

  function removeRank(i: number) {
    const next = ranks.filter((_, k) => k !== i);
    editSeq.current += 1;
    setRanks(next);
    setPlacing(null);
    schedule(next, chestNow, 0);
  }

  function changeRows(i: number, rows: RowSpec[]) {
    editSeq.current += 1;
    const next = ranks.map((x, k) => (k === i ? { ...x, rows: rows.length > 0 ? rows : undefined } : x));
    setRanks(next);
    schedule(next, chestNow);
  }

  function chooseSize(size: string) {
    setChestSize(size);
    setUseCustom(false);
    schedule(ranks, { size }, 0);
  }

  function chooseCustom(v: { x: number; y: number } = customChest) {
    setCustomChest(v);
    setUseCustom(true);
    if (v.x >= 200 && v.y >= 200) schedule(ranks, v, 400);
  }

  function changeFinish(f: Finish) {
    setFinish(f);
    finishRef.current = f;
    schedule(ranks, chestNow, 0); // the 3D shows the finish at once; this updates the estimate
  }

  /** Another option (lid / cover): recalculate like a finish change. Ordering the lid shows it closed in the 3D,
   *  dropping it takes it away. */
  function changeOptions(o: ChestOptions) {
    if (!!o.lid !== !!options.lid) setLid({ back: !!o.lid, front: !!o.lid });
    setOptions(o);
    optionsRef.current = o;
    schedule(ranks, chestNow, 0);
  }

  const lidView: LidView = lid.back && lid.front ? "closed" : lid.back || lid.front ? "back" : "open";
  function setLidView(v: LidView) {
    setLid({ back: v !== "open", front: v === "closed" });
  }

  /** What My designs saves: the choice on screen, never the calculated result (Tony's DesignChoice). */
  const choice: DesignChoice | null = useMemo(
    () => (ranks.length > 0 ? { chest: chestNow, ranks, finish, lid, options } : null),
    [ranks, chestNow, finish, lid, options],
  );

  function togglePlacing(i: number) {
    setPlacing((p) => (p === i ? null : i));
    setView("3d");
  }

  const placingRows: RowSpec[] = useMemo(() => {
    if (placing === null || !result) return [];
    const own = ranks[placing]?.rows;
    if (own && own.length > 0) return own;
    const placed = result.ranks?.[placing];
    return placed ? placed.rows.map(toRowSpec) : [];
  }, [placing, ranks, result]);

  // Pipe numbers on the pipe nodes (node n = drawing order over all ranks), only while placing a rank.
  const labels: ViewerLabel[] = useMemo(() => {
    if (!result?.ranks) return [];
    const out: ViewerLabel[] = [];
    let node = 0;
    result.ranks.forEach((rk, i) => {
      rk.pipes.forEach((p) => {
        node += 1;
        if (placing === i && showNumbers) out.push({ text: String(p.nr), node });
      });
    });
    return out;
  }, [result, placing, showNumbers]);

  const build: OrganBuild | null = useMemo(() => {
    if (!result?.ok || !result.ranks?.length) return null;
    const velvet = catalog?.finishes?.velvet.find((v) => v.name === finish.velvet) ?? catalog?.finishes?.velvet[0];
    const stain = catalog?.finishes?.stains.find((s) => s.name === (finish.stain ?? "Natural"));
    return {
      chest: { x: result.placement.chest.x, y: result.placement.chest.y },
      ranks: result.ranks.map((r) => ({ template: r.template ?? "", pipes: r.pipes.map((p) => ({ midi: p.midi, x: p.x, z: p.z, top: p.top })) })),
      lid,
      finish: {
        sides: finish.sides,
        velvetColor: velvet?.color,
        panel: finish.panel,
        stain: stain && (stain.strength ?? 0) > 0 ? { color: stain.color, strength: stain.strength ?? 0 } : undefined,
      },
    };
  }, [result, finish, catalog, lid]);

  const onlyNodes: NodeRange = useMemo(() => {
    if (!onlyRank || placing === null || !result?.ranks?.[placing]) return null;
    let from = 1;
    for (let i = 0; i < placing; i++) from += result.ranks[i].pipes.length;
    return { from, to: from + result.ranks[placing].pipes.length - 1 };
  }, [onlyRank, placing, result]);

  const finishText = useMemo(() => {
    const sides = finish.sides === "velvet" ? `velvet ${finish.velvet ?? ""}`.trim() : finish.sides === "wood" ? "wood" : "black";
    return `Sides ${sides}, panel ${finish.panel === "wood" ? "wood" : "black"}, pipes ${(finish.stain ?? "Natural").toLowerCase()}`;
  }, [finish]);

  const optionsText = [options.lid && "transport lid (two parts)", options.cover && "protective cover"].filter(Boolean).join(", ");

  const summary = useMemo(() => {
    if (!result) return "";
    const lines = ranks.map((r) => {
      const cat = byTemplate.get(r.template);
      return `${cat ? rankName(cat) : r.template}: ${rangeLabel(r.from, r.to, middleC)}, from ${Math.round(noteHz(r.from))} Hz`;
    });
    return [
      `Chest ${result.placement.chest.x} x ${result.placement.chest.y} mm`,
      `Finish: ${finishText}`,
      ...(optionsText ? [`Options: ${optionsText}`] : []),
      ...(designName ? [`Saved design: ${designName}`] : []),
      ...lines,
      `${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves`,
      `Estimate ${money(result.quote.totalExcl, result.quote.currency)} excl. VAT`,
      `Configuration ${result.id}`,
    ].join("\n");
  }, [result, ranks, byTemplate, finishText, optionsText, designName, middleC]);

  const onCapture = useCallback((fn: () => string | null) => {
    captureRef.current = fn;
  }, []);

  const today = () => new Date().toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const fmt = (v: number, currency: string) => money(v, currency, t.locale);
  /** a setup's name in the visitor's language (the catalog's own name when there is no translation) */
  const setupName = (s: Setup) => t.setups.names[s.id]?.[0] ?? s.name;

  /** Everything the configuration sheet (print and PDF) shows, with the 3D view as it is on screen now, in the
   *  visitor's language. */
  function sheetData(png: string): SheetData | null {
    if (!result?.ok) return null;
    const q = result.quote;
    const sh = t.sheet;
    const setup = catalog?.setups?.find((s) => s.id === startFrom);
    const velvet = catalog?.finishes?.velvet.find((v) => v.name === finish.velvet) ?? catalog?.finishes?.velvet[0];
    const stain = catalog?.finishes?.stains.find((s) => s.name === (finish.stain ?? "Natural"));
    const stainIsNatural = !stain || (stain.strength ?? 0) === 0;
    const velvetName = velvet ? (t.finish.velvetNames[velvet.name] ?? velvet.name) : "";
    const { x, y } = result.placement.chest;
    return {
      title: designName ?? (setup ? setupName(setup) : t.ownChest),
      subtitle: sh.subtitle(x, y, result.placement.pipes, result.placement.smv),
      date: today(),
      id: result.id,
      image: png,
      specs: [
        { label: sh.chest, value: `${x} x ${y} mm` },
        { label: sh.pipes, value: String(result.placement.pipes) },
        { label: sh.smv, value: String(result.placement.smv) },
        { label: sh.blower, value: sh.blowerValue(result.placement.blowers) },
        ...(options.lid ? [{ label: sh.lid, value: sh.lidValue }] : []),
        ...(options.cover ? [{ label: sh.cover, value: sh.yes }] : []),
      ],
      ranks: ranks.map((r) => {
        const cat = byTemplate.get(r.template);
        const n = cat ? rankName(cat) : r.template;
        return {
          name: t.shared.rankNames[n] ?? n,
          range: `${t.shared.range(noteLabelOf(r.from, middleC), noteLabelOf(r.to, middleC))}, ${t.shared.fromHz(Math.round(noteHz(r.from)))}`,
          pipes: t.ranks.pipes(cat ? pipeCount(r, cat) : r.to - r.from + 1),
        };
      }),
      finish: [
        finish.sides === "velvet"
          ? { label: sh.sides, value: sh.velvetOf(velvetName.toLowerCase()), color: velvet?.color ?? "#5c1020" }
          : finish.sides === "wood"
            ? { label: sh.sides, value: t.finish.wood, color: ABACHI, wood: true }
            : { label: sh.sides, value: t.finish.black, color: "#161616" },
        finish.panel === "wood"
          ? { label: sh.panel, value: t.finish.wood, color: ABACHI, wood: true }
          : { label: sh.panel, value: t.finish.black, color: "#161616" },
        {
          label: sh.pipes,
          value: stainIsNatural ? t.shared.naturalWood : t.shared.stainOf(t.shared.stainNames[stain!.name] ?? stain!.name),
          color: stainIsNatural ? ABACHI : stain!.color,
          wood: true,
        },
      ],
      quote: q.lines.map((l) => ({ item: `${lineLabel(l.item, middleC, t)}${l.qty > 1 ? ` x ${l.qty}` : ""}`, amount: fmt(l.total, q.currency) })),
      totals: [
        { label: t.quote.totalExcl, amount: fmt(q.totalExcl, q.currency) },
        { label: t.quote.vat(q.vatPct), amount: fmt(q.vat, q.currency) },
      ],
      total: { label: t.quote.totalIncl, amount: fmt(q.totalIncl, q.currency) },
      note: t.quote.note,
      brand: { ...CHEST_BRAND, heading: sh.heading, docTitle: sh.docTitle, imageAlt: sh.imageAlt, link: `decap.be/${t.lang}/configurator` },
      text: {
        configuration: t.shared.sheet.configuration,
        ranks: t.shared.sheet.ranks,
        finish: t.shared.sheet.finish,
        estimate: t.shared.sheet.estimate,
        configId: t.shared.sheet.configId,
        continueAt: t.shared.sheet.continueAt,
        country: t.shared.sheet.country,
      },
    };
  }

  const [printBusy, setPrintBusy] = useState(false);
  async function printImage() {
    const png = captureRef.current?.();
    const data = png ? sheetData(png) : null;
    if (!data) return;
    setPrintBusy(true);
    try {
      await printSheet(data);
    } catch (e) {
      console.error("print:", e);
    } finally {
      setPrintBusy(false);
    }
  }

  async function exportPdf() {
    const png = captureRef.current?.();
    const data = png ? sheetData(png) : null;
    if (!data) return;
    setPdfBusy(true);
    try {
      const blob = await makeSheetPdf(data);
      const name = data.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      downloadBlob(blob, `${t.sheet.file}-${name}-${result?.id.slice(0, 6) ?? ""}.pdf`);
    } catch (e) {
      console.error("export pdf:", e);
    } finally {
      setPdfBusy(false);
    }
  }

  async function sendEnquiry(form: FormData) {
    if (!result) return;
    setEnquiryState("sending");
    try {
      const res = await fetch("/api/configurator/enquiry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: result.id,
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone") || "",
          message: form.get("message") || "",
          website: form.get("website") || "",
          summary,
          page: window.location.pathname,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; enquiryNr?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not send your request.");
      setEnquiryNr(data.enquiryNr ?? "");
      setEnquiryState("sent");
    } catch {
      setEnquiryState("error");
    }
  }

  return {
    catalog,
    catalogError,
    byTemplate,
    ranks,
    chestSize,
    customChest,
    useCustom,
    finish,
    finishText,
    busy,
    error,
    result,
    build,
    labels,
    onlyNodes,
    placing,
    placingRows,
    showNumbers,
    setShowNumbers,
    onlyRank,
    setOnlyRank,
    view,
    setView,
    startFrom,
    enquiryState,
    enquiryNr,
    pdfBusy,
    printBusy,
    options,
    changeOptions,
    lidView,
    setLidView,
    choice,
    loadDesign,
    designName,
    notice,
    setNotice,
    captureView: () => captureRef.current?.() ?? null,
    loadSetup,
    startBlank,
    addRank,
    updateRange,
    removeRank,
    changeRows,
    chooseSize,
    chooseCustom,
    changeFinish,
    togglePlacing,
    setPlacing,
    onCapture,
    printImage,
    exportPdf,
    sendEnquiry,
  };
}

export type Configurator = ReturnType<typeof useConfigurator>;
