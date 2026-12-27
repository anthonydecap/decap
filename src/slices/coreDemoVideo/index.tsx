/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { type FC, useState, useRef, useEffect } from "react";
import { PrismicNextLink } from "@prismicio/next";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import clsx from "clsx";
import { useUiCopy } from "@/lib/ui-copy";

const components: JSXMapSerializer = {
  hyperlink: ({ node, children }) => (
    <PrismicNextLink field={node.data}>{children}</PrismicNextLink>
  ),
  label: ({ node, children }) => {
    if (node.data.label === "codespan") {
      return (
        <code className="rounded bg-neutral-800 px-1 py-0.5 text-sm font-mono text-neutral-400">
          {children}
        </code>
      );
    }
  },
};

const iconButtonClass =
  "w-10 h-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center hover:bg-white/30 transition-colors duration-200 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Component for "CoreDemoVideo" Slices.
 */
const CoreDemoVideo: FC<SliceComponentProps<any>> = ({ slice }) => {
  const copy = useUiCopy();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showControls, setShowControls] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const { 
    title, 
    description, 
    background_type, 
    background_color, 
    background_image,
    video_url = "/videos/WhatsApp Video 2025-07-09 at 21.38.23.mp4",
    autoplay = false,
    loop = false,
    poster_image
  } = slice.primary as any;

  // Background style
  const backgroundStyle = background_type === 'image' && background_image?.url
    ? { backgroundImage: `url(${background_image.url})` }
    : { backgroundColor: background_color || '#000000' };

  // Autoplay only when the visitor has not asked for reduced motion.
  useEffect(() => {
    const video = videoRef.current;
    if (!autoplay || !video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.play().catch(() => {
      /* autoplay policy */
    });
  }, [autoplay]);

  // Video event handlers
  const handlePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleMuteToggle = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    setCurrentTime(newTime);
  };

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (!isFullscreen) {
        containerRef.current.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    }
  };

  // A tap on touch screens shows the controls (there is no hover); the hide timer below
  // fades them out again while the video plays.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") setShowControls(true);
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Auto-hide controls
  useEffect(() => {
    if (showControls && isPlaying && !isHovered) {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 2000);
    }
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isPlaying, showControls, isHovered]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const progress = Math.max(0, Math.min(100, (currentTime / (duration || 1)) * 100));

  return (
    <Container className="py-24 sm:py-32">
      <FadeIn
        className="-mx-6 rounded-4xl px-6 py-20 sm:mx-0 sm:py-24 md:px-12"
        style={backgroundStyle}
      >
        <div className="mx-auto max-w-6xl">
          {/* Text Content */}
          <div className="mb-12 lg:mb-16 max-w-3xl mx-auto text-center">
            {title && (
              <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl mb-6">
                {title}
              </h2>
            )}
            {description && (
              <div className="text-lg text-neutral-300 leading-relaxed">
                <PrismicRichText field={description} components={components} />
              </div>
            )}
          </div>

          {/* Modern Video Player */}
          <div className="relative">
            <div
              ref={containerRef}
              className="group/player relative overflow-hidden rounded-2xl lg:rounded-3xl bg-neutral-900 border border-neutral-800"
              onPointerDown={handlePointerDown}
              onMouseEnter={() => {
                setIsHovered(true);
                setShowControls(true);
              }}
              onMouseLeave={() => {
                setIsHovered(false);
                if (isPlaying) {
                  setShowControls(false);
                }
              }}
            >
              <video
                ref={videoRef}
                className="w-full h-auto"
                poster={poster_image?.url}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                loop={loop}
                muted={isMuted}
                playsInline
              >
                <source src={video_url} type="video/mp4" />
                Your browser does not support the video tag.
              </video>

              {/* Overlay: controls also show while a keyboard user is inside the player */}
              <div
                className={clsx(
                  "absolute inset-0 transition-colors duration-500 ease-out",
                  showControls
                    ? "bg-black/30"
                    : "bg-transparent group-has-[:focus-visible]/player:bg-black/30"
                )}
              >
                {/* Center Play Button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={handlePlayPause}
                    aria-label={copy.filmPlay}
                    aria-hidden={isPlaying ? true : undefined}
                    tabIndex={isPlaying ? -1 : undefined}
                    className={clsx(
                      "group rounded-full transition-[opacity,transform] duration-500 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
                      isPlaying ? "opacity-0 scale-90 pointer-events-none" : "opacity-100 scale-100"
                    )}
                  >
                    <span className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center group-hover:bg-white/30 motion-safe:group-hover:scale-110 transition-[background-color,transform] duration-300">
                      <svg
                        aria-hidden="true"
                        className="w-8 h-8 text-white ml-1 motion-safe:group-hover:scale-110 transition-transform duration-300"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </button>
                </div>

                {/* Bottom Controls */}
                <div
                  className={clsx(
                    "absolute bottom-0 left-0 right-0 transition-[opacity,transform] duration-500 ease-out",
                    showControls
                      ? "translate-y-0 opacity-100"
                      : "pointer-events-none translate-y-4 opacity-0 group-has-[:focus-visible]/player:pointer-events-auto group-has-[:focus-visible]/player:translate-y-0 group-has-[:focus-visible]/player:opacity-100"
                  )}
                >
                  {/* Progress Bar: a native range input (keyboard and screen reader friendly) over the styled track */}
                  <div className="px-6 pb-4">
                    <div className="relative h-2">
                      <input
                        type="range"
                        min={0}
                        max={duration || 0}
                        step={0.1}
                        value={Math.min(currentTime, duration || 0)}
                        onChange={handleSeek}
                        aria-label={copy.player.position}
                        aria-valuetext={copy.player.timeOf(formatTime(currentTime), formatTime(duration))}
                        className="peer absolute inset-x-0 top-1/2 z-10 h-6 w-full -translate-y-1/2 cursor-pointer appearance-none opacity-0"
                      />
                      <div
                        aria-hidden="true"
                        className="relative h-2 bg-white/20 rounded-full overflow-hidden select-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-white"
                      >
                        <div
                          className="absolute inset-0 bg-white/60 rounded-full"
                          style={{ width: `${progress}%` }}
                        />
                        <div
                          className="absolute top-1/2 w-4 h-4 bg-white rounded-full shadow-lg"
                          style={{
                            left: `${progress}%`,
                            transform: 'translate(-50%, -50%)'
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Control Bar */}
                  <div className="px-6 pb-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <button
                          type="button"
                          onClick={handlePlayPause}
                          aria-label={isPlaying ? copy.filmPause : copy.filmPlay}
                          className={iconButtonClass}
                        >
                          {isPlaying ? (
                            <svg
                              aria-hidden="true"
                              className="w-4 h-4 text-white motion-safe:group-hover:scale-110 transition-transform duration-200"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                            </svg>
                          ) : (
                            <svg
                              aria-hidden="true"
                              className="w-4 h-4 text-white ml-0.5 motion-safe:group-hover:scale-110 transition-transform duration-200"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleMuteToggle}
                          aria-label={isMuted ? copy.videoUnmute : copy.videoMute}
                          className={iconButtonClass}
                        >
                          {isMuted ? (
                            <svg
                              aria-hidden="true"
                              className="w-4 h-4 text-white motion-safe:group-hover:scale-110 transition-transform duration-200"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                            </svg>
                          ) : (
                            <svg
                              aria-hidden="true"
                              className="w-4 h-4 text-white motion-safe:group-hover:scale-110 transition-transform duration-200"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                            </svg>
                          )}
                        </button>

                        <span className="text-white/80 text-sm font-medium tabular-nums">
                          {formatTime(currentTime)} / {formatTime(duration)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleFullscreen}
                        aria-label={isFullscreen ? copy.player.exitFullscreen : copy.player.fullscreen}
                        className={iconButtonClass}
                      >
                        <svg
                          aria-hidden="true"
                          className="w-4 h-4 text-white motion-safe:group-hover:scale-110 transition-transform duration-200"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </FadeIn>
    </Container>
  );
};

export default CoreDemoVideo;
