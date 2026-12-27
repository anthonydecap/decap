/**
 * The Bellow Organ is taken off the site (2026-12-20). Targeted edits on the published English
 * documents; French and Dutch follow with `translate-locales.mjs --changed`, which translates the
 * English drafts this script saves. Each edit checks the exact text it expects and stops otherwise.
 *
 * - software, virtual-orchestrion: FAQ "Is it included with a new organ?" without the Bellow Organ
 * - instruments: its card goes (the grid becomes 2 columns, 2 x 2), the MIDI master/slave sentence
 *   and the "street and outdoor play" line in the FAQ go
 * - orchestrionix: the instrument list without the Bellow Organ
 * - settings: the footer link goes
 *
 * The page itself stays in Prismic; /bellow-organ redirects to /instruments (src/lib/legacy-redirects.ts).
 *
 *   node --env-file=.env.local scripts/content/remove-bellow-organ.mjs --dry   (plan, saves the English drafts)
 *   node --env-file=.env.local scripts/content/remove-bellow-organ.mjs         (drafts in the Migration release)
 */
import * as prismic from "@prismicio/client";
import { sanitizeExisting } from "./build-document.mjs";
import { saveEnglishDraft } from "./english-drafts.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const LANG = "en-us";
const read = prismic.createClient(repo);
const migration = prismic.createMigration();
const plan = [];

const para = (text) => [{ type: "paragraph", text, spans: [] }];
const textOf = (rich) => prismic.asText(rich ?? []);
function one(list, test, what) {
  const found = list.filter(test);
  if (found.length !== 1) throw new Error(`${what}: expected one, found ${found.length}`);
  return found[0];
}
const slicesOf = (doc, type) => doc.data.slices.filter((s) => s.slice_type === type);

const FAQ_OLD = "Yes. Every new Decap organ comes with the Virtual Orchestrion player, and the Bellow Organ has it built in.";
const FAQ_NEW = "Yes. Every new Decap organ comes with the Virtual Orchestrion player.";

async function edit(uid, type, apply) {
  const doc = uid ? await read.getByUID(type, uid, { lang: LANG }) : await read.getSingle(type, { lang: LANG });
  const notes = apply(doc);
  sanitizeExisting(doc);
  migration.updateDocument(doc, prismic.asText(doc.data.title ?? []) || uid || type);
  saveEnglishDraft(doc);
  plan.push(`${type}/${uid ?? type}: ${notes.join("; ")}`);
}

for (const uid of ["software", "virtual-orchestrion"]) {
  await edit(uid, "page", (doc) => {
    const faq = one(slicesOf(doc, "site_faq"), () => true, `${uid} FAQ`);
    const item = one(faq.items, (i) => textOf(i.answer) === FAQ_OLD, `${uid} FAQ answer with the Bellow Organ`);
    item.answer = para(FAQ_NEW);
    return ["FAQ answer without the Bellow Organ"];
  });
}

await edit("instruments", "page", (doc) => {
  const grid = one(slicesOf(doc, "site_card_grid"), (s) => s.items.some((i) => i.title === "Bellow Organ"), "instruments card grid");
  grid.items = grid.items.filter((i) => i.title !== "Bellow Organ");
  if (grid.items.length !== 4) throw new Error(`instruments: expected 4 cards left, found ${grid.items.length}`);
  grid.primary.columns = "2";

  const media = one(slicesOf(doc, "site_text_media"), (s) => /Bellow Organ can lead/.test(textOf(s.primary.body)), "instruments MIDI text");
  const block = one(media.primary.body, (b) => /Bellow Organ can lead/.test(b.text), "instruments MIDI paragraph");
  const old = " The Bellow Organ can lead the others as MIDI master or follow them as slave.";
  if (!block.text.includes(old) || block.spans.length) throw new Error("instruments MIDI paragraph changed");
  block.text = block.text.replace(old, "");

  const faq = one(slicesOf(doc, "site_faq"), () => true, "instruments FAQ");
  const item = one(faq.items, (i) => /Bellow Organ/.test(textOf(i.answer)), "instruments FAQ answer");
  const before = item.answer.length;
  item.answer = item.answer.filter((b) => b.text !== "Street and outdoor play: the hand-turned Bellow Organ.");
  if (item.answer.length !== before - 1) throw new Error("instruments FAQ line changed");
  return ["Bellow Organ card removed, grid 2 columns", "MIDI master/slave sentence removed", "FAQ line removed"];
});

await edit("orchestrionix", "page", (doc) => {
  const old = "The Accordion Pedestal and Cube, Pipes, Percussion Unit, Mallet Percussion and Bellow Organ.";
  const card = one(slicesOf(doc, "site_card_grid").flatMap((s) => s.items), (i) => textOf(i.body) === old, "orchestrionix instrument card");
  card.body = para("The Accordion Pedestal and Cube, Pipes, Percussion Unit and Mallet Percussion.");
  return ["instrument list without the Bellow Organ"];
});

await edit(null, "settings", (doc) => {
  let removed = 0;
  for (const section of doc.data.footer_sections ?? []) {
    const before = section.section_links.length;
    section.section_links = section.section_links.filter((l) => l.link_url?.url !== "/bellow-organ");
    removed += before - section.section_links.length;
  }
  const inNav = (doc.data.navigation ?? []).filter((n) => n.link?.url === "/bellow-organ").length;
  if (removed !== 1 || inNav) throw new Error(`settings: expected one footer link and none in the menu, found ${removed} and ${inNav}`);
  return ["footer link removed"];
});

// Apart from the documents edited above, nothing in English may still point to the page or name it.
const edited = new Set(["software", "virtual-orchestrion", "instruments", "orchestrionix", "bellow-organ"]);
const unexpected = (await read.dangerouslyGetAll({ lang: LANG }))
  .filter((d) => d.type !== "settings" && !edited.has(d.uid))
  .filter((d) => /Bellow Organ|\/bellow-organ/.test(JSON.stringify(d.data)));
if (unexpected.length) throw new Error(`still mentioned in: ${unexpected.map((d) => d.uid ?? d.type).join(", ")}`);

console.log("Plan (en-us):\n  " + plan.join("\n  ") + "\n\nFrench and Dutch: run translate-locales.mjs --changed afterwards.");
if (dry) {
  console.log("\nDry run: nothing sent (English drafts saved).");
} else {
  const write = prismic.createWriteClient(repo, { writeToken });
  await write.migrate(migration, {
    reporter: (e) => {
      if (e.type === "documents:updated" || e.type === "end") console.log(e.type, JSON.stringify(e.data?.migration ?? e.data ?? {}).slice(0, 200));
    },
  });
  console.log("\nDone. Review the drafts in Prismic → Releases → Migration release, then publish.");
}
