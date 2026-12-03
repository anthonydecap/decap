/**
 * The price estimate: a port of u_Prijs.OfferteBerekenen (PipeCreator repo). The prices come from prices.server.json
 * (= prijzen.json of the PipeCreator repo, copied by tools/configurator_web_export.py) and are only read on the server,
 * so they never reach the browser. Pure function: the route handler passes the prices in.
 */
import type { QuoteLine } from "../api-types";
import { roundTo } from "./configure";
import { fmt0 } from "./placement";

export type Prices = {
  currency?: string;
  vatPct?: number;
  pipe?: Record<string, number>;
  smv?: number;
  chestWithBlower?: number;
  extraBlower?: number;
  chestSizes?: string[];
  chestWithBlowerBySize?: Record<string, number>;
  lid?: number; // [2026-12-02] transport lid (two parts), per chest
  cover?: number; // [2026-12-02] protective cover, per chest
  velvet?: number; // [2026-12-03] velvet sides, per chest
};

export type Quote = { lines: QuoteLine[]; totalExcl: number; vat: number; totalIncl: number; currency: string; vatPct: number };

export function makeQuote(
  prices: Prices,
  ranks: { rankName: string; pipeType: string; pipes: number }[],
  chest: { x: number; y: number },
  extraBlowers = 0,
  options?: { lid?: boolean; cover?: boolean; velvet?: boolean },
): Quote {
  const currency = prices.currency ?? "EUR";
  const vatPct = prices.vatPct ?? 21;
  const pipePrices: Record<string, number> = { ...(prices.pipe ?? {}) };
  if (!("*" in pipePrices)) pipePrices["*"] = 150;
  const lines: QuoteLine[] = [];
  const add = (item: string, qty: number, unit: number) => {
    if (qty <= 0) return;
    lines.push({ item, qty, unit, total: qty * unit });
  };
  let smv = 0;
  for (const r of ranks) {
    if (r.pipes <= 0) continue;
    smv += r.pipes; // one valve per pipe in the configurator (no clusters)
    const unit = r.pipeType in pipePrices ? pipePrices[r.pipeType] : pipePrices["*"];
    add(`${r.rankName} (${r.pipeType})`, r.pipes, unit);
  }
  add("SmARTvalve", smv, prices.smv ?? 150);
  const size = `${fmt0(chest.x)}x${fmt0(chest.y)}`;
  const bySize = prices.chestWithBlowerBySize ?? {};
  add(`Chest ${size} mm incl. 1 blower`, 1, size in bySize ? bySize[size] : (prices.chestWithBlower ?? 10000));
  // [2026-12-02] options per chest (u_Prijs: TFlightCase.Deksel/Hoes; the same texts)
  if (options?.lid) add("Transport lid (two parts)", 1, prices.lid ?? 1200);
  if (options?.cover) add("Protective cover", 1, prices.cover ?? 1000);
  // [2026-12-03] Tony: 3000 more for velvet sides (u_Prijs: KastAfwerking 3)
  if (options?.velvet) add("Velvet sides", 1, prices.velvet ?? 3000);
  add("Extra blower", extraBlowers, prices.extraBlower ?? 500);
  const excl = lines.reduce((s, l) => s + l.total, 0);
  const vat = (excl * vatPct) / 100;
  return { lines, totalExcl: roundTo(excl, 2), vat: roundTo(vat, 2), totalIncl: roundTo(excl + vat, 2), currency, vatPct };
}
