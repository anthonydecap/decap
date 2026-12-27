"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { onOpenCookieSettings, readConsent, saveConsent, useConsent, type Consent } from "@/lib/consent";
import { localizeAppPath, urlLangFromPathname } from "@/lib/prismic-link";
import { useUiCopy } from "@/lib/ui-copy";

/**
 * Cookie banner and Google Analytics. The banner shows on the first visit and again from the
 * footer's "Cookie settings". Nothing from Google loads until the visitor allows statistics;
 * YouTube and Vimeo load only with "External videos" allowed (or from the notice on the video).
 *
 * Google Analytics needs NEXT_PUBLIC_GA_ID (e.g. G-XXXXXXX); without it the banner leaves the
 * statistics option out.
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/** Keeps the old import working: the footer reopens the banner through this. */
export { openCookieSettings } from "@/lib/consent";

function Toggle({ label, description, checked, disabled, onChange }: { label: string; description: string; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <label className={clsx("flex items-start justify-between gap-4 py-3", disabled ? "cursor-default" : "cursor-pointer")}>
      <span>
        <span className="block text-sm font-semibold text-neutral-950">{label}</span>
        <span className="mt-0.5 block text-sm text-neutral-600">{description}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={clsx(
          "relative mt-0.5 h-6 w-11 flex-none rounded-full transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-neutral-950",
          checked ? "bg-neutral-950" : "bg-neutral-300",
          disabled && "opacity-50",
        )}
      >
        <span className={clsx("absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
      </span>
    </label>
  );
}

export function Analytics() {
  const consent = useConsent();
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [draft, setDraft] = useState<Consent>({ statistics: false, videos: false });
  const pathname = usePathname() ?? "/";
  const t = useUiCopy().cookie;
  const dialogRef = useRef<HTMLDivElement>(null);
  /** Set when the visitor reopens the banner (footer "Cookie settings"): focus goes back there on close. */
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // First visit: ask. localStorage only exists in the browser, so this waits until mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readConsent() === null) setOpen(true);
    return onOpenCookieSettings(() => {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setDraft(readConsent() ?? { statistics: false, videos: false });
      setDetails(true);
      setOpen(true);
    });
  }, []);

  // Reopened on request: move focus into the banner so keyboard and screen reader users land on it.
  useEffect(() => {
    if (open && returnFocusRef.current) dialogRef.current?.focus();
  }, [open]);

  const choose = (v: Consent) => {
    saveConsent(v);
    setOpen(false);
    setDetails(false);
    returnFocusRef.current?.focus();
    returnFocusRef.current = null;
    // Withdrawing consent after GA loaded: stop collection now; the script is gone on next load.
    if (!v.statistics && typeof window.gtag === "function") window.gtag("consent", "update", { analytics_storage: "denied" });
  };

  return (
    <>
      {GA_ID && consent?.statistics && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('config','${GA_ID}',{anonymize_ip:true});`}
          </Script>
        </>
      )}

      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="false"
          aria-labelledby="cookie-title"
          className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-h-[85vh] max-w-lg overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-2xl outline-none sm:inset-x-auto sm:right-6 sm:bottom-6"
        >
          <h2 id="cookie-title" className="font-display text-base font-semibold">
            {t.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">
            {GA_ID ? t.textAnalytics : t.text}{" "}
            <Link
              href={localizeAppPath("/privacy-policy", urlLangFromPathname(pathname))}
              className="font-medium text-neutral-950 underline underline-offset-4"
            >
              {t.privacy}
            </Link>
          </p>

          {details && (
            <div className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
              <Toggle label={t.necessary} description={t.necessaryText} checked disabled />
              {GA_ID && (
                <Toggle label={t.statistics} description={t.statisticsText} checked={draft.statistics} onChange={(v) => setDraft({ ...draft, statistics: v })} />
              )}
              <Toggle label={t.videos} description={t.videosText} checked={draft.videos} onChange={(v) => setDraft({ ...draft, videos: v })} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => choose({ statistics: !!GA_ID, videos: true })}
              className="rounded-full bg-neutral-950 px-5 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800"
            >
              {t.acceptAll}
            </button>
            <button
              type="button"
              onClick={() => choose({ statistics: false, videos: false })}
              className="rounded-full border border-neutral-300 px-5 py-2 text-sm font-semibold text-neutral-950 transition hover:border-neutral-950"
            >
              {t.necessaryOnly}
            </button>
            {details ? (
              <button
                type="button"
                onClick={() => choose({ statistics: !!GA_ID && draft.statistics, videos: draft.videos })}
                className="rounded-full border border-neutral-300 px-5 py-2 text-sm font-semibold text-neutral-950 transition hover:border-neutral-950"
              >
                {t.save}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraft(readConsent() ?? { statistics: false, videos: false });
                  setDetails(true);
                }}
                className="px-2 py-2 text-sm font-semibold text-neutral-950 underline underline-offset-4"
              >
                {t.choose}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}
