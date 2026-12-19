/** YouTube video id (watch, youtu.be, embed, shorts and live links), or null. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url || !/youtu\.?be/.test(url)) return null;
  return url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)?.[1] ?? null;
}

/** Start time in seconds from a YouTube link: t=40, t=40s, t=1m20s or start=40. */
function startSeconds(url: string): number {
  const raw = url.match(/[?&#](?:t|start)=([\dhms]+)/)?.[1];
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const part = (unit: string) => Number(raw.match(new RegExp(`(\\d+)${unit}`))?.[1] ?? 0);
  return part("h") * 3600 + part("m") * 60 + part("s");
}

/**
 * Privacy-friendly autoplaying player URL for YouTube or Vimeo, or null for other providers.
 * `startAt` (seconds) wins over a start time in the link.
 */
export function playerUrl(embedUrl: string, startAt?: number): string | null {
  const yt = youtubeId(embedUrl);
  if (yt) {
    const start = startAt ?? startSeconds(embedUrl);
    return `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0${start ? `&start=${start}` : ""}`;
  }
  const vimeo = embedUrl.match(/vimeo\.com\/(?:.*\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1${startAt ? `#t=${startAt}s` : ""}`;
  return null;
}

/** True for YouTube Shorts links: those are upright (9:16) videos. */
export const isShortsUrl = (url: string | null | undefined) => !!url && /youtube\.com\/shorts\//.test(url);

/** "2:30", "1:02:30" or "150" → seconds; null when it is not a time. */
export function parseTimecode(value: string | null | undefined): number | null {
  const m = value?.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$|^(\d+)$/);
  if (!m) return null;
  if (m[4]) return Number(m[4]);
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}
