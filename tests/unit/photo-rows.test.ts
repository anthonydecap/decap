import { describe, expect, it } from "vitest";
import { photoRows } from "@/lib/photo-rows";

const DESKTOP = { target: 3.1, max: 4.8 };
const PHONE = { target: 1.3, max: 1.55 };

/** The rows as lists of photo shapes, read back from the places. */
function rows(ratios: number[], fit: { target: number; max: number }) {
  const places = photoRows(ratios, fit);
  const out: number[][] = [];
  for (let i = 0; i < ratios.length; i += places[i].gaps + 1) out.push(ratios.slice(i, i + places[i].gaps + 1));
  return out;
}

describe("photoRows", () => {
  it("fills every row exactly and keeps the photos in order", () => {
    const shapes = [0.6, 0.75, 1, 1.33, 1.5, 1.78, 2.4];
    for (let n = 1; n <= 24; n++) {
      const ratios = Array.from({ length: n }, (_, i) => shapes[(i * 5 + n) % shapes.length]);
      for (const fit of [DESKTOP, PHONE]) {
        const places = photoRows(ratios, fit);
        expect(places).toHaveLength(n);
        for (let i = 0; i < n; i += places[i].gaps + 1) {
          const row = places.slice(i, i + places[i].gaps + 1);
          expect(row.every((p) => p.gaps === row.length - 1)).toBe(true);
          expect(row.reduce((sum, p) => sum + p.share, 0)).toBeCloseTo(1, 10);
        }
        expect(rows(ratios, fit).flat()).toEqual(ratios);
      }
    }
  });

  it("leaves no photo alone when it can share a row", () => {
    // Five accordions, all upright: one row, not four and one left over.
    expect(rows([0.6, 0.6, 0.6, 0.6, 0.914], DESKTOP)).toEqual([[0.6, 0.6, 0.6, 0.6, 0.914]]);
    // Landscape photos in any number: never a single one on a row of its own.
    for (let n = 2; n <= 20; n++) expect(rows(Array(n).fill(1.5), DESKTOP).every((r) => r.length > 1)).toBe(true);
  });

  it("keeps photos large enough on a phone", () => {
    expect(rows([0.75, 1.55, 0.657, 1.333, 1.822], PHONE)).toEqual([[0.75], [1.55], [0.657], [1.333], [1.822]]);
    expect(rows([0.6, 0.6, 0.6, 0.6], PHONE)).toEqual([[0.6, 0.6], [0.6, 0.6]]);
  });

  it("copes with an empty gallery", () => {
    expect(photoRows([], DESKTOP)).toEqual([]);
  });
});
