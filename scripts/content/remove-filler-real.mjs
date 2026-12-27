/**
 * No filler "real" in the English copy (2026-12-26): "real dance organs", "a real accordion",
 * "real brass sound" read as AI copy. "Real time" and the real-versus-virtual distinction in
 * Virtual Orchestrion stay, and so do customer quotes.
 *
 * Exact text edits on the English Prismic documents: each change names the page and the exact text
 * it expects; text that is no longer there is reported and left alone. Everything else in a document
 * (images included) is sent back unchanged. A page with an English draft still waiting in the Migration
 * release (content/translations/drafts) is edited from that draft, so the draft is not lost, and the
 * result is saved as the new draft for translate-locales.mjs.
 *
 * The content files in content/pages and content/projects carry the same wording, so a later
 * migrate.mjs run does not bring the old copy back. Not included: page/instruments, which
 * migrate.mjs sends from content/pages/instruments.mjs.
 *
 *   node --env-file=.env.local scripts/content/remove-filler-real.mjs --dry   # show the plan
 *   node --env-file=.env.local scripts/content/remove-filler-real.mjs         # send the drafts
 */
import * as prismic from "@prismicio/client";
import { sanitizeExisting } from "./build-document.mjs";
import { saveEnglishDraft, withEnglishDrafts } from "./english-drafts.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

/** uid → [old text, new text]. Old text may be part of a field; it must occur exactly once in the page. */
const EDITS = {
  home: [
    ["Real dance organs from Herentals, built by musicians since 1933", "Dance organs from Herentals, built by musicians since 1933"],
    ["Real dance organs, built by musicians in Herentals", "Dance organs, built by musicians in Herentals"],
    ["Real dance organs, built to order", "Dance organs, built to order"],
    ["A real accordion. Playing itself.", "An accordion that plays itself."],
    ["A real trumpet. Played by sound.", "A trumpet, played by sound."],
    ["A real accordion in the living room", "A self-playing accordion in the living room"],
    ["Black Accordion Pedestal with a real accordion", "Black Accordion Pedestal with its accordion"],
    ["Accordion Pedestal with a real accordion in a living room", "Accordion Pedestal in a living room"],
  ],
  work: [["Black Accordion Pedestal with a real accordion", "Black Accordion Pedestal with its accordion"]],
  organs: [
    ["Real dance organs from Decap Herentals,", "Dance organs from Decap Herentals,"],
    ["Real dance organs, built in Herentals", "Dance organs, built in Herentals"],
    ["built to sound like a real orchestra", "built to sound like an orchestra"],
    ["closer to real musicians, who play", "closer to live musicians, who play"],
    ["an arranger can write a real part for each one", "an arranger can write a separate part for each one"],
    ["Real pipes and digital sound in one organ.", "Pipes and digital sound in one organ."],
    ["a real accordion, played by the organ", "an accordion, played by the organ"],
    ["what we normally build are real dance organs, with", "what we normally build are dance organs, with"],
    ["Pipes give the real sound of wind in wood.", "Pipes give the sound of wind in wood."],
  ],
  about: [
    ["Decap Herentals is known for real dance organs:", "Decap Herentals is known for dance organs:"],
    ["A real accordion, played by MIDI on its own stand.", "An accordion, played by MIDI on its own stand."],
  ],
  orchestrionix: [
    ["Today the line is Brass Core: real trumpet or trombone sound,", "Today the line is Brass Core: trumpet or trombone sound,"],
    ["who want to drive a real acoustic instrument with", "who want to drive an acoustic instrument with"],
    ["Hear a real trumpet play from your audio", "Hear a trumpet play from your audio"],
  ],
  midimapper: [
    ["routes MIDI from your DAW to real organ samples,", "routes MIDI from your DAW to organ samples,"],
    ["Hear your organ arrangement with real organ samples", "Hear your organ arrangement with organ samples"],
    ["and plays it with real organ samples.", "and plays it with organ samples."],
    ["the sound comes from real organ samples instead of", "the sound comes from organ samples instead of"],
    ["Real pipe organ samples; custom samples supported", "Pipe organ samples; custom samples supported"],
    ["book note lengths and the real organ's response differ", "book note lengths and the organ's own response differ"],
  ],
  software: [
    ["hear organ arrangements with real organ samples.", "hear organ arrangements with organ samples."],
    ["Routes MIDI from your DAW to real organ samples,", "Routes MIDI from your DAW to organ samples,"],
    ["hear your arrangement with real organ samples.", "hear your arrangement with organ samples."],
  ],
  "smartvalve-for-organ-builders": [["Hear smARTvalve on real pipes, in our Herentals workshop", "Hear smARTvalve on organ pipes, in our Herentals workshop"]],
  smartvalve: [["Real wind control → living sound", "Wind control per pipe → living sound"]],
  "circus-ronaldo": [["Brass Core puts a real trumpet or trombone on stage", "Brass Core puts a trumpet or trombone on stage"]],
  accordion: [
    ["A real accordion. Playing automatically.", "An acoustic accordion. Playing automatically."],
    ["Real reeds. Real accordion sound.", "Reeds, not samples."],
    ["Air flows through real reeds inside an acoustic instrument.", "Air flows through the reeds of an acoustic instrument."],
    ["Opening a key sends air across real reeds.", "Opening a key sends air across the reeds."],
    ["It is a real acoustic accordion whose keys,", "It is an acoustic accordion whose keys,"],
    ["produced by air moving across real reeds.", "produced by air moving across the reeds."],
    ["Hear a real accordion play itself.", "Hear the accordion play itself."],
    ["a real acoustic accordion with MIDI-controlled keys,", "an acoustic accordion with MIDI-controlled keys,"],
  ],
  "percussion-unit": [
    ["Real drums. Played by MIDI.", "Acoustic drums. Played by MIDI."],
    ["Real sticks and beaters strike real drums, cymbals,", "Sticks and beaters strike drums, cymbals,"],
  ],
  "mallet-percussion": [
    ["The hammer strikes the real bar.", "The hammer strikes the bar."],
    ["No. Real hammers strike the instrument’s own bars.", "No. Hammers strike the instrument’s own bars."],
  ],
  pipes: [
    ["A real pipe organ. Made for MIDI.", "A pipe organ. Made for MIDI."],
    ["Real acoustic pipework", "Acoustic pipework"],
  ],
  "brass-core": [
    ["A real trumpet or trombone, played by sound.", "A trumpet or trombone, played by sound."],
    ["the audience hears a real instrument play it.", "the audience hears the instrument play it."],
    ["Real instruments that play on their own, all day,", "Brass instruments that play on their own, all day,"],
    ["Real brass where no player can be", "Brass where no player can be"],
    ["wherever a real brass sound is needed without a player", "wherever a brass sound is needed without a player"],
    ["Brass Core: a Real Trumpet, Played by Sound | Orchestrionix", "Brass Core: a Trumpet, Played by Sound | Orchestrionix"],
    ["Brass Core makes a real trumpet or trombone play from", "Brass Core makes a trumpet or trombone play from"],
  ],
};

/** Every string location in a document: plain fields, and rich text blocks (with their spans). */
function locations(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => locations(n, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string" && k !== "url" && k !== "type" && k !== "link_type") out.push({ obj: node, key: k });
      else locations(v, out);
    }
  }
  return out;
}

/** Replaces old with new in one location; in a rich text block, spans after the change shift with it. */
function apply(loc, oldText, newText) {
  const value = loc.obj[loc.key];
  const at = value.indexOf(oldText);
  const delta = newText.length - oldText.length;
  loc.obj[loc.key] = value.slice(0, at) + newText + value.slice(at + oldText.length);
  if (loc.key === "text" && Array.isArray(loc.obj.spans)) {
    const end = at + oldText.length;
    for (const s of loc.obj.spans) {
      if (s.start >= end) s.start += delta;
      else if (s.start > at) s.start = at;
      if (s.end >= end) s.end += delta;
      else if (s.end > at) s.end = at + newText.length;
    }
    loc.obj.spans = loc.obj.spans.filter((s) => s.end > s.start);
  }
}

const read = prismic.createClient(repo);
const english = withEnglishDrafts(await read.dangerouslyGetAll({ lang: "en-us" }));
const migration = prismic.createMigration();
const plan = [];
const problems = [];

for (const [uid, edits] of Object.entries(EDITS)) {
  const doc = english.find((d) => d.uid === uid);
  if (!doc) {
    problems.push(`${uid}: no English document`);
    continue;
  }
  let changed = 0;
  for (const [oldText, newText] of edits) {
    const found = locations(doc.data).filter((l) => l.obj[l.key].includes(oldText));
    const count = found.reduce((n, l) => n + l.obj[l.key].split(oldText).length - 1, 0);
    if (count !== 1) {
      problems.push(`${uid}: "${oldText}" found ${count}×`);
      continue;
    }
    apply(found[0], oldText, newText);
    plan.push(`${uid}: "${oldText}" → "${newText}"`);
    changed++;
  }
  if (!changed) continue;
  sanitizeExisting(doc);
  migration.updateDocument(doc, prismic.asText(doc.data.title ?? []) || doc.uid);
  if (!dry) saveEnglishDraft(doc);
}

console.log("Changes:\n  " + plan.join("\n  "));
if (problems.length) console.log("\nSkipped (left as they are):\n  " + problems.join("\n  "));
if (dry) {
  console.log("\nDry run: nothing sent.");
} else {
  const write = prismic.createWriteClient(repo, { writeToken });
  await write.migrate(migration, {
    reporter: (e) => {
      if (e.type === "documents:updated" || e.type === "end") console.log(e.type, JSON.stringify(e.data?.migration ?? e.data ?? {}).slice(0, 200));
    },
  });
  console.log("\nDone. Review the drafts in Prismic → Releases → Migration release, then publish.");
}
