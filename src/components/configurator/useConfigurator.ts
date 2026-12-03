"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Catalog, CatalogRank, ChestOptions, ConfigureResponse, Finish, PlacedRow, RowSpec, Setup } from "@/modules/configurator/api";
import { designFromLocation, type Design, type DesignChoice } from "@/modules/configurator/ui/designStore";
import type { NodeRange, ViewerLabel } from "@/modules/configurator/ui/OrganViewer";
import type { OrganBuild } from "@/modules/configurator/three/organScene";
import { downloadBlob } from "@/modules/configurator/ui/pdfExport";
import { makeSheetPdf, printSheet, type SheetData } from "./exportSheet";
import { preloadPipes, preloadPipesIdle, preloadStatic } from "./preload";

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

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export function noteName(n: number) {
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

export function money(v: number, currency: string) {
  return new Intl.NumberFormat("en-BE", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
}

/** "DecapBourdon" -> "Bourdon": the catalog names carry the brand, the UI does not need it twice. */
export function rankName(r: Pick<CatalogRank, "name">) {
  return r.name.replace(/^Decap\s*/, "");
}

export function pipeCount(r: RankChoice, cat: CatalogRank) {
  return Math.max(0, Math.min(r.to, cat.noteHigh) - Math.max(r.from, cat.noteLow) + 1);
}

/** Quote lines come from the engine ("DecapBourdon 36-96 (Decap_StandardStoppedFlute)"): readable names and notes. */
export function lineLabel(item: string) {
  return item
    .replace(/\s*\(Decap_[^)]*\)/g, "")
    .replace(/\bDecap(?=[A-Z])/g, "")
    .replace(/\b(\d{2,3})-(\d{2,3})\b/, (_, a: string, b: string) => `${noteName(Number(a))} to ${noteName(Number(b))}`)
    .replace(/\bsmartvalve\b/gi, "smARTvalve")
    .replace(/(\d+)x(\d+) mm/, "$1 x $2 mm");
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
      if (!res.ok) throw new Error(data.error ?? "We could not calculate this chest. Change a choice and it will try again.");
      if (lastBody.current === body) {
        setResult(data);
        // A rank placed by hand takes over the rows as the engine really placed them (as PipeCreator's "Place rank").
        if (data.ok && data.ranks && editSeq.current === seq) {
          setRanks((xs) => xs.map((x, k) => (x.rows && data.ranks[k] ? { ...x, rows: data.ranks[k].rows.map(toRowSpec) } : x)));
        }
      }
    } catch (e) {
      if (lastBody.current === body) setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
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
      setNotice(
        missing > 0
          ? `${missing} rank${missing === 1 ? "" : "s"} of this design ${missing === 1 ? "is" : "are"} no longer in the library and ${missing === 1 ? "was" : "were"} left out.`
          : "",
      );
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
        if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "The configurator is not available right now.");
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
      .catch((e: Error) => !cancelled && setCatalogError(e.message));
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
      return `${cat ? rankName(cat) : r.template}: ${noteName(r.from)} to ${noteName(r.to)} (MIDI ${r.from}-${r.to})`;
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
  }, [result, ranks, byTemplate, finishText, optionsText, designName]);

  const onCapture = useCallback((fn: () => string | null) => {
    captureRef.current = fn;
  }, []);

  const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  /** Everything the configuration sheet (print and PDF) shows, with the 3D view as it is on screen now. */
  function sheetData(png: string): SheetData | null {
    if (!result?.ok) return null;
    const q = result.quote;
    const setup = catalog?.setups?.find((s) => s.id === startFrom);
    const velvet = catalog?.finishes?.velvet.find((v) => v.name === finish.velvet) ?? catalog?.finishes?.velvet[0];
    const stain = catalog?.finishes?.stains.find((s) => s.name === (finish.stain ?? "Natural"));
    const stainIsNatural = !stain || (stain.strength ?? 0) === 0;
    return {
      title: designName ?? (setup ? setup.name : "Your own chest"),
      subtitle: `${result.placement.chest.x} x ${result.placement.chest.y} mm chest, ${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves`,
      date: today(),
      id: result.id,
      image: png,
      specs: [
        { label: "Chest", value: `${result.placement.chest.x} x ${result.placement.chest.y} mm` },
        { label: "Pipes", value: String(result.placement.pipes) },
        { label: "smARTvalves", value: String(result.placement.smv) },
        { label: "Blower", value: `${result.placement.blowers} in the chest` },
        ...(options.lid ? [{ label: "Transport lid", value: "Two parts" }] : []),
        ...(options.cover ? [{ label: "Protective cover", value: "Yes" }] : []),
      ],
      ranks: ranks.map((r) => {
        const cat = byTemplate.get(r.template);
        return {
          name: cat ? rankName(cat) : r.template,
          range: `${noteName(r.from)} to ${noteName(r.to)}`,
          pipes: `${cat ? pipeCount(r, cat) : r.to - r.from + 1} pipes`,
        };
      }),
      finish: [
        finish.sides === "velvet"
          ? { label: "Chest sides", value: `Velvet, ${(velvet?.name ?? "").toLowerCase()}`, color: velvet?.color ?? "#5c1020" }
          : finish.sides === "wood"
            ? { label: "Chest sides", value: "Wood", color: ABACHI, wood: true }
            : { label: "Chest sides", value: "Black", color: "#161616" },
        finish.panel === "wood" ? { label: "Pipe panel", value: "Wood", color: ABACHI, wood: true } : { label: "Pipe panel", value: "Black", color: "#161616" },
        { label: "Pipes", value: stainIsNatural ? "Natural abachi" : `${stain!.name} stain`, color: stainIsNatural ? ABACHI : stain!.color, wood: true },
      ],
      quote: q.lines.map((l) => ({ item: `${lineLabel(l.item)}${l.qty > 1 ? ` x ${l.qty}` : ""}`, amount: money(l.total, q.currency) })),
      totals: [
        { label: "Total excl. VAT", amount: money(q.totalExcl, q.currency) },
        { label: `VAT ${q.vatPct}%`, amount: money(q.vat, q.currency) },
      ],
      total: { label: "Total incl. VAT", amount: money(q.totalIncl, q.currency) },
      note: "This is an estimate, not a binding offer. Decap confirms the final price in your quote.",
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
      const name = data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      downloadBlob(blob, `decap-smartvalve-chest-${name}-${result?.id.slice(0, 6) ?? ""}.pdf`);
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
