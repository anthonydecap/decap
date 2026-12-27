"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { Container } from "@/components/Container";
import { MediaSlot } from "@/components/MediaSlot";
import { MuxVideoLayer, resolveMuxHlsUrl } from "@/lib/mux-video";
import { Eyebrow, SiteButton, SiteRichText } from "@/lib/site-ui";
import { LogoDock } from "./LogoDock";
import { useUiCopy } from "@/lib/ui-copy";
import { PauseToggle, useVideoPause } from "./PauseButton";
import { showsMedia } from "@/lib/media-placeholders";

/*
 * "Photo collage" hero: a moving wall of photos. The whole window is filled with columns of
 * photos that drift endlessly, up and down at different speeds, tilted a little in perspective.
 * The heading and buttons sit large in the middle, over a dark veil. It moves from the first
 * moment, without scrolling; a button pauses it (photos and videos). Reduced motion: the same
 * wall, standing still.
 *
 * A photo can carry a Mux video: on desktop (and without reduced motion) that tile plays a short
 * silent loop, the photo staying as poster. Phones and reduced motion only get the photo.
 */

/** Mux's still of a video (its playback ID from a stream URL or the bare ID), or null. */
function muxPoster(raw: string | null | undefined) {
  const id = resolveMuxHlsUrl(raw)?.match(/stream\.mux\.com\/([^/.?]+)/)?.[1];
  return id
    ? `https://image.mux.com/${id}/thumbnail.webp?width=800&fit_mode=smartcrop`
    : null;
}

/** Videos only where they help and don't cost too much: wide screens, motion allowed. */
const VIDEO_QUERY =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

/** False on the server and the first render (same HTML everywhere), then follows the media query. */
function useWallVideos() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(VIDEO_QUERY);
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return on;
}

/**
 * A video tile: loads the stream the first time it comes near the window, then plays only while
 * it is on screen (the wall keeps every tile twice, and most of them are off screen at any time).
 */
function WallVideo({ src, paused }: { src: string; paused: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // Read inside the observer: the wall's pause button and reduced motion both keep it still.
  const hold = useRef(paused);
  useEffect(() => {
    hold.current = paused;
  }, [paused]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
        const v = el.querySelector("video");
        if (!v) return;
        const still = hold.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (entry.isIntersecting && !still) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: "25% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="absolute inset-0">
      {near && (
        // No button per tile: the wall has one pause button for everything.
        <MuxVideoLayer src={src} controls={false} className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}

const MAX = 12;
/** Seconds per loop, per column: neighbours move at different speeds and in opposite directions. */
const SPEED = [70, 55, 80, 60, 75];
/** Photo shapes along a column, so the wall has rhythm instead of a grid. */
const SHAPES = [
  "aspect-[4/5]",
  "aspect-square",
  "aspect-[3/4]",
  "aspect-[4/3]",
  "aspect-[4/5]",
  "aspect-[1/1]",
  "aspect-[3/4]",
];

/** Each column starts at a different photo, so no row repeats across the wall. */
function column(photos: any[], c: number) {
  const start = (c * 3) % photos.length;
  const order = [...photos.slice(start), ...photos.slice(0, start)];
  // Long enough to cover the tilted, enlarged window several times over.
  const run = order.length < 6 ? [...order, ...order] : order;
  return run;
}

function Column({
  photos,
  c,
  videos,
  paused,
}: {
  photos: any[];
  c: number;
  videos: boolean;
  paused: boolean;
}) {
  const run = column(photos, c);
  const up = c % 2 === 0;
  return (
    <div
      className={
        c >= 3 ? "hidden lg:block" : c === 2 ? "hidden sm:block" : undefined
      }
    >
      <div
        // No gap: the space sits under each photo, so both copies are exactly the same height and the loop is seamless.
        // Reduced motion is handled in CSS (same HTML on server and client): the wall stands still.
        className="flex flex-col motion-reduce:[animation:none!important]"
        style={{
          animation: `${up ? "wall-up" : "wall-down"} ${SPEED[c % SPEED.length]}s linear infinite`,
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {/* Twice the same run: when the first has scrolled out, the second is exactly in its place. */}
        {[0, 1].map((copy) =>
          run.map((item, i) => (
            <div
              key={`${copy}-${i}`}
              aria-hidden={copy === 1 || undefined}
              className="pb-3 sm:pb-4 lg:pb-5"
            >
              <div
                className={`relative w-full overflow-hidden rounded-xl lg:rounded-2xl ${SHAPES[(i + c) % SHAPES.length]}`}
              >
                {!isFilled.image(item.photo) && muxPoster(item.mux_video) ? (
                  // A video without a photo: Mux's own still of the video as poster (phones,
                  // reduced motion and while the stream loads).
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={muxPoster(item.mux_video)!}
                    alt=""
                    loading={copy === 0 && i < 3 ? "eager" : "lazy"}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <MediaSlot
                    field={item.photo}
                    brief={item.photo_brief || "Photo for the wall"}
                    aspect=""
                    rounded=""
                    className="absolute inset-0 h-full w-full"
                    fit="cover"
                    tone="dark"
                    sizes="(min-width: 1024px) 22vw, (min-width: 640px) 36vw, 55vw"
                    priority={copy === 0 && i < 3}
                  />
                )}
                {videos && resolveMuxHlsUrl(item.mux_video) && (
                  <WallVideo src={resolveMuxHlsUrl(item.mux_video)!} paused={paused} />
                )}
              </div>
            </div>
          )),
        )}
      </div>
    </div>
  );
}

export function PhotoCollage({ p, items }: { p: any; items: any[] }) {
  const reduce = !!useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useVideoPause(wall);
  // Over the pin: the big logo docks into the header (LogoDock), the copy comes in after it.
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  // Smoothed like the logo, so text and logo glide together instead of stepping with the wheel.
  const smooth = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 32,
    mass: 0.7,
  });
  const copyOpacity = useTransform(smooth, [0.38, 0.8], [0, 1]);
  const copyY = useTransform(smooth, [0.38, 0.8], [36, 0]);
  const copyEvents = useTransform(copyOpacity, (o) =>
    o > 0.5 ? "auto" : "none",
  );
  const cueOpacity = useTransform(smooth, [0, 0.12], [1, 0]);
  const cueEvents = useTransform(cueOpacity, (o) =>
    o > 0.5 ? "auto" : "none",
  );
  const t = useUiCopy();
  /** The scroll hint's click: glide to the point where the logo sits in the header. */
  const scrollToDocked = (behavior: ScrollBehavior = "smooth") => {
    const sec = section.current;
    if (!sec) return;
    const top = sec.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: top + (sec.offsetHeight - window.innerHeight) * 0.8,
      behavior,
    });
  };
  /**
   * Keyboard focus on a button that is still faded out (before scrolling): jump to the point
   * where the copy is fully shown, so what has focus can be seen.
   */
  const revealCopy = () => {
    if (reduce || copyOpacity.get() >= 1) return;
    scrollToDocked("instant");
    requestAnimationFrame(() => smooth.jump(scrollYProgress.get()));
  };
  const videos = useWallVideos();
  const photos = items
    .filter((it) => showsMedia(isFilled.image(it.photo), it.photo_brief) || it.mux_video)
    .slice(0, MAX);
  while (photos.length < 3) photos.push({ photo_brief: "" });

  return (
    <section
      ref={section}
      data-tone="inverse"
      // Pulled up under the header (the page sheet's pt-14 + pt-9), so the wall fills the rounded
      // sheet to the top and the navigation floats over the photos. Taller than the window: the
      // stage is pinned while the logo docks. Reduced motion: no pin, one window high.
      className="relative -mt-[5.75rem] h-[175svh] bg-neutral-950 text-ink motion-reduce:h-svh"
    >
      <div className="sticky top-0 isolate flex h-svh min-h-[680px] items-center overflow-hidden pt-24">
        {/* The wall: tilted and enlarged so its edges never show. */}
        <motion.div
          ref={wall}
          aria-hidden="true"
          // Dimmed as a whole, so the photos read as a backdrop and the text stays in front.
          className="absolute inset-0 -z-20 [filter:brightness(0.62)_saturate(0.9)] [perspective:1600px]"
          // Same starting point on server and client (no hydration mismatch); reduced motion: no transition.
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={
            reduce
              ? { duration: 0 }
              : { duration: 1.6, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="absolute left-1/2 top-1/2 grid w-[150%] grid-cols-2 gap-3 [transform:translate(-50%,-50%)_rotateX(18deg)_rotateZ(-8deg)] sm:w-[130%] sm:grid-cols-3 sm:gap-4 lg:w-[118%] lg:grid-cols-5 lg:gap-5">
            {[0, 1, 2, 3, 4].map((c) => (
              <Column key={c} photos={photos} c={c} videos={videos} paused={paused} />
            ))}
          </div>
        </motion.div>

        {/* Veil: darkest behind the text, lighter towards the edges where the photos glow; dark at the
          top under the navigation and at the bottom into the next section. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_48%_42%_at_50%_56%,rgba(0,0,0,0.88),rgba(0,0,0,0.55)_60%,rgba(0,0,0,0.25))]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-44 bg-gradient-to-b from-neutral-950/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-neutral-950 to-transparent"
        />

        <LogoDock section={section} />

        {/* Pause for the moving wall (and its videos). */}
        <PauseToggle
          paused={paused}
          onToggle={() => setPaused(!paused)}
          playLabel={t.motionPlay}
          pauseLabel={t.motionPause}
          className="absolute bottom-6 right-5 z-20 sm:bottom-8 sm:right-8 motion-reduce:hidden"
        />

        {/* Scroll hint on arrival, gone as soon as the logo starts to move. A button: clicking
            scrolls to where the logo has landed. Mouse on desktop, a bouncing arrow on touch. */}
        <motion.button
          type="button"
          onClick={() => scrollToDocked()}
          style={{ opacity: cueOpacity, pointerEvents: cueEvents }}
          className="group absolute inset-x-0 bottom-6 mx-auto flex w-max flex-col items-center gap-3 rounded-2xl px-4 py-2 text-white/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:bottom-8 motion-reduce:hidden"
        >
          <span
            aria-hidden="true"
            className="relative hidden h-10 w-6 rounded-full border-2 border-current sm:block"
          >
            <span className="absolute left-1/2 top-2 h-2 w-1 animate-[scroll-wheel_1.6s_ease-in-out_infinite] rounded-full bg-current" />
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-7 w-7 animate-bounce fill-none stroke-current stroke-2 sm:hidden"
          >
            <path
              d="m6 9 6 6 6-6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.25em]">
            {t.scrollHint}
          </span>
        </motion.button>

        <Container className="w-full">
          <div className="mx-auto max-w-4xl text-center">
            {/* The eyebrow stays the whole time: above the big logo on arrival, above the heading after. */}
            {p.eyebrow && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { duration: 0.8, delay: 0.9, ease: [0.22, 1, 0.36, 1] }
                }
              >
                <Eyebrow>{p.eyebrow}</Eyebrow>
              </motion.div>
            )}
            <motion.div
              className="motion-reduce:!transform-none motion-reduce:!opacity-100"
              onFocus={revealCopy}
              style={{
                opacity: copyOpacity,
                y: copyY,
                pointerEvents: copyEvents,
              }}
            >
              {p.title && (
                <h1 className="site-heading mt-5 text-[2.75rem] leading-[1.02] text-white [text-shadow:0_2px_40px_rgba(0,0,0,0.6)] [text-wrap:balance] sm:text-7xl lg:text-8xl">
                  {p.title}
                </h1>
              )}
              <SiteRichText
                field={p.intro}
                className="mx-auto mt-7 hidden max-w-2xl text-lg leading-relaxed text-white/85 [text-shadow:0_1px_20px_rgba(0,0,0,0.8)] sm:block sm:text-xl"
              />
              <div className="mt-9 flex flex-wrap items-center justify-center gap-4 lg:mt-11">
                <SiteButton
                  field={p.primary_cta_link}
                  label={p.primary_cta_label}
                />
                <SiteButton
                  field={p.secondary_cta_link}
                  label={p.secondary_cta_label}
                  variant="secondary"
                />
              </div>
              {p.note && (
                <p className="mt-6 text-sm text-ink-muted">{p.note}</p>
              )}
            </motion.div>
          </div>
        </Container>
      </div>
    </section>
  );
}
