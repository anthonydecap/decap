/**
 * configurator-compress.mjs  [--check] [file.glb ...]
 *
 * [2026-12-03] Compresses the 3D files of the configurator in place with EXT_meshopt_compression (the format gltfpack
 * writes; three.js reads it with MeshoptDecoder, set in organScene.ts and OrganViewer.tsx). Vertex buffers and index
 * buffers only; textures, names, extras and materials stay as they are. Already compressed files are skipped, so the
 * script is safe to run again. Every compressed buffer is decoded again and compared byte for byte before the file is
 * written (--check: only report, write nothing).
 *
 * This is the LAST step of the export from PipeCreator: tools/configurator_pipe_meshes.py, configurator_flightcase_parts.py
 * and configurator_person_glb.py (PipeCreator repo) write the uncompressed .glb's; run this afterwards:
 *   node scripts/configurator-compress.mjs
 * Default files: public/configurator/pipes/*.glb, public/configurator/flightcase/parts.glb, public/configurator/person.glb.
 *
 * Textures: the pipe libraries reference the shared wood textures by file (wood_<hash>.png, written by the export). When a
 * wood_<hash>.webp lies next to it (made once from the PNG; Anthony's conversion, 2026-12-03), the .glb is switched to the
 * WebP (EXT_texture_webp, a fifth of the bytes) and the PNG is removed. A new texture hash without a .webp stays PNG and is
 * reported: convert it once (any PNG -> WebP tool, quality ~85) and run again.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptEncoder } from "meshoptimizer";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const EXT = "EXT_meshopt_compression";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "configurator");
const args = process.argv.slice(2);
const check = args.includes("--check");
let files = args.filter((a) => !a.startsWith("--"));
if (files.length === 0) {
  files = [
    ...readdirSync(join(root, "pipes")).filter((f) => f.endsWith(".glb")).map((f) => join(root, "pipes", f)),
    join(root, "flightcase", "parts.glb"),
    join(root, "person.glb"),
  ];
}

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a GLB");
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  let bin = Buffer.alloc(0);
  const off = 20 + jsonLen;
  if (off < buf.length) {
    const binLen = buf.readUInt32LE(off);
    bin = buf.subarray(off + 8, off + 8 + binLen);
  }
  return { json, bin };
}

function writeGlb(json, bin) {
  let js = Buffer.from(JSON.stringify(json), "utf8");
  while (js.length % 4) js = Buffer.concat([js, Buffer.from(" ")]);
  let bn = Buffer.from(bin);
  while (bn.length % 4) bn = Buffer.concat([bn, Buffer.alloc(1)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + js.length + 8 + bn.length, 8);
  const c0 = Buffer.alloc(8);
  c0.writeUInt32LE(js.length, 0);
  c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8);
  c1.writeUInt32LE(bn.length, 0);
  c1.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c0, js, c1, bn]);
}

/** Decoded = original? Attributes byte for byte; triangles up to a cyclic rotation of their three indices (the index codec
 *  may start a triangle at another corner: same triangle, same winding). */
function sameData(back, src, p) {
  if (back.length !== src.length) return false;
  if (p.mode !== "TRIANGLES") return Buffer.compare(Buffer.from(back), Buffer.from(src)) === 0;
  const A = p.stride === 2 ? new Uint16Array(src.buffer, src.byteOffset, p.count) : new Uint32Array(src.buffer, src.byteOffset, p.count);
  const B = p.stride === 2 ? new Uint16Array(back.buffer, back.byteOffset, p.count) : new Uint32Array(back.buffer, back.byteOffset, p.count);
  for (let t = 0; t < p.count; t += 3) {
    const a = [A[t], A[t + 1], A[t + 2]];
    const b = [B[t], B[t + 1], B[t + 2]];
    const ok = (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) || (a[0] === b[1] && a[1] === b[2] && a[2] === b[0]) || (a[0] === b[2] && a[1] === b[0] && a[2] === b[1]);
    if (!ok) return false;
  }
  return true;
}

/** wood_<hash>.png -> wood_<hash>.webp when that file exists; returns true when the JSON changed */
function webpTextures(path, json) {
  let changed = false;
  for (const [i, im] of (json.images ?? []).entries()) {
    if (!im.uri || !im.uri.toLowerCase().endsWith(".png")) continue;
    const webp = im.uri.slice(0, -4) + ".webp";
    if (!existsSync(join(dirname(path), webp))) {
      console.log(`${path}: no ${webp} next to ${im.uri}: texture stays PNG (convert it once, then run again)`);
      continue;
    }
    const png = join(dirname(path), im.uri);
    im.uri = webp;
    im.mimeType = "image/webp";
    for (const t of json.textures ?? []) if (t.source === i) t.extensions = { ...(t.extensions ?? {}), EXT_texture_webp: { source: i } };
    json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), "EXT_texture_webp"])];
    json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), "EXT_texture_webp"])];
    if (!check && existsSync(png)) unlinkSync(png);
    changed = true;
  }
  return changed;
}

function compress(path) {
  const before = statSync(path).size;
  const { json, bin } = readGlb(readFileSync(path));
  if ((json.extensionsUsed ?? []).includes(EXT)) {
    if (webpTextures(path, json)) {
      const out = writeGlb(json, bin);
      console.log(`${path}: already compressed, textures switched to WebP (${(out.length / 1e6).toFixed(2)} MB${check ? ", not written" : ""})`);
      if (!check) writeFileSync(path, out);
    } else console.log(`${path}: already compressed (${(before / 1e6).toFixed(2)} MB)`);
    return;
  }
  webpTextures(path, json);
  if ((json.buffers ?? []).length !== 1 || json.buffers[0].uri) throw new Error(`${path}: expected one GLB buffer`);
  const views = json.bufferViews ?? [];
  const accs = json.accessors ?? [];
  // which views an image uses (never compressed) and which accessors are triangle indices
  const imageViews = new Set((json.images ?? []).map((im) => im.bufferView).filter((v) => v !== undefined));
  const indexAcc = new Set();
  for (const m of json.meshes ?? [])
    for (const p of m.primitives ?? []) if (p.indices !== undefined && (p.mode === undefined || p.mode === 4)) indexAcc.add(p.indices);
  const uvAcc = new Set();
  for (const m of json.meshes ?? [])
    for (const p of m.primitives ?? []) for (const [k, i] of Object.entries(p.attributes ?? {})) if (k.startsWith("TEXCOORD")) uvAcc.add(i);
  const accOfView = new Map(); // view -> accessors
  accs.forEach((a, i) => {
    if (a.bufferView === undefined) return;
    if (!accOfView.has(a.bufferView)) accOfView.set(a.bufferView, []);
    accOfView.get(a.bufferView).push(i);
  });
  const plan = new Map(); // view -> {mode, count, stride, src, kind}
  let uvQuantized = 0;
  for (const [v, list] of accOfView) {
    if (imageViews.has(v) || list.length !== 1) continue;
    const a = accs[list[0]];
    if ((a.byteOffset ?? 0) !== 0 || a.sparse) continue;
    const bv = views[v];
    const elem = COMP_BYTES[a.componentType] * TYPE_N[a.type];
    const stride = bv.byteStride ?? elem;
    if (stride * a.count > bv.byteLength) continue;
    let src = bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + stride * a.count);
    if (indexAcc.has(list[0])) {
      if (a.type !== "SCALAR" || !(elem === 2 || elem === 4) || a.count % 3 !== 0 || bv.byteStride) continue;
      plan.set(v, { mode: "TRIANGLES", count: a.count, stride: elem, src, kind: `index${elem}` });
    } else {
      // float texture coordinates within 0..1 -> uint16 normalized (half the bytes, compresses far better); the precision
      // (1/65535 of the texture) is far below a pixel
      if (uvAcc.has(list[0]) && a.componentType === 5126 && a.type === "VEC2" && stride === 8) {
        const f = new Float32Array(src.buffer.slice(src.byteOffset, src.byteOffset + src.length));
        let ok = true;
        for (const x of f) if (!(x >= 0 && x <= 1)) ok = false;
        if (ok) {
          const u = new Uint16Array(f.length);
          for (let k = 0; k < f.length; k++) u[k] = Math.round(f[k] * 65535);
          src = Buffer.from(u.buffer);
          a.componentType = 5123;
          a.normalized = true;
          uvQuantized++;
          plan.set(v, { mode: "ATTRIBUTES", count: a.count, stride: 4, src, kind: "uv16" });
          continue;
        }
      }
      if (stride % 4 !== 0 || stride > 256) continue;
      plan.set(v, { mode: "ATTRIBUTES", count: a.count, stride, src, kind: `${a.componentType}/${a.type}` });
    }
  }
  // the new BIN: raw views copied; the compressible views GROUPED per (mode, stride) into one stream each (a pipe library has
  // 61 pipes x 12 small views: one big stream compresses far better and the JSON shrinks), the accessors point into the
  // group with a byteOffset. The decoded data lives in a 'fallback' buffer (index 1) that is never loaded (three's plugin
  // decodes straight from buffer 0).
  const parts = [];
  let binLen = 0;
  let virt = 0;
  const pad4 = () => {
    while (binLen % 4) {
      parts.push(Buffer.alloc(1));
      binLen++;
    }
  };
  const newViews = [];
  const viewMap = new Map(); // old view -> {view: new index, offset}
  views.forEach((bv, v) => {
    if (plan.has(v)) return;
    const data = bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
    newViews.push({ ...bv, buffer: 0, byteOffset: binLen });
    viewMap.set(v, { view: newViews.length - 1, offset: 0 });
    parts.push(data);
    binLen += data.length;
    pad4();
  });
  const groups = new Map(); // key -> {mode, stride, target, pieces: [{v, src, count}]}
  for (const [v, p] of plan) {
    const key = `${p.mode}|${p.stride}|${p.kind}|${views[v].target ?? ""}`;
    if (!groups.has(key)) groups.set(key, { mode: p.mode, stride: p.stride, target: views[v].target, pieces: [] });
    groups.get(key).pieces.push({ v, src: p.src, count: p.count });
  }
  for (const g of groups.values()) {
    const count = g.pieces.reduce((n, q) => n + q.count, 0);
    const src = new Uint8Array(count * g.stride);
    let off = 0;
    for (const q of g.pieces) {
      viewMap.set(q.v, { view: newViews.length, offset: off });
      src.set(new Uint8Array(q.src), off);
      off += q.count * g.stride;
    }
    const enc = g.mode === "TRIANGLES" ? MeshoptEncoder.encodeIndexBuffer(src, count, g.stride) : MeshoptEncoder.encodeVertexBuffer(src, count, g.stride);
    // proof: decode again and compare
    const back = new Uint8Array(count * g.stride);
    MeshoptDecoder.decodeGltfBuffer(back, count, g.stride, enc, g.mode);
    if (!sameData(back, src, { mode: g.mode, stride: g.stride, count })) throw new Error(`${path}: a ${g.mode} stream does not decode to the original`);
    const out = { buffer: 1, byteOffset: virt, byteLength: count * g.stride };
    if (g.target !== undefined) out.target = g.target;
    if (g.mode === "ATTRIBUTES") out.byteStride = g.stride;
    out.extensions = { [EXT]: { buffer: 0, byteOffset: binLen, byteLength: enc.length, byteStride: g.stride, count, mode: g.mode } };
    newViews.push(out);
    virt += out.byteLength;
    while (virt % 4) virt++;
    parts.push(Buffer.from(enc));
    binLen += enc.length;
    pad4();
  }
  for (const acc of accs) {
    if (acc.bufferView === undefined) continue;
    const m = viewMap.get(acc.bufferView);
    acc.bufferView = m.view;
    if (m.offset) acc.byteOffset = (acc.byteOffset ?? 0) + m.offset;
  }
  for (const im of json.images ?? []) if (im.bufferView !== undefined) im.bufferView = viewMap.get(im.bufferView).view;
  json.bufferViews = newViews;
  json.buffers = [{ byteLength: binLen }, { byteLength: virt, extensions: { [EXT]: { fallback: true } } }];
  const used = [EXT, ...(uvQuantized ? ["KHR_mesh_quantization"] : [])];
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), ...used])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), ...used])];
  const out = writeGlb(json, Buffer.concat(parts));
  console.log(`${path}: ${(before / 1e6).toFixed(2)} MB -> ${(out.length / 1e6).toFixed(2)} MB (${plan.size} of ${views.length} buffer views -> ${groups.size} compressed streams, ${uvQuantized} UV sets to uint16${check ? ", not written" : ""})`);
  if (!check) writeFileSync(path, out);
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
for (const f of files) compress(f);
