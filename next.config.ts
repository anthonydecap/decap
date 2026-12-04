import type { NextConfig } from "next";
import { legacyRedirects } from "./src/lib/legacy-redirects";

const nextConfig: NextConfig = {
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
