"use client";

import { useEffect, useState } from "react";

const SIZE = 24;

/** A JPEG cannot be transparent, so it is a photo without looking. */
const isJpeg = (url: string) => /\.jpe?g(?:\?|$)/i.test(url);

/** Transparent along most of its border = a product cut out on transparency; a photo is not. */
function isTransparentAround(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  let edge = 0;
  let clear = 0;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) {
        edge++;
        if (data[(y * SIZE + x) * 4 + 3] < 200) clear++;
      }
  return clear / edge > 0.4;
}

/**
 * Tells cut-outs from photos, on a tiny copy of each image, so a cut-out is never cropped or framed as a photo,
 * whatever its settings say. Returns a lookup: true, false, or undefined while it is not known yet.
 */
export function useCutouts(urls: string[]) {
  const [known, setKnown] = useState<Record<string, boolean>>({});
  const key = urls.filter((url) => !isJpeg(url)).join("\n");

  useEffect(() => {
    let cancelled = false;
    for (const url of key ? key.split("\n") : []) {
      const tiny = new URL(url);
      for (const [k, v] of Object.entries({ w: SIZE, h: SIZE, fit: "scale", fm: "png" })) tiny.searchParams.set(k, String(v));
      const img = new Image();
      img.crossOrigin = "anonymous";
      const done = (cutout: boolean) => {
        if (!cancelled) setKnown((m) => ({ ...m, [url]: cutout }));
      };
      img.onload = () => {
        try {
          done(isTransparentAround(img));
        } catch {
          done(false);
        }
      };
      img.src = tiny.href;
    }
    return () => {
      cancelled = true;
    };
  }, [key]);

  return (url?: string | null): boolean | undefined => (!url || isJpeg(url) ? false : known[url]);
}
