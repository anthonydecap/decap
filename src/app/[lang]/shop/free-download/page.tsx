import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSimple } from "@phosphor-icons/react/ssr";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { resolveUrlLang } from "@/i18n";
import { listPublicDownloads } from "@/modules/shop/services/software";
import { formatDate } from "@/modules/shop/ui/format";
import { playerBuilderCopy, playerBuilderPath } from "@/modules/shop/ui/store/copy-player-builder";
import { softwareDownloadHref } from "@/modules/shop/ui/store/software/links";
import { SoftwareIcon } from "@/modules/shop/ui/store/software/SoftwareIcon";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Free DecapPlayer download" };

const mb = (bytes: number | null) => (bytes == null ? "" : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

/**
 * Public download page (no account). Lists only products staff flagged `publicDownload`; the
 * button goes through /api/shop/software/<slug>/download, which serves those without a session
 * and counts the download (deliberate exception to C7 rule 4).
 */
export default async function FreeDownloadPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ downloadError?: string }>;
}) {
  const { lang } = await params;
  const { downloadError } = await searchParams;
  const urlLang = resolveUrlLang(lang);
  const t = playerBuilderCopy(urlLang);
  const products = await listPublicDownloads();

  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container>
        <FadeIn className="max-w-2xl">
          <h1 className="font-display text-4xl font-bold tracking-tight text-neutral-950 sm:text-5xl">{t.freeTitle}</h1>
          <p className="mt-4 text-lg text-neutral-600">{t.freeIntro}</p>
        </FadeIn>

        {downloadError && (
          <p role="alert" className="mt-8 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            {downloadError === "busy" ? t.downloadBusy : t.downloadUnavailable}
          </p>
        )}

        {products.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-dashed border-neutral-300 px-6 py-16 text-center text-neutral-600">{t.freeEmpty}</div>
        ) : (
          <div className="mt-10 flex flex-col gap-6">
            {products.map((p) => (
              <div key={p.id} className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <SoftwareIcon src={p.iconUrl} />
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold text-neutral-950">{p.name}</h2>
                    {p.shortDescription && <p className="mt-1 text-neutral-600">{p.shortDescription}</p>}
                  </div>
                </div>
                {p.systemRequirements && (
                  <p className="mt-4 text-sm text-neutral-600"><span className="font-semibold text-neutral-950">{t.requirements}:</span> {p.systemRequirements}</p>
                )}
                <ul className="mt-6 flex flex-col gap-3">
                  {p.releases.map((r) => (
                    <li key={r.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-sm text-neutral-600">
                        <span className="font-semibold text-neutral-950">{t.version} {r.version}</span>
                        {r.publishedAt && <span> · {formatDate(r.publishedAt, urlLang)}</span>}
                        {r.fileSizeBytes != null && <span> · {t.size} {mb(r.fileSizeBytes)}</span>}
                        {r.sha256 && <span className="block break-all font-mono text-xs text-neutral-500">{t.checksum} {r.sha256}</span>}
                      </div>
                      {/* Plain navigation (never fetch): the route redirects to a short-lived signed URL. */}
                      <a
                        href={softwareDownloadHref(p.slug, urlLang, "page", r.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
                      >
                        <DownloadSimple size={16} weight="bold" aria-hidden />
                        {t.download}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <div className="mt-12 rounded-3xl bg-neutral-950 p-6 text-white sm:p-8">
          <p className="font-display text-2xl font-bold">{t.freeUpgradeTitle}</p>
          <p className="mt-2 text-neutral-300">{t.freeUpgradeBody}</p>
          <Link href={playerBuilderPath(urlLang)} className="mt-6 inline-flex rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-neutral-950">
            {t.freeUpgradeLink}
          </Link>
        </div>
      </Container>
    </section>
  );
}
