import type { NextConfig } from "next";
import { indexingHeaders } from "./src/lib/site-metadata";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Link previews such as Zalo's read tags only in <head>, and any app can be one.
  // This replaces the Next.js list, so it covers every client that names itself.
  htmlLimitedBots: /.*/,
  distDir: process.env.RENTAL_BUILD_DIR || ".next",
  images: {
    remotePatterns: [],
    // The authenticated product photo proxy must check visibility on each request.
    localPatterns: [
      { pathname: "/images/**", search: "" },
      { pathname: "/media/*", search: "" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          // Limited directives compatible with static Next.js hydration. Script nonces
          // require a separate rendering/deployment decision before a strict CSP.
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; object-src 'none'; form-action 'self'",
          },
        ],
      },
      ...indexingHeaders(),
    ];
  },
};

export default nextConfig;
