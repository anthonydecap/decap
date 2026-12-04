"use client";

import { useEffect, useRef } from "react";

/*
 * Air being drawn into the smARTvalve, made visible the same way as the jet at the top: as
 * smoke. Soft, pale wisps come from below and from the sides and whirl into the valve's inlet,
 * on a canvas that sits BEHIND the pipe image (so they disappear behind the valve as they go
 * in). The air goes through the valve to the pipe: the further the valve is open (`power`, the
 * same value that drives the jet), the more wisps and the faster they move. Closed valve: no
 * new wisps, the last ones drift and fade.
 * Only runs while `active` and the tab is visible. Reduced motion: nothing is drawn.
 */

type Wisp = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  /** Radius of the puff, in CSS pixels. */
  size: number;
  /** How dense this puff is (0-1). */
  density: number;
};

/** Where the air goes in, as a fraction of the canvas (the underside of the valve). */
const INLET = { x: 0.5, y: 0.5 };
const MAX_WISPS = 280;

/** One soft puff of smoke: the pale, cool white of the jet, fading to nothing at its edge. */
function puffSprite(): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext("2d");
  if (ctx) {
    const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(244, 246, 250, 1)");
    fade.addColorStop(0.35, "rgba(214, 222, 236, 0.55)");
    fade.addColorStop(1, "rgba(190, 202, 224, 0)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
  }
  return sprite;
}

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

    const sprite = puffSprite();
    const wisps: Wisp[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let owed = 0; // wisps still to be born (a fraction carries over between frames)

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

      // New wisps: on an arc below and beside the inlet, nearly at rest.
      owed += open * 180 * dt;
      while (owed >= 1 && wisps.length < MAX_WISPS) {
        owed -= 1;
        const angle = Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25; // around straight down
        const distance = reach * (0.45 + Math.random() * 0.55);
        wisps.push({
          x: ix + Math.cos(angle) * distance,
          y: iy + Math.sin(angle) * distance,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          age: 0,
          life: 0.9 + Math.random() * 0.9,
          size: reach * (0.035 + Math.random() * 0.075),
          density: 0.35 + Math.random() * 0.65,
        });
      }
      if (owed > 2) owed = 2;

      ctx.clearRect(0, 0, width, height);
      for (let i = wisps.length - 1; i >= 0; i--) {
        const w = wisps[i];
        w.age += dt;
        const dx = ix - w.x;
        const dy = iy - w.y;
        const distance = Math.hypot(dx, dy) || 1;
        // Pulled towards the inlet, harder as the valve opens and as it gets close; with a swirl,
        // so the air whirls in instead of running straight.
        const pull =
          (60 + 520 * open) *
          (0.35 + 0.65 * (1 - Math.min(1, distance / reach)));
        w.vx += ((dx / distance) * pull + (-dy / distance) * pull * 0.22) * dt;
        w.vy += ((dy / distance) * pull + (dx / distance) * pull * 0.22) * dt;
        const drag = Math.exp(-2.2 * dt);
        w.vx *= drag;
        w.vy *= drag;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        if (w.age > w.life || distance < 5) {
          wisps.splice(i, 1);
          continue;
        }
        // Fades in at birth, out at the end of its life and as it reaches the inlet.
        const fade =
          Math.min(1, w.age / 0.25) *
          Math.min(1, (w.life - w.age) / 0.35) *
          Math.min(1, distance / (reach * 0.2));
        const speed = Math.hypot(w.vx, w.vy);
        // Smoke in fast air is drawn out along its path, and thins as it narrows into the inlet.
        const stretch = 1 + Math.min(2.2, speed * 0.012);
        const radius = w.size * (0.45 + 0.55 * Math.min(1, distance / reach));
        ctx.globalAlpha = 0.17 * w.density * fade;
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(Math.atan2(w.vy, w.vx));
        ctx.scale(stretch, 1);
        ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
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
