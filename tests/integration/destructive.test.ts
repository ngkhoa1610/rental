/**
 * Tries to destroy or corrupt data through the HTTP boundary: SQL injection in every
 * search and filter, stored content that could run as code, stock and money made
 * negative or overflowed, and an idempotency key reused for different data. The whole
 * database is captured before and must be unchanged after every refused attempt.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { handleRentalRequest } from "../../src/server/http/handler";
import { storedRole } from "../../src/server/auth/policy";
import { hashSessionToken, tokenCookie } from "../../src/server/http/security";

const url = process.env.RENTAL_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Run npm run test:integration; this suite never uses a production DB.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});
const origin = process.env.APP_ORIGIN ?? "";

/** Payloads that try to break out of a query, a value, or an object. */
const payloads = [
  'x\'; DROP TABLE "User" CASCADE; --',
  "x') OR '1'='1",
  'x\'; UPDATE "Product" SET quantity=0; --',
  "100%' OR quantity > '0",
  "\\'; SELECT pg_sleep(5); --",
  "__proto__",
  "constructor",
  "0 OR 1=1",
  '\' UNION SELECT * FROM "Session" --',
  "\u0000",
  "ä'\u0300; --",
];

let admin: { token: string; csrf: string };
let customer: { token: string; csrf: string };

async function signIn(id: string, scope: "customer" | "admin") {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      userId: id,
      scope,
      sessionToken: hashSessionToken(token),
      expires: new Date(Date.now() + 3_600_000),
    },
  });
  const path = scope === "admin" ? ["admin", "session"] : ["session"];
  const reply = await handleRentalRequest(
    new Request(`${origin}/api/v1/${path.join("/")}`, {
      headers: { cookie: `${tokenCookie(scope)}=${token}` },
    }),
    path,
    db,
  );
  return { token, csrf: (await reply.json()).data.csrfToken };
}

async function call(
  method: "GET" | "POST" | "PATCH",
  path: string,
  who: { token: string; csrf: string },
  scope: "customer" | "admin",
  body?: unknown,
) {
  await db.rateLimitBucket.deleteMany();
  const headers: Record<string, string> = {
    cookie: `${tokenCookie(scope)}=${who.token}`,
  };
  if (method !== "GET") {
    headers.origin = origin;
    headers["content-type"] = "application/json";
    headers["x-csrf-token"] = who.csrf;
  }
  const response = await handleRentalRequest(
    new Request(`${origin}/api/v1${path}`, {
      method,
      headers,
      ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }),
    }),
    path.slice(1).split("?")[0].split("/"),
    db,
  );
  return { status: response.status, text: await response.text() };
}

/** Everything that matters, so any silent change anywhere is caught. */
async function snapshot() {
  return JSON.stringify([
    await db.user.findMany({ orderBy: { id: "asc" } }),
    await db.product.findMany({
      orderBy: { id: "asc" },
      include: { images: true },
    }),
    await db.staffProfile.findMany({ orderBy: { userId: "asc" } }),
    await db.rentalOrder.findMany({
      orderBy: { id: "asc" },
      include: { lines: true },
    }),
    await db.rentalQuote.findMany({ orderBy: { id: "asc" } }),
    await db.inventoryBlock.findMany({ orderBy: { id: "asc" } }),
    await db.customerReview.findMany({ orderBy: { id: "asc" } }),
    await db.session.count(),
  ]);
}

before(async () => {
  for (const id of ["dev-admin", "dev-cust"])
    await db.user.create({
      data: { id, name: id, phone: "0900000000", email: `${id}@test.invalid` },
    });
  // One Admin per shop: become Admin only if a sibling suite has not already.
  const hasAdmin = await db.staffProfile.findFirst({
    where: { isOwner: true, active: true },
  });
  await db.staffProfile.create({
    data: { userId: "dev-admin", ...storedRole(hasAdmin ? "staff" : "admin") },
  });
  await db.product.create({
    data: {
      id: "dev-product",
      slug: "dev-product",
      name: "Dev product",
      description: "Fixture",
      category: "Dresses",
      collection: "Tests",
      price: 100000,
      rentalDays: 1,
      quantity: 3,
      // Draft, so it never enters the public catalogue other suites read.
      visibility: "draft",
      images: {
        create: { url: "/images/sakura-muse-dress.png", alt: "x", position: 0 },
      },
    },
  });
  admin = await signIn("dev-admin", "admin");
  customer = await signIn("dev-cust", "customer");
});
after(async () => {
  // Audit rows are append-only and reference the users, so those stay as harmless
  // residue; remove only what a sibling suite could trip over.
  await db.inventoryBlock.deleteMany({ where: { productId: "dev-product" } });
  await db.idempotencyRecord.deleteMany({
    where: { actorId: { startsWith: "dev-" } },
  });
  await db.$disconnect();
});

test("SQL-injection payloads in every search and filter change nothing and never fail", async () => {
  const before = await snapshot();
  const reads: [string, (p: string) => string][] = [
    ["/admin/orders", (p) => `/admin/orders?query=${encodeURIComponent(p)}`],
    [
      "/admin/orders dates",
      (p) =>
        `/admin/orders?from=${encodeURIComponent(p)}&to=${encodeURIComponent(p)}&dateKind=${encodeURIComponent(p)}`,
    ],
    [
      "/admin/orders status",
      (p) =>
        `/admin/orders?status=${encodeURIComponent(p)}&queue=${encodeURIComponent(p)}`,
    ],
    [
      "/admin/customers",
      (p) =>
        `/admin/customers?query=${encodeURIComponent(p)}&page=${encodeURIComponent(p)}`,
    ],
    [
      "/admin/reviews",
      (p) => `/admin/reviews?moderation=${encodeURIComponent(p)}`,
    ],
    ["/admin/activity", (p) => `/admin/activity?kind=${encodeURIComponent(p)}`],
    [
      "/admin/availability/stock",
      (p) =>
        `/admin/availability/stock?month=${encodeURIComponent(p)}&productSlug=${encodeURIComponent(p)}`,
    ],
    [
      "/products",
      (p) =>
        `/products?query=${encodeURIComponent(p)}&category=${encodeURIComponent(p)}&sort=${encodeURIComponent(p)}`,
    ],
    [
      "/products/detail",
      (p) => `/products/detail?slug=${encodeURIComponent(p)}`,
    ],
    [
      "/availability/calendar",
      (p) =>
        `/availability/calendar?productSlug=${encodeURIComponent(p)}&month=${encodeURIComponent(p)}`,
    ],
  ];
  const failures: string[] = [];
  for (const payload of payloads)
    for (const [label, make] of reads) {
      const scope = label.startsWith("/admin") ? "admin" : "customer";
      const { status } = await call(
        "GET",
        make(payload),
        scope === "admin" ? admin : customer,
        scope,
      );
      if (status >= 500)
        failures.push(`${label} <- ${JSON.stringify(payload)}: ${status}`);
    }
  assert.deepEqual(failures, []);
  assert.equal(await snapshot(), before);
  // The tables an injection would have dropped or emptied are still here.
  assert.equal(await db.user.count({ where: { id: "dev-cust" } }), 1);
  assert.equal(
    (await db.product.findUniqueOrThrow({ where: { id: "dev-product" } }))
      .quantity,
    3,
  );
});

test("stored description and review text are kept as data, not run as markup or SQL", async () => {
  const before = await snapshot();
  const hostile = '<script>alert(1)</script>\'; DROP TABLE "Product"; -- **x**';
  const save = await call("POST", "/admin/products/save", admin, "admin", {
    idempotencyKey: crypto.randomUUID(),
    product: {
      slug: "dev-product",
      version: 1,
      name: hostile,
      description: hostile,
      category: "Dresses",
      collection: "Tests",
      occasions: [],
      price: 100000,
      rentalDays: 1,
      quantity: 3,
      visibility: "draft",
      image: "/images/sakura-muse-dress.png",
      imageAlt: "x",
    },
  });
  assert.equal(save.status, 200, save.text);
  const stored = await db.product.findUniqueOrThrow({
    where: { id: "dev-product" },
  });
  assert.equal(stored.description, hostile); // stored verbatim, nothing executed
  assert.equal(await db.product.count({ where: { id: "dev-product" } }), 1); // row still there
  // Put the fixture back so the snapshot comparison in later tests holds.
  await db.product.update({
    where: { id: "dev-product" },
    data: {
      name: "Dev product",
      description: "Fixture",
      visibility: "published",
      version: 1,
    },
  });
  assert.notEqual(await snapshot(), before); // version moved; proves the write happened
});

test("stock and money cannot be driven negative or overflowed through the API", async () => {
  const before = await snapshot();
  const failures: string[] = [];
  const bad = [-1, 0, 1.5, 2147483648, 1e309, Number.NaN, "5", "1e9"];
  for (const quantity of bad) {
    const { status } = await call(
      "POST",
      "/availability/quotes",
      customer,
      "customer",
      {
        pickupDate: "2031-03-01",
        returnDate: "2031-03-02",
        items: [{ productSlug: "dev-product", quantity }],
      },
    );
    if (status < 400 || status >= 500)
      failures.push(`quote quantity ${quantity}: ${status}`);
  }
  for (const quantity of [-1, 0, 2147483648, 1e309]) {
    const { status } = await call(
      "POST",
      "/admin/availability/save",
      admin,
      "admin",
      {
        idempotencyKey: crypto.randomUUID(),
        block: {
          id: "",
          productSlug: "dev-product",
          version: 0,
          pickupDate: "2031-03-01",
          returnDate: "2031-03-02",
          quantity,
          reason: "x",
        },
      },
    );
    if (status < 400 || status >= 500)
      failures.push(`block quantity ${quantity}: ${status}`);
  }
  assert.deepEqual(failures, []);
  assert.equal(
    await db.inventoryBlock.count({ where: { productId: "dev-product" } }),
    0,
  );
  assert.equal(await snapshot(), before);
});

test("an idempotency key cannot be reused for different data", async () => {
  const idempotencyKey = crypto.randomUUID();
  const body = (reason: string) => ({
    idempotencyKey,
    block: {
      id: "",
      productSlug: "dev-product",
      version: 0,
      pickupDate: "2031-05-01",
      returnDate: "2031-05-02",
      quantity: 1,
      reason,
    },
  });
  const first = await call(
    "POST",
    "/admin/availability/save",
    admin,
    "admin",
    body("first"),
  );
  assert.equal(first.status, 200, first.text);
  const replay = await call(
    "POST",
    "/admin/availability/save",
    admin,
    "admin",
    body("first"),
  );
  assert.equal(replay.status, 200); // same data: the saved answer
  const tampered = await call(
    "POST",
    "/admin/availability/save",
    admin,
    "admin",
    body("different"),
  );
  assert.equal(tampered.status, 409); // same key, other data: refused
  assert.equal(
    await db.inventoryBlock.count({ where: { productId: "dev-product" } }),
    1,
  ); // only one block was ever created
  await db.inventoryBlock.deleteMany({ where: { productId: "dev-product" } });
  await db.idempotencyRecord.deleteMany({
    where: { actorId: { startsWith: "dev-" } },
  });
});
