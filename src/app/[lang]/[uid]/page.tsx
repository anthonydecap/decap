import { Metadata } from "next";

import { SliceZone } from "@prismicio/react";

import {
  DEFAULT_PRISMIC_LANG,
  DEFAULT_URL_LANG,
  prismicLangToUrl,
  resolveUrlLang,
  urlLangToPrismic,
} from "@/i18n";
import { prismicGetByUID } from "@/lib/prismic-get-by-uid";
import { createSliceContext } from "@/lib/slice-context";
import { fallbackToDefaultLocale, redirectReplacedPage, withFallbackParams } from "@/lib/locale-fallback";
import { resolvePageTheme } from "@/lib/brand";
import { PageThemeScope } from "@/components/PageThemeScope";
import { existingLocalePathsFromDocument } from "@/lib/locale-path";
import { HIDDEN_PAGE_UIDS, REPLACED_PAGES } from "@/lib/hidden-pages";
import { prismicMetadata } from "@/lib/prismic-metadata";
import { createClient } from "@/prismicio";
import { components } from "@/slices";
export const revalidate = 3600;

type Params = { lang: string; uid: string };

export default async function Page({ params }: { params: Promise<Params> }) {
  const { lang, uid } = await params;
  const urlLang = resolveUrlLang(lang);
  const prismicLang = urlLangToPrismic(urlLang) ?? DEFAULT_PRISMIC_LANG;
  await redirectReplacedPage(uid, urlLang);

  const client = createClient();
  const page =
    (await prismicGetByUID(client, "page", uid, { lang: prismicLang }).catch(() => null)) ??
    (await fallbackToDefaultLocale("page", uid, urlLang));

  const theme = resolvePageTheme(page.data.theme);

  return (
    <PageThemeScope theme={theme}>
      <SliceZone
        slices={page.data.slices}
        components={components}
        context={createSliceContext(urlLang, { theme })}
      />
    </PageThemeScope>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { lang, uid } = await params;
  const urlLang = resolveUrlLang(lang);
  const prismicLang = urlLangToPrismic(urlLang) ?? DEFAULT_PRISMIC_LANG;
  await redirectReplacedPage(uid, urlLang);

  const client = createClient();
  // Same fallback as the page: an untranslated page redirects to English instead of a 404.
  const page =
    (await prismicGetByUID(client, "page", uid, { lang: prismicLang }).catch(() => null)) ??
    (await fallbackToDefaultLocale("page", uid, urlLang));

  const localePaths = existingLocalePathsFromDocument(page);

  const metadata = prismicMetadata(page, urlLang, localePaths);
  // Hidden pages: reachable by URL, but kept out of search results.
  return HIDDEN_PAGE_UIDS.has(uid) ? { ...metadata, robots: { index: false, follow: false } } : metadata;
}

export async function generateStaticParams() {
  const client = createClient();
  const pages = await client.getAllByType("page", { lang: "*" });
  // A replaced page keeps its redirect built ahead, also when its own document is archived.
  const archived = [...REPLACED_PAGES.keys()].filter((uid) => !pages.some((page) => page.uid === uid));

  return withFallbackParams([
    ...pages
      .filter((page) => page.uid !== "home")
      .map((page) => ({
        lang: prismicLangToUrl(page.lang),
        uid: page.uid,
      })),
    ...archived.map((uid) => ({ lang: DEFAULT_URL_LANG, uid })),
  ]);
}
