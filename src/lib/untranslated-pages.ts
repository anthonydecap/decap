import "server-only";
import { DEFAULT_URL_LANG, prismicLangToUrl, type UrlLocale } from "@/i18n";
import { createClient } from "@/prismicio";

/**
 * Pages (by uid) that exist in English but not yet in this language. The menu and footer link
 * straight to the English page for those, instead of a link that redirects (see
 * lib/locale-fallback.ts). Empty for English. Cached like every Prismic request.
 */
export async function untranslatedPageUids(urlLang: UrlLocale): Promise<string[]> {
  if (urlLang === DEFAULT_URL_LANG) return [];
  try {
    const pages = await createClient().getAllByType("page", { lang: "*", fetch: "page.title" });
    const here = new Set(pages.filter((p) => prismicLangToUrl(p.lang) === urlLang).map((p) => p.uid));
    return pages.filter((p) => prismicLangToUrl(p.lang) === DEFAULT_URL_LANG && p.uid && !here.has(p.uid)).map((p) => p.uid!);
  } catch {
    return [];
  }
}
