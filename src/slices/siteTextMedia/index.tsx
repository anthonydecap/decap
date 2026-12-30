"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { showsMedia } from "@/lib/media-placeholders";
import { type FC, useEffect, useRef, useState } from "react";
import { isFilled } from "@prismicio/client";
import { type SliceComponentProps } from "@prismicio/react";
import clsx from "clsx";
import { FadeIn, FadeInStagger } from "@/components/FadeIn";
import { MediaSlot } from "@/components/MediaSlot";
import { WholePicture } from "@/components/WholePicture";
import { MuxVideoLayer, resolveMuxHlsUrl } from "@/lib/mux-video";
import {
  Eyebrow,
  Section,
  SiteButton,
  SiteRichText,
  toneFromSelect,
} from "@/lib/site-ui";
import {
  ShowcaseBlock,
  ShowcaseHeader,
  isShowcase,
} from "@/components/Showcase";
import { useUiCopy } from "@/lib/ui-copy";
import { PauseToggle } from "../siteHero/PauseButton";

/** "Media shape" as a class for the frame and as width / height. */
const ASPECTS: Record<string, { frame: string; shape: number }> = {
  "Landscape 4:3": { frame: "aspect-[4/3]", shape: 4 / 3 },
  Square: { frame: "aspect-square", shape: 1 },
  "Portrait 4:5": { frame: "aspect-[4/5]", shape: 4 / 5 },
  "Wide 16:9": { frame: "aspect-[16/9]", shape: 16 / 9 },
};

const PAUSE_SPOT = "absolute bottom-3 right-3 sm:bottom-4 sm:right-4";

/**
 * An uploaded mp4 as a silent loop with a pause button. It starts from script, not the autoplay
 * attribute, so visitors who prefer less motion get the still (poster) and can press play.
 */
function LoopVideo({ src, poster, label }: { src: string; poster?: string; label?: string }) {
  const t = useUiCopy();
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (v && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) v.play().catch(() => {});
  }, []);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  return (
    <>
      <video
        ref={ref}
        src={src}
        poster={poster}
        className="absolute inset-0 h-full w-full object-cover"
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <PauseToggle paused={!playing} onToggle={toggle} playLabel={t.filmPlay} pauseLabel={t.filmPause} className={PAUSE_SPOT} />
    </>
  );
}

/**
 * Text next to an image or a short muted looping clip (the easiest DIY footage to shoot).
 * A Mux stream wins over an uploaded mp4; the image stays underneath as the poster.
 */
const SiteTextMedia: FC<SliceComponentProps<any>> = ({ slice }) => {
  const p = slice.primary;
  const points: string[] = (slice.items || [])
    .map((i: any) => i?.point)
    .filter(Boolean);
  const imageLeft = p.media_side === "Image left";
  const { frame: aspect, shape } = ASPECTS[p.aspect] ?? ASPECTS["Landscape 4:3"];
  // "Same as section": no card behind the media, images are shown whole on the section color
  const bare = p.media_background === "Same as section";
  const frame = clsx(
    "relative overflow-hidden rounded-2xl lg:rounded-3xl",
    !bare && "bg-surface",
    aspect,
  );
  const muxUrl = resolveMuxHlsUrl(p.mux_video);
  const videoUrl = isFilled.link(p.video) ? (p.video as any).url : null;
  const brief = p.image_brief || `Image for “${p.title || "this section"}”`;
  // No image, film or video (production): the text alone, no empty column.
  const hasMedia = !!muxUrl || !!videoUrl || showsMedia(isFilled.image(p.image), brief);
  // Image fit "Auto": whole where the picture stands on its own (a Showcase block, or without a card) and when it is
  // clearly upright in a wider frame; otherwise it fills the frame, so it lines up with the text beside it.
  const whole =
    isFilled.image(p.image) &&
    p.image_fit !== "Cover" &&
    (p.image_fit === "Contain" ||
      isShowcase(p) ||
      bare ||
      p.image.dimensions.width / p.image.dimensions.height < 0.87 * Math.min(shape, 1));

  // The image, a Mux stream or an mp4: shared by both styles.
  const media = (
    <>
      {muxUrl ? (
        <div className={frame}>
          {isFilled.image(p.image) && (
            <MediaSlot
              field={p.image}
              brief={brief}
              aspect=""
              rounded=""
              fit={bare ? "contain" : "cover"}
              backdrop={!bare}
              className="absolute inset-0 h-full w-full"
            />
          )}
          <MuxVideoLayer
            src={muxUrl}
            className="absolute inset-0 h-full w-full motion-reduce:hidden"
            // its built-in pause button sits in the frame's corner
          />
        </div>
      ) : videoUrl ? (
        <div className={frame}>
          <LoopVideo
            src={videoUrl}
            poster={isFilled.image(p.image) ? p.image.url : undefined}
            label={p.image?.alt || p.title || undefined}
          />
        </div>
      ) : whole ? (
        <WholePicture
          field={p.image}
          shape={shape}
          card={!bare && !isShowcase(p)}
          sizes={isShowcase(p) ? "(min-width: 1024px) 896px, 100vw" : undefined}
        />
      ) : (
        <MediaSlot field={p.image} brief={brief} aspect={aspect} fit="cover" />
      )}
    </>
  );

  if (isShowcase(p)) {
    // Showcase (home page): a light rounded block, everything centered, the media big below.
    return (
      <ShowcaseBlock tone="light">
        <ShowcaseHeader eyebrow={p.eyebrow} title={p.title} />
        <SiteRichText
          field={p.body}
          className="mx-auto mt-6 max-w-2xl space-y-4 text-center text-lg leading-relaxed text-ink-muted sm:text-xl"
        />
        {points.length > 0 && (
          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-8 gap-y-3 text-ink">
            {points.map((point, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <span
                  className="h-1.5 w-1.5 flex-none rounded-full bg-accent"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8 flex justify-center">
          <SiteButton field={p.cta_link} label={p.cta_label} variant="text" />
        </div>
        {hasMedia && <div className="mx-auto mt-14 max-w-4xl">{media}</div>}
      </ShowcaseBlock>
    );
  }

  return (
    <Section tone={toneFromSelect(p.tone)}>
      <FadeInStagger
        faster
        className={clsx("grid items-center gap-12 lg:gap-20", hasMedia ? "lg:grid-cols-2" : "max-w-3xl")}
      >
        {hasMedia && (
          <FadeIn className={clsx(imageLeft ? "lg:order-1" : "lg:order-2")}>
            {media}
          </FadeIn>
        )}

        <FadeIn className={clsx(imageLeft ? "lg:order-2" : "lg:order-1")}>
          {p.eyebrow && <Eyebrow>{p.eyebrow}</Eyebrow>}
          {p.title && (
            <h2
              className={clsx(
                "site-heading text-3xl leading-tight text-ink sm:text-4xl lg:text-5xl",
                p.eyebrow && "mt-4",
              )}
            >
              {p.title}
            </h2>
          )}
          <SiteRichText
            field={p.body}
            className="mt-6 text-lg leading-relaxed text-ink-muted"
          />
          {points.length > 0 && (
            <ul className="mt-8 space-y-3 border-t border-line pt-8">
              {points.map((point, i) => (
                <li key={i} className="flex items-start gap-3 text-ink">
                  <span
                    className="mt-2.5 h-1.5 w-1.5 flex-none rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}
          <SiteButton
            field={p.cta_link}
            label={p.cta_label}
            variant="text"
            className="mt-8"
          />
        </FadeIn>
      </FadeInStagger>
    </Section>
  );
};

export default SiteTextMedia;
