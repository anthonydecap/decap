/**
 * The Organ Composer was taken off the site (2026-12). Sentences that pointed to it are rewritten
 * (or dropped when the replacement is ""); buttons and links to it are removed. Used by
 * scripts/content/fix-alts-and-seo.mjs on the live Prismic documents. The content files in
 * content/pages and content/i18n were updated the same way.
 */
export const COMPOSER_PATH = /^\/organ-composer\b/;

/** Old text → new text, in all languages. Markdown variants are for the content files. */
export const COMPOSER_TEXT = {
  // English
  "Pick a starting design and a few options in the Organ Composer.": "Tell us where the organ will play and what music you love.",
  "Pick a starting design in the Organ Composer and tell us where the organ will play.": "Tell us where the organ will play and what music you love.",
  " The Organ Composer is a quick way to send us a starting point.": "",
  " The [Organ Composer](/organ-composer) is a quick way to send us a starting point.": "",
  "Start with a design and a few choices": "Tell us about your organ",
  // French
  "Choisissez un modèle de départ et quelques options dans l'Organ Composer.": "Dites-nous où l'orgue jouera et quelle musique vous aimez.",
  "Choisissez un modèle de départ dans l'Organ Composer et dites-nous où l'orgue jouera.": "Dites-nous où l'orgue jouera et quelle musique vous aimez.",
  " L'Organ Composer est un moyen rapide de nous envoyer un point de départ.": "",
  " L'[Organ Composer](/organ-composer) est un moyen rapide de nous envoyer un point de départ.": "",
  "Commencez par un modèle et quelques choix": "Parlez-nous de votre orgue",
  // Dutch
  "Kies een basisontwerp en enkele opties in de Organ Composer.": "Vertel ons waar het orgel zal spelen en van welke muziek u houdt.",
  "Kies een basisontwerp in de Organ Composer en vertel ons waar het orgel zal spelen.": "Vertel ons waar het orgel zal spelen en van welke muziek u houdt.",
  " Met de [Organ Composer](/organ-composer) stuurt u ons snel een vertrekpunt.": "",
  "Begin met een ontwerp en enkele keuzes": "Vertel ons over uw orgel",
  // German
  "Wählen Sie im Organ Composer einen Ausgangsentwurf und ein paar Optionen.": "Erzählen Sie uns, wo die Orgel spielen wird und welche Musik Sie lieben.",
  "Wählen Sie im Organ Composer einen Ausgangsentwurf und sagen Sie uns, wo die Orgel spielen wird.": "Erzählen Sie uns, wo die Orgel spielen wird und welche Musik Sie lieben.",
  " Mit dem [Organ Composer](/organ-composer) schicken Sie uns schnell einen Ausgangspunkt.": "",
  "Beginnen Sie mit einem Entwurf und ein paar Entscheidungen": "Erzählen Sie uns von Ihrer Orgel",
};

/** Applies COMPOSER_TEXT to a string; returns the string unchanged when nothing matches. */
export function rewriteComposerText(text) {
  let out = text;
  for (const [from, to] of Object.entries(COMPOSER_TEXT)) out = out.split(from).join(to);
  return out;
}
