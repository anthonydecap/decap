/**
 * The placement engine: a line-for-line port of u_Plaatsing.pas (PipeCreator repo TD-organ/Delphi_CNC_PipeCreator).
 * Tony 2026-12-01: PipeCreator and the website run the same placement engine. A rule changes in u_Plaatsing.pas first,
 * then here; engine.test.ts compares this port with results recorded from the Delphi engine
 * (tools/configurator_record_fixtures.py) and fails when they differ.
 * Round pipes are not supported yet (the web export refuses templates with round pipes).
 */
import type { Group, Organ, Pipe, PlaceMessage, Rank, RowSetting } from "./types";

export const BAND_BACK = 35; // C_BandAchter: mm from the back wall to the first band (and in front of the last)
export const BAND_BETWEEN = 40; // C_BandTussen: mm between bands of different ranks
export const ROW_BETWEEN = 20; // C_RijTussen: mm between two rows of the same rank when their Y overlaps
export const MAX_ROWS_AUTO = 4; // C_MaxRijenAuto

/** Delphi Format('%.0f'): half away from zero. */
export function fmt0(v: number): string {
  const r = Math.sign(v) * Math.floor(Math.abs(v) + 0.5);
  return (Object.is(r, -0) ? 0 : r).toFixed(0);
}

function say(meld: PlaceMessage[], rankNr: number, groupNr: number, text: string) {
  meld.push({ rankNr, groupNr, text });
}

export function pipeWidth(r: Rank, p: number): number {
  return Math.max(r.pipes[p].w, 1);
}
export function pipeDepth(r: Rank, p: number): number {
  return Math.max(r.pipes[p].d, 1);
}
export function pipeHeight(r: Rank, p: number): number {
  if (p < 1 || p > r.pipes.length - 1) return 0;
  return Math.max(r.pipes[p].h, 50);
}
export function pipeFootFromBack(r: Rank, p: number): number {
  return r.pipes[p].footFromBack;
}

/** PijpHoekenBijwerken */
export function updateCorners(r: Rank, p: number) {
  const halfX = pipeWidth(r, p) / 2;
  const fullY = pipeDepth(r, p);
  const q = r.pipes[p];
  q.lTopX = q.footX - halfX;
  q.rBotX = q.footX + halfX;
  q.lTopY = q.footY - q.footFromBack;
  q.rBotY = q.lTopY + fullY;
}

const groupCount = (r: Rank) => Math.min(r.amountOfGroups, r.groups.length - 1);
const pipeCount = (r: Rank) => Math.min(r.amountOfPipes, r.pipes.length - 1);
const rankCount = (o: Organ) => Math.min(o.amountOfRanks, o.ranks.length - 1);

/** GroepPijpen: pipe numbers of the group, in pipe order (low note = big pipe first). */
function groupPipes(r: Rank, g: number): number[] {
  const res: number[] = [];
  for (let p = 1; p <= pipeCount(r); p++) if (r.pipes[p].group === g) res.push(p);
  return res;
}
function groupPipesOnChest(r: Rank, g: number, chest: number): number[] {
  return groupPipes(r, g).filter((i) => r.pipes[i].chest === chest);
}

/** OrdenGroep: the order from left to right from the shape of the group. */
export function orderGroup(r: Rank, g: number) {
  const pp = groupPipes(r, g);
  const n = pp.length;
  if (n === 0) return;
  const shape = r.groups[g].shape;
  const side = r.groups[g].side;
  const order: number[] = []; // 1-based index into pp per place from the left
  const put = (idx: number) => order.push(idx);
  let i: number;
  if (shape === "SlashShape" && side === "Left") for (i = 1; i <= n; i++) put(i);
  else if (shape === "SlashShape" && side === "Right") for (i = 1; i <= n; i++) put(n + 1 - i);
  else if (shape === "VShape" && side === "Right") {
    if (n % 2 === 0) {
      for (i = 2; i <= n; i += 2) put(i);
      for (i = n - 1; i > 0; i -= 2) put(i);
    } else {
      for (i = 2; i < n; i += 2) put(i);
      for (i = n; i > 0; i -= 2) put(i);
    }
  } else if (shape === "VShape" && side === "Left") {
    if (n % 2 === 0) {
      for (i = 1; i <= n; i += 2) put(i);
      for (i = n; i > 0; i -= 2) put(i);
    } else {
      for (i = 1; i < n; i += 2) put(i);
      for (i = n - 1; i > 0; i -= 2) put(i);
    }
  } else if (shape === "CaratShape" && side === "Left") {
    if (n % 2 === 0) {
      for (i = n - 1; i > 0; i -= 2) put(i);
      for (i = 2; i <= n; i += 2) put(i);
    } else {
      for (i = n - 1; i > 0; i -= 2) put(i);
      for (i = 1; i <= n; i += 2) put(i);
    }
  } else if (shape === "CaratShape" && side === "Right") {
    if (n % 2 === 0) {
      for (i = n; i > 0; i -= 2) put(i);
      for (i = 1; i <= n; i += 2) put(i);
    } else {
      for (i = n; i > 0; i -= 2) put(i);
      for (i = 2; i <= n; i += 2) put(i);
    }
  } else if (shape === "EqualSpacedShape") {
    // keep the current X order (same swaps as the original)
    for (i = 1; i <= n; i++) put(i);
    for (i = 0; i <= n - 2; i++)
      for (let k = i + 1; k <= n - 1; k++)
        if (r.pipes[pp[order[k] - 1]].footX < r.pipes[pp[order[i] - 1]].footX) {
          const t = order[i];
          order[i] = order[k];
          order[k] = t;
        }
  } else if (shape === "CustomShape") {
    // the existing PipeNrFromLeft applies; invalid/double = at the end in pipe order
    for (let k = 1; k <= n; k++)
      for (i = 1; i <= n; i++)
        if (r.pipes[pp[i - 1]].fromLeft === k) {
          if (!order.includes(i)) put(i);
          break;
        }
    for (i = 1; i <= n; i++) if (!order.includes(i)) put(i);
  } else return; // FreeShape or unknown: no ordering
  for (i = 0; i < order.length; i++) r.pipes[pp[order[i] - 1]].fromLeft = i + 1;
}

/** VolgordeVanLinks */
export function orderFromLeft(r: Rank, g: number, chest: number): number[] {
  const pp = groupPipesOnChest(r, g, chest);
  const res = [...pp];
  if (pp.length < 2) return res;
  let valid = true;
  for (let i = 0; i < pp.length; i++) {
    const k = r.pipes[pp[i]].fromLeft;
    if (k < 1 || k > pp.length) valid = false;
    for (let t = 0; t < i; t++) if (r.pipes[pp[t]].fromLeft === k) valid = false;
  }
  for (let i = 0; i < res.length - 1; i++)
    for (let k = i + 1; k < res.length; k++)
      if (
        (valid && r.pipes[res[k]].fromLeft < r.pipes[res[i]].fromLeft) ||
        (!valid && r.pipes[res[k]].footX < r.pipes[res[i]].footX)
      ) {
        const t = res[i];
        res[i] = res[k];
        res[k] = t;
      }
  return res;
}

/** ZetVolgordeVanLinks */
export function setOrderFromLeft(r: Rank, g: number, chest: number, numbers: number[]): number {
  let ignored = 0;
  const pp = groupPipesOnChest(r, g, chest);
  const order: number[] = [];
  for (const nr of numbers) {
    if (pp.includes(nr) && !order.includes(nr)) order.push(nr);
    else ignored++;
  }
  for (const i of pp) if (!order.includes(i)) order.push(i);
  order.forEach((p, k) => (r.pipes[p].fromLeft = k + 1));
  return ignored;
}

/** VerdeelGroepX: true when the group fits; shortage in mm otherwise. */
export function spreadGroupX(r: Rank, g: number, chest: number, panelWidth: number): { fits: boolean; shortage: number } {
  let shortage = 0;
  const pp = groupPipesOnChest(r, g, chest);
  const n = pp.length;
  let fits = n > 0;
  if (n === 0 || r.groups[g].shape === "FreeShape") return { fits, shortage };
  let totW = 0;
  for (const i of pp) totW += pipeWidth(r, i);
  const room = panelWidth - r.groups[g].left - r.groups[g].right;
  const between = n > 1 ? (room - totW) / (n - 1) : 0;
  if (between < 0) {
    shortage = -between * (n - 1);
    fits = false;
  }
  r.groups[g].space = between;
  let x = r.groups[g].left;
  for (let place = 1; place <= n; place++)
    for (let k = 0; k <= n - 1; k++)
      if (r.pipes[pp[k]].fromLeft === place) {
        r.pipes[pp[k]].footX = x + pipeWidth(r, pp[k]) / 2;
        x = x + between + pipeWidth(r, pp[k]);
        updateCorners(r, pp[k]);
      }
  return { fits, shortage };
}

/** LijnGroepY */
export function alignGroupY(r: Rank, g: number, chest: number) {
  const pp = groupPipesOnChest(r, g, chest);
  if (pp.length === 0) return;
  const big = pp[0];
  const align = r.groups[g].align;
  if (align !== "Front" && align !== "Back" && align !== "FeethCenter") return;
  r.pipes[big].footY = r.groups[g].back + pipeFootFromBack(r, big);
  updateCorners(r, big);
  const backY = r.pipes[big].lTopY;
  const frontY = r.pipes[big].rBotY;
  const footY = r.pipes[big].footY;
  for (const i of pp) {
    if (i === big) continue;
    if (align === "Back") r.pipes[i].footY = backY + pipeFootFromBack(r, i);
    else if (align === "Front") r.pipes[i].footY = frontY - pipeDepth(r, i) + pipeFootFromBack(r, i);
    else r.pipes[i].footY = footY;
    updateCorners(r, i);
  }
}

/** GroepBandY */
export function groupBandY(r: Rank, g: number, chest: number): { ok: boolean; from: number; to: number } {
  let ok = false;
  let from = 0;
  let to = 0;
  for (let p = 1; p <= pipeCount(r); p++) {
    const q = r.pipes[p];
    if (q.chest !== chest || q.group !== g) continue;
    if (!ok || q.lTopY < from) from = q.lTopY;
    if (!ok || q.rBotY > to) to = q.rBotY;
    ok = true;
  }
  return { ok, from, to };
}

/** RankBandY */
export function rankBandY(r: Rank, chest: number): { ok: boolean; from: number; to: number } {
  let ok = false;
  let from = 0;
  let to = 0;
  for (let p = 1; p <= pipeCount(r); p++) {
    const q = r.pipes[p];
    if (q.chest !== chest) continue;
    if (!ok || q.lTopY < from) from = q.lTopY;
    if (!ok || q.rBotY > to) to = q.rBotY;
    ok = true;
  }
  return { ok, from, to };
}

/** GroepMargesBijwerken */
export function updateGroupMargins(o: Organ, rankNr: number, chest: number) {
  if (rankNr < 1 || rankNr > o.ranks.length - 1) return;
  const r = o.ranks[rankNr];
  for (let g = 1; g <= groupCount(r); g++) {
    const b = groupBandY(r, g, chest);
    if (b.ok) r.groups[g].back = b.from;
  }
}

const validRank = (o: Organ, rankNr: number, chest: number) =>
  rankNr >= 1 && rankNr <= o.ranks.length - 1 && chest >= 1 && chest <= o.chests.length - 1;

/** PlaatsRank */
export function placeRank(o: Organ, rankNr: number, chest: number, meld: PlaceMessage[]): boolean {
  let prevHad = false;
  let prevTo = 0;
  if (!validRank(o, rankNr, chest)) return false;
  let result = true;
  const width = o.chests[chest].x;
  const r = o.ranks[rankNr];
  for (let g = 1; g <= groupCount(r); g++) {
    if (r.groups[g].assocRank > 0) {
      say(meld, rankNr, g, "group has an associated rank: not placed here (use the Pipe/Valve panel).");
      continue;
    }
    if (groupPipes(r, g).length === 0) continue;
    orderGroup(r, g);
    const s = spreadGroupX(r, g, chest, width);
    if (!s.fits && s.shortage > 0) {
      say(meld, rankNr, g, `row does not fit: ${fmt0(s.shortage)} mm too wide for a panel of ${fmt0(width)} mm.`);
      result = false;
    }
    if (prevHad && r.groups[g].back < prevTo + 1) r.groups[g].back = prevTo + ROW_BETWEEN;
    alignGroupY(r, g, chest);
    const b = groupBandY(r, g, chest);
    if (b.ok) {
      prevHad = true;
      prevTo = b.to;
    }
  }
  updateGroupMargins(o, rankNr, chest);
  return result;
}

/** PlaatsRankAutomatisch: the smallest pipe moves to the next row until every row fits. */
export function placeRankAuto(o: Organ, rankNr: number, chest: number, meld: PlaceMessage[]): boolean {
  if (!validRank(o, rankNr, chest)) return false;
  const width = o.chests[chest].x;
  const r = o.ranks[rankNr];
  let moved = 0;
  let round = 0;
  let movement: boolean;
  do {
    round++;
    movement = false;
    for (let g = 1; g <= groupCount(r); g++) {
      if (r.groups[g].assocRank > 0) continue;
      if (r.groups[g].shape === "FreeShape") continue;
      const pp = groupPipesOnChest(r, g, chest);
      if (pp.length < 2) continue;
      orderGroup(r, g);
      if (spreadGroupX(r, g, chest, width).fits) continue;
      let next = 0;
      for (let i = g + 1; i <= groupCount(r); i++)
        if (r.groups[i].assocRank === 0) {
          next = i;
          break;
        }
      if (next === 0) continue;
      let smallest = pp[0];
      let b = 0;
      for (const i of pp)
        if (b === 0 || pipeWidth(r, i) <= b) {
          b = pipeWidth(r, i);
          smallest = i;
        }
      r.pipes[smallest].group = next;
      r.groups[g].amountOfPipes--;
      r.groups[next].amountOfPipes++;
      moved++;
      movement = true;
      break;
    }
  } while (movement && round <= 2000);
  if (moved > 0) say(meld, rankNr, 0, `${moved} smallest pipe(s) moved to the next row (in front) to make the rows fit.`);
  return placeRank(o, rankNr, chest, meld);
}

/** OverlapMeldingen */
export function overlapMessages(o: Organ, rankNr: number, chest: number, meld: PlaceMessage[]) {
  if (!validRank(o, rankNr, chest)) return;
  const rb = rankBandY(o.ranks[rankNr], chest);
  if (!rb.ok) return;
  if (rb.from < -0.01 || rb.to > o.chests[chest].y + 0.01)
    say(meld, rankNr, 0, `The rank (${fmt0(rb.from)}..${fmt0(rb.to)} mm) sticks out of the panel (${fmt0(o.chests[chest].y)} mm deep).`);
  const me = o.ranks[rankNr];
  for (let r = 1; r <= rankCount(o); r++) {
    if (r === rankNr) continue;
    const other = o.ranks[r];
    let touches = false;
    for (let g = 1; g <= groupCount(me); g++) {
      const gb = groupBandY(me, g, chest);
      if (!gb.ok) continue;
      for (let h = 1; h <= groupCount(other); h++) {
        const ab = groupBandY(other, h, chest);
        if (ab.ok && gb.from < ab.to && gb.to > ab.from) touches = true;
      }
    }
    const ob = rankBandY(other, chest);
    if (touches && ob.ok) say(meld, rankNr, 0, `Overlaps rank "${other.name}" (${fmt0(ob.from)}..${fmt0(ob.to)} mm).`);
  }
}

/** RankNaarDiepte */
export function rankToDepth(o: Organ, rankNr: number, chest: number, yBack: number, meld: PlaceMessage[]) {
  if (!validRank(o, rankNr, chest)) return;
  const r = o.ranks[rankNr];
  const rb = rankBandY(r, chest);
  if (!rb.ok) return;
  const shift = yBack - rb.from;
  if (Math.abs(shift) > 0.01)
    for (let p = 1; p <= pipeCount(r); p++) {
      if (r.pipes[p].chest !== chest) continue;
      r.pipes[p].footY += shift;
      updateCorners(r, p);
    }
  updateGroupMargins(o, rankNr, chest);
  overlapMessages(o, rankNr, chest, meld);
}

function copyGroup(g: Group): Group {
  return { ...g };
}

/** RijenToepassen */
export function applyRows(o: Organ, rankNr: number, chest: number, rows: RowSetting[]) {
  if (rankNr < 1 || rankNr > o.ranks.length - 1) return;
  const r = o.ranks[rankNr];
  const count = rows.length;
  if (count < 1) return;
  const n = pipeCount(r);
  if (r.groups.length < count + 1) {
    const old = r.groups.length;
    while (r.groups.length < count + 1) r.groups.push(copyGroup(r.groups[r.groups.length - 1]));
    for (let p = Math.max(2, old); p <= count; p++) {
      r.groups[p] = copyGroup(r.groups[p - 1]);
      r.groups[p].name = "Group " + p;
      r.groups[p].assocRank = 0;
    }
  }
  r.amountOfGroups = count;
  for (let g = 1; g <= count; g++) {
    const from = g === 1 ? 1 : Math.max(rows[g - 1].firstPipe, 2);
    const to = g === count ? n : Math.max(rows[g].firstPipe, 2) - 1;
    const grp = r.groups[g];
    grp.amountOfPipes = 0;
    for (let p = Math.max(1, from); p <= Math.min(n, to); p++) {
      r.pipes[p].group = g;
      grp.amountOfPipes++;
    }
    const row = rows[g - 1];
    if (["CaratShape", "VShape", "SlashShape", "EqualSpacedShape", "CustomShape", "FreeShape"].includes(row.shape)) grp.shape = row.shape;
    if (row.side === "Left" || row.side === "Right") grp.side = row.side;
    if (grp.side !== "Left" && grp.side !== "Right") grp.side = "Left";
    if (row.align === "Back" || row.align === "Front" || row.align === "FeethCenter") grp.align = row.align;
    if (row.hasBack) grp.back = row.back;
    if (row.hasLeft) grp.left = row.left;
    if (row.hasRight) grp.right = row.right;
    grp.chest = chest;
    if (grp.name === "") grp.name = "Group " + g;
    if (grp.shape === "CustomShape" && row.order.length > 0) setOrderFromLeft(r, g, chest, row.order);
  }
}

/** RijToevoegen: a row at the back of the list (= in front) with the settings of the last row; the last pipe goes in it. */
export function addRow(o: Organ, rankNr: number): number {
  if (rankNr < 1 || rankNr > o.ranks.length - 1) return 0;
  const r = o.ranks[rankNr];
  const n = pipeCount(r);
  const g = r.amountOfGroups + 1;
  if (n < 2 || g > n || g < 2) return 0;
  r.groups.length = g + 1;
  r.groups[g] = copyGroup(r.groups[g - 1]);
  r.groups[g].name = "Group " + g;
  r.groups[g].assocRank = 0;
  r.amountOfGroups = g;
  r.pipes[n].group = g;
  r.groups[g - 1].amountOfPipes--;
  r.groups[g].amountOfPipes = 1;
  return g;
}

/** LaatsteRijNietTeSmal */
function lastRowNotTooNarrow(r: Rank, chest: number): boolean {
  let result = false;
  const n = pipeCount(r);
  const k = groupCount(r);
  if (k < 2 || n < k) return false;
  if (r.groups[k - 1].assocRank > 0 || r.groups[k].assocRank > 0) return false;
  if (r.groups[k - 1].shape === "FreeShape" || r.groups[k].shape === "FreeShape") return false;
  let bBefore = 0;
  let bLast = 0;
  for (let p = 1; p <= n; p++) {
    if (r.pipes[p].chest !== chest) return false;
    if (r.pipes[p].group === k - 1) bBefore += pipeWidth(r, p);
    else if (r.pipes[p].group === k) bLast += pipeWidth(r, p);
  }
  for (;;) {
    let q = 0;
    for (let p = 1; p <= n; p++) if (r.pipes[p].group === k - 1) q = p;
    if (q === 0 || q === n) break;
    if (r.pipes[q + 1].group !== k) break;
    if (r.groups[k - 1].amountOfPipes < 2) break;
    const b = pipeWidth(r, q);
    if (Math.abs(bBefore - b - (bLast + b)) >= Math.abs(bBefore - bLast)) break;
    r.pipes[q].group = k;
    r.groups[k - 1].amountOfPipes--;
    r.groups[k].amountOfPipes++;
    bBefore -= b;
    bLast += b;
    result = true;
  }
  return result;
}

/** PlaatsRankMetExtraRijen */
export function placeRankWithExtraRows(o: Organ, rankNr: number, chest: number, maxRows: number, meld: PlaceMessage[]): boolean {
  if (rankNr < 1 || rankNr > o.ranks.length - 1) return false;
  const r = o.ranks[rankNr];
  const rowsBefore = r.amountOfGroups;
  let trial: PlaceMessage[] = [];
  let result = false;
  for (;;) {
    trial = [];
    result = placeRankAuto(o, rankNr, chest, trial);
    if (result || r.amountOfGroups >= maxRows) break;
    if (addRow(o, rankNr) === 0) break;
  }
  if (result && r.amountOfGroups > rowsBefore) {
    const n = pipeCount(r);
    const k = groupCount(r);
    const oldRow: number[] = [0];
    for (let p = 1; p <= n; p++) oldRow[p] = r.pipes[p].group;
    const oldCount: number[] = [0];
    const oldBack: number[] = [0];
    for (let g = 1; g <= k; g++) {
      oldCount[g] = r.groups[g].amountOfPipes;
      oldBack[g] = r.groups[g].back;
    }
    if (lastRowNotTooNarrow(r, chest)) {
      const trial2: PlaceMessage[] = [];
      if (placeRankAuto(o, rankNr, chest, trial2)) trial = trial2;
      else {
        for (let p = 1; p <= n; p++) r.pipes[p].group = oldRow[p];
        for (let g = 1; g <= k; g++) {
          r.groups[g].amountOfPipes = oldCount[g];
          r.groups[g].back = oldBack[g];
        }
        placeRankAuto(o, rankNr, chest, []);
      }
    }
  }
  meld.push(...trial);
  if (r.amountOfGroups > 1) say(meld, rankNr, 0, `placed in ${r.amountOfGroups} rows.`);
  return result;
}

/** RanksAutomatischStapelen: all rows of these ranks from the tallest pipes at the back to the smallest in front. */
export function stackRanksAuto(o: Organ, chest: number, rankNrs: number[], meld: PlaceMessage[]) {
  type RowRef = { rankNr: number; groupNr: number; height: number };
  const fixed: { from: number; to: number }[] = [];
  for (let r = 1; r <= rankCount(o); r++) {
    if (rankNrs.includes(r)) continue;
    for (let g = 1; g <= groupCount(o.ranks[r]); g++) {
      const b = groupBandY(o.ranks[r], g, chest);
      if (b.ok) fixed.push({ from: b.from, to: b.to });
    }
  }
  const rows: RowRef[] = [];
  for (const r of rankNrs) {
    if (r < 1 || r > o.ranks.length - 1) continue;
    const rk = o.ranks[r];
    for (let g = 1; g <= groupCount(rk); g++) {
      if (rk.groups[g].assocRank > 0) continue;
      let h = 0;
      let has = false;
      for (let p = 1; p <= pipeCount(rk); p++)
        if (rk.pipes[p].group === g && rk.pipes[p].chest === chest) {
          has = true;
          if (pipeHeight(rk, p) > h) h = pipeHeight(rk, p);
        }
      if (!has) continue;
      const ref: RowRef = { rankNr: r, groupNr: g, height: h };
      let k = rows.length;
      rows.push(ref);
      while (k > 0) {
        if (rows[k - 1].height >= ref.height) break;
        rows[k] = rows[k - 1];
        k--;
      }
      rows[k] = ref;
    }
  }
  const stack = (between: number): number => {
    let result = 0;
    let yy = BAND_BACK;
    for (const row of rows) {
      const rk = o.ranks[row.rankNr];
      let rnd = 0;
      let t = 0;
      let bots: boolean;
      do {
        bots = false;
        rk.groups[row.groupNr].back = yy;
        alignGroupY(rk, row.groupNr, chest);
        const b = groupBandY(rk, row.groupNr, chest);
        if (!b.ok) {
          t = yy - between;
          break;
        }
        t = b.to;
        for (const f of fixed)
          if (b.from < f.to + BAND_BETWEEN && b.to > f.from - BAND_BETWEEN) {
            yy = f.to + BAND_BETWEEN;
            bots = true;
            break;
          }
        rnd++;
      } while (bots && rnd <= 100);
      yy = t + between;
      if (t > result) result = t;
    }
    return result;
  };
  const front = stack(ROW_BETWEEN);
  if (rows.length > 1 && front > 0 && chest >= 1 && chest <= o.chests.length - 1) {
    const depth = o.chests[chest].y;
    let extra = (depth - BAND_BACK - front) / (rows.length - 1);
    if (extra > 0.5) {
      let fits = false;
      for (let attempt = 1; attempt <= 4; attempt++) {
        if (stack(ROW_BETWEEN + extra) + BAND_BACK <= depth + 0.5) {
          fits = true;
          break;
        }
        extra = extra / 2;
      }
      if (!fits) stack(ROW_BETWEEN);
    }
  }
  for (const r of rankNrs) if (r >= 1 && r <= o.ranks.length - 1) updateGroupMargins(o, r, chest);
  if (rows.length > 0) {
    const k = rankNrs.filter((r) => r >= 1 && r <= o.ranks.length - 1).length;
    if (k > 1) say(meld, 0, 0, "Rows of all ranks placed from the tallest pipes at the back to the smallest in front (easy to reach for tuning).");
  }
}

export type { Pipe };
