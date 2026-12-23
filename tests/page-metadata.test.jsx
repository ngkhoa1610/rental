import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { after, test } from "node:test";
import "next/dist/server/node-environment-baseline.js";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external.js";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external.js";

// What `react-server` does for this package. The pages also need client React.
const empty = new URL("../node_modules/server-only/empty.js", import.meta.url);
registerHooks({
  resolve: (name, context, next) =>
    name === "server-only"
      ? { url: empty.href, format: "commonjs", shortCircuit: true }
      : next(name, context),
});
const origin = "https://shop.example";
const previous = process.env.APP_ORIGIN;
// Static pages read it once, when they are loaded.
process.env.APP_ORIGIN = origin;
after(() => {
  if (previous === undefined) delete process.env.APP_ORIGIN;
  else process.env.APP_ORIGIN = previous;
  delete globalThis.rentalDatabase;
});
const load = (path) => import(`../src/app/${path}.tsx`);

// `/feedback` needs webpack to load, so only its source is read here.
test("/feedback names its own address", () => {
  const page = new URL("../src/app/(store)/feedback/page.tsx", import.meta.url);
  assert.match(readFileSync(page, "utf8"), /path: "\/feedback"/);
});

for (const [path, file, description] of [
  ["/", "(store)/page", /^Khám phá trang phục và phụ kiện/],
  [
    "/products",
    "(store)/products/page",
    /^Xem trang phục và phụ kiện cho thuê tại Elmee, lọc theo dịp và tra lịch trống\.$/,
  ],
  [
    "/availability",
    "(store)/availability/page",
    /^Chọn ngày nhận và ngày trả để xem sản phẩm còn trống\. Cửa hàng xác nhận từng yêu cầu trước khi giữ đồ\.$/,
  ],
  [
    "/rental-guide",
    "(store)/rental-guide/page",
    /^Cách đo để chọn đúng size, sáu bước thuê đồ và những mốc thời gian nàng cần nhớ\.$/,
  ],
])
  test(`${path} describes itself in search results and link previews`, async () => {
    const { metadata } = await load(file);
    assert.match(metadata.title, /Elmee/);
    assert.match(metadata.description, description);
    assert.equal(metadata.alternates.canonical, origin + path);
    assert.equal(metadata.openGraph.url, origin + path);
    assert.equal(metadata.openGraph.title, metadata.title);
    assert.equal(metadata.openGraph.description, metadata.description);
    assert.equal(
      metadata.openGraph.images[0].url,
      `${origin}/images/elmee-share.jpg`,
    );
    assert.equal(metadata.robots, undefined);
  });

for (const file of [
  "cart/page",
  "wishlist/page",
  "account/layout",
  "forgot-password/page",
  "reset-password/page",
])
  test(`(store)/${file} stays out of search results`, async () => {
    const { metadata } = await load(`(store)/${file}`);
    assert.deepEqual(metadata.robots, { index: false });
    assert.equal(metadata.alternates, undefined);
    assert.equal(metadata.openGraph, undefined);
  });

test("the root layout passes no address on to private and missing pages", async () => {
  // It also loads fonts and CSS, which only the build can do.
  const { readFile } = await import("node:fs/promises");
  const layout = await readFile("src/app/layout.tsx", "utf8");
  assert.doesNotMatch(layout, /canonical|openGraph|metadataBase|robots/);
});

test("a product describes itself with its own name, text and cover", async () => {
  const cover = `/media/product/vay-do/${"a".repeat(64)}`;
  const row = {
    id: "1",
    slug: "vay-do",
    name: "Váy đỏ",
    description: "",
    category: "Dresses",
    collection: "",
    occasions: [],
    price: 350000,
    rentalDays: 3,
    quantity: 1,
    visibility: "published",
    version: 1,
    images: [{ url: cover, alt: "Váy đỏ nhìn từ trước", position: 0 }],
  };
  globalThis.rentalDatabase = {
    product: { findMany: async () => [row] },
  };
  const { generateMetadata } = await load("(store)/products/[slug]/page");
  const read = (slug) =>
    workAsyncStorage.run({ route: "/products/[slug]" }, () =>
      workUnitAsyncStorage.run({ type: "request", phase: "render" }, () =>
        generateMetadata({ params: Promise.resolve({ slug }) }),
      ),
    );
  row.description = `**Váy** lụa. ${"Dáng dài thướt tha ".repeat(12)}`;
  const product = await read("vay-do");
  assert.equal(product.title, "Váy đỏ — Elmee");
  assert.match(product.description, /^Váy lụa\. Dáng dài .*[^\s]…$/);
  assert.ok(product.description.length <= 160);
  assert.equal(product.alternates.canonical, `${origin}/products/vay-do`);
  assert.deepEqual(product.openGraph.images, [
    { url: origin + cover, alt: "Váy đỏ nhìn từ trước" },
  ]);
  assert.doesNotMatch(JSON.stringify(product), /350/);

  row.description = " ";
  row.images[0] = {
    url: "https://storage.example/x.webp",
    alt: "",
    position: 0,
  };
  const plain = await read("vay-do");
  assert.match(plain.description, /^Xem trang phục, phụ kiện/);
  assert.equal(
    plain.openGraph.images[0].url,
    `${origin}/images/elmee-share.jpg`,
  );

  assert.deepEqual(await read("khong-co"), {
    title: "Không tìm thấy sản phẩm — Elmee",
  });
});
