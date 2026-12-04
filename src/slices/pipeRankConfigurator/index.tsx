/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC } from "react";
import { type SliceComponentProps } from "@prismicio/react";
import { Section, SectionHeader } from "@/lib/site-ui";
import { PipeRankConfigurator, type LooseRank } from "@/components/configurator/PipeRankConfigurator";
import catalog from "@/modules/configurator/data/catalog.json";
import prices from "@/modules/configurator/data/prices.server.json";

/**
 * The pipe configurator as a slice (organ pipes page): eyebrow, title and intro from Prismic above it, then one rank of
 * loose pipes in 3D with its range. The ranks are the ones in Tony's catalog that have a 3D pipe library; their sizes are
 * read here on the server, so only what the 3D row needs goes to the browser. The price per pipe is Tony's price list
 * (prices.server.json, "pipe" per pipe type, "*" for a type without its own price), the same as in the chest estimate.
 */
const pipePrices: Record<string, number> = prices.pipe;
const PRICING = { currency: prices.currency ?? "EUR", vatPct: prices.vatPct ?? 21 };
/** The wood stains of the catalog (the same as the chest configurator's pipe finish). */
const STAINS = catalog.finishes.stains.map((s) => ({ name: s.name, color: s.color, strength: s.strength ?? 0 }));
const RANKS: LooseRank[] = catalog.templates.map((t) => ({
  template: t.template,
  name: t.name,
  pipeType: t.pipeType,
  noteLow: t.noteLow,
  noteHigh: t.noteHigh,
  price: pipePrices[t.pipeType] ?? pipePrices["*"] ?? 0,
  pipes: t.pipeList.map((p) => ({ midi: p.midi, w: Math.round(p.w), d: Math.round(p.d), h: Math.round(p.h), footFromBack: Math.round(p.footFromBack * 10) / 10 })),
}));

/** As toneFromSelect in site-ui (a client module, so it cannot be called here on the server). */
const tone = (v: unknown) => (v === "Tinted" ? "surface" : v === "Dark band" ? "inverse" : "page");

const PipeRankConfiguratorSlice: FC<SliceComponentProps<any>> = ({ slice, index }) => {
  const p = slice.primary;
  return (
    <Section tone={tone(p.tone)} id="pipe-configurator">
      <SectionHeader eyebrow={p.eyebrow} title={p.title} intro={p.intro} as={index === 0 ? "h1" : "h2"} />
      <div className={p.eyebrow || p.title ? "mt-12" : undefined}>
        <PipeRankConfigurator ranks={RANKS} pricing={PRICING} stains={STAINS} />
      </div>
    </Section>
  );
};

export default PipeRankConfiguratorSlice;
