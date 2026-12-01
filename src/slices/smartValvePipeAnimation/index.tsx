"use client";

import { type FC, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { PrismicNextLink } from "@prismicio/next";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { PipeSmoke } from "./PipeSmoke";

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

// Resolve image URL from site root so it never gets /en/ or locale prefixed (fixes 404 with i18n routes)
function getAbsoluteImageUrl(path: string): string {
  if (typeof window === "undefined") return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${normalized}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type SmartValvePipeAnimationProps = SliceComponentProps<any>;

/** Random SmartValve curve shapes — each page load picks one to show that valves can be shaped (ADSR, pluck, swell, etc.) */
const SMARTVALVE_CURVES = [
  "M 0 65 C 25 65 45 25 60 15 L 140 15 C 155 25 175 65 200 65",
  "M 0 65 C 15 65 35 15 55 15 L 145 15 C 165 15 185 65 200 65",
  "M 0 65 Q 50 65 80 20 T 160 20 T 200 65",
  "M 0 65 C 40 65 60 20 80 15 L 120 15 C 140 20 160 65 200 65",
  "M 0 65 C 20 65 50 10 100 10 L 150 10 C 180 10 190 65 200 65",
  "M 0 65 C 30 65 55 25 70 15 L 130 15 C 145 25 170 65 200 65",
  "M 0 65 Q 40 65 80 12 Q 120 12 160 45 Q 180 65 200 65",
] as const;

/** Stable SSR + first paint; randomized after mount to avoid hydration mismatch. */
const INITIAL_SMARTVALVE_CURVE = SMARTVALVE_CURVES[3];

function pickRandomCurve(exclude?: string): string {
  const pool = exclude
    ? SMARTVALVE_CURVES.filter((p) => p !== exclude)
    : [...SMARTVALVE_CURVES];
  return pool[Math.floor(Math.random() * pool.length)] ?? INITIAL_SMARTVALVE_CURVE;
}

const SmartValvePipeAnimation: FC<SmartValvePipeAnimationProps> = ({ slice }) => {
  const { title, subtitle, background_color } = slice.primary;
  const bgColor = background_color || "#0a0a0a";
  const containerRef = useRef<HTMLDivElement>(null);
  const curveSvgRef = useRef<SVGSVGElement>(null);
  const mouthRef = useRef<HTMLSpanElement>(null);
  const [isInView, setIsInView] = useState(true);
  const [smartValvePath, setSmartValvePath] = useState<string>(
    INITIAL_SMARTVALVE_CURVE,
  );

  useEffect(() => {
    setSmartValvePath(pickRandomCurve());
  }, []);

  // Pick a different random curve after each animation cycle (event bubbles from path to SVG)
  useEffect(() => {
    const svg = curveSvgRef.current;
    if (!svg) return;
    const handler = (e: AnimationEvent) => {
      if (e.animationName?.includes("valve-curve-draw")) {
        setSmartValvePath((prev) => pickRandomCurve(prev));
      }
    };
    svg.addEventListener("animationiteration", handler);
    return () => svg.removeEventListener("animationiteration", handler);
  }, []);

  // Pause the smoke and the CSS animations when the slice is off-screen to save CPU/GPU
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setIsInView(entry.isIntersecting));
      },
      { rootMargin: "100px", threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative py-16 sm:py-24 lg:py-32 text-white overflow-hidden ${!isInView ? "pipe-animation-paused" : ""}`}
      style={{ backgroundColor: bgColor }}
    >
      <Container className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 min-h-[600px] items-center">
          {/* Left side - the pipe, with live smoke coming out of its mouth */}
          <div className="relative order-2 flex min-h-[400px] items-center justify-center lg:order-1 lg:min-h-[600px]">
            <FadeIn className="w-full">
              {/* The stage has the proportions of the pipe image, so a position in % is a position
                  in the image. Three layers: the whole pipe, the smoke, and on top the part of the
                  pipe from the lower lip down, so the smoke comes out from behind that lip. */}
              <div className="relative mx-auto aspect-[1417/1890] w-full max-w-[300px] lg:max-w-[450px]">
                <Image
                  src="/images/pipepanel_v3.png"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 450px, 300px"
                  className="[mask-image:linear-gradient(to_bottom,transparent,black_16%)]"
                />
                {/* Laid exactly over the mouth of the pipe (measured in the image): the smoke leaves here. */}
                <span
                  ref={mouthRef}
                  aria-hidden="true"
                  className="absolute"
                  style={{ left: "42.9%", top: "37.04%", width: "13.2%", height: "2.33%" }}
                />
                {/* Wider and taller than the pipe, so the smoke has room to rise and drift. */}
                <PipeSmoke
                  mouth={mouthRef}
                  active={isInView}
                  className="pointer-events-none absolute -left-[32%] -top-[10%] h-[62%] w-[164%] lg:-top-[22%] lg:h-[74%]"
                />
                <Image src="/images/pipepanel_v3_half.png" alt="" fill sizes="(min-width: 1024px) 450px, 300px" />
              </div>
            </FadeIn>
          </div>

          {/* Right side - Title, description + Traditional vs SmartValve comparison */}
          <div className="flex flex-col justify-center order-1 lg:order-2 gap-10">
            <FadeIn>
              {title && (
                <div className="mb-6 text-4xl sm:text-5xl lg:text-6xl font-display font-bold leading-tight text-white">
                  <PrismicRichText field={title} components={components} />
                </div>
              )}
              {subtitle && (
                <div className="text-xl text-neutral-400 leading-relaxed">
                  <PrismicRichText field={subtitle} components={components} />
                </div>
              )}
            </FadeIn>

            {/* Traditional (step curve) vs SmartValve (smooth curve) comparison */}
            <FadeIn>
              <div className="valve-curve-comparison">
                {/* Traditional: step curve */}
                <div className="valve-curve-panel valve-curve-panel-binary">
                  <p className="valve-curve-label">Traditional valve</p>
                  <p className="valve-curve-sublabel">
                    Binary — open or closed
                  </p>
                  <div className="valve-curve-chart">
                    <svg
                      className="valve-curve-svg"
                      viewBox="-8 -12 216 104"
                      fill="none"
                      aria-hidden
                    >
                      <path
                        className="valve-curve-binary"
                        d="M 0 65 L 45 65 L 45 15 L 155 15 L 155 65 L 200 65"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
                <div className="valve-curve-divider" aria-hidden />
                {/* SmartValve: smooth curve — valveHero gradient */}
                <div className="valve-curve-panel valve-curve-panel-smooth">
                  <p className="valve-curve-label">SmartValve</p>
                  <p className="valve-curve-sublabel">
                    Curve — shape the response
                  </p>
                  <div className="valve-curve-chart">
                    <svg
                      ref={curveSvgRef}
                      className="valve-curve-svg"
                      viewBox="-8 -12 216 104"
                      fill="none"
                      aria-hidden
                    >
                      <defs>
                        <linearGradient
                          id="valve-hero-gradient"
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
                      </defs>
                      <path
                        className="valve-curve-line valve-curve-smooth"
                        d={smartValvePath}
                        stroke="url(#valve-hero-gradient)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </Container>

      <style jsx>{`
        /* Traditional vs SmartValve — curves (valveHero gradient on SmartValve) */
        .valve-curve-comparison {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          gap: 0;
          align-items: stretch;
          border-radius: 1.5rem;
          background: rgba(23, 23, 23, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.06);
          overflow: hidden;
        }

        @media (max-width: 639px) {
          .valve-curve-comparison {
            grid-template-columns: 1fr;
            grid-template-rows: auto auto auto;
          }
        }

        .valve-curve-panel {
          padding: 1.5rem 1.75rem;
        }

        .valve-curve-panel-binary {
          padding-right: 1rem;
        }

        .valve-curve-panel-smooth {
          padding-left: 1rem;
        }

        @media (max-width: 639px) {
          .valve-curve-panel-binary {
            padding-right: 1.75rem;
          }
          .valve-curve-panel-smooth {
            padding-left: 1.75rem;
          }
        }

        .valve-curve-divider {
          width: 1px;
          background: linear-gradient(
            to bottom,
            transparent,
            rgba(255, 255, 255, 0.08),
            transparent
          );
          align-self: stretch;
        }

        @media (max-width: 639px) {
          .valve-curve-divider {
            width: 100%;
            height: 1px;
            background: linear-gradient(
              to right,
              transparent,
              rgba(255, 255, 255, 0.08),
              transparent
            );
          }
        }

        .valve-curve-label {
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.45);
          margin-bottom: 0.25rem;
        }

        .valve-curve-sublabel {
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.35);
          margin-bottom: 1rem;
        }

        .valve-curve-chart {
          width: 100%;
          min-height: 90px;
        }

        .valve-curve-svg {
          width: 100%;
          height: auto;
          display: block;
        }

        .valve-curve-line {
          fill: none;
          stroke-dasharray: 520;
          stroke-dashoffset: 520;
          animation: valve-curve-draw 3.5s ease-in-out infinite;
        }

        .valve-curve-binary {
          fill: none;
          stroke: rgba(161, 161, 170, 0.7);
        }

        .valve-curve-smooth {
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        @keyframes valve-curve-draw {
          0% {
            stroke-dashoffset: 520;
          }
          38% {
            stroke-dashoffset: 0;
          }
          62% {
            stroke-dashoffset: 0;
          }
          100% {
            stroke-dashoffset: 520;
          }
        }

        .pipe-animation-paused .valve-curve-line {
          animation-play-state: paused;
        }
      `}</style>
    </div>
  );
};

export default SmartValvePipeAnimation;
