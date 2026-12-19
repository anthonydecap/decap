/**
 * The software page becomes the Virtual Orchestrion demo download (2026-12), while the full app,
 * the shop and MIDIMapper wait. Built from the published Virtual Orchestrion page per language:
 * its texts and images stay, everything about the shop and arrangements "coming soon" goes, and a
 * SiteTrial form (email → download link) comes in. /virtual-orchestrion and /midimapper redirect to
 * /software (src/lib/legacy-redirects.ts); their documents stay in Prismic for later.
 *
 *   node --env-file=.env.local scripts/content/software-demo.mjs --dry   (plan only)
 *   node --env-file=.env.local scripts/content/software-demo.mjs         (drafts in the Migration release)
 */
import * as prismic from "@prismicio/client";
import { buildSlice, sanitizeExisting } from "./build-document.mjs";
import { saveEnglishDraft } from "./english-drafts.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const TRIAL_LINK = "/software#trial";
const para = (text) => [{ type: "paragraph", text, spans: [] }];

const T = {
  "en-us": {
    meta_title: "Virtual Orchestrion: free demo | Decap Herentals",
    meta_description:
      "One player for your whole Decap ensemble and QRS pianos, with animated orchestrion and book views. Download the free demo for Windows.",
    eyebrow: "Free demo",
    cta: "Download the free demo",
    step1: ["Install the demo", "Download the free demo below and install it on your Windows computer."],
    step3: "Play your own MIDI, audio and video files.",
    music: "Your own MIDI, audio and video files",
    trial: {
      title: "Download the free demo",
      intro: "Leave your email address and we send you the download link, with the install steps.",
      details: "- For Windows computers\n- About 300 MB",
    },
  },
  "fr-fr": {
    meta_title: "Virtual Orchestrion : démo gratuite | Decap Herentals",
    meta_description:
      "Un seul lecteur pour votre ensemble Decap et vos pianos QRS, avec vues orchestrion animé et carton. Téléchargez la démo gratuite pour Windows.",
    eyebrow: "Démo gratuite",
    cta: "Télécharger la démo gratuite",
    step1: ["Installez la démo", "Téléchargez la démo gratuite ci-dessous et installez-la sur votre ordinateur Windows."],
    step3: "Lisez vos propres fichiers MIDI, audio et vidéo.",
    music: "Vos propres fichiers MIDI, audio et vidéo",
    trial: {
      title: "Téléchargez la démo gratuite",
      intro: "Laissez votre adresse e-mail et nous vous envoyons le lien de téléchargement, avec les étapes d'installation.",
      details: "- Pour ordinateurs Windows\n- Environ 300 Mo",
    },
  },
  "nl-be": {
    meta_title: "Virtual Orchestrion: gratis demo | Decap Herentals",
    meta_description:
      "Eén speler voor uw Decap-ensemble en QRS-piano's, met geanimeerde orchestrion- en boekweergave. Download de gratis demo voor Windows.",
    eyebrow: "Gratis demo",
    cta: "Download de gratis demo",
    step1: ["Installeer de demo", "Download hieronder de gratis demo en installeer hem op uw Windows-computer."],
    step3: "Speel uw eigen MIDI-, audio- en videobestanden af.",
    music: "Uw eigen MIDI-, audio- en videobestanden",
    trial: {
      title: "Download de gratis demo",
      intro: "Laat uw e-mailadres achter en we sturen u de downloadlink, met de installatiestappen.",
      details: "- Voor Windows-computers\n- Ongeveer 300 MB",
    },
  },
};

/** Home software tile and the about page's software bullet: no MIDIMapper, no shop. */
const ELSEWHERE = {
  "en-us": { tagline: "Virtual Orchestrion: try the free demo.", about: "Virtual Orchestrion, our player software" },
  "fr-fr": { tagline: "Virtual Orchestrion : essayez la démo gratuite.", about: "Virtual Orchestrion, notre logiciel de lecture" },
  "nl-be": { tagline: "Virtual Orchestrion: probeer de gratis demo.", about: "Virtual Orchestrion, onze spelersoftware" },
};

const linkUrl = (l) => l?.url ?? l?.uid ?? "";
const isShopLink = (l) => /^\/?(shop|software\/)/.test(linkUrl(l).replace(/^\/[a-z]{2}\//, "/").replace(/^\//, ""));
const mentionsShop = (rich) => /\b(shop|boutique|winkel)\b/i.test(prismic.asText(rich ?? []));

const read = prismic.createClient(repo);
const migration = prismic.createMigration();
const plan = [];

for (const [lang, t] of Object.entries(T)) {
  const vo = await read.getByUID("page", "virtual-orchestrion", { lang });
  const sw = await read.getByUID("page", "software", { lang });
  const pick = (type, test = () => true) => {
    const found = vo.data.slices.filter((s) => s.slice_type === type && test(s));
    if (found.length !== 1) throw new Error(`${lang}: expected one ${type}, found ${found.length}`);
    return structuredClone(found[0]);
  };

  const hero = pick("site_hero");
  if (!isShopLink(hero.primary.primary_cta_link)) throw new Error(`${lang}: hero button no longer points to the shop`);
  hero.primary.eyebrow = t.eyebrow;
  hero.primary.primary_cta_label = t.cta;
  hero.primary.primary_cta_link = { link_type: "Web", url: TRIAL_LINK };

  const media = vo.data.slices
    .filter((s) => s.slice_type === "site_text_media" && !isShopLink(s.primary.cta_link) && linkUrl(s.primary.cta_link) !== "/contact")
    .map((s) => structuredClone(s));
  if (media.length !== 2) throw new Error(`${lang}: expected two text/media slices without shop or contact button, found ${media.length}`);

  const steps = pick("site_steps");
  if (steps.items.length !== 4 || !mentionsShop(steps.items[0].body) || !mentionsShop(steps.items[2].body)) {
    throw new Error(`${lang}: steps changed since this script was written`);
  }
  steps.items[0].title = t.step1[0];
  steps.items[0].body = para(t.step1[1]);
  steps.items[2].body = para(t.step3);

  const facts = pick("site_facts");
  if (facts.items.length !== 7) throw new Error(`${lang}: facts changed since this script was written`);
  facts.items = facts.items.slice(0, 6);
  facts.items[5].value = t.music;

  const faq = pick("site_faq");
  const keptFaq = faq.items.filter((i) => !mentionsShop(i.answer));
  if (keptFaq.length !== faq.items.length - 1) throw new Error(`${lang}: expected exactly one FAQ answer about the shop`);
  faq.items = keptFaq;

  const trial = buildSlice({ type: "site_trial", primary: { ...t.trial, tone: "Tinted" } }, `software/${lang}`);

  const slices = [hero, ...media, steps, facts, trial, faq];
  for (const s of slices) delete s.id;

  sw.data.slices = slices;
  sw.data.meta_title = t.meta_title;
  sw.data.meta_description = t.meta_description;
  sanitizeExisting(sw);
  migration.updateDocument(sw, "Software");
  saveEnglishDraft(sw);
  plan.push(`${lang}: software ← ${slices.map((s) => s.slice_type).join(", ")}`);

  // Home: the software tile in the tiles slice.
  const home = await read.getByUID("page", "home", { lang });
  const tile = home.data.slices.flatMap((sl) => (sl.slice_type === "site_tiles" ? sl.items : [])).filter((i) => /MIDIMapper/.test(i.tagline ?? ""));
  if (tile.length !== 1) throw new Error(`${lang}: expected one home tile mentioning MIDIMapper, found ${tile.length}`);
  tile[0].tagline = ELSEWHERE[lang].tagline;
  if (isShopLink(tile[0].secondary_link)) {
    tile[0].secondary_label = null;
    tile[0].secondary_link = { link_type: "Any" };
  }
  sanitizeExisting(home);
  migration.updateDocument(home, "Home");
  saveEnglishDraft(home);

  // About: the bullet "Virtual Orchestrion and MIDIMapper, …".
  const about = await read.getByUID("page", "about", { lang });
  const point = about.data.slices.flatMap((sl) => sl.items ?? []).filter((i) => /MIDIMapper/.test(i.point ?? ""));
  if (point.length !== 1) throw new Error(`${lang}: expected one about bullet mentioning MIDIMapper, found ${point.length}`);
  point[0].point = ELSEWHERE[lang].about;
  sanitizeExisting(about);
  migration.updateDocument(about, "About");
  saveEnglishDraft(about);
  plan.push(`${lang}: home tile → "${ELSEWHERE[lang].tagline}" (shop button removed); about bullet → "${ELSEWHERE[lang].about}"`);
}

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
