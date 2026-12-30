/**
 * Builds the French and Dutch documents from the live English ones: same slices, images, links
 * and settings, every visitor-facing text translated. English in Prismic is the source; the
 * translations live in content/translations/<lang>.json, keyed by the English text, so after an
 * English edit only the new or changed texts need translating.
 *
 *   node scripts/content/translate-locales.mjs --todo
 *       # writes content/translations/todo.json: English texts without a translation yet
 *   node --env-file=.env.local scripts/content/translate-locales.mjs --dry      # show the plan
 *   node --env-file=.env.local scripts/content/translate-locales.mjs           # send drafts
 *   node --env-file=.env.local scripts/content/translate-locales.mjs home work # only these uids
 *   … --changed   only documents that would differ from the published translation (with what changes)
 *
 * Existing translations are replaced (same uid as English); missing ones are created and linked
 * to their English document. Everything goes to the Migration release as drafts: review and
 * publish in Prismic. Pages that only exist in a translation (not in English) are left alone.
 * English drafts saved by other content scripts (content/translations/drafts/, see english-drafts.mjs)
 * are translated instead of the published English, so the translations match the Migration release.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as prismic from "@prismicio/client";
import { sanitizeExisting } from "./build-document.mjs";
import { loadModels, walkDocument } from "./translation-io.mjs";
import { withEnglishDrafts } from "./english-drafts.mjs";

const LANGS = ["fr-fr", "nl-be"];
const TYPES = ["page", "project", "settings"];
const DIR = join(import.meta.dirname, "..", "..", "content", "translations");
const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const todoOnly = args.includes("--todo");
/** --changed: leave translations that would come out exactly as they are now. */
const changedOnly = args.includes("--changed");
const only = args.filter((a) => !a.startsWith("--"));
if (!writeToken && !dry && !todoOnly) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const models = loadModels();
const read = prismic.createClient(repo);
const all = await read.dangerouslyGetAll({ lang: "*" });
const inScope = (d) => d.lang === "en-us" && TYPES.includes(d.type) && (!only.length || only.includes(d.uid ?? d.type));
const english = withEnglishDrafts(all.filter(inScope)).filter(inScope);
const maps = Object.fromEntries(LANGS.map((l) => [l, existsSync(join(DIR, `${l}.json`)) ? JSON.parse(readFileSync(join(DIR, `${l}.json`), "utf8")) : {}]));

// Every English text, with where it appears.
const sources = new Map();
for (const doc of english) {
  walkDocument(structuredClone(doc), models, (kind, value, _set, where) => {
    const text = kind === "rich" ? value.tagged : value;
    if (!sources.has(text)) sources.set(text, { doc: `${doc.type}/${doc.uid ?? "settings"}`, field: kind === "alt" ? "image alt text" : where.replace(/\[\d+\]/g, "").split(".").pop() });
  });
}
const missing = (lang) => [...sources.keys()].filter((t) => typeof maps[lang][t] !== "string");

if (todoOnly) {
  const todo = [...sources].filter(([t]) => LANGS.some((l) => typeof maps[l][t] !== "string")).map(([text, s], i) => ({ id: `t${i + 1}`, ...s, text }));
  writeFileSync(join(DIR, "todo.json"), JSON.stringify(todo, null, 1) + "\n");
  console.log(`${todo.length} texts to translate → content/translations/todo.json`);
  process.exit(0);
}
for (const lang of LANGS) {
  const m = missing(lang);
  if (m.length) throw new Error(`${lang}: ${m.length} English texts have no translation yet; run with --todo. First: ${JSON.stringify(m[0]).slice(0, 120)}`);
}

/** YouTube videos that can no longer be embedded block the Migration API: report and leave them out. */
async function deadEmbeds(doc) {
  const dead = [];
  (function walk(n) {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== "object") return;
    if (typeof n.embed_url === "string") dead.push(n);
    else Object.values(n).forEach(walk);
  })(doc.data);
  const out = [];
  for (const embed of dead) {
    if (!/youtube\.com|youtu\.be/.test(embed.embed_url)) continue;
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(embed.embed_url)}`);
    if (!res.ok) out.push(embed.embed_url);
  }
  return out;
}

/** Existing documents can reference Slice Machine demo images from another repository; the Migration API rejects those. */
function dropForeignImages(node) {
  if (Array.isArray(node)) return node.forEach(dropForeignImages);
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    if (value && typeof value === "object" && typeof value.url === "string" && value.dimensions) {
      const owner = value.url.match(/images\.prismic\.io\/([^/]+)\//)?.[1];
      if (owner && owner !== repo) node[key] = {};
    } else dropForeignImages(value);
  }
}

/**
 * IDs of translations this script created. Drafts in the Migration release are invisible to the
 * Content API, so without these a second run would try to create them again.
 */
const ID_FILE = join(DIR, "prismic-ids.json");
const ids = existsSync(ID_FILE) ? JSON.parse(readFileSync(ID_FILE, "utf8")) : {};
const saveIds = () => writeFileSync(ID_FILE, JSON.stringify(ids, null, 2) + "\n");

function textsOf(doc) {
  const out = new Set();
  walkDocument(structuredClone(doc), models, (kind, value) => out.add(kind === "rich" ? value.tagged : value));
  return out;
}

const jobs = [];
const plan = [];
for (const source of english) {
  const dead = await deadEmbeds(source);
  if (dead.length) {
    plan.push(`skip   ${source.type}/${source.uid}: video can no longer be embedded, fix it in Prismic first: ${dead.join(", ")}`);
    continue;
  }
  for (const lang of LANGS) {
    const doc = structuredClone(source);
    let count = 0;
    walkDocument(doc, models, (kind, value, set) => {
      set(maps[lang][kind === "rich" ? value.tagged : value]);
      count++;
    });
    sanitizeExisting(doc);
    dropForeignImages(doc.data);
    const title = prismic.asText(doc.data.title ?? []) || doc.uid || doc.type;
    const key = `${source.type}/${source.uid ?? "settings"}/${lang}`;
    const current = all.find((d) => d.type === source.type && d.lang === lang && (source.type === "settings" || d.uid === source.uid));
    const id = current?.id ?? ids[key];
    // What changes against the published translation: slices, and texts that would disappear
    // (a hand edit in Prismic that the translation file does not have would show up here).
    let diff = "";
    if (current) {
      const now = textsOf(current);
      const next = textsOf(doc);
      const lost = [...now].filter((t) => !next.has(t));
      const added = [...next].filter((t) => !now.has(t));
      const shape = (d) => (d.data.slices ?? []).map((sl) => sl.slice_type).join(",");
      if (!lost.length && !added.length && shape(current) === shape(doc)) {
        if (changedOnly) {
          plan.push(`same   ${key}`);
          continue;
        }
      } else {
        diff = ` (${added.length} new, ${lost.length} replaced${shape(current) !== shape(doc) ? ", slices differ" : ""})`;
        for (const t of lost.slice(0, 8)) diff += `\n         - ${JSON.stringify(t).slice(0, 140)}`;
        if (lost.length > 8) diff += `\n         … ${lost.length - 8} more`;
      }
    }
    jobs.push({ key, id, source, lang, title, doc, count });
    plan.push(`${current ? "update" : id ? "update (draft)" : "create"} ${key}: ${count} texts${diff}`);
  }
}

console.log(plan.join("\n"));
console.log(`\n${jobs.length} documents.`);
if (dry) {
  console.log("Dry run: nothing sent.");
} else {
  // One document at a time, each created with its full content: a failure is reported and the
  // others still go through (the client's migrate() would stop and leave empty drafts behind).
  const write = prismic.createWriteClient(repo, { writeToken });
  const failed = [];
  for (const job of jobs) {
    try {
      if (job.id) {
        await write.updateDocument(job.id, { uid: job.doc.uid ?? undefined, tags: job.doc.tags ?? [], documentTitle: job.title, data: job.doc.data });
      } else {
        const { id } = await write.createDocument(
          { type: job.doc.type, uid: job.doc.uid ?? undefined, lang: job.lang, tags: job.doc.tags ?? [], data: job.doc.data },
          job.title,
          { masterLanguageDocumentID: job.source.id },
        );
        ids[job.key] = id;
        saveIds();
      }
      console.log(`ok     ${job.key}`);
    } catch (e) {
      failed.push(job.key);
      console.log(`FAILED ${job.key}: ${e.response?.message ?? e.message}`);
    }
    await new Promise((r) => setTimeout(r, 1200)); // stay under the Migration API rate limit
  }
  console.log(`\n${jobs.length - failed.length} sent, ${failed.length} failed. Review the drafts in Prismic → Releases → Migration release, then publish.`);
}
