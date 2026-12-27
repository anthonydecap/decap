"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { isFilled } from "@prismicio/client";
import { PrismicNextImage } from "@prismicio/next";
import { type SliceComponentProps } from "@prismicio/react";
import { EnvelopeSimple, Warning } from "@phosphor-icons/react";
import clsx from "clsx";
import { FadeIn } from "@/components/FadeIn";
import { fieldClass } from "@/components/EnquiryForm";
import { resolveUrlLang } from "@/i18n";
import { localizeAppPath } from "@/lib/prismic-link";
import { Section, SectionHeader, SiteRichText, cardClass, toneFromSelect } from "@/lib/site-ui";
import { useUiCopy } from "@/lib/ui-copy";

/**
 * Free trial download behind an email address (POST /api/trial). The visitor gets a mail with a
 * download link; the installer itself lives in a private Blob store. The section has id="trial",
 * so the mail's "link expired" redirect (/software?trial=expired#trial) lands on the form.
 */

const noop = () => () => {};
function useTrialNotice(): string {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get("trial") ?? "",
    () => "",
  );
}

const SiteTrial: FC<SliceComponentProps<any>> = ({ slice }) => {
  const p = slice.primary;
  const t = useUiCopy().trial;
  const id = useId();
  const lang = (usePathname() ?? "/en").split("/").filter(Boolean)[0] ?? "en";
  const notice = useTrialNotice();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [sentTo, setSentTo] = useState("");
  const thanks = useRef<HTMLHeadingElement>(null);
  // The form is replaced by the thank-you: move focus there, so it isn't lost and is read out.
  useEffect(() => {
    if (state === "sent") thanks.current?.focus();
  }, [state]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    setState("sending");
    try {
      const res = await fetch("/api/trial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          name: String(form.get("name") ?? ""),
          news: form.get("news") === "on",
          lang,
          website: String(form.get("website") ?? ""),
        }),
      });
      if (!res.ok) throw new Error();
      setSentTo(email);
      setState("sent");
    } catch {
      setState("error");
    }
  }

  const label = "block text-sm font-semibold text-ink";
  const noticeText = notice === "expired" ? t.expired : notice === "invalid" ? t.invalid : notice === "unavailable" ? t.unavailable : "";

  return (
    <Section id="trial" tone={toneFromSelect(p.tone)}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-20">
        <div>
          <SectionHeader align="left" eyebrow={p.eyebrow} title={p.title} intro={p.intro} />
          {isFilled.richText(p.details) && (
            <FadeIn className="mt-8 max-w-[65ch] text-base leading-relaxed text-ink-muted [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
              <SiteRichText field={p.details} />
            </FadeIn>
          )}
          {isFilled.image(p.image) && (
            <FadeIn className="mt-10 overflow-hidden rounded-2xl border border-line">
              <PrismicNextImage field={p.image} className="h-auto w-full" sizes="(min-width: 1024px) 50vw, 100vw" />
            </FadeIn>
          )}
        </div>

        <FadeIn className={clsx(cardClass, "p-6 sm:p-8 lg:sticky lg:top-28")}>
          {state === "sent" ? (
            <div role="status" className="py-4">
              <EnvelopeSimple size={36} weight="light" className="text-accent" aria-hidden="true" />
              <h3 ref={thanks} tabIndex={-1} className="mt-5 text-2xl font-semibold text-ink focus:outline-none">{t.thanksTitle}</h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{t.thanksBody(sentTo)}</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5">
              {noticeText && (
                <p role="alert" className="flex gap-3 rounded-xl border border-line bg-page px-4 py-3 text-sm text-ink">
                  <Warning size={18} className="mt-0.5 flex-none text-accent" aria-hidden="true" />
                  {noticeText}
                </p>
              )}
              <div>
                <label htmlFor={`${id}-email`} className={label}>{t.email}</label>
                <input id={`${id}-email`} name="email" type="email" required autoComplete="email" spellCheck={false} className={clsx(fieldClass, "mt-2")} />
              </div>
              <div>
                <label htmlFor={`${id}-name`} className={label}>
                  {t.name} <span className="font-normal text-ink-muted">{t.optional}</span>
                </label>
                <input id={`${id}-name`} name="name" autoComplete="given-name" maxLength={60} className={clsx(fieldClass, "mt-2")} />
              </div>
              <label className="flex cursor-pointer gap-3 text-sm leading-relaxed text-ink-muted">
                <input type="checkbox" name="news" className="mt-0.5 h-5 w-5 flex-none accent-accent" />
                <span>{t.news}</span>
              </label>

              {/* Honeypot: hidden from people, filled in by bots. */}
              <div aria-hidden="true" className="hidden">
                <label>
                  Website
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>

              {state === "error" && (
                <p role="alert" className="rounded-xl border border-line bg-page px-4 py-3 text-sm text-ink">{t.error}</p>
              )}

              <button
                type="submit"
                disabled={state === "sending"}
                className="inline-flex w-full items-center justify-center rounded-full bg-accent px-8 py-3.5 text-base font-semibold whitespace-nowrap text-accent-contrast transition hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
              >
                {state === "sending" ? t.sending : p.button_label || t.submit}
              </button>
              <p className="text-xs leading-relaxed text-ink-muted">
                {t.privacy}{" "}
                <a href={localizeAppPath("/privacy-policy", resolveUrlLang(lang))} className="underline underline-offset-2 hover:text-ink">
                  {t.privacyLink}
                </a>
              </p>
            </form>
          )}
        </FadeIn>
      </div>
    </Section>
  );
};

export default SiteTrial;
