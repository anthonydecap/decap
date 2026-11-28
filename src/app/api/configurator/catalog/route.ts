import { NextResponse } from "next/server";
import { ConfiguratorUnavailable, fetchCatalog } from "@/modules/configurator/api";

/** GET /api/configurator/catalog: the rank library and chest sizes (no pipe dimensions). */
export async function GET() {
  try {
    const catalog = await fetchCatalog();
    return NextResponse.json(catalog, { headers: { "cache-control": "public, max-age=300" } });
  } catch (err) {
    const status = err instanceof ConfiguratorUnavailable ? 503 : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Configurator unavailable" }, { status });
  }
}
