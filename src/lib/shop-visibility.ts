/**
 * The webshop is hidden on the production site until it is ready to go live (CLAUDE.md, "Before
 * production"). Hidden: shop pages redirect (src/proxy.ts), buttons to them disappear and text
 * links to them read as plain text. Admin, login and the shop APIs keep working for staff.
 *
 * Set at build time in next.config.ts: hidden on Vercel production unless SHOP_PUBLIC=true;
 * visible on previews and locally, so the shop can still be tested.
 */
export const SHOP_HIDDEN = process.env.SHOP_HIDDEN === "1";

/** Customer-facing shop paths: /shop…, /software/<product> (with or without language prefix). */
export function isShopPath(href: string | null | undefined): boolean {
  if (!href) return false;
  const path = href.replace(/^https?:\/\/(www\.)?decap\.be/, "").split(/[?#]/)[0];
  return /^(\/[a-z]{2})?\/shop(\/|$)/.test(path) || /^(\/[a-z]{2})?\/software\/[^/]+/.test(path);
}

/** True when this link points to the hidden shop. */
export const isHiddenShopLink = (href: string | null | undefined) => SHOP_HIDDEN && isShopPath(href);
