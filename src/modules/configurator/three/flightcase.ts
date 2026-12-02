/**
 * The chest of the configurator in 3D: pipe panel, flightcase walls with their openings, bottom, aluminium closing
 * profiles (mitred), corner profiles, and where each Adam Hall part goes. A port of u_FlightCase.FlightCaseMaten and of
 * the chest block of T3D_Engine.v3D_DrawPipes in u_3DEngine.pas (PipeCreator repo), in the same coordinates:
 * mm, X from the panel centre to the right as PipeCreator draws it (the panel spans -PnlX/2 .. PnlX/2), Y from the back
 * of the panel (0) to the front (PnlY), Z up (0 = bottom of the panel, PnlZ = top). Pure geometry, no three.js:
 * flightcase.test.ts compares it with the chest in models made by PipeCreator.
 * The parts (sizes and the raw aluminium triangles) come from data/flightcase-parts.json, made by
 * tools/configurator_flightcase_parts.py exactly as u_FlightCase.FlightCaseBeslagLaden loads them.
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
const HANDVAT_TUSSEN = 40;
const WIEL_IN_X = 97.5;
const WIEL_IN_Y = 85;
const PANEEL_IN_PROFIEL = 1;
const PANEEL_SPELING = 1.5;
const PROFIEL_IN_KLEM = 11;
const ONDERBAK_EXTRA_3D = 80;
const AANSLUITING_VAN_MIDDEN = 32;
// FlightCaseStandaard (a configurator chest always has the standard settings)
const STD = { margeL: 80, margeR: 80, tussen: 130, windX: 120, powerX: 0 };
// u_3DEngine
const PROFIEL_UIT = 1.5;

type Soort = "klem" | "haakOnder" | "haakBoven" | "wind" | "stroom" | "handvat";
type Zijde = "voor" | "achter" | "links" | "rechts";
const ZIJDEN: Zijde[] = ["voor", "achter", "links", "rechts"];
type Onderdeel = { soort: Soort; zijde: Zijde; langs: number; hoogte: number };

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

/** FlightCaseMaten */
export function flightCaseMaten(paneelX: number, paneelY: number) {
  const m = {
    paneelX,
    paneelY,
    wand: WAND,
    speling: PANEEL_SPELING,
    buitenX: paneelX + 2 * (PANEEL_SPELING + WAND),
    buitenY: paneelY + 2 * (PANEEL_SPELING + WAND),
    hoogte: HOOGTE + ONDERBAK_EXTRA_3D,
    hoogteOnder: HOOGTE_ONDER + ONDERBAK_EXTRA_3D,
    deelLijnOnder: HOOGTE_ONDER + ONDERBAK_EXTRA_3D,
    deelLijnBoven: HOOGTE_ONDER + ONDERBAK_EXTRA_3D + PROFIEL_RUIMTE,
    bodem: BODEM,
    onderdelen: [] as Onderdeel[],
  };
  const voeg = (soort: Soort, zijde: Zijde, langs: number, hoogte: number) => m.onderdelen.push({ soort, zijde, langs, hoogte });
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

/** The chest for a pipe panel of pnlX x pnlY x pnlZ mm. noWood = finish 'None' (no wooden walls and bottom). */
export function buildChest(pnlX: number, pnlY: number, pnlZ = 30, noWood = false): Chest3D {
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
  /** v3D_Profiel: the closing profile along the wall from o (outside of the wood), length l, mitred where it meets a corner */
  const profiel = (t: number[], o: V3, n: V3, l: number, verstekBegin: boolean, verstekEind: boolean) => {
    const a: V3 = [n[1], -n[0], 0];
    for (let i = 0; i + 2 < t.length; i += 3) {
      const qx = t[i], qy = t[i + 1], qz = t[i + 2];
      const sb = verstekBegin ? -qy : 0;
      const se = verstekEind ? l + qy : l;
      const p = add(add(add(o, mul(a, sb + (qx / 100) * (se - sb))), mul(n, qy)), [0, 0, qz]);
      alu.push(p[0], p[1], p[2]);
    }
  };
  const place = (part: BlackPart, o: V3, e1: V3, e2: V3, e3: V3) => placements.push({ part, o, e1, e2, e3 });
  /** v3D_Beslag: a part in wall axes on the wall (0.3 mm in front of the wood) */
  const beslag = (part: BlackPart, b: V3, n: V3) => place(part, add(b, mul(n, 0.3)), [n[1], -n[0], 0], n, [0, 0, 1]);

  const P = PARTS;
  const ox = -pnlX / 2;
  // the pipe panel
  drawBox(ox, ox + pnlX, 0, pnlY, 0, pnlZ, "panel");
  const fc = flightCaseMaten(pnlX, pnlY);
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
  const langsAbs = (z: Zijde, l: number) =>
    z === "voor" ? ox + pnlX / 2 + l : z === "achter" ? ox + pnlX / 2 - l : z === "rechts" ? pnlY / 2 + l : pnlY / 2 - l;
  const wandDeel = (s: Soort, h: number): { part: BlackPart; zb: number } | null => {
    if (s === "klem") return { part: "Klem", zb: h0 };
    if (s === "haakOnder") return { part: "Haak", zb: h0 };
    if (s === "haakBoven") return { part: "Haak", zb: z1 };
    if (s === "handvat") return { part: "Handvat", zb: z0 + h };
    return null;
  };
  const gaten: Record<Zijde, Gat[]> = { voor: [], achter: [], links: [], rechts: [] };
  const snede: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const snedeBoven: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const bovenGat: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  const naadGat: Record<Zijde, [number, number][]> = { voor: [], achter: [], links: [], rechts: [] };
  for (const od of fc.onderdelen) {
    const wd = wandDeel(od.soort, od.hoogte);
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
      const hz1 = Math.min(fz1, z1);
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
  const pOnder = P.ProfielOnder.triangles!;
  const pBoven = P.ProfielBoven.triangles!;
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
  const onderMin = P.ProfielOnder.min;
  let fcLen = -1e30;
  for (let i = 0; i + 2 < pOnder.length; i += 3) if (pOnder[i + 1] <= onderMin[1] + 0.3 && pOnder[i + 2] > fcLen) fcLen = pOnder[i + 2];
  if (fcLen < -1e29) fcLen = 0;
  const zTop = z1 + PANEEL_IN_PROFIEL - fcLen;
  for (const z of ZIJDEN) {
    const [a0, a1] = z === "links" || z === "rechts" ? [y0, y1] : [x0, x1];
    for (const [van, tot] of stukken(a0, a1, snedeBoven[z])) {
      const w = langsWand(z, van, tot, a0, a1);
      profiel(pOnder, [w.b[0], w.b[1], zTop], w.n, tot - van, w.vb, w.ve);
    }
  }
  // the black parts on the walls: latch + hook on the seam, hook for the lid at the top, handles on the sides
  for (const od of fc.onderdelen) {
    const wd = wandDeel(od.soort, od.hoogte);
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
  // corner pieces, 3 per corner: at the top, and on the seam one up and one down
  const hs = P.Hoekstuk;
  for (let fi = 0; fi <= 2; fi++) {
    const hz0 = fi === 0 ? zTop + P.ProfielOnder.max[2] - hs.max[2] : fi === 1 ? h0 + 0.5 - hs.min[2] : h0 - 0.5 - hs.max[2];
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
  return { quads, alu, placements, box: { x0, x1, y0, y1, z0, z1 }, floorZ };
}
