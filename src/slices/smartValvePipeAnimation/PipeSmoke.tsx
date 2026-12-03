"use client";

import { useEffect, useRef } from "react";
import { createSmoke, type Smoke } from "./smoke";

/*
 * The canvas with the live smoke (see smoke.ts for the simulation itself).
 *
 * `mouth` is an element laid exactly over the mouth of the pipe; the jet comes out there. Its
 * source sits just under the lower edge of that element, behind the lower lip (the image on top),
 * so the smoke appears from inside the pipe. `power` is asked on every step how far the valve is
 * open right now (0 closed, 1 fully open, more is possible): the jet follows it. The simulation
 * only runs while `active` (the slice is on screen) and the tab is visible. Reduced motion: a
 * fully open jet is run ahead once, unseen, and shown as one still image.
 */
export function PipeSmoke({
  mouth,
  power,
  active,
  className,
}: {
  mouth: React.RefObject<HTMLElement | null>;
  power: () => number;
  active: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const powerRef = useRef(power);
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
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let smoke: Smoke | null = createSmoke(canvas);
    if (!smoke) return;

    let frame = 0;
    let last = 0;
    let ahead = 0; // reduced motion: steps already run ahead for the still image

    /** Size of the canvas on the page, and where the mouth is inside it. */
    const measure = () => {
      if (!smoke) return;
      const box = canvas.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) return;
      smoke.resize(box.width, box.height, window.devicePixelRatio || 1);
      const slot = mouth.current?.getBoundingClientRect();
      if (slot) {
        smoke.setEmitter({
          x: (slot.left + slot.width / 2 - box.left) / box.width,
          // A little under the mouth, hidden behind the lower lip.
          y: 1 - (slot.bottom + slot.height * 0.3 - box.top) / box.height,
          halfWidth: (slot.width * 0.42) / box.height,
        });
      }
      ahead = 0;
      wake.current();
    };

    const tick = (now: number) => {
      frame = 0;
      if (!smoke || !activeRef.current || document.hidden) return;

      if (still) {
        // Run two seconds of a fully open jet ahead, spread over a few frames so the page
        // doesn't stall, then show that one image and stop.
        if (ahead < 120) {
          for (let i = 0; i < 40; i++) smoke.step(1 / 60, 1);
          ahead += 40;
          frame = requestAnimationFrame(tick);
          return;
        }
        smoke.draw();
        return;
      }

      const elapsed = (now - last) / 1000;
      // At most ~60 steps a second (a 120 Hz screen skips every other frame), and never a big
      // jump after a pause.
      if (elapsed >= 1 / 70) {
        last = now;
        smoke.step(Math.min(elapsed, 1 / 30), powerRef.current());
        smoke.draw();
      }
      frame = requestAnimationFrame(tick);
    };

    wake.current = () => {
      if (frame || !smoke || !activeRef.current || document.hidden) return;
      last = performance.now() - 1000 / 60;
      frame = requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(canvas);
    measure();

    const onVisibility = () => wake.current();
    document.addEventListener("visibilitychange", onVisibility);

    // A lost graphics context (driver reset, too many contexts): stop, and start over when it is back.
    const onLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      smoke = null;
    };
    const onRestored = () => {
      smoke = createSmoke(canvas);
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
      smoke?.dispose();
      smoke = null;
    };
  }, [mouth]);

  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
