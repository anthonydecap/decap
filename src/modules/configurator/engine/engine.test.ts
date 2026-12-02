/**
 * The TypeScript engine must give what the Delphi engine of PipeCreator gives (Tony 2026-12-01: one placement engine).
 * fixtures/delphi-cases.json = requests + answers of the Delphi configurator API, recorded with
 * tools/configurator_record_fixtures.py in the PipeCreator repo. Positions are compared to 0.1 mm (the API rounds to 0.1),
 * texts, orders and the quote exactly.
 */
import { describe, expect, it } from "vitest";
import catalog from "../data/catalog.json";
import prices from "../data/prices.server.json";
import { configure, readRequest } from "./configure";
import cases from "./fixtures/delphi-cases.json";
import { makeQuote } from "./quote";
import type { Template } from "./types";

type Any = Record<string, unknown>;

/** Equal, with numbers to within tol (the 0.1 rounding of the API plus float noise). */
function diff(a: unknown, b: unknown, path: string, tol: number, out: string[]) {
  if (out.length > 20) return;
  if (typeof a === "number" && typeof b === "number") {
    if (Math.abs(a - b) > tol) out.push(`${path}: engine ${a} / delphi ${b}`);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${path}: length engine ${a.length} / delphi ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${path}[${i}]`, tol, out);
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a as Any), ...Object.keys(b as Any)]);
    for (const k of keys) diff((a as Any)[k], (b as Any)[k], `${path}.${k}`, tol, out);
    return;
  }
  if (a !== b) out.push(`${path}: engine ${JSON.stringify(a)} / delphi ${JSON.stringify(b)}`);
}

describe("configurator engine = Delphi engine", () => {
  for (const c of cases as { name: string; request: Any; response: Any }[]) {
    it(c.name, () => {
      const choice = readRequest(c.request);
      const res = configure(catalog.templates as Template[], choice);
      const quote = makeQuote(prices, res.quoteInput, choice.chestX ? { x: choice.chestX, y: choice.chestY } : { x: 0, y: 0 });
      const engine = { ok: res.ok, warnings: res.warnings, placement: res.placement, ranks: res.ranks, quote };
      const out: string[] = [];
      diff(engine, c.response, "", 0.11, out);
      expect(out).toEqual([]);
    });
  }
});
