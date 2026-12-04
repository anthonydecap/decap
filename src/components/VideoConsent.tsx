"use client";

import { useState, type ReactNode } from "react";
import { grantConsent, openCookieSettings, useConsent } from "@/lib/consent";
import { useUiCopy } from "@/lib/ui-copy";

/** "YouTube", "Vimeo" or the provider name from Prismic's oEmbed data. */
export function videoProvider(url?: string | null, providerName?: string | null): string {
  if (/youtu\.?be/.test(url ?? "")) return "YouTube";
  if (/vimeo\.com/.test(url ?? "")) return "Vimeo";
  return providerName || "an external service";
}

/**
 * Two-click video: without consent for external videos, the play button first shows a short
 * notice; "Play video" records the consent (for every video) and starts this one.
 *
 *   const { requestPlay, notice } = useVideoConsent("YouTube", () => setActive(true));
 *   <button onClick={requestPlay}>…</button>{notice}
 */
export function useVideoConsent(provider: string, play: () => void): { requestPlay: () => void; notice: ReactNode } {
  const consent = useConsent();
  const [asking, setAsking] = useState(false);
  const t = useUiCopy().cookie;

  const requestPlay = () => (consent?.videos ? play() : setAsking(true));
  const notice = asking ? (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/75 p-6 text-center text-white backdrop-blur-sm">
      <div className="max-w-sm">
        <p className="text-sm leading-relaxed sm:text-base">{t.videoNotice(provider)}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              grantConsent({ videos: true });
              setAsking(false);
              play();
            }}
            className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200"
          >
            {t.videoPlay}
          </button>
          <button type="button" onClick={openCookieSettings} className="px-2 py-2 text-sm font-semibold underline underline-offset-4">
            {t.settings}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { requestPlay, notice };
}
