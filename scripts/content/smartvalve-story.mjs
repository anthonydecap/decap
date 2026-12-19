/**
 * The story of the /smartvalve page (en-us, fr-fr, nl-be), built on the published documents:
 * - the film "Inside the smARTvalve" (site_film) right after the statement, before "How it works";
 * - the lab (site_lab: experimental features on video) right after the envelope-and-vibratos bento;
 * - one order for all languages: why, how, what one valve does, the lab, how you play it, how it is
 *   built in, proof (Gamut on L'Explorateur), and the close (quote, specifications, configurator, CTA).
 * Every slice keeps its content; only the order changes. The script stops when a document has a
 * slice it does not know, so nothing is ever dropped.
 *
 * The changes go to Prismic as drafts in the Migration release (replacing earlier drafts of these
 * documents there): review and publish them there.
 *
 *   node --env-file=.env.local scripts/content/smartvalve-story.mjs --dry   # show the plan
 *   node --env-file=.env.local scripts/content/smartvalve-story.mjs         # send the drafts
 */
import * as prismic from "@prismicio/client";
import { buildSlice, sanitizeExisting } from "./build-document.mjs";
import { saveEnglishDraft } from "./english-drafts.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const FILM = "https://www.youtube.com/watch?v=JmggWKuP3Gw&t=150s";

const FILM_T = {
  "en-us": { title: "Inside the smARTvalve", intro: "Take a look inside the valve that gives every pipe its own wind.", button: "Watch the film" },
  "fr-fr": { title: "Au cœur de smARTvalve", intro: "Un regard à l'intérieur de la soupape qui donne à chaque tuyau son propre vent.", button: "Voir le film" },
  "nl-be": { title: "Binnenin smARTvalve", intro: "Een blik in het ventiel dat elke pijp haar eigen wind geeft.", button: "Bekijk de film" },
};

const VIDEOS = {
  possibilities: "https://www.youtube.com/watch?v=lnOpxMV6VDA",
  pressure: "https://www.youtube.com/watch?v=7fx5e3oVJpk",
  speaking: "https://www.youtube.com/watch?v=88HfDt95xNg",
  spacey: "https://www.youtube.com/watch?v=rjbqofqqy9s&t=40s",
  gesture: "https://www.youtube.com/shorts/M4y9bnKHQeQ",
};

/** Texts per language. Experiments without a description in FACTS.md get only their name. */
const T = {
  "en-us": {
    title: "From the smARTvalve lab",
    intro: "Experiments that push the valve to its limits. Not standard features, but a look at what one valve per pipe makes possible.",
    items: {
      possibilities: ["Possibilities", "A tour of what one valve per pipe makes possible."],
      pressure: ["Variable pressure", "The pressure of a pipe changes while it plays, from silence to four times its voiced pressure.", "0 to 400% of the voiced pressure"],
      speaking: ["Speaking pipes"],
      spacey: ["Spacey sound scape"],
      gesture: ["Gesture as MIDI controller", "Mauricio Silva Orendain, a researcher in microtonality, plays the pipes with a MIDI gesture ring. One pipe, many sounds."],
    },
  },
  "fr-fr": {
    title: "Le labo smARTvalve",
    intro: "Des expériences qui poussent la soupape à ses limites. Pas des fonctions standard, mais un aperçu de ce qu'une soupape par tuyau rend possible.",
    items: {
      possibilities: ["Possibilités", "Un tour de ce qu'une soupape par tuyau rend possible."],
      pressure: ["Pression variable", "La pression d'un tuyau change pendant qu'il joue, du silence jusqu'à quatre fois sa pression d'harmonisation.", "De 0 à 400 % de la pression d'harmonisation"],
      speaking: ["Tuyaux parlants"],
      spacey: ["Paysage sonore spatial"],
      gesture: ["Le geste comme contrôleur MIDI", "Mauricio Silva Orendain, chercheur en microtonalité, joue des tuyaux avec une bague gestuelle MIDI. Un tuyau, de nombreux sons."],
    },
  },
  "nl-be": {
    title: "Uit het smARTvalve-lab",
    intro: "Experimenten die het ventiel tot het uiterste drijven. Geen standaardfuncties, maar een blik op wat één ventiel per pijp mogelijk maakt.",
    items: {
      possibilities: ["Mogelijkheden", "Een rondgang langs wat één ventiel per pijp mogelijk maakt."],
      pressure: ["Variabele druk", "De druk van een pijp verandert terwijl ze speelt, van stilte tot vier keer haar intonatiedruk.", "0 tot 400% van de intonatiedruk"],
      speaking: ["Sprekende pijpen"],
      spacey: ["Ruimtelijk klanklandschap"],
      gesture: ["Gebaar als MIDI-controller", "Mauricio Silva Orendain, onderzoeker in microtonaliteit, bespeelt de pijpen met een MIDI-gebarenring. Eén pijp, veel klanken."],
    },
  },
};

function labSlice(lang, t) {
  return buildSlice(
    {
      type: "site_lab",
      primary: { title: t.title, intro: t.intro, tone: "Default" },
      items: Object.entries(VIDEOS).map(([key, video]) => {
        const [title, body, readout] = t.items[key];
        return { video, title, ...(body ? { body } : {}), ...(readout ? { readout } : {}), format: "Auto" };
      }),
    },
    `smartvalve/${lang}`,
  );
}

function filmSlice(lang) {
  const t = FILM_T[lang];
  return buildSlice({ type: "site_film", primary: { title: t.title, intro: t.intro, video: FILM, button_label: t.button, tone: "Default" } }, `smartvalve/${lang}`);
}

/** The story, in order. Each slice of the page is matched to exactly one of these. */
const ORDER = [
  ["landing", "smart_valve_landing"],
  ["video hero", "smart_valve_video_hero"],
  ["pipe animation", "smart_valve_pipe_animation"],
  ["possibilities", "smart_valve_possibilities"],
  ["statement", "site_statement"],
  ["film: Inside the smARTvalve", "site_film"],
  ["how it works", "smart_valve_story"],
  ["intelligence in every pipe", "smart_valve_processor"],
  ["voiced pipe pressure", "site_text_media", (s) => !isConfigurator(s)],
  ["envelope and vibratos", "site_bento"],
  ["lab", "site_lab"],
  ["MIDI icon blocks", "smart_valve_icon_blocks"],
  ["three ways to play", "smart_valve_chest"],
  ["optical MIDI", "smart_valve_optical_midi"],
  ["wind chest", "smart_valve_image_hero"],
  ["organ architectures", "smart_valve_bento_grid"],
  ["Gamut on L'Explorateur", "smart_valve_video"],
  ["quote", "smart_valve_quote"],
  ["specifications", "site_facts"],
  ["configurator", "site_text_media", (s) => isConfigurator(s)],
  ["CTA for organ builders", "site_cta"],
];

function isConfigurator(slice) {
  const link = slice.primary?.cta_link;
  return /configurator/.test(link?.url ?? link?.uid ?? "");
}

const read = prismic.createClient(repo);
const migration = prismic.createMigration();
const plan = [];

for (const [lang, t] of Object.entries(T)) {
  const doc = await read.getByUID("page", "smartvalve", { lang }).catch(() => null);
  if (!doc) {
    plan.push(`${lang}: page not found, skipped`);
    continue;
  }
  const slices = [...doc.data.slices];
  if (!slices.some((s) => s.slice_type === "site_lab")) slices.push(labSlice(lang, t));
  if (!slices.some((s) => s.slice_type === "site_film")) slices.push(filmSlice(lang));

  const ordered = ORDER.map(([name, type, test]) => {
    const found = slices.filter((s) => s.slice_type === type && (!test || test(s)));
    if (found.length !== 1) throw new Error(`${lang}: expected one "${name}" (${type}), found ${found.length}`);
    return found[0];
  });
  const left = slices.filter((s) => !ordered.includes(s));
  if (left.length) throw new Error(`${lang}: slices not in the story order: ${left.map((s) => s.slice_type).join(", ")}`);

  const before = doc.data.slices.map((s) => s.slice_type).join(",");
  doc.data.slices = ordered;
  plan.push(`${lang}: ${ordered.length} slices (was ${before.split(",").length})${before === ordered.map((s) => s.slice_type).join(",") ? ", order unchanged" : ""}`);
  sanitizeExisting(doc);
  migration.updateDocument(doc, prismic.asText(doc.data.title ?? []) || doc.uid);
  saveEnglishDraft(doc);
}
plan.push("", "Order: " + ORDER.map(([name]) => name).join(" → "));

console.log("Plan:\n  " + plan.join("\n  "));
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
