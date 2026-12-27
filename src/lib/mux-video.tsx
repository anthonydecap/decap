"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useReducedMotion } from "framer-motion";
import { useUiCopy } from "@/lib/ui-copy";

export function resolveMuxHlsUrl(raw: string | undefined | null): string | null {
  const s = (raw || "").trim();
  if (!s) return null;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return `https://stream.mux.com/${s}.m3u8`;
}

const OVERLAY_MAP = {
  light: "bg-black/40",
  medium: "bg-black/60",
  dark: "bg-black/80",
} as const;

export function overlayClass(opacity?: string | null): string {
  const key = (opacity || "medium") as keyof typeof OVERLAY_MAP;
  return OVERLAY_MAP[key] ?? "bg-black/60";
}

type MuxVideoLayerProps = {
  src: string;
  className?: string;
  /**
   * A small pause / play button in the bottom-right corner (default on): a moving background loop
   * next to content needs a way to stop it. The parent must be positioned (relative or absolute).
   */
  controls?: boolean;
};

/**
 * A muted background loop from a Mux HLS stream. Under reduced motion it does not autoplay: it
 * shows the first frame until the visitor presses play.
 */
export function MuxVideoLayer({ src, className, controls = true }: MuxVideoLayerProps) {
  const t = useUiCopy();
  const reduce = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const [playing, setPlaying] = useState(false);
  // useReducedMotion is null until mounted: wait for it before starting the loop.
  const wantPlay = choice ? choice === "play" : reduce === false;
  const wantPlayRef = useRef(wantPlay);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    let destroyed = false;
    let hls: import("hls.js").default | null = null;

    const setup = async () => {
      // hls.js first: some browsers (recent Chrome) claim native HLS but play it unreliably.
      // Native playback only where hls.js can't run (older iPhone Safari).
      const Hls = (await import("hls.js")).default;
      if (destroyed) return;
      if (!Hls.isSupported()) {
        if (!video.canPlayType("application/vnd.apple.mpegurl")) return;
        video.src = src;
        if (wantPlayRef.current) {
          try {
            await video.play();
          } catch {
            /* autoplay policy */
          }
        }
        return;
      }
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (wantPlayRef.current) video.play().catch(() => {});
      });
    };

    setup();

    return () => {
      destroyed = true;
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);

  // Start or stop when the wish changes (reduced motion known, or the button pressed).
  useEffect(() => {
    wantPlayRef.current = wantPlay;
    const video = videoRef.current;
    if (!video) return;
    if (wantPlay) {
      if (video.readyState > 0) video.play().catch(() => {});
    } else video.pause();
  }, [wantPlay]);

  const hiddenUnderReducedMotion = className?.includes("motion-reduce:hidden");

  return (
    <>
      <video
        ref={videoRef}
        className={clsx(className, "min-h-full min-w-full object-cover")}
        playsInline
        muted
        loop
        preload="auto"
        controls={false}
        aria-hidden
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {controls && (
        <button
          type="button"
          onClick={() => setChoice(playing ? "pause" : "play")}
          aria-label={playing ? t.filmPause : t.filmPlay}
          className={clsx(
            "absolute right-4 bottom-4 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            // The slice hides the video itself under reduced motion: no button for a hidden video.
            hiddenUnderReducedMotion && "motion-reduce:hidden",
          )}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
          </svg>
        </button>
      )}
    </>
  );
}
