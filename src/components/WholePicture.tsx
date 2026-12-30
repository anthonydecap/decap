"use client";

import { type CSSProperties } from "react";
import { type FilledImageFieldImage } from "@prismicio/client";
import { PrismicNextImage } from "@prismicio/next";
import clsx from "clsx";
import { useCutouts } from "@/lib/cutouts";

const ROUNDED = "overflow-hidden rounded-2xl lg:rounded-3xl";

/**
 * A picture shown whole, never cropped. The frame takes the picture's own shape, so a photo keeps its rounded
 * corners and never gets bars beside it.
 *
 * `shape` (width / height) is the shape chosen for the block and limits the height: a picture narrower than that is
 * centred at that height. Phones have the width of the screen only, so there an upright picture may grow to 3:4.
 * A cut-out (a product on transparency) has no corners to round; with `card` it sits on a rounded surface.
 */
export function WholePicture({
  field,
  shape,
  card = false,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  field: FilledImageFieldImage;
  shape: number;
  card?: boolean;
  sizes?: string;
}) {
  const own = field.dimensions.width / field.dimensions.height;
  const cutout = useCutouts([field.url])(field.url) ?? true;
  const frame = { phone: Math.max(own, Math.min(shape, 3 / 4)), wide: Math.max(own, shape) };
  const part = (frameShape: number) => `${((100 * own) / frameShape).toFixed(3)}%`;

  return (
    <div
      className={clsx("aspect-[var(--phone)] sm:aspect-[var(--wide)]", cutout && card && clsx(ROUNDED, "bg-surface"))}
      style={{ "--phone": frame.phone, "--wide": frame.wide, "--w-phone": part(frame.phone), "--w-wide": part(frame.wide) } as CSSProperties}
    >
      <div className={clsx("relative mx-auto h-full w-[var(--w-phone)] sm:w-[var(--w-wide)]", !cutout && ROUNDED)}>
        <PrismicNextImage
          field={field}
          fill
          sizes={sizes}
          className={cutout ? clsx("object-contain", card && "p-[6%]") : "object-cover"}
          fallbackAlt=""
        />
      </div>
    </div>
  );
}
