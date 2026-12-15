import type { NextConfig } from "next";

/**
 * Browser cache for files in public/ and the app favicon.
 * Fresh for a day, then usable while revalidating for a week.
 * These paths are not content-hashed, so they are not immutable.
 */
export const STATIC_ASSET_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

/**
 * Image and icon URLs only. Skips pages, /api, the image optimizer, and
 * Next's already-hashed /_next/static files (including next/font).
 */
export const STATIC_ASSET_HEADER_SOURCE =
  "/((?!_next/static|_next/image|api/).*)\\.(png|jpe?g|gif|webp|avif|svg|ico)";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Off. With it on, the first fetch after a save can serve the old shell,
  // and the first hit on an unknown public URL is 200 plus noindex. Prefetch stays on.
  partialPrefetching: false,
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  async headers() {
    return [
      {
        // Other sites may not show our pages in a frame, so they can't trick a
        // signed-in Lead into clicking Save. Nothing here is meant to be embedded.
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: STATIC_ASSET_HEADER_SOURCE,
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE_CONTROL }],
      },
    ];
  },
};

export default nextConfig;
