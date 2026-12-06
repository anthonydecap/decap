"use client";

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import OrganViewer, {
  DEFAULT_LOOK,
  type NodeRange,
  type ViewerLabel,
} from "@/modules/configurator/ui/OrganViewer";
import type { OrganBuild } from "@/modules/configurator/three/organScene";
import { useAssetProgress } from "./preload";
import { useCfgCopy } from "./copy";

/**
 * Tony's 3D viewer with Tony's lighting, but a transparent background (the stage draws its own), plus the loading
 * experience: the first time, a card with real progress (what three.js is downloading: pipes, flightcase, person,
 * studio light) and the 3D fading in when it is complete; after that, only a small chip while new pipes load.
 * Loaded with next/dynamic (no SSR), so three.js stays out of the page bundle.
 */
const LOOK = { ...DEFAULT_LOOK, bg: "transparent" };

export default function StudioViewer(props: {
  build: OrganBuild;
  labels: ViewerLabel[];
  onlyNodes: NodeRange;
  onCapture: (fn: () => string | null) => void;
  showFigure: boolean;
  /** the text on the first-load card (default: the chest) */
  loadingText?: string;
  /** in a long page: the wheel and one finger scroll the page (see OrganViewer) */
  embedded?: boolean;
}) {
  const t = useCfgCopy();
  const { loadingText = t.loading.chest3d, ...viewer } = props;
  const { active, progress, total } = useProgress();
  const assets = useAssetProgress();
  const reduce = useReducedMotion();
  // ready once the first round of downloads has finished; it stays ready (a later load only shows the chip)
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    if (!active && total > 0) {
      // the first round is in: one beat for the scene to be built from it, then fade in
      const id = window.setTimeout(() => setReady(true), 120);
      return () => window.clearTimeout(id);
    }
    if (!active && total === 0) {
      // nothing started loading (the files were already in memory): do not wait for a download that never comes
      const id = window.setTimeout(() => setReady(true), 900);
      return () => window.clearTimeout(id);
    }
  }, [active, total, ready]);
  // the same card as on the stage before (one card, its bar running on): the prefetch's bytes while those are still
  // coming in, then what three.js still loads itself
  const pct = Math.max(
    4,
    assets.started ? (assets.done ? 100 : assets.pct) : Math.round(progress),
  );

  return (
    <div className="relative h-full w-full">
      <div
        className={clsx(
          "h-full w-full transition-[opacity,transform] duration-700 ease-out",
          // the viewer's own box: fill the stage; its hint line and its loading text are replaced by ours
          "[&>div]:aspect-auto [&>div]:h-full [&>div]:rounded-none [&>div>div:last-child]:hidden [&>div>.text-neutral-800]:hidden",
          ready ? "opacity-100" : "opacity-0",
          ready || reduce ? "scale-100" : "scale-[0.985]",
        )}
      >
        <OrganViewer {...viewer} look={LOOK} />
      </div>

      <AnimatePresence>
        {!ready && (
          <motion.div
            key="first-load"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.4 }}
            className="pointer-events-none absolute inset-0 grid place-items-center"
            role="status"
            aria-live="polite"
          >
            <div className="w-64 text-center">
              <p className="text-sm font-semibold text-ink">
                {loadingText}
              </p>
              <div
                className="mt-3 h-1 overflow-hidden rounded-full bg-ink/10"
                aria-hidden
              >
                <div
                  className="h-full rounded-full bg-ink transition-[width] duration-300 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">{`${pct}%`}</p>
            </div>
          </motion.div>
        )}
        {ready && active && (
          <motion.div
            key="more"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 top-3 flex justify-center"
            role="status"
          >
            <span className="flex items-center gap-2 rounded-full border border-line bg-surface/85 px-4 py-2 text-sm text-ink backdrop-blur-xl">
              <span
                className="h-1 w-16 overflow-hidden rounded-full bg-ink/10"
                aria-hidden
              >
                <span
                  className="block h-full rounded-full bg-ink transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </span>
              {t.loading.pipes}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
