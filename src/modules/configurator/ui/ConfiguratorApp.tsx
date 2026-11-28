"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { fieldClass } from "@/components/EnquiryForm";
import type { Catalog, CatalogRank, ConfigureResponse } from "@/modules/configurator/api";

/**
 * The smARTvalve chest configurator: pick ranks from the library and a note range per rank, a chest size, see the
 * 3D and a price estimate, and ask for a quote. All calculation happens in the Decap configurator API (Delphi), via
 * the route handlers under /api/configurator; this component only shows and collects.
 */

const OrganViewer = dynamic(() => import("./OrganViewer"), { ssr: false, loading: () => <ViewerPlaceholder /> });

type RankChoice = { template: string; from: number; to: number };
type Result = Omit<ConfigureResponse, "glbUrl"> & { modelUrl?: string };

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
  const [enquiryState, setEnquiryState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [enquiryNr, setEnquiryNr] = useState("");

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

  function addRank(r: CatalogRank) {
    setRanks((xs) => [...xs, { template: r.template, from: r.noteLow, to: r.noteHigh }]);
    setResult(null);
  }
  function updateRank(i: number, patch: Partial<RankChoice>) {
    setRanks((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
    setResult(null);
  }
  function removeRank(i: number) {
    setRanks((xs) => xs.filter((_, k) => k !== i));
    setResult(null);
  }

  async function calculate() {
    setBusy(true);
    setError("");
    setEnquiryState("idle");
    try {
      const body = {
        chest: useCustom ? { x: customChest.x, y: customChest.y } : { size: chestSize },
        ranks: ranks.map((r) => ({ template: r.template, from: Math.min(r.from, r.to), to: Math.max(r.from, r.to) })),
      };
      const res = await fetch("/api/configurator/configure", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as Result & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "The configurator could not calculate this chest.");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const summary = useMemo(() => {
    if (!result) return "";
    const chest = `${result.placement.chest.x} x ${result.placement.chest.y} mm`;
    const lines = ranks.map((r) => `${byTemplate.get(r.template)?.name ?? r.template}: ${noteName(r.from)}..${noteName(r.to)} (MIDI ${r.from}-${r.to})`);
    return [`Chest ${chest}`, ...lines, `${result.placement.pipes} pipes, ${result.placement.smv} smARTvalves`, `Estimate ${money(result.quote.totalExcl, result.quote.currency)} excl. VAT`].join("\n");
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

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      {/* left: the choices */}
      <div className="space-y-8">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h3 className="font-display text-lg font-semibold text-ink">1. Ranks</h3>
          <p className="mt-1 text-sm text-ink-muted">Add a rank from the library and choose which notes you want.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {catalog.ranks.map((r) => (
              <button
                key={r.template}
                type="button"
                onClick={() => addRank(r)}
                className="rounded-full border border-line px-3 py-1.5 text-sm text-ink transition hover:border-accent hover:text-accent"
              >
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
                        {noteName(r.from)} – {noteName(r.to)} · {count} pipes
                      </div>
                    </div>
                    <button type="button" onClick={() => removeRank(i)} className="text-sm text-ink-muted hover:text-ink">
                      Remove
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label className="text-xs text-ink-muted">
                      Lowest note
                      <input
                        type="range"
                        min={cat.noteLow}
                        max={cat.noteHigh}
                        value={r.from}
                        onChange={(e) => updateRank(i, { from: Number(e.target.value) })}
                        className="mt-1 w-full accent-[var(--page-accent)]"
                      />
                    </label>
                    <label className="text-xs text-ink-muted">
                      Highest note
                      <input
                        type="range"
                        min={cat.noteLow}
                        max={cat.noteHigh}
                        value={r.to}
                        onChange={(e) => updateRank(i, { to: Number(e.target.value) })}
                        className="mt-1 w-full accent-[var(--page-accent)]"
                      />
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
                }}
                className={clsx(
                  "rounded-full border px-3 py-1.5 text-sm transition",
                  !useCustom && chestSize === s ? "border-accent bg-accent text-accent-contrast" : "border-line text-ink hover:border-accent",
                )}
              >
                {s.replace("x", " x ")}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setUseCustom(true);
                setResult(null);
              }}
              className={clsx(
                "rounded-full border px-3 py-1.5 text-sm transition",
                useCustom ? "border-accent bg-accent text-accent-contrast" : "border-line text-ink hover:border-accent",
              )}
            >
              Custom
            </button>
          </div>
          {useCustom && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs text-ink-muted">
                Width (mm)
                <input
                  type="number"
                  min={200}
                  max={4000}
                  value={customChest.x}
                  onChange={(e) => setCustomChest((c) => ({ ...c, x: Number(e.target.value) }))}
                  className={fieldClass}
                />
              </label>
              <label className="text-xs text-ink-muted">
                Depth (mm)
                <input
                  type="number"
                  min={200}
                  max={2000}
                  value={customChest.y}
                  onChange={(e) => setCustomChest((c) => ({ ...c, y: Number(e.target.value) }))}
                  className={fieldClass}
                />
              </label>
            </div>
          )}
        </section>

        <button
          type="button"
          disabled={busy || ranks.length === 0}
          onClick={calculate}
          className="inline-flex rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-contrast transition hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Calculating…" : "Show my chest"}
        </button>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>

      {/* right: 3D, warnings, estimate, request */}
      <div className="space-y-6">
        {result?.modelUrl ? <OrganViewer url={result.modelUrl} /> : <ViewerPlaceholder />}

        {result && result.warnings.length > 0 && (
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
            <button
              type="submit"
              disabled={enquiryState === "sending"}
              className="inline-flex rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-contrast transition hover:opacity-90 disabled:opacity-40"
            >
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
