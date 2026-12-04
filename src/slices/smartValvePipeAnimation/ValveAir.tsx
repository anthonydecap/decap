"use client";

import { useEffect, useRef } from "react";
import { createIntake, type Intake } from "./intake";

/*
 * The canvas with the air that is drawn into the smARTvalve, as smoke (see intake.ts). It sits
 * BEHIND the pipe image, with the valve's inlet at its centre, so the smoke disappears behind
 * the valve as it goes in. `power` is asked on every step how far the valve is open (the same
 * value that drives the jet). Only runs while `active` and the tab is visible.
 * Reduced motion: nothing is drawn.
 */
export function ValveAir({
  power,
  active,
  className,
}: {
  power: () => number;
  active: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const powerRef = useRef(power);
  const activeRef = useRef(active);
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    powerRef.current = power;
  }, [power]);

  useEffect(() => {
    activeRef.current = active;
    wake.current();
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let intake: Intake | null = createIntake(canvas);
    if (!intake) return;

    let frame = 0;
    let last = 0;

    const measure = () => {
      if (!intake) return;
      const box = canvas.getBoundingClientRect();
      intake.resize(box.width, box.height, window.devicePixelRatio || 1);
      wake.current();
    };

    const tick = (now: number) => {
      frame = 0;
      if (!intake || !activeRef.current || document.hidden) return;
      const elapsed = (now - last) / 1000;
      if (elapsed >= 1 / 70) {
        last = now;
        intake.step(Math.min(elapsed, 1 / 30), powerRef.current());
        intake.draw();
      }
      frame = requestAnimationFrame(tick);
    };

    wake.current = () => {
      if (frame || !intake || !activeRef.current || document.hidden) return;
      last = performance.now() - 1000 / 60;
      frame = requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(canvas);
    measure();
    const onVisibility = () => wake.current();
    document.addEventListener("visibilitychange", onVisibility);

    const onLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      intake = null;
    };
    const onRestored = () => {
      intake = createIntake(canvas);
      measure();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    return () => {
      cancelAnimationFrame(frame);
      frame = 0;
      wake.current = () => {};
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      intake?.dispose();
      intake = null;
    };
  }, []);

  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
