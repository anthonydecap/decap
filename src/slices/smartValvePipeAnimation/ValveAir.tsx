"use client";

import { useEffect, useRef } from "react";

/*
 * Air being drawn into the smARTvalve: small specks of light that come from below and from the
 * sides and are pulled into the valve's inlet, on a canvas that sits BEHIND the pipe image (so
 * they disappear behind the valve as they go in). The air goes through the valve to the pipe:
 * the further the valve is open (`power`, the same value that drives the jet), the more specks
 * and the faster they move. Closed valve: no new specks, the last ones drift and fade.
 * Only runs while `active` and the tab is visible. Reduced motion: nothing is drawn.
 */

type Speck = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  warm: number;
};

/** Where the air goes in, as a fraction of the canvas (the underside of the valve). */
const INLET = { x: 0.5, y: 0.5 };
const MAX_SPECKS = 90;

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
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const specks: Speck[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let owed = 0; // specks still to be born (a fraction carries over between frames)

    const measure = () => {
      const box = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const tick = (now: number) => {
      frame = 0;
      if (!activeRef.current || document.hidden) return;
      const dt = Math.min(Math.max(0, (now - last) / 1000), 1 / 30);
      last = now;
      const raw = powerRef.current();
      const open = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 1.4) : 0;
      const ix = INLET.x * width;
      const iy = INLET.y * height;
      const reach = Math.min(width * 0.5, height * 0.5);

      // New specks: on an arc below and beside the inlet, at rest.
      owed += open * 55 * dt;
      while (owed >= 1 && specks.length < MAX_SPECKS) {
        owed -= 1;
        const angle = Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25; // around straight down
        const distance = reach * (0.45 + Math.random() * 0.55);
        specks.push({
          x: ix + Math.cos(angle) * distance,
          y: iy + Math.sin(angle) * distance,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          age: 0,
          life: 0.9 + Math.random() * 0.9,
          size: 0.6 + Math.random() * 1.1,
          warm: Math.random(),
        });
      }
      if (owed > 2) owed = 2;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      for (let i = specks.length - 1; i >= 0; i--) {
        const s = specks[i];
        s.age += dt;
        const dx = ix - s.x;
        const dy = iy - s.y;
        const distance = Math.hypot(dx, dy) || 1;
        // Pulled towards the inlet, harder as the valve opens and as it gets close; a little
        // swirl so the paths curve in instead of running straight.
        const pull =
          (60 + 520 * open) *
          (0.35 + 0.65 * (1 - Math.min(1, distance / reach)));
        s.vx += ((dx / distance) * pull + (-dy / distance) * pull * 0.22) * dt;
        s.vy += ((dy / distance) * pull + (dx / distance) * pull * 0.22) * dt;
        const drag = Math.exp(-2.2 * dt);
        s.vx *= drag;
        s.vy *= drag;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.age > s.life || distance < 5) {
          specks.splice(i, 1);
          continue;
        }
        // Fades in at birth, out at the end of its life and as it reaches the inlet.
        const alpha =
          Math.min(1, s.age / 0.2) *
          Math.min(1, (s.life - s.age) / 0.3) *
          Math.min(1, distance / (reach * 0.22)) *
          0.85;
        const speed = Math.hypot(s.vx, s.vy);
        // A short streak along its path: faster air draws longer lines.
        const tail = Math.min(14, speed * 0.035);
        ctx.strokeStyle = `rgba(255, ${Math.round(170 + 60 * s.warm)}, ${Math.round(110 + 90 * s.warm)}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = s.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(
          s.x - (s.vx / (speed || 1)) * tail,
          s.y - (s.vy / (speed || 1)) * tail,
        );
        ctx.stroke();
      }
      frame = requestAnimationFrame(tick);
    };

    wake.current = () => {
      if (frame || !activeRef.current || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(canvas);
    measure();
    const onVisibility = () => wake.current();
    document.addEventListener("visibilitychange", onVisibility);
    wake.current();

    return () => {
      cancelAnimationFrame(frame);
      frame = 0;
      wake.current = () => {};
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
