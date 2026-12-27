"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  type FC,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import clsx from "clsx";
import { PrismicNextLink } from "@prismicio/next";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { BrandText } from "@/components/BrandText";
import { useUiCopy } from "@/lib/ui-copy";
import { Pause, Play } from "@phosphor-icons/react";
import { PipeSmoke } from "./PipeSmoke";

/*
 * The pipe with a live jet of smoke out of its mouth, next to two valves to choose from.
 *
 * The valve that is ticked drives the jet. Its curve is played from left to right, note after
 * note, and at every moment the height of the curve is how far the valve is open, which is how
 * hard the air leaves the pipe (see PipeSmoke and smoke.ts). A traditional valve can only be
 * closed or open, so its jet bangs on and off. The smARTvalve follows a shaped curve, a different
 * one for each note (swell, accent, vibrato, fade-out), so its jet grows, wavers and dies away.
 * The smoke shows the difference.
 */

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

/*
 * The curves. x runs from 0 to 200 (one note, left to right). y is the valve: 65 is closed, 15 is
 * fully open (the pressure the pipe is voiced at); higher than that is more pressure still.
 */
const CLOSED = 65;
const OPEN = 15;

/** A traditional valve: closed, open, closed. Nothing in between. */
const TRADITIONAL_CURVE = "M 0 65 L 45 65 L 45 15 L 155 15 L 155 65 L 200 65";

/** What a smARTvalve can do with one note. A different shape is played each time. */
const SMARTVALVE_CURVES = [
  "M 0 65 C 25 65 45 25 60 15 L 140 15 C 155 25 175 65 200 65",
  "M 0 65 C 15 65 35 15 55 15 L 145 15 C 165 15 185 65 200 65",
  "M 0 65 Q 50 65 80 20 T 160 20 T 200 65",
  "M 0 65 C 40 65 60 20 80 15 L 120 15 C 140 20 160 65 200 65",
  "M 0 65 C 20 65 50 10 100 10 L 150 10 C 180 10 190 65 200 65",
  "M 0 65 C 30 65 55 25 70 15 L 130 15 C 145 25 170 65 200 65",
  "M 0 65 Q 40 65 80 12 Q 120 12 160 45 Q 180 65 200 65",
  // A slow swell, let go quickly.
  "M 0 65 C 70 65 105 42 150 14 C 168 14 178 65 200 65",
  // A quick rise with an accent at the start that settles onto the note, then a soft release.
  "M 0 65 C 8 65 12 2 24 2 C 38 2 40 24 58 24 L 140 24 C 165 24 175 65 200 65",
  // Vibrato on the held note.
  "M 0 65 C 14 65 22 22 36 22 Q 46 -4 56 22 T 76 22 T 96 22 T 116 22 T 136 22 T 156 22 C 172 22 182 65 200 65",
  // Straight open, then a long fade-out instead of a cut-off.
  "M 0 65 C 6 65 8 12 18 12 C 60 12 110 58 200 65",
  // Sawtooth: four times a steady rise to fully open, then shut at once.
  "M 0 65 L 10 65 L 55 15 L 55 65 L 100 15 L 100 65 L 145 15 L 145 65 L 190 15 L 190 65 L 200 65",
] as const;

/** The same shape on the server and on first paint; after that each note picks another one. */
const FIRST_SHAPE = SMARTVALVE_CURVES[3];

function anotherShape(not: string): string {
  const others = SMARTVALVE_CURVES.filter((shape) => shape !== not);
  return others[Math.floor(Math.random() * others.length)] ?? FIRST_SHAPE;
}

/** Points along a path made of absolute M, L, C, Q and T commands (all these curves are). */
function pointsOf(path: string): [number, number][] {
  const tokens = path.match(/[MLCQT]|-?\d*\.?\d+/g) ?? [];
  const points: [number, number][] = [];
  const STEPS = 24;
  let i = 0;
  let command = "";
  let x = 0;
  let y = 0;
  // The control point of the last Q or T: a T mirrors it.
  let control: [number, number] | null = null;
  const next = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[MLCQT]/.test(tokens[i])) command = tokens[i++];
    if (command === "C") {
      const [x1, y1, x2, y2, x3, y3] = [
        next(),
        next(),
        next(),
        next(),
        next(),
        next(),
      ];
      for (let s = 1; s <= STEPS; s++) {
        const t = s / STEPS;
        const u = 1 - t;
        points.push([
          u * u * u * x +
            3 * u * u * t * x1 +
            3 * u * t * t * x2 +
            t * t * t * x3,
          u * u * u * y +
            3 * u * u * t * y1 +
            3 * u * t * t * y2 +
            t * t * t * y3,
        ]);
      }
      [x, y, control] = [x3, y3, null];
    } else if (command === "Q" || command === "T") {
      // Q names its control point; T mirrors the one before it.
      let qx = x;
      let qy = y;
      if (command === "Q") {
        qx = next();
        qy = next();
      } else if (control) {
        qx = 2 * x - control[0];
        qy = 2 * y - control[1];
      }
      const [x2, y2] = [next(), next()];
      for (let s = 1; s <= STEPS; s++) {
        const t = s / STEPS;
        const u = 1 - t;
        points.push([
          u * u * x + 2 * u * t * qx + t * t * x2,
          u * u * y + 2 * u * t * qy + t * t * y2,
        ]);
      }
      [x, y, control] = [x2, y2, [qx, qy]];
    } else {
      // M or L
      [x, y, control] = [next(), next(), null];
      points.push([x, y]);
    }
  }
  return points;
}

/** The height of a curve for every x from 0 to 200. A straight step up or down stays a step. */
function heightsOf(path: string): Float32Array {
  const points = pointsOf(path);
  const heights = new Float32Array(201).fill(CLOSED);
  if (points.length < 2) return heights;
  let j = 0;
  for (let x = 0; x <= 200; x++) {
    while (j < points.length - 2 && points[j + 1][0] < x) j++;
    const [x0, y0] = points[j];
    const [x1, y1] = points[j + 1];
    heights[x] =
      x1 === x0
        ? y1
        : y0 + (y1 - y0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  }
  // A curve may swing a hair past x = 200 before it lands; the note ends where the path ends.
  heights[200] = points[points.length - 1][1];
  return heights;
}

const TRADITIONAL_HEIGHTS = heightsOf(TRADITIONAL_CURVE);

/** Seconds for one note: the curve is played, then the valve rests closed for a moment. */
const NOTE = 3.4;
/** The part of that time in which the curve is played. */
const PLAYED = 0.84;

type Valve = "traditional" | "smartvalve";

/** One valve to choose: its name, its curve and a tick. A radio button, so the keyboard works too. */
function ValveOption({
  name,
  checked,
  onChoose,
  label,
  note,
  curve,
  stroke,
  clipId,
  defs,
  reveal,
  marker,
}: {
  name: string;
  checked: boolean;
  onChoose: () => void;
  label: ReactNode;
  note: string;
  curve: string;
  stroke: string;
  clipId: string;
  defs?: ReactNode;
  /** The clip that uncovers the played part of the curve; its width is the playhead. */
  reveal: RefObject<SVGRectElement | null>;
  /** The dot at the point of the curve that is playing now. */
  marker: RefObject<SVGGElement | null>;
}) {
  return (
    <label
      className={clsx(
        "flex h-full cursor-pointer flex-col rounded-2xl border p-4 transition-colors duration-300 sm:p-5",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white",
        checked
          ? "border-white/40 bg-white/[0.07]"
          : "border-white/10 bg-neutral-900/70 hover:border-white/30",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChoose}
        className="sr-only"
      />
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span
            className={clsx(
              "block transition-opacity duration-300",
              checked ? "opacity-100" : "opacity-55",
            )}
          >
            {label}
          </span>
          <span
            className={clsx(
              "mt-1 block text-[0.8rem] leading-snug transition-colors duration-300",
              checked ? "text-white/65" : "text-white/35",
            )}
          >
            {note}
          </span>
        </span>
        {/* The tick: filled for the valve that drives the air. */}
        <span
          aria-hidden="true"
          className={clsx(
            "mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border transition-colors duration-300",
            checked
              ? "border-white bg-white text-neutral-950"
              : "border-white/30 text-transparent",
          )}
        >
          <svg
            viewBox="0 0 12 12"
            className="h-3 w-3 fill-none stroke-current"
            strokeWidth="2"
          >
            <path
              d="M2.5 6.3 5 8.7 9.5 3.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
      <span className="mt-auto block pt-3">
        <svg
          viewBox="-8 -12 216 104"
          fill="none"
          aria-hidden="true"
          className="block h-auto w-full"
        >
          <defs>
            {defs}
            <clipPath id={clipId}>
              <rect ref={reveal} x="-8" y="-12" width="0" height="104" />
            </clipPath>
          </defs>
          {/* The whole curve, dim. */}
          <path
            d={curve}
            stroke="rgba(161,161,170,0.3)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* The part that has been played, bright, and the point where the valve is now. */}
          <g
            className={clsx(
              "transition-opacity duration-300",
              checked ? "opacity-100" : "opacity-0",
            )}
          >
            <path
              d={curve}
              stroke={stroke}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipId})`}
            />
            <g ref={marker} transform={`translate(0 ${CLOSED})`}>
              <circle r="9" fill="#fff" opacity="0.16" />
              <circle r="4.5" fill="#fff" />
            </g>
          </g>
        </svg>
      </span>
    </label>
  );
}

const SmartValvePipeAnimation: FC<SliceComponentProps<any>> = ({ slice }) => {
  const { title, subtitle, background_color } = slice.primary;
  const bgColor = background_color || "#0a0a0a";
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const mouthRef = useRef<HTMLSpanElement>(null);
  const t = useUiCopy();
  const [isInView, setIsInView] = useState(true);
  // The visitor can stop the animation (the clock and the smoke) with the pause button.
  const [paused, setPaused] = useState(false);
  const [valve, setValve] = useState<Valve>("smartvalve");
  const [shape, setShape] = useState<string>(FIRST_SHAPE);
  const shapeHeights = useMemo(() => heightsOf(shape), [shape]);

  // Where in the note we are (0-1), and how far the valve is open at this moment. The smoke asks
  // for the opening on every step.
  const progress = useRef(0);
  const opening = useRef(0);
  const power = useCallback(() => opening.current, []);

  const traditionalReveal = useRef<SVGRectElement>(null);
  const traditionalMarker = useRef<SVGGElement>(null);
  const smartvalveReveal = useRef<SVGRectElement>(null);
  const smartvalveMarker = useRef<SVGGElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  // The clock: plays the chosen valve's curve and passes its height on as the valve's opening.
  useEffect(() => {
    const traditional = valve === "traditional";
    const heights = traditional ? TRADITIONAL_HEIGHTS : shapeHeights;
    const reveal = (traditional ? traditionalReveal : smartvalveReveal).current;
    const marker = (traditional ? traditionalMarker : smartvalveMarker).current;

    /** Show the curve played up to x (0-200) and return how far the valve is open there. */
    const play = (to: number, withMarker: boolean) => {
      const x = Math.min(200, Math.max(0, to));
      const i = Math.min(199, Math.floor(x));
      const y = heights[i] + (heights[i + 1] - heights[i]) * (x - i);
      reveal?.setAttribute("width", String(x >= 200 ? 216 : x + 8));
      if (marker) {
        marker.setAttribute(
          "transform",
          `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
        );
        marker.style.opacity = withMarker ? "1" : "0";
      }
      const open = Math.max(0, (CLOSED - y) / (CLOSED - OPEN));
      // The valve under the chest is backlit as hard as it is open: it is the valve doing the work.
      stageRef.current?.style.setProperty(
        "--valve-glow",
        Math.min(1.3, open).toFixed(3),
      );
      return open;
    };

    // Reduced motion: the whole curve, and the jet as one still image of an open valve.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      play(200, false);
      opening.current = 1;
      return;
    }
    if (!isInView || paused) return;

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // A frame's timestamp can lie just before the moment this clock started: never run backwards.
      const elapsed = Math.min(Math.max(0, (now - last) / 1000), 0.1);
      last = now;
      let at = progress.current + elapsed / NOTE;
      if (at >= 1) {
        at -= 1;
        // Every note of the smARTvalve gets another shape.
        if (!traditional) setShape((previous) => anotherShape(previous));
      }
      progress.current = at;
      opening.current = play(Math.min(1, at / PLAYED) * 200, true);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, paused, valve, shapeHeights]);

  /** Tick a valve: its curve starts from the beginning, with the valve closed. */
  const choose = (next: Valve) => {
    progress.current = 0;
    opening.current = 0;
    setValve(next);
  };

  // Pause the smoke and the curve when the slice is off-screen to save CPU/GPU
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setIsInView(entry.isIntersecting));
      },
      { rootMargin: "100px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden py-16 text-white sm:py-24 lg:py-32"
      style={{ backgroundColor: bgColor }}
    >
      <Container className="relative z-10">
        <div className="grid min-h-[600px] grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left side - the pipe, with a live jet of smoke out of its mouth */}
          <div className="relative order-2 flex min-h-[400px] items-center justify-center lg:order-1 lg:min-h-[600px]">
            <FadeIn className="w-full">
              {/* The stage has the proportions of the pipe image, so a position in % is a position
                  in the image. Three layers: the whole pipe, the smoke, and on top the part of the
                  pipe from the lower lip down, so the smoke comes out from behind that lip. */}
              <div
                ref={stageRef}
                className="relative mx-auto aspect-[1417/1890] w-full max-w-[300px] lg:max-w-[450px]"
              >
                {/* Behind the pipe image: the smARTvalve at the bottom is backlit in orange, as hard
                    as it is open (--valve-glow), so the valve and the underside of the chest stand
                    out against the light. It follows the same opening as the jet. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[16%] top-[80%] h-[27%] w-[68%] lg:top-[78%] lg:h-[38%] bg-[radial-gradient(closest-side,rgba(234,88,12,0.6),rgba(234,88,12,0.22)_45%,transparent)] blur-xl"
                  style={{ opacity: "var(--valve-glow, 0)" }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[36%] top-[89%] h-[14%] w-[28%] bg-[radial-gradient(closest-side,rgba(253,186,116,0.75),rgba(249,115,22,0.4)_55%,transparent)] blur-md"
                  style={{ opacity: "var(--valve-glow, 0)" }}
                />
                <Image
                  src="/images/pipepanel_v3.png"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 450px, 300px"
                  className="[mask-image:linear-gradient(to_bottom,transparent,black_16%)]"
                />
                {/* Laid exactly over the mouth of the pipe (measured in the image): the jet leaves here. */}
                <span
                  ref={mouthRef}
                  aria-hidden="true"
                  className="absolute"
                  style={{
                    left: "42.9%",
                    top: "37.04%",
                    width: "13.2%",
                    height: "2.33%",
                  }}
                />
                {/* Wider and taller than the pipe, so the jet has room to rise and spread. */}
                <PipeSmoke
                  mouth={mouthRef}
                  power={power}
                  active={isInView && !paused}
                  className="pointer-events-none absolute -left-[32%] -top-[10%] h-[62%] w-[164%] lg:-top-[22%] lg:h-[74%]"
                />
                <Image
                  src="/images/pipepanel_v3_half.png"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 450px, 300px"
                />
                {/* Pause/play: stops the clock and the smoke. Under reduced motion the stage is
                    already a still image, so the button is not needed there. */}
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? t.smartValve.animationPlay : t.smartValve.animationPause}
                  aria-pressed={paused}
                  className="absolute bottom-2 right-0 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white/70 backdrop-blur transition-colors hover:bg-black/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:hidden"
                >
                  {paused ? <Play size={16} weight="fill" aria-hidden /> : <Pause size={16} weight="fill" aria-hidden />}
                </button>
              </div>
            </FadeIn>
          </div>

          {/* Right side - title, description and the two valves to choose from */}
          <div className="order-1 flex flex-col justify-center gap-10 lg:order-2">
            <FadeIn>
              {title && (
                <div className="mb-6 font-display text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
                  <PrismicRichText field={title} components={components} />
                </div>
              )}
              {subtitle && (
                <div className="text-xl leading-relaxed text-neutral-400">
                  <PrismicRichText field={subtitle} components={components} />
                </div>
              )}
            </FadeIn>

            <FadeIn>
              <fieldset className="min-w-0">
                <legend className="sr-only">{t.smartValve.valve}</legend>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <ValveOption
                    name={`valve-${uid}`}
                    checked={valve === "traditional"}
                    onChoose={() => choose("traditional")}
                    label={
                      <span className="block text-[0.7rem] font-semibold uppercase leading-snug tracking-[0.15em]">
                        {t.smartValve.traditionalValve}
                      </span>
                    }
                    note={t.smartValve.traditionalNote}
                    curve={TRADITIONAL_CURVE}
                    stroke="#f5f5f5"
                    clipId={`played-traditional-${uid}`}
                    reveal={traditionalReveal}
                    marker={traditionalMarker}
                  />
                  <ValveOption
                    name={`valve-${uid}`}
                    checked={valve === "smartvalve"}
                    onChoose={() => choose("smartvalve")}
                    label={
                      <span className="block text-sm font-semibold leading-snug tracking-[0.02em]">
                        <BrandText>smARTvalve</BrandText>
                      </span>
                    }
                    note={t.smartValve.smartvalveNote}
                    curve={shape}
                    stroke={`url(#rainbow-${uid})`}
                    clipId={`played-smartvalve-${uid}`}
                    defs={
                      <linearGradient
                        id={`rainbow-${uid}`}
                        x1="0"
                        y1="0"
                        x2="200"
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="25%" stopColor="#a855f7" />
                        <stop offset="50%" stopColor="#ec4899" />
                        <stop offset="70%" stopColor="#ef4444" />
                        <stop offset="85%" stopColor="#f97316" />
                        <stop offset="100%" stopColor="#eab308" />
                      </linearGradient>
                    }
                    reveal={smartvalveReveal}
                    marker={smartvalveMarker}
                  />
                </div>
              </fieldset>
              <p className="mt-4 text-sm text-neutral-500">
                {t.smartValve.chooseValve}
              </p>
            </FadeIn>
          </div>
        </div>
      </Container>
    </div>
  );
};

export default SmartValvePipeAnimation;
