"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { fieldClass } from "@/components/EnquiryForm";
import type { Catalog, CatalogRank, ChestOptions, ConfigureResponse, Finish, PlacedRow, RowSpec, Setup } from "@/modules/configurator/api";
import type { NodeRange, ViewerLabel } from "./OrganViewer";
import type { OrganBuild } from "../three/organScene";
import { downloadBlob, makeConfigurationPdf } from "./pdfExport";
import { PlacementPanel } from "./PlacementPanel";
import { PhotoViewer } from "./PhotoViewer";
import { DesignsPanel } from "./DesignsPanel";
import { designFromLocation, type Design, type DesignChoice } from "./designStore";

/**
 * The smARTvalve chest configurator: start from a standard setup (sent with the catalog) or from a blank page, pick
 * ranks from the library and a note range per rank, a chest size, see the 3D and a price estimate, place the pipes of
 * a rank (rows, shapes, order) and ask for more information. All calculation happens in the Decap configurator API
 * (Delphi, the same placement engine as PipeCreator), via the route handlers under /api/configurator; this component
 * only shows and collects.
 */

const OrganViewer = dynamic(() => import("./OrganViewer"), { ssr: false, loading: () => <ViewerPlaceholder /> });

type RankChoice = { template: string; from: number; to: number; rows?: RowSpec[]; y?: number };
type ChestSpec = { size: string } | { x: number; y: number };
type Result = Omit<ConfigureResponse, "glbUrl" | "photoUrl"> & { modelUrl?: string; photoUrl?: string };

const DEFAULT_FINISH: Finish = { sides: "black", panel: "black", stain: "Natural" };
const ABACHI = "#d9b98a"; // swatch colour for natural (unstained) abachi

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

function chestLabel(c: Setup["chest"]) {
  if (c.size) return c.size.replace("x", " x ");
  return c.x && c.y ? `${c.x} x ${c.y}` : "";
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function noteName(n: number) {
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

function money(v: number, currency: string) {
  return new Intl.NumberFormat("en-BE", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
}

function ViewerPlaceholder() {
  return <div className="aspect-[16/10] w-full animate-pulse rounded-2xl bg-neutral-900" />;
}

export function ConfiguratorApp() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [ranks, setRanks] = useState<RankChoice[]>([]);
  const [chestSize, setChestSize] = useState("");
  const [customChest, setCustomChest] = useState({ x: 1200, y: 700 });
  const [useCustom, setUseCustom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [placing, setPlacing] = useState<number | null>(null); // index in ranks of the rank being placed
  const [showNumbers, setShowNumbers] = useState(true);
  const [onlyRank, setOnlyRank] = useState(false); // 'Show only this rank' while placing
  const [view, setView] = useState<"photo" | "3d">("3d"); // live 3D (the PipeCreator engine scene) is the main picture; the render photo as an extra
  const [enquiryState, setEnquiryState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [enquiryNr, setEnquiryNr] = useState("");
  const [startFrom, setStartFrom] = useState<string | null>(null); // the setup id the visitor started from, or "blank"
  const liveTimer = useRef<number | null>(null);
  // the finish (chest sides, pipe panel, pipes): in a ref too, so calculate always sends the latest choice
  const [finish, setFinish] = useState<Finish>(DEFAULT_FINISH);
  const finishRef = useRef<Finish>(DEFAULT_FINISH);
  // [2026-12-02] options with a surcharge (transport lid, protective cover): in a ref too, as the finish
  const [options, setOptions] = useState<ChestOptions>({});
  const optionsRef = useRef<ChestOptions>({});
  const lastBody = useRef("");
  const editSeq = useRef(0); // counts placement edits: an answer to an older edit must not overwrite a newer one
  // [2026-12-02] the lid of the flightcase in the 3D (two parts, each with a checkbox; Tony) and 'My designs' (save / recall)
  const [lid, setLid] = useState({ back: false, front: false });
  const [showDesigns, setShowDesigns] = useState(false);

  useEffect(() => {
    fetch("/api/configurator/catalog")
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "The configurator is not available right now.");
        return (await r.json()) as Catalog;
      })
      .then((c) => {
        setCatalog(c);
        setChestSize(c.chestSizes[Math.min(3, c.chestSizes.length - 1)] ?? "");
        // [2026-12-02] a link with a design in it (#design=...): open it now the catalogue is there
        const d = designFromLocation();
        if (d) loadDesignWith(d, c);
      })
      .catch((e: Error) => setCatalogError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once; loadDesignWith only uses stable setters and `calculate`
  }, []);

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
      if (!res.ok) throw new Error(data.error ?? "The configurator could not calculate this chest.");
      if (lastBody.current === body) {
        setResult(data); // a newer request may already be on its way
        // As PipeCreator's 3D panel 'Place rank': a rank placed by hand gets the rows as the engine placed them (a row that
        // was too wide passed its smallest pipes to the next row), so the panel shows what really stands on the chest.
        if (data.ok && data.ranks && editSeq.current === seq) {
          setRanks((xs) => xs.map((x, k) => (x.rows && data.ranks[k] ? { ...x, rows: data.ranks[k].rows.map(toRowSpec) } : x)));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      if (lastBody.current === body) setBusy(false);
    }
  }, []);

  /** [2026-12-02] Every change calculates again by itself (Tony: no more 'Show my chest'); the old 3D stays on screen until
   *  the new one arrives. A short debounce keeps sliders and number fields from firing per step. */
  const chestTimer = useRef<number | undefined>(undefined);
  const scheduleCalc = useCallback(
    (rs: RankChoice[], chest: ChestSpec, ms: number) => {
      if (chestTimer.current) window.clearTimeout(chestTimer.current);
      chestTimer.current = window.setTimeout(() => void calculate(rs, chest), ms);
    },
    [calculate],
  );
  /** Another chest size: calculate again (short debounce for the custom fields). */
  const recalcChest = useCallback((chest: ChestSpec) => scheduleCalc(ranks, chest, 300), [scheduleCalc, ranks]);

  /** Another finish: as another chest size, calculate again when a chest is on screen. */
  const changeFinish = useCallback(
    (f: Finish) => {
      setFinish(f);
      finishRef.current = f;
      recalcChest(chestNow);
    },
    [recalcChest, chestNow],
  );

  /** [2026-12-02] Another option (lid / cover): recalculate like a finish change; the lid option also shows the lid in 3D. */
  const changeOptions = useCallback(
    (o: ChestOptions) => {
      setOptions(o);
      optionsRef.current = o;
      if (o.lid !== options.lid) setLid({ back: !!o.lid, front: !!o.lid });
      recalcChest(chestNow);
    },
    [recalcChest, chestNow, options.lid],
  );

  /** A placement change: place again at once (short debounce so typing in a number field does not fire per keystroke). */
  const liveCalculate = useCallback(
    (rs: RankChoice[]) => {
      if (liveTimer.current) window.clearTimeout(liveTimer.current);
      liveTimer.current = window.setTimeout(() => void calculate(rs, chestNow), 250);
    },
    [calculate, chestNow],
  );

  /** Open a standard setup: its chest, ranks, notes and placement, calculated at once; the visitor changes it from there. */
  function loadSetup(s: Setup) {
    if (!catalog) return;
    const rs: RankChoice[] = s.ranks
      .filter((r) => byTemplate.has(r.template))
      .map((r) => ({ template: r.template, from: r.from, to: r.to, rows: r.placement?.rows?.length ? r.placement.rows : undefined, y: r.placement?.y }));
    const size = s.chest.size ?? (s.chest.x && s.chest.y ? `${s.chest.x}x${s.chest.y}` : "");
    let chest: ChestSpec = chestNow;
    if (size && catalog.chestSizes.includes(size)) {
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
    setResult(null);
    setPlacing(null);
    setEnquiryState("idle");
    setStartFrom(s.id);
    void calculate(rs, chest);
  }

  function startBlank() {
    editSeq.current += 1;
    lastBody.current = "";
    setRanks([]);
    setResult(null);
    setPlacing(null);
    setError("");
    setBusy(false);
    setEnquiryState("idle");
    setStartFrom("blank");
  }

  /** [2026-12-02] Open a saved design (My designs, a file or a link): chest, ranks, placement, finish and lid as saved,
   *  calculated at once. A rank whose template left the library is skipped, with a message. `cat` = the catalogue to check
   *  against (passed in so a link can be opened right after the catalogue arrived). */
  function loadDesignWith(d: Design, cat: Catalog) {
    const templates = new Set(cat.ranks.map((r) => r.template));
    const rs: RankChoice[] = d.ranks
      .filter((r) => templates.has(r.template))
      .map((r) => ({ template: r.template, from: r.from, to: r.to, rows: r.rows?.length ? r.rows : undefined, y: r.y }));
    const missing = d.ranks.length - rs.length;
    let chest: ChestSpec | null = null;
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
    setResult(null);
    setPlacing(null);
    setEnquiryState("idle");
    setStartFrom(null);
    setShowDesigns(false);
    setError(
      missing > 0
        ? `${missing} rank${missing === 1 ? "" : "s"} of this design ${missing === 1 ? "is" : "are"} no longer in the library and ${missing === 1 ? "was" : "were"} left out.`
        : "",
    );
    if (rs.length > 0 && chest) void calculate(rs, chest);
  }
  const loadDesign = useCallback(
    (d: Design) => {
      if (catalog) loadDesignWith(d, catalog);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadDesignWith closes over stable setters and `calculate` only
    [catalog],
  );

  // what 'My designs' saves: the choice on screen (never the calculated result)
  const choice: DesignChoice | null = useMemo(
    () => (ranks.length > 0 ? { chest: chestNow, ranks, finish, lid, options } : null),
    [ranks, chestNow, finish, lid, options],
  );

  function setupPipes(s: Setup) {
    return s.ranks.reduce((sum, r) => {
      const cat = byTemplate.get(r.template);
      return cat ? sum + Math.max(0, Math.min(r.to, cat.noteHigh) - Math.max(r.from, cat.noteLow) + 1) : sum;
    }, 0);
  }

  // [2026-12-02] ranks: the 3D follows by itself (the old picture stays until the new one is there)
  function addRank(r: CatalogRank) {
    const next = [...ranks, { template: r.template, from: r.noteLow, to: r.noteHigh }];
    setRanks(next);
    setPlacing(null);
    scheduleCalc(next, chestNow, 150);
  }
  function updateRank(i: number, patch: Partial<RankChoice>) {
    const next = ranks.map((x, k) => (k === i ? { ...x, ...patch, rows: undefined, y: undefined } : x));
    setRanks(next);
    setPlacing(null);
    scheduleCalc(next, chestNow, 400);
  }
  function removeRank(i: number) {
    const next = ranks.filter((_, k) => k !== i);
    setRanks(next);
    setPlacing(null);
    if (next.length === 0) {
      if (chestTimer.current) window.clearTimeout(chestTimer.current);
      lastBody.current = "";
      setResult(null);
      setBusy(false);
    } else scheduleCalc(next, chestNow, 150);
  }
  function changeRows(i: number, rows: RowSpec[]) {
    editSeq.current += 1;
    const next = ranks.map((x, k) => (k === i ? { ...x, rows: rows.length > 0 ? rows : undefined } : x));
    setRanks(next);
    liveCalculate(next);
  }

  /** The rows of the rank being placed: what the user set, else what the API placed (so the panel starts from reality). */
  const placingRows: RowSpec[] = useMemo(() => {
    if (placing === null || !result) return [];
    const own = ranks[placing]?.rows;
    if (own && own.length > 0) return own;
    const placed = result.ranks?.[placing];
    return placed ? placed.rows.map((r) => ({ firstPipe: r.firstPipe, shape: r.shape, align: r.align, back: r.back, left: r.left, right: r.right, order: r.shape === "custom" ? r.order : undefined })) : [];
  }, [placing, ranks, result]);

  // Labels hang on the pipe nodes of the engine model: node n = drawing order (rank 1 pipe 1.., rank 2 ..), the same order
  // as result.ranks[].pipes. The normal view stays clean (a sales picture); pipe numbers only while placing a rank.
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

  // [2026-12-02] the organ the viewer builds itself: the placed pipes (engine), the chest and the finish (live: another
  // finish shows at once, the estimate follows)
  const build: OrganBuild | null = useMemo(() => {
    if (!result?.ok || !result.ranks?.length) return null;
    const velvet = catalog?.finishes?.velvet.find((v) => v.name === finish.velvet) ?? catalog?.finishes?.velvet[0];
    const stain = catalog?.finishes?.stains.find((s) => s.name === (finish.stain ?? "Natural"));
    return {
      chest: { x: result.placement.chest.x, y: result.placement.chest.y },
      ranks: result.ranks.map((r) => ({ template: r.template ?? "", pipes: r.pipes.map((p) => ({ midi: p.midi, x: p.x, z: p.z, top: p.top })) })),
      finish: {
        sides: finish.sides,
        velvetColor: velvet?.color,
        panel: finish.panel,
        stain: stain && (stain.strength ?? 0) > 0 ? { color: stain.color, strength: stain.strength ?? 0 } : undefined,
      },
      lid, // [2026-12-02]
    };
  }, [result, finish, catalog, lid]);

  // the pipe nodes of the rank being placed (node n = drawing order over all ranks, as the labels)
  const onlyNodes: NodeRange = useMemo(() => {
    if (!onlyRank || placing === null || !result?.ranks?.[placing]) return null;
    let from = 1;
    for (let i = 0; i < placing; i++) from += result.ranks[i].pipes.length;
    return { from, to: from + result.ranks[placing].pipes.length - 1 };
  }, [onlyRank, placing, result]);

  const summary = useMemo(() => {
    if (!result) return "";
    const chest = `${result.placement.chest.x} x ${result.placement.chest.y} mm`;
    const lines = ranks.map((r) => `${byTemplate.get(r.template)?.name ?? r.template}: ${noteName(r.from)}..${noteName(r.to)} (MIDI ${r.from}-${r.to})`);
    const sides = finish.sides === "velvet" ? `velvet ${finish.velvet ?? ""}`.trim() : finish.sides === "wood" ? "wood" : "black";
    const fin = `Finish: sides ${sides}, panel ${finish.panel === "wood" ? "wood" : "black"}, pipes ${finish.stain ?? "Natural"}`;
    const opts = [options.lid && "transport lid (two parts)", options.cover && "protective cover"].filter(Boolean).join(", ");
    return [`Chest ${chest}`, fin, ...(opts ? [`Options: ${opts}`] : []), ...lines, `${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves`, `Estimate ${money(result.quote.totalExcl, result.quote.currency)} excl. VAT`, `Configuration ${result.id}`].join("\n");
  }, [result, ranks, byTemplate, finish, options]);

  // [2026-12-02] 'Print image': the viewer hands us a capture function; the print page = the 3D view + the summary
  const captureRef = useRef<(() => string | null) | null>(null);
  const onCapture = useCallback((fn: () => string | null) => {
    captureRef.current = fn;
  }, []);
  function printImage() {
    const png = captureRef.current?.();
    if (!png) return;
    const w = window.open("", "_blank");
    if (!w) return;
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Decap smARTvalve chest - my configuration</title>
<style>body{font-family:Georgia,serif;color:#1a1a1a;margin:32px;max-width:900px}h1{font-size:22px;margin:0 0 4px}
.d{color:#666;font-size:13px;margin:0 0 16px}img{width:100%;border-radius:8px}pre{font:14px/1.5 Georgia,serif;white-space:pre-wrap;margin:16px 0}
.n{color:#666;font-size:12px}@media print{body{margin:0}}</style></head><body>
<h1>Decap smARTvalve chest - my configuration</h1><p class="d">${esc(date)} - decap.be</p>
<img src="${png}" alt="My chest in 3D"><pre>${esc(summary)}</pre>
<p class="n">The amount is an estimate, not a binding offer. Ask for more information about this configuration on the configurator page.</p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`);
    w.document.close();
  }

  // [2026-12-02] 'Export PDF': the same image and summary as the print page, as a one-page A4 PDF (pdfExport.ts, no library)
  const [pdfBusy, setPdfBusy] = useState(false);
  async function exportPdf() {
    const png = captureRef.current?.();
    if (!png) return;
    setPdfBusy(true);
    try {
      const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const blob = await makeConfigurationPdf({
        title: "Decap smARTvalve chest - my configuration",
        subtitle: `${date} - decap.be`,
        imagePng: png,
        lines: summary.split("\n"),
        note: "The amount is an estimate, not a binding offer. Ask for more information about this configuration on the configurator page.",
      });
      downloadBlob(blob, `decap-chest-${result?.id.slice(0, 8) ?? "configuration"}.pdf`);
    } catch (e) {
      console.error("export pdf:", e);
    } finally {
      setPdfBusy(false);
    }
  }

  async function sendEnquiry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!result) return;
    const form = new FormData(e.currentTarget);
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

  if (catalogError) {
    return <p className="rounded-2xl border border-line bg-surface p-6 text-ink-muted">{catalogError}</p>;
  }
  if (!catalog) {
    return <p className="text-ink-muted">Loading the rank library…</p>;
  }

  const pill = (active: boolean) =>
    clsx("rounded-full border px-3 py-1.5 text-sm transition", active ? "border-accent bg-accent text-accent-contrast" : "border-line text-ink hover:border-accent");
  const card = (active: boolean) => clsx("rounded-xl border p-4 text-left transition", active ? "border-accent ring-1 ring-accent" : "border-line hover:border-accent");

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      {/* left: the choices */}
      <div className="space-y-8">
        {catalog.setups && catalog.setups.length > 0 && (
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-lg font-semibold text-ink">Start</h3>
            <p className="mt-1 text-sm text-ink-muted">Open one of our standard setups and change what you like, or start from a blank page.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {catalog.setups.map((s) => (
                <button key={s.id} type="button" onClick={() => loadSetup(s)} className={card(startFrom === s.id)} aria-pressed={startFrom === s.id}>
                  <span className="block font-semibold text-ink">{s.name}</span>
                  {s.description && <span className="mt-1 block text-sm text-ink-muted">{s.description}</span>}
                  <span className="mt-2 block text-xs tabular-nums text-ink-muted">
                    {chestLabel(s.chest)} mm · {setupPipes(s)} pipes
                  </span>
                </button>
              ))}
              <button type="button" onClick={startBlank} className={card(startFrom === "blank")} aria-pressed={startFrom === "blank"}>
                <span className="block font-semibold text-ink">Blank page</span>
                <span className="mt-1 block text-sm text-ink-muted">Pick your own ranks, notes and chest size.</span>
              </button>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h3 className="font-display text-lg font-semibold text-ink">1. Configure ranks</h3>
          <p className="mt-1 text-sm text-ink-muted">A rank is one register: a row of pipes, one pipe per note.</p>
          <ul className="mt-3 space-y-1 text-sm text-ink-muted">
            <li>
              <span className="text-ink">Add</span> a rank with the buttons below, <span className="text-ink">Remove</span> it in its card.
            </li>
            <li>
              <span className="text-ink">Range:</span> set the lowest and the highest note with the two sliders.
            </li>
            <li>
              <span className="text-ink">Place pipes</span> (once your chest is shown; the 3D follows every change by itself): arrange the pipes of the rank on
              the chest in rows, shapes and your own order, and watch it in 3D.
            </li>
          </ul>
          <p className="mt-4 text-xs font-semibold tracking-wide text-ink-muted uppercase">Add a rank</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {catalog.ranks.map((r) => (
              <button key={r.template} type="button" onClick={() => addRank(r)} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink transition hover:border-accent hover:text-accent">
                + {r.name} <span className="text-ink-muted">({noteName(r.noteLow)}–{noteName(r.noteHigh)})</span>
              </button>
            ))}
          </div>
          <ul className="mt-5 space-y-4">
            {ranks.map((r, i) => {
              const cat = byTemplate.get(r.template);
              if (!cat) return null;
              const count = Math.max(0, Math.min(r.to, cat.noteHigh) - Math.max(r.from, cat.noteLow) + 1);
              return (
                <li key={i} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-ink">{cat.name}</div>
                      <div className="text-xs text-ink-muted">
                        {noteName(r.from)} – {noteName(r.to)} · {count} pipes{r.rows ? " · placed by you" : ""}
                      </div>
                    </div>
                    <div className="flex gap-3 text-sm">
                      {result?.ok && result.ranks?.[i] && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlacing(placing === i ? null : i);
                            if (placing !== i) setView("3d");
                          }}
                          className={clsx("hover:text-ink", placing === i ? "text-ink" : "text-ink-muted")}
                        >
                          {placing === i ? "Placing…" : "Place pipes"}
                        </button>
                      )}
                      <button type="button" onClick={() => removeRank(i)} className="text-ink-muted hover:text-ink">
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label className="text-xs text-ink-muted">
                      Lowest note
                      <input type="range" min={cat.noteLow} max={cat.noteHigh} value={r.from} onChange={(e) => updateRank(i, { from: Number(e.target.value) })} className="mt-1 w-full accent-[var(--page-accent)]" />
                    </label>
                    <label className="text-xs text-ink-muted">
                      Highest note
                      <input type="range" min={cat.noteLow} max={cat.noteHigh} value={r.to} onChange={(e) => updateRank(i, { to: Number(e.target.value) })} className="mt-1 w-full accent-[var(--page-accent)]" />
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h3 className="font-display text-lg font-semibold text-ink">2. Chest</h3>
          <p className="mt-1 text-sm text-ink-muted">Width x depth of the pipe panel, in millimetres.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {catalog.chestSizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setChestSize(s);
                  setUseCustom(false);
                  recalcChest({ size: s });
                }}
                className={pill(!useCustom && chestSize === s)}
              >
                {s.replace("x", " x ")}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setUseCustom(true);
                recalcChest({ x: customChest.x, y: customChest.y });
              }}
              className={pill(useCustom)}
            >
              Custom
            </button>
          </div>
          {useCustom && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs text-ink-muted">
                Width (mm)
                <input type="number" min={200} max={4000} value={customChest.x} onChange={(e) => {
                    const v = { ...customChest, x: Number(e.target.value) };
                    setCustomChest(v);
                    if (v.x >= 200) recalcChest({ x: v.x, y: v.y });
                  }} className={fieldClass} />
              </label>
              <label className="text-xs text-ink-muted">
                Depth (mm)
                <input type="number" min={200} max={2000} value={customChest.y} onChange={(e) => {
                    const v = { ...customChest, y: Number(e.target.value) };
                    setCustomChest(v);
                    if (v.y >= 200) recalcChest({ x: v.x, y: v.y });
                  }} className={fieldClass} />
              </label>
            </div>
          )}
        </section>

        {catalog.finishes && (
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-lg font-semibold text-ink">3. Finish</h3>
            <p className="mt-1 text-sm text-ink-muted">The sides of the chest, the pipe panel and the colour of the pipes.</p>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-muted">Chest sides</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["black", "wood", "velvet"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    changeFinish({ ...finish, sides: k, velvet: k === "velvet" ? (finish.velvet ?? catalog.finishes!.velvet[0]?.name) : undefined })
                  }
                  className={pill(finish.sides === k)}
                >
                  {k === "black" ? "Black" : k === "wood" ? "Wood" : "Velvet"}
                </button>
              ))}
            </div>
            {finish.sides === "velvet" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {catalog.finishes.velvet.map((c) => (
                  <button key={c.name} type="button" onClick={() => changeFinish({ ...finish, velvet: c.name })} className={pill(finish.velvet === c.name)}>
                    <span className="mr-2 inline-block h-3 w-3 rounded-full border border-line align-middle" style={{ background: c.color }} />
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-ink-muted">Pipe panel</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["black", "wood"] as const).map((k) => (
                <button key={k} type="button" onClick={() => changeFinish({ ...finish, panel: k })} className={pill(finish.panel === k)}>
                  {k === "black" ? "Black" : "Wood"}
                </button>
              ))}
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-ink-muted">Pipes</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {catalog.finishes.stains.map((c, i) => (
                <button key={c.name} type="button" onClick={() => changeFinish({ ...finish, stain: c.name })} className={pill((finish.stain ?? "Natural") === c.name)}>
                  <span
                    className="mr-2 inline-block h-3 w-3 rounded-full border border-line align-middle"
                    style={{ background: i === 0 ? ABACHI : c.color }}
                  />
                  {c.name}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h3 className="font-display text-lg font-semibold text-ink">4. Options</h3>
          <p className="mt-1 text-sm text-ink-muted">Extras for transport and protection; the estimate shows the surcharge.</p>
          <div className="mt-4 space-y-3">
            <label className="flex items-start gap-3 text-sm text-ink">
              <input type="checkbox" checked={!!options.lid} onChange={(e) => changeOptions({ ...options, lid: e.target.checked })} className="mt-1 accent-[var(--page-accent)]" />
              <span>
                <span className="font-semibold">Transport lid</span>
                <span className="block text-ink-muted">Two parts over the pipes (back about 2/3, front about 1/3), latched to the chest and to each other, with handles. Shown in the 3D with the Lid checkboxes.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm text-ink">
              <input type="checkbox" checked={!!options.cover} onChange={(e) => changeOptions({ ...options, cover: e.target.checked })} className="mt-1 accent-[var(--page-accent)]" />
              <span>
                <span className="font-semibold">Protective cover</span>
                <span className="block text-ink-muted">A soft cover over the chest, to protect the finish (recommended with velvet sides).</span>
              </span>
            </label>
          </div>
        </section>

      </div>

      {/* right: 3D, placement, warnings, estimate, request */}
      <div className="space-y-6">
        {build ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {busy && <span className="text-ink-muted">Calculating…</span>}
              {result?.photoUrl && (
                <>
                  <button type="button" onClick={() => setView("3d")} className={pill(view === "3d")}>
                    3D
                  </button>
                  <button type="button" onClick={() => setView("photo")} className={pill(view === "photo")}>
                    Photo (render)
                  </button>
                </>
              )}
              {!(result?.photoUrl && view === "photo") && (
                <>
                  {/* [2026-12-02] the lid of the flightcase: back part (~2/3, the side latches close on it) and front part */}
                  <label className="ml-auto flex items-center gap-1.5 text-ink-muted" title="Show the back part of the flightcase lid (about 2/3 of the depth). Lid height = highest pipe + 50 mm.">
                    <input type="checkbox" checked={lid.back} onChange={(e) => setLid({ ...lid, back: e.target.checked })} className="accent-[var(--page-accent)]" />
                    Lid back
                  </label>
                  <label className="flex items-center gap-1.5 text-ink-muted" title="Show the front part of the flightcase lid (about 1/3 of the depth, comes off on its own).">
                    <input type="checkbox" checked={lid.front} onChange={(e) => setLid({ ...lid, front: e.target.checked })} className="accent-[var(--page-accent)]" />
                    Lid front
                  </label>
                  <button type="button" onClick={() => setShowDesigns((v) => !v)} className={pill(showDesigns)} title="Save this design to continue later, or open a saved one">
                    My designs
                  </button>
                  <button type="button" onClick={printImage} className={pill(false)} title="Print the 3D view as you see it now, with the summary of your configuration">
                    Print image
                  </button>
                  <button type="button" onClick={exportPdf} disabled={pdfBusy} className={pill(false)} title="Save the 3D view and the summary of your configuration as a PDF">
                    {pdfBusy ? "Making PDF…" : "Export PDF"}
                  </button>
                </>
              )}
            </div>
            {error && (
              <p className="text-sm text-red-500">
                {error}{" "}
                <button type="button" onClick={() => void calculate(ranks, chestNow)} className="underline">
                  Try again
                </button>
              </p>
            )}
            {result?.photoUrl && view === "photo" ? (
              <PhotoViewer key={result.photoUrl} photoUrl={result.photoUrl} />
            ) : (
              <OrganViewer build={build} labels={labels} onlyNodes={onlyNodes} onCapture={onCapture} />
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-muted">{busy ? "Calculating…" : "Add a rank or open a setup: your chest appears here."}</span>
              <button type="button" onClick={() => setShowDesigns((v) => !v)} className={clsx(pill(showDesigns), "ml-auto")} title="Open a design you saved earlier">
                My designs
              </button>
            </div>
            {error && (
              <p className="text-sm text-red-500">
                {error}{" "}
                <button type="button" onClick={() => void calculate(ranks, chestNow)} className="underline">
                  Try again
                </button>
              </p>
            )}
            <ViewerPlaceholder />
          </div>
        )}

        {showDesigns && (
          <DesignsPanel
            choice={choice}
            canSave={!!result?.ok}
            capture={() => captureRef.current?.() ?? null}
            onLoad={loadDesign}
            onClose={() => setShowDesigns(false)}
          />
        )}

        {result && placing !== null && result.ranks?.[placing] && (
          <PlacementPanel
            rank={result.ranks[placing]}
            rows={placingRows}
            showNumbers={showNumbers}
            onToggleNumbers={setShowNumbers}
            onlyThisRank={onlyRank}
            onToggleOnly={setOnlyRank}
            onChange={(rows) => changeRows(placing, rows)}
            onClose={() => setPlacing(null)}
            busy={busy}
            info={result.warnings.filter((w) => w.startsWith(result.ranks[placing].name)).join(" ")}
          />
        )}

        {result && result.warnings.length > 0 && placing === null && (
          <ul className="space-y-1 rounded-2xl border border-line bg-surface p-4 text-sm text-ink-muted">
            {result.warnings.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        )}

        {result && (
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-lg font-semibold text-ink">5. Estimate</h3>
            <p className="mt-1 text-sm text-ink-muted">
              {result.placement.pipes} pipes · {result.placement.smv} smARTvalves · {result.placement.chests} chest with {result.placement.blowers} blower
            </p>
            <table className="mt-4 w-full text-sm tabular-nums">
              <tbody>
                {result.quote.lines.map((l, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-2 pr-2 text-ink">{l.item}</td>
                    <td className="py-2 pr-2 text-right text-ink-muted">{l.qty}</td>
                    <td className="py-2 text-right text-ink">{money(l.total, result.quote.currency)}</td>
                  </tr>
                ))}
                <tr className="border-t border-line font-semibold">
                  <td className="py-2 text-ink" colSpan={2}>
                    Total excl. VAT
                  </td>
                  <td className="py-2 text-right text-ink">{money(result.quote.totalExcl, result.quote.currency)}</td>
                </tr>
                <tr>
                  <td className="py-1 text-ink-muted" colSpan={2}>
                    VAT {result.quote.vatPct}%
                  </td>
                  <td className="py-1 text-right text-ink-muted">{money(result.quote.vat, result.quote.currency)}</td>
                </tr>
                <tr className="border-t border-line font-semibold">
                  <td className="py-2 text-ink" colSpan={2}>
                    Total incl. VAT
                  </td>
                  <td className="py-2 text-right text-ink">{money(result.quote.totalIncl, result.quote.currency)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink-muted">An estimate, not a binding offer. Decap confirms the final price with your quote.</p>
            <p className="mt-1 text-xs tabular-nums text-ink-muted">Configuration {result.id}</p>
          </section>
        )}

        {result?.ok && enquiryState !== "sent" && (
          <form onSubmit={sendEnquiry} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-lg font-semibold text-ink">6. Ask for more information about this configuration</h3>
            <input tabIndex={-1} autoComplete="off" name="website" className="hidden" />
            <label className="block text-sm text-ink">
              Name
              <input name="name" required autoComplete="name" className={fieldClass} />
            </label>
            <label className="block text-sm text-ink">
              Email
              <input name="email" type="email" required autoComplete="email" className={fieldClass} />
            </label>
            <label className="block text-sm text-ink">
              Phone
              <input name="phone" type="tel" autoComplete="tel" className={fieldClass} />
            </label>
            <label className="block text-sm text-ink">
              Message
              <textarea name="message" rows={4} className={fieldClass} placeholder="Where will the chest go, what will it play, any special wishes?" />
            </label>
            <button type="submit" disabled={enquiryState === "sending"} className="inline-flex rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-contrast transition hover:opacity-90 disabled:opacity-40">
              {enquiryState === "sending" ? "Sending…" : "Ask for more information"}
            </button>
            {enquiryState === "error" && <p className="text-sm text-red-500">Could not send your request. Please try again or mail info@decap.be.</p>}
          </form>
        )}
        {enquiryState === "sent" && (
          <div className="rounded-2xl border border-line bg-surface p-6 text-ink">
            <h3 className="font-display text-lg font-semibold">Thank you</h3>
            <p className="mt-1 text-sm text-ink-muted">
              We received your question about this configuration{enquiryNr ? ` (${enquiryNr})` : ""}. Decap will come back to you with more information.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
