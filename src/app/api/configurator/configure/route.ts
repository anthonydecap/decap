import { NextResponse } from "next/server";
import { z } from "zod";
import { ConfiguratorUnavailable, fetchConfigure } from "@/modules/configurator/api";

/**
 * POST /api/configurator/configure: a chest + ranks choice (optionally with the placement per rank: rows, shape,
 * alignment, distances, custom order) -> placement, 3D model id, per-rank rows/pipes and a price estimate.
 */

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
});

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

  try {
    const result = await fetchConfigure(parsed.data);
    // the browser loads the model through our own proxy, never from the API host
    const { glbUrl, photoUrl, ...rest } = result;
    void glbUrl;
    // ?v= makes every answer a fresh URL: the same id gets a new .glb/photo when the API changes, and browsers cache the old one
    const v = Date.now();
    return NextResponse.json({
      ...rest,
      modelUrl: result.ok ? `/api/configurator/model/${result.id}?v=${v}` : undefined,
      photoUrl: result.ok && photoUrl ? `/api/configurator/photo/${result.id}?v=${v}` : undefined,
    });
  } catch (err) {
    const status = err instanceof ConfiguratorUnavailable ? 503 : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Configurator unavailable" }, { status });
  }
}
