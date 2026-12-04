/**
 * Targeted fixes on the live Prismic documents, without rebuilding any page (unlike migrate.mjs):
 *
 * - images without alt text get one from content/image-alts.mjs (ALT_BY_ASSET), and a photo
 *   credit where the original file named one (CREDIT_BY_ASSET);
 * - French pages get French alt text (ALT_FR);
 * - the smARTvalve page loses the Slice Machine starter SEO text and its (empty) blog carousel;
 * - SEO descriptions that are too long are shortened;
 * - the footer loses its Journal (/blog) link;
 * - no page links to the Atelier Frank Decap page any more (the page itself stays): the blocks
 *   that pointed there keep their place, say "restoration" and lose their link;
 * - the Organ Composer is gone: its buttons and links are removed (a second button moves up into
 *   the main place), sentences about it are rewritten (content/organ-composer-removal.mjs).
 *
 * Everything else in a document is sent back unchanged. The changes go to Prismic as drafts in
 * the Migration release: review and publish them there. Nothing is published by this script.
 *
 *   node --env-file=.env.local scripts/content/fix-alts-and-seo.mjs --dry   # show the plan
 *   node --env-file=.env.local scripts/content/fix-alts-and-seo.mjs         # send the drafts
 */
import * as prismic from "@prismicio/client";
import { sanitizeExisting } from "./build-document.mjs";
import { markdownToRichText } from "./markdown-to-rich-text.mjs";
import { ALT_BY_ASSET, CREDIT_BY_ASSET, altFor } from "../../content/image-alts.mjs";
import { COMPOSER_PATH, rewriteComposerText } from "../../content/organ-composer-removal.mjs";

const repo = process.env.PRISMIC_REPOSITORY ?? "decap";
const writeToken = process.env.PRISMIC_WRITE_TOKEN;
const dry = process.argv.includes("--dry");
if (!writeToken && !dry) throw new Error("PRISMIC_WRITE_TOKEN is missing (put it in .env.local)");

/** Types that are being archived in Prismic (Journal, old webshop): left alone. */
const SKIP_TYPES = new Set(["blog", "blog_overview", "product", "success_page"]);

/** SEO texts per document (type/uid/lang). */
const SEO = {
  "page/smartvalve/en-us": {
    meta_title: "smARTvalve: the Organ Valve That Shapes Air | Decap",
    meta_description:
      "smARTvalve gives every organ pipe its own valve and processor: shape the wind, play dynamics and vibrato per pipe, from a console, MIDI controller or DAW.",
  },
  "project/stephan-eicher/fr-fr": {
    // Was the same as the English title.
    meta_title: "Instruments automatiques pour Stephan Eicher | Decap Herentals",
  },
  "page/smartvalve-for-organ-builders/fr-fr": {
    meta_description:
      "smARTvalve : soupape proportionnelle avec capteur et processeur. Pression corrigée 2 000 fois par seconde, de 0 à 400 % de la pression d'harmonisation.",
  },
};

const read = prismic.createClient(repo);
const docs = await read.dangerouslyGetAll({ lang: "*" });

const isImage = (v) => v && typeof v === "object" && typeof v.url === "string" && "dimensions" in v && "alt" in v;

/** Fills or translates alt texts and credits in place; returns a list of what changed. */
function fixImages(doc) {
  const changes = [];
  const fix = (img, where) => {
    const before = img.alt;
    const alt = altFor(img.alt || ALT_BY_ASSET[img.id] || null, doc.lang);
    if (alt && alt !== before) {
      img.alt = alt;
      changes.push(`${before ? "translate" : "alt"} ${where}: ${alt}`);
    }
    if (!before && !alt) changes.push(`⚠ still no alt ${where} (${decodeURIComponent(img.url.split("/").pop().split("?")[0])})`);
    if (!img.copyright && CREDIT_BY_ASSET[img.id]) {
      img.copyright = CREDIT_BY_ASSET[img.id];
      changes.push(`credit ${where}: ${img.copyright}`);
    }
  };
  (function walk(node, path) {
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
    if (!node || typeof node !== "object") return;
    if (isImage(node)) {
      fix(node, path);
      // Responsive views (e.g. "thumbnail") carry their own alt.
      for (const [k, v] of Object.entries(node)) if (isImage(v)) fix(v, `${path}.${k}`);
      return;
    }
    for (const [k, v] of Object.entries(node)) if (k !== "meta_image") walk(v, path ? `${path}.${k}` : k);
  })(doc.data, "");
  return changes;
}

/** Texts that replace the mentions of Atelier Frank Decap on other pages (same as the content files). */
const RESTORATION = {
  "en-us": {
    "eyebrow": "Restoration",
    "card": "Historic book and roll organs are restored by hand. Our MIDI conversion units add MIDI while the book or roll keeps working.",
    "organs_faq": "Yes. Historic organs are restored by hand, and our [MIDI conversion units](/midi-conversion) add MIDI to book and roll organs while the book or roll keeps working.",
    "midi_title": "Installation in Herentals, or by your own organ builder",
    "midi_body": "You buy the MIDI units from Decap Herentals. They can be installed on the same site in Herentals, together with a restoration if your organ needs more than MIDI. You can also have the units installed by your own organ builder.",
    "midi_faq": "They can be installed in Herentals, on the same site. Your own organ builder can install them too.",
    "about_title": "Historic organs, restored by hand",
    "about_body": "Historic organs are restored by hand on the same site, the way earlier generations of the family worked.\n\nA restored book organ can also get our MIDI conversion units, so it plays from books and from MIDI.",
    "aside": "Restoring a historic organ? Tell us about it with the form.",
    "faq_q": "Can you restore a historic organ?",
    "faq_a": "Yes. Describe the organ in the form: the make or builder, the number of keys, book or roll, and its condition.",
    "home_alt": "Restoration in progress in the workshop"
  },
  "fr-fr": {
    "eyebrow": "Restauration",
    "card": "Les orgues historiques à cartons et à rouleaux sont restaurés à la main. Nos modules de conversion MIDI ajoutent le MIDI tout en conservant le fonctionnement du carton ou du rouleau.",
    "organs_faq": "Oui. Les orgues historiques sont restaurés à la main, et nos [modules de conversion MIDI](/midi-conversion) ajoutent le MIDI aux orgues à cartons et à rouleaux tout en conservant le fonctionnement du carton ou du rouleau.",
    "midi_title": "Installation à Herentals, ou par votre propre facteur d'orgues",
    "midi_body": "Vous achetez les modules MIDI chez Decap Herentals. Ils peuvent être installés sur le même site à Herentals, avec une restauration si votre orgue a besoin de plus que du MIDI. Vous pouvez aussi faire installer les modules par votre propre facteur d'orgues.",
    "midi_faq": "Ils peuvent être installés à Herentals, sur le même site. Votre propre facteur d'orgues peut aussi les installer.",
    "about_title": "Des orgues historiques, restaurés à la main",
    "about_body": "Les orgues historiques sont restaurés à la main sur le même site, comme le faisaient les générations précédentes de la famille.\n\nUn orgue à cartons restauré peut aussi recevoir nos modules de conversion MIDI : il joue alors à partir de cartons et en MIDI.",
    "aside": "Vous faites restaurer un orgue historique ? Parlez-nous-en via le formulaire.",
    "faq_q": "Pouvez-vous restaurer un orgue historique ?",
    "faq_a": "Oui. Décrivez l'orgue dans le formulaire : la marque ou le facteur, le nombre de touches, carton ou rouleau, et son état.",
    "home_alt": "Restauration en cours à l'atelier"
  }
};
const RESTORATION_BRIEF = {
  "home": "Organ restoration in progress in the workshop",
  "midi": "An open book organ in the workshop, warm light, 4:3",
  "about": "A historic organ being restored in the workshop, warm light, portrait 4:5"
};
/** The restoration photo that replaces the brothers' portrait on the About page. */
const RESTORATION_PHOTO = { id: "jb6dI5hKHP7T_8l0", alt: "Restoration in progress: organ parts on the workbench in warm light" };

const FRANK = /^\/frank-decap\b/;
const LABEL_OF = { primary_link: "primary_label", secondary_link: "secondary_label", cta_link: "cta_label", primary_cta_link: "primary_cta_label", secondary_cta_link: "secondary_cta_label", link: "link_label" };
const linksToFrank = (rt) => Array.isArray(rt) && rt.some((b) => b.spans?.some((sp) => sp.type === "hyperlink" && FRANK.test(sp.data?.url ?? "")));
const paragraph = (text) => [{ type: "paragraph", text, spans: [] }];

/** Removes links to /frank-decap and rewrites the blocks around them to plain "restoration". */
function removeFrankLinks(doc, docs) {
  const changes = [];
  if (doc.uid === "frank-decap") return changes;
  const t = RESTORATION[doc.lang];
  if (doc.type === "settings") {
    for (const section of doc.data.footer_sections ?? []) {
      const before = section.section_links?.length ?? 0;
      section.section_links = (section.section_links ?? []).filter((l) => !FRANK.test(l.link_url?.url ?? ""));
      if (section.section_links.length !== before) changes.push(`footer "${section.section_title}": removed the Restoration link`);
    }
    return changes;
  }
  for (const [si, slice] of (doc.data.slices ?? []).entries()) {
    for (const [ii, group] of [slice.primary, ...(slice.items ?? [])].entries()) {
      if (!group) continue;
      const where = `slices[${si}]${ii ? `.items[${ii - 1}]` : ".primary"}`;
      const linked = Object.keys(LABEL_OF).filter((k) => FRANK.test(group[k]?.url ?? ""));
      for (const k of linked) {
        group[k] = { link_type: "Any" };
        group[LABEL_OF[k]] = null;
        changes.push(`${where}: removed the ${k} to /frank-decap`);
      }
      if (!t) continue;
      if (linked.length && slice.slice_type === "site_tiles") {
        group.eyebrow = t.eyebrow;
        if (group.image?.url) group.image.alt = t.home_alt;
        group.image_brief = RESTORATION_BRIEF.home;
        changes.push(`${where}: tile now "${t.eyebrow}"`);
      }
      if (linked.includes("link") && slice.slice_type === "site_card_grid") {
        group.body = paragraph(t.card);
        changes.push(`${where}: card text without the name`);
      }
      if (linked.includes("cta_link") && slice.slice_type === "site_text_media") {
        const about = doc.uid === "about";
        group.title = about ? t.about_title : t.midi_title;
        group.body = markdownToRichText(about ? t.about_body : t.midi_body);
        group.image_brief = about ? RESTORATION_BRIEF.about : RESTORATION_BRIEF.midi;
        if (about) {
          const photo = docs.find((d) => d.type === "page" && d.uid === "home" && d.lang === doc.lang)?.data.slices?.flatMap((s) => s.items ?? []).find((i) => i.image?.id === RESTORATION_PHOTO.id)?.image;
          if (photo) group.image = { ...photo, alt: altFor(RESTORATION_PHOTO.alt, doc.lang) };
        }
        changes.push(`${where}: section rewritten to restoration`);
      }
      if (slice.slice_type === "site_faq" && linksToFrank(group.answer)) {
        if (doc.uid === "organs") group.answer = markdownToRichText(t.organs_faq);
        else if (doc.uid === "midi-conversion") group.answer = paragraph(t.midi_faq);
        else if (doc.uid === "contact") Object.assign(group, { question: t.faq_q, answer: paragraph(t.faq_a) });
        else for (const b of group.answer) b.spans = (b.spans ?? []).filter((sp) => !FRANK.test(sp.data?.url ?? ""));
        changes.push(`${where}: FAQ answer without the link`);
      }
      for (const [k, v] of Object.entries(group)) {
        if (!linksToFrank(v)) continue;
        if (k === "aside_body") {
          const i = v.findIndex((b) => linksToFrank([b]));
          v[i] = paragraph(t.aside)[0];
        } else {
          // Anything else (the privacy policy): keep the text, drop the link.
          for (const b of v) b.spans = (b.spans ?? []).filter((sp) => !(sp.type === "hyperlink" && FRANK.test(sp.data?.url ?? "")));
        }
        changes.push(`${where}.${k}: removed the link to /frank-decap`);
      }
    }
  }
  if (JSON.stringify(doc.data).includes('"/frank-decap')) changes.push("⚠ still links to /frank-decap");
  return changes;
}

/** Removes the Organ Composer: buttons, links, footer entry and the sentences that point to it. */
function removeComposer(doc) {
  const changes = [];
  if (doc.uid === "organ-composer") return changes;
  if (doc.type === "settings") {
    for (const section of doc.data.footer_sections ?? []) {
      const before = section.section_links?.length ?? 0;
      section.section_links = (section.section_links ?? []).filter((l) => !COMPOSER_PATH.test(l.link_url?.url ?? ""));
      if (section.section_links.length !== before) changes.push(`footer "${section.section_title}": removed the Organ Composer link`);
    }
    return changes;
  }
  const isComposer = (link) => COMPOSER_PATH.test(link?.url ?? "");
  for (const [si, slice] of (doc.data.slices ?? []).entries()) {
    for (const [ii, group] of [slice.primary, ...(slice.items ?? [])].entries()) {
      if (!group) continue;
      const where = `slices[${si}]${ii ? `.items[${ii - 1}]` : ".primary"}`;
      // A main button to the Composer: the second button (if any) takes its place.
      for (const [main, second] of [["primary_cta", "secondary_cta"], ["primary", "secondary"]]) {
        const [mainLink, mainLabel] = main === "primary" ? ["primary_link", "primary_label"] : [`${main}_link`, `${main}_label`];
        const [secLink, secLabel] = second === "secondary" ? ["secondary_link", "secondary_label"] : [`${second}_link`, `${second}_label`];
        if (isComposer(group[mainLink]) && group[secLabel] && group[secLink]?.url && !isComposer(group[secLink])) {
          [group[mainLink], group[mainLabel]] = [group[secLink], group[secLabel]];
          [group[secLink], group[secLabel]] = [{ link_type: "Any" }, null];
          changes.push(`${where}: "${group[mainLabel]}" is now the main button`);
        }
      }
      for (const k of Object.keys(LABEL_OF)) {
        if (!isComposer(group[k])) continue;
        group[k] = { link_type: "Any" };
        group[LABEL_OF[k]] = null;
        changes.push(`${where}: removed the ${k} to the Organ Composer`);
      }
      for (const [k, v] of Object.entries(group)) {
        if (typeof v === "string" && rewriteComposerText(v) !== v) {
          group[k] = rewriteComposerText(v);
          changes.push(`${where}.${k}: ${group[k]}`);
        }
        if (!Array.isArray(v)) continue;
        for (const b of v) {
          if (typeof b?.text !== "string") continue;
          const text = rewriteComposerText(b.text);
          const links = (b.spans ?? []).some((sp) => sp.type === "hyperlink" && isComposer(sp.data));
          if (text === b.text && !links) continue;
          // Keep only the formatting before the first change: the rest of the text moved.
          let cut = 0;
          while (cut < text.length && text[cut] === b.text[cut]) cut++;
          b.spans = (b.spans ?? []).filter((sp) => sp.end <= cut && !(sp.type === "hyperlink" && isComposer(sp.data)));
          b.text = text;
          changes.push(`${where}.${k}: ${text}`);
        }
      }
    }
  }
  if (JSON.stringify(doc.data).includes('"/organ-composer')) changes.push("⚠ still links to the Organ Composer");
  return changes;
}

/**
 * Brand spelling (content/VOICE.md): "smARTvalve", never "SmartValve". Same length, so rich-text
 * formatting offsets stay valid. Select fields (e.g. the tile style "SmartValve") are options,
 * not text: left alone.
 */
const BRAND = [[/\bSmartValve\b/g, "smARTvalve"]];
const SELECT_KEYS = new Set(["style", "theme", "tone", "layout", "variation", "slice_type"]);
function fixBrandSpelling(doc) {
  const changes = [];
  const fix = (text) => BRAND.reduce((t, [re, to]) => t.replace(re, to), text);
  (function walk(node, path) {
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
    if (!node || typeof node !== "object") return;
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string") {
        if (SELECT_KEYS.has(k) || k === "url" || k.endsWith("_brief")) continue;
        const fixed = fix(v);
        if (fixed !== v) {
          node[k] = fixed;
          changes.push(`spelling ${path}.${k}`);
        }
      } else walk(v, `${path}.${k}`);
    }
  })(doc.data, "");
  return changes;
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

/** Embeds the Migration API must resolve again; a video that can no longer be embedded blocks the whole run. */
async function deadEmbeds(doc) {
  const urls = [];
  (function walk(n) {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== "object") return;
    if (typeof n.embed_url === "string") urls.push(n.embed_url);
    else Object.values(n).forEach(walk);
  })(doc.data);
  const dead = [];
  for (const url of urls) {
    if (!/youtube\.com|youtu\.be/.test(url)) continue;
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!res.ok) dead.push(`${url} (YouTube ${res.status})`);
  }
  return dead;
}

const migration = prismic.createMigration();
const plan = [];
let alts = 0;

for (const doc of docs) {
  if (SKIP_TYPES.has(doc.type)) continue;
  const key = `${doc.type}/${doc.uid ?? "-"}/${doc.lang}`;
  const changes = fixImages(doc);
  alts += changes.filter((c) => !c.startsWith("⚠")).length;

  for (const [field, value] of Object.entries(SEO[key] ?? {})) {
    if (doc.data[field] !== value) {
      doc.data[field] = value;
      changes.push(`${field}: ${value} (${value.length} chars)`);
    }
  }

  if (doc.type === "page") {
    const before = doc.data.slices.length;
    doc.data.slices = doc.data.slices.filter((s) => !s.slice_type.startsWith("smart_valve_blogs"));
    if (doc.data.slices.length !== before) changes.push("removed the blog carousel slice");
  }

  if (doc.type === "settings") {
    for (const section of doc.data.footer_sections ?? []) {
      const before = section.section_links?.length ?? 0;
      section.section_links = (section.section_links ?? []).filter((l) => !/^\/(?:[a-z]{2}\/)?blog\b/.test(l.link_url?.url ?? ""));
      if (section.section_links.length !== before) changes.push(`footer "${section.section_title}": removed the Journal link`);
    }
  }

  changes.push(...removeFrankLinks(doc, docs));
  changes.push(...removeComposer(doc));
  changes.push(...fixBrandSpelling(doc));

  const real = changes.filter((c) => !c.startsWith("⚠"));
  if (changes.length) plan.push(`${real.length ? "update" : "check "} ${key}\n${changes.map((c) => `    ${c}`).join("\n")}`);
  if (!real.length) continue;
  const dead = await deadEmbeds(doc);
  if (dead.length) {
    plan.push(`skip   ${key}: video can no longer be embedded, fix it in Prismic first: ${dead.join(", ")}`);
    continue;
  }
  sanitizeExisting(doc);
  dropForeignImages(doc.data);
  migration.updateDocument(doc, prismic.asText(doc.data.title ?? []) || doc.uid || doc.type);
}

console.log(plan.join("\n"));
console.log(`\n${migration._documents.length} documents, ${alts} image changes.`);
if (dry) {
  console.log("Dry run: nothing sent.");
} else {
  const write = prismic.createWriteClient(repo, { writeToken });
  await write.migrate(migration, {
    reporter: (event) => {
      if (event.type === "documents:updated" || event.type === "end") console.log(event.type, JSON.stringify(event.data?.migration ?? event.data ?? {}).slice(0, 200));
    },
  });
  console.log("\nDone. Review the drafts in Prismic → Releases → Migration release, then publish.");
}
