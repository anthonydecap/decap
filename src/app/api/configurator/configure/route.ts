import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchConfigure } from "@/modules/configurator/api";
import catalog from "@/modules/configurator/data/catalog.json";
import prices from "@/modules/configurator/data/prices.server.json";
import { choiceKey, configure, readRequest } from "@/modules/configurator/engine/configure";
import { makeQuote } from "@/modules/configurator/engine/quote";
import type { Template } from "@/modules/configurator/engine/types";

/**
 * POST /api/configurator/configure: a chest + ranks choice (optionally with the placement per rank: rows, shape,
 * alignment, distances, custom order) -> placement, 3D model id, per-rank rows/pipes and a price estimate.
 * [2026-12-02] Placement and estimate come from the TypeScript engine (engine/, the same rules as PipeCreator, proven by
 * engine.test.ts); the prices stay on the server. Only the 3D model still comes from the Delphi API, and only when
 * CONFIGURATOR_API_URL is set; without it the answer has no modelUrl.
 */

/** The finish part of the configuration id, as u_ApiServer adds it (nothing when it is the default). */
function finishKey(f: z.infer<typeof Body>["finish"]): string {
  if (!f) return "";
  const hex = (c: string) => "FF" + c.replace("#", "").toUpperCase();
  const velvet = catalog.finishes.velvet;
  const stain = catalog.finishes.stains.find((s) => s.name.toLowerCase() === (f.stain ?? "").toLowerCase());
  const sides = f.sides === "wood" ? 1 : f.sides === "velvet" ? 3 : 0;
  const sideColor =
    f.sides === "velvet" ? hex((velvet.find((v) => v.name.toLowerCase() === (f.velvet ?? "").toLowerCase()) ?? velvet[0]).color) : "0";
  const panel = f.panel === "wood" ? 1 : 0;
  const stainColor = stain ? hex(stain.color) : "0";
  const strength = stain ? stain.strength : 0;
  if (sides === 0 && panel === 0 && strength === 0) return "";
  return `|F${sides},${sideColor},${panel},${stainColor},${strength}`;
}

const Row = z.object({
  firstPipe: z.number().int().min(1).max(200),
  shape: z.enum(["carat", "v", "slashRight", "slashLeft", "equal", "custom", "free"]),
  align: z.enum(["back", "front", "center"]),
  back: z.number().min(0).max(5000).optional(),
  left: z.number().min(0).max(5000).optional(),
  right: z.number().min(0).max(5000).optional(),
  order: z.array(z.number().int().min(1).max(200)).max(200).optional(),
});

const Body = z.object({
  chest: z.object({
    size: z.string().regex(/^\d{3,4}x\d{3,4}$/).optional(),
    x: z.number().min(200).max(4000).optional(),
    y: z.number().min(200).max(2000).optional(),
  }),
  ranks: z
    .array(
      z.object({
        template: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
        from: z.number().int().min(0).max(127),
        to: z.number().int().min(0).max(127),
        placement: z.object({ y: z.number().min(0).max(5000).optional(), rows: z.array(Row).min(1).max(8).optional() }).optional(),
      }),
    )
    .min(1)
    .max(8),
  together: z.number().int().min(1).max(500).optional(),
  finish: z
    .object({
      sides: z.enum(["black", "wood", "velvet"]),
      velvet: z.string().max(40).optional(),
      panel: z.enum(["black", "wood"]),
      stain: z.string().max(40).optional(),
    })
    .optional(),
  // [2026-12-02] options with a surcharge: transport lid (two parts), protective cover
  options: z.object({ lid: z.boolean().optional(), cover: z.boolean().optional() }).optional(),
});

/** The options part of the configuration id, as u_ApiServer adds it (nothing when none is ordered). */
function optionsKey(o: z.infer<typeof Body>["options"]): string {
  if (!o?.lid && !o?.cover) return "";
  return `|O${o.lid ? 1 : 0}${o.cover ? 1 : 0}`;
}

const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 120; // live placement changes call this often
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the configuration." }, { status: 400 });

  const choice = readRequest(parsed.data);
  const res = configure(catalog.templates as Template[], choice);
  const id = createHash("md5").update(choiceKey(choice) + finishKey(parsed.data.finish) + optionsKey(parsed.data.options)).digest("hex");
  const quote = makeQuote(prices, res.quoteInput, { x: choice.chestX, y: choice.chestY }, 0, {
    ...(parsed.data.options ?? {}),
    velvet: parsed.data.finish?.sides === "velvet", // [2026-12-03] surcharge for velvet sides
  });
  const { quoteInput, ...placed } = res;
  void quoteInput;

  // the 3D model (and the photo) still come from the Delphi API; the browser loads them through our own proxy
  let modelUrl: string | undefined;
  let photoUrl: string | undefined;
  if (res.ok && process.env.CONFIGURATOR_API_URL) {
    try {
      const delphi = await fetchConfigure(parsed.data);
      if (delphi.id.toLowerCase() !== id) console.warn(`configurator: id ${id} differs from the Delphi API (${delphi.id})`);
      // ?v= makes every answer a fresh URL: the same id gets a new .glb/photo when the API changes, and browsers cache the old one
      const v = Date.now();
      if (delphi.ok) modelUrl = `/api/configurator/model/${delphi.id}?v=${v}`;
      if (delphi.ok && delphi.photoUrl) photoUrl = `/api/configurator/photo/${delphi.id}?v=${v}`;
    } catch (err) {
      console.warn("configurator: no 3D model from the Delphi API:", err instanceof Error ? err.message : err);
    }
  }
  return NextResponse.json({ id, ...placed, quote, modelUrl, photoUrl });
}
