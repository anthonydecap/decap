"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC, type ReactNode, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import clsx from "clsx";
import { type SliceComponentProps } from "@prismicio/react";
import { Play } from "@phosphor-icons/react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { MediaSlot } from "@/components/MediaSlot";
import { useVideoConsent, videoProvider } from "@/components/VideoConsent";
import { Eyebrow, SiteRichText, toneFromSelect } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";
import { parseTimecode, playerUrl, youtubeId } from "@/lib/video-embed";

type Chapter = { time: string; label: string; seconds: number };

/** Everything the three styles share: poster, player, consent, chapters. */
function useFilm(slice: any) {
  const p = slice.primary;
  const t = useUiCopy();
  const video = isFilled.embed(p.video) ? (p.video as any) : null;
  const url: string = video?.embed_url ?? "";
  const yt = youtubeId(url);
  const [playing, setPlaying] = useState(false);
  const [startAt, setStartAt] = useState<number | undefined>(undefined);
  const { requestPlay, notice } = useVideoConsent(videoProvider(url, video?.provider_name), () => setPlaying(true));

  const src = url ? playerUrl(url, startAt) : null;
  const title: string = p.title || video?.title || t.video;
  const chapters: Chapter[] = (slice.items ?? [])
    .map((it: any) => ({ time: (it.time ?? "").trim(), label: it.label ?? "", seconds: parseTimecode(it.time) }))
    .filter((c: any) => c.seconds !== null && c.label);

  const playFrom = (seconds?: number) => {
    setStartAt(seconds);
    if (!playing) requestPlay(); // when it already plays, the player reloads at the new time
  };

  const poster = (className?: string) =>
    isFilled.image(p.poster) ? (
      <MediaSlot field={p.poster} brief={title} aspect="" rounded="" className={clsx("absolute inset-0 h-full w-full", className)} sizes="100vw" backdrop={false} />
    ) : yt ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`https://i.ytimg.com/vi/${yt}/maxresdefault.jpg`}
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
        }}
        alt=""
        className={clsx("absolute inset-0 h-full w-full object-cover", className)}
        loading="lazy"
      />
    ) : video?.thumbnail_url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={video.thumbnail_url} alt="" className={clsx("absolute inset-0 h-full w-full object-cover", className)} loading="lazy" />
    ) : (
      <div className={clsx("absolute inset-0 bg-surface", className)} />
    );

  const player = playing && src ? (
    <iframe
      key={src}
      src={src}
      title={title}
      className="absolute inset-0 z-10 h-full w-full"
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
    />
  ) : null;

  return { p, t, video, src, title, chapters, playing, startAt, playFrom, poster, player, notice };
}

type Film = ReturnType<typeof useFilm>;

function PlayCircle({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        "flex items-center justify-center rounded-full bg-white text-neutral-950 shadow-lg transition-transform duration-300 group-hover:scale-105 group-active:scale-[0.98] group-focus-visible:ring-4 group-focus-visible:ring-white/40",
        className ?? "h-16 w-16 sm:h-20 sm:w-20",
      )}
    >
      <Play weight="fill" className="ml-0.5 h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
    </span>
  );
}

function Chapters({ film, className }: { film: Film; className?: string }) {
  if (!film.chapters.length) return null;
  return (
    <ol className={clsx("grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {film.chapters.map((c) => {
        const current = film.playing && film.startAt === c.seconds;
        return (
          <li key={`${c.time}-${c.label}`}>
            <button
              type="button"
              onClick={() => film.playFrom(c.seconds)}
              aria-label={`${film.t.playVideo(film.title)}, ${c.time} ${c.label}`}
              className={clsx(
                "flex w-full items-baseline gap-4 rounded-md py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                current ? "text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              <span className="font-mono text-sm tabular-nums">{c.time}</span>
              <span className="text-base font-medium">{c.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Intro({ film, className }: { film: Film; className?: string }) {
  const intro = film.p.intro;
  if (!isFilled.richText(intro)) return null;
  return (
    <div className={clsx("text-lg leading-relaxed sm:text-xl", className)}>
      <SiteRichText field={intro} />
    </div>
  );
}

function Shell({ film, className, children }: { film: Film; className?: string; children: ReactNode }) {
  const tone = toneFromSelect(film.p.tone);
  return (
    <section data-tone={tone === "page" ? undefined : tone} className={clsx("bg-page text-ink", className)}>
      {children}
    </section>
  );
}

/**
 * Cinema: the film is shown edge to edge with its title over the dimmed picture. Scrolling in,
 * the frame opens from a narrow letterbox to the full picture, like a cinema screen.
 */
function Cinema({ film }: { film: Film }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const clipPath = useTransform(scrollYProgress, [0, 1], ["inset(32% 0% 32% 0%)", "inset(0% 0% 0% 0%)"]);
  const zoom = useTransform(scrollYProgress, [0, 1], [1.15, 1]);

  return (
    <Shell film={film} className="overflow-hidden py-16 sm:py-24 lg:py-32">
      <div className="mx-auto w-full max-w-[calc(100dvh*16/9)]">
        <motion.div ref={ref} style={reduce ? undefined : { clipPath }} className="relative aspect-[16/9] overflow-hidden bg-black">
          <motion.div style={reduce ? undefined : { scale: zoom }} className="absolute inset-0">
            {film.poster("brightness-[0.4]")}
          </motion.div>
          {film.player}
          {!film.player && (
            <>
              {/* The whole frame is the play button; the title sits over it (not inside it, so it
                  stays in the page's heading outline) and lets clicks through. */}
              <div className="group absolute inset-0">
                <button
                  type="button"
                  onClick={() => film.playFrom(undefined)}
                  aria-label={film.t.playVideo(film.title)}
                  className="absolute inset-0 focus-visible:outline-none"
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
                  {film.p.eyebrow && <Eyebrow className="text-white/80">{film.p.eyebrow}</Eyebrow>}
                  <h2 className={clsx("site-heading max-w-4xl text-4xl leading-[1.05] sm:text-6xl lg:text-7xl", film.p.eyebrow && "mt-4")}>{film.p.title}</h2>
                  <span aria-hidden="true" className="contents">
                    <PlayCircle className="mt-8 h-16 w-16 group-has-[:active]:scale-[0.98] group-has-[:focus-visible]:ring-4 group-has-[:focus-visible]:ring-white/40 sm:mt-10 sm:h-20 sm:w-20" />
                    {film.p.button_label && <span className="mt-4 text-sm font-semibold text-white/80">{film.p.button_label}</span>}
                  </span>
                </div>
              </div>
              {film.notice}
            </>
          )}
        </motion.div>
      </div>
      <Container>
        <FadeIn className="mx-auto mt-10 max-w-2xl text-center">
          <Intro film={film} className="text-ink-muted" />
        </FadeIn>
        <Chapters film={film} className="mt-8 border-t border-line pt-4" />
      </Container>
    </Shell>
  );
}

/**
 * Pinned reveal: the section holds still while you scroll. First the title fills the screen, then
 * the film rises from below and grows over it until it fills the screen.
 */
function Pinned({ film }: { film: Film }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const titleOpacity = useTransform(scrollYProgress, [0.15, 0.45], [1, 0]);
  const titleScale = useTransform(scrollYProgress, [0, 0.45], [1, 0.9]);
  const filmScale = useTransform(scrollYProgress, [0.05, 0.7], [0.32, 1]);
  const filmY = useTransform(scrollYProgress, [0.05, 0.7], ["42%", "0%"]);
  const filmRadius = useTransform(scrollYProgress, [0.55, 0.7], [24, 0]);
  const controls = useTransform(scrollYProgress, [0.62, 0.72], [0, 1]);
  const controlsEvents = useTransform(scrollYProgress, (v) => (v > 0.62 ? "auto" : "none"));
  // Not reachable by keyboard until it can be seen.
  const [controlsShown, setControlsShown] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (v) => setControlsShown(v > 0.66));

  return (
    <Shell film={film}>
      <div ref={ref} className="relative h-[260vh]">
        <div className="sticky top-0 flex h-[100dvh] items-center justify-center overflow-hidden">
          <motion.div style={{ opacity: titleOpacity, scale: titleScale }} className="absolute inset-x-0 top-[14%] px-6 text-center">
            {film.p.eyebrow && <Eyebrow>{film.p.eyebrow}</Eyebrow>}
            <h2 className={clsx("site-heading mx-auto max-w-5xl text-5xl leading-[1.02] sm:text-7xl lg:text-8xl", film.p.eyebrow && "mt-4")}>{film.p.title}</h2>
            <Intro film={film} className="mx-auto mt-6 max-w-xl text-ink-muted" />
          </motion.div>

          <motion.div
            style={{ scale: filmScale, y: filmY, borderRadius: filmRadius }}
            className="relative aspect-[16/9] w-full max-w-[calc(100dvh*16/9)] overflow-hidden bg-black"
          >
            {film.poster()}
            {film.player}
            {!film.player && (
              <>
                <motion.button
                  type="button"
                  style={{ opacity: controls, pointerEvents: controlsEvents }}
                  inert={!controlsShown || undefined}
                  onClick={() => film.playFrom(undefined)}
                  aria-label={film.t.playVideo(film.title)}
                  className="group absolute inset-0 flex flex-col items-center justify-center bg-black/30 text-white focus-visible:outline-none"
                >
                  <PlayCircle />
                  {film.p.button_label && <span className="mt-4 text-sm font-semibold text-white/90">{film.p.button_label}</span>}
                </motion.button>
                {film.notice}
              </>
            )}
          </motion.div>
        </div>
      </div>
      {film.chapters.length > 0 && (
        <Container className="pb-16 sm:pb-24">
          <Chapters film={film} className="border-t border-line pt-4" />
        </Container>
      )}
    </Shell>
  );
}

/** Editorial: a large title, the film at content width, and its chapters on a thin line below. */
function Editorial({ film }: { film: Film }) {
  return (
    <Shell film={film} className="py-16 sm:py-24 lg:py-32">
      <Container>
        <FadeIn>
          {film.p.eyebrow && <Eyebrow>{film.p.eyebrow}</Eyebrow>}
          <h2 className={clsx("site-heading max-w-5xl text-5xl leading-[1.02] sm:text-6xl lg:text-7xl", film.p.eyebrow && "mt-4")}>{film.p.title}</h2>
          <Intro film={film} className="mt-6 max-w-[55ch] text-ink-muted" />
        </FadeIn>
        <FadeIn className="mt-12 sm:mt-16">
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-black lg:rounded-3xl">
            {film.poster()}
            {film.player}
            {!film.player && (
              <>
                <button
                  type="button"
                  onClick={() => film.playFrom(undefined)}
                  aria-label={film.t.playVideo(film.title)}
                  className="group absolute inset-0 flex items-center justify-center bg-black/15 transition hover:bg-black/25 focus-visible:outline-none"
                >
                  <PlayCircle />
                </button>
                {film.notice}
              </>
            )}
          </div>
          {(film.p.button_label || film.chapters.length > 0) && (
            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-start sm:gap-10">
              {film.p.button_label && !film.chapters.length && (
                <button type="button" onClick={() => film.playFrom(undefined)} className="py-3 text-left text-base font-medium text-ink-muted transition hover:text-ink">
                  {film.p.button_label}
                </button>
              )}
              <Chapters film={film} className="flex-1" />
            </div>
          )}
        </FadeIn>
      </Container>
    </Shell>
  );
}

/**
 * One featured film, in one of three styles (Prismic field "Style"). YouTube and Vimeo load only
 * after a click (privacy friendly); optional chapters jump straight to their moment. Visitors who
 * prefer less motion get the editorial style for the pinned reveal.
 */
const SiteFilm: FC<SliceComponentProps<any>> = ({ slice }) => {
  const film = useFilm(slice);
  const reduce = useReducedMotion();
  if (!film.video) return null;
  const style = slice.primary.style ?? "Cinema";
  if (style === "Editorial" || (style === "Pinned reveal" && reduce)) return <Editorial film={film} />;
  if (style === "Pinned reveal") return <Pinned film={film} />;
  return <Cinema film={film} />;
};

export default SiteFilm;
