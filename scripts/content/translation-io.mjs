/**
 * Rich text ⇄ tagged text and model-driven walking of Prismic documents, for translating whole
 * documents (scripts/content/translate-*.mjs).
 *
 * Tagged text keeps formatting translatable: <b>…</b> strong, <i>…</i> em, <a n="0">…</a> a link
 * (n = index into the block's original link data, restored exactly), <l n="0">…</l> a label.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");

/** Field definitions per custom type and per slice variation, from the repo's models. */
export function loadModels() {
  const types = {};
  for (const t of readdirSync(join(ROOT, "customtypes"))) {
    const f = join(ROOT, "customtypes", t, "index.json");
    if (existsSync(f)) types[t] = Object.assign({}, ...Object.values(JSON.parse(readFileSync(f, "utf8")).json));
  }
  const slices = {};
  for (const s of readdirSync(join(ROOT, "src", "slices"))) {
    const f = join(ROOT, "src", "slices", s, "model.json");
    if (!existsSync(f)) continue;
    const m = JSON.parse(readFileSync(f, "utf8"));
    slices[m.id] = Object.fromEntries(m.variations.map((v) => [v.id, { primary: v.primary ?? {}, items: v.items ?? {} }]));
  }
  return { types, slices };
}

/** Text fields that are notes for editors or technical values, not visitor-facing copy. */
const SKIP_TEXT = /(_brief|^icon|_icon|^mux_video|mux|youtube|_url|^url|color|colour|^hex|^id$|^anchor|_id$)$/i;

const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unescapeXml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** One rich-text block → tagged text, plus the link/label data it refers to. */
export function blockToTagged(block) {
  const spans = (block.spans ?? []).filter((s) => ["strong", "em", "hyperlink", "label"].includes(s.type));
  const data = [];
  const opens = new Map();
  const closes = new Map();
  // Outer spans first (earlier start, then longer), so nested tags close in the right order.
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  for (const s of spans) {
    let open, close;
    if (s.type === "strong") [open, close] = ["<b>", "</b>"];
    else if (s.type === "em") [open, close] = ["<i>", "</i>"];
    else {
      const n = data.push(s.type === "label" ? { type: "label", data: s.data } : { type: "hyperlink", data: s.data }) - 1;
      [open, close] = s.type === "label" ? [`<l n="${n}">`, "</l>"] : [`<a n="${n}">`, "</a>"];
    }
    (opens.get(s.start) ?? opens.set(s.start, []).get(s.start)).push(open);
    (closes.get(s.end) ?? closes.set(s.end, []).get(s.end)).unshift(close);
  }
  const text = block.text ?? "";
  let out = "";
  for (let i = 0; i <= text.length; i++) {
    out += (closes.get(i) ?? []).join("");
    out += (opens.get(i) ?? []).join("");
    if (i < text.length) out += escapeXml(text[i]);
  }
  return { tagged: out, data };
}

/** Tagged text → { text, spans } using the original link/label data. Throws on bad tags. */
export function taggedToBlock(tagged, data) {
  const spans = [];
  const stack = [];
  let text = "";
  const re = /<(\/?)(b|i|a|l)(?:\s+n="(\d+)")?>/g;
  let last = 0;
  let m;
  while ((m = re.exec(tagged))) {
    text += unescapeXml(tagged.slice(last, m.index));
    last = re.lastIndex;
    const [, closing, tag, n] = m;
    if (!closing) stack.push({ tag, n, start: text.length });
    else {
      const open = stack.pop();
      if (!open || open.tag !== tag) throw new Error(`mismatched </${tag}> in: ${tagged}`);
      if (tag === "b") spans.push({ type: "strong", start: open.start, end: text.length });
      else if (tag === "i") spans.push({ type: "em", start: open.start, end: text.length });
      else {
        const d = data[Number(open.n)];
        if (!d) throw new Error(`unknown n="${open.n}" in: ${tagged}`);
        spans.push({ type: d.type, start: open.start, end: text.length, data: d.data });
      }
    }
  }
  if (stack.length) throw new Error(`unclosed <${stack[0].tag}> in: ${tagged}`);
  text += unescapeXml(tagged.slice(last));
  return { text, spans: spans.filter((s) => s.end > s.start) };
}

/**
 * Visits every visitor-facing text of a document, following its models. `visit(kind, value, set)`:
 * kind "text" (a Text field), "rich" (one rich-text block: value = { tagged, data }), "alt" (an
 * image alt). `set(newValue)` replaces it (for "rich": new tagged text).
 */
export function walkDocument(doc, models, visit, warn = () => {}) {
  const typeFields = models.types[doc.type];
  if (!typeFields) return warn(`no model for type ${doc.type}`);
  const image = (img, where) => {
    if (!img || typeof img !== "object") return;
    if (img.url && img.alt) visit("alt", img.alt, (v) => (img.alt = v), where);
    for (const [k, v] of Object.entries(img)) if (v && typeof v === "object" && v.url && "alt" in v && v.alt) visit("alt", v.alt, (x) => (v.alt = x), `${where}.${k}`);
  };
  const field = (def, holder, key, where) => {
    const value = holder[key];
    if (value == null || !def) return;
    switch (def.type) {
      case "Text":
        if (typeof value === "string" && value.trim() && !SKIP_TEXT.test(key)) visit("text", value, (v) => (holder[key] = v), where);
        break;
      case "StructuredText":
        if (!Array.isArray(value)) break;
        value.forEach((block, i) => {
          if (block.type === "image") return image(block, `${where}[${i}]`);
          if (typeof block.text !== "string" || !block.text.trim()) return;
          const t = blockToTagged(block);
          visit("rich", t, (tagged) => Object.assign(block, taggedToBlock(tagged, t.data)), `${where}[${i}]`);
        });
        break;
      case "Image":
        image(value, where);
        break;
      case "Group":
        (Array.isArray(value) ? value : []).forEach((item, i) => fields(def.config?.fields ?? {}, item, `${where}[${i}]`));
        break;
      case "Slices":
        (Array.isArray(value) ? value : []).forEach((slice, i) => {
          const variation = models.slices[slice.slice_type]?.[slice.variation];
          if (!variation) return warn(`${doc.uid ?? doc.type}: no model for slice ${slice.slice_type}/${slice.variation}`);
          fields(variation.primary, slice.primary ?? {}, `${where}[${i}].primary`);
          (slice.items ?? []).forEach((item, j) => fields(variation.items, item, `${where}[${i}].items[${j}]`));
        });
        break;
      default:
        break; // Select, Link, Boolean, Number, Color, Embed, Date, UID…: not translated
    }
  };
  const fields = (defs, holder, where) => {
    for (const key of Object.keys(holder ?? {})) {
      if (!defs[key]) {
        if (typeof holder[key] === "string" && holder[key].trim() && /[a-z]{3,} [a-z]{3,}/i.test(holder[key])) warn(`${doc.uid ?? doc.type}: field ${where}.${key} not in the model (left as is)`);
        continue;
      }
      field(defs[key], holder, key, `${where}.${key}`);
    }
  };
  fields(typeFields, doc.data, doc.uid ?? doc.type);
}
