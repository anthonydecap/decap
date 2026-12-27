"use client";

import { type ReactNode, useEffect, useState } from "react";
import clsx from "clsx";
import { useUiCopy } from "@/lib/ui-copy";

/**
 * The endless artists reel with a quiet pause / play button under it. Reduced motion: the reel
 * stands still (globals.css) and becomes a row you scroll sideways, focusable for the arrow keys;
 * the second, duplicated set (only there for the seamless loop) is left out.
 */
export function ArtistsReel({
  children,
  label,
  className,
  buttonRowClassName,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
  buttonRowClassName?: string;
}) {
  const t = useUiCopy();
  const [paused, setPaused] = useState(false);
  // Known after mounting only (same HTML on server and client).
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <>
      <div
        className={clsx(
          "overflow-hidden motion-reduce:snap-x motion-reduce:snap-mandatory motion-reduce:overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
          className,
        )}
        tabIndex={still ? 0 : undefined}
        role={still ? "region" : undefined}
        aria-label={still ? label : undefined}
      >
        <div
          className="home-artists-reel flex w-max gap-6 pr-6"
          style={paused ? { animationPlayState: "paused" } : undefined}
        >
          {children}
        </div>
      </div>
      <div className={clsx("mt-6 flex justify-end motion-reduce:hidden", buttonRowClassName)}>
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? t.motionPlay : t.motionPause}
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/50 ring-1 ring-white/15 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-current">
            {paused ? <path d="M8 5.5v13l11-6.5z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
          </svg>
        </button>
      </div>
    </>
  );
}
