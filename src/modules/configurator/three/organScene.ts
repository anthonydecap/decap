/**
 * The organ as a three.js scene, built in the browser (no model from a server): the pipes from the pipe library of each
 * rank template (public/configurator/pipes, cut out of PipeCreator's models) on the places the engine gives, and the chest
 * from flightcase.ts with the Adam Hall parts (public/configurator/flightcase/parts.glb).
 * The same scene PipeCreator's 3D engine exports: millimetres, glTF axes (X = -x of the drawing, Y up, Z towards the back),
 * every pipe a node "pipe:<n>" (n = drawing order: rank 1 pipe 1.., rank 2 ..), materials named as in its .glb ("wood",
 * "stained wood", "chest", "velvet", "pipe panel", "chest bottom", "black aluminium", "black hardware"), so OrganViewer
 * treats it like the model it loaded before.
 * Finishes as PipeCreator makes them: the stain recolours the wood texture (T3D_Engine.BeitsMaken), velvet is a seamless
 * fibre texture (T3D_Engine.FluweelTextuur), abachi on the chest and panel uses the wood texture at true scale on each face
 * (v3D_Draw4PPlane).
 */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { buildChest, type V3 } from "./flightcase";

export type OrganBuild = {
  chest: { x: number; y: number };
  /** top = the pipe's height above the panel (the API's 'top'); it sets the height of the lid */
  ranks: { template: string; pipes: { midi: number; x: number; z: number; top?: number }[] }[];
  finish: {
    sides: "black" | "wood" | "velvet";
    velvetColor?: string; // CSS colour
    panel: "black" | "wood";
    stain?: { color: string; strength: number }; // strength 0..100 (0 = natural)
  };
  /** [2026-12-02] the lid of the flightcase: which of its two parts to show (default none) */
  lid?: { back: boolean; front: boolean };
  /** [2026-12-04, website] loose pipes (the pipe configurator on the organ pipes page): no chest, no flightcase parts,
   *  the pipes stand on the floor. chest x/y then only set the drawing's origin (x = 0 left, y = 0 at the back). */
  noChest?: boolean;
  /** [2026-12-04, website] start view: direction from the target to the eye (scene axes); default PIPECREATOR_VIEW */
  view?: [number, number, number];
};

const PANEL_Z = 30; // the pipe panel of a configurator chest (u_Configurator: PPnl.Size.Z := 30)
const ABACHI_MM = 100; // T3D_Engine.HoutTextuurLaden: abachi texture width at true scale
const VELVET_MM = 1500;
const BLACK = new THREE.Color().setRGB(0.0018, 0.0018, 0.0018); // $FF060606 in linear light, as in PipeCreator's .glb

// [2026-12-03, website] the .glb files in public/configurator are meshopt-compressed (EXT_meshopt_compression)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltfCache = new Map<string, Promise<GLTF>>();
function loadGltf(url: string): Promise<GLTF> {
  let p = gltfCache.get(url);
  if (!p) {
    p = loader.loadAsync(url);
    gltfCache.set(url, p);
    p.catch(() => gltfCache.delete(url));
  }
  return p;
}

// ---------- coordinates: PipeCreator's drawing (mm, X from the panel centre, Y back -> front, Z up) -> scene
function sceneMap(pnlY: number) {
  const pt = (p: V3): THREE.Vector3 => new THREE.Vector3(-p[0], p[2], pnlY / 2 - p[1]);
  const dir = (d: V3): THREE.Vector3 => new THREE.Vector3(-d[0], d[2], -d[1]);
  return { pt, dir };
}

// ---------- textures made in the browser
const canvasCache = new Map<string, THREE.Texture>();

/** T3D_Engine.FluweelTextuur: grey around 82 %, three layers of soft spots and fine fibres, seamless (periodic noise). */
function velvetTexture(): THREE.Texture {
  const hit = canvasCache.get("velvet");
  if (hit) return hit;
  const N = 1024;
  const hash = (i: number, j: number, s: number) => {
    let h = (Math.imul(i >>> 0, 374761393) + Math.imul(j >>> 0, 668265263) + Math.imul(s >>> 0, 982451653)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return (h & 0xffff) / 65535;
  };
  const noise = (x: number, y: number, cel: number, s: number) => {
    const g = N / cel;
    const i0 = Math.floor(x / cel) % g, j0 = Math.floor(y / cel) % g;
    const i1 = (i0 + 1) % g, j1 = (j0 + 1) % g;
    let fx = (x % cel) / cel, fy = (y % cel) / cel;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    return (hash(i0, j0, s) * (1 - fx) + hash(i1, j0, s) * fx) * (1 - fy) + (hash(i0, j1, s) * (1 - fx) + hash(i1, j1, s) * fx) * fy;
  };
  const c = document.createElement("canvas");
  c.width = N;
  c.height = N;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let spot = 0.45 * noise(x, y, 256, 1) + 0.35 * noise(x, y, 64, 2) + 0.2 * noise(x, y, 16, 4);
      spot = spot * spot * (3 - 2 * spot);
      const fibre = (hash(x, y, 3) + hash((x + 1) % N, y, 3) + hash((x + 2) % N, y, 3)) / 3;
      const v = 0.82 + 0.17 * (spot * 2 - 1) + 0.05 * (fibre * 2 - 1);
      const g = Math.round(Math.min(Math.max(v, 0), 1) * 255);
      const o = (y * N + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = g;
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = false;
  canvasCache.set("velvet", t);
  return t;
}

/** T3D_Engine.BeitsMaken: per pixel = stain colour + (pixel - average wood colour) x k, mixed with the bare wood by strength. */
function stainedTexture(src: THREE.Texture, color: string, strength: number): THREE.Texture {
  const img = src.image as (ImageBitmap | HTMLImageElement | HTMLCanvasElement) & { width: number; height: number };
  const key = `stain|${img.width}x${img.height}|${color}|${strength}`;
  const hit = canvasCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img as CanvasImageSource, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  let sr = 0, sg = 0, sb = 0;
  const n = d.data.length / 4;
  for (let i = 0; i < d.data.length; i += 4) {
    sr += d.data[i];
    sg += d.data[i + 1];
    sb += d.data[i + 2];
  }
  const gm = [Math.floor(sr / n), Math.floor(sg / n), Math.floor(sb / n)];
  const bk = new THREE.Color(color);
  const bt = [Math.round(bk.r * 255), Math.round(bk.g * 255), Math.round(bk.b * 255)];
  const s = Math.min(Math.max(strength, 0), 100) / 100;
  const lb = bt[0] * 0.3 + bt[1] * 0.59 + bt[2] * 0.11;
  const lg = Math.max(1, gm[0] * 0.3 + gm[1] * 0.59 + gm[2] * 0.11);
  const k = Math.min(Math.max(0.35 + (0.65 * lb) / lg, 0.35), 1.2);
  for (let i = 0; i < d.data.length; i += 4)
    for (let ch = 0; ch < 3; ch++) {
      const px = d.data[i + ch];
      let v = bt[ch] + (px - gm[ch]) * k;
      v = px + (v - px) * s;
      d.data[i + ch] = Math.round(Math.min(Math.max(v, 0), 255));
    }
  ctx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = src.wrapS;
  t.wrapT = src.wrapT;
  t.flipY = src.flipY;
  canvasCache.set(key, t);
  return t;
}

// ---------- geometry helpers
class MeshBuffer {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, uv?: [number, number][]) {
    // winding counter-clockwise seen from the side the normal points to
    const g = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const pts = g.dot(n) >= 0 ? [a, b, c] : [a, c, b];
    const uvs = uv ? (g.dot(n) >= 0 ? uv : [uv[0], uv[2], uv[1]]) : undefined;
    pts.forEach((p, i) => {
      this.pos.push(p.x, p.y, p.z);
      this.nrm.push(n.x, n.y, n.z);
      if (uvs) this.uv.push(uvs[i][0], uvs[i][1]);
    });
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    if (this.uv.length) g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

/** v3D_Draw4PPlane: UV at true scale (mm) on a fixed 'random' spot per face; a face larger than the texture stretches it. */
function quadUV(p: V3[], texW: number, texH: number): [number, number][] {
  const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2];
  const bx = p[3][0] - p[0][0], by = p[3][1] - p[0][1], bz = p[3][2] - p[0][2];
  const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
  const U: number[] = [], V: number[] = [];
  let W = 0;
  for (const q of p) {
    if (nz >= nx && nz >= ny) { U.push(q[0]); V.push(q[1]); W = q[2]; }
    else if (nx >= ny) { U.push(q[1]); V.push(q[2]); W = q[0]; }
    else { U.push(q[0]); V.push(q[2]); W = q[1]; }
  }
  const umin = Math.min(...U), umax = Math.max(...U), vmin = Math.min(...V), vmax = Math.max(...V);
  const frac = (v: number) => v - Math.floor(v);
  const h = frac(Math.abs(Math.sin(umin * 12.9898 + vmin * 78.233 + W * 37.719)) * 43758.5453);
  const h2 = frac(h * 91.17 + 0.31);
  const su = Math.max(umax - umin, texW), sv = Math.max(vmax - vmin, texH);
  const ou = h * (1 - (umax - umin) / su), ov = h2 * (1 - (vmax - vmin) / sv);
  return p.map((_, k) => [ou + (U[k] - umin) / su, 1 - (ov + (V[k] - vmin) / sv)] as [number, number]);
}

/** T3D_Engine.GladNormalen: neighbours at the same place (0.01 mm) within 50 degrees are averaged (also reversed facets). */
function smoothNormals(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getY(i) * 100)},${Math.round(pos.getZ(i) * 100)}`;
    const l = groups.get(k);
    if (l) l.push(i);
    else groups.set(k, [i]);
  }
  const out = new Float32Array(pos.count * 3);
  for (const l of groups.values())
    for (const i of l) {
      const ax = nrm.getX(i), ay = nrm.getY(i), az = nrm.getZ(i);
      let sx = 0, sy = 0, sz = 0;
      for (const j of l) {
        const d = ax * nrm.getX(j) + ay * nrm.getY(j) + az * nrm.getZ(j);
        if (d >= 0.64) { sx += nrm.getX(j); sy += nrm.getY(j); sz += nrm.getZ(j); }
        else if (d <= -0.64) { sx -= nrm.getX(j); sy -= nrm.getY(j); sz -= nrm.getZ(j); }
      }
      const len = Math.hypot(sx, sy, sz);
      if (len > 1e-6) { out[i * 3] = sx / len; out[i * 3 + 1] = sy / len; out[i * 3 + 2] = sz / len; }
      else { out[i * 3] = ax; out[i * 3 + 1] = ay; out[i * 3 + 2] = az; }
    }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}

function std(name: string, color: THREE.Color, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, ...opts });
  m.name = name;
  return m;
}

/** Builds the whole organ. Loads (and caches) the pipe libraries of the ranks used and the parts of the flightcase. */
export async function buildOrganScene(b: OrganBuild): Promise<THREE.Group> {
  const pnlX = b.chest.x;
  const pnlY = b.chest.y;
  const { pt, dir } = sceneMap(pnlY);
  const root = new THREE.Group();
  root.name = "Organ";
  const templates = [...new Set(b.ranks.map((r) => r.template))];
  const [parts, ...libs] = await Promise.all([
    b.noChest ? null : loadGltf("/configurator/flightcase/parts.glb"),
    ...templates.map((t) => loadGltf(`/configurator/pipes/${t}.glb`)),
  ]);
  const libOf = new Map(templates.map((t, i) => [t, libs[i]]));

  // the abachi texture of the pipe library (256 x 2292; beech, of the feet and front blocks, is 256 x 1536)
  let abachi: THREE.Texture | null = null;
  for (const lib of libs)
    lib.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.MeshStandardMaterial;
      const img = m.map?.image as { width: number; height: number } | undefined;
      if (img && img.height / img.width > 8) abachi = abachi ?? m.map!;
    });

  // ---- pipes
  const stain = b.finish.stain && b.finish.stain.strength > 0 ? b.finish.stain : null;
  const stainedMats = new Map<THREE.Material, THREE.Material>();
  const pipeMaterial = (m: THREE.Material): THREE.Material => {
    if (!stain || !(m instanceof THREE.MeshStandardMaterial) || m.name !== "wood" || !m.map) return m;
    let s = stainedMats.get(m);
    if (!s) {
      const c = m.clone();
      c.map = stainedTexture(m.map, stain.color, stain.strength);
      c.name = "stained wood";
      stainedMats.set(m, c);
      s = c;
    }
    return s;
  };
  let node = 0;
  for (const rk of b.ranks) {
    const lib = libOf.get(rk.template);
    for (const p of rk.pipes) {
      node += 1;
      const src = lib?.scene.getObjectByName(`midi:${p.midi}`) ?? lib?.scene.getObjectByName(`midi${p.midi}`);
      if (!src) continue;
      const pipe = src.clone(true);
      pipe.name = `pipe:${node}`;
      pipe.userData.name = `pipe:${node}`;
      pipe.scale.setScalar(1000); // the library is in metres
      pipe.position.copy(pt([p.x - pnlX / 2, p.z, b.noChest ? 0 : PANEL_Z]));
      pipe.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = pipeMaterial(o.material as THREE.Material);
      });
      root.add(pipe);
    }
  }

  if (b.noChest || !parts) {
    root.updateMatrixWorld(true);
    return root;
  }

  // ---- the chest (+ the lid parts that are switched on; its height follows the highest pipe, as PipeCreator's engine)
  let highestPipe = 0;
  for (const rk of b.ranks) for (const p of rk.pipes) highestPipe = Math.max(highestPipe, p.top ?? 0);
  const chest = buildChest(pnlX, pnlY, PANEL_Z, false, { back: !!b.lid?.back, front: !!b.lid?.front, highestPipe });
  const sideWood = b.finish.sides === "wood";
  const sideVelvet = b.finish.sides === "velvet";
  const panelWood = b.finish.panel === "wood";
  const bufs = { chest: new MeshBuffer(), bottom: new MeshBuffer(), panel: new MeshBuffer(), alu: new MeshBuffer() };
  const woodTex = abachi as THREE.Texture | null;
  const texSize = (t: THREE.Texture | null, mm: number) => {
    const img = t?.image as { width: number; height: number } | undefined;
    return img ? [mm, (mm * img.height) / Math.max(1, img.width)] : [mm, mm];
  };
  for (const q of chest.quads) {
    const p = q.p.map(pt);
    const n = dir(q.n).normalize();
    let uv: [number, number][] | undefined;
    if ((q.mat === "chest" && sideWood) || (q.mat === "panel" && panelWood)) {
      const [tw, th] = texSize(woodTex, ABACHI_MM);
      uv = quadUV(q.p, tw, th);
    } else if (q.mat === "chest" && sideVelvet) uv = quadUV(q.p, VELVET_MM, VELVET_MM);
    bufs[q.mat].tri(p[0], p[1], p[2], n, uv && [uv[0], uv[1], uv[2]]);
    bufs[q.mat].tri(p[0], p[2], p[3], n, uv && [uv[0], uv[2], uv[3]]);
  }
  for (let i = 0; i + 8 < chest.alu.length; i += 9) {
    const a = pt([chest.alu[i], chest.alu[i + 1], chest.alu[i + 2]]);
    const c = pt([chest.alu[i + 3], chest.alu[i + 4], chest.alu[i + 5]]);
    const d = pt([chest.alu[i + 6], chest.alu[i + 7], chest.alu[i + 8]]);
    // counter-clockwise from outside in the drawing; the mirror of sceneMap turns it around
    const n = new THREE.Vector3().subVectors(d, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-12) continue;
    bufs.alu.tri(a, c, d, n.normalize());
  }
  const woodMat = (tex: THREE.Texture | null) => {
    const m = std("wood", new THREE.Color(1, 1, 1), { map: tex ?? undefined, roughness: 0.65, metalness: 0 });
    if (!tex) m.color.setRGB(0.55, 0.42, 0.25);
    return m;
  };
  let chestMat: THREE.Material;
  if (sideWood) chestMat = woodMat(woodTex);
  else if (sideVelvet) {
    const col = new THREE.Color(b.finish.velvetColor ?? "#121212");
    const m = new THREE.MeshPhysicalMaterial({
      name: "velvet",
      color: col,
      map: velvetTexture(),
      roughness: 1,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.45,
      sheenColor: col.clone().lerp(new THREE.Color(1, 1, 1), 0.35),
      side: THREE.DoubleSide,
    });
    chestMat = m;
  } else chestMat = std("chest", BLACK.clone(), { roughness: 0.4, metalness: 0 });
  const meshes: [keyof typeof bufs, THREE.Material][] = [
    ["chest", chestMat],
    ["bottom", std("chest bottom", BLACK.clone(), { roughness: 0.4, metalness: 0 })],
    ["panel", panelWood ? woodMat(woodTex) : std("pipe panel", BLACK.clone(), { roughness: 0.4, metalness: 0 })],
    ["alu", std("black aluminium", new THREE.Color().setRGB(0.0091, 0.0091, 0.0091), { roughness: 0.35, metalness: 0.6 })],
  ];
  for (const [k, mat] of meshes) {
    if (!bufs[k].pos.length) continue;
    const g = bufs[k].geometry();
    if (k === "alu") smoothNormals(g);
    const m = new THREE.Mesh(g, mat);
    m.name = `chest:${k}`;
    root.add(m);
  }
  // the black parts: shared meshes, one matrix per placement (as the .glb's instancing)
  for (const pl of chest.placements) {
    const src = parts.scene.getObjectByName(pl.part);
    if (!src) continue;
    const o = src.clone(true);
    const e1 = dir(pl.e1), e2 = dir(pl.e2), e3 = dir(pl.e3), at = pt(pl.o);
    o.matrixAutoUpdate = false;
    o.matrix.set(e1.x, e2.x, e3.x, at.x, e1.y, e2.y, e3.y, at.y, e1.z, e2.z, e3.z, at.z, 0, 0, 0, 1);
    o.name = `part:${pl.part}`;
    root.add(o);
  }
  root.updateMatrixWorld(true);
  return root;
}

/** PipeCreator's standard view (the camera it writes into its .glb): direction from the target to the eye. */
export const PIPECREATOR_VIEW = new THREE.Vector3(-0.2279, 0.3419, -0.9118).normalize();
