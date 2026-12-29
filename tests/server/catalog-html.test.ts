import assert from "node:assert/strict";
import { afterEach, test, type TestContext } from "node:test";
import "next/dist/server/node-environment-baseline";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";
import { catalogForHtml } from "@/server/rental/storefront";

const shared = globalThis as { rentalDatabase?: unknown };
afterEach(() => delete shared.rentalDatabase);

const read = (headers: Record<string, string> = {}) =>
  workAsyncStorage.run({ route: "/products" } as never, () =>
    workUnitAsyncStorage.run(
      {
        type: "request",
        phase: "render",
        headers: new Headers(headers),
      } as never,
      () => catalogForHtml(),
    ),
  );
/** Before the migration the categories in the code are used. */
const noTable = async () => [{ ready: false }];
const row = {
  id: "internal",
  slug: "vay-do",
  name: "Váy đỏ",
  description: "Mô tả rất dài",
  category: "Dresses",
  collection: "Hè",
  occasions: ["Party"],
  price: 100000,
  rentalDays: 1,
  quantity: 3,
  visibility: "published",
  version: 1,
  images: [{ url: "/images/a.png", alt: "Váy", position: 0 }],
};

test("a page load gets the published list with card fields only", async () => {
  const queries: unknown[] = [];
  shared.rentalDatabase = {
    $queryRaw: noTable,
    product: {
      findMany: async (query: { where: unknown }) => {
        queries.push(query.where);
        return [row];
      },
    },
  };
  const card = {
    slug: "vay-do",
    name: "Váy đỏ",
    category: "Dresses",
    categoryInfo: { name: "Váy", accessory: false, position: 0 },
    collection: "Hè",
    occasions: ["Party"],
    occasionInfo: [{ id: "Party", name: "Dự tiệc", position: 2 }],
    price: 100000,
    rentalDays: 1,
    image: "/images/a.png",
    imageAlt: "Váy",
  };
  // Crawlers do not send the header.
  assert.deepEqual(await read(), [card]);
  assert.deepEqual(await read({ "sec-fetch-dest": "document" }), [card]);
  assert.deepEqual(queries, [
    { visibility: "published" },
    { visibility: "published" },
  ]);
  // The app itself asks: the browser already loads the list.
  assert.equal(await read({ "sec-fetch-dest": "empty" }), null);
  assert.equal(queries.length, 2);
});

test("without the database the page is left to the browser, within 3 seconds", async (t: TestContext) => {
  const log = t.mock.method(console, "error", () => {});
  shared.rentalDatabase = {
    $queryRaw: noTable,
    product: {
      findMany: async () => {
        throw new Error("PRIVATE host");
      },
    },
  };
  assert.equal(await read(), null);
  shared.rentalDatabase = {
    $queryRaw: noTable,
    product: { findMany: () => new Promise(() => {}) },
  };
  const started = performance.now();
  assert.equal(await read(), null);
  assert.ok(performance.now() - started < 4000);
  assert.equal(log.mock.callCount(), 2);
  assert.doesNotMatch(JSON.stringify(log.mock.calls), /PRIVATE/);
});
