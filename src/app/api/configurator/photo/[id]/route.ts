import { NextResponse } from "next/server";
import { ConfiguratorUnavailable, fetchPhoto } from "@/modules/configurator/api";

/**
 * GET /api/configurator/photo/[id]: the photo-realistic render (PipeRender / Filament on the configurator host) of a
 * configuration. The first call renders (a few seconds), later calls get the stored file.
 */
export const maxDuration = 120;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const upstream = await fetchPhoto(id);
    if (!upstream.ok) {
      let message = "Photo not available";
      try {
        const j = (await upstream.json()) as { error?: string };
        if (j.error) message = j.error;
      } catch {
        /* no JSON body */
      }
      return NextResponse.json({ error: message }, { status: upstream.status === 404 ? 404 : 503 });
    }
    const bytes = await upstream.arrayBuffer();
    return new Response(bytes, {
      headers: {
        "content-type": "image/png",
        "content-length": String(bytes.byteLength),
        "cache-control": "private, max-age=300",
      },
    });
  } catch (err) {
    const status = err instanceof ConfiguratorUnavailable ? 503 : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Configurator unavailable" }, { status });
  }
}
