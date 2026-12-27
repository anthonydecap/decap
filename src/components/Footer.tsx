/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { prismicLinkHref, toTranslatedPath, urlLangFromPathname, type LinkLike } from "@/lib/prismic-link";
import { Container } from "./Container";
import { Logo } from "./Logo";
import { defaultFooterSections, hiddenFromMenus } from "@/lib/site-nav";
import { openCookieSettings } from "@/lib/consent";
import { useUiCopy } from "@/lib/ui-copy";
import { PrismicNextImage } from "@prismicio/next";
import { PrismicRichText } from "@prismicio/react";
import { isFilled } from "@prismicio/client";

type FooterSection = {
  section_title: string;
  section_links: Array<{
    link_text: string;
    link_url: LinkLike;
  }>;
};

interface FooterSettings {
  /** Page uids without a translation in this language: linked to English directly. */
  untranslated?: string[];
  data?: {
    footer_sections?: FooterSection[];
    company_name?: string;
    company_address?: any;
    company_phone?: string;
    company_email?: string;
    company_vat?: string;
    copyright_text?: string;
    logo?: any;
    site_name?: string;
  };
}


function Navigation({ sections, untranslated }: { sections: FooterSection[]; untranslated?: string[] }) {
  const pathname = usePathname();
  const urlLang = urlLangFromPathname(pathname);

  return (
    <nav>
      <ul role="list" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
        {sections.map((section, sectionIndex) => (
          <li key={sectionIndex}>
            <h2 className="font-display text-sm font-semibold tracking-wider text-ink">
              {section.section_title}
            </h2>
            <ul role="list" className="mt-4 text-sm text-ink-muted">
              {section.section_links
                .filter((link) => !hiddenFromMenus(prismicLinkHref(link.link_url, "#", urlLang)))
                .map((link, linkIndex) => (
                <li key={linkIndex} className="mt-4">
                  <Link
                    href={toTranslatedPath(prismicLinkHref(link.link_url, "#", urlLang), untranslated)}
                    className="transition hover:text-ink"
                  >
                    {link.link_text}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer({
  settings,
  className,
}: {
  settings?: FooterSettings;
  /** e.g. mt-0 when wrapped in a surface that already provides spacing */
  className?: string;
}) {
  const pathname = usePathname();
  const copy = useUiCopy();
  const ui = copy.cookie;
  const footerSections = settings?.data?.footer_sections?.length
    ? settings.data.footer_sections
    : defaultFooterSections(urlLangFromPathname(pathname ?? "/"));
  const d = settings?.data;
  const companyName = d?.company_name || "Decap Herentals";
  const companyPhone = d?.company_phone || "+32 14 22 44 94";
  const companyEmail = d?.company_email || "info@decap.be";
  const companyVat = d?.company_vat || "BE 0450.352.984";
  const copyrightText = d?.copyright_text || "© Decap Herentals";
  const logo = settings?.data?.logo;
  // const siteName = settings?.data?.site_name || 'Studio'

  return (
    <footer
      className={clsx("w-full bg-page pt-24 text-ink sm:pt-32 lg:pt-40", className)}
    >
      <Container>
        <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-2">
          <Navigation sections={footerSections} untranslated={settings?.untranslated} />
          <div className="flex lg:justify-end">
            <address className="max-w-sm text-sm not-italic text-ink-muted">
              <h2 className="font-display text-sm font-semibold tracking-wider text-ink">
                {companyName}
              </h2>
              <div className="mt-4 space-y-1">
                {d?.company_address && isFilled.richText(d.company_address) ? (
                  <PrismicRichText field={d.company_address} />
                ) : (
                  <p>
                    Langepad 51C
                    <br />
                    2200 Herentals, Belgium
                  </p>
                )}
              </div>
              <p className="mt-4">
                <a href={`tel:${companyPhone.replace(/[^+\d]/g, "")}`} className="transition hover:text-ink">
                  {companyPhone}
                </a>
                <br />
                <a href={`mailto:${companyEmail}`} className="transition hover:text-ink">
                  {companyEmail}
                </a>
              </p>
              <p className="mt-4 text-ink-muted">{companyVat}</p>
            </address>
          </div>
        </div>
        <div className="mt-24 mb-20 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-t border-line pt-12">
          <Link href={`/${urlLangFromPathname(pathname ?? "/")}`} aria-label={copy.a11y.home}>
            {logo && isFilled.image(logo) ? (
              <PrismicNextImage field={logo} className="h-8 w-auto" fallbackAlt="" />
            ) : (
              <Logo className="h-6" />
            )}
          </Link>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted">
            <Link href={prismicLinkHref({ url: "/privacy-policy" }, "#", urlLangFromPathname(pathname))} className="transition hover:text-ink">
              {ui.privacy}
            </Link>
            <button type="button" onClick={openCookieSettings} className="transition hover:text-ink">
              {ui.settings}
            </button>
            {/* The year comes from the cached (ISR) render; the browser may already be in the next year. */}
            <p suppressHydrationWarning>
              {copyrightText} {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
