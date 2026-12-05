import { LETTERS } from "@/components/Logo";

/**
 * The configuration sheet: one A4 page with the 3D view, the configuration and the estimate, in two forms with the same
 * design: printed (an HTML page in a hidden frame) and as a PDF written by hand (PDF 1.4: Helvetica in WinAnsi, a JPEG,
 * vector shapes and the DECAP wordmark as vector paths), so no PDF library is needed. Browser only.
 */

export type SheetData = {
  title: string; // the setup name, or "Your own chest"
  subtitle: string; // "1400 x 700 mm chest, 183 pipes, 183 smARTvalves"
  date: string;
  id: string;
  image: string; // PNG data URL of the 3D view (transparent background)
  specs: { label: string; value: string }[];
  ranks: { name: string; range: string; pipes: string }[];
  finish: { label: string; value: string; color: string; wood?: boolean }[];
  quote: { item: string; amount: string }[];
  totals: { label: string; amount: string }[]; // excl. VAT, VAT
  total: { label: string; amount: string }; // incl. VAT
  note: string;
  /** the header, the band, the link and the document title; default the smARTvalve chest (CHEST_BRAND) */
  brand?: SheetBrand;
  /** the sheet's fixed words in the visitor's language; default English (SHEET_TEXT) */
  text?: SheetText;
};

/** The sheet's own headings and footer words. */
export type SheetText = {
  configuration: string;
  ranks: string;
  finish: string;
  estimate: string;
  configId: string;
  continueAt: string;
  country: string;
};

export const SHEET_TEXT: SheetText = {
  configuration: "YOUR CONFIGURATION",
  ranks: "RANKS",
  finish: "FINISH",
  estimate: "ESTIMATE",
  configId: "Configuration",
  continueAt: "Continue or ask us about it at ",
  country: "Belgium",
};

/** What makes a sheet the chest's or the pipes': the label top right, the coloured band, the link in the footer. */
export type SheetBrand = { heading: string; docTitle: string; link: string; bar: string[]; imageAlt: string };

export const CHEST_BRAND: SheetBrand = {
  heading: "smARTvalve chest configuration",
  docTitle: "Decap smARTvalve chest",
  link: "decap.be/configurator",
  bar: ["#3b82f6", "#a855f7", "#ec4899", "#ef4444", "#f97316", "#eab308"], // the smARTvalve gradient (globals.css)
  imageAlt: "Your chest in 3D",
};

/** Name, address (the country comes from SheetText), phone, email. */
const contact = (country: string) => ["Decap Herentals", `Langepad 51C, 2200 Herentals, ${country}`, "+32 14 22 44 94", "info@decap.be"];
const INK = "#0a0a0a";
const MUTED = "#5f5f5f";
const LINE = "#e2e2e2";

/* ---------------- the 3D image ---------------- */

/**
 * The 3D capture, cropped to the organ (the canvas is wide and mostly empty) and set on a light studio background:
 * a soft pool of light, so the transparent PNG prints as a product photo and not on black.
 */
async function studioImage(png: string, aspect: number): Promise<{ jpeg: string; bytes: Uint8Array; w: number; h: number }> {
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("image"));
    img.src = png;
  });
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  // bounding box of everything that is not transparent (the organ, the person, the shadow), on a reduced copy
  const step = Math.max(1, Math.round(Math.max(sw, sh) / 600));
  const scan = document.createElement("canvas");
  scan.width = Math.ceil(sw / step);
  scan.height = Math.ceil(sh / step);
  const sctx = scan.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0, scan.width, scan.height);
  const px = sctx.getImageData(0, 0, scan.width, scan.height).data;
  let x0 = scan.width, y0 = scan.height, x1 = -1, y1 = -1;
  for (let y = 0; y < scan.height; y++)
    for (let x = 0; x < scan.width; x++)
      if (px[(y * scan.width + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  let bx = 0, by = 0, bw = sw, bh = sh;
  if (x1 >= x0 && y1 >= y0) {
    bx = x0 * step;
    by = y0 * step;
    bw = (x1 - x0 + 1) * step;
    bh = (y1 - y0 + 1) * step;
  }
  // output: the given aspect, the organ fitted with a margin
  const W = 2000;
  const H = Math.round(W / aspect);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d")!;
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.62, 0, W * 0.5, H * 0.62, W * 0.62);
  bg.addColorStop(0, "#fbfaf8");
  bg.addColorStop(0.55, "#efede8");
  bg.addColorStop(1, "#dedad2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const pad = 0.1;
  const scale = Math.min((W * (1 - 2 * pad)) / bw, (H * (1 - 2 * pad)) / bh);
  const dw = bw * scale;
  const dh = bh * scale;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, bx, by, bw, bh, (W - dw) / 2, (H - dh) / 2 + H * 0.02, dw, dh);
  const jpeg = out.toDataURL("image/jpeg", 0.92);
  const bin = atob(jpeg.slice(jpeg.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { jpeg, bytes, w: W, h: H };
}

/* ---------------- print ---------------- */

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function swatchCss(f: SheetData["finish"][number]) {
  return f.wood ? `repeating-linear-gradient(100deg, ${f.color} 0 3px, #c9a46e 3px 4px)` : f.color;
}

function sheetHtml(d: SheetData, imageJpeg: string) {
  const B = d.brand ?? CHEST_BRAND;
  const T = d.text ?? SHEET_TEXT;
  const CONTACT = contact(T.country);
  const logo = `<svg viewBox="0 0 129 22" class="logo" aria-label="Decap">${LETTERS.map((p) => `<path d="${p}"/>`).join("")}</svg>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(B.docTitle)} - ${esc(d.title)}</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:${INK};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;padding:14mm 15.5mm 11mm;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;justify-content:space-between;align-items:flex-end}
.logo{height:5mm;fill:${INK}}
.meta{text-align:right;font-size:8.5pt;line-height:1.45;color:${MUTED}}
.meta b{color:${INK};font-weight:700}
.rule{height:1mm;border-radius:1mm;margin:4.5mm 0 7mm;background:linear-gradient(to right,${B.bar.join(",")})}
h1{font-size:25pt;line-height:1.05;letter-spacing:-.02em;font-weight:700}
.sub{margin-top:2mm;font-size:10.5pt;color:${MUTED}}
.hero{flex:none;margin-top:5mm;width:100%;aspect-ratio:1.8;border-radius:4mm;overflow:hidden}
.hero img{width:100%;height:100%;object-fit:contain;display:block}
.cols{margin-top:7mm;display:grid;grid-template-columns:1fr 1fr;gap:9mm;align-content:start}
h2{font-size:8pt;font-weight:700;letter-spacing:.04em;color:${MUTED};margin-bottom:2.5mm}
.group+.group{margin-top:4.5mm}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:4mm;font-size:9pt;line-height:1.3;padding:1.25mm 0;border-top:.25mm solid ${LINE}}
.row:last-child{border-bottom:.25mm solid ${LINE}}
.row span:first-child{color:${MUTED}}
.row b{font-weight:600}
.rank b{font-weight:700;color:${INK};display:inline-block;min-width:24mm}
.rank small{color:${MUTED};font-size:9pt}
.sw{display:inline-block;width:3.2mm;height:3.2mm;border-radius:.8mm;vertical-align:-.5mm;margin-right:1.6mm;box-shadow:inset 0 0 0 .2mm rgba(0,0,0,.18)}
.q{display:flex;justify-content:space-between;gap:4mm;font-size:9pt;line-height:1.3;padding:1.25mm 0;border-top:.25mm solid ${LINE}}
.q span:first-child{color:${MUTED}}
.t{display:flex;justify-content:space-between;font-size:9.5pt;padding:1.2mm 0}
.t span:first-child{color:${MUTED}}
.total{margin-top:3mm;background:${INK};color:#fff;border-radius:3mm;padding:4mm 4.5mm;display:flex;justify-content:space-between;align-items:baseline}
.total span{font-size:9.5pt;opacity:.8}
.total b{font-size:17pt;letter-spacing:-.01em}
.note{margin-top:3mm;font-size:8pt;line-height:1.45;color:${MUTED}}
footer{margin-top:auto;padding-top:3.5mm;border-top:.25mm solid ${LINE};display:flex;justify-content:space-between;gap:6mm;font-size:7.8pt;line-height:1.5;color:${MUTED}}
footer b{color:${INK}}
footer .r{text-align:right}
</style></head><body><div class="page">
<header>${logo}<div class="meta"><b>${esc(B.heading)}</b><br>${esc(d.date)}</div></header>
<div class="rule"></div>
<h1>${esc(d.title)}</h1><p class="sub">${esc(d.subtitle)}</p>
<div class="hero"><img src="${imageJpeg}" alt="${esc(B.imageAlt)}"></div>
<div class="cols">
<div>
<div class="group"><h2>${esc(T.configuration)}</h2>${d.specs.map((s) => `<div class="row"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("")}</div>
<div class="group"><h2>${esc(T.ranks)}</h2>${d.ranks.map((r) => `<div class="row rank"><span><b>${esc(r.name)}</b><small>${esc(r.range)}</small></span><span>${esc(r.pipes)}</span></div>`).join("")}</div>
<div class="group"><h2>${esc(T.finish)}</h2>${d.finish.map((f) => `<div class="row"><span>${esc(f.label)}</span><b><i class="sw" style="background:${swatchCss(f)}"></i>${esc(f.value)}</b></div>`).join("")}</div>
</div>
<div>
<h2>${esc(T.estimate)}</h2>
${d.quote.map((q) => `<div class="q"><span>${esc(q.item)}</span><span>${esc(q.amount)}</span></div>`).join("")}
<div style="border-top:.25mm solid ${LINE};margin-top:0;padding-top:1.5mm">${d.totals.map((t) => `<div class="t"><span>${esc(t.label)}</span><span>${esc(t.amount)}</span></div>`).join("")}</div>
<div class="total"><span>${esc(d.total.label)}</span><b>${esc(d.total.amount)}</b></div>
<p class="note">${esc(d.note)}</p>
</div>
</div>
<footer><div><b>${esc(CONTACT[0])}</b><br>${esc(CONTACT[1])}<br>${esc(CONTACT[2])}, ${esc(CONTACT[3])}</div><div class="r">${esc(T.configId)} ${esc(d.id)}<br>${esc(T.continueAt)}<b>${esc(B.link)}</b></div></footer>
</div></body></html>`;
}

/** Prints the sheet from a hidden frame: no new window, so no popup blocker. */
export async function printSheet(d: SheetData) {
  const img = await studioImage(d.image, 1.8);
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(sheetHtml(d, img.jpeg));
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60000);
  };
  const pic = doc.querySelector("img");
  if (pic && !pic.complete) pic.addEventListener("load", () => setTimeout(go, 50), { once: true });
  else setTimeout(go, 50);
}

/* ---------------- PDF ---------------- */

/**
 * French and other locales format numbers with a narrow no-break space ("5 735 €"), which WinAnsi does not have:
 * every kind of space becomes a plain one (also for measuring the text).
 */
const pdfSpaces = (s: string) => s.replace(/[\u00a0\u2007\u2009\u202f]/g, " ");

/** WinAnsi bytes for a PDF string: the euro sign and typographic marks mapped, ( ) \ escaped, the rest as '?'. */
const WINANSI: Record<string, number> = { "€": 0x80, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
function pdfText(s: string): string {
  let out = "";
  for (const ch of pdfSpaces(s)) {
    const code = WINANSI[ch] ?? ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (code < 32 || code > 255) out += "?";
    else out += String.fromCharCode(code);
  }
  return out;
}

/** Text width in points. Arial has the same widths as Helvetica, so the browser's canvas measures it. */
let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(s: string, size: number, bold: boolean) {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  measureCtx!.font = `${bold ? "bold " : ""}100px Arial, Helvetica, sans-serif`;
  return (measureCtx!.measureText(pdfSpaces(s)).width / 100) * size;
}

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(3)).join(" ");
}

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return "#" + [ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** SVG path data (absolute M L H V C Z, as the wordmark uses) -> PDF path operators, scaled and placed. */
function svgPathToPdf(d: string, ox: number, oy: number, k: number) {
  const tokens = d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let cmd = "";
  const out: string[] = [];
  const X = (x: number) => (ox + x * k).toFixed(2);
  const Y = (y: number) => (oy - y * k).toFixed(2); // SVG y down, PDF y up
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++].toUpperCase();
    if (cmd === "M") {
      cx = num(); cy = num(); out.push(`${X(cx)} ${Y(cy)} m`); cmd = "L";
    } else if (cmd === "L") {
      cx = num(); cy = num(); out.push(`${X(cx)} ${Y(cy)} l`);
    } else if (cmd === "H") {
      cx = num(); out.push(`${X(cx)} ${Y(cy)} l`);
    } else if (cmd === "V") {
      cy = num(); out.push(`${X(cx)} ${Y(cy)} l`);
    } else if (cmd === "C") {
      const a = [num(), num(), num(), num(), num(), num()];
      cx = a[4]; cy = a[5];
      out.push(`${X(a[0])} ${Y(a[1])} ${X(a[2])} ${Y(a[3])} ${X(a[4])} ${Y(a[5])} c`);
    } else if (cmd === "Z") {
      out.push("h"); cmd = "";
    } else i++;
  }
  return out.join(" ");
}

function roundedRect(x: number, y: number, w: number, h: number, r: number) {
  const k = 0.5523 * r;
  const f = (n: number) => n.toFixed(2);
  return [
    `${f(x + r)} ${f(y)} m`,
    `${f(x + w - r)} ${f(y)} l`,
    `${f(x + w - r + k)} ${f(y)} ${f(x + w)} ${f(y + r - k)} ${f(x + w)} ${f(y + r)} c`,
    `${f(x + w)} ${f(y + h - r)} l`,
    `${f(x + w)} ${f(y + h - r + k)} ${f(x + w - r + k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c`,
    `${f(x + r)} ${f(y + h)} l`,
    `${f(x + r - k)} ${f(y + h)} ${f(x)} ${f(y + h - r + k)} ${f(x)} ${f(y + h - r)} c`,
    `${f(x)} ${f(y + r)} l`,
    `${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h`,
  ].join(" ");
}

export async function makeSheetPdf(d: SheetData): Promise<Blob> {
  const B = d.brand ?? CHEST_BRAND;
  const T = d.text ?? SHEET_TEXT;
  const CONTACT = contact(T.country);
  const GRADIENT = B.bar.length > 1 ? B.bar : [B.bar[0] ?? INK, B.bar[0] ?? INK];
  const LINK = B.link;
  const W = 595.28;
  const H = 841.89;
  const M = 44;
  const CW = W - 2 * M;
  const img = await studioImage(d.image, 1.6);
  const c: string[] = [];
  const mm = (v: number) => (v * 72) / 25.4;

  const text = (s: string, x: number, y: number, size: number, opt: { bold?: boolean; color?: string; align?: "left" | "right" } = {}) => {
    const bold = !!opt.bold;
    const w = textWidth(s, size, bold) + (s.match(/€/g)?.length ?? 0) * size * 0.2;
    let tx = opt.align === "right" ? x - w : x;
    // The euro sign is drawn as its own piece and the rest placed after it by our own measure: PDF viewers differ in
    // the width they give the euro in the standard Helvetica, and would otherwise overlap the digits.
    for (const piece of s.split(/(€)/).filter(Boolean)) {
      c.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(opt.color ?? INK)} rg ${tx.toFixed(2)} ${y.toFixed(2)} Td (${pdfText(piece)}) Tj ET`);
      tx += textWidth(piece, size, bold) + (piece === "€" ? size * 0.2 : 0);
    }
  };
  /** Fits a string into a width: shortened with "..." if needed. */
  const fit = (s: string, size: number, bold: boolean, max: number) => {
    if (textWidth(s, size, bold) <= max) return s;
    let t = s;
    while (t.length > 1 && textWidth(t + "...", size, bold) > max) t = t.slice(0, -1);
    return t.trimEnd() + "...";
  };
  const hline = (x: number, y: number, w: number, color = LINE, width = 0.6) => c.push(`${rgb(color)} RG ${width} w ${x.toFixed(2)} ${y.toFixed(2)} m ${(x + w).toFixed(2)} ${y.toFixed(2)} l S`);
  const fillRect = (x: number, y: number, w: number, h: number, color: string) => c.push(`${rgb(color)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);

  // a white page (without it, some viewers show the page transparent, i.e. black)
  c.push(`1 1 1 rg 0 0 ${W} ${H} re f`);

  // header: wordmark left, label and date right
  let y = H - M;
  const logoH = 14;
  const k = logoH / 22;
  c.push(`${rgb(INK)} rg ${LETTERS.map((p) => svgPathToPdf(p, M, y, k)).join(" ")} f*`);
  text(B.heading, W - M, y - 7, 8.5, { bold: true, align: "right" });
  text(d.date, W - M, y - 18.5, 8.5, { color: MUTED, align: "right" });
  y -= logoH + 12;

  // the smARTvalve gradient, as thin slices
  const steps = 160;
  for (let s = 0; s < steps; s++) {
    const t = s / (steps - 1);
    const seg = t * (GRADIENT.length - 1);
    const a = Math.min(GRADIENT.length - 2, Math.floor(seg));
    fillRect(M + (CW * s) / steps, y - 3, CW / steps + 0.4, 3, mix(GRADIENT[a], GRADIENT[a + 1], seg - a));
  }
  y -= 3 + 26;

  // title and subtitle
  text(fit(d.title, 25, true, CW), M, y - 18, 25, { bold: true });
  y -= 18 + 17;
  text(fit(d.subtitle, 10.5, false, CW), M, y, 10.5, { color: MUTED });
  y -= 16;

  // the image, rounded corners
  const imgH = CW / 1.6;
  y -= imgH;
  c.push(`q ${roundedRect(M, y, CW, imgH, mm(4))} W n ${CW.toFixed(2)} 0 0 ${imgH.toFixed(2)} ${M} ${y.toFixed(2)} cm /Im1 Do Q`);
  y -= 24;

  // two columns
  const gap = 26;
  const colW = (CW - gap) / 2;
  const L = M;
  const R = M + colW + gap;
  const rowH = 16.5;
  const head = (s: string, x: number, yy: number) => text(s, x, yy, 7.5, { bold: true, color: MUTED });
  let ly = y;
  const rowsLeft = (title: string, rows: { label: string; value: string; swatch?: SheetData["finish"][number] }[]) => {
    head(title, L, ly);
    ly -= 8;
    for (const r of rows) {
      hline(L, ly, colW);
      text(fit(r.label, 9, false, colW * 0.45), L, ly - 11.5, 9, { color: MUTED });
      const vx = L + colW;
      text(r.value, vx, ly - 11.5, 9, { bold: true, align: "right" });
      if (r.swatch) {
        const sw = 8;
        const sx = vx - textWidth(r.value, 9, true) - sw - 5;
        c.push(`q ${roundedRect(sx, ly - 12.5, sw, sw, 1.6)} W n`);
        fillRect(sx, ly - 12.5, sw, sw, r.swatch.color);
        if (r.swatch.wood) for (let s = 0; s < 4; s++) fillRect(sx + 1.2 + s * 2, ly - 12.5, 0.5, sw, "#c9a46e");
        c.push("Q");
        c.push(`q ${rgb("#bdbdbd")} RG 0.3 w ${roundedRect(sx, ly - 12.5, sw, sw, 1.6)} S Q`);
      }
      ly -= rowH;
    }
    hline(L, ly, colW);
    ly -= 18;
  };
  rowsLeft(T.configuration, d.specs);
  // ranks: name bold, range and pipes
  head(T.ranks, L, ly);
  ly -= 8;
  for (const r of d.ranks) {
    hline(L, ly, colW);
    text(fit(r.name, 9, true, colW * 0.4), L, ly - 11.5, 9, { bold: true });
    text(r.range, L + colW * 0.4, ly - 11.5, 9, { color: MUTED });
    text(r.pipes, L + colW, ly - 11.5, 9, { align: "right" });
    ly -= rowH;
  }
  hline(L, ly, colW);
  ly -= 18;
  rowsLeft(
    T.finish,
    d.finish.map((f) => ({ label: f.label, value: f.value, swatch: f })),
  );

  // right: the estimate
  let ry = y;
  head(T.estimate, R, ry);
  ry -= 8;
  for (const q of d.quote) {
    hline(R, ry, colW);
    const amountW = textWidth(q.amount, 8.8, false);
    text(fit(q.item, 8.8, false, colW - amountW - 10), R, ry - 11.5, 8.8, { color: MUTED });
    text(q.amount, R + colW, ry - 11.5, 8.8, { align: "right" });
    ry -= rowH;
  }
  hline(R, ry, colW);
  ry -= 4;
  for (const t of d.totals) {
    text(t.label, R, ry - 11, 9, { color: MUTED });
    text(t.amount, R + colW, ry - 11, 9, { align: "right" });
    ry -= 15;
  }
  ry -= 6;
  const boxH = 38;
  c.push(`${rgb(INK)} rg ${roundedRect(R, ry - boxH, colW, boxH, 7)} f`);
  text(d.total.label, R + 12, ry - boxH / 2 - 3.5, 9, { color: "#cfcfcf" });
  text(d.total.amount, R + colW - 12, ry - boxH / 2 - 5.5, 16, { bold: true, color: "#ffffff", align: "right" });
  ry -= boxH + 14;
  // the note, wrapped
  const words = d.note.split(" ");
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (textWidth(next, 7.8, false) > colW) {
      text(line, R, ry, 7.8, { color: MUTED });
      ry -= 11;
      line = w;
    } else line = next;
  }
  if (line) text(line, R, ry, 7.8, { color: MUTED });

  // footer
  const fy = M + 28;
  hline(M, fy + 12, CW);
  text(CONTACT[0], M, fy, 7.8, { bold: true });
  text(CONTACT[1], M, fy - 10.5, 7.8, { color: MUTED });
  text(`${CONTACT[2]}, ${CONTACT[3]}`, M, fy - 21, 7.8, { color: MUTED });
  text(`${T.configId} ${d.id}`, W - M, fy, 7.8, { color: MUTED, align: "right" });
  const cont = T.continueAt;
  text(LINK, W - M, fy - 10.5, 7.8, { bold: true, align: "right" });
  text(cont, W - M - textWidth(LINK, 7.8, true), fy - 10.5, 7.8, { color: MUTED, align: "right" });

  // the link on the footer text
  const linkAnnot = { x0: W - M - textWidth(LINK, 7.8, true), y0: fy - 13, x1: W - M, y1: fy - 3 };

  const content = c.join("\n");
  const enc = (t: string) => {
    const out = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i) & 0xff;
    return out;
  };
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (s: string | Uint8Array) => {
    const b = typeof s === "string" ? enc(s) : s;
    parts.push(b);
    length += b.length;
  };
  const obj = (n: number, body: string, stream?: Uint8Array) => {
    offsets[n] = length;
    push(`${n} 0 obj\n${body}\n`);
    if (stream) {
      push("stream\n");
      push(stream);
      push("\nendstream\n");
    }
    push("endobj\n");
  };
  push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Im1 7 0 R >> >> /Contents 4 0 R /Annots [8 0 R] >>`,
  );
  const contentBytes = enc(content);
  obj(4, `<< /Length ${contentBytes.length} >>`, contentBytes);
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(6, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  obj(7, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>`, img.bytes);
  obj(
    8,
    `<< /Type /Annot /Subtype /Link /Rect [${linkAnnot.x0.toFixed(2)} ${linkAnnot.y0.toFixed(2)} ${linkAnnot.x1.toFixed(2)} ${linkAnnot.y1.toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI (https://${LINK}) >> >>`,
  );
  obj(9, `<< /Title (${pdfText(`${B.docTitle} - ${d.title}`)}) /Author (Decap Herentals) /Creator (decap.be configurator) >>`);
  const xref = length;
  let table = "xref\n0 10\n0000000000 65535 f \n";
  for (let n = 1; n <= 9; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size 10 /Root 1 0 R /Info 9 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
