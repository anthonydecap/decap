"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { fieldClass } from "@/components/EnquiryForm";
import type { Catalog, CatalogRank, ConfigureResponse, RowSpec } from "@/modules/configurator/api";
import type { ViewerLabel } from "./OrganViewer";
import { PlacementPanel } from "./PlacementPanel";

/**
 * The smARTvalve chest configurator: pick ranks from the library and a note range per rank, a chest size, see the
 * 3D and a price estimate, place the pipes of a rank (rows, shapes, order) and ask for more information. All
 * calculation happens in the Decap configurator API (Delphi), via the route handlers under /api/configurator; this
 * component only shows and collects.
 */

const OrganViewer = dynamic(() => import("./OrganViewer"), { ssr: false, loading: () => <ViewerPlaceholder /> });

type RankChoice = { template: string; from: number; to: number; rows?: RowSpec[] };
type Result = Omit<ConfigureResponse, "glbUrl" | "photoUrl"> & { modelUrl?: string; photoUrl?: string };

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
  const [view, setView] = useState<"photo" | "3d">("photo"); // the photo-realistic render is the main picture; 3D for turning and placing
  const [photoState, setPhotoState] = useState<"loading" | "ok" | "error">("loading");
  const [enquiryState, setEnquiryState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [enquiryNr, setEnquiryNr] = useState("");
  const liveTimer = useRef<number | null>(null);
  const lastBody = useRef("");

  useEffect(() => {
    fetch("/api/configurator/catalog")
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "The configurator is not available right now.");
        return (await r.json()) as Catalog;
      })
      .then((c) => {
        setCatalog(c);
        setChestSize(c.chestSizes[Math.min(3, c.chestSizes.length - 1)] ?? "");
      })
      .catch((e: Error) => setCatalogError(e.message));
  }, []);

  const byTemplate = useMemo(() => {
    const m = new Map<string, CatalogRank>();
    catalog?.ranks.forEach((r) => m.set(r.template, r));
    return m;
  }, [catalog]);

  const buildBody = useCallback(
    (rs: RankChoice[]) => ({
      chest: useCustom ? { x: customChest.x, y: customChest.y } : { size: chestSize },
      ranks: rs.map((r) => ({
        template: r.template,
        from: Math.min(r.from, r.to),
        to: Math.max(r.from, r.to),
        ...(r.rows && r.rows.length > 0 ? { placement: { rows: r.rows } } : {}),
      })),
    }),
    [useCustom, customChest, chestSize],
  );

  const calculate = useCallback(
    async (rs: RankChoice[]) => {
      if (rs.length === 0) return;
      const body = JSON.stringify(buildBody(rs));
      lastBody.current = body;
      setBusy(true);
      setError("");
      try {
        const res = await fetch("/api/configurator/configure", { method: "POST", headers: { "content-type": "application/json" }, body });
        const data = (await res.json()) as Result & { error?: string };
        if (!res.ok) throw new Error(data.error ?? "The configurator could not calculate this chest.");
        if (lastBody.current === body) {
          setResult(data); // a newer request may already be on its way
          setPhotoState("loading");
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        if (lastBody.current === body) setBusy(false);
      }
    },
    [buildBody],
  );

  /** A placement change: place again at once (short debounce so typing in a number field does not fire per keystroke). */
  const liveCalculate = useCallback(
    (rs: RankChoice[]) => {
      if (liveTimer.current) window.clearTimeout(liveTimer.current);
      liveTimer.current = window.setTimeout(() => void calculate(rs), 250);
    },
    [calculate],
  );

  function addRank(r: CatalogRank) {
    setRanks((xs) => [...xs, { template: r.template, from: r.noteLow, to: r.noteHigh }]);
    setResult(null);
    setPlacing(null);
  }
  function updateRank(i: number, patch: Partial<RankChoice>) {
    setRanks((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch, rows: undefined } : x)));
    setResult(null);
    setPlacing(null);
  }
  function removeRank(i: number) {
    setRanks((xs) => xs.filter((_, k) => k !== i));
    setResult(null);
    setPlacing(null);
  }
  function changeRows(i: number, rows: RowSpec[]) {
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

  const labels: ViewerLabel[] = useMemo(() => {
    if (!result?.ranks) return [];
    const out: ViewerLabel[] = [];
    result.ranks.forEach((rk, i) => {
      const tallest = rk.pipes.reduce<(typeof rk.pipes)[number] | null>((a, p) => (a === null || p.top > a.top ? p : a), null);
      if (tallest && placing === null) out.push({ text: rk.name, x: tallest.x, y: tallest.top, z: tallest.z, accent: true });
      if (placing === i && showNumbers) rk.pipes.forEach((p) => out.push({ text: String(p.nr), x: p.x, y: p.top, z: p.z }));
    });
    return out;
  }, [result, placing, showNumbers]);

  const summary = useMemo(() => {
    if (!result) return "";
    const chest = `${result.placement.chest.x} x ${result.placement.chest.y} mm`;
    const lines = ranks.map((r) => `${byTemplate.get(r.template)?.name ?? r.template}: ${noteName(r.from)}..${noteName(r.to)} (MIDI ${r.from}-${r.to})`);
    return [`Chest ${chest}`, ...lines, `${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves`, `Estimate ${money(result.quote.totalExcl, result.quote.currency)} excl. VAT`, `Configuration ${result.id}`].join("\n");
  }, [result, ranks, byTemplate]);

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

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      {/* left: the choices */}
      <div className="space-y-8">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h3 className="font-display text-lg font-semibold text-ink">1. Ranks</h3>
          <p className="mt-1 text-sm text-ink-muted">Add a rank from the library and choose which notes you want.</p>
          <div className="mt-4 flex flex-wrap gap-2">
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
                  setResult(null);
                  setPlacing(null);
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
                setResult(null);
                setPlacing(null);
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
                <input type="number" min={200} max={4000} value={customChest.x} onChange={(e) => setCustomChest((c) => ({ ...c, x: Number(e.target.value) }))} className={fieldClass} />
              </label>
              <label className="text-xs text-ink-muted">
                Depth (mm)
                <input type="number" min={200} max={2000} value={customChest.y} onChange={(e) => setCustomChest((c) => ({ ...c, y: Number(e.target.value) }))} className={fieldClass} />
              </label>
            </div>
          )}
        </section>

        <button
          type="button"
          disabled={busy || ranks.length === 0}
          onClick={() => {
            setEnquiryState("idle");
            void calculate(ranks);
          }}
          className="inline-flex rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-contrast transition hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Calculating…" : "Show my chest"}
        </button>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>

      {/* right: 3D, placement, warnings, estimate, request */}
      <div className="space-y-6">
        {result?.modelUrl ? (
          <div className="space-y-2">
            {result.photoUrl && (
              <div className="flex gap-2 text-sm">
                <button type="button" onClick={() => setView("photo")} className={pill(view === "photo")}>
                  Photo
                </button>
                <button type="button" onClick={() => setView("3d")} className={pill(view === "3d")}>
                  3D (turn, place pipes)
                </button>
              </div>
            )}
            {result.photoUrl && view === "photo" ? (
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-neutral-900">
                {/* key = url: a new configuration starts a new load (and a new "rendering" state); a plain img: private, uncacheable render */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={result.photoUrl}
                  src={result.photoUrl}
                  alt="Photo-realistic render of your chest"
                  className={clsx("h-full w-full object-cover transition-opacity duration-500", photoState === "ok" ? "opacity-100" : "opacity-0")}
                  onLoadStart={() => setPhotoState("loading")}
                  onLoad={() => setPhotoState("ok")}
                  onError={() => setPhotoState("error")}
                />
                {photoState !== "ok" && (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
                    {photoState === "error" ? "The photo could not be rendered right now; use the 3D view." : "Rendering your photo… (a few seconds)"}
                  </div>
                )}
              </div>
            ) : (
              <OrganViewer url={result.modelUrl} labels={labels} chest={result.placement.chest} />
            )}
          </div>
        ) : (
          <ViewerPlaceholder />
        )}

        {result && placing !== null && result.ranks?.[placing] && (
          <PlacementPanel
            rank={result.ranks[placing]}
            rows={placingRows}
            showNumbers={showNumbers}
            onToggleNumbers={setShowNumbers}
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
            <h3 className="font-display text-lg font-semibold text-ink">3. Estimate</h3>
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
          </section>
        )}

        {result?.ok && enquiryState !== "sent" && (
          <form onSubmit={sendEnquiry} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-lg font-semibold text-ink">4. Ask for more information about this configuration</h3>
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
