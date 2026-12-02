/**
 * The configurator engine: from a choice (chest size, ranks with a note range, optional rows per rank) to a placed organ.
 * A port of u_Configurator.ConfigSamenstellen + RankUit and of the request/response handling of u_ApiServer.Configure
 * (PipeCreator repo), so the website no longer needs the Delphi server to place pipes. The result has the same shape as
 * the Delphi API answer (api.ts ConfigureResponse) without id, model and quote: the quote needs the prices and is made on
 * the server only (quote.ts).
 */
import type { PlacedRank, PlacedRow, RowAlign, RowShape } from "../api-types";
import {
  BAND_BACK,
  MAX_ROWS_AUTO,
  applyRows,
  fmt0,
  orderFromLeft,
  overlapMessages,
  pipeDepth,
  pipeHeight,
  pipeWidth,
  placeRankAuto,
  placeRankWithExtraRows,
  rankBandY,
  rankToDepth,
  stackRanksAuto,
  updateGroupMargins,
} from "./placement";
import type { Group, Organ, PlaceMessage, Rank, RowSetting, Template } from "./types";

export type EngineRowRequest = {
  firstPipe?: number;
  shape?: string;
  align?: string;
  back?: number;
  left?: number;
  right?: number;
  order?: number[];
};
export type EngineRequest = {
  chest?: { size?: string; x?: number; y?: number };
  ranks?: { template?: string; from?: number; to?: number; placement?: { y?: number; rows?: EngineRowRequest[] } }[];
  together?: number;
};

/** The choice after reading the request (TConfigKeuze, without the finish: that only changes the look). */
export type EngineChoice = {
  chestX: number;
  chestY: number;
  together: number;
  ranks: { template: string; from: number; to: number; rankY: number; rows: RowSetting[] }[];
};

export type EngineResult = {
  ok: boolean;
  warnings: string[];
  placement: { pipes: number; smv: number; chests: number; blowers: number; depthNeeded: number; chest: { x: number; y: number } };
  ranks: PlacedRank[];
  /** per rank: the pipe type and the number of pipes, for the quote */
  quoteInput: { rankName: string; pipeType: string; pipes: number }[];
};

/** Delphi RoundTo(v, -1) / RoundTo(v, -2) (to the nearest tenth / hundredth). */
export function roundTo(v: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

/** VormUitApi */
function shapeFromApi(s: string): { shape: string; side: string } {
  switch ((s || "").toLowerCase()) {
    case "carat":
      return { shape: "CaratShape", side: "" };
    case "v":
      return { shape: "VShape", side: "" };
    case "slashright":
      return { shape: "SlashShape", side: "Right" };
    case "slashleft":
      return { shape: "SlashShape", side: "Left" };
    case "equal":
      return { shape: "EqualSpacedShape", side: "" };
    case "custom":
      return { shape: "CustomShape", side: "" };
    case "free":
      return { shape: "FreeShape", side: "" };
    default:
      return { shape: "", side: "" };
  }
}

/** VormNaarApi */
function shapeToApi(shape: string, side: string): RowShape {
  if (shape === "CaratShape") return "carat";
  if (shape === "VShape") return "v";
  if (shape === "SlashShape" && side === "Right") return "slashRight";
  if (shape === "SlashShape") return "slashLeft";
  if (shape === "CustomShape") return "custom";
  if (shape === "FreeShape") return "free";
  return "equal";
}

function alignToApi(a: string): RowAlign {
  return a === "Front" ? "front" : a === "FeethCenter" ? "center" : "back";
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The request as u_ApiServer.Configure reads it. */
export function readRequest(req: EngineRequest): EngineChoice {
  const choice: EngineChoice = { chestX: 0, chestY: 0, together: 0, ranks: [] };
  const c = req.chest;
  if (c) {
    if (typeof c.size === "string") {
      const p = c.size.toLowerCase().indexOf("x");
      const n = (s: string) => {
        const v = Number(s);
        return Number.isFinite(v) && s.trim() !== "" ? v : 0;
      };
      choice.chestX = p > 0 ? n(c.size.slice(0, p)) : 0;
      choice.chestY = p > 0 ? n(c.size.slice(p + 1, p + 11)) : 0;
    }
    if (isNum(c.x) && c.x > 0) choice.chestX = c.x;
    if (isNum(c.y) && c.y > 0) choice.chestY = c.y;
  }
  if (isNum(req.together)) choice.together = Math.trunc(req.together);
  for (const jr of req.ranks ?? []) {
    if (!jr || typeof jr !== "object") continue;
    const template = (typeof jr.template === "string" ? jr.template : "").split(/[\\/]/).pop() ?? "";
    const rank = { template, from: isNum(jr.from) ? Math.trunc(jr.from) : 0, to: isNum(jr.to) ? Math.trunc(jr.to) : 0, rankY: 0, rows: [] as RowSetting[] };
    const pl = jr.placement;
    if (pl && typeof pl === "object") {
      if (isNum(pl.y) && pl.y > 0) rank.rankY = pl.y;
      for (const row of pl.rows ?? []) {
        if (!row || typeof row !== "object") continue;
        const sh = shapeFromApi(typeof row.shape === "string" ? row.shape : "");
        const al = (typeof row.align === "string" ? row.align : "").toLowerCase();
        rank.rows.push({
          firstPipe: isNum(row.firstPipe) ? Math.trunc(row.firstPipe) : 0,
          shape: sh.shape,
          side: sh.side,
          align: al === "front" ? "Front" : al === "center" ? "FeethCenter" : al === "back" ? "Back" : "",
          back: isNum(row.back) ? row.back : 0,
          left: isNum(row.left) ? row.left : 0,
          right: isNum(row.right) ? row.right : 0,
          hasBack: isNum(row.back),
          hasLeft: isNum(row.left),
          hasRight: isNum(row.right),
          order: Array.isArray(row.order) ? row.order.filter(isNum).map((v) => Math.trunc(v)) : [],
        });
      }
    }
    choice.ranks.push(rank);
  }
  return choice;
}

/** SjabloonRankToevoegen: the pipes of the template in the note range as a new rank on chest 1, all in Group 1. */
function addTemplateRank(o: Organ, t: Template, from: number, to: number): { nr: number; message: string } {
  const g1 = t.row1;
  const group1: Group = {
    name: "Group 1",
    shape: g1.shape,
    side: g1.side,
    align: g1.align,
    back: g1.back,
    left: g1.left,
    right: g1.right,
    assocRank: 0,
    amountOfPipes: 0,
    space: 0,
    chest: 1,
  };
  const placeholderGroup: Group = { ...group1, name: "", amountOfPipes: 0 };
  const rank: Rank = {
    name: `${t.name} ${from}-${to}`,
    template: t.template,
    pipeType: t.pipeType,
    pipes: [null as never],
    amountOfPipes: 0,
    groups: [placeholderGroup, group1],
    amountOfGroups: 1,
  };
  for (const tp of t.pipeList) {
    if (tp.midi < from || tp.midi > to) continue;
    rank.pipes.push({
      midi: tp.midi,
      note: tp.note,
      w: tp.w,
      d: tp.d,
      h: tp.h,
      footFromBack: tp.footFromBack,
      chest: 1,
      group: 1,
      fromLeft: 0,
      footX: tp.x,
      footY: tp.y,
      lTopX: 0,
      lTopY: 0,
      rBotX: 0,
      rBotY: 0,
    });
    group1.amountOfPipes++;
  }
  rank.amountOfPipes = rank.pipes.length - 1;
  if (rank.amountOfPipes < 1) return { nr: 0, message: `No pipes of rank 1 ("${t.name}") in the note range ${from}..${to}.` };
  for (let p = 1; p <= rank.amountOfPipes; p++) rank.pipes[p].fromLeft = p;
  o.ranks.push(rank);
  o.amountOfRanks = o.ranks.length - 1;
  return { nr: o.amountOfRanks, message: "" };
}

/** RankUit: the rows and pipes of a rank as they stand now. */
function rankOut(o: Organ, rankNr: number, chest: number, template: string | undefined): PlacedRank {
  const r = o.ranks[rankNr];
  const n = Math.min(r.amountOfPipes, r.pipes.length - 1);
  const rows: PlacedRow[] = [];
  for (let g = 1; g <= Math.min(r.amountOfGroups, r.groups.length - 1); g++) {
    let first = 0;
    for (let p = 1; p <= n; p++)
      if (r.pipes[p].group === g) {
        first = p;
        break;
      }
    const grp = r.groups[g];
    rows.push({
      firstPipe: first,
      shape: shapeToApi(grp.shape, grp.side),
      align: alignToApi(grp.align),
      back: roundTo(grp.back, 1),
      left: roundTo(grp.left, 1),
      right: roundTo(grp.right, 1),
      order: orderFromLeft(r, g, chest),
    });
  }
  const pipes = [];
  for (let p = 1; p <= n; p++) {
    const q = r.pipes[p];
    if (q.chest !== chest) continue;
    const d = pipeDepth(r, p);
    pipes.push({
      nr: p,
      note: q.note,
      midi: q.midi,
      row: q.group,
      x: roundTo(q.footX, 1),
      z: roundTo(q.footY - q.footFromBack + d / 2, 1),
      top: roundTo(pipeHeight(r, p), 1),
      w: roundTo(pipeWidth(r, p), 1),
      d: roundTo(d, 1),
    });
  }
  const band = rankBandY(r, chest);
  const out: PlacedRank = { rankNr, name: r.name, yFrom: roundTo(band.from, 1), yTo: roundTo(band.to, 1), rows, pipes };
  if (template !== undefined) out.template = template;
  return out;
}

/** ConfigSamenstellen: compose and place the organ. */
export function configure(templates: Template[], choice: EngineChoice): EngineResult {
  const warnings: string[] = [];
  let ok = true;
  const o: Organ = { chests: [{ x: 0, y: 0 }, { x: choice.chestX, y: choice.chestY }], ranks: [null as never], amountOfRanks: 0 };
  if (choice.chestX < 200 || choice.chestY < 200) {
    warnings.push("Chest size must be at least 200 x 200 mm.");
    ok = false;
  }
  if (choice.ranks.length === 0) {
    warnings.push("Choose at least one rank.");
    ok = false;
  }
  const manual: number[] = [];
  const auto: number[] = [];
  choice.ranks.forEach((cr, i) => {
    const name = cr.template.replace(/\.dpp$/i, "");
    const t = templates.find((x) => x.template.toLowerCase() === name.toLowerCase());
    const file = /\.[^.]*$/.test(cr.template) ? cr.template : cr.template + ".dpp";
    if (!t) {
      warnings.push(`Rank ${i + 1} (${file}): Template file not found.`);
      ok = false;
      return;
    }
    const added = addTemplateRank(o, t, cr.from, cr.to);
    if (added.nr < 1) {
      warnings.push(`Rank ${i + 1} (${file}): ${added.message}`);
      ok = false;
      return;
    }
    const nr = added.nr;
    const pm: PlaceMessage[] = [];
    if (cr.rows.length > 0) {
      applyRows(o, nr, 1, cr.rows);
      placeRankAuto(o, nr, 1, pm);
      if (cr.rankY > 0) rankToDepth(o, nr, 1, cr.rankY, pm);
      else updateGroupMargins(o, nr, 1);
      manual.push(nr);
    } else {
      placeRankWithExtraRows(o, nr, 1, MAX_ROWS_AUTO, pm);
      auto.push(nr);
    }
    for (const m of pm) warnings.push(`${o.ranks[nr].name}: ${m.text}`);
  });
  const pm: PlaceMessage[] = [];
  stackRanksAuto(o, 1, auto, pm);
  for (let r = 1; r <= o.amountOfRanks; r++) if (manual.includes(r)) overlapMessages(o, r, 1, pm);
  for (const m of pm)
    if (!m.text.includes("placed in the free strip")) {
      const r = m.rankNr;
      warnings.push(r >= 1 && r <= o.ranks.length - 1 ? `${o.ranks[r].name}: ${m.text}` : m.text);
    }
  let depthNeeded = 0;
  for (let r = 1; r <= o.amountOfRanks; r++) {
    const b = rankBandY(o.ranks[r], 1);
    if (b.ok && b.to + BAND_BACK > depthNeeded) depthNeeded = b.to + BAND_BACK;
  }
  if (depthNeeded > choice.chestY)
    warnings.push(
      `The ranks need a chest depth of about ${fmt0(depthNeeded)} mm; the chosen chest is ${fmt0(choice.chestY)} mm deep. Choose a deeper chest or fewer ranks.`,
    );
  const ranks: PlacedRank[] = [];
  for (let r = 1; r <= o.amountOfRanks; r++) ranks.push(rankOut(o, r, 1, r - 1 < choice.ranks.length ? choice.ranks[r - 1].template : undefined));
  let n = 0;
  for (let r = 1; r <= o.amountOfRanks; r++) n += o.ranks[r].amountOfPipes;
  if (n > 239) warnings.push(`${n} pipes on one chest: a chest holds at most 239 valves. Use a second chest.`);
  return {
    ok,
    warnings,
    placement: { pipes: n, smv: n, chests: 1, blowers: 1, depthNeeded: Math.round(depthNeeded), chest: { x: choice.chestX, y: choice.chestY } },
    ranks,
    quoteInput: o.ranks.slice(1).map((r) => ({ rankName: r.name, pipeType: r.pipeType, pipes: r.amountOfPipes })),
  };
}

/** The normalised choice as u_ApiServer hashes it for the configuration id (without the finish). */
export function choiceKey(choice: EngineChoice): string {
  const rowShapeName = (s: string) => s;
  let s = `${fmt0(choice.chestX)}x${fmt0(choice.chestY)}|${choice.together}`;
  for (const r of choice.ranks) {
    s += `|${r.template}:${r.from}-${r.to}`;
    if (r.rankY > 0) s += `@${fmt0(r.rankY)}`;
    for (const w of r.rows) {
      s += `/${w.firstPipe},${rowShapeName(w.shape)},${w.side},${w.align},${fmt0(w.back)},${fmt0(w.left)},${fmt0(w.right)}`;
      for (const v of w.order) s += "." + v;
    }
  }
  return s;
}
