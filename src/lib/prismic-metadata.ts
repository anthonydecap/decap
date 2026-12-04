import type { Metadata } from "next";
import { asText, type RichTextField } from "@prismicio/client";
import { LOCALE_OG, type UrlLocale } from "@/i18n";
import { buildLocaleMetadataAlternates } from "@/lib/locale-alternates";

type ImageLike = { url?: string | null; alt?: string | null; dimensions?: { width: number; height: number } | null };

type SeoDocument = {
  data: {
    title?: RichTextField | null;
    meta_title?: string | null;
    meta_description?: string | null;
    meta_image?: ImageLike | null;
    card_image?: ImageLike | null;
    slices?: unknown[];
  };
};

/** public/og-default.jpg: a Decap dance organ on stage, cropped to 1200×630. */
const DEFAULT_SHARE_IMAGE = { url: "/og-default.jpg", alt: "A Decap dance organ on stage, ready for the show" };

const isImage = (v: unknown): v is ImageLike & { url: string } =>
  !!v && typeof v === "object" && typeof (v as ImageLike).url === "string" && "dimensions" in (v as object);

/** The first image in the page's slices: the hero, in practice. */
function firstSliceImage(node: unknown): (ImageLike & { url: string }) | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = firstSliceImage(n);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  if (isImage(node)) return node;
  for (const v of Object.values(node)) {
    const hit = firstSliceImage(v);
    if (hit) return hit;
  }
  return null;
}

/** Social preview image: the SEO image if set, else the card image, else the first image on the page. */
function shareImage(doc: SeoDocument) {
  const d = doc.data;
  const img = (d.meta_image?.url && d.meta_image) || (d.card_image?.url && d.card_image) || firstSliceImage(d.slices);
  // No picture on the page (contact, privacy policy): the site's default share image.
  if (!img?.url) return [{ url: DEFAULT_SHARE_IMAGE.url, width: 1200, height: 630, alt: DEFAULT_SHARE_IMAGE.alt }];
  // Prismic serves images through imgix: crop to the 1200×630 that link previews expect.
  const url = new URL(img.url);
  url.searchParams.set("w", "1200");
  url.searchParams.set("h", "630");
  url.searchParams.set("fit", "crop");
  return [{ url: url.toString(), width: 1200, height: 630, alt: img.alt ?? undefined }];
}

/**
 * Page metadata from a Prismic document's SEO tab. The SEO title (meta_title) is the browser title;
 * the on-page heading is only the fallback.
 */
export function prismicMetadata(
  doc: SeoDocument,
  urlLang: UrlLocale,
  localePaths: Partial<Record<UrlLocale, string>>,
): Metadata {
  const title = doc.data.meta_title || asText(doc.data.title ?? []) || undefined;
  const description = doc.data.meta_description || undefined;
  const images = shareImage(doc);
  return {
    title,
    description,
    alternates: buildLocaleMetadataAlternates(localePaths, urlLang),
    openGraph: { title, description, images, locale: LOCALE_OG[urlLang], type: "website" },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((i) => i.url) },
  };
}
