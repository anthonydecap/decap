/** Types shared by the browser, the route handlers and the engine (the shape of the configurator API). */

export type CatalogRank = {
  template: string;
  name: string;
  pipeType: string;
  pipes: number;
  noteLow: number;
  noteHigh: number;
};

/** A colour the configurator offers (velvet of the chest sides, stain of the pipes); the list comes from PipeCreator. */
export type FinishColor = { name: string; color: string; strength?: number }; // strength: stains only, 0..100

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

/** [2026-12-02] Options with a surcharge (prices in prijzen.json 'lid' / 'cover'): the transport lid in two parts and the
 *  protective cover for the chest. Missing = not ordered. */
export type ChestOptions = { lid?: boolean; cover?: boolean };

export type ConfigureRequest = {
  chest: { size?: string; x?: number; y?: number };
  ranks: { template: string; from: number; to: number; placement?: RankPlacement }[];
  together?: number;
  finish?: Finish;
  options?: ChestOptions;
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
