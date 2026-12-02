import "server-only";

/**
 * Server-side client for the Decap configurator API (Delphi, repo TD-organ/Delphi_CNC_PipeCreator, folder server/).
 * The browser never talks to that API directly: the route handlers under /api/configurator proxy it, so the API
 * address stays private and pipe dimensions never leave the server side.
 *
 * Env: CONFIGURATOR_API_URL (e.g. https://api.decap.be or http://localhost:8080). Without it, the handlers answer 503.
 */

export type CatalogRank = {
  template: string;
  name: string;
  pipeType: string;
  pipes: number;
  noteLow: number;
  noteHigh: number;
};

/** A colour the configurator offers (velvet of the chest sides, stain of the pipes); the list comes from PipeCreator. */
export type FinishColor = { name: string; color: string };

export type Catalog = {
  ranks: CatalogRank[];
  chestSizes: string[];
  currency: string;
  vatPct: number;
  version: string;
  setups?: Setup[]; // standard setups (missing on an API older than 2026-12-01)
  finishes?: { velvet: FinishColor[]; stains: FinishColor[] }; // missing on an older API = no finish section
};

/** The finish of the chest: sides black / wood (abachi) / velvet (in a velvet colour), pipe panel black / wood, pipes a stain. */
export type Finish = { sides: "black" | "wood" | "velvet"; velvet?: string; panel: "black" | "wood"; stain?: string };

/** Row shapes as the API names them (PipeCreator: CaratShape, VShape, SlashShape+side, EqualSpacedShape, CustomShape, FreeShape). */
export type RowShape = "carat" | "v" | "slashRight" | "slashLeft" | "equal" | "custom" | "free";
export type RowAlign = "back" | "front" | "center";

/** One row (group) of a rank as the user sets it; same fields as the 3D panel "Place rank" in PipeCreator. */
export type RowSpec = {
  firstPipe: number; // first pipe number of the row (row 1 = 1)
  shape: RowShape;
  align: RowAlign;
  back?: number; // mm from the back wall to the back of the row
  left?: number; // mm from the left edge to the first pipe
  right?: number; // mm from the right edge to the last pipe
  order?: number[]; // custom: pipe numbers from left to right
};

export type RankPlacement = { y?: number; rows?: RowSpec[] };

/** A standard setup (setups/*.json in the PipeCreator repo, sent with the catalog): the same shape as a configure request,
 *  with a name and a description. The visitor opens one as a starting point and changes what he likes. */
export type SetupRank = { template: string; from: number; to: number; placement?: RankPlacement };
export type Setup = {
  id: string;
  name: string;
  description?: string;
  chest: { size?: string; x?: number; y?: number };
  ranks: SetupRank[];
  together?: number;
};

export type ConfigureRequest = {
  chest: { size?: string; x?: number; y?: number };
  ranks: { template: string; from: number; to: number; placement?: RankPlacement }[];
  together?: number;
  finish?: Finish;
};

export type QuoteLine = { item: string; qty: number; unit: number; total: number };

export type PlacedPipe = { nr: number; note: string; midi: number; row: number; x: number; z: number; top: number; w: number; d: number };
export type PlacedRow = Required<Pick<RowSpec, "firstPipe" | "shape" | "align" | "back" | "left" | "right" | "order">>;
export type PlacedRank = { rankNr: number; name: string; template?: string; yFrom: number; yTo: number; rows: PlacedRow[]; pipes: PlacedPipe[] };

export type ConfigureResponse = {
  id: string;
  ok: boolean;
  warnings: string[];
  placement: { pipes: number; smv: number; chests: number; blowers: number; depthNeeded: number; chest: { x: number; y: number } };
  glbUrl?: string;
  photoUrl?: string; // present when the API host has PipeRender
  ranks: PlacedRank[];
  quote: { lines: QuoteLine[]; totalExcl: number; vat: number; totalIncl: number; currency: string; vatPct: number };
};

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
