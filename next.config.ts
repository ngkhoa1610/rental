import type { NextConfig } from "next";
import { indexingHeaders } from "./src/lib/site-metadata";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Link previews such as Zalo's read tags only in <head>, and any app can be one.
  // This replaces the Next.js list, so it covers every client that names itself.
  htmlLimitedBots: /.*/,
  distDir: process.env.RENTAL_BUILD_DIR || ".next",
  // Set only by deploy/Dockerfile: the server image holds just the files it uses.
  output: process.env.RENTAL_STANDALONE === "true" ? "standalone" : undefined,
  images: {
    // Never add /media: access to those photos is checked on each request, and the
    // optimizer would keep handing out its own copy after a photo is taken down.
    localPatterns: [{ pathname: "/images/**", search: "" }],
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
            value:
              "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'",
          },
          // For browsers that do not know frame-ancestors: no other site may show a
          // page in a hidden frame and trick somebody into clicking in it.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      ...indexingHeaders(),
    ];
  },
};

export default nextConfig;
