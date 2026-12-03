/**
 * The chest built here must be the chest PipeCreator's 3D engine draws (u_FlightCase + u_3DEngine).
 * fixtures/delphi-chests.json = per chest size the area and vertex count of every material and every placement of the
 * black parts, recorded from models made by PipeCreator (tools/configurator_record_chest_fixtures.py).
 * [2026-12-02] A fixture may carry the lid: `lid` = which parts were shown ({back, front}) and `highestPipe` = the top of
 * the highest pipe above the panel (the API's 'top'), as the recorder asked the render server (?lid=back,front).
 */
import { describe, expect, it } from "vitest";
import { buildChest, type V3 } from "./flightcase";
import chests from "./fixtures/delphi-chests.json";

type Fixture = {
  chest: [number, number];
  lid?: { back: boolean; front: boolean };
  highestPipe?: number;
  materials: Record<string, { area: number; vertices: number }>;
  placements: (string | number)[][];
};

/** Python round(): half to even */
function pyRound(v: number): number {
  const f = Math.floor(v);
  const d = v - f;
  if (Math.abs(d - 0.5) > 1e-9) return Math.round(v);
  return f % 2 === 0 ? f : f + 1;
}

function area(a: V3, b: V3, c: V3) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return Math.hypot(n[0], n[1], n[2]) / 2;
}

describe("chest = PipeCreator's chest", () => {
  for (const f of chests as unknown as Fixture[]) {
    const lidText = f.lid ? ` lid ${[f.lid.back && "back", f.lid.front && "front"].filter(Boolean).join("+") || "none"}` : "";
    it(`${f.chest[0]} x ${f.chest[1]} mm${lidText}`, () => {
      const g = buildChest(f.chest[0], f.chest[1], 30, false, f.lid ? { ...f.lid, highestPipe: f.highestPipe ?? 0 } : undefined);
      for (const [mat, want] of Object.entries(f.materials)) {
        const tris: [V3, V3, V3][] = [];
        for (const q of g.quads) if (q.mat === mat) tris.push([q.p[0], q.p[1], q.p[2]], [q.p[0], q.p[2], q.p[3]]);
        if (mat === "alu")
          for (let i = 0; i + 8 < g.alu.length; i += 9)
            tris.push([
              [g.alu[i], g.alu[i + 1], g.alu[i + 2]],
              [g.alu[i + 3], g.alu[i + 4], g.alu[i + 5]],
              [g.alu[i + 6], g.alu[i + 7], g.alu[i + 8]],
            ]);
        const seen = new Set<string>();
        let a = 0;
        const verts = new Set<string>();
        for (const t of tris) {
          const k = t.map((v) => v.map((c) => pyRound(c * 100)).join(",")).sort().join("|");
          if (seen.has(k)) continue;
          seen.add(k);
          a += area(...t);
          for (const v of t) verts.add(v.map((c) => pyRound(c * 20)).join(","));
        }
        expect(Math.abs(a - want.area), `${mat} area ${a} vs ${want.area}`).toBeLessThan(2 + want.area * 1e-6);
        expect(verts.size, `${mat} vertices`).toBe(want.vertices);
      }
      const mine = g.placements
        .map((p) => [p.part, ...p.o.map((v) => Math.round(v * 100) / 100), ...[p.e1, p.e2, p.e3].flat().map((v) => Math.round(v * 1e4) / 1e4)])
        .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
      const want = [...f.placements].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
      expect(mine.length).toBe(want.length);
      for (let i = 0; i < want.length; i++) {
        expect(mine[i][0]).toBe(want[i][0]);
        for (let k = 1; k < want[i].length; k++) expect(Math.abs((mine[i][k] as number) - (want[i][k] as number))).toBeLessThan(0.02);
      }
    });
  }
});
