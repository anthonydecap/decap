import type { MetadataRoute } from "next";
import { asLink, filter } from "@prismicio/client";
import { HIDDEN_PAGE_UIDS, REMOVED_PAGE_UIDS } from "@/lib/hidden-pages";
import { absoluteUrl } from "@/lib/site-url";
import { createClient } from "@/prismicio";

export const revalidate = 3600;

/** Every published page and Work project, in every language, except hidden and removed pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const client = createClient();
  const docs = await client.dangerouslyGetAll({
    filters: [filter.any("document.type", ["page", "project"])],
    lang: "*",
  });

  return docs
    .filter((doc) => !(doc.type === "page" && doc.uid && (HIDDEN_PAGE_UIDS.has(doc.uid) || REMOVED_PAGE_UIDS.has(doc.uid))))
    .map((doc) => {
      const path = asLink(doc);
      if (!path) return null;
      return {
        url: absoluteUrl(path),
        lastModified: new Date(doc.last_publication_date),
        priority: doc.uid === "home" ? 1 : doc.type === "page" ? 0.8 : 0.6,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
}
