"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { DownloadSimple, FolderOpen, LinkSimple, Trash, X } from "@phosphor-icons/react";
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
} from "@/modules/configurator/ui/designStore";
import { focusRing } from "./panels";
import type { Configurator } from "./useConfigurator";

/**
 * My designs (website UI): save the chest on screen under a name to continue later, open a saved one, take one along as
 * a file or a link. Storage, files and links are Tony's design store (src/modules/configurator/ui/designStore.ts), so a
 * design saved here opens in his configurator and the other way round. Designs live in this browser; nothing goes to a
 * server.
 */
export function DesignsIsland({ c, onClose, className }: { c: Configurator; onClose: () => void; className?: string }) {
  // the island only appears after a click (never server-rendered), so the list can be read at once
  const [designs, setDesigns] = useState<Design[]>(() => (typeof window === "undefined" ? [] : listDesigns()));
  const [name, setName] = useState(c.designName ?? "");
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const canSave = !!(c.choice && c.result?.ok);

  async function save() {
    if (!c.choice || !canSave) return;
    const n = name.trim() || `Design ${new Date().toLocaleDateString("en-GB")}`;
    if (designs.some((d) => d.name === n) && !window.confirm(`Replace the saved design "${n}"?`)) return;
    const png = c.captureView();
    const thumb = png ? await makeThumb(png) : undefined;
    if (saveDesign({ v: 1, name: n, savedAt: new Date().toISOString(), ...c.choice, thumb })) {
      setMsg(`Saved "${n}" in this browser.`);
      setDesigns(listDesigns());
    } else setMsg("This browser does not allow saving (a private window, or storage is full). Download the design as a file instead.");
  }

  function download(d: Design) {
    const url = URL.createObjectURL(new Blob([designToJson(d)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = designFileName(d);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg(`Downloaded "${d.name}".`);
  }

  async function copyLink(d: Design) {
    const { name: n, chest, ranks, finish, lid, options } = d;
    const link = designLink({ chest, ranks, finish, lid, options }, n);
    try {
      await navigator.clipboard.writeText(link);
      setMsg("Link copied. Whoever opens it sees this design.");
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  function openFile(f: File | undefined) {
    if (!f) return;
    void f.text().then((t) => {
      const d = designFromJson(t);
      if (!d) return setMsg("That file is not a Decap chest design.");
      c.loadDesign(d);
      onClose();
    });
    if (fileRef.current) fileRef.current.value = "";
  }

  function remove(d: Design) {
    if (!window.confirm(`Delete the saved design "${d.name}"?`)) return;
    deleteDesign(d.name);
    setDesigns(listDesigns());
    setMsg(`Deleted "${d.name}".`);
  }

  const iconButton = clsx("grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-page hover:text-ink", focusRing);
  const chestText = (ch: Design["chest"]) => ("size" in ch ? ch.size.replace("x", " x ") : `${ch.x} x ${ch.y}`);

  return (
    <section aria-label="My designs" className={className}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h3 className="text-base font-semibold text-ink">My designs</h3>
          <p className="mt-1 text-sm text-ink-muted">Save this chest to continue later. Designs stay in this browser; a file or a link takes one elsewhere.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close My designs" className={iconButton}>
          <X size={18} aria-hidden />
        </button>
      </div>

      <form
        className="flex items-end gap-2 px-5 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="min-w-0 flex-1 text-sm font-medium text-ink">
          Design name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Living room, 3 ranks" maxLength={60} className={clsx(fieldClass, "mt-2 py-2.5")} />
        </label>
        <button
          type="submit"
          disabled={!canSave}
          title={canSave ? "Save this design in this browser" : "Your chest appears first"}
          className={clsx("inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full bg-ink px-5 text-sm font-semibold text-page transition hover:opacity-90 disabled:opacity-40", focusRing)}
        >
          Save
        </button>
      </form>

      <p aria-live="polite" className={clsx("px-5 text-sm text-ink-muted", msg && "pt-2")}>
        {msg}
      </p>

      <div className="mt-4 border-t border-line">
        {designs.length === 0 ? (
          <p className="px-5 py-5 text-sm text-ink-muted">No saved designs in this browser yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {designs.map((d) => (
              <li key={d.name} className="flex items-center gap-3 px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    c.loadDesign(d);
                    onClose();
                  }}
                  className={clsx("flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-page", focusRing)}
                  title={`Open "${d.name}"`}
                >
                  {d.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.thumb} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="h-11 w-16 shrink-0 rounded-lg bg-page" />
                  )}
                  <span className="min-w-0">
                    <span className="line-clamp-2 block font-semibold break-words text-ink">{d.name}</span>
                    <span className="block truncate text-sm text-ink-muted">
                      {chestText(d.chest)} mm, {d.ranks.length} rank{d.ranks.length === 1 ? "" : "s"},{" "}
                      {new Date(d.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </span>
                </button>
                <button type="button" onClick={() => download(d)} aria-label={`Download "${d.name}" as a file`} title="Download as a file" className={iconButton}>
                  <DownloadSimple size={18} aria-hidden />
                </button>
                <button type="button" onClick={() => void copyLink(d)} aria-label={`Copy a link to "${d.name}"`} title="Copy a link" className={iconButton}>
                  <LinkSimple size={18} aria-hidden />
                </button>
                <button type="button" onClick={() => remove(d)} aria-label={`Delete "${d.name}"`} title="Delete" className={iconButton}>
                  <Trash size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-line p-3">
        <label className={clsx("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium text-ink transition-colors hover:bg-page", "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink")}>
          <FolderOpen size={18} aria-hidden />
          Open a design file
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
        </label>
      </div>
    </section>
  );
}
