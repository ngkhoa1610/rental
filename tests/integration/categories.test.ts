/**
 * Product categories the shop manages, through the HTTP boundary on a real database:
 * the whole life of one, what customers see of it, and saves that collide.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import type {
  ActivityEntry,
  CategoryList,
  ManagedProduct,
  OperationName,
  Page,
} from "../../src/lib/api/contracts";
import type { Product } from "../../src/lib/catalog";
import { defaultCategories } from "../../src/lib/categories";
import { apiRoutes } from "../../src/lib/api/http";
import { storedRole } from "../../src/server/auth/policy";
import { handleRentalRequest } from "../../src/server/http/handler";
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
interface Visitor {
  cookie: string;
  csrf: string;
}
const nobody: Visitor = { cookie: "", csrf: "" };
let staff: Visitor;

async function send<T = unknown>(
  name: OperationName,
  input: Record<string, unknown> = {},
  who = staff,
): Promise<{ status: number; data: T; message?: string }> {
  await db.rateLimitBucket.deleteMany();
  const { method, path } = apiRoutes[name]!;
  const address = new URL(`${origin}/api/v1${path}`);
  if (method === "GET")
    for (const [key, value] of Object.entries(input))
      address.searchParams.set(key, String(value));
  const reply = await handleRentalRequest(
    new Request(address, {
      method,
      headers: {
        cookie: who.cookie,
        ...(method !== "GET" && {
          origin,
          "content-type": "application/json",
          "x-csrf-token": who.csrf,
        }),
      },
      ...(method !== "GET" && {
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          ...input,
        }),
      }),
    }),
    path.slice(1).split("/"),
    db,
  );
  const body = reply.status === 204 ? {} : await reply.json();
  return {
    status: reply.status,
    data: body.data,
    message: body.error?.message,
  };
}
const list = async () =>
  (await send<CategoryList>("admin.categories.list")).data.categories;
const save = (category: Record<string, unknown>) =>
  send<{ id: string; version: number }>("admin.categories.save", {
    category: {
      id: "",
      version: 0,
      accessory: false,
      position: 99,
      ...category,
    },
  });
const remove = (id: string, version: number) =>
  send("admin.categories.remove", { id, version });
const product = (category: string, changes: Partial<ManagedProduct> = {}) => ({
  slug: "cat-shoe",
  version: 0,
  name: "Giày thử",
  description: "Fixture",
  category,
  collection: "Tests",
  occasions: [],
  price: 100000,
  rentalDays: 1,
  quantity: 1,
  visibility: "published",
  image: "/images/sakura-muse-dress.png",
  imageAlt: "Fixture",
  ...changes,
});
const saveProduct = (category: string, changes?: Partial<ManagedProduct>) =>
  send<ManagedProduct>("admin.products.save", {
    product: product(category, changes),
  });
const listed = async () =>
  (await send<Product[]>("catalog.list", {}, nobody)).data.find(
    ({ slug }) => slug === "cat-shoe",
  );

before(async () => {
  await db.user.create({
    data: { id: "cat-staff", name: "Lan", email: "cat-staff@test.invalid" },
  });
  await db.staffProfile.create({
    data: { userId: "cat-staff", ...storedRole("staff") },
  });
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      userId: "cat-staff",
      scope: "admin",
      sessionToken: hashSessionToken(token),
      expires: new Date(Date.now() + 3_600_000),
    },
  });
  const cookie = `${tokenCookie("admin")}=${token}`;
  const reply = await handleRentalRequest(
    new Request(`${origin}/api/v1/admin/session`, { headers: { cookie } }),
    ["admin", "session"],
    db,
  );
  staff = { cookie, csrf: (await reply.json()).data.csrfToken };
});
/** Other files of this run share the database: leave it as the migration made it. */
async function restore() {
  await db.product.deleteMany({ where: { slug: { startsWith: "cat-" } } });
  await db.category.deleteMany();
  await db.category.createMany({ data: [...defaultCategories] });
}
beforeEach(restore);
after(async () => {
  await restore();
  await db.$disconnect();
});

test("BL-99: the migration holds the same list as the code", async () => {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(
    "prisma/migrations/20261229000000_categories/migration.sql",
    "utf8",
  );
  const rows = [
    ...sql.matchAll(/\('(\w+)', '([^']+)', (true|false), (\d+), CURRENT/g),
  ].map(([, id, name, accessory, position]) => ({
    id,
    name,
    accessory: accessory === "true",
    position: Number(position),
  }));
  assert.deepEqual(rows, defaultCategories);
});

test("BL-99: add, use, rename, move and delete a category", async () => {
  const { status, data } = await save({
    name: "  Giày   dép ",
    accessory: true,
    position: 1,
  });
  assert.equal(status, 200);
  assert.deepEqual(
    (await list()).map(({ name, position }) => [name, position]),
    [
      ["Váy", 0],
      ["Giày dép", 1],
      ["Đồ bộ", 2],
      ["Áo", 3],
      ["Áo khoác", 4],
      ["Phụ kiện", 5],
    ],
  );
  const saved = await saveProduct(data.id);
  assert.equal(saved.status, 200, saved.message);
  assert.deepEqual((await listed())?.categoryInfo, {
    name: "Giày dép",
    accessory: true,
    position: 1,
  });

  // A new name reaches customers without touching the product.
  const renamed = await save({
    id: data.id,
    version: 1,
    name: "Giày",
    accessory: true,
    position: 0,
  });
  assert.deepEqual(renamed.data, { id: data.id, version: 2 });
  assert.equal((await listed())?.categoryInfo.name, "Giày");
  assert.deepEqual(
    (await list()).map(({ name }) => name),
    ["Giày", "Váy", "Đồ bộ", "Áo", "Áo khoác", "Phụ kiện"],
  );

  // In use, by a hidden product too.
  await saveProduct(data.id, { version: 1, visibility: "draft" });
  assert.equal((await list()).find(({ id }) => id === data.id)?.products, 1);
  const refused = await remove(data.id, 2);
  assert.equal(refused.status, 409);
  assert.match(refused.message ?? "", /còn sản phẩm/);
  await saveProduct("Dresses", { version: 2 });
  assert.equal((await remove(data.id, 2)).status, 204);
  assert.deepEqual(
    (await list()).map(({ position }) => position),
    [0, 1, 2, 3, 4],
  );
  assert.equal((await remove(data.id, 2)).status, 404);

  const events = await db.auditEvent.findMany({
    where: { entity: "category", entityId: data.id },
    orderBy: { createdAt: "asc" },
  });
  assert.deepEqual(
    events.map(({ action, note }) => [action, note]),
    [
      ["Category added", "Thêm mới · Tên: Giày dép · Loại: Phụ kiện"],
      ["Category saved", "Tên: Giày dép → Giày · Loại: Phụ kiện · đổi thứ tự"],
      ["Category removed", "Tên: Giày · Loại: Phụ kiện"],
    ],
  );
});

test("BL-99: a save without a place leaves the order somebody else just chose", async () => {
  await save({ id: "Accessories", version: 1, name: "Phụ kiện", position: 0 });
  await save({ id: "Tops", version: 1, name: "Áo len", position: undefined });
  assert.deepEqual(
    (await list()).map(({ name }) => name),
    ["Phụ kiện", "Váy", "Đồ bộ", "Áo len", "Áo khoác"],
  );
});

test("BL-99: what cannot be saved changes nothing", async () => {
  const before = await list();
  for (const name of ["Váy", " VÁY ", "va\u0301y", "áo   khoác", "Vá\u200by"])
    assert.equal((await save({ name })).status, 409, name);
  for (const category of [
    { name: "" },
    { name: "   " },
    { name: "\u200b" },
    { name: "x".repeat(41) },
    { name: "a\0b" },
    { name: "Giày", position: -1 },
    { name: "Giày", accessory: "yes" },
    { name: "Giày", products: 3 },
  ])
    assert.equal((await save(category)).status, 400, JSON.stringify(category));
  assert.equal(
    (await save({ id: "Tops", version: 7, name: "Áo len" })).status,
    409,
  );
  assert.equal(
    (await save({ id: "missing", version: 1, name: "Áo len" })).status,
    404,
  );
  assert.equal((await remove("Tops", 7)).status, 409);
  assert.equal((await saveProduct("missing")).status, 400);
  assert.equal(await listed(), undefined);
  assert.deepEqual(await list(), before);
});

test("BL-99: the same request twice adds one category", async () => {
  const request = {
    idempotencyKey: crypto.randomUUID(),
    category: {
      id: "",
      version: 0,
      name: "Giày",
      accessory: true,
      position: 9,
    },
  };
  const first = await send("admin.categories.save", request);
  assert.deepEqual(await send("admin.categories.save", request), first);
  assert.equal((await list()).length, 6);
});

test("BL-99: collisions never leave two equal names or a product without a category", async () => {
  const twins = await Promise.all([
    save({ name: "Giày" }),
    save({ name: "giày" }),
    save({ name: "GIÀY" }),
  ]);
  assert.deepEqual(twins.map(({ status }) => status).sort(), [200, 409, 409]);
  const places = (await list()).map(({ position }) => position);
  assert.deepEqual(places, [0, 1, 2, 3, 4, 5]);

  for (let round = 0; round < 5; round++) {
    await restore();
    const [removed, saved] = await Promise.all([
      remove("Tops", 1),
      saveProduct("Tops"),
    ]);
    const outcome = `${removed.status} ${saved.status}`;
    assert.ok(["204 400", "409 200"].includes(outcome), outcome);
  }
});

test("BL-99: without the table the shop works as before and only editing is refused", async () => {
  await db.$executeRawUnsafe(
    `ALTER TABLE "Category" RENAME TO "Category_away"`,
  );
  try {
    assert.equal((await saveProduct("Tops")).status, 200);
    assert.equal((await listed())?.categoryInfo.name, "Áo");
    const { data } = await send<CategoryList>("admin.categories.list");
    assert.equal(data.ready, false);
    assert.deepEqual(
      data.categories.map(({ id }) => id),
      defaultCategories.map(({ id }) => id),
    );
    assert.equal((await save({ name: "Giày" })).status, 503);
    assert.equal((await remove("Sets", 1)).status, 503);
  } finally {
    await db.$executeRawUnsafe(
      `ALTER TABLE "Category_away" RENAME TO "Category"`,
    );
  }
});

test("BL-99: the activity log names a category, also after it is gone", async () => {
  const owner = await db.staffProfile.findFirst({
    where: { isOwner: true, active: true },
  });
  assert.ok(owner, "access.test.ts makes the Admin");
  const { data } = await save({ name: "Giày" });
  await remove(data.id, 1);
  const { createServiceApi } = await import("../../src/server/rental/service");
  const log: Page<ActivityEntry> = await createServiceApi(db, {
    principal: { userId: owner.userId, scope: "admin" } as never,
    scope: "admin",
    requestId: "log",
    now: new Date(),
  }).call("admin.activity.list", { kind: "category" });
  assert.equal(log.items[0].action, "Category removed");
  assert.equal(log.items[0].subject, "");
  assert.match(log.items[0].note, /Tên: Giày/);
  assert.equal(log.items[0].actorName, "Lan");
});
