/**
 * English drafts as the source for the translations. Drafts in the Migration release are invisible
 * to the Content API, so a script that sends an English draft also saves it here
 * (content/translations/drafts/<type>-<uid>.json). translate-locales.mjs then translates the draft
 * instead of the published English, so French and Dutch get the same content as the new English.
 *
 * Each file remembers the publication date of the English document it was built from. Once that
 * document is published again (the draft went live, or someone edited it in Prismic), the file is
 * stale and ignored: the published English is the source again. Stale files can be deleted.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(import.meta.dirname, "..", "..", "content", "translations", "drafts");

/** Call with the English document after the script's changes (its publication date is untouched). */
export function saveEnglishDraft(draft) {
  if (draft.lang !== "en-us") return;
  mkdirSync(DIR, { recursive: true });
  const file = join(DIR, `${draft.type}-${draft.uid ?? draft.type}.json`);
  writeFileSync(file, JSON.stringify({ basedOn: draft.last_publication_date, doc: draft }, null, 1) + "\n");
}

/** English documents with their drafts applied. Logs which drafts are used and which are stale. */
export function withEnglishDrafts(english) {
  if (!existsSync(DIR)) return english;
  const drafts = new Map();
  const unpublished = [];
  for (const name of readdirSync(DIR).filter((n) => n.endsWith(".json"))) {
    const { basedOn, doc } = JSON.parse(readFileSync(join(DIR, name), "utf8"));
    const live = english.find((d) => d.id === doc.id);
    if (!live) {
      // A document that exists only in the Migration release (never published): translate the draft.
      if (basedOn === null) {
        console.log(`draft  ${name}: new document, translating the draft from the Migration release`);
        unpublished.push(doc);
      }
      continue;
    }
    if (live.last_publication_date !== basedOn) {
      console.log(`draft  ${name}: English was published since, using the published version (file can be deleted)`);
      continue;
    }
    console.log(`draft  ${name}: translating the English draft from the Migration release`);
    drafts.set(doc.id, { ...live, data: doc.data });
  }
  return [...english.map((d) => drafts.get(d.id) ?? d), ...unpublished];
}
