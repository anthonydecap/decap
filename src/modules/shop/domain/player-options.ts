/**
 * "Build your DecapPlayer": the ONE source for the options a buyer can tick and their prices.
 *
 * The configurator page shows these, the order route recomputes the price from them (never
 * from what the browser sends), and the feature IDs end up in the player licence
 * (`decaplic issue --features ...`), where the DecapPlayer reads them. Change prices, texts
 * and the order of the options HERE only.
 *
 * ★ ALL PRICES ARE PROPOSALS (Claude, 2026-12-16) - Tony sets the real prices in this file.
 *
 * - `base` is always part of a player licence and is not a checkbox. A player that already has
 *   an issued licence (or bought the base before) owns it.
 * - Feature IDs are lowercase letters, digits and dashes; never rename one that was sold
 *   (licences in the field carry them).
 * - `requires`: other option IDs that must be owned or chosen too (none yet).
 * - Pure module (no server-only): the page imports it for the live price, the server for the truth.
 */

export const PLAYER_OPTIONS_CURRENCY = "EUR";

export type PlayerOption = {
  /** Goes into the licence; the player reads it. */
  id: string;
  label: string;
  /** Including VAT, in cents. PROPOSAL. */
  priceCents: number;
  /** Other option IDs this one needs (owned or chosen in the same order). */
  requires: readonly string[];
  /** Display order on the page (lower first). */
  order: number;
};

/** Always included; charged once per player (when the player has no licence yet). */
export const PLAYER_BASE: PlayerOption = {
  id: "base",
  label: "DecapPlayer: plays your Decap music on the built-in sounds, Herentals virtual instrument, 1 stereo audio output",
  priceCents: 29_500, // PROPOSAL
  requires: [],
  order: 0,
};

/** The checkboxes. PROPOSED prices. */
export const PLAYER_OPTIONS: readonly PlayerOption[] = [
  { id: "midiout", label: "MIDI out to your organ or instruments", priceCents: 20_000, requires: [], order: 10 },
  { id: "audioout", label: "Several audio outputs (a separate output per part)", priceCents: 10_000, requires: [], order: 20 },
  { id: "remote", label: "Phone and tablet remote", priceCents: 25_000, requires: [], order: 30 },
  { id: "skin-antwerpen", label: "Virtual instrument: Decap Antwerpen 105-key Hammond", priceCents: 7_500, requires: [], order: 40 },
  { id: "screens", label: "Extra screens (book, instrument or video on another monitor)", priceCents: 7_500, requires: [], order: 50 },
  { id: "audioexport", label: "Export songs as audio (WAV/MP3)", priceCents: 5_000, requires: [], order: 60 },
  { id: "vst", label: "Use your own VST instruments", priceCents: 15_000, requires: [], order: 70 },
  { id: "expanders", label: "Expanders: organ-specific arrangements (Decap mappers)", priceCents: 15_000, requires: [], order: 80 },
  { id: "editor", label: "Arrangement Editor (edit books and arrangements)", priceCents: 50_000, requires: [], order: 90 },
];

/** The four existing editions, only as "quick picks" that tick a set of options. */
export type PlayerEdition = { id: string; label: string; features: readonly string[] };

const PLUS = ["midiout", "audioout"];
const PLUS_PLUS = [...PLUS, "remote"];
const PRO = [...PLUS_PLUS, "vst", "expanders", "screens", "audioexport"];
const STUDIO = [...PRO, "editor"];

export const PLAYER_EDITIONS: readonly PlayerEdition[] = [
  { id: "plus", label: "Plus", features: PLUS },
  { id: "plus-plus", label: "Plus+", features: PLUS_PLUS },
  { id: "pro", label: "Pro", features: PRO },
  { id: "studio", label: "Studio", features: STUDIO },
];

export const FEATURE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** Options in display order. */
export function sortedPlayerOptions(options: readonly PlayerOption[] = PLAYER_OPTIONS): PlayerOption[] {
  return [...options].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/** What a quote is computed from; the real one is the data above (tests pass their own). */
export type PlayerOptionsCatalog = { base: PlayerOption; options: readonly PlayerOption[] };
export const PLAYER_CATALOG: PlayerOptionsCatalog = { base: PLAYER_BASE, options: PLAYER_OPTIONS };

const OPTION_BY_ID = new Map(PLAYER_OPTIONS.map((o) => [o.id, o]));

export function isKnownFeature(id: string): boolean {
  return id === PLAYER_BASE.id || OPTION_BY_ID.has(id);
}

export class PlayerOptionsError extends Error {
  constructor(
    message: string,
    readonly details: { unknown?: string[]; missingRequirements?: { option: string; requires: string }[] } = {},
  ) {
    super(message);
    this.name = "PlayerOptionsError";
  }
}

export type PricedPlayerLine = {
  id: string;
  label: string;
  /** Catalogue price of the option. */
  listPriceCents: number;
  /** What this order charges: 0 when already owned. */
  chargedCents: number;
  owned: boolean;
};

export type PlayerOptionsQuote = {
  currency: string;
  /** Base first, then the chosen options in display order (owned ones included, at 0). */
  lines: PricedPlayerLine[];
  totalCents: number;
  /** What this order adds (may include "base"). */
  newFeatures: string[];
  /** Every feature the licence carries after this order, base excluded, in display order. */
  licenceFeatures: string[];
};

/**
 * Prices a selection for one player. `owned` = features the player already has (from issued
 * licences, paid orders, the waiting licence order); "base" in `owned` means the base is paid.
 * Owned options are shown ticked at 0; only new ones are charged. Unknown IDs and unmet
 * `requires` are rejected (never silently dropped).
 */
export function quotePlayerOptions(
  input: { selected: readonly string[]; owned: readonly string[] },
  catalog: PlayerOptionsCatalog = PLAYER_CATALOG,
): PlayerOptionsQuote {
  const BASE = catalog.base;
  const byId = new Map(catalog.options.map((o) => [o.id, o]));
  const selected = [...new Set(input.selected.map((s) => String(s)))].filter((id) => id !== BASE.id);
  const unknown = selected.filter((id) => !byId.has(id));
  if (unknown.length) {
    throw new PlayerOptionsError(`Unknown option${unknown.length > 1 ? "s" : ""}: ${unknown.slice(0, 5).map((u) => u.slice(0, 40)).join(", ")}`, { unknown });
  }
  // Owned features stay owned even if (wrongly) not sent; unknown owned IDs (an option that was
  // withdrawn) are kept in the licence but never priced.
  const owned = new Set(input.owned);
  const wanted = new Set([...selected, ...[...owned].filter((id) => byId.has(id))]);

  const missing: { option: string; requires: string }[] = [];
  for (const id of wanted) {
    for (const r of byId.get(id)?.requires ?? []) {
      if (r !== BASE.id && !wanted.has(r)) missing.push({ option: id, requires: r });
    }
  }
  if (missing.length) {
    throw new PlayerOptionsError(
      `Some options need another option: ${missing.map((m) => `${m.option} needs ${m.requires}`).join(", ")}`,
      { missingRequirements: missing },
    );
  }

  const baseOwned = owned.has(BASE.id);
  const lines: PricedPlayerLine[] = [
    { id: BASE.id, label: BASE.label, listPriceCents: BASE.priceCents, chargedCents: baseOwned ? 0 : BASE.priceCents, owned: baseOwned },
  ];
  for (const o of sortedPlayerOptions(catalog.options)) {
    if (!wanted.has(o.id)) continue;
    const isOwned = owned.has(o.id);
    lines.push({ id: o.id, label: o.label, listPriceCents: o.priceCents, chargedCents: isOwned ? 0 : o.priceCents, owned: isOwned });
  }
  const extraOwned = [...owned].filter((id) => id !== BASE.id && !byId.has(id)).sort();
  return {
    currency: PLAYER_OPTIONS_CURRENCY,
    lines,
    totalCents: lines.reduce((sum, l) => sum + l.chargedCents, 0),
    newFeatures: lines.filter((l) => !l.owned).map((l) => l.id),
    licenceFeatures: [...lines.filter((l) => l.id !== BASE.id).map((l) => l.id), ...extraOwned],
  };
}

/** Feature list as it goes into the licence: no base, known order, no duplicates. */
export function licenceFeatureList(features: Iterable<string>): string[] {
  const set = new Set([...features].filter((f) => f !== PLAYER_BASE.id && FEATURE_ID.test(f)));
  const known = sortedPlayerOptions().map((o) => o.id).filter((id) => set.has(id));
  const other = [...set].filter((id) => !OPTION_BY_ID.has(id)).sort();
  return [...known, ...other];
}
