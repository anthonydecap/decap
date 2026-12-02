import "server-only";

/**
 * Server-side client for the Decap configurator API (Delphi, repo TD-organ/Delphi_CNC_PipeCreator, folder server/).
 * The browser never talks to that API directly: the route handlers under /api/configurator proxy it, so the API
 * address stays private and pipe dimensions never leave the server side.
 *
 * Env: CONFIGURATOR_API_URL (e.g. https://api.decap.be or http://localhost:8080). Without it, the handlers answer 503.
 */

import type { Catalog, ConfigureRequest, ConfigureResponse } from "./api-types";

export type {
  ChestOptions,
  CatalogRank,
  FinishColor,
  Catalog,
  Finish,
  RowShape,
  RowAlign,
  RowSpec,
  RankPlacement,
  SetupRank,
  Setup,
  ConfigureRequest,
  QuoteLine,
  PlacedPipe,
  PlacedRow,
  PlacedRank,
  ConfigureResponse,
} from "./api-types";

function baseUrl(): string | null {
  const url = process.env.CONFIGURATOR_API_URL?.replace(/\/$/, "");
  return url && url.length > 0 ? url : null;
}

export class ConfiguratorUnavailable extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const base = baseUrl();
  if (!base) throw new ConfiguratorUnavailable("CONFIGURATOR_API_URL is not set");
  const res = await fetch(`${base}${path}`, { ...init, cache: "no-store" });
  if (!res.ok) {
    let message = `Configurator API responded ${res.status}`;
    try {
      const j = (await res.json()) as { error?: string };
      if (j.error) message = j.error;
    } catch {
      /* no JSON body */
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function fetchCatalog(): Promise<Catalog> {
  return call<Catalog>("/v0/catalog");
}

export function fetchConfigure(body: ConfigureRequest): Promise<ConfigureResponse> {
  return call<ConfigureResponse>("/v0/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function fetchEnquiry(body: { id: string; customer: { name: string; email: string; phone: string; message: string } }) {
  return call<{ ok: boolean; enquiryNr: string }>("/v0/enquiry", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** The .glb of a configuration as a stream (proxied by /api/configurator/model/[id]). */
export async function fetchModel(id: string): Promise<Response> {
  const base = baseUrl();
  if (!base) throw new ConfiguratorUnavailable("CONFIGURATOR_API_URL is not set");
  if (!/^[a-f0-9]{32}$/i.test(id)) throw new Error("Invalid model id");
  return fetch(`${base}/v0/model/${id}.glb`, { cache: "no-store" });
}

/** The photo-realistic render (PNG) of a configuration (proxied by /api/configurator/photo/[id]); may take seconds. */
export async function fetchPhoto(id: string, angle = 0): Promise<Response> {
  const base = baseUrl();
  if (!base) throw new ConfiguratorUnavailable("CONFIGURATOR_API_URL is not set");
  if (!/^[a-f0-9]{32}$/i.test(id)) throw new Error("Invalid photo id");
  const a = ((Math.round(angle / 15) * 15) % 360 + 360) % 360; // the API renders 24 views, 15 degrees apart
  const path = a === 0 ? `/v0/photo/${id}.png` : `/v0/photo/${id}/${a}.png`;
  return fetch(`${base}${path}`, { cache: "no-store", signal: AbortSignal.timeout(170000) });
}
