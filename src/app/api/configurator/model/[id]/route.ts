import { NextResponse } from "next/server";
import { ConfiguratorUnavailable, fetchModel } from "@/modules/configurator/api";

/** GET /api/configurator/model/[id]: the .glb of a configuration, streamed from the configurator API. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const upstream = await fetchModel(id);
    if (!upstream.ok) return NextResponse.json({ error: "Model not found" }, { status: 404 });
    // whole body, not a pass-through stream: streaming from the Indy server stalled on Windows (request never finished)
    const bytes = await upstream.arrayBuffer();
    return new Response(bytes, {
      headers: {
        "content-type": "model/gltf-binary",
        "content-length": String(bytes.byteLength),
        "cache-control": "public, max-age=86400, immutable",
      },
    });
  } catch (err) {
    const status = err instanceof ConfiguratorUnavailable ? 503 : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Configurator unavailable" }, { status });
  }
}
