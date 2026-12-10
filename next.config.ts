import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dashboard is fully dynamic (per-request Shopify data), so cacheComponents /
  // partial prerendering wouldn't help — keep the simpler dynamic-by-default model.
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "shopify-staged-uploads.storage.googleapis.com" },
    ],
  },
};

export default nextConfig;
