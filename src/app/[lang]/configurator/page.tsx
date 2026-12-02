import type { Metadata } from "next";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { PageThemeScope } from "@/components/PageThemeScope";
import { ConfiguratorApp } from "@/modules/configurator/ui/ConfiguratorApp";

/**
 * /configurator: compose a smARTvalve chest from the rank library, see it in 3D and get a price estimate.
 * The calculation runs in the Decap configurator API (Delphi; TD-organ/Delphi_CNC_PipeCreator, server/), reached
 * through the route handlers under /api/configurator. Page texts are fixed here for now (not in Prismic).
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Configure your smARTvalve chest",
  description: "Choose ranks and notes, pick a chest size, see your organ chest in 3D and get a price estimate.",
};

export default async function ConfiguratorPage({ params }: { params: Promise<{ lang: string }> }) {
  await params;
  return (
    <PageThemeScope theme="smartvalve">
      <Container className="py-16 sm:py-24">
        <FadeIn className="max-w-3xl">
          <p className="mb-4 font-display text-base font-semibold text-ink-muted">smARTvalve</p>
          <h1 className="font-display text-4xl font-medium tracking-tight text-balance text-ink sm:text-5xl">Configure your chest</h1>
          <p className="mt-6 text-xl text-ink-muted">
            Start from one of our standard setups or from a blank page. Pick the ranks you want and the notes they should
            cover, choose a chest size, place the pipes, and see your organ chest in 3D with a price estimate. Have a question
            about it? Ask us for more information straight from your configuration.
          </p>
        </FadeIn>
        <div className="mt-12">
          <ConfiguratorApp />
        </div>
      </Container>
    </PageThemeScope>
  );
}
