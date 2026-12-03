"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { fieldClass } from "@/components/EnquiryForm";
import {
  deleteDesign,
  designFileName,
  designFromJson,
  designLink,
  designToJson,
  listDesigns,
  makeThumb,
  saveDesign,
  type Design,
  type DesignChoice,
} from "./designStore";

/**
 * [2026-12-02] 'My designs': save the configuration on screen under a name, open it again later (also the next day: the
 * list lives in this browser), download it as a file or copy a link to it, and open a file saved earlier or on another
 * device. See designStore.ts for what is stored.
 */
export function DesignsPanel({
  choice,
  canSave,
  capture,
  onLoad,
  onClose,
}: {
  /** the choice on screen (null = nothing to save yet) */
  choice: DesignChoice | null;
  canSave: boolean;
  /** the 3D view as a PNG data URL, for the thumbnail */
  capture?: () => string | null;
  onLoad: (d: Design) => void;
  onClose: () => void;
}) {
  // the panel only appears after a click (never server-rendered), so the list can be read at once
  const [designs, setDesigns] = useState<Design[]>(() => (typeof window === "undefined" ? [] : listDesigns()));
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function refresh() {
    setDesigns(listDesigns());
  }

  async function save() {
    if (!choice || !canSave) return;
    const n = name.trim() || `Design ${new Date().toLocaleDateString("en-GB")}`;
    const replaces = designs.some((d) => d.name === n);
    if (replaces && !window.confirm(`Replace the saved design "${n}"?`)) return;
    const png = capture?.() ?? null;
    const thumb = png ? await makeThumb(png) : undefined;
    const d: Design = { v: 1, name: n, savedAt: new Date().toISOString(), ...choice, thumb };
    if (saveDesign(d)) {
      setMsg(`Saved "${n}" in this browser.`);
      setName("");
      refresh();
    } else setMsg("This browser does not allow saving (private window or storage full). Download the design as a file instead.");
  }

  function download(d: Design) {
    const blob = new Blob([designToJson(d)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = designFileName(d);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function downloadCurrent() {
    if (!choice) return;
    download({ v: 1, name: name.trim() || "design", savedAt: new Date().toISOString(), ...choice });
  }

  async function copyLink(d: DesignChoice, n: string) {
    const link = designLink(d, n);
    try {
      await navigator.clipboard.writeText(link);
      setMsg("Link copied. Anyone who opens it sees this design.");
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  function openFile(f: File | undefined) {
    if (!f) return;
    f.text().then((t) => {
      const d = designFromJson(t);
      if (!d) {
        setMsg("That file is not a Decap chest design.");
        return;
      }
      setMsg("");
      onLoad(d);
    });
    if (fileRef.current) fileRef.current.value = "";
  }

  function remove(d: Design) {
    if (!window.confirm(`Delete the saved design "${d.name}"?`)) return;
    deleteDesign(d.name);
    refresh();
  }

  const small = "rounded-full border border-line px-2.5 py-1 text-xs text-ink transition hover:border-accent hover:text-accent";
  const chestText = (c: Design["chest"]) => ("size" in c ? c.size.replace("x", " x ") : `${c.x} x ${c.y}`);

  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">My designs</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Save the chest on screen to continue later. Designs are kept in this browser; download a file or copy a link to take one to
            another device or to send it to us.
          </p>
        </div>
        <button type="button" onClick={onClose} className="text-sm text-ink-muted hover:text-ink">
          Close
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 text-xs text-ink-muted">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            placeholder="e.g. Living room, 3 ranks"
            className={fieldClass}
            maxLength={60}
          />
        </label>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!canSave || !choice}
          className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast transition hover:opacity-90 disabled:opacity-40"
          title={canSave ? "Save this design in this browser" : "Show your chest first"}
        >
          Save
        </button>
        <button type="button" onClick={downloadCurrent} disabled={!choice} className={clsx(small, "py-2 disabled:opacity-40")} title="Download this design as a file">
          Download file
        </button>
        <button
          type="button"
          onClick={() => choice && void copyLink(choice, name.trim() || "design")}
          disabled={!choice}
          className={clsx(small, "py-2 disabled:opacity-40")}
          title="Copy a link that opens this design"
        >
          Copy link
        </button>
        <label className={clsx(small, "cursor-pointer py-2")} title="Open a design file saved earlier">
          Open file…
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => openFile(e.target.files?.[0])} />
        </label>
      </div>
      {msg && <p className="mt-2 text-xs text-ink-muted">{msg}</p>}

      {designs.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">No saved designs in this browser yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {designs.map((d) => (
            <li key={d.name} className="flex items-center gap-3 py-3">
              {d.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.thumb} alt="" className="h-12 w-20 flex-none rounded-md object-cover" />
              ) : (
                <div className="h-12 w-20 flex-none rounded-md bg-neutral-900" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-ink">{d.name}</div>
                <div className="text-xs tabular-nums text-ink-muted">
                  {new Date(d.savedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} ·{" "}
                  {chestText(d.chest)} mm · {d.ranks.length} rank{d.ranks.length === 1 ? "" : "s"}
                </div>
              </div>
              <div className="flex flex-none flex-wrap justify-end gap-1.5">
                <button type="button" onClick={() => onLoad(d)} className={clsx(small, "border-accent text-accent")}>
                  Open
                </button>
                <button type="button" onClick={() => download(d)} className={small} title="Download as a file">
                  File
                </button>
                <button type="button" onClick={() => void copyLink(d, d.name)} className={small} title="Copy a link to this design">
                  Link
                </button>
                <button type="button" onClick={() => remove(d)} className={clsx(small, "text-ink-muted")}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
