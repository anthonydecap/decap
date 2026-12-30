"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import { PrismicNextImage } from "@prismicio/next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import clsx from "clsx";
import { SiteLink } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";

/** The fit from Prismic that puts a cut-out on a dark tile instead of a light one. */
export const DARK_FIT = "Whole, dark backdrop";

export const nameOf = (it: any): string => it.title || it.image?.alt || it.label || "";

/** The same round buttons as under the timeline. */
const ROUND =
  "flex h-11 w-11 flex-none items-center justify-center rounded-full bg-white text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Full screen: one photo in its rounded frame with its name underneath; round arrow buttons, swipe, arrow keys.
 * Escape, the close button or a click beside the photo closes it. Focus stays inside while it is open (Tab cycles)
 * and returns to the photo that opened it.
 */
export function Lightbox({
  items,
  index,
  onIndex,
  isCutout,
  showLabels,
}: {
  items: any[];
  index: number | null;
  onIndex: (i: number | null) => void;
  isCutout: (item: any) => boolean;
  showLabels: boolean;
}) {
  const t = useUiCopy();
  const reduce = useReducedMotion();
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
      if (items.length > 1 && e.key === "ArrowRight") go(1);
      if (items.length > 1 && e.key === "ArrowLeft") go(-1);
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
  }, [isOpen, items.length, go, onIndex]);

  const item = index === null ? null : items[index];
  const many = items.length > 1;
  const { width = 4, height = 3 } = item?.image?.dimensions ?? {};
  const cutout = !!item && isCutout(item);
  const step = (by: 1 | -1, className: string) => (
    <button type="button" onClick={() => go(by)} aria-label={by < 0 ? t.previous : t.next} className={clsx(ROUND, className)}>
      {by < 0 ? <CaretLeft className="h-5 w-5" weight="bold" aria-hidden="true" /> : <CaretRight className="h-5 w-5" weight="bold" aria-hidden="true" />}
    </button>
  );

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
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest("button, a, [data-photo], [data-caption]")) onIndex(null);
          }}
          className="fixed inset-0 z-[100] flex flex-col overscroll-contain bg-neutral-950 text-white"
        >
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {`${index! + 1} / ${items.length}${nameOf(item) ? `, ${nameOf(item)}` : ""}`}
          </p>
          <div className="flex justify-end px-5 pt-5 sm:px-8 sm:pt-6">
            <button ref={close} type="button" onClick={() => onIndex(null)} aria-label={t.galleryClose} className={ROUND}>
              <X className="h-5 w-5" weight="bold" aria-hidden="true" />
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
                // A size container: the photo's box below is as large as fits, at the photo's own shape
                className="absolute inset-x-5 inset-y-4 grid place-items-center [container-type:size] sm:inset-x-28"
              >
                <motion.div
                  data-photo
                  drag={many ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.4}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) go(1);
                    else if (info.offset.x > 60) go(-1);
                  }}
                  className={clsx(
                    "relative w-full overflow-hidden rounded-2xl lg:rounded-3xl",
                    cutout && item.fit !== DARK_FIT ? "bg-[#f5f5f7]" : "bg-neutral-900",
                  )}
                  style={{ aspectRatio: width / height, width: `min(100cqw, calc(100cqh * ${(width / height).toFixed(4)}))` }}
                >
                  <PrismicNextImage
                    field={item.image}
                    fill
                    sizes="100vw"
                    className={clsx("pointer-events-none", cutout ? "object-contain p-[6%]" : "object-cover")}
                    fallbackAlt=""
                  />
                </motion.div>
              </motion.div>
            </AnimatePresence>
            {many && (
              <>
                {step(-1, "absolute top-1/2 left-8 -translate-y-1/2 max-sm:hidden")}
                {step(1, "absolute top-1/2 right-8 -translate-y-1/2 max-sm:hidden")}
              </>
            )}
          </div>

          {/* Phones: the arrows sit next to the name, within reach of the thumb */}
          <div className="flex min-h-11 items-center justify-between gap-4 px-5 pt-1 pb-6 sm:justify-center sm:px-8">
            {many && step(-1, "sm:hidden")}
            <div data-caption className="min-w-0 text-center">
              <p className="text-base leading-snug font-semibold">
                {nameOf(item)}
                {showLabels && item.label && item.label !== nameOf(item) && <span className="ml-2 font-normal text-white/60">{item.label}</span>}
              </p>
              {item.link_label && isFilled.link(item.link) && (
                <SiteLink
                  field={item.link}
                  className="mt-1 inline-block rounded text-base text-white/70 underline underline-offset-4 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  {item.link_label}
                </SiteLink>
              )}
            </div>
            {many && step(1, "sm:hidden")}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
