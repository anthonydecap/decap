"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useUiCopy } from "@/lib/ui-copy";

/**
 * Pause / play for every video inside `scope`. While paused, a video that starts later (a stream
 * that finishes loading, a tile scrolling into view) is stopped again. Resuming plays only the
 * videos that are on screen.
 */
export function useVideoPause(scope: RefObject<HTMLElement | null>) {
  const [paused, setPaused] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    const el = scope.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      if (!paused) return;
    }
    const videos = [...el.querySelectorAll("video")];
    if (!paused) {
      for (const v of videos) {
        const r = v.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight && r.width > 0) v.play().catch(() => {});
      }
      return;
    }
    for (const v of videos) v.pause();
    // Media events don't bubble, but they do pass the capture phase of their ancestors.
    const hold = (e: Event) => {
      if (e.target instanceof HTMLVideoElement) e.target.pause();
    };
    el.addEventListener("play", hold, true);
    return () => el.removeEventListener("play", hold, true);
  }, [paused, scope]);
  return [paused, setPaused] as const;
}

/** The round pause / play button of the hero films (frosted glass, for use over pictures). */
export function PauseToggle({
  paused,
  onToggle,
  playLabel,
  pauseLabel,
  className,
  tabIndex,
}: {
  paused: boolean;
  onToggle: () => void;
  playLabel: string;
  pauseLabel: string;
  className?: string;
  tabIndex?: number;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={paused ? playLabel : pauseLabel}
      tabIndex={tabIndex}
      className={clsx(
        "flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
        {paused ? <path d="M8 5.5v13l11-6.5z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
      </svg>
    </button>
  );
}

/** Pause / play for the looping videos inside `scope`. */
export function VideoPauseButton({
  scope,
  className,
  tabIndex,
}: {
  scope: RefObject<HTMLElement | null>;
  className?: string;
  tabIndex?: number;
}) {
  const t = useUiCopy();
  const [paused, setPaused] = useVideoPause(scope);
  return (
    <PauseToggle
      paused={paused}
      onToggle={() => setPaused(!paused)}
      playLabel={t.filmPlay}
      pauseLabel={t.filmPause}
      className={className}
      tabIndex={tabIndex}
    />
  );
}
