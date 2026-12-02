/**
 * The chest of the configurator in 3D: pipe panel, flightcase walls with their openings, bottom, aluminium closing
 * profiles (mitred), corner profiles, and where each Adam Hall part goes. A port of u_FlightCase.FlightCaseMaten and of
 * the chest block of T3D_Engine.v3D_DrawPipes in u_3DEngine.pas (PipeCreator repo), in the same coordinates:
 * mm, X from the panel centre to the right as PipeCreator draws it (the panel spans -PnlX/2 .. PnlX/2), Y from the back
 * of the panel (0) to the front (PnlY), Z up (0 = bottom of the panel, PnlZ = top). Pure geometry, no three.js:
 * flightcase.test.ts compares it with the chest in models made by PipeCreator.
 * The parts (sizes and the raw aluminium triangles) come from data/flightcase-parts.json, made by
 * tools/configurator_flightcase_parts.py exactly as u_FlightCase.FlightCaseBeslagLaden loads them.
 *
 * [2026-12-02] THE LID (u_FlightCase, head of that unit): the cover over the pipes for transport, on top of the profile at
 * the top of the upper part (the same seam as between the lower tub and the upper part: profile on the wall, its mirror
 * upside down on the lid, the hooks at the top of the upper part and butterfly latches on the lower edge of the lid meet
 * on the middle of that pair of profiles). Walls like the chest, top plate 12, height = highest pipe + 50 mm. Ball corners
 * and corner profiles at the very top, like at the bottom. TWO PARTS: a BACK part of ~2/3 of the depth (the latch in the
 * middle of the side closes on it) and a FRONT part of ~1/3 that comes off on its own; each part has its own wall on the
 * split line. Handles at lifting height: the centre 100 mm above the lower edge of the lid. The height of a lid part's
 * fittings (Onderdeel.hoogte) is measured from the LOWER EDGE OF THE LID (the bottom of its profile's groove).
 */
import partsData from "../data/flightcase-parts.json";

export type V3 = [number, number, number];
export type ChestMat = "chest" | "bottom" | "panel" | "alu";
/** A flat quad with the side it faces (v3D_QuadUit). */
export type Quad = { mat: ChestMat; p: [V3, V3, V3, V3]; n: V3 };
/** A black part (instanced): point = o + e1*x + e2*y + e3*z with x/y/z in the part's own axes (mm). */
export type Placement = { part: BlackPart; o: V3; e1: V3; e2: V3; e3: V3 };
export type BlackPart = "Klem" | "Haak" | "Handvat" | "Hoek" | "Wiel" | "WielRem" | "Hoekstuk";

export type Chest3D = {
  quads: Quad[];
  /** aluminium triangles (profiles, corner profiles), 9 numbers each, counter-clockwise from outside */
  alu: number[];
  placements: Placement[];
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  floorZ: number;
};

/** [2026-12-02] which lid parts to draw (T3D_Engine.ToonDekselAchter / ToonDekselVoor) and the highest pipe above the
 *  top of the panel (u_Plaatsing.PijpHoogte = the 'top' the configurator API gives per pipe). */
export type LidOptions = { back: boolean; front: boolean; highestPipe: number };

type PartInfo = { min: V3; max: V3; komMin: V3; komMax: V3; triangles?: number[] };
const PARTS = partsData.parts as unknown as Record<string, PartInfo>;

// u_FlightCase constants
const HOOGTE = 250;
const HOOGTE_ONDER = 81;
const PROFIEL_RUIMTE = 9;
const WAND = 9 + 3.5;
const BODEM = 12;
const KLEM_LENGTE = 76;
const KLEM_METAAL_BREEDTE = 102;
const KLEM_STEEK = 310;
const HANDVAT_BREEDTE = 160;
const HANDVAT_HOOGTE = 107;
const HANDVAT_TUSSEN = 40;
const WIEL_IN_X = 97.5;
const WIEL_IN_Y = 85;
const PANEEL_IN_PROFIEL = 1;
const PANEEL_SPELING = 1.5;
const PROFIEL_IN_KLEM = 11;
const ONDERBAK_EXTRA_3D = 80;
const AANSLUITING_VAN_MIDDEN = 32;
// [2026-12-02] the lid
const DEKSEL_MARGE = 50;
// [2026-12-02 c] latches across the split line (Tony: at most 3 per side, 1 on top): butterfly latch on the FRONT part, hook
// on the back part, spread over the lid height with the chain
const DEKSEL_NAAD_KLEM_MAX = 3;
const DEKSEL_NAAD_MARGE_ONDER = 35;
const DEKSEL_NAAD_MARGE_BOVEN = 50;
const DEKSEL_NAAD_BOVEN_HANDVAT = 50; // [2026-12-02 d] Tony: the latch comes 5 cm above the handle
const KLEM_METAAL_HOOGTE = 64;
const DEKSEL_TOP = BODEM;
const DEKSEL_HANDVAT_HGT = 100;
const DEKSEL_RAND = 20;
const DEKSEL_VOOR_DEEL = 1 / 3;
// FlightCaseStandaard (a configurator chest always has the standard settings)
const STD = { margeL: 80, margeR: 80, tussen: 130, windX: 120, powerX: 0 };
// u_3DEngine
const PROFIEL_UIT = 1.5;

/** klemNaad/haakNaad = across the split line on a side (langs = the split, hoogte = centre of the pair above the lid's lower
 *  edge; latch = front part, hook = back part); klemNaadBoven/haakNaadBoven = flat on the top plate (zijde voor, langs = X). */
type Soort = "klem" | "haakOnder" | "haakBoven" | "wind" | "stroom" | "handvat" | "klemBoven" | "klemNaad" | "haakNaad" | "klemNaadBoven" | "haakNaadBoven";
type Zijde = "voor" | "achter" | "links" | "rechts";
/** u_FlightCase.TFcDeel: the chest (lower tub + upper part) or one of the two lid parts */
export type Deel = "kast" | "dekselAchter" | "dekselVoor";
const ZIJDEN: Zijde[] = ["voor", "achter", "links", "rechts"];
type Onderdeel = { soort: Soort; zijde: Zijde; langs: number; hoogte: number; deel: Deel };

/** KettingPosities */
export function kettingPosities(lengte: number, margeBegin: number, margeEind: number, tussen: number, onderdeelLengte: number): number[] {
  if (lengte <= 0 || onderdeelLengte <= 0) return [];
  const ketting = lengte - margeBegin - margeEind;
  if (ketting < onderdeelLengte - 1e-6) return [];
  let n = Math.trunc((ketting + tussen) / (onderdeelLengte + tussen));
  if (n < 1) n = 1;
  if (n === 1) {
    margeBegin += (ketting - onderdeelLengte) * 0.5;
    tussen = 0;
  } else {
    const nodig = n * onderdeelLengte + (n - 1) * tussen;
    if (nodig < ketting) tussen += (ketting - nodig) / (n - 1);
  }
  const res: number[] = [];
  for (let i = 0; i < n; i++) res.push(margeBegin + i * (onderdeelLengte + tussen) + onderdeelLengte / 2);
  return res;
}

/** Delphi Round: half to even */
function roundEven(v: number): number {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

export function klemAantal(lengte: number, margeL: number, margeR: number, minTussen: number, zijkant: boolean): number {
  const k = lengte - margeL - margeR;
  if (k < KLEM_LENGTE - 1e-6) return 0;
  if (zijkant) return 1;
  const n = kettingPosities(lengte, margeL, margeR, minTussen, KLEM_LENGTE).length;
  return Math.min(n, Math.max(2, roundEven(k / KLEM_STEEK)));
}

export function klemTussen(lengte: number, margeL: number, margeR: number, minTussen: number, zijkant: boolean): number {
  const n = klemAantal(lengte, margeL, margeR, minTussen, zijkant);
  const k = lengte - margeL - margeR;
  return n <= 1 ? k + 1000 : (k - n * KLEM_LENGTE) / (n - 1) - 0.01;
}

/** FlightCaseMaten. hoogstePijp = top of the highest pipe above the top of the panel (0 = no pipes); it sets the lid. */
export function flightCaseMaten(paneelX: number, paneelY: number, hoogstePijp = 0) {
  const hp = hoogstePijp > 0 ? hoogstePijp : 0;
  const topBovenPlaat = hp + DEKSEL_MARGE + DEKSEL_TOP;
  const m = {
    paneelX,
    paneelY,
    wand: WAND,
    speling: PANEEL_SPELING,
    buitenX: paneelX + 2 * (PANEEL_SPELING + WAND),
    buitenY: paneelY + 2 * (PANEEL_SPELING + WAND),
    hoogte: HOOGTE + ONDERBAK_EXTRA_3D,
    hoogteOnder: HOOGTE_ONDER + ONDERBAK_EXTRA_3D,
    profielRuimte: PROFIEL_RUIMTE,
    deelLijnOnder: HOOGTE_ONDER + ONDERBAK_EXTRA_3D,
    deelLijnBoven: HOOGTE_ONDER + ONDERBAK_EXTRA_3D + PROFIEL_RUIMTE,
    bodem: BODEM,
    // [2026-12-02] the lid (TFcDeksel)
    deksel: {
      hoogstePijp: hp,
      topBovenPlaat,
      hoogte: topBovenPlaat - PROFIEL_RUIMTE,
      // the split: ~1/3 of the depth for the front part, but the back part reaches at least past the latch in the middle of
      // the side (it closes on it) + a margin
      splits: Math.max(paneelY * (1 - DEKSEL_VOOR_DEEL), paneelY / 2 + KLEM_METAAL_BREEDTE / 2 + DEKSEL_RAND),
    },
    onderdelen: [] as Onderdeel[],
  };
  const voeg = (soort: Soort, zijde: Zijde, langs: number, hoogte: number, deel: Deel = "kast") =>
    m.onderdelen.push({ soort, zijde, langs, hoogte, deel });
  const klemmen = (zijde: Zijde, l: number, margeL: number, margeR: number, tussen: number, zijkant: boolean) => {
    for (const p of kettingPosities(l, margeL, margeR, klemTussen(l, margeL, margeR, tussen, zijkant), KLEM_LENGTE)) {
      voeg("klem", zijde, p - l / 2, m.deelLijnBoven);
      voeg("haakOnder", zijde, p - l / 2, m.deelLijnOnder);
      voeg("haakBoven", zijde, p - l / 2, m.hoogte);
    }
  };
  klemmen("voor", paneelX, STD.margeL, STD.margeR, STD.tussen, false);
  klemmen("achter", paneelX, STD.margeL, STD.margeR, STD.tussen, false);
  klemmen("links", paneelY, STD.margeL, STD.margeR, STD.tussen, true);
  klemmen("rechts", paneelY, STD.margeL, STD.margeR, STD.tussen, true);
  const hvLangs = Math.min(KLEM_METAAL_BREEDTE / 2 + HANDVAT_TUSSEN + HANDVAT_BREEDTE / 2, paneelY / 2 - HANDVAT_BREEDTE / 2 - 10);
  if (hvLangs >= KLEM_METAAL_BREEDTE / 2 + HANDVAT_BREEDTE / 2 + 5)
    for (const zij of ["links", "rechts"] as Zijde[]) {
      voeg("handvat", zij, -hvLangs, (m.deelLijnBoven + m.hoogte) / 2);
      voeg("handvat", zij, hvLangs, (m.deelLijnBoven + m.hoogte) / 2);
    }
  voeg("wind", "achter", STD.windX, HOOGTE / 2 + AANSLUITING_VAN_MIDDEN);
  voeg("stroom", "achter", STD.powerX, HOOGTE / 2 + AANSLUITING_VAN_MIDDEN);

  // ---- [2026-12-02] THE LID
  // Y (from the back of the panel) of a place 'langs' on a side: right + = towards the front, left + = towards the back
  const zijY = (zijde: Zijde, langs: number) => (zijde === "rechts" ? paneelY / 2 + langs : paneelY / 2 - langs);
  const langsVanY = (zijde: Zijde, y: number) => (zijde === "rechts" ? y - paneelY / 2 : paneelY / 2 - y);
  const deelVan = (zijde: Zijde, langs: number): Deel =>
    zijde === "voor" ? "dekselVoor" : zijde === "achter" ? "dekselAchter" : zijY(zijde, langs) < m.deksel.splits ? "dekselAchter" : "dekselVoor";
  // the latches on the lower edge of the lid: opposite every hook at the top, the metal from the middle of the pair of
  // profiles (half a profile space below the lower edge), on the part that hook falls under
  const n = m.onderdelen.length;
  for (let i = 0; i < n; i++) {
    const od = m.onderdelen[i];
    if (od.soort === "haakBoven") voeg("klemBoven", od.zijde, od.langs, -PROFIEL_RUIMTE / 2, deelVan(od.zijde, od.langs));
  }
  // does a handle (centre on langs) fit on this side of this lid part without touching a latch? latch (Z up to ~61 above the
  // lower edge) and handle (centre hvMid, 107 high) overlap in height, so they have to sit side by side
  // ([2026-12-02 c] also next to the latch/hook across the split line on that side: 66 to the front, 39 to the back, taken as 66 both ways)
  const handvatVrij = (zijde: Zijde, langs: number, deel: Deel) =>
    !m.onderdelen.some(
      (o) =>
        (o.soort === "klemBoven" && o.zijde === zijde && o.deel === deel && Math.abs(o.langs - langs) < KLEM_METAAL_BREEDTE / 2 + HANDVAT_BREEDTE / 2 + HANDVAT_TUSSEN) ||
        ((o.soort === "klemNaad" || o.soort === "haakNaad") &&
          o.zijde === zijde &&
          Math.abs(o.langs - langs) < KLEM_METAAL_HOOGTE + 2 + HANDVAT_BREEDTE / 2 + HANDVAT_TUSSEN &&
          Math.abs(o.hoogte - hvMid) < KLEM_METAAL_BREEDTE / 2 + HANDVAT_HOOGTE / 2 + 10), // [2026-12-02 d] only when they overlap in height too
    );
  // handles at lifting height; a low lid (small pipes): the handle lower, and if it does not fit: no handle
  let hvMid = DEKSEL_HANDVAT_HGT;
  if (m.deksel.hoogte < hvMid + HANDVAT_HOOGTE / 2 + 10) hvMid = m.deksel.hoogte - HANDVAT_HOOGTE / 2 - 10;
  const metGrepen = hvMid >= HANDVAT_HOOGTE / 2 + 5;
  // [2026-12-02 c] latches across the split line: on each side at most DEKSEL_NAAD_KLEM_MAX, vertical along the seam, spread
  // with the chain over the lid height (as klemAantal/klemTussen: one per KLEM_STEEK, at least 1 when there is room); on top 1
  // in the middle. Latch on the front part, hook on the back part. [2026-12-02 d] The chain starts DEKSEL_NAAD_BOVEN_HANDVAT
  // above the top of the handles (Tony: the side handles stay, the latch comes 5 cm above them).
  {
    let yVan = DEKSEL_NAAD_MARGE_ONDER;
    if (metGrepen) yVan = Math.max(yVan, hvMid + HANDVAT_HOOGTE / 2 + DEKSEL_NAAD_BOVEN_HANDVAT);
    const yTot = m.deksel.hoogte - DEKSEL_NAAD_MARGE_BOVEN;
    if (yTot - yVan >= KLEM_METAAL_BREEDTE) {
      const nk = Math.min(DEKSEL_NAAD_KLEM_MAX, Math.max(1, roundEven((yTot - yVan) / KLEM_STEEK)));
      const tussen = nk <= 1 ? yTot - yVan + 1000 : (yTot - yVan - nk * KLEM_METAAL_BREEDTE) / (nk - 1) - 0.01;
      for (const zij of ["links", "rechts"] as Zijde[])
        for (const zc of kettingPosities(m.deksel.hoogte, yVan, m.deksel.hoogte - yTot, tussen, KLEM_METAAL_BREEDTE)) {
          voeg("klemNaad", zij, langsVanY(zij, m.deksel.splits), zc, "dekselVoor");
          voeg("haakNaad", zij, langsVanY(zij, m.deksel.splits), zc, "dekselAchter");
        }
      voeg("klemNaadBoven", "voor", 0, 0, "dekselVoor");
      voeg("haakNaadBoven", "voor", 0, 0, "dekselAchter");
    }
  }
  const dekselHandvat = (zijde: Zijde, langs: number, deel: Deel) => {
    if (!handvatVrij(zijde, langs, deel)) return false;
    voeg("handvat", zijde, langs, hvMid, deel);
    return true;
  };
  // [2026-12-02 c] a handle in the middle of the front/back wall of a lid part; with a latch in the middle (wide chest), between
  // two latches, as close to the middle as possible
  const wandHandvat = (zijde: Zijde, deel: Deel) => {
    if (dekselHandvat(zijde, 0, deel)) return;
    const kl = m.onderdelen.filter((o) => o.soort === "klemBoven" && o.zijde === zijde).map((o) => o.langs).sort((a, b) => a - b);
    let beste: number | null = null;
    for (let k = 0; k + 1 < kl.length; k++) {
      const t = (kl[k] + kl[k + 1]) / 2;
      if (handvatVrij(zijde, t, deel) && (beste === null || Math.abs(t) < Math.abs(beste))) beste = t;
    }
    if (beste !== null) voeg("handvat", zijde, beste, hvMid, deel);
  };
  // [2026-12-02 d] HANDLES (Tony): each part a handle in the middle of its own front/back wall (with a latch in the middle:
  // between two latches) AND side handles where they fit: back part between the latch in the middle and the split, else behind
  // that latch; front part centred on its length (from a depth of ~600).
  if (metGrepen) {
    const y0Buiten = -(m.speling + m.wand);
    const y1Buiten = paneelY + m.speling + m.wand;
    for (const dl of ["dekselAchter", "dekselVoor"] as Deel[]) {
      let yVan: number, yTot: number;
      if (dl === "dekselAchter") {
        yVan = paneelY / 2 + KLEM_METAAL_BREEDTE / 2 + HANDVAT_TUSSEN;
        yTot = m.deksel.splits - DEKSEL_RAND;
        if (yTot - yVan < HANDVAT_BREEDTE) {
          yVan = y0Buiten + DEKSEL_RAND;
          yTot = paneelY / 2 - KLEM_METAAL_BREEDTE / 2 - HANDVAT_TUSSEN;
        }
      } else {
        yVan = m.deksel.splits + DEKSEL_RAND;
        yTot = y1Buiten - DEKSEL_RAND;
      }
      if (yTot - yVan >= HANDVAT_BREEDTE) for (const zij of ["links", "rechts"] as Zijde[]) dekselHandvat(zij, langsVanY(zij, (yVan + yTot) / 2), dl);
      wandHandvat(dl === "dekselAchter" ? "achter" : "voor", dl);
    }
  }
  return m;
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** FcStukken: A0..A1 without the cuts (from/to). */
function stukken(a0: number, a1: number, snedes: [number, number][]): [number, number][] {
  const s = [...snedes].sort((p, q) => p[0] - q[0]);
  const res: [number, number][] = [];
  let cur = a0;
  for (const [van, tot] of s) {
    if (van > cur) res.push([cur, Math.min(van, a1)]);
    cur = Math.max(cur, tot);
  }
  if (cur < a1) res.push([cur, a1]);
  return res;
}

/** The chest for a pipe panel of pnlX x pnlY x pnlZ mm. noWood = finish 'None' (no wooden walls and bottom).
 *  lid = which lid parts to draw and the highest pipe (default: no lid, as before). */
export function buildChest(pnlX: number, pnlY: number, pnlZ = 30, noWood = false, lid?: LidOptions): Chest3D {
  const quads: Quad[] = [];
  const alu: number[] = [];
  const placements: Placement[] = [];
  const quad = (mat: ChestMat, p1: V3, p2: V3, p3: V3, p4: V3, n: V3) => quads.push({ mat, p: [p1, p2, p3, p4], n });
  const rectX = (x: number, y0: number, y1: number, z0: number, z1: number, n: number, mat: ChestMat) => {
    if (y1 > y0 && z1 > z0) quad(mat, [x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], [n, 0, 0]);
  };
  const rectY = (y: number, x0: number, x1: number, z0: number, z1: number, n: number, mat: ChestMat) => {
    if (x1 > x0 && z1 > z0) quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, n, 0]);
  };
  const rectZ = (z: number, x0: number, x1: number, y0: number, y1: number, n: number, mat: ChestMat) => {
    if (x1 > x0 && y1 > y0) quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, n]);
  };
  const drawBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: ChestMat) => {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    rectZ(z0, x0, x1, y0, y1, -1, mat);
    rectZ(z1, x0, x1, y0, y1, 1, mat);
    rectY(y0, x0, x1, z0, z1, -1, mat);
    rectY(y1, x0, x1, z0, z1, 1, mat);
    rectX(x0, y0, y1, z0, z1, -1, mat);
    rectX(x1, y0, y1, z0, z1, 1, mat);
  };
  const drawBoxZonder = (
    x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
    loodrechtOpX: boolean, nTeken: number, zonderBoven: boolean, zonderOnder: boolean, mat: ChestMat,
  ) => {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    if (!zonderOnder) rectZ(z0, x0, x1, y0, y1, -1, mat);
    if (!zonderBoven) rectZ(z1, x0, x1, y0, y1, 1, mat);
    if (loodrechtOpX || nTeken > 0) rectY(y0, x0, x1, z0, z1, -1, mat);
    if (loodrechtOpX || nTeken < 0) rectY(y1, x0, x1, z0, z1, 1, mat);
    if (!loodrechtOpX || nTeken > 0) rectX(x0, y0, y1, z0, z1, -1, mat);
    if (!loodrechtOpX || nTeken < 0) rectX(x1, y0, y1, z0, z1, 1, mat);
  };
  type Gat = { left: number; top: number; right: number; bottom: number };
  /** v3D_VlakMetGaten */
  const vlakMetGaten = (loodrechtOpX: boolean, vlak: number, nTeken: number, a0: number, a1: number, z0: number, z1: number, gaten: Gat[], mat: ChestMat) => {
    const strook = (ta: number, tb: number, tz0: number, tz1: number) => {
      if (tb - ta < 0.01 || tz1 - tz0 < 0.01) return;
      if (loodrechtOpX) rectX(vlak, ta, tb, tz0, tz1, nTeken, mat);
      else rectY(vlak, ta, tb, tz0, tz1, nTeken, mat);
    };
    const clamp = (v: number) => Math.min(Math.max(v, a0), a1);
    const grens = [a0, a1];
    for (const g of gaten) grens.push(clamp(g.left), clamp(g.right));
    grens.sort((p, q) => p - q);
    for (let i = 0; i < grens.length - 1; i++) {
      const sa = grens[i];
      const sb = grens[i + 1];
      if (sb - sa < 0.01) continue;
      const m = (sa + sb) / 2;
      const iv: [number, number][] = [];
      for (const g of gaten)
        if (g.left < m && m < g.right && g.bottom > z0 && g.top < z1) iv.push([Math.max(g.top, z0), Math.min(g.bottom, z1)]);
      iv.sort((p, q) => p[0] - q[0]);
      let z = z0;
      for (const [van, tot] of iv) {
        strook(sa, sb, z, van);
        z = Math.max(z, tot);
      }
      strook(sa, sb, z, z1);
    }
  };
  /** v3D_Onderdeel for aluminium (non-instanced) triangles */
  const aluOnderdeel = (t: number[], o: V3, e1: V3, e2: V3, e3: V3) => {
    const spiegel = dot(e1, cross(e2, e3)) < 0;
    for (let i = 0; i + 8 < t.length; i += 9) {
      const p = [0, 1, 2].map((k) => add(add(add(o, mul(e1, t[i + k * 3])), mul(e2, t[i + k * 3 + 1])), mul(e3, t[i + k * 3 + 2])));
      const q = spiegel ? [p[0], p[2], p[1]] : p;
      for (const v of q) alu.push(v[0], v[1], v[2]);
    }
  };
  /** v3D_ProfielAs: the closing profile along the wall from o (outside of the wood), length l, mitred where it meets a
   *  corner; up = where the V edge points (the groove comes from the other side), along = n x up (right-handed) */
  const profielAs = (t: number[], o: V3, n: V3, up: V3, l: number, verstekBegin: boolean, verstekEind: boolean) => {
    const a = cross(n, up);
    for (let i = 0; i + 2 < t.length; i += 3) {
      const qx = t[i], qy = t[i + 1], qz = t[i + 2];
      const sb = verstekBegin ? -qy : 0;
      const se = verstekEind ? l + qy : l;
      const p = add(add(add(o, mul(a, sb + (qx / 100) * (se - sb))), mul(n, qy)), mul(up, qz));
      alu.push(p[0], p[1], p[2]);
    }
  };
  /** v3D_Profiel: idem with up = Z */
  const profiel = (t: number[], o: V3, n: V3, l: number, verstekBegin: boolean, verstekEind: boolean) =>
    profielAs(t, o, n, [0, 0, 1], l, verstekBegin, verstekEind);
  const place = (part: BlackPart, o: V3, e1: V3, e2: V3, e3: V3) => placements.push({ part, o, e1, e2, e3 });
  /** v3D_Beslag: a part in wall axes on the wall (0.3 mm in front of the wood) */
  const beslag = (part: BlackPart, b: V3, n: V3) => place(part, add(b, mul(n, 0.3)), [n[1], -n[0], 0], n, [0, 0, 1]);
  /** v3D_BeslagAs: idem with a free 'up' direction (latch across the split line of the lid) */
  const beslagAs = (part: BlackPart, b: V3, n: V3, up: V3) => place(part, add(b, mul(n, 0.3)), cross(n, up), n, up);

  const P = PARTS;
  const ox = -pnlX / 2;
  // the pipe panel
  drawBox(ox, ox + pnlX, 0, pnlY, 0, pnlZ, "panel");
  const fc = flightCaseMaten(pnlX, pnlY, lid?.highestPipe ?? 0);
  const fcW = fc.wand;
  const x0 = ox - fc.speling - fcW;
  const x1 = ox + pnlX + fc.speling + fcW;
  const y0 = -fc.speling - fcW;
  const y1 = pnlY + fc.speling + fcW;
  const z1 = pnlZ;
  const z0 = pnlZ - fc.hoogte;
  const zd1 = z0 + fc.deelLijnOnder;
  const zd2 = z0 + fc.deelLijnBoven;
  if (!noWood) drawBox(x0, x1, y0, y1, z0, z0 + fc.bodem, "bottom");
  const h0 = z0 + (fc.deelLijnOnder + fc.deelLijnBoven) / 2;
  // [2026-12-02] the seam at the top and the lid, BEFORE the parts (the hook at the top and the lid's latch sit on it):
  // zTop = the bottom of the groove of the profile at the top = so that the inner side of the profile (the points on the
  // inside, Y = lowest) lies PANEEL_IN_PROFIEL above the top of the panel; the seam = the middle of the pair of profiles
  // there; the lower edge of the lid one profile space higher; the top of the lid from the highest pipe
  const pOnder = P.ProfielOnder.triangles!;
  const pBoven = P.ProfielBoven.triangles!;
  const onderMin = P.ProfielOnder.min;
  let fcLen = -1e30;
  for (let i = 0; i + 2 < pOnder.length; i += 3) if (pOnder[i + 1] <= onderMin[1] + 0.3 && pOnder[i + 2] > fcLen) fcLen = pOnder[i + 2];
  if (fcLen < -1e29) fcLen = 0;
  const zTop = z1 + PANEEL_IN_PROFIEL - fcLen;
  const h0Top = zTop + fc.profielRuimte / 2;
  const dkZ0 = zTop + fc.profielRuimte;
  const dkZ1 = z1 + fc.deksel.topBovenPlaat;
  const deelZichtbaar = (d: Deel) => (d === "dekselAchter" ? !!lid?.back : d === "dekselVoor" ? !!lid?.front : true);
  const langsAbs = (z: Zijde, l: number) =>
    z === "voor" ? ox + pnlX / 2 + l : z === "achter" ? ox + pnlX / 2 - l : z === "rechts" ? pnlY / 2 + l : pnlY / 2 - l;
  const wandDeel = (od: Onderdeel): { part: BlackPart; zb: number } | null => {
    if (!deelZichtbaar(od.deel)) return null;
    const s = od.soort;
    if (s === "klem") return { part: "Klem", zb: h0 };
    if (s === "haakOnder") return { part: "Haak", zb: h0 };
    if (s === "haakBoven") return { part: "Haak", zb: h0Top };
    if (s === "klemBoven") return { part: "Klem", zb: h0Top };
    if (s === "handvat") return { part: "Handvat", zb: (od.deel === "kast" ? z0 : dkZ0) + od.hoogte };
    return null;
  };
  const gaten: Record<Zijde, Gat[]> = { voor: [], achter: [], links: [], rechts: [] };
  const snede: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const snedeBoven: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const bovenGat: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const naadGat: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const dekselGat: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  for (const od of fc.onderdelen) {
    const wd = wandDeel(od);
    if (!wd) continue;
    const info = P[wd.part];
    const mn = info.komMin;
    const mx = info.komMax;
    const a = langsAbs(od.zijde, od.langs);
    const zb = wd.zb;
    let fz0 = zb + mn[2] - 1;
    let fz1 = zb + mx[2] + 1;
    if (Math.abs(zb + mx[2] - zd1) < 2 || Math.abs(zb + mx[2] - z1) < 2) fz1 = zb + mx[2] + 5;
    if (Math.abs(zb + mn[2] - zd2) < 2) fz0 = zb + mn[2] - 5;
    gaten[od.zijde].push({ left: a + mn[0] - 1, top: fz0, right: a + mx[0] + 1, bottom: fz1 });
    if (!noWood) {
      const hz0 = Math.max(fz0, z0);
      const hz1 = Math.min(fz1, od.deel === "kast" ? z1 : dkZ1);
      if (hz1 > hz0) {
        if (od.zijde === "voor") rectY(y1 - fcW + 0.1, a + mn[0] - 1, a + mx[0] + 1, hz0, hz1, 1, "alu");
        else if (od.zijde === "achter") rectY(y0 + fcW - 0.1, a + mn[0] - 1, a + mx[0] + 1, hz0, hz1, -1, "alu");
        else if (od.zijde === "rechts") rectX(x1 - fcW + 0.1, a + mn[0] - 1, a + mx[0] + 1, hz0, hz1, 1, "alu");
        else rectX(x0 + fcW - 0.1, a + mn[0] - 1, a + mx[0] + 1, hz0, hz1, -1, "alu");
      }
    }
    if (od.soort === "haakBoven") bovenGat[od.zijde].push([a + mn[0] - 1, a + mx[0] + 1]);
    const vmn = info.min;
    const vmx = info.max;
    if (od.soort === "klem" || od.soort === "haakOnder") snede[od.zijde].push([a + vmn[0] + PROFIEL_IN_KLEM, a + vmx[0] - PROFIEL_IN_KLEM]);
    if (od.soort === "haakBoven") snedeBoven[od.zijde].push([a + vmn[0] + PROFIEL_IN_KLEM, a + vmx[0] - PROFIEL_IN_KLEM]);
    if (od.soort === "klem" || od.soort === "haakOnder") naadGat[od.zijde].push([a + mn[0] - 1, a + mx[0] + 1]);
    if (od.soort === "klemBoven") dekselGat[od.zijde].push([a + mn[0] - 1, a + mx[0] + 1]);
  }
  // walls of the lower tub and of the upper part, with the openings
  if (!noWood)
    for (let fi = 0; fi <= 1; fi++) {
      const wz0 = fi === 0 ? z0 + fc.bodem : zd2;
      const wz1 = fi === 0 ? zd1 : z1;
      drawBoxZonder(x0, x0 + fcW, y0, y1, wz0, wz1, true, -1, true, fi === 1, "chest");
      vlakMetGaten(true, x0, -1, y0, y1, wz0, wz1, gaten.links, "chest");
      drawBoxZonder(x1 - fcW, x1, y0, y1, wz0, wz1, true, 1, true, fi === 1, "chest");
      vlakMetGaten(true, x1, 1, y0, y1, wz0, wz1, gaten.rechts, "chest");
      drawBoxZonder(x0 + fcW, x1 - fcW, y0, y0 + fcW, wz0, wz1, false, -1, true, fi === 1, "chest");
      vlakMetGaten(false, y0, -1, x0 + fcW, x1 - fcW, wz0, wz1, gaten.achter, "chest");
      drawBoxZonder(x0 + fcW, x1 - fcW, y1 - fcW, y1, wz0, wz1, false, 1, true, fi === 1, "chest");
      vlakMetGaten(false, y1, 1, x0 + fcW, x1 - fcW, wz0, wz1, gaten.voor, "chest");
      const zz = fi === 0 ? wz1 : wz0;
      const nn = fi === 0 ? 1 : -1;
      for (const [a, b] of stukken(y0, y1, naadGat.links)) rectZ(zz, x0, x0 + fcW, a, b, nn, "chest");
      for (const [a, b] of stukken(y0, y1, naadGat.rechts)) rectZ(zz, x1 - fcW, x1, a, b, nn, "chest");
      for (const [a, b] of stukken(x0 + fcW, x1 - fcW, naadGat.achter)) rectZ(zz, a, b, y0, y0 + fcW, nn, "chest");
      for (const [a, b] of stukken(x0 + fcW, x1 - fcW, naadGat.voor)) rectZ(zz, a, b, y1 - fcW, y1, nn, "chest");
      if (fi === 1) {
        for (const [a, b] of stukken(y0, y1, bovenGat.links)) rectZ(wz1, x0, x0 + fcW, a, b, 1, "chest");
        for (const [a, b] of stukken(y0, y1, bovenGat.rechts)) rectZ(wz1, x1 - fcW, x1, a, b, 1, "chest");
        for (const [a, b] of stukken(x0 + fcW, x1 - fcW, bovenGat.achter)) rectZ(wz1, a, b, y0, y0 + fcW, 1, "chest");
        for (const [a, b] of stukken(x0 + fcW, x1 - fcW, bovenGat.voor)) rectZ(wz1, a, b, y1 - fcW, y1, 1, "chest");
      }
    }
  // the closing profile on the seam (lower + upper half) and at the top, mitred in the corners
  const langsWand = (z: Zijde, van: number, tot: number, a0: number, a1: number): { b: V3; n: V3; vb: boolean; ve: boolean } => {
    const laag = van <= a0 + 0.01;
    const hoog = tot >= a1 - 0.01;
    if (z === "voor") return { b: [van, y1, 0], n: [0, 1, 0], vb: laag, ve: hoog };
    if (z === "achter") return { b: [tot, y0, 0], n: [0, -1, 0], vb: hoog, ve: laag };
    if (z === "rechts") return { b: [x1, tot, 0], n: [1, 0, 0], vb: hoog, ve: laag };
    return { b: [x0, van, 0], n: [-1, 0, 0], vb: laag, ve: hoog };
  };
  for (const z of ZIJDEN) {
    const [a0, a1] = z === "links" || z === "rechts" ? [y0, y1] : [x0, x1];
    for (const [van, tot] of stukken(a0, a1, snede[z])) {
      const w = langsWand(z, van, tot, a0, a1);
      profiel(pOnder, [w.b[0], w.b[1], zd1], w.n, tot - van, w.vb, w.ve);
      profiel(pBoven, [w.b[0], w.b[1], zd2], w.n, tot - van, w.vb, w.ve);
    }
  }
  // the profile at the top: the inner side 1 mm above the top of the panel
  for (const z of ZIJDEN) {
    const [a0, a1] = z === "links" || z === "rechts" ? [y0, y1] : [x0, x1];
    for (const [van, tot] of stukken(a0, a1, snedeBoven[z])) {
      const w = langsWand(z, van, tot, a0, a1);
      profiel(pOnder, [w.b[0], w.b[1], zTop], w.n, tot - van, w.vb, w.ve);
    }
  }
  // the black parts on the walls: latch + hook on the seam, hook for the lid at the top (+ the lid's latch), handles
  for (const od of fc.onderdelen) {
    const wd = wandDeel(od);
    if (!wd) continue;
    const a = langsAbs(od.zijde, od.langs);
    const bn: [V3, V3] =
      od.zijde === "voor" ? [[a, y1, wd.zb], [0, 1, 0]] :
      od.zijde === "achter" ? [[a, y0, wd.zb], [0, -1, 0]] :
      od.zijde === "rechts" ? [[x1, a, wd.zb], [1, 0, 0]] : [[x0, a, wd.zb], [-1, 0, 0]];
    beslag(wd.part, bn[0], bn[1]);
  }
  // ball corners on the 4 lower corners
  for (let sx = 0; sx <= 1; sx++)
    for (let sy = 0; sy <= 1; sy++)
      place("Hoek", [sx === 0 ? x0 - 1.6 : x1 + 1.6, sy === 0 ? y0 - 1.6 : y1 + 1.6, z0 - 1.6], [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, -1]);
  // corner profile around the lower edge
  const hp = P.Hoekprofiel.triangles!;
  let len = x1 - x0;
  aluOnderdeel(hp, [x0, y1, z0], [0, 1, 0], [0, 0, -1], [len / 100, 0, 0]);
  aluOnderdeel(hp, [x0, y0, z0], [0, -1, 0], [0, 0, -1], [len / 100, 0, 0]);
  len = y1 - y0;
  aluOnderdeel(hp, [x1, y0, z0], [1, 0, 0], [0, 0, -1], [0, len / 100, 0]);
  aluOnderdeel(hp, [x0, y0, z0], [-1, 0, 0], [0, 0, -1], [0, len / 100, 0]);
  // vertical corner profiles: between the profile at the top and the one on the seam, and between the seam and the ball corner
  for (let fi = 0; fi <= 1; fi++) {
    const hz0 = fi === 1 ? zd2 + P.ProfielBoven.max[2] : z0 - P.Hoekprofiel.min[1];
    const hz1 = fi === 1 ? zTop + P.ProfielOnder.min[2] : zd1 + P.ProfielOnder.min[2];
    if (hz1 - hz0 < 1) continue;
    for (let sx = 0; sx <= 1; sx++)
      for (let sy = 0; sy <= 1; sy++)
        aluOnderdeel(hp, [sx === 0 ? x0 : x1, sy === 0 ? y0 : y1, hz0], [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, (hz1 - hz0) / 100]);
  }
  // corner pieces, 3 per corner: at the top (from the seam with the lid downwards, [2026-12-02]), and on the seam one up and
  // one down
  const hs = P.Hoekstuk;
  for (let fi = 0; fi <= 2; fi++) {
    const hz0 = fi === 0 ? h0Top - 0.5 - hs.max[2] : fi === 1 ? h0 + 0.5 - hs.min[2] : h0 - 0.5 - hs.max[2];
    for (let sx = 0; sx <= 1; sx++)
      for (let sy = 0; sy <= 1; sy++)
        place(
          "Hoekstuk",
          [sx === 0 ? x0 - PROFIEL_UIT - 0.1 : x1 + PROFIEL_UIT + 0.1, sy === 0 ? y0 - PROFIEL_UIT - 0.1 : y1 + PROFIEL_UIT + 0.1, hz0],
          [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, 1],
        );
  }
  // 4 castors: in front 2 with brake, at the back 2 without
  let floorZ = z0;
  for (let sy = 0; sy <= 1; sy++) {
    const part: BlackPart = sy === 1 ? "WielRem" : "Wiel";
    floorZ = Math.min(floorZ, z0 - 0.3 + P[part].min[2]);
    for (let sx = 0; sx <= 1; sx++)
      place(part, [sx === 0 ? x0 + WIEL_IN_X : x1 - WIEL_IN_X, sy === 0 ? y0 + WIEL_IN_Y : y1 - WIEL_IN_Y, z0 - 0.3], [2 * sx - 1, 0, 0], [0, 2 * sx - 1, 0], [0, 0, 1]);
  }

  // ---- [2026-12-02] THE LID (T3D_Engine.v3D_DrawAll3DPipes, block 'HET DEKSEL'): per shown part walls from the lower edge
  // dkZ0, top plate 12 in the finish of the walls, top dkZ1 = highest pipe + 50 + 12. The lower edge is open where the cup of
  // its latch sits (dekselGat), the outside gets the same openings as the chest (gaten, filtered on height). Profile upside
  // down on the lower edge (mitred only on a real corner, cut at a latch), a corner piece up from the seam, vertical corner
  // profiles up to the corner profile along the top edges, ball corners on the two top corners of the part.
  // [2026-12-02 b] The parts are OPEN on the split line (no wall there: with the front part off you see the pipes in the back
  // part) and around that open side runs the closing profile as on the seam: the back part the 'onder' profile (V edge to the
  // front), the front part its counterpart 'boven', each over the ends of its side walls (vertical) and over the edge of its
  // top plate; they meet on the split line, the wood of each part stops half a profile space before it.
  // [2026-12-02 c] LATCHES ACROSS THE SPLIT LINE (Tony: butterfly latch on the front part, hook on the back part): on the sides
  // vertical along the seam (latch 'up' = +Y, to the front), on top flat with n up. As on the seam lower tub / upper part: the
  // cup sinks into the wood (opening in the outside of the side wall of each part, with a black back wall) and the profile
  // around the open side is cut over the width of the plate minus PROFIEL_IN_KLEM. No opening on top (plate 12, cup 12.35:
  // it pokes through 0.35 mm inside, invisible).
  const naadSnede: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const naadSnedeTop: [number, number][] = [];
  const yn = fc.deksel.splits;
  const seamPart = (s: Soort): BlackPart => (s === "klemNaad" || s === "klemNaadBoven" ? "Klem" : "Haak");
  const isSeam = (s: Soort) => s === "klemNaad" || s === "haakNaad" || s === "klemNaadBoven" || s === "haakNaadBoven";
  for (const od of fc.onderdelen) {
    if (!isSeam(od.soort) || !deelZichtbaar(od.deel)) continue;
    const info = P[seamPart(od.soort)];
    const mn = info.komMin, mx = info.komMax, vmn = info.min, vmx = info.max; // X = along the seam, Z = away from the seam (latch +, hook -)
    if (od.soort === "klemNaad" || od.soort === "haakNaad") {
      const zc = dkZ0 + od.hoogte;
      gaten[od.zijde].push({ left: yn + mn[2] - 1, top: zc + mn[0] - 1, right: yn + mx[2] + 1, bottom: zc + mx[0] + 1 });
      naadSnede[od.zijde].push([zc + vmn[0] + PROFIEL_IN_KLEM, zc + vmx[0] - PROFIEL_IN_KLEM]);
    } else {
      const xc = langsAbs("voor", od.langs);
      naadSnedeTop.push([xc + vmn[0] + PROFIEL_IN_KLEM, xc + vmx[0] - PROFIEL_IN_KLEM]);
    }
  }
  let zTopAll = z1;
  for (const dl of ["dekselAchter", "dekselVoor"] as Deel[]) {
    if (!deelZichtbaar(dl)) continue;
    zTopAll = dkZ1;
    const dkY0 = dl === "dekselAchter" ? y0 : fc.deksel.splits + fc.profielRuimte / 2;
    const dkY1 = dl === "dekselAchter" ? fc.deksel.splits - fc.profielRuimte / 2 : y1;
    const sy = dl === "dekselAchter" ? 0 : 1; // the real corners of this part: back (y0) or front (y1)
    const dkZw = dkZ1 - DEKSEL_TOP; // top of the walls = bottom of the top plate
    if (!noWood) {
      drawBox(x0, x1, dkY0, dkY1, dkZw, dkZ1, "chest"); // the top plate
      // the side walls without top (plate) and bottom face (in pieces, below); the outside with the openings; the ends on the
      // split line are closed faces (the wood shows there, under the profile)
      drawBoxZonder(x0, x0 + fcW, dkY0, dkY1, dkZ0, dkZw, true, -1, true, true, "chest");
      vlakMetGaten(true, x0, -1, dkY0, dkY1, dkZ0, dkZw, gaten.links, "chest");
      drawBoxZonder(x1 - fcW, x1, dkY0, dkY1, dkZ0, dkZw, true, 1, true, true, "chest");
      vlakMetGaten(true, x1, 1, dkY0, dkY1, dkZ0, dkZw, gaten.rechts, "chest");
      // only the outer wall of this part (back / front); no wall on the split line
      if (dl === "dekselAchter") {
        drawBoxZonder(x0 + fcW, x1 - fcW, dkY0, dkY0 + fcW, dkZ0, dkZw, false, -1, true, true, "chest");
        vlakMetGaten(false, dkY0, -1, x0 + fcW, x1 - fcW, dkZ0, dkZw, gaten.achter, "chest");
      } else {
        drawBoxZonder(x0 + fcW, x1 - fcW, dkY1 - fcW, dkY1, dkZ0, dkZw, false, 1, true, true, "chest");
        vlakMetGaten(false, dkY1, 1, x0 + fcW, x1 - fcW, dkZ0, dkZw, gaten.voor, "chest");
      }
      // the lower edge (bottom face of the walls), open where the cup of a latch sits
      for (const [a, b] of stukken(dkY0, dkY1, dekselGat.links)) rectZ(dkZ0, x0, x0 + fcW, a, b, -1, "chest");
      for (const [a, b] of stukken(dkY0, dkY1, dekselGat.rechts)) rectZ(dkZ0, x1 - fcW, x1, a, b, -1, "chest");
      if (dl === "dekselAchter") for (const [a, b] of stukken(x0 + fcW, x1 - fcW, dekselGat.achter)) rectZ(dkZ0, a, b, dkY0, dkY0 + fcW, -1, "chest");
      else for (const [a, b] of stukken(x0 + fcW, x1 - fcW, dekselGat.voor)) rectZ(dkZ0, a, b, dkY1 - fcW, dkY1, -1, "chest");
      // [2026-12-02 c] black back wall behind the opening of a latch/hook across the split line (within the wood of this part)
      for (const od of fc.onderdelen) {
        if ((od.soort !== "klemNaad" && od.soort !== "haakNaad") || od.deel !== dl) continue;
        const info = P[seamPart(od.soort)];
        const zc = dkZ0 + od.hoogte;
        const a0 = Math.max(yn + info.komMin[2] - 1, dkY0);
        const a1 = Math.min(yn + info.komMax[2] + 1, dkY1);
        if (a1 > a0) {
          if (od.zijde === "rechts") rectX(x1 - fcW + 0.1, a0, a1, zc + info.komMin[0] - 1, zc + info.komMax[0] + 1, 1, "alu");
          else rectX(x0 + fcW - 0.1, a0, a1, zc + info.komMin[0] - 1, zc + info.komMax[0] + 1, -1, "alu");
        }
      }
    }
    // [2026-12-02 c] the latches/hooks across the split line of this part: side with up = +Y, on top with n up
    for (const od of fc.onderdelen) {
      if (!isSeam(od.soort) || od.deel !== dl) continue;
      const part = seamPart(od.soort);
      if (od.soort === "klemNaad" || od.soort === "haakNaad") {
        if (od.zijde === "rechts") beslagAs(part, [x1, yn, dkZ0 + od.hoogte], [1, 0, 0], [0, 1, 0]);
        else beslagAs(part, [x0, yn, dkZ0 + od.hoogte], [-1, 0, 0], [0, 1, 0]);
      } else beslagAs(part, [langsAbs("voor", od.langs), yn, dkZ1], [0, 0, 1], [0, 1, 0]);
    }
    // [2026-12-02 b] THE CLOSING PROFILE AROUND THE OPEN SIDE (split line): 'up' = +Y for both (back part: profile 'onder' on
    // its wood edge splits - 4.5, groove over the wood towards the back, V edge to the front; front part: profile 'boven' on
    // splits + 4.5, groove over its wood towards the front, V edge to the back - as onder/boven on the seam with Z -> Y).
    // Three pieces: over the edge of the top plate (n up, from right to left) mitred at both ends, and vertical over the end
    // of each side wall (n outwards) from the top of the lower-edge profile to the top (mitre only at the top; at the bottom
    // it butts against the lower-edge profile, which runs on past the wood edge).
    const seamT = dl === "dekselAchter" ? pOnder : pBoven;
    const seamY = dl === "dekselAchter" ? dkY1 : dkY0;
    const upY: V3 = [0, 1, 0];
    const hzSeam0 = dkZ0 + P.ProfielBoven.max[2];
    // [2026-12-02 c] in pieces: cut where a latch/hook across the split line sits; mitre only at an end on the corner
    for (const [a, b] of stukken(x0, x1, naadSnedeTop)) profielAs(seamT, [b, seamY, dkZ1], [0, 0, 1], upY, b - a, b >= x1 - 0.01, a <= x0 + 0.01);
    if (dkZ1 - hzSeam0 > 1) {
      for (const [a, b] of stukken(hzSeam0, dkZ1, naadSnede.links)) profielAs(seamT, [x0, seamY, b], [-1, 0, 0], upY, b - a, b >= dkZ1 - 0.01, false);
      for (const [a, b] of stukken(hzSeam0, dkZ1, naadSnede.rechts)) profielAs(seamT, [x1, seamY, a], [1, 0, 0], upY, b - a, false, b >= dkZ1 - 0.01);
    }
    // the profile on the lower edge (groove over the wall, V edge down, into the profile at the top of the upper part), cut
    // where a latch sits (the same places as the hooks at the top). Along the sides it runs on past the wood edge on the
    // split line (the width of the V edge), under the vertical piece.
    for (const z of ZIJDEN) {
      if ((z === "achter" && dl !== "dekselAchter") || (z === "voor" && dl !== "dekselVoor")) continue;
      const [a0, a1] =
        z === "links" || z === "rechts"
          ? dl === "dekselAchter" ? [dkY0, dkY1 + P.ProfielOnder.max[2]] : [dkY0 - P.ProfielOnder.max[2], dkY1]
          : [x0, x1];
      for (const [van, tot] of stukken(a0, a1, snedeBoven[z])) {
        const w = langsWand(z, van, tot, a0, a1);
        // mitre only on a real corner of the chest (not on the split line)
        const laag = van <= a0 + 0.01 && (z === "voor" || z === "achter" || Math.abs(a0 - y0) < 0.01);
        const hoog = tot >= a1 - 0.01 && (z === "voor" || z === "achter" || Math.abs(a1 - y1) < 0.01);
        const vb = z === "voor" || z === "links" ? laag : hoog;
        const ve = z === "voor" || z === "links" ? hoog : laag;
        profiel(pBoven, [w.b[0], w.b[1], dkZ0], w.n, tot - van, vb, ve);
      }
    }
    // corner piece up from the seam at the top, on the two real corners of this part
    for (let sx = 0; sx <= 1; sx++)
      place(
        "Hoekstuk",
        [sx === 0 ? x0 - PROFIEL_UIT - 0.1 : x1 + PROFIEL_UIT + 0.1, sy === 0 ? y0 - PROFIEL_UIT - 0.1 : y1 + PROFIEL_UIT + 0.1, h0Top + 0.5 - hs.min[2]],
        [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, 1],
      );
    // corner profile along the top edges of this part (one leg on the side, the other on the top plate; not on the split
    // line), as along the lower edge of the chest but mirrored
    len = x1 - x0;
    if (dl === "dekselAchter") aluOnderdeel(hp, [x0, y0, dkZ1], [0, -1, 0], [0, 0, 1], [len / 100, 0, 0]);
    else aluOnderdeel(hp, [x0, y1, dkZ1], [0, 1, 0], [0, 0, 1], [len / 100, 0, 0]);
    len = dkY1 - dkY0;
    aluOnderdeel(hp, [x1, dkY0, dkZ1], [1, 0, 0], [0, 0, 1], [0, len / 100, 0]);
    aluOnderdeel(hp, [x0, dkY0, dkZ1], [-1, 0, 0], [0, 0, 1], [0, len / 100, 0]);
    // vertical on the two real corners: from the top of the profile on the lower edge to the leg of the top corner profile
    const hz0 = dkZ0 + P.ProfielBoven.max[2];
    const hz1 = dkZ1 + P.Hoekprofiel.min[1];
    if (hz1 - hz0 >= 1)
      for (let sx = 0; sx <= 1; sx++)
        aluOnderdeel(hp, [sx === 0 ? x0 : x1, sy === 0 ? y0 : y1, hz0], [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, (hz1 - hz0) / 100]);
    // ball corners on the two top corners of this part (as at the bottom, mirrored: the ball upwards)
    for (let sx = 0; sx <= 1; sx++)
      place("Hoek", [sx === 0 ? x0 - 1.6 : x1 + 1.6, sy === 0 ? y0 - 1.6 : y1 + 1.6, dkZ1 + 1.6], [2 * sx - 1, 0, 0], [0, 2 * sy - 1, 0], [0, 0, 1]);
  }
  return { quads, alu, placements, box: { x0, x1, y0, y1, z0, z1: zTopAll }, floorZ };
}
