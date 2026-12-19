/**
 * The software page becomes the Virtual Orchestrion demo page (2026-12), while the full app, the
 * shop and MIDIMapper wait. English only: French and Dutch follow with
 * `translate-locales.mjs --changed`, which translates the English draft this script saves.
 *
 * Page: centered hero on the monitor render, tiles with the two orchestrion skins, the book view
 * and the multi-view, a bento of what the player does, the steps and FAQ of the Virtual
 * Orchestrion page (shop parts removed), and the SiteTrial form (email → download link).
 * Also: the home software tile and the about bullet lose MIDIMapper and the shop.
 *
 * /virtual-orchestrion and /midimapper redirect to /software (src/lib/legacy-redirects.ts); their
 * documents stay in Prismic for later.
 *
 *   node --env-file=.env.local scripts/content/software-demo.mjs --dry   (plan only, saves the English draft)
 *   node --env-file=.env.local scripts/content/software-demo.mjs         (drafts in the Migration release)
 */
import * as prismic from "@prismicio/client";
import { buildSlice, sanitizeExisting } from "./build-document.mjs";
import { saveEnglishDraft } from "./english-drafts.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

const LANG = "en-us";
const TRIAL_LINK = "/software#trial";
const para = (text) => [{ type: "paragraph", text, spans: [] }];

/**
 * Renders of the app (2026-12) in the media library. The monitor's backdrop is pure white (the page);
 * the tile images are cropped around the screens on #f5f5f7, the Light tile colour, so no edge shows.
 */
const IMG = {
  monitor: { id: "N03jUWbuq-Z0p9bI", file: "virtual-orchestrion-monitor-white.png", w: 1672, h: 941, alt: "Virtual Orchestrion on a monitor, playing the Decap Model 2010 orchestrion" },
  skins: { id: "2P9nxsReRJvAOSKQ", file: "virtual-orchestrion-model-2010-1970-tile.png", w: 1694, h: 658, alt: "Virtual Orchestrion with the Decap Model 2010 and the Decap Model 1970 orchestrion side by side" },
  book: { id: "tCNTng3rBEvPEVFv", file: "virtual-orchestrion-book-view-tile.png", w: 1475, h: 859, alt: "The book view of Virtual Orchestrion: the music book scrolls past as the music plays" },
  multi: { id: "x5xFcw9Jh5R3zmWI", file: "virtual-orchestrion-multi-view-tile.png", w: 1655, h: 915, alt: "Multi-view in Virtual Orchestrion: playlist, book view and orchestrion in one window" },
};
const image = (key) => ({
  id: IMG[key].id,
  url: `https://images.prismic.io/${repo}/${IMG[key].id}_${IMG[key].file}?auto=format,compress`,
  alt: IMG[key].alt,
  copyright: null,
  dimensions: { width: IMG[key].w, height: IMG[key].h },
  edit: { x: 0, y: 0, zoom: 1, background: "transparent" },
});

const linkUrl = (l) => l?.url ?? l?.uid ?? "";
const isShopLink = (l) => /^\/?(shop|software\/)/.test(linkUrl(l).replace(/^\/[a-z]{2}\//, "/").replace(/^\//, ""));
const mentionsShop = (rich) => /\b(shop|boutique|winkel)\b/i.test(prismic.asText(rich ?? []));

const read = prismic.createClient(repo);
const migration = prismic.createMigration();
const plan = [];

// Check the image URLs before anything is sent.
for (const key of Object.keys(IMG)) {
  const res = await fetch(image(key).url, { method: "HEAD" });
  if (!res.ok) throw new Error(`image ${key} not found in the media library (${res.status})`);
}

const vo = await read.getByUID("page", "virtual-orchestrion", { lang: LANG });
const sw = await read.getByUID("page", "software", { lang: LANG });
const pick = (type) => {
  const found = vo.data.slices.filter((s) => s.slice_type === type);
  if (found.length !== 1) throw new Error(`expected one ${type} on the Virtual Orchestrion page, found ${found.length}`);
  return structuredClone(found[0]);
};

const hero = buildSlice(
  {
    type: "site_hero",
    primary: {
      layout: "Centered",
      eyebrow: "Virtual Orchestrion",
      title: "One player for your whole orchestrion",
      intro: "Plays MIDI, audio and video and gives every instrument its own part. Try it free on Windows.",
      primary_cta_label: "Download the free demo",
      primary_cta_link: TRIAL_LINK,
      image_shape: "Wide 16:9",
      image_fit: "Contain",
      overlay: "None",
      tone: "Default",
    },
  },
  "software",
);
hero.primary.image = image("monitor");

const tileBase = { style: "Light", image_fit: "Contain", image_position: "Bottom", image_size: "100%", overlay: "None" };
const tiles = buildSlice(
  {
    type: "site_tiles",
    primary: { tone: "Default" },
    items: [
      {
        ...tileBase,
        size: "Full",
        eyebrow: "Two orchestrions",
        title: "Choose your orchestrion.",
        tagline: "The Decap Model 2010 or the Decap Model 1970, one click apart.",
      },
      {
        ...tileBase,
        size: "Half",
        eyebrow: "Book view",
        title: "The music book, fully digital.",
        tagline: "Follow the book as it plays, also on organs converted to MIDI.",
      },
      {
        ...tileBase,
        size: "Half",
        eyebrow: "Multi-view",
        title: "Everything at a glance.",
        tagline: "Playlist, book and orchestrion in one window.",
      },
    ],
  },
  "software",
);
tiles.items[0].image = image("skins");
tiles.items[1].image = image("book");
tiles.items[2].image = image("multi");

const bento = buildSlice(
  {
    type: "site_bento",
    primary: { title: "What Virtual Orchestrion does", tone: "Default" },
    items: [
      {
        size: "Large",
        style: "Dark",
        visual: "None",
        value: "121",
        value_label: "keys of music on a 105-key organ",
        body: "Ranks your organ does not have are added virtually, with samples recorded in our workshop.",
      },
      {
        size: "Wide",
        style: "Light",
        visual: "None",
        title: "Every instrument plays its own part",
        body: "Decap organs, self-playing instruments and QRS pianos, driven together from one arrangement.",
      },
      {
        size: "Small",
        style: "Light",
        visual: "None",
        value: "8 + 8",
        value_label: "VSTi and DXi instruments",
        body: "For the parts without a real instrument.",
      },
      {
        size: "Small",
        style: "Light",
        visual: "None",
        title: "MIDI, audio and video",
        body: "Your own files, in playlists and favourites.",
      },
    ],
  },
  "software",
);

const steps = pick("site_steps");
if (steps.items.length !== 4 || !mentionsShop(steps.items[0].body) || !mentionsShop(steps.items[2].body)) {
  throw new Error("steps on the Virtual Orchestrion page changed since this script was written");
}
steps.primary.eyebrow = null;
steps.items[0].title = "Install the demo";
steps.items[0].body = para("Download the free demo below and install it on your Windows computer.");
steps.items[2].body = para("Play your own MIDI, audio and video files.");

const trial = buildSlice(
  {
    type: "site_trial",
    primary: {
      title: "Download the free demo",
      intro: "Leave your email address and we send you the download link, with the install steps.",
      details: "- For Windows computers\n- About 300 MB",
      tone: "Tinted",
    },
  },
  "software",
);

const faq = pick("site_faq");
const keptFaq = faq.items.filter((i) => !mentionsShop(i.answer));
if (keptFaq.length !== faq.items.length - 1) throw new Error("expected exactly one FAQ answer about the shop");
faq.items = keptFaq;
faq.primary.eyebrow = null;

const slices = [hero, tiles, bento, steps, trial, faq];
for (const s of slices) delete s.id;
sw.data.slices = slices;
sw.data.meta_title = "Virtual Orchestrion: free demo | Decap Herentals";
sw.data.meta_description =
  "One player for your whole Decap ensemble and QRS pianos, with animated orchestrion and book views. Download the free demo for Windows.";
sw.data.meta_image = image("monitor");
sanitizeExisting(sw);
migration.updateDocument(sw, "Software");
saveEnglishDraft(sw);
plan.push(`software: ${slices.map((s) => s.slice_type).join(", ")}`);

// Home: the software tile in the tiles slice.
const home = await read.getByUID("page", "home", { lang: LANG });
const tile = home.data.slices.flatMap((sl) => (sl.slice_type === "site_tiles" ? sl.items : [])).filter((i) => linkUrl(i.primary_link) === "/software");
if (tile.length !== 1) throw new Error(`expected one home tile linking to /software, found ${tile.length}`);
tile[0].tagline = "Virtual Orchestrion: try the free demo.";
if (isShopLink(tile[0].secondary_link)) {
  tile[0].secondary_label = null;
  tile[0].secondary_link = { link_type: "Any" };
}
sanitizeExisting(home);
migration.updateDocument(home, "Home");
saveEnglishDraft(home);
plan.push(`home: software tile → "${tile[0].tagline}", no shop button`);

// About: the software bullet without MIDIMapper.
const about = await read.getByUID("page", "about", { lang: LANG });
const point = about.data.slices.flatMap((sl) => sl.items ?? []).filter((i) => /^Virtual Orchestrion/.test(i.point ?? ""));
if (point.length !== 1) throw new Error(`expected one about bullet on Virtual Orchestrion, found ${point.length}`);
point[0].point = "Virtual Orchestrion, our player software";
sanitizeExisting(about);
migration.updateDocument(about, "About");
saveEnglishDraft(about);
plan.push(`about: bullet → "${point[0].point}"`);

console.log("Plan (en-us):\n  " + plan.join("\n  ") + "\n\nFrench and Dutch: run translate-locales.mjs --changed afterwards.");
if (dry) {
  console.log("\nDry run: nothing sent (English draft saved for preview and translation).");
} else {
  const write = prismic.createWriteClient(repo, { writeToken });
  await write.migrate(migration, {
    reporter: (e) => {
      if (e.type === "documents:updated" || e.type === "end") console.log(e.type, JSON.stringify(e.data?.migration ?? e.data ?? {}).slice(0, 200));
    },
  });
  console.log("\nDone. Review the drafts in Prismic → Releases → Migration release, then publish.");
}
