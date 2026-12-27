"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC, useRef, useEffect, useState } from "react";
import Hls from "hls.js";
import { PrismicNextLink } from "@prismicio/next";
import { isFilled } from "@prismicio/client";
import { Pause, Play } from "@phosphor-icons/react";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Container } from "@/components/Container";
import { Button } from "@/components/Button";
import clsx from "clsx";
import { useUiCopy } from "@/lib/ui-copy";

const isHlsUrl = (url: string) =>
  typeof url === "string" && url.includes(".m3u8");

const components: JSXMapSerializer = {
  hyperlink: ({ node, children }) => {
    return <PrismicNextLink field={node.data}>{children}</PrismicNextLink>;
  },
  label: ({ node, children }) => {
    if (node.data.label === "codespan") {
      return <code>{children}</code>;
    }
  },
};

/**
 * Props for `SmartValveVideoHero`.
 */
type SmartValveVideoHeroProps = SliceComponentProps<any>;

/**
 * Component for "SmartValveVideoHero" Slices.
 */
const SmartValveVideoHero: FC<SmartValveVideoHeroProps> = ({ slice, index }) => {
  const t = useUiCopy();
  const Heading = index === 0 ? "h1" : "h2";
  const {
    title,
    subtitle,
    button_text,
    button_link,
    background_video,
    overlay_opacity,
    background_color,
  } = slice.primary;
  const bgColor = background_color || "#0a0a0a";

  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const videoUrl = background_video?.url;
  const useHls = videoUrl && isHlsUrl(videoUrl);

  // HLS: use hls.js so .m3u8 plays in Chrome/Firefox (Safari uses native <source>)
  useEffect(() => {
    if (!useHls || !videoUrl || !videoRef.current) return;
    if (!Hls.isSupported()) return;

    const hls = new Hls();
    hlsRef.current = hls;
    hls.loadSource(videoUrl);
    hls.attachMedia(videoRef.current);

    return () => {
      hls.destroy();
      hlsRef.current = null;
    };
  }, [useHls, videoUrl]);

  // Autoplay, except under prefers-reduced-motion: then the video waits for the play button.
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.play().catch((error) => {
      console.log("Video autoplay failed:", error);
    });
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  const overlayClasses = {
    light: "bg-black/40",
    medium: "bg-black/60",
    dark: "bg-black/80",
  };

  const overlayValue = overlay_opacity || "medium";
  const overlayClass =
    overlayClasses[overlayValue as keyof typeof overlayClasses] || "bg-black/50";

  return (
    <div data-surface="dark" className="relative min-h-screen flex items-center justify-center overflow-hidden bg-neutral-950" style={{ backgroundColor: videoUrl ? undefined : bgColor }}>
      {videoUrl && (
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          loop
          muted
          playsInline
          poster=""
        >
          {useHls ? (
            <source src={videoUrl} type="application/vnd.apple.mpegurl" />
          ) : (
            <source src={videoUrl} type="video/mp4" />
          )}
        </video>
      )}

      <div className={clsx("absolute inset-0", overlayClass)} />

      <Container className="relative z-10 text-center text-white">
        <div className="max-w-6xl mx-auto space-y-8">
          {title && (
            <Heading className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight text-balance">
              {title}
            </Heading>
          )}

          {subtitle && (
            <div className="text-xl sm:text-2xl lg:text-3xl text-white/90 max-w-5xl mx-auto">
              <PrismicRichText field={subtitle} components={components} />
            </div>
          )}

          {button_text && isFilled.link(button_link) && (
            <div className="pt-8">
              <Button
                href={button_link}
                className="text-lg px-8 py-4 bg-white text-neutral-900 hover:bg-white/90 transition-colors"
              >
                {button_text}
              </Button>
            </div>
          )}
        </div>
      </Container>

      {videoUrl && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? t.filmPause : t.filmPlay}
          className="absolute bottom-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white/70 backdrop-blur transition-colors hover:bg-black/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {playing ? <Pause size={16} weight="fill" aria-hidden /> : <Play size={16} weight="fill" aria-hidden />}
        </button>
      )}
    </div>
  );
};

export default SmartValveVideoHero;
