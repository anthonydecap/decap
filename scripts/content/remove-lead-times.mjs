/**
 * No speed or lead-time promises on the site (2026-12-10): the workshop is fully booked and
 * everything is made to order, so lead times vary. Targeted edits on the live Prismic documents
 * (organ-pipes, home, brass-core, orchestrionix in en-us, fr-fr, nl-be): each change names the field and the
 * exact text it expects there; a field that no longer holds that text is reported and left alone.
 * Everything else in a document is sent back unchanged.
 *
 * The changes go to Prismic as drafts in the Migration release: review and publish them there.
 *
 *   node --env-file=.env.local scripts/content/remove-lead-times.mjs --dry   # show the plan
 *   node --env-file=.env.local scripts/content/remove-lead-times.mjs         # send the drafts
 */
import * as prismic from "@prismicio/client";
import { sanitizeExisting } from "./build-document.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const para = (text) => [{ type: "paragraph", text, spans: [] }];

/**
 * Per language: set(field path, expected old text, new text), replaceIn(path, old part, new part),
 * dropItem(slice items path, field, expected text), dropBlock(rich text path, expected text).
 */
const T = {
  "en-us": {
    meta_title: ["Wooden Organ Pipes, Ready Within a Week | Decap", "Wooden Organ Pipes from Our Own CNC | Decap"],
    meta_description: [
      "Almost any wooden organ pipe, milled on our own CNC and ready to ship within a week. Standard scales or your own measurements, for DIY builds and organs.",
      "Almost any wooden organ pipe, milled on our own CNC. Standard scales or your own measurements, for DIY builds and organs.",
    ],
    heroTitle: ["Wooden organ pipes, ready in days, not months", "Wooden organ pipes, made to measure on our own CNC"],
    intro: [", milled, assembled and ready to ship within days.", ", milled and assembled to order."],
    stat: "1 week",
    point: "Ready in a few days to a week, depending on the ranks",
    builders: ["Pipes to your scales and your measurements, without waiting months for a supplier.", "Pipes to your scales and your measurements, made in our own workshop."],
    faqQ: ["How fast can you deliver?", "When will my pipes be ready?"],
    faqA: [
      "Within a few days to a week, depending on the ranks you order. We confirm the date with the quote.",
      "Every rank is made to order, so it depends on the ranks and on our workshop schedule. We confirm the shipping date with the quote.",
    ],
    tile: ["Any wooden pipe. Within a week.", "Any wooden pipe. Made to measure."],
    bcQ: ["How fast can I have one?", "Is Brass Core in stock?"],
    bcA: [
      "Brass Core is one of our few off-the-shelf products: when it is in stock, it ships straight away.",
      "Brass Core is one of our few off-the-shelf products. Ask us about current stock: we confirm the shipping date with your order.",
    ],
    bcMetaEnd: ["€ 2,599, ships from stock.", "€ 2,599."],
    bcNote: ["€ 2,599 · ships straight away when in stock", "€ 2,599"],
    bcStat: "From stock",
    orchPriceNote: ["Ships straight away when in stock", null],
  },
  "fr-fr": {
    meta_title: ["Tuyaux d'orgue en bois, prêts en une semaine | Decap", "Tuyaux d'orgue en bois, fraisés sur notre CNC | Decap"],
    meta_description: [
      "Presque tous les tuyaux d'orgue en bois, fraisés sur notre CNC et prêts à expédier en une semaine. Tailles standard ou vos mesures, pour le DIY et les orgues.",
      "Presque tous les tuyaux d'orgue en bois, fraisés sur notre CNC. Tailles standard ou vos mesures, pour le DIY et les orgues.",
    ],
    heroTitle: ["Tuyaux d'orgue en bois, prêts en quelques jours, pas en quelques mois", "Tuyaux d'orgue en bois, sur mesure, fraisés sur notre CNC"],
    intro: [", fraisés, assemblés et prêts à expédier en quelques jours.", ", fraisés et assemblés sur commande."],
    stat: "1 semaine",
    point: "Prêts en quelques jours à une semaine, selon les jeux",
    builders: ["Des tuyaux selon vos tailles et vos mesures, sans attendre des mois un fournisseur.", "Des tuyaux selon vos tailles et vos mesures, fabriqués dans notre propre atelier."],
    faqQ: ["En combien de temps livrez-vous ?", "Quand mes tuyaux seront-ils prêts ?"],
    faqA: [
      "En quelques jours à une semaine, selon les jeux commandés. Nous confirmons la date avec le devis.",
      "Chaque jeu est fabriqué sur commande : cela dépend des jeux et du planning de notre atelier. Nous confirmons la date d'expédition avec le devis.",
    ],
    tile: ["N'importe quel tuyau en bois. En une semaine.", "N'importe quel tuyau en bois. Sur mesure."],
    bcQ: ["En combien de temps puis-je l'avoir ?", "Brass Core est-il en stock ?"],
    bcA: [
      "Brass Core est l'un de nos rares produits disponibles sur étagère : s'il est en stock, il est expédié immédiatement.",
      "Brass Core est l'un de nos rares produits disponibles sur étagère. Demandez-nous le stock actuel : nous confirmons la date d'expédition avec votre commande.",
    ],
    bcMetaEnd: ["2 599 €, en stock.", "2 599 €."],
    bcNote: ["2 599 € · expédié immédiatement si en stock", "2 599 €"],
    bcStat: "En stock",
    orchPriceNote: ["Expédié immédiatement si en stock", null],
  },
  "nl-be": {
    meta_title: ["Houten orgelpijpen, klaar binnen een week | Decap", "Houten orgelpijpen van onze eigen CNC | Decap"],
    meta_description: [
      "Bijna elke houten orgelpijp, gefreesd op onze eigen CNC en verzendklaar binnen een week. Standaardmensuren of uw eigen maten, voor zelfbouw en orgels.",
      "Bijna elke houten orgelpijp, gefreesd op onze eigen CNC. Standaardmensuren of uw eigen maten, voor zelfbouw en orgels.",
    ],
    heroTitle: ["Houten orgelpijpen, klaar in dagen, niet in maanden", "Houten orgelpijpen, op maat gemaakt op onze eigen CNC"],
    intro: [", gefreesd, gemonteerd en binnen enkele dagen verzendklaar.", ", op bestelling gefreesd en gemonteerd."],
    stat: "1 week",
    point: "Klaar in enkele dagen tot een week, afhankelijk van de registers",
    builders: ["Pijpen naar uw mensuren en uw maten, zonder maandenlang op een leverancier te wachten.", "Pijpen naar uw mensuren en uw maten, gemaakt in onze eigen werkplaats."],
    faqQ: ["Hoe snel kunt u leveren?", "Wanneer zijn mijn pijpen klaar?"],
    faqA: [
      "Binnen enkele dagen tot een week, afhankelijk van de registers die u bestelt. We bevestigen de datum met de offerte.",
      "Elk register wordt op bestelling gemaakt, dus dat hangt af van de registers en van de planning in onze werkplaats. We bevestigen de verzenddatum met de offerte.",
    ],
    tile: ["Elke houten pijp. Binnen een week.", "Elke houten pijp. Op maat gemaakt."],
    bcQ: ["Hoe snel kan ik er een hebben?", "Is Brass Core op voorraad?"],
    bcA: [
      "Brass Core is een van onze weinige kant-en-klare producten: als het op voorraad is, wordt het meteen verzonden.",
      "Brass Core is een van onze weinige kant-en-klare producten. Vraag ons naar de huidige voorraad: we bevestigen de verzenddatum met uw bestelling.",
    ],
    bcMetaEnd: ["€ 2.599, uit voorraad.", "€ 2.599."],
    bcNote: ["€ 2.599 · meteen verzonden als het op voorraad is", "€ 2.599"],
    bcStat: "Uit voorraad",
    orchPriceNote: ["Meteen verzonden als hij op voorraad is", null],
  },
};

const plan = [];
const problems = [];

/** Run one change; report it, or report why it was skipped. */
function step(where, fn) {
  const r = fn();
  (r === true ? plan : problems).push(`${where}${r === true ? "" : `: ${r}`}`);
  return r === true;
}
const textOf = (rt) => (Array.isArray(rt) ? rt.map((b) => b.text).join("\n") : rt);

function setText(obj, field, [from, to], where) {
  return step(where, () => {
    const v = obj?.[field];
    if (Array.isArray(v)) {
      if (textOf(v) !== from) return `expected ${JSON.stringify(from)}, found ${JSON.stringify(textOf(v))}`;
      obj[field] = para(to);
      return true;
    }
    if (v !== from) return `expected ${JSON.stringify(from)}, found ${JSON.stringify(v)}`;
    obj[field] = to;
    return true;
  });
}

function slicesOf(doc, type) {
  return doc.data.slices.filter((s) => s.slice_type === type);
}

function patchOrganPipes(doc, t) {
  const L = doc.lang;
  setText(doc.data, "meta_title", t.meta_title, `organ-pipes/${L} meta_title`);
  setText(doc.data, "meta_description", t.meta_description, `organ-pipes/${L} meta_description`);
  const hero = slicesOf(doc, "site_hero")[0];
  setText(hero?.primary, "title", t.heroTitle, `organ-pipes/${L} hero title`);
  step(`organ-pipes/${L} hero intro`, () => {
    const block = hero?.primary.intro?.find((b) => b.text.endsWith(t.intro[0]));
    if (!block) return `no intro paragraph ending in ${JSON.stringify(t.intro[0])}`;
    if (block.spans.some((s) => s.end > block.text.length - t.intro[0].length)) return "formatting in the changed part";
    block.text = block.text.slice(0, -t.intro[0].length) + t.intro[1];
    return true;
  });
  step(`organ-pipes/${L} remove stat "${t.stat}"`, () => {
    const s = slicesOf(doc, "site_facts").find((s) => s.items.some((i) => i.value === t.stat));
    if (!s) return "stat not found";
    s.items = s.items.filter((i) => i.value !== t.stat);
    return true;
  });
  step(`organ-pipes/${L} remove point`, () => {
    const s = doc.data.slices.find((s) => s.items?.some((i) => i.point === t.point));
    if (!s) return "point not found";
    s.items = s.items.filter((i) => i.point !== t.point);
    return true;
  });
  step(`organ-pipes/${L} organ builders card`, () => {
    const item = doc.data.slices.flatMap((s) => s.items ?? []).find((i) => textOf(i.body) === t.builders[0]);
    if (!item) return "card text not found";
    item.body = para(t.builders[1]);
    return true;
  });
  const faq = doc.data.slices.flatMap((s) => s.items ?? []).find((i) => i.question === t.faqQ[0]);
  setText(faq, "question", t.faqQ, `organ-pipes/${L} FAQ question`);
  setText(faq, "answer", t.faqA, `organ-pipes/${L} FAQ answer`);
  step(`organ-pipes/${L} contact aside bullet`, () => {
    const s = doc.data.slices.find((s) => s.primary?.aside_body?.some((b) => b.text === t.point));
    if (!s) return "bullet not found";
    s.primary.aside_body = s.primary.aside_body.filter((b) => b.text !== t.point);
    return true;
  });
}

function patchHome(doc, t) {
  const item = doc.data.slices.flatMap((s) => s.items ?? []).find((i) => i.title === t.tile[0]);
  setText(item ?? {}, "title", t.tile, `home/${doc.lang} pipes tile`);
}

function patchBrassCore(doc, t) {
  const L = doc.lang;
  const faq = doc.data.slices.flatMap((s) => s.items ?? []).find((i) => i.question === t.bcQ[0]);
  setText(faq, "question", t.bcQ, `brass-core/${L} FAQ question`);
  setText(faq, "answer", t.bcA, `brass-core/${L} FAQ answer`);
  step(`brass-core/${L} meta_description`, () => {
    const v = doc.data.meta_description ?? "";
    if (!v.endsWith(t.bcMetaEnd[0])) return `does not end in ${JSON.stringify(t.bcMetaEnd[0])}`;
    doc.data.meta_description = v.slice(0, -t.bcMetaEnd[0].length) + t.bcMetaEnd[1];
    return true;
  });
  setText(slicesOf(doc, "site_hero")[0]?.primary, "note", t.bcNote, `brass-core/${L} hero price note`);
  step(`brass-core/${L} remove stat "${t.bcStat}"`, () => {
    const s = slicesOf(doc, "site_facts").find((s) => s.items.some((i) => i.value === t.bcStat));
    if (!s) return "stat not found";
    s.items = s.items.filter((i) => i.value !== t.bcStat);
    return true;
  });
}

function patchOrchestrionix(doc, t) {
  const cta = doc.data.slices.find((s) => s.primary?.price_note === t.orchPriceNote[0]);
  setText(cta?.primary, "price_note", t.orchPriceNote, `orchestrionix/${doc.lang} price note`);
}

const read = prismic.createClient(repo);
const migration = prismic.createMigration();
for (const [lang, t] of Object.entries(T)) {
  for (const [uid, patch] of [["organ-pipes", patchOrganPipes], ["home", patchHome], ["brass-core", patchBrassCore], ["orchestrionix", patchOrchestrionix]]) {
    const doc = await read.getByUID("page", uid, { lang }).catch(() => null);
    if (!doc) {
      problems.push(`page/${uid}/${lang}: not found`);
      continue;
    }
    const before = JSON.stringify(doc.data);
    patch(doc, t);
    if (JSON.stringify(doc.data) === before) continue;
    sanitizeExisting(doc);
    migration.updateDocument(doc, prismic.asText(doc.data.title ?? []) || doc.uid);
  }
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
