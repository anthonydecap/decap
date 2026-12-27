"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import clsx from "clsx";
import { type SliceComponentProps } from "@prismicio/react";
import { Play } from "@phosphor-icons/react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { FadeInStagger } from "@/components/FadeIn";
import { MediaSlot } from "@/components/MediaSlot";
import { useVideoConsent, videoProvider } from "@/components/VideoConsent";
import { Section, SectionHeader, toneFromSelect } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";
import { isShortsUrl, playerUrl, youtubeId } from "@/lib/video-embed";

type Experiment = {
  key: string;
  title: string;
  body: string;
  readout: string;
  url: string;
  src: string | null;
  html: string | null;
  thumb: string | null;
  smallThumb: string | null;
  poster: any;
  portrait: boolean;
};

function toExperiment(item: any, i: number): Experiment | null {
  const video = isFilled.embed(item.video) ? (item.video as any) : null;
  if (!video?.embed_url && !video?.html) return null;
  const url: string = video.embed_url ?? "";
  const yt = youtubeId(url);
  const format = item.format ?? "Auto";
  return {
    key: `${i}-${url}`,
    title: item.title || video.title || "",
    body: item.body || "",
    readout: item.readout || "",
    url,
    src: url ? playerUrl(url) : null,
    html: video.html ?? null,
    thumb: video.thumbnail_url || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null),
    // 16:9 without the black bars of hqdefault, for the small list images
    smallThumb: yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : video.thumbnail_url || null,
    poster: isFilled.image(item.poster) ? item.poster : null,
    portrait: format === "Portrait 9:16" || (format === "Auto" && isShortsUrl(url)),
  };
}

function Thumb({ exp, className, sizes, small }: { exp: Experiment; className?: string; sizes: string; small?: boolean }) {
  if (exp.poster)
    return <MediaSlot field={exp.poster} brief={exp.title} aspect="" rounded="" className={className} sizes={sizes} backdrop={false} />;
  const src = small ? exp.smallThumb : exp.thumb;
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={clsx(className, "object-cover")} loading="lazy" />;
  return <div className={clsx(className, "bg-surface")} />;
}

/**
 * The lab opening on scroll: two doors slide apart while the stage scrolls from the bottom of the
 * screen to about a third from the top; when they are open the light over the bench switches on.
 */
function useLabOpening() {
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ["start 0.8", "start 0.25"] });
  const doorLeft = useTransform(scrollYProgress, [0, 1], ["0%", "-101%"], { ease: easeInOut });
  const doorRight = useTransform(scrollYProgress, [0, 1], ["0%", "101%"], { ease: easeInOut });
  const seam = useTransform(scrollYProgress, [0, 0.15, 0.75, 1], [0.35, 1, 0.6, 0]);
  // Once on, the light stays on. With reduced motion it is on from the start.
  const [opened, setOpened] = useState(false);
  // Keyboard focus inside the stage opens the doors at once, so a focused item is never covered.
  const [forced, setForced] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (v > 0.7) setOpened(true);
  });
  const openNow = () => {
    setForced(true);
    setOpened(true);
  };
  return { stageRef, doorLeft, doorRight, seam, lit: opened || reduce, reduce, doors: !reduce && !forced, openNow };
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Experiments on video: one large player for the chosen experiment, the others in a list beside
 * it (a swipeable row on phones). YouTube and Vimeo load only after a click (privacy friendly);
 * Shorts play upright in the middle of the frame.
 */
const SiteLab: FC<SliceComponentProps<any>> = ({ slice }) => {
  const p = slice.primary;
  const t = useUiCopy();
  const experiments = (slice.items ?? []).map(toExperiment).filter(Boolean) as Experiment[];
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const { stageRef, doorLeft, doorRight, seam, lit, reduce, doors, openNow } = useLabOpening();
  const exp = experiments[Math.min(selected, experiments.length - 1)];
  const { requestPlay, notice } = useVideoConsent(videoProvider(exp?.url), () => setPlaying(true));
  if (!exp) return null;

  const select = (i: number) => {
    if (i === selected) return;
    setSelected(i);
    setPlaying(false);
    // On phones the list sits under the player: bring the player back into view.
    const el = playerRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const label = exp.title || t.video;
  // Until the light is on, only the pictures are dimmed: the text keeps its full contrast.
  const dim = {
    initial: false,
    animate: lit ? { opacity: reduce ? 1 : [0.25, 0.9, 0.4, 1, 0.75, 1] } : { opacity: 0.25 },
    transition: { duration: 0.9, times: [0, 0.12, 0.24, 0.4, 0.55, 1], ease: "linear" },
  } as const;
  let screen: React.ReactNode;
  if (playing && exp.src) {
    screen = (
      <iframe
        key={exp.src}
        src={exp.src}
        title={label}
        className="absolute inset-0 h-full w-full"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
      />
    );
  } else if (playing && exp.html) {
    screen = <div className="absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full" dangerouslySetInnerHTML={{ __html: exp.html }} />;
  } else {
    screen = (
      <>
        <Thumb exp={exp} className="absolute inset-0 h-full w-full" sizes="(min-width: 1024px) 66vw, 100vw" />
        {(exp.src || exp.html) && (
          <button
            type="button"
            onClick={requestPlay}
            aria-label={t.playVideo(label)}
            className="group absolute inset-0 flex items-center justify-center bg-black/10 transition hover:bg-black/25 focus-visible:outline-none"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-contrast shadow-lg transition-transform duration-300 group-hover:scale-105 group-active:scale-[0.98] group-focus-visible:ring-4 group-focus-visible:ring-accent-soft sm:h-20 sm:w-20">
              <Play weight="fill" className="ml-0.5 h-7 w-7" aria-hidden="true" />
            </span>
          </button>
        )}
        {notice}
      </>
    );
  }

  return (
    <Section tone={toneFromSelect(p.tone)}>
      <FadeInStagger faster>
        <SectionHeader eyebrow={p.eyebrow} title={p.title} intro={p.intro} align="left" />

        <div ref={stageRef} onFocus={openNow} className="relative mt-12 sm:mt-16">
          {/* The light over the bench: switches on (with a short fluorescent flicker) once the doors are open */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -top-40 bottom-0 lg:-inset-x-8"
            style={{
              background: "radial-gradient(ellipse 42% 48% at 50% 30%, rgb(255 255 255 / 0.08), transparent 70%)",
              maskImage: "linear-gradient(to bottom, transparent, black 35%)",
              WebkitMaskImage: "linear-gradient(to bottom, transparent, black 35%)",
            }}
            initial={false}
            animate={lit ? { opacity: reduce ? 1 : [0, 0.8, 0.2, 1, 0.5, 1] } : { opacity: 0 }}
            transition={{ duration: 0.9, times: [0, 0.12, 0.24, 0.4, 0.55, 1], ease: "linear" }}
          />
          <div className="relative grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-12">
          <div ref={playerRef} className="scroll-mt-24">
            <motion.div {...dim} className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-surface lg:rounded-3xl">
              {exp.portrait ? (
                <div className="absolute inset-0 bg-black">
                  <div className="absolute inset-y-0 left-1/2 aspect-[9/16] -translate-x-1/2 overflow-hidden">{screen}</div>
                </div>
              ) : (
                screen
              )}
            </motion.div>
            <div className="mt-6 max-w-[65ch]">
              <h3 className="site-heading text-2xl text-ink sm:text-3xl">{exp.title}</h3>
              {exp.body && <p className="mt-3 text-base leading-relaxed text-ink-muted sm:text-lg">{exp.body}</p>}
              {exp.readout && <p className="mt-4 font-mono text-sm text-ink">{exp.readout}</p>}
            </div>
          </div>

          {experiments.length > 1 && (
            <nav aria-label={t.labIndex} className="-mx-6 min-w-0 sm:mx-0">
              <ol className="flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pt-1 pb-2 sm:scroll-px-0 sm:px-0 lg:flex-col lg:gap-5 lg:overflow-visible lg:pb-0">
                {experiments.map((e, i) => {
                  const active = i === selected;
                  return (
                    <li key={e.key} className="w-56 shrink-0 snap-start lg:w-auto">
                      <button
                        type="button"
                        onClick={() => select(i)}
                        aria-current={active ? "true" : undefined}
                        aria-label={t.labShow(e.title || t.video)}
                        className="group grid w-full gap-3 text-left focus-visible:outline-none lg:grid-cols-[8.5rem_minmax(0,1fr)] lg:items-center lg:gap-4"
                      >
                        <motion.span
                          {...dim}
                          className={clsx(
                            "relative block aspect-video overflow-hidden rounded-xl bg-surface ring-offset-2 ring-offset-page transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-accent",
                            active && "ring-2 ring-accent",
                          )}
                        >
                          <Thumb
                            exp={e}
                            className={clsx(
                              "absolute inset-0 h-full w-full transition duration-300",
                              active ? "opacity-100" : "opacity-60 group-hover:opacity-100",
                            )}
                            sizes="224px"
                            small
                          />
                        </motion.span>
                        <span className={clsx("block text-sm font-semibold leading-snug transition sm:text-base", active ? "text-ink" : "text-ink-muted group-hover:text-ink")}>
                          {e.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
          </div>

          {/* The lab doors: closed when the section comes into view, sliding apart as you scroll to it,
              with light from inside along the seam. Left out when the visitor prefers less motion. */}
          {doors && (
            <div aria-hidden="true" className="pointer-events-none absolute -inset-x-6 -inset-y-6 flex lg:-inset-x-8">
              <motion.div style={{ x: doorLeft }} className="relative h-full w-1/2 bg-page">
                <motion.span style={{ opacity: seam }} className="absolute inset-y-0 right-0 w-px bg-white/80 shadow-[0_0_48px_10px_rgb(255_255_255/0.14)]" />
              </motion.div>
              <motion.div style={{ x: doorRight }} className="relative h-full w-1/2 bg-page">
                <motion.span style={{ opacity: seam }} className="absolute inset-y-0 left-0 w-px bg-white/80 shadow-[0_0_48px_10px_rgb(255_255_255/0.14)]" />
              </motion.div>
            </div>
          )}
        </div>
      </FadeInStagger>
    </Section>
  );
};

export default SiteLab;
