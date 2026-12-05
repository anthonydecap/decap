import type { NextConfig } from "next";
import { legacyRedirects } from "./src/lib/legacy-redirects";

const nextConfig: NextConfig = {
  // The webshop is hidden on the production site until SHOP_PUBLIC=true (see src/lib/shop-visibility.ts).
  env: {
    SHOP_HIDDEN: process.env.VERCEL_ENV === "production" && process.env.SHOP_PUBLIC !== "true" ? "1" : "0",
    // Empty photo slots ("Photo to come") only on previews and locally (see src/lib/media-placeholders.ts).
    SHOW_MEDIA_PLACEHOLDERS: process.env.VERCEL_ENV === "production" ? "0" : "1",
  },
  // Old orchestrionix.com / decap.be URLs → new pages (see src/lib/legacy-redirects.ts).
  async redirects() {
    return legacyRedirects();
  },
  // The configurator's 3D files (pipe models, flightcase, person, studio light) are large and change only when
  // PipeCreator exports them again: fresh for an hour, then served from cache while the browser checks for a newer
  // version in the background. Without this they are revalidated on every load (max-age=0).
  async headers() {
    return [
      // Preview deployments (*.vercel.app) stay out of search engines; only production is indexed.
      ...(process.env.VERCEL_ENV === "preview"
        ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
        : []),
      {
        source: "/configurator/:path+", // files only: not the language redirect of /configurator itself
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
