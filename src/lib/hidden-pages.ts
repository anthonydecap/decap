/**
 * Pages that stay reachable by URL but are hidden from search engines: left out of the sitemap
 * and marked noindex. Nothing on the site links to them.
 *
 * - frank-decap: Atelier Frank Decap, unlinked for now (2026-12).
 */
export const HIDDEN_PAGE_UIDS = new Set(["frank-decap"]);

/**
 * Pages taken off the site: their URLs redirect (src/lib/legacy-redirects.ts), so they stay out
 * of the sitemap even while a document is left in Prismic.
 *
 * - organ-composer: the Organ Composer (2026-12).
 * - virtual-orchestrion, midimapper: parked until the shop is live (2026-12); /software is the demo download.
 * - bellow-organ: the Bellow Organ (2026-12-20); /bellow-organ goes to /instruments.
 */
export const REMOVED_PAGE_UIDS = new Set(["organ-composer", "virtual-orchestrion", "midimapper", "bellow-organ"]);
