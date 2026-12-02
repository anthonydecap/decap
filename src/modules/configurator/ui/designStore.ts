/**
 * [2026-12-02] Saving and recalling a visitor's designs (Tony: 'a way for the customer to save his designs and continue
 * the next day'). No account and no server: the designs live in the browser (localStorage), and a design can also be
 * downloaded / opened as a small .json file or shared as a link (the design in the URL hash), so it travels to another
 * device or to Decap. Only the CHOICE is stored (ranks, note ranges, placement, chest, finish, lid), never the calculated
 * result: an old design stays valid when the catalogue or the prices change (it is calculated again when opened).
 */
import type { ChestOptions, Finish, RowSpec } from "@/modules/configurator/api";

export type DesignRank = { template: string; from: number; to: number; rows?: RowSpec[]; y?: number };
export type DesignChest = { size: string } | { x: number; y: number };
export type Design = {
  v: 1;
  name: string;
  savedAt: string; // ISO
  chest: DesignChest;
  ranks: DesignRank[];
  finish: Finish;
  lid?: { back: boolean; front: boolean };
  /** [2026-12-02] ordered options (transport lid, protective cover) */
  options?: ChestOptions;
  /** small JPEG of the 3D view when saved (data URL), for the list */
  thumb?: string;
};
/** What a design holds apart from name/date/thumb: what the configurator needs to show it again. */
export type DesignChoice = Pick<Design, "chest" | "ranks" | "finish" | "lid" | "options">;

const KEY = "decap.configurator.designs.v1";
const MAX = 40;
export const LINK_PARAM = "design";

function read(): Design[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) ? list.filter(isDesign) : [];
  } catch {
    return [];
  }
}

function write(list: Design[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    // full or blocked storage: drop the thumbnails and try once more
    try {
      window.localStorage.setItem(KEY, JSON.stringify(list.map((d) => ({ ...d, thumb: undefined }))));
      return true;
    } catch {
      return false;
    }
  }
}

function isRank(r: unknown): r is DesignRank {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  return typeof o.template === "string" && typeof o.from === "number" && typeof o.to === "number";
}

function isChest(c: unknown): c is DesignChest {
  if (!c || typeof c !== "object") return false;
  const o = c as Record<string, unknown>;
  return typeof o.size === "string" || (typeof o.x === "number" && typeof o.y === "number");
}

/** A design as this module writes it (also for a file or a link somebody else made): the shape is checked, not trusted. */
export function isDesign(d: unknown): d is Design {
  if (!d || typeof d !== "object") return false;
  const o = d as Record<string, unknown>;
  if (o.v !== 1 || typeof o.name !== "string" || typeof o.savedAt !== "string") return false;
  if (!isChest(o.chest) || !Array.isArray(o.ranks) || !o.ranks.every(isRank)) return false;
  const f = o.finish as Record<string, unknown> | undefined;
  return !!f && typeof f === "object" && typeof f.sides === "string" && typeof f.panel === "string";
}

export function listDesigns(): Design[] {
  return read().sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

/** Saves (a design with the same name replaces the old one). Returns false when the browser refuses to store it. */
export function saveDesign(d: Design): boolean {
  const list = read().filter((x) => x.name !== d.name);
  list.unshift(d);
  return write(list.slice(0, MAX));
}

export function deleteDesign(name: string) {
  write(read().filter((x) => x.name !== name));
}

export function renameDesign(oldName: string, newName: string): boolean {
  const list = read();
  if (list.some((x) => x.name === newName)) return false;
  const d = list.find((x) => x.name === oldName);
  if (!d) return false;
  d.name = newName;
  return write(list);
}

// ---------- file
export function designFileName(d: Design) {
  const safe = d.name.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") || "design";
  return `decap-chest-${safe}.json`;
}

export function designToJson(d: Design): string {
  // the thumbnail stays in the browser; the file is the choice
  const { thumb: _thumb, ...rest } = d;
  void _thumb;
  return JSON.stringify(rest, null, 2);
}

export function designFromJson(text: string): Design | null {
  try {
    const d = JSON.parse(text) as unknown;
    return isDesign(d) ? d : null;
  } catch {
    return null;
  }
}

// ---------- link: the choice as base64url JSON in the URL hash (#design=...), a few hundred bytes
function toBase64Url(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function designLink(choice: DesignChoice, name: string): string {
  const d: Design = { v: 1, name, savedAt: new Date().toISOString(), ...choice };
  const url = new URL(window.location.href);
  url.hash = `${LINK_PARAM}=${toBase64Url(designToJson(d))}`;
  return url.toString();
}

/** The design in the current URL hash, if any (removed from the hash once read). */
export function designFromLocation(): Design | null {
  try {
    const h = window.location.hash.replace(/^#/, "");
    const m = new URLSearchParams(h).get(LINK_PARAM);
    if (!m) return null;
    const d = designFromJson(fromBase64Url(m));
    if (d) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return d;
  } catch {
    return null;
  }
}

/** A small JPEG from a PNG data URL (the 3D capture), for the list of designs. */
export function makeThumb(png: string, width = 240): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        const h = Math.max(1, Math.round((img.height / Math.max(1, img.width)) * width));
        c.width = width;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(undefined);
        ctx.fillStyle = "#0b0b0b";
        ctx.fillRect(0, 0, width, h);
        ctx.drawImage(img, 0, 0, width, h);
        resolve(c.toDataURL("image/jpeg", 0.7));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = png;
  });
}
