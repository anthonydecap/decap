import type { UrlLocale } from "@/i18n";

/*
 * Fallback menu and footer per language, used when the Prismic settings document for that
 * language does not exist (yet). Client-safe. Keep in step with scripts/content/site-updates.mjs.
 */
type Link = { label: string; link: { url: string } };
type FooterSection = { section_title: string; section_links: { link_text: string; link_url: { url: string } }[] };

const NAV: Record<UrlLocale, [string, string][]> = {
  en: [["Organs", "/organs"], ["Organ pipes", "/organ-pipes"], ["Instruments", "/instruments"], ["smARTvalve", "/smartvalve"], ["Modular pipe organ", "/modular-pipe-organ"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Work", "/work"], ["About", "/about"]],
  fr: [["Orgues", "/organs"], ["Tuyaux d’orgue", "/organ-pipes"], ["Instruments", "/instruments"], ["smARTvalve", "/smartvalve"], ["Orgue modulaire", "/modular-pipe-organ"], ["Brass Core", "/brass-core"], ["Logiciels", "/software"], ["Réalisations", "/work"], ["À propos", "/about"]],
  nl: [["Orgels", "/organs"], ["Orgelpijpen", "/organ-pipes"], ["Instrumenten", "/instruments"], ["smARTvalve", "/smartvalve"], ["Modulair pijporgel", "/modular-pipe-organ"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Realisaties", "/work"], ["Over ons", "/about"]],
  de: [["Orgeln", "/organs"], ["Orgelpfeifen", "/organ-pipes"], ["Instrumente", "/instruments"], ["smARTvalve", "/smartvalve"], ["Modulare Pfeifenorgel", "/modular-pipe-organ"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Projekte", "/work"], ["Über uns", "/about"]],
};

const instruments = (modularPipeOrgan: string): [string, string][] => [["Accordion Pedestal & Cube", "/accordion"], [modularPipeOrgan, "/modular-pipe-organ"], ["Percussion Unit", "/percussion-unit"], ["Mallet Percussion", "/mallet-percussion"]];

const FOOTER: Record<UrlLocale, [string, [string, string][]][]> = {
  en: [
    ["Organs", [["New organs", "/organs"], ["MIDI conversion", "/midi-conversion"], ["Organ pipes", "/organ-pipes"]]],
    ["Instruments", instruments("Modular pipe organ")],
    ["Decap", [["smARTvalve", "/smartvalve"], ["For organ builders", "/smartvalve-for-organ-builders"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Work", "/work"], ["About", "/about"], ["Contact", "/contact"]]],
  ],
  fr: [
    ["Orgues", [["Nouveaux orgues", "/organs"], ["Conversion MIDI", "/midi-conversion"], ["Tuyaux d’orgue", "/organ-pipes"]]],
    ["Instruments", instruments("Orgue modulaire")],
    ["Decap", [["smARTvalve", "/smartvalve"], ["Pour les facteurs d’orgues", "/smartvalve-for-organ-builders"], ["Brass Core", "/brass-core"], ["Logiciels", "/software"], ["Réalisations", "/work"], ["À propos", "/about"], ["Contact", "/contact"]]],
  ],
  nl: [
    ["Orgels", [["Nieuwe orgels", "/organs"], ["MIDI-ombouw", "/midi-conversion"], ["Orgelpijpen", "/organ-pipes"]]],
    ["Instrumenten", instruments("Modulair pijporgel")],
    ["Decap", [["smARTvalve", "/smartvalve"], ["Voor orgelbouwers", "/smartvalve-for-organ-builders"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Realisaties", "/work"], ["Over ons", "/about"], ["Contact", "/contact"]]],
  ],
  de: [
    ["Orgeln", [["Neue Orgeln", "/organs"], ["MIDI-Umbau", "/midi-conversion"], ["Orgelpfeifen", "/organ-pipes"]]],
    ["Instrumente", instruments("Modulare Pfeifenorgel")],
    ["Decap", [["smARTvalve", "/smartvalve"], ["Für Orgelbauer", "/smartvalve-for-organ-builders"], ["Brass Core", "/brass-core"], ["Software", "/software"], ["Projekte", "/work"], ["Über uns", "/about"], ["Kontakt", "/contact"]]],
  ],
};

/**
 * Pages that are left out of every menu and the footer. Checked on the resolved link, so it works for the Prismic
 * menus and the fallback ones. Remove a path to show it again.
 *
 * - /pipes: replaced by the modular pipe organ; can go once the settings without it are published in Prismic.
 */
const HIDDEN_FROM_MENUS = new Set(["/pipes"]);

/** True for a link (e.g. "/en/pipes", "/pipes/", "https://decap.be/nl/pipes") to a page hidden from the menus. */
export function hiddenFromMenus(href: string | null | undefined): boolean {
  if (!href) return false;
  const path = href.replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/^\/(en|fr|nl|de)(?=\/|$)/, "").replace(/\/+$/, "");
  return HIDDEN_FROM_MENUS.has(path || "/");
}

export const CONTACT_LABEL: Record<UrlLocale, string> = { en: "Contact", fr: "Contact", nl: "Contact", de: "Kontakt" };

export function defaultNavigation(lang: UrlLocale): Link[] {
  return NAV[lang].map(([label, url]) => ({ label, link: { url } }));
}

export function defaultFooterSections(lang: UrlLocale): FooterSection[] {
  return FOOTER[lang].map(([section_title, links]) => ({
    section_title,
    section_links: links.map(([link_text, url]) => ({ link_text, link_url: { url } })),
  }));
}

/** English menu (kept for existing imports). */
export const DEFAULT_NAVIGATION = defaultNavigation("en");
