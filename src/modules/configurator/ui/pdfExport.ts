/**
 * [2026-12-02] 'Export PDF': one A4 page with the 3D view and the summary of the configuration, written by hand (PDF 1.4:
 * a JPEG image object + Helvetica text in WinAnsi), so no PDF library is needed. Runs in the browser only.
 */

type PdfInput = {
  title: string;
  subtitle: string;
  imagePng: string; // data URL of the 3D view (PNG)
  lines: string[];
  note: string;
};

/** PNG data URL -> JPEG bytes on a light background (a PNG with alpha would print black where it is transparent). */
async function pngToJpeg(png: string, bg: string): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("image"));
    img.src = png;
  });
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  const jpeg = c.toDataURL("image/jpeg", 0.9);
  const bin = atob(jpeg.slice(jpeg.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, w: c.width, h: c.height };
}

/** Text in a PDF string: WinAnsi bytes (the euro sign = 0x80), ( ) \ escaped, other characters as '?'. */
function pdfText(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch === "€" ? 0x80 : ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (code < 32 || code > 255) out += "?";
    else out += String.fromCharCode(code);
  }
  return out;
}

export async function makeConfigurationPdf(input: PdfInput): Promise<Blob> {
  const img = await pngToJpeg(input.imagePng, "#cecabf");
  const W = 595.28; // A4 portrait, points
  const H = 841.89;
  const margin = 48;
  const imgW = W - 2 * margin;
  const imgH = (imgW * img.h) / img.w;
  // page content: title, subtitle, image, lines, note
  let y = H - margin;
  const c: string[] = [];
  const text = (font: string, size: number, x: number, yy: number, s: string, grey = 0) =>
    c.push(`BT /${font} ${size} Tf ${grey} g ${x.toFixed(2)} ${yy.toFixed(2)} Td (${pdfText(s)}) Tj ET`);
  y -= 16;
  text("F2", 16, margin, y, input.title);
  y -= 15;
  text("F1", 10, margin, y, input.subtitle, 0.4);
  y -= 12 + imgH;
  c.push(`q ${imgW.toFixed(2)} 0 0 ${imgH.toFixed(2)} ${margin} ${y.toFixed(2)} cm /Im1 Do Q`);
  y -= 22;
  for (const l of input.lines) {
    text("F1", 11, margin, y, l);
    y -= 15;
  }
  y -= 6;
  text("F1", 9, margin, y, input.note, 0.4);
  const content = c.join("\n");

  // Latin-1, one byte per character: the text is already WinAnsi (the euro sign = 0x80); UTF-8 would turn that
  // into two bytes (C2 80 = 'A with circumflex' + euro)
  const enc = {
    encode(t: string): Uint8Array {
      const out = new Uint8Array(t.length);
      for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i) & 0xff;
      return out;
    },
  };
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (s: string | Uint8Array) => {
    const b = typeof s === "string" ? enc.encode(s) : s;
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
  push("%PDF-1.4\n%âãÏÓ\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Im1 7 0 R >> >> /Contents 4 0 R >>`);
  const contentBytes = enc.encode(content);
  obj(4, `<< /Length ${contentBytes.length} >>`, contentBytes);
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(6, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  obj(7, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>`, img.bytes);
  const xref = length;
  let table = `xref\n0 8\n0000000000 65535 f \n`;
  for (let n = 1; n <= 7; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

/** Offers the blob as a download. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
