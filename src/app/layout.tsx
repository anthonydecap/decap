import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import clsx from "clsx";
import { getSiteOrigin } from "@/lib/site-url";
import { RootHtmlTheme } from "@/components/RootHtmlTheme";
import { Analytics } from "@/components/Analytics";
import { LOCALE_HTML_LANG } from "@/i18n";
import "./globals.css";

/** Mona Sans (variable: weight and width), self-hosted and preloaded; globals.css reads --font-mona-sans. */
const monaSans = localFont({
  src: "../fonts/Mona-Sans.var.woff2",
  weight: "200 900",
  style: "normal",
  display: "swap",
  variable: "--font-mona-sans",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
};

/** The frame around the rounded page sheet (bg-neutral-950). */
export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

/*
 * <html lang> from the first path segment before the page paints, so fr/nl/de pages are read in
 * their own language from the start. The root layout cannot know the locale on the server without
 * making every page dynamic; RootHtmlTheme keeps it in step on client navigation.
 */
const setLangScript = `(function(){try{var m=${JSON.stringify(LOCALE_HTML_LANG)};var s=location.pathname.split("/")[1];if(m[s])document.documentElement.lang=m[s];}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the inline script below sets lang before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={clsx(monaSans.variable, "h-full bg-neutral-950 text-base antialiased")}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: setLangScript }} />
        <link rel="preconnect" href="https://images.prismic.io" />
        <link rel="preconnect" href="https://image.mux.com" />
        <link rel="preconnect" href="https://stream.mux.com" crossOrigin="anonymous" />
      </head>
      <body className="flex min-h-full flex-col">
        <RootHtmlTheme />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
