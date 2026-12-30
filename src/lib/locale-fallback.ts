import "server-only";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { asLink, type PrismicDocument } from "@prismicio/client";
import { DEFAULT_PRISMIC_LANG, DEFAULT_URL_LANG, LOCALE_PATH_PREFIXES, type UrlLocale } from "@/i18n";
import { REPLACED_PAGES } from "@/lib/hidden-pages";
import { prismicGetByUID } from "@/lib/prismic-get-by-uid";
import { createClient } from "@/prismicio";

/**
 * A page that is not translated yet: send the visitor to the English version instead of a 404
 * (temporary redirect, so it switches over as soon as the translation is published).
 */
export async function fallbackToDefaultLocale(type: string, uid: string, urlLang: UrlLocale): Promise<never> {
  if (urlLang !== DEFAULT_URL_LANG) {
    const original = await prismicGetByUID<PrismicDocument>(createClient(), type, uid, { lang: DEFAULT_PRISMIC_LANG }).catch(() => null);
    const path = original ? asLink(original) : null;
    if (path) redirect(path);
  }
  notFound();
}

/**
 * A page that was replaced by another one (REPLACED_PAGES): send the visitor to the new page once that is published.
 * Call it before loading the old page, so it still works after the old document is archived.
 */
export async function redirectReplacedPage(uid: string, urlLang: UrlLocale): Promise<void> {
  const replacement = REPLACED_PAGES.get(uid);
  if (!replacement) return;
  const published = await prismicGetByUID<PrismicDocument>(createClient(), "page", replacement, { lang: DEFAULT_PRISMIC_LANG }).catch(() => null);
  if (published) permanentRedirect(`/${urlLang}/${replacement}`);
}

/**
 * Static params plus every untranslated page, so its redirect to English is built ahead. Rendered
 * on demand, the first response carried its Location header twice, which browsers can reject.
 */
export function withFallbackParams(published: { lang: string; uid: string }[]) {
  const have = new Set(published.map((p) => `${p.lang}/${p.uid}`));
  const fallbacks = published
    .filter((p) => p.lang === DEFAULT_URL_LANG)
    .flatMap((p) =>
      LOCALE_PATH_PREFIXES.filter((lang) => lang !== DEFAULT_URL_LANG && !have.has(`${lang}/${p.uid}`)).map((lang) => ({ lang, uid: p.uid })),
    );
  return [...published, ...fallbacks];
}
