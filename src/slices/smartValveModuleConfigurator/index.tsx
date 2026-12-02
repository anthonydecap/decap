"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC } from "react";
import { type SliceComponentProps } from "@prismicio/react";
import { SiteRichText } from "@/lib/site-ui";
import { ConfiguratorStudio } from "@/components/configurator/ConfiguratorStudio";

/**
 * The smARTvalve chest configurator as a slice: a full-width stage (no section padding or container), the 3D in the
 * centre and the controls as islands around it. Eyebrow and title from Prismic sit top left on the stage; the intro is
 * kept for screen readers and search engines (the stage itself explains the steps).
 */
const SmartValveModuleConfigurator: FC<SliceComponentProps<any>> = ({ slice, index }) => {
  const p = slice.primary;
  return (
    <section id="configurator" aria-label={p.title || "Configurator"}>
      {p.intro?.length > 0 && (
        <div className="sr-only">
          <SiteRichText field={p.intro} />
        </div>
      )}
      <ConfiguratorStudio eyebrow={p.eyebrow || undefined} title={p.title || undefined} headingAs={index === 0 ? "h1" : "h2"} />
    </section>
  );
};

export default SmartValveModuleConfigurator;
