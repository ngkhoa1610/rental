import type { Metadata } from "next";

/**
 * What search engines and link previews may know about the site. Pure rules: the
 * environment is an argument, and a missing or wrong value never throws.
 * `next.config.ts` imports this file, so it must not import with the `@/` alias.
 */
type Environment = Readonly<Record<string, string | undefined>>;

/** The site address, only when it is an exact HTTPS origin. Never guessed. */
export function siteOrigin(env: Environment = process.env): string | null {
  const value = env.APP_ORIGIN ?? "";
  if (!value.startsWith("https://") || !URL.canParse(value)) return null;
  return new URL(value).origin === value ? value : null;
}

/** The address search engines may use, or null while the site is closed to them. */
export function searchOrigin(env: Environment = process.env): string | null {
  const isPreview = Boolean(env.VERCEL_ENV) && env.VERCEL_ENV !== "production";
  return env.ALLOW_SEARCH_INDEXING === "true" && !isPreview
    ? siteOrigin(env)
    : null;
}

const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];

/** Rules for `headers()`. Private pages say it in their own metadata instead. */
export function indexingHeaders(env: Environment = process.env) {
  if (!searchOrigin(env)) return [{ source: "/:path*", headers: noindex }];
  return [
    { source: "/api/:path*", headers: noindex },
    // Photos sent by customers. Product photos have a longer path.
    { source: "/media/:id", headers: noindex },
    {
      source: "/_next/image",
      has: [{ type: "query" as const, key: "url", value: "/media/.*" }],
      headers: noindex,
    },
  ];
}

export const publicPaths = [
  "/",
  "/products",
  "/availability",
  "/rental-guide",
  "/feedback",
  "/policies/privacy",
] as const;

export const productPath = (slug: string) =>
  `/products/${encodeURIComponent(slug)}`;

export const privatePage = { index: false } satisfies Metadata["robots"];

export const siteDescription =
  "Xem trang phục, phụ kiện, tra lịch trống và gửi yêu cầu thuê.";

export const sharedImage = {
  url: "/images/elmee-share.jpg",
  width: 1200,
  height: 630,
  alt: "Elmee — Thuê trang phục và phụ kiện",
};

/** At most 160 characters, cut between words. */
export function shortDescription(text: string, limit = 160): string {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words) return siteDescription;
  if (words.length <= limit) return words;
  const start = words.slice(0, limit - 1);
  const cut = words[limit - 1] === " " ? start : start.replace(/ [^ ]*$/, "");
  // A single word that is too long may end in half of a character.
  return cut.replace(/[\s,.;:–—-]+$|[\uD800-\uDBFF]$/, "") + "…";
}

/**
 * Metadata of one public page. Next.js replaces `openGraph` as a whole, so every
 * page gets all of it from here. Without a site address there is no canonical
 * and no image, because Next.js would fill in localhost or a Vercel address.
 */
export function publicMetadata(
  page: {
    title: string;
    description: string;
    path: string;
    image?: { url: string; alt: string };
  },
  env: Environment = process.env,
): Metadata {
  const { title, description, path } = page;
  const origin = siteOrigin(env);
  // A cover can also be the raw address of the photo storage.
  const cover = page.image && /^\/[^/\\]/.test(page.image.url) && page.image;
  const image = cover || sharedImage;
  const url = origin && origin + path;
  return {
    title,
    description,
    ...(url && { alternates: { canonical: url } }),
    openGraph: {
      type: "website",
      siteName: "Elmee",
      locale: "vi_VN",
      title,
      description,
      ...(url && {
        url,
        images: [
          {
            ...image,
            url: origin + image.url,
            alt: image.alt.trim() || title,
          },
        ],
      }),
    },
    twitter: { card: url ? "summary_large_image" : "summary" },
  };
}
