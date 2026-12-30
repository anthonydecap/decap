"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type CSSProperties, type FC, useMemo, useState } from "react";
import { isFilled } from "@prismicio/client";
import { type SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import clsx from "clsx";
import { FadeIn, FadeInStagger } from "@/components/FadeIn";
import { useCutouts } from "@/lib/cutouts";
import { SHOW_MEDIA_PLACEHOLDERS } from "@/lib/media-placeholders";
import { photoRows } from "@/lib/photo-rows";
import { Section, SectionHeader, toneFromSelect } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";
import { DARK_FIT, Lightbox, nameOf } from "./Lightbox";

/*
 * Photos in the same rounded frames and gaps as the tiles, in rows that fill the width, each photo at its own shape
 * with its name loose underneath. A photo zooms in slightly on hover and opens full screen.
 *
 * Cut-outs (renders on transparency) sit whole on a plain tile with room around them; photos fill their frame.
 */

/**
 * Per screen size: the width / height of a good row (see photoRows) and the gap, the same as in the list's gap-x
 * classes. Phones get one landscape photo or two upright ones on a row.
 */
const SCREENS = [
  { width: "--w", target: 1.3, max: 1.55, gap: "0.75rem" },
  { width: "--w-sm", target: 2.2, max: 3.3, gap: "1rem" },
  { width: "--w-lg", target: 3.1, max: 4.8, gap: "1rem" },
];

/** A gallery of one or two photos stays this high at most (px), instead of filling the width. */
const MAX_HEIGHT = 560;

/**
 * The labels (Realisation, Design, …) stay in Prismic but are hidden on the site for now: no filters, no label in
 * the captions or full screen. Set to true to show them again.
 */
const SHOW_LABELS = false;

/** The frame's shape: the photo's own, kept between a tall portrait and a wide panorama. */
const ratio = (item: any) => {
  const d = item.image?.dimensions;
  const r = d?.width && d?.height ? d.width / d.height : 4 / 3;
  return Math.min(Math.max(r, 0.6), 2.4);
};

const SiteGallery: FC<SliceComponentProps<any>> = ({ slice }) => {
  const p = slice.primary;
  const t = useUiCopy();
  // Empty photo slots show their brief on previews and locally (a shot list), never in production
  const items: any[] = useMemo(
    () => (slice.items || []).filter((i: any) => isFilled.image(i?.image) || (SHOW_MEDIA_PLACEHOLDERS && i?.image_brief)),
    [slice.items],
  );
  const labels = useMemo(() => [...new Set(items.map((i) => i.label).filter(Boolean))] as string[], [items]);
  const cutout = useCutouts(items.map((i) => i.image?.url).filter(Boolean));
  const [filter, setFilter] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const shown = useMemo(() => (filter ? items.filter((i) => i.label === filter) : items), [items, filter]);
  const widths = useMemo(() => {
    const ratios = shown.map(ratio);
    const rows = SCREENS.map((s) => photoRows(ratios, s));
    // 0.1 px less than exact: rounding can then never push the last photo to the next row
    return shown.map((_, i) =>
      Object.fromEntries(
        SCREENS.map((s, k) => [s.width, `calc((100% - ${rows[k][i].gaps} * ${s.gap}) * ${rows[k][i].share.toFixed(5)} - 0.1px)`]),
      ),
    );
  }, [shown]);

  if (!items.length) return null;
  const viewable = shown.filter((i) => isFilled.image(i.image));
  const hasHeader = !!(p.eyebrow || p.title || isFilled.richText(p.intro));
  // Until a picture is checked it counts as a cut-out: shown whole, never cropped
  const isCutout = (it: any) => cutout(it.image.url) ?? true;

  return (
    <Section tone={toneFromSelect(p.tone)}>
      <SectionHeader eyebrow={p.eyebrow} title={p.title} intro={p.intro} />

      {SHOW_LABELS && p.show_filters !== false && labels.length > 1 && (
        <div className={clsx("flex flex-wrap justify-center gap-x-6 gap-y-2", hasHeader && "mt-10")} role="group">
          {[null, ...labels].map((l) => {
            const on = filter === l;
            return (
              <button
                key={l ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(l)}
                className={clsx(
                  "py-1 text-base tracking-tight decoration-1 underline-offset-[6px] transition-colors duration-300",
                  on ? "text-ink underline" : "text-ink-muted hover:text-ink",
                )}
              >
                {l ?? t.galleryAll}
              </button>
            );
          })}
        </div>
      )}

      <FadeInStagger faster key={filter ?? "all"} className={hasHeader ? "mt-12 lg:mt-16" : undefined}>
        <ul
          role="list"
          className={clsx(
            "mx-auto flex flex-wrap gap-x-3 sm:gap-x-4",
            // Names under the photos need air below them; without names the photos form one tight block
            shown.some((it) => it.title) ? "gap-y-8 sm:gap-y-10" : "gap-y-3 sm:gap-y-4",
          )}
          style={{ maxWidth: Math.round(shown.reduce((sum, it) => sum + ratio(it), 0) * MAX_HEIGHT) }}
        >
          {shown.map((it, n) => (
            <li
              key={items.indexOf(it)}
              className="w-[var(--w)] sm:w-[var(--w-sm)] lg:w-[var(--w-lg)]"
              style={widths[n] as CSSProperties}
            >
              <FadeIn>
                <figure>
                  {isFilled.image(it.image) ? (
                    <button
                      type="button"
                      onClick={() => setOpen(viewable.indexOf(it))}
                      aria-label={t.galleryOpen(nameOf(it))}
                      className={clsx(
                        "group/photo relative isolate block w-full cursor-zoom-in overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink lg:rounded-3xl",
                        isCutout(it) && (it.fit === DARK_FIT ? "bg-black" : "bg-surface"),
                      )}
                      style={{ aspectRatio: ratio(it) }}
                    >
                      <PrismicNextImage
                        field={it.image}
                        fill
                        sizes="(min-width: 1280px) 40vw, (min-width: 640px) 60vw, 100vw"
                        fallbackAlt=""
                        className={clsx(
                          "transition-transform duration-700 ease-out group-hover/photo:scale-[1.03] motion-reduce:transition-none",
                          isCutout(it) ? "object-contain p-[8%]" : "object-cover",
                        )}
                      />
                    </button>
                  ) : (
                    <div
                      className="flex w-full items-center justify-center rounded-2xl border border-dashed border-line p-4 text-center text-xs text-ink-muted lg:rounded-3xl"
                      style={{ aspectRatio: ratio(it) }}
                    >
                      {it.image_brief}
                    </div>
                  )}
                  {it.title && (
                    <figcaption className="mt-3 text-base leading-snug font-semibold text-ink sm:mt-4">
                      {it.title}
                      {SHOW_LABELS && it.label && it.label !== it.title && (
                        <span className="ml-2 font-normal text-ink-muted">{it.label}</span>
                      )}
                    </figcaption>
                  )}
                </figure>
              </FadeIn>
            </li>
          ))}
        </ul>
      </FadeInStagger>

      <Lightbox items={viewable} index={open} onIndex={setOpen} isCutout={isCutout} showLabels={SHOW_LABELS} />
    </Section>
  );
};

export default SiteGallery;
