import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/site-url";
import { RootHtmlTheme } from "@/components/RootHtmlTheme";
import { Analytics } from "@/components/Analytics";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  icons: {
    // /favicon.ico (src/app/favicon.ico: 16, 32, 48 px) is added by Next.js itself
    icon: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
    // iOS home screen: the mark on white (iOS shows a transparent icon on black)
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full text-base antialiased">
      <body className="flex min-h-full flex-col">
        <RootHtmlTheme />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
