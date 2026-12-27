"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC } from "react";
import type { SliceComponentProps } from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { INSTRUMENT_SECTION_PY } from "@/lib/instrument-ui";
import { useUiCopy } from "@/lib/ui-copy";

const InstrumentHighlights: FC<SliceComponentProps<any>> = ({ slice }) => {
  const bg = slice.primary.background_color || "#0a0a0a";
  const items = slice.items || [];
  const copy = useUiCopy();

  return (
    <section className={`${INSTRUMENT_SECTION_PY} text-white`} style={{ backgroundColor: bg }}>
      <Container>
        <FadeIn>
          <ul
            tabIndex={0}
            aria-label={copy.highlights}
            className="-mx-4 flex gap-3 overflow-x-auto rounded-2xl px-4 pb-2 snap-x snap-mandatory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-4 [scrollbar-width:thin]"
          >
            {items.map((item: any, index: number) => (
              <li
                key={index}
                className="min-w-[200px] shrink-0 snap-start rounded-2xl border border-neutral-800 bg-neutral-900 px-5 py-4 transition-colors duration-300 hover:border-neutral-700 sm:min-w-[220px] lg:rounded-3xl lg:px-6 lg:py-5"
              >
                {item.label && (
                  <p className="font-display text-sm font-semibold text-white sm:text-base">
                    {item.label}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </FadeIn>
      </Container>
    </section>
  );
};

export default InstrumentHighlights;
