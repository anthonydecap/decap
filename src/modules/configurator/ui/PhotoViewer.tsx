"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";

/**
 * Photo-realistic turntable: the API renders the configuration (PipeRender) from 24 angles around the chest (15°
 * steps); dragging turns the organ through those photos, the wheel zooms into the current one. The geometry never
 * leaves the server. The front view (angle 0) is the "main" photo and is rendered first; the other angles are
 * fetched progressively, nearest first, so turning gets smoother while you look.
 */

const STEP = 15;
const N = 360 / STEP;

export function PhotoViewer({ photoUrl }: { photoUrl: string }) {
  // photoUrl = /api/configurator/photo/<id>?v=..; angle urls = same with &a=<deg>
  const urlFor = useCallback((deg: number) => (deg === 0 ? photoUrl : `${photoUrl}&a=${deg}`), [photoUrl]);
  const [angleIdx, setAngleIdx] = useState(0);
  const [ready, setReady] = useState<boolean[]>(() => Array<boolean>(N).fill(false));
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; idx: number; panX: number; panY: number; moved: boolean } | null>(null);
  const queue = useRef<number[]>([]);
  const loading = useRef<Set<number>>(new Set());
  const box = useRef<HTMLDivElement>(null);

  // (a new configuration remounts this component: the parent gives it key={photoUrl})

  // progressive prefetch: the current angle first, then its neighbours outward; two at a time (the API renders one at a time).
  // The loader is a plain function inside the effect (it calls itself when an image arrives); the queue and the in-flight set
  // are refs, so loaders started by an earlier run of the effect keep working on the newest queue.
  useEffect(() => {
    function pump() {
      if (loading.current.size >= 2) return;
      let next = queue.current.shift();
      while (next !== undefined && loading.current.has(next)) next = queue.current.shift();
      if (next === undefined) return;
      const idx = next;
      loading.current.add(idx);
      const img = new Image();
      img.onload = () => {
        loading.current.delete(idx);
        setReady((r) => {
          if (r[idx]) return r;
          const c = [...r];
          c[idx] = true;
          return c;
        });
        pump();
      };
      img.onerror = () => {
        loading.current.delete(idx);
        if (idx === 0) setFailed(true);
        pump();
      };
      img.src = urlFor(idx * STEP);
    }
    // order: current, ±1, ±2, ... ; skip what is ready or loading
    const order: number[] = [];
    for (let d = 0; d <= N / 2; d++) {
      const a = (angleIdx + d) % N;
      const b = (angleIdx - d + N) % N;
      order.push(a);
      if (b !== a) order.push(b);
    }
    queue.current = order.filter((i) => !ready[i] && !loading.current.has(i));
    pump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [angleIdx, photoUrl]);

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, idx: angleIdx, panX: pan.x, panY: pan.y, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (zoom > 1.01) {
      setPan({ x: d.panX + dx, y: d.panY + dy });
    } else {
      const width = box.current?.clientWidth ?? 800;
      const steps = Math.round((-dx / width) * N); // a full drag across = one turn; to the left = organ turns left
      setAngleIdx(((d.idx + steps) % N + N) % N);
    }
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    const z = Math.min(4, Math.max(1, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    if (z <= 1.01) setPan({ x: 0, y: 0 });
    setZoom(z);
  }

  const deg = angleIdx * STEP;
  // show the current angle if ready, else the nearest ready one (keeps the picture while turning fast)
  let showIdx = angleIdx;
  if (!ready[showIdx]) {
    for (let d = 1; d <= N / 2; d++) {
      if (ready[(angleIdx + d) % N]) {
        showIdx = (angleIdx + d) % N;
        break;
      }
      if (ready[(angleIdx - d + N) % N]) {
        showIdx = (angleIdx - d + N) % N;
        break;
      }
    }
  }
  const anyReady = ready.some(Boolean);
  const loadedCount = ready.filter(Boolean).length;

  return (
    <div
      ref={box}
      className={clsx("relative aspect-[16/10] w-full touch-none overflow-hidden rounded-2xl bg-neutral-900 select-none", zoom > 1.01 ? "cursor-move" : "cursor-ew-resize")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onDoubleClick={() => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }}
    >
      {anyReady && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlFor(showIdx * STEP)}
          alt="Photo-realistic render of your chest"
          draggable={false}
          className="h-full w-full object-cover"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "center center" }}
        />
      )}
      {!anyReady && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
          {failed ? "The photo could not be rendered right now; use the 3D view." : "Rendering your photo… (a few seconds)"}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white/50">
        <span>
          {deg}° {ready[angleIdx] ? "" : anyReady ? "· rendering this angle…" : ""}
        </span>
        <span>
          drag to turn · scroll to zoom · double-click to reset{loadedCount < N ? ` · ${loadedCount}/${N} views` : ""}
        </span>
      </div>
    </div>
  );
}
