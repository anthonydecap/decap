import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSimple } from "@phosphor-icons/react/ssr";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { resolveUrlLang } from "@/i18n";
import { loginUrl } from "@/modules/shop/auth/auth0";
import { getCurrentCustomer } from "@/modules/shop/auth/session";
import { builderPlayersForCustomer } from "@/modules/shop/services/player-builder";
import { listPublicDownloads } from "@/modules/shop/services/software";
import { shopPath } from "@/modules/shop/ui/store/copy";
import { freeDownloadPath, playerBuilderCopy, playerBuilderPath } from "@/modules/shop/ui/store/copy-player-builder";
import { PlayerBuilder } from "@/modules/shop/ui/store/PlayerBuilder";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Build your DecapPlayer" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * "Build your DecapPlayer": public to look at; ordering needs a sign-in and a registered
 * player. Options and prices come from domain/player-options.ts (one source, also on the server).
 */
export default async function PlayerBuilderPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ player?: string }>;
}) {
  const { lang } = await params;
  const { player } = await searchParams;
  const urlLang = resolveUrlLang(lang);
  const t = playerBuilderCopy(urlLang);
  const customer = await getCurrentCustomer();
  const [players, free] = await Promise.all([
    customer ? builderPlayersForCustomer(customer.id) : Promise.resolve([]),
    listPublicDownloads(),
  ]);
  const self = playerBuilderPath(urlLang, player && UUID.test(player) ? `?player=${player}` : "");

  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container>
        <FadeIn className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-tight text-neutral-950 sm:text-5xl">{t.title}</h1>
          <p className="mt-4 text-lg text-neutral-600">{t.intro}</p>
        </FadeIn>

        {free.length > 0 && (
          <FadeIn className="mt-8">
            <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-neutral-950">{t.tryFreeTitle}</p>
                <p className="text-sm text-neutral-600">{t.tryFreeBody}</p>
              </div>
              <Link href={freeDownloadPath(urlLang)} className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-950 underline underline-offset-4">
                <DownloadSimple size={16} weight="bold" aria-hidden />
                {t.tryFreeLink}
              </Link>
            </div>
          </FadeIn>
        )}

        <div className="mt-10">
          <PlayerBuilder
            lang={urlLang}
            signedIn={Boolean(customer)}
            players={players}
            initialPlayerId={player && UUID.test(player) ? player : null}
            loginHref={loginUrl(self)}
            registerHref={shopPath(urlLang, "/account/players")}
            onboardingHref={`${shopPath(urlLang, "/account/onboarding")}?returnTo=${encodeURIComponent(self)}`}
          />
        </div>
      </Container>
    </section>
  );
}
