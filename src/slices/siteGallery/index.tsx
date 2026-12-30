"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import { type SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react";
import clsx from "clsx";
import { Section, SectionHeader, SiteLink, toneFromSelect } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";
import { SHOW_MEDIA_PLACEHOLDERS } from "@/lib/media-placeholders";

/*
 * The work as a photographer's portfolio: every photo at its own shape, in justified rows that fill the width
 * (pure CSS, so it is right on the first paint and at every width), with a small numbered caption under each.
 * Hovering one photo quiets the rest. Filters are plain words with their count; a photo opens full screen with
 * a counter, arrows, swipe and keyboard.
 *
 * Cut-outs (renders on transparency, or a "Whole, …" fit) sit on a plain backdrop with room around them; real
 * photos fill their frame edge to edge.
 */

/** "Whole, …" fits from Prismic: always a cut-out; the dark one on a dark backdrop. */
const DARK_FIT = "Whole, dark backdrop";
const isWholeFit = (fit?: string) => typeof fit === "string" && fit.startsWith("Whole");

/**
 * Which images are cut-outs (transparent edges), checked on a 24 px copy of each image, so a transparent PNG is
 * never cropped, whatever its Fit says. Unknown until checked: treated as a cut-out (shown whole).
 */
function useCutouts(items: any[]) {
  const [cutouts, setCutouts] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let cancelled = false;
    for (const item of items) {
      const url: string | undefined = item.image?.url;
      if (!url || url in cutouts) continue;
      const probe = new Image();
      probe.crossOrigin = "anonymous";
      probe.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = c.height = 24;
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(probe, 0, 0, 24, 24);
          // A cut-out is transparent along most of its border; a photo with rounded corners is not
          const { data } = ctx.getImageData(0, 0, 24, 24);
          let edge = 0;
          let clear = 0;
          for (let y = 0; y < 24; y++)
            for (let x = 0; x < 24; x++)
              if (x === 0 || y === 0 || x === 23 || y === 23) {
                edge++;
                if (data[(y * 24 + x) * 4 + 3] < 200) clear++;
              }
          if (!cancelled) setCutouts((m) => ({ ...m, [url]: clear / edge > 0.4 }));
        } catch {
          if (!cancelled) setCutouts((m) => ({ ...m, [url]: false }));
        }
      };
      probe.src = `${url}${url.includes("?") ? "&" : "?"}w=24&h=24&fit=fill&fm=png`;
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  return cutouts;
}

/** The frame's shape: the photo's own, kept between a tall portrait and a wide panorama. */
const ratio = (item: any) => {
  const d = item.image?.dimensions;
  const r = d?.width && d?.height ? d.width / d.height : 4 / 3;
  return Math.min(Math.max(r, 0.6), 2.4);
};

/**
 * The labels (Realisation, Design, …) stay in Prismic but are hidden on the site for now: no filters, no label in
 * the captions or full screen. Set to true to show them again.
 */
const SHOW_LABELS = false;

const pad = (n: number) => String(n).padStart(2, "0");
const nameOf = (it: any) => it.title || it.image?.alt || it.label || "";

const SiteGallery: FC<SliceComponentProps<any>> = ({ slice }) => {
  const p = slice.primary;
  const t = useUiCopy();
  const reduce = useReducedMotion();
  // Empty photo slots show their brief on previews and locally (a shot list), never in production
  const items: any[] = useMemo(
    () => (slice.items || []).filter((i: any) => isFilled.image(i?.image) || (SHOW_MEDIA_PLACEHOLDERS && i?.image_brief)),
    [slice.items],
  );
  const photos = useMemo(() => items.filter((i) => isFilled.image(i.image)), [items]);
  const labels = useMemo(() => [...new Set(items.map((i) => i.label).filter(Boolean))] as string[], [items]);
  const cutouts = useCutouts(photos);
  const [filter, setFilter] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  if (!items.length) return null;
  const shown = filter ? items.filter((i) => i.label === filter) : items;
  const viewable = shown.filter((i) => isFilled.image(i.image));
  const hasHeader = !!(p.eyebrow || p.title || isFilled.richText(p.intro));

  const look = (it: any) => {
    const cutout = isWholeFit(it.fit) || cutouts[it.image.url] !== false;
    return { cutout, dark: it.fit === DARK_FIT };
  };

  return (
    <Section tone={toneFromSelect(p.tone)}>
      <SectionHeader eyebrow={p.eyebrow} title={p.title} intro={p.intro} />

      {/* The contact sheet's top line: filters left, the count right */}
      <div
        className={clsx(
          "flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 border-b border-line pb-4",
          hasHeader && "mt-12 lg:mt-16",
        )}
      >
        {SHOW_LABELS && p.show_filters !== false && labels.length > 1 ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2" role="group">
            {[null, ...labels].map((l) => {
              const on = filter === l;
              return (
                <button
                  key={l ?? "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(l)}
                  className={clsx(
                    "py-1 text-sm tracking-tight decoration-1 underline-offset-[6px] transition-colors duration-300",
                    on ? "text-ink underline" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {l ?? t.galleryAll}
                  <sup className="ml-0.5 text-[0.65em] tabular-nums opacity-60">
                    {l ? items.filter((i) => i.label === l).length : items.length}
                  </sup>
                </button>
              );
            })}
          </div>
        ) : (
          <span />
        )}
        <p className="text-sm tabular-nums text-ink-muted">
          {pad(shown.length)} / {pad(items.length)}
        </p>
      </div>

      {/* Justified rows: each frame grows in proportion to its shape; the spacer keeps the last row natural */}
      <motion.ul
        key={filter ?? "all"}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="group/sheet mt-8 flex flex-wrap gap-x-3 gap-y-10 [--row:190px] sm:mt-10 sm:gap-x-4 sm:gap-y-14 sm:[--row:260px] lg:[--row:340px] xl:[--row:380px]"
      >
        {shown.map((it, n) => {
          const r = ratio(it);
          const filled = isFilled.image(it.image);
          const { cutout, dark } = filled ? look(it) : { cutout: false, dark: false };
          const at = viewable.indexOf(it);
          return (
            <motion.li
              key={items.indexOf(it)}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -80px" }}
              transition={{ duration: 0.7, delay: Math.min(n, 8) * 0.04, ease: [0.16, 1, 0.3, 1] }}
              // × 100: CSS only fills the row when the grow factors add up to 1 or more, and an upright photo alone is below 1
              style={{ flexGrow: r * 100, flexBasis: `calc(var(--row) * ${r})` }}
              className="min-w-0 transition-opacity duration-500 group-hover/sheet:opacity-45 hover:!opacity-100 has-[:focus-visible]:!opacity-100"
            >
              {filled ? (
                <button
                  type="button"
                  onClick={() => setOpen(at)}
                  aria-label={t.galleryOpen(nameOf(it))}
                  className="group/photo block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                >
                  <span
                    className={clsx(
                      "relative block w-full overflow-hidden",
                      cutout && (dark ? "bg-neutral-950" : "bg-surface"),
                    )}
                    style={{ aspectRatio: r }}
                  >
                    <PrismicNextImage
                      field={it.image}
                      fill
                      sizes="(min-width: 1280px) 40vw, (min-width: 640px) 50vw, 100vw"
                      fallbackAlt=""
                      className={clsx(
                        "transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/photo:scale-[1.025]",
                        cutout ? "object-contain p-[8%]" : "object-cover",
                      )}
                    />
                  </span>
                  <Caption number={n + 1} name={nameOf(it)} label={SHOW_LABELS ? it.label : undefined} />
                </button>
              ) : (
                <div>
                  <span
                    className="flex w-full items-center justify-center border border-dashed border-line p-4 text-center text-xs text-ink-muted"
                    style={{ aspectRatio: r }}
                  >
                    {it.image_brief}
                  </span>
                  <Caption number={n + 1} name={nameOf(it)} label={SHOW_LABELS ? it.label : undefined} />
                </div>
              )}
            </motion.li>
          );
        })}
        <li aria-hidden="true" className="h-0 grow-[1000] basis-0" />
      </motion.ul>

      <Lightbox items={viewable} index={open} onIndex={setOpen} reduce={!!reduce} />
    </Section>
  );
};

function Caption({ number, name, label }: { number: number; name: string; label?: string }) {
  return (
    <span className="mt-3 flex items-baseline gap-3 text-sm">
      <span className="shrink-0 tabular-nums text-ink-muted">{pad(number)}</span>
      <span className="min-w-0 flex-1 truncate font-medium tracking-tight text-ink">{name}</span>
      {label && name !== label && <span className="hidden shrink-0 text-ink-muted sm:inline">{label}</span>}
    </span>
  );
}

/**
 * Full screen: the photo alone, counter and name around it; arrows, swipe, click a half, Escape.
 * Focus stays inside while it is open (Tab cycles) and returns to the photo that opened it.
 */
function Lightbox({
  items,
  index,
  onIndex,
  reduce,
}: {
  items: any[];
  index: number | null;
  onIndex: (i: number | null) => void;
  reduce: boolean;
}) {
  const t = useUiCopy();
  const close = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [dir, setDir] = useState(0);
  const go = useCallback(
    (step: number) => {
      if (index === null) return;
      setDir(step);
      onIndex((index + step + items.length) % items.length);
    },
    [index, items.length, onIndex],
  );

  // On open: focus the close button and lock the page; on close, give focus back.
  const isOpen = index !== null;
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
      opener?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onIndex(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Tab") {
        // Focus trap: cycle through the dialog's own controls.
        const els = [...(dialog.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? [])].filter(
          (el) => el.getClientRects().length > 0,
        );
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        const inside = dialog.current?.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || !inside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, go, onIndex]);

  const item = index === null ? null : items[index];
  const many = items.length > 1;
  const quiet = "text-sm text-white/55 transition-colors hover:text-white";
  const step = "flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white";
  // The arrow of a half-screen button: shown on hover, and with a ring on keyboard focus.
  const halfArrow =
    "flex h-10 w-10 items-center justify-center rounded-full opacity-0 transition-opacity group-hover:opacity-70 group-focus-visible:opacity-100 group-focus-visible:ring-2 group-focus-visible:ring-white";

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label={nameOf(item) || t.galleryViewer}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex flex-col overscroll-contain bg-neutral-950 text-white"
        >
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {`${index! + 1} / ${items.length}${nameOf(item) ? `, ${nameOf(item)}` : ""}`}
          </p>
          <div className="flex items-center justify-between gap-6 px-5 py-5 sm:px-8">
            <div className="flex items-center gap-1">
              {/* Phones: small buttons next to the counter (larger screens click a half of the photo). */}
              {many && (
                <button type="button" onClick={() => go(-1)} aria-label={t.previous} className={clsx(step, "-ml-2 sm:hidden")}>
                  <ArrowLeft className="h-4 w-4" weight="bold" aria-hidden="true" />
                </button>
              )}
              <p className="text-sm tabular-nums text-white/55">
                {pad(index! + 1)} / {pad(items.length)}
              </p>
              {many && (
                <button type="button" onClick={() => go(1)} aria-label={t.next} className={clsx(step, "sm:hidden")}>
                  <ArrowRight className="h-4 w-4" weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              ref={close}
              type="button"
              onClick={() => onIndex(null)}
              className={clsx(quiet, "flex items-center gap-2 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white")}
            >
              {t.galleryClose}
              <X className="h-4 w-4" weight="bold" aria-hidden="true" />
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.div
                key={index}
                initial={{ opacity: 0, x: reduce ? 0 : dir * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduce ? 0 : dir * -40 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                drag={many ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.4}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(1);
                  else if (info.offset.x > 60) go(-1);
                }}
                className="absolute inset-x-5 inset-y-2 sm:inset-x-24"
              >
                <PrismicNextImage field={item.image} fill sizes="100vw" className="pointer-events-none object-contain" fallbackAlt="" />
              </motion.div>
            </AnimatePresence>
            {many && (
              <>
                {/* Click either half of the photo to step, like turning pages */}
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={t.previous}
                  className="group absolute inset-y-0 left-0 hidden w-1/2 cursor-w-resize items-center pl-4 focus-visible:outline-none sm:flex"
                >
                  <span className={halfArrow}>
                    <ArrowLeft className="h-5 w-5" weight="bold" aria-hidden="true" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={t.next}
                  className="group absolute inset-y-0 right-0 hidden w-1/2 cursor-e-resize items-center justify-end pr-4 focus-visible:outline-none sm:flex"
                >
                  <span className={halfArrow}>
                    <ArrowRight className="h-5 w-5" weight="bold" aria-hidden="true" />
                  </span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-5 py-5 sm:px-8">
            <p className="text-base font-medium tracking-tight">
              {nameOf(item)}
              {SHOW_LABELS && item.label && item.label !== nameOf(item) && <span className="ml-3 font-normal text-white/55">{item.label}</span>}
            </p>
            {item.link_label && isFilled.link(item.link) && (
              <SiteLink field={item.link} className={clsx(quiet, "underline underline-offset-4")}>
                {item.link_label}
              </SiteLink>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default SiteGallery;
