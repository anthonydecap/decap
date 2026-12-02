import { NextResponse } from "next/server";
import type { Catalog } from "@/modules/configurator/api-types";
import catalog from "@/modules/configurator/data/catalog.json";

/**
 * GET /api/configurator/catalog: the rank library, chest sizes, finishes and standard setups (no pipe dimensions).
 * [2026-12-02] From data/catalog.json (made by tools/configurator_web_export.py in the PipeCreator repo), no Delphi server.
 */
export async function GET() {
  const out: Catalog = {
    ranks: catalog.templates.map((t) => ({
      template: t.template,
      name: t.name,
      pipeType: t.pipeType,
      pipes: t.pipes,
      noteLow: t.noteLow,
      noteHigh: t.noteHigh,
    })),
    chestSizes: catalog.chestSizes,
    currency: catalog.currency,
    vatPct: catalog.vatPct,
    version: catalog.version,
    setups: catalog.setups as Catalog["setups"],
    finishes: {
      velvet: catalog.finishes.velvet.map((c) => ({ name: c.name, color: c.color })),
      stains: catalog.finishes.stains.map((c) => ({ name: c.name, color: c.color, strength: c.strength })),
    },
  };
  return NextResponse.json(out, { headers: { "cache-control": "public, max-age=300" } });
}
