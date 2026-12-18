import { describe, expect, it } from "vitest";
import {
  isKnownFeature, licenceFeatureList, PLAYER_BASE, PLAYER_EDITIONS, PLAYER_OPTIONS, PlayerOptionsError, quotePlayerOptions, sortedPlayerOptions,
} from "@/modules/shop/domain/player-options";

const price = (id: string) => (id === PLAYER_BASE.id ? PLAYER_BASE.priceCents : PLAYER_OPTIONS.find((o) => o.id === id)!.priceCents);

describe("Build your DecapPlayer: option data", () => {
  it("has exactly the agreed feature IDs, all valid licence IDs, and editions built from them", () => {
    expect(PLAYER_BASE.id).toBe("base");
    expect(sortedPlayerOptions().map((o) => o.id)).toEqual([
      "midiout", "audioout", "remote", "skin-model-1970", "screens", "audioexport", "vst", "expanders", "editor",
    ]);
    for (const o of PLAYER_OPTIONS) {
      expect(o.id).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
      expect(o.priceCents).toBeGreaterThan(0);
      expect(Array.isArray(o.requires)).toBe(true);
    }
    expect(Object.fromEntries(PLAYER_EDITIONS.map((e) => [e.id, [...e.features].sort()]))).toEqual({
      plus: ["audioout", "midiout"],
      "plus-plus": ["audioout", "midiout", "remote"],
      pro: ["audioexport", "audioout", "expanders", "midiout", "remote", "screens", "vst"],
      studio: ["audioexport", "audioout", "editor", "expanders", "midiout", "remote", "screens", "vst"],
    });
    for (const e of PLAYER_EDITIONS) for (const f of e.features) expect(isKnownFeature(f)).toBe(true);
  });
});

describe("Build your DecapPlayer: price recomputation", () => {
  it("a new player pays the base plus every chosen option", () => {
    const q = quotePlayerOptions({ selected: ["remote", "midiout"], owned: [] });
    expect(q.totalCents).toBe(price("base") + price("midiout") + price("remote"));
    expect(q.lines.map((l) => l.id)).toEqual(["base", "midiout", "remote"]); // display order, base first
    expect(q.newFeatures).toEqual(["base", "midiout", "remote"]);
    expect(q.licenceFeatures).toEqual(["midiout", "remote"]); // base never goes into the licence list
    expect(q.currency).toBe("EUR");
  });

  it("the Studio quick pick costs the base plus all options", () => {
    const studio = PLAYER_EDITIONS.find((e) => e.id === "studio")!;
    const q = quotePlayerOptions({ selected: [...studio.features], owned: [] });
    expect(q.totalCents).toBe(PLAYER_BASE.priceCents + PLAYER_OPTIONS.filter((o) => o.id !== "skin-model-1970").reduce((s, o) => s + o.priceCents, 0));
  });

  it("rejects unknown feature IDs instead of dropping them", () => {
    expect(() => quotePlayerOptions({ selected: ["midiout", "free-everything"], owned: [] })).toThrow(PlayerOptionsError);
    try {
      quotePlayerOptions({ selected: ["hack"], owned: [] });
    } catch (e) {
      expect((e as PlayerOptionsError).details.unknown).toEqual(["hack"]);
    }
  });

  it("an upgrade charges only the new options; owned ones stay at 0", () => {
    const q = quotePlayerOptions({ selected: ["midiout", "remote", "vst"], owned: ["base", "midiout", "remote"] });
    expect(q.totalCents).toBe(price("vst"));
    expect(q.newFeatures).toEqual(["vst"]);
    expect(q.lines.filter((l) => l.owned).map((l) => [l.id, l.chargedCents])).toEqual([["base", 0], ["midiout", 0], ["remote", 0]]);
    expect(q.licenceFeatures).toEqual(["midiout", "remote", "vst"]);
  });

  it("owned options stay in the licence even when the browser leaves them out", () => {
    const q = quotePlayerOptions({ selected: ["editor"], owned: ["base", "remote"] });
    expect(q.totalCents).toBe(price("editor"));
    expect(q.licenceFeatures).toEqual(["remote", "editor"]);
  });

  it("enforces `requires` (owned or chosen in the same order)", () => {
    const catalog = {
      base: PLAYER_BASE,
      options: [
        { id: "a", label: "A", priceCents: 100, requires: [], order: 1 },
        { id: "b", label: "B", priceCents: 200, requires: ["a"], order: 2 },
      ],
    };
    expect(() => quotePlayerOptions({ selected: ["b"], owned: [] }, catalog)).toThrow(/b needs a/);
    expect(quotePlayerOptions({ selected: ["a", "b"], owned: [] }, catalog).totalCents).toBe(PLAYER_BASE.priceCents + 300);
    expect(quotePlayerOptions({ selected: ["b"], owned: ["base", "a"] }, catalog).totalCents).toBe(200);
  });

  it("licence feature lists drop base, duplicates and malformed IDs, in display order", () => {
    expect(licenceFeatureList(["vst", "base", "midiout", "vst", "Bad ID", "zz-old"])).toEqual(["midiout", "vst", "zz-old"]);
  });
});
