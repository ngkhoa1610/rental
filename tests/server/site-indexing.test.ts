import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import "next/dist/server/node-environment-baseline";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";
import sharp from "sharp";
import nextConfig from "../../next.config";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  indexingHeaders,
  publicMetadata,
  searchOrigin,
  sharedImage,
  shortDescription,
  siteDescription,
  siteOrigin,
} from "@/lib/site-metadata";

const origin = "https://shop.example";
const open = { ALLOW_SEARCH_INDEXING: "true", APP_ORIGIN: origin };
const names = [...Object.keys(open), "VERCEL_ENV", "DATABASE_URL"];
const original = names.map((name) => [name, process.env[name]] as const);
const shared = globalThis as { rentalDatabase?: unknown };

function setEnvironment(values: Record<string, string | undefined>) {
  for (const name of names)
    if (values[name] === undefined) delete process.env[name];
    else process.env[name] = values[name];
}
afterEach(() => {
  setEnvironment(Object.fromEntries(original));
  delete shared.rentalDatabase;
});

/** Calls the route as Next.js does for a request. */
const readSitemap = () =>
  workAsyncStorage.run({ route: "/sitemap.xml" } as never, () =>
    workUnitAsyncStorage.run(
      { type: "request", phase: "render" } as never,
      async () => (await sitemap()).map(({ url }) => url),
    ),
  );
const useProducts = (findMany: (query: unknown) => Promise<unknown>) => {
  shared.rentalDatabase = {
    $queryRaw: async () => [{ ready: false }],
    product: { findMany },
  };
};
const product = (slug: string, category = "Dresses") => ({
  id: slug,
  slug,
  name: "Váy thử",
  description: "",
  category,
  collection: "",
  occasions: [],
  price: 1,
  rentalDays: 3,
  quantity: 1,
  visibility: "published",
  version: 1,
  images: [{ url: "/images/a.png", alt: "", position: 0 }],
});
const fixedPages = [
  `${origin}/`,
  `${origin}/products`,
  `${origin}/availability`,
  `${origin}/rental-guide`,
  `${origin}/feedback`,
  `${origin}/policies/privacy`,
];

const closed: Record<string, Record<string, string>> = {
  "no variables": {},
  "no permission": { APP_ORIGIN: origin },
  "permission in other words": { ...open, ALLOW_SEARCH_INDEXING: "TRUE" },
  "no address": { ALLOW_SEARCH_INDEXING: "true" },
  "plain HTTP": { ...open, APP_ORIGIN: "http://shop.example" },
  "address with a slash": { ...open, APP_ORIGIN: `${origin}/` },
  "address with a path": { ...open, APP_ORIGIN: `${origin}/vi` },
  "not an address": { ...open, APP_ORIGIN: "https://" },
  "a Vercel preview": { ...open, VERCEL_ENV: "preview" },
  "Vercel development": { ...open, VERCEL_ENV: "development" },
};
for (const [name, env] of Object.entries(closed))
  test(`closed to search engines: ${name}`, async () => {
    setEnvironment(env);
    useProducts(() => assert.fail("The database must not be read"));
    assert.equal(searchOrigin(), null);
    assert.deepEqual(indexingHeaders(), [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ]);
    assert.deepEqual(robots(), { rules: { userAgent: "*", allow: "/" } });
    assert.deepEqual(await readSitemap(), []);
  });

for (const vercel of [undefined, "production"])
  test(`open to search engines with VERCEL_ENV ${vercel}`, () => {
    setEnvironment({ ...open, VERCEL_ENV: vercel });
    assert.equal(searchOrigin(), origin);
    const headers = [{ key: "X-Robots-Tag", value: "noindex" }];
    assert.deepEqual(indexingHeaders(), [
      { source: "/api/:path*", headers },
      { source: "/media/:id", headers },
      {
        source: "/_next/image",
        has: [{ type: "query", key: "url", value: "/media/.*" }],
        headers,
      },
    ]);
    assert.deepEqual(robots(), {
      rules: { userAgent: "*", allow: "/" },
      sitemap: `${origin}/sitemap.xml`,
    });
  });

test("any app that previews links gets the tags in <head>", () => {
  for (const agent of ["Zalo", "facebookexternalhit/1.1", "Mozilla/5.0"])
    assert.match(agent, nextConfig.htmlLimitedBots ?? /$^/);
});

test("the sitemap follows what customers can see right now", async (t) => {
  setEnvironment(open);
  t.mock.method(console, "error", () => {});
  let rows = [product("vay-do"), product("hong", "Unknown"), product("ao")];
  useProducts(async (query) => {
    assert.match(JSON.stringify(query), /"visibility":"published"/);
    return rows;
  });
  assert.deepEqual(await readSitemap(), [
    ...fixedPages,
    `${origin}/products/vay-do`,
    `${origin}/products/ao`,
  ]);
  rows = [product("ao")];
  assert.deepEqual(await readSitemap(), [
    ...fixedPages,
    `${origin}/products/ao`,
  ]);
});

test("the sitemap keeps the fixed pages when the database fails", async (t) => {
  setEnvironment(open);
  const log = t.mock.method(console, "error", () => {});
  // No DATABASE_URL.
  assert.deepEqual(await readSitemap(), fixedPages);
  useProducts(async () => {
    throw Object.assign(new Error("PRIVATE host"), { code: "ECONNREFUSED" });
  });
  assert.deepEqual(await readSitemap(), fixedPages);

  t.mock.timers.enable({ apis: ["setTimeout"] });
  useProducts(() => new Promise(() => {}));
  const hanging = readSitemap();
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(9000);
  assert.deepEqual(await hanging, fixedPages);

  assert.deepEqual(
    log.mock.calls
      .map(({ arguments: [line] }) => String(line))
      // Node.js warns here that timer mocks are experimental.
      .filter((line) => line.startsWith("{"))
      .map((line) => JSON.parse(line)),
    ["UNEXPECTED", "ECONNREFUSED", "DATABASE_TIMEOUT"].map((code) => ({
      event: "rental-api-failure",
      operation: "sitemap",
      stage: "database",
      code,
    })),
  );
  useProducts(async () => [product("ao")]);
  assert.equal((await readSitemap()).length, fixedPages.length + 1);
});

const page = { title: "Áo — Elmee", description: "Mô tả", path: "/products/a" };

test("a public page has its own address and picture", () => {
  assert.deepEqual(publicMetadata(page, open), {
    title: page.title,
    description: page.description,
    alternates: { canonical: `${origin}/products/a` },
    openGraph: {
      type: "website",
      siteName: "Elmee",
      locale: "vi_VN",
      title: page.title,
      description: page.description,
      url: `${origin}/products/a`,
      images: [{ ...sharedImage, url: origin + sharedImage.url }],
    },
    twitter: { card: "summary_large_image" },
  });
});

test("without a valid address no address is made up", () => {
  for (const APP_ORIGIN of [
    undefined,
    "",
    "http://localhost:3000",
    `${origin}/`,
    "shop",
  ]) {
    const env = {
      APP_ORIGIN,
      VERCEL_URL: "x.vercel.app",
      ALLOW_SEARCH_INDEXING: "true",
    };
    assert.equal(siteOrigin(env), null);
    const text = JSON.stringify(publicMetadata(page, env));
    assert.doesNotMatch(text, /https?:|localhost|vercel|canonical|images/);
    assert.match(text, /"openGraph":\{.*"title":"Áo — Elmee"/);
  }
});

test("a cover is used only when this site serves it", () => {
  const image = (url: string, alt = "Váy đỏ") => {
    const { openGraph } = publicMetadata(
      { ...page, image: { url, alt } },
      open,
    );
    return (openGraph?.images as [{ url: string; alt: string }])[0];
  };
  const photo = "/media/product/a/" + "f".repeat(64);
  assert.deepEqual(image(photo), { url: origin + photo, alt: "Váy đỏ" });
  assert.equal(image(photo, " ").alt, page.title);
  for (const raw of [
    "https://res.example/private.webp",
    "//res.example/a",
    "/\\res.example/a",
    "data:image/png;base64,AA",
    "",
  ])
    assert.deepEqual(image(raw), {
      ...sharedImage,
      url: origin + sharedImage.url,
    });
});

test("descriptions are cut between words, within 160 characters", () => {
  const words = "Váy dạ hội màu đỏ, dài tới mắt cá chân. ".repeat(8).trim();
  const short = shortDescription(words);
  assert.ok(short.length <= 160 && short.length > 140);
  assert.ok(short.endsWith("…"));
  const text = short.slice(0, -1);
  assert.ok(words.startsWith(text));
  assert.doesNotMatch(text, /[\s,.]$/);
  assert.match(words.slice(text.length), /^[\s,.]/);

  assert.equal(shortDescription("a".repeat(160)), "a".repeat(160));
  assert.equal(shortDescription("a".repeat(161)), "a".repeat(159) + "…");
  assert.equal(shortDescription("a".repeat(159) + " b"), "a".repeat(159) + "…");
  assert.ok(shortDescription("👗".repeat(90)).isWellFormed());
  assert.equal(shortDescription("  Váy\n\nđỏ "), "Váy đỏ");
  assert.equal(shortDescription(" \n "), siteDescription);
});

test("the shared picture has the size link previews expect", async () => {
  const file = "public" + sharedImage.url;
  const { width, height, size } = await sharp(file)
    .toBuffer({ resolveWithObject: true })
    .then(async ({ info }) => ({
      ...info,
      size: (await (await import("node:fs/promises")).stat(file)).size,
    }));
  assert.deepEqual([width, height], [sharedImage.width, sharedImage.height]);
  assert.ok(size <= 300 * 1024, `${size} bytes`);
});
