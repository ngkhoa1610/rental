import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, before, after, type TestContext } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { createServiceApi } from "../../src/server/rental/service";
import { handleRentalRequest } from "../../src/server/http/handler";
import { sessionContext, tokenCookie } from "../../src/server/http/security";
import { principalFromUser, storedRole } from "../../src/server/auth/policy";
import type { StaffPermission } from "../../src/generated/prisma/enums";
import { handleAuth } from "../../src/server/auth/handler";
import { hashPassword } from "../../src/server/auth/password";
import {
  uploadMedia,
  readMedia,
  readProductPhoto,
} from "../../src/server/http/media";
import { productPhotoStorage } from "../../src/server/storage/product-photos";
import sharp from "sharp";
import { mailServer } from "./mail-server";
import { sendDueNotifications } from "../../src/server/notifications/outbox";
import { rentalToday } from "../../src/lib/rental-dates";
import { orderStatusLabels } from "../../src/lib/order-workflow";
import { healthResponse } from "../../src/server/http/health";
import { adminAccess } from "../../src/server/auth/admin-access";
import { adminNavigation, rolePermissions } from "../../src/lib/access";
import { inputSchemas } from "../../src/server/rental/input";
import { operationPermission } from "../../src/server/rental/unit-of-work";
import {
  activityKinds,
  ApiError,
  orderQueueKeys,
  type ActivityEntry,
  type ActivityKind,
  type InventoryBlock,
  type ManagedProduct,
  type OperationName,
  type RentalOrder,
} from "../../src/lib/api/contracts";
import {
  emptyProductDetails,
  type ProductDetails,
} from "../../src/lib/product-details";
import { adminReadServices } from "../../src/server/rental/admin-read-service";
import { publishedProductDetails } from "../../src/server/rental/product-details";
import { publishedSizeChart } from "../../src/server/rental/size-chart";
import { emptySizeRow, type SizeRow } from "../../src/lib/size-chart";
import type { ServiceContext } from "../../src/server/rental/services";
const url = process.env.RENTAL_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Run npm run test:integration; this suite never uses a production DB.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: url,
    // Same pool size as the application.
    max: 10,
  }),
});
let customer: ServiceContext, admin: ServiceContext, other: ServiceContext;
const range = { pickupDate: "2030-06-01", returnDate: "2030-06-02" };
const key = () => crypto.randomUUID();
const customerSessionToken = randomBytes(32).toString("base64url");
const rejects = (code: string) => (e: unknown) =>
  e instanceof ApiError && e.code === code;
before(async () => {
  for (const id of ["c", "other", "owner", "staff"])
    await db.user.create({
      data: { id, name: id, phone: "0900000000", email: id + "@test.invalid" },
    });
  await db.staffProfile.create({
    data: {
      userId: "owner",
      isOwner: true,
      permissions: [
        "orders_manage",
        "catalog_manage",
        "availability_manage",
        "customers_read",
        "reviews_moderate",
        "staff_manage",
      ],
    },
  });
  await db.staffProfile.create({
    data: { userId: "staff", permissions: ["orders_manage"] },
  });
  for (const [id, quantity] of [
    ["p", 3],
    ["scarce", 1],
  ] as const)
    await db.product.create({
      data: {
        id,
        slug: id,
        name: id,
        description: "Fixture only",
        category: "Dresses",
        collection: "Tests",
        price: 100000,
        rentalDays: 3,
        quantity,
        visibility: "published",
        images: {
          create: {
            url: "/images/sakura-muse-dress.png",
            alt: "Fixture",
            position: 0,
          },
        },
      },
    });
  async function context(
    id: string,
    scope: "customer" | "admin",
  ): Promise<ServiceContext> {
    const user = await db.user.findUniqueOrThrow({
      where: { id },
      include: { staff: true },
    });
    return {
      principal: principalFromUser(user, scope),
      scope,
      requestId: key(),
      now: new Date("2029-01-01T00:00:00Z"),
    };
  }
  customer = await context("c", "customer");
  other = await context("other", "customer");
  admin = await context("owner", "admin");
});
after(() => db.$disconnect());

test("credential registration, login and logout preserve admin/customer boundaries", async () => {
  const origin = process.env.APP_ORIGIN ?? "";
  const password = randomBytes(20).toString("base64url");
  const email = "new-customer@test.invalid";
  const call = (
    scope: "customer" | "admin",
    action: "login" | "register",
    body: Record<string, unknown>,
    site = origin,
  ) => {
    const prefix = scope === "admin" ? "/api/admin/auth/" : "/api/auth/";
    return handleAuth(
      scope,
      new Request(origin + prefix + action, {
        method: "POST",
        headers: { origin: site, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      db,
    );
  };
  const account = { name: "Fixture Customer", email, password };
  assert.equal(
    (await call("customer", "register", account, "https://other.test")).status,
    403,
  );
  const registered = await call("customer", "register", {
    ...account,
    email: email.toUpperCase(),
  });
  assert.ok(registered.ok, await registered.clone().text());
  const user = await db.user.findUniqueOrThrow({
    where: { email },
    include: { staff: true, sessions: true },
  });
  assert.equal(user.staff, null);
  assert.ok(user.passwordHash && user.passwordHash !== password);
  const cookieHeader = registered.headers.get("set-cookie");
  assert.match(cookieHeader ?? "", /; HttpOnly(?:;|$)/i);
  assert.match(cookieHeader ?? "", /; SameSite=Lax(?:;|$)/i);
  const cookie = cookieHeader?.split(";")[0] ?? "";
  const token = cookie.slice(cookie.indexOf("=") + 1);
  assert.ok(token);
  assert.equal(
    user.sessions[0]?.sessionToken,
    createHash("sha256").update(token).digest("hex"),
  );
  assert.equal(user.sessions[0]?.scope, "customer");
  assert.equal((await call("customer", "register", account)).status, 409);
  assert.equal(
    (await call("customer", "login", { email, password: password + "bad" }))
      .status,
    401,
  );
  assert.equal((await call("admin", "login", { email, password })).status, 401);

  const session = await handleRentalRequest(
    new Request(origin + "/api/v1/session", { headers: { cookie } }),
    ["session"],
    db,
  );
  const { data } = await session.json();
  assert.equal(data.profile.id, user.id);
  const logout = await handleRentalRequest(
    new Request(origin + "/api/v1/session/logout", {
      method: "POST",
      headers: {
        cookie,
        origin,
        "x-csrf-token": data.csrfToken,
        "content-type": "application/json",
      },
      body: "{}",
    }),
    ["session", "logout"],
    db,
  );
  assert.equal(logout.status, 204);
  assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  assert.ok((await call("customer", "login", { email, password })).ok);

  await db.user.update({
    where: { id: "owner" },
    data: { passwordHash: await hashPassword(password) },
  });
  const staffLogin = await call("admin", "login", {
    email: "owner@test.invalid",
    password,
  });
  assert.ok(staffLogin.ok, await staffLogin.clone().text());
  assert.ok(
    staffLogin.headers
      .get("set-cookie")
      ?.startsWith(tokenCookie("admin") + "="),
  );
});

async function book(ctx = customer, slug = "p", dates = range) {
  const api = createServiceApi(db, ctx);
  const q = await api.call("availability.quote", {
    ...dates,
    items: [{ productSlug: slug, quantity: 1 }],
  });
  return api.call("orders.create", {
    idempotencyKey: key(),
    quoteId: q.id,
    notes: "Fixture",
  });
}
async function transition(order: RentalOrder, status: RentalOrder["status"]) {
  return createServiceApi(db, admin).call("admin.orders.transition", {
    idempotencyKey: key(),
    orderId: order.id,
    version: order.version,
    status,
    note: "Fixture transition",
  });
}

test("runtime validation rejects unknown privilege fields, invalid dates and duplicate lines", async () => {
  const api = createServiceApi(db, customer);
  await assert.rejects(
    api.call("profile.update", {
      name: "c",
      phone: "0900000000",
      isOwner: true,
    } as never),
    rejects("VALIDATION"),
  );
  await assert.rejects(
    api.call("availability.quote", {
      pickupDate: "2030-02-30",
      returnDate: "2030-03-01",
      items: [{ productSlug: "p", quantity: 1 }],
    }),
    rejects("VALIDATION"),
  );
  await assert.rejects(
    api.call("availability.quote", {
      ...range,
      items: [
        { productSlug: "p", quantity: 1 },
        { productSlug: "p", quantity: 1 },
      ],
    }),
    rejects("VALIDATION"),
  );
  await assert.rejects(
    createServiceApi(db, customer, {
      mode: null,
      version: "",
      quoteTtlMs: 300000,
    }).call("availability.quote", {
      ...range,
      items: [{ productSlug: "p", quantity: 1 }],
    }),
    rejects("POLICY_REQUIRED"),
  );
});
test("owned quote creates a pending order snapshot; replay and foreign access are safe", async () => {
  const api = createServiceApi(db, customer);
  const q = await api.call("availability.quote", {
    ...range,
    items: [{ productSlug: "p", quantity: 1 }],
  });
  const input = { idempotencyKey: key(), quoteId: q.id, notes: "Original" };
  await assert.rejects(
    createServiceApi(db, other).call("orders.create", input),
    rejects("NOT_FOUND"),
  );
  const order = await api.call("orders.create", input);
  assert.equal(order.status, "pending");
  assert.ok(!("payment" in order));
  assert.equal((await api.call("orders.create", input)).id, order.id);
  await assert.rejects(
    api.call("orders.create", { ...input, notes: "Different" }),
    rejects("CONFLICT"),
  );
  await api.call("profile.update", {
    name: "New contact",
    phone: "0911111111",
  });
  assert.equal(
    (await api.call("orders.get", { orderId: order.id })).contact.name,
    "c",
  );
  await assert.rejects(
    createServiceApi(db, other).call("orders.get", { orderId: order.id }),
    rejects("NOT_FOUND"),
  );
});
test("a one-day price is quoted per day, and later price changes leave the order alone", async () => {
  const quoteLabel = (days: number) =>
    `Thuê ${days} ngày, tính cả ngày nhận và ngày trả, theo giá niêm yết. Chưa gồm tiền cọc và phí giao hàng.`;
  await db.product.create({
    data: {
      id: "daily",
      slug: "daily",
      name: "daily",
      description: "Fixture only",
      category: "Dresses",
      collection: "Tests",
      price: 100000,
      rentalDays: 1,
      quantity: 2,
      visibility: "published",
      images: {
        create: {
          url: "/images/sakura-muse-dress.png",
          alt: "Fixture",
          position: 0,
        },
      },
    },
  });
  const pricing = (version: string) => ({
    mode: "per-block" as const,
    version,
    quoteTtlMs: 300000,
  });
  const api = createServiceApi(db, customer, pricing("secret-version-1"));
  const quote = (productSlug: string, returnDate: string, quantity = 1) =>
    api.call("availability.quote", {
      pickupDate: "2030-12-25",
      returnDate,
      items: [{ productSlug, quantity }],
    });
  for (const [date, days, one, two] of [
    ["2030-12-25", 1, 100000, 200000],
    ["2030-12-26", 2, 200000, 400000],
    ["2030-12-27", 3, 300000, 600000],
  ] as const) {
    const single = await quote("daily", date);
    assert.equal(single.total, one);
    assert.equal(single.policyLabel, quoteLabel(days));
    assert.doesNotMatch(JSON.stringify(single), /secret-version|block|gói/i);
    assert.equal((await quote("daily", date, 2)).total, two);
  }
  // A price for three days still covers three days, then counts again.
  for (const [date, days, total] of [
    ["2030-12-27", 3, 100000],
    ["2030-12-28", 4, 200000],
  ] as const) {
    const block = await quote("p", date);
    assert.deepEqual(
      [block.total, block.policyLabel],
      [total, quoteLabel(days)],
    );
  }

  const sent = await quote("daily", "2030-12-27", 2);
  assert.equal(
    (await db.rentalQuote.findUniqueOrThrow({ where: { id: sent.id } }))
      .policyVersion,
    "secret-version-1",
  );
  const order = await api.call("orders.create", {
    idempotencyKey: key(),
    quoteId: sent.id,
    notes: "",
  });
  const unsent = await quote("daily", "2030-12-25");
  await db.product.update({
    where: { id: "daily" },
    data: { price: 999000, rentalDays: 5 },
  });
  const later = createServiceApi(db, customer, pricing("secret-version-2"));
  const stored = await later.call("orders.get", { orderId: order.id });
  assert.equal(stored.lines[0].amount, 600000);
  assert.equal(
    (await db.rentalOrder.findUniqueOrThrow({ where: { id: order.id } })).total,
    600000,
  );
  await assert.rejects(
    later.call("orders.create", {
      idempotencyKey: key(),
      quoteId: unsent.id,
      notes: "",
    }),
    /pricing policy changed/,
  );
  // Later tests check every published product.
  await db.product.update({
    where: { id: "daily" },
    data: { visibility: "draft" },
  });
});
test("simultaneous duplicate submission returns one order", async () => {
  const api = createServiceApi(db, customer);
  const q = await api.call("availability.quote", {
    ...range,
    items: [{ productSlug: "p", quantity: 1 }],
  });
  const input = { idempotencyKey: key(), quoteId: q.id, notes: "" };
  const results = await Promise.all([
    api.call("orders.create", input),
    api.call("orders.create", input),
  ]);
  assert.equal(results[0].id, results[1].id);
  assert.equal(await db.rentalOrder.count({ where: { quoteId: q.id } }), 1);
});
test("competing approvals cannot reserve the same last item", async () => {
  const a = await book(customer, "scarce"),
    b = await book(other, "scarce");
  const outcomes = await Promise.allSettled([
    transition(a, "confirmed"),
    transition(b, "confirmed"),
  ]);
  assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    await db.rentalOrder.count({
      where: { status: "confirmed", lines: { some: { productId: "scarce" } } },
    }),
    1,
  );
});
test("catalog/block version and peak stock protect existing commitments", async () => {
  const a = createServiceApi(db, admin);
  const product = (await a.call("admin.products.list", undefined)).find(
    (p) => p.slug === "scarce",
  );
  assert.ok(product);
  await assert.rejects(
    a.call("admin.products.save", {
      idempotencyKey: key(),
      product: { ...product, quantity: 0 },
    }),
    rejects("UNAVAILABLE"),
  );
  await assert.rejects(
    a.call("admin.availability.save", {
      idempotencyKey: key(),
      block: {
        id: "",
        productSlug: "scarce",
        ...range,
        quantity: 1,
        version: 0,
        reason: "Clean",
      },
    }),
    rejects("UNAVAILABLE"),
  );
  const block = await a.call("admin.availability.save", {
    idempotencyKey: key(),
    block: {
      id: "",
      productSlug: "p",
      pickupDate: "2030-09-01",
      returnDate: "2030-09-01",
      quantity: 1,
      version: 0,
      reason: "Clean",
    },
  });
  await a.call("admin.availability.remove", {
    idempotencyKey: key(),
    id: block.id,
    version: block.version,
  });
  assert.equal(await db.inventoryBlock.count({ where: { id: block.id } }), 0);
});
test("a new product keeps every field, edits replace them, and a used slug says so", async () => {
  const a = createServiceApi(db, admin);
  const photo = (name: string) => `/images/sakura-${name}-dress.png`;
  const created = {
    slug: "round-trip",
    name: "Đầm 'Ánh Trăng' <i>1</i>",
    description: "Lụa & ren 🌸\nSize S–M",
    category: "Dresses" as const,
    collection: "Bộ Tết",
    occasions: ["Party" as const],
    price: 350000,
    rentalDays: 1,
    quantity: 2,
    visibility: "draft" as const,
    image: photo("muse"),
    imageAlt: "Ảnh chính",
    additionalPhotos: [
      { url: photo("luna"), alt: "Ảnh hai" },
      { url: photo("soleil"), alt: "Ảnh ba" },
    ],
    version: 0,
  };
  const save = (product: typeof created) =>
    a.call("admin.products.save", { idempotencyKey: key(), product });
  const stored = async () =>
    (await a.call("admin.products.list", undefined)).find(
      ({ slug }) => slug === created.slug,
    );
  const request = { idempotencyKey: key(), product: created };
  await a.call("admin.products.save", request);
  // A retry after a lost answer is the same product, not a used slug.
  await a.call("admin.products.save", request);
  const details = emptyProductDetails;
  const sizeChart: SizeRow[] = [];
  const first = { ...created, version: 1, details, sizeChart };
  assert.deepEqual(await stored(), first);

  const edited = {
    ...created,
    name: "Tên mới",
    description: `## Mô tả\n\n- **${"đ".repeat(4984)}**`,
    collection: "Bộ mới",
    occasions: [],
    price: 420000,
    quantity: 5,
    image: photo("soleil"),
    imageAlt: "Ảnh ba",
    additionalPhotos: [{ url: photo("muse"), alt: "Ảnh chính" }],
    version: 1,
  };
  await save(edited);
  const second = { ...edited, version: 2, details, sizeChart };
  assert.deepEqual(await stored(), second);

  await assert.rejects(save(created), /Đường dẫn này đã dùng/);
  await assert.rejects(save(edited), rejects("CONFLICT"));
  assert.equal(edited.description.length, 5000);
  await assert.rejects(
    save({ ...edited, version: 2, description: `${edited.description}.` }),
    rejects("VALIDATION"),
  );
  assert.deepEqual(await stored(), second);
});
test("staff revoke enforces server permissions", async () => {
  const a = createServiceApi(db, admin);
  await assert.rejects(
    a.call("admin.staff.update", {
      idempotencyKey: key(),
      id: "owner",
      version: 1,
      active: false,
    }),
    rejects("FORBIDDEN"),
  );
  await a.call("admin.staff.update", {
    idempotencyKey: key(),
    id: "staff",
    version: 1,
    active: false,
  });
  const staffUser = await db.user.findUniqueOrThrow({
    where: { id: "staff" },
    include: { staff: true },
  });
  const ctx = { ...admin, principal: principalFromUser(staffUser, "admin") };
  await assert.rejects(
    createServiceApi(db, ctx).call("admin.orders.list", {}),
    rejects("UNAUTHENTICATED"),
  );
});
test("HTTP validates sessions/CSRF/origin/method and rate-limits without leaking data", async () => {
  await db.session.create({
    data: {
      id: "cs",
      sessionToken: createHash("sha256")
        .update(customerSessionToken)
        .digest("hex"),
      userId: "c",
      scope: "customer",
      expires: new Date(Date.now() + 3600000),
    },
  });
  const origin = process.env.APP_ORIGIN ?? "";
  const cookie = `${tokenCookie("customer")}=${customerSessionToken}`;
  const get = new Request(origin + "/api/v1/session", { headers: { cookie } });
  const session = await handleRentalRequest(get, ["session"], db);
  assert.equal(session.status, 200);
  const value = await session.json();
  assert.ok(value.data.csrfToken);
  assert.match(session.headers.get("cache-control") ?? "", /no-store/);
  const cross = await handleRentalRequest(
    new Request(origin + "/api/v1/admin/orders", { headers: { cookie } }),
    ["admin", "orders"],
    db,
  );
  assert.equal(cross.status, 401);
  const input = { name: "HTTP customer", phone: "0900000000" };
  for (const [site, token, status] of [
    ["https://evil.invalid", value.data.csrfToken, 403],
    [origin, "bad", 403],
    [origin, value.data.csrfToken, 200],
  ] as const) {
    const res = await handleRentalRequest(
      new Request(origin + "/api/v1/me/profile", {
        method: "PATCH",
        headers: {
          cookie,
          origin: site,
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        body: JSON.stringify(input),
      }),
      ["me", "profile"],
      db,
    );
    assert.equal(res.status, status);
  }
  assert.equal(
    (
      await handleRentalRequest(
        new Request(origin + "/api/v1/me/profile"),
        ["me", "profile"],
        db,
      )
    ).status,
    405,
  );
  assert.equal(
    (
      await handleRentalRequest(
        new Request(origin + "/api/v1/unknown"),
        ["unknown"],
        db,
      )
    ).status,
    404,
  );
  const context = await sessionContext(db, get, "customer");
  assert.equal(context.principal?.scope, "customer");
});

test("review photos stay private until completed owner review, consent and moderation", async () => {
  let order = await book(customer, "p", {
    pickupDate: "2030-11-01",
    returnDate: "2030-11-02",
  });
  for (const status of [
    "confirmed",
    "renting",
    "returned",
    "completed",
  ] as const)
    order = await transition(order, status);
  const origin = process.env.APP_ORIGIN ?? "";
  const cookie = `${tokenCookie("customer")}=${customerSessionToken}`;
  const session = await handleRentalRequest(
    new Request(origin + "/api/v1/session", { headers: { cookie } }),
    ["session"],
    db,
  );
  const csrf = (await session.json()).data.csrfToken as string;
  const bytes = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#e7adc2" },
  })
    .png()
    .toBuffer();
  const uploaded = await uploadMedia(
    new Request(origin + "/api/v1/me/reviews/media", {
      method: "POST",
      headers: {
        cookie,
        origin,
        "x-csrf-token": csrf,
        "x-order-id": order.id,
        "content-type": "image/png",
      },
      body: bytes,
    }),
    db,
  );
  assert.equal(uploaded.status, 201);
  const id = (await uploaded.json()).data.id as string;
  assert.equal(
    (await readMedia(new Request(origin + "/media/" + id), id, db)).status,
    404,
  );
  assert.equal(
    (
      await readMedia(
        new Request(origin + "/media/" + id, { headers: { cookie } }),
        id,
        db,
      )
    ).status,
    200,
  );
  const review = await createServiceApi(db, customer).call("reviews.create", {
    idempotencyKey: key(),
    orderId: order.id,
    rating: 5,
    story: "Ảnh thực tế",
    consentToPublish: true,
    mediaIds: [id],
  });
  assert.equal(review.moderation, "pending");
  assert.equal(
    (await readMedia(new Request(origin + "/media/" + id), id, db)).status,
    404,
  );
  await assert.rejects(
    createServiceApi(db, other).call("reviews.create", {
      idempotencyKey: key(),
      orderId: order.id,
      rating: 5,
      story: "Foreign",
      consentToPublish: true,
      mediaIds: [],
    }),
    rejects("NOT_FOUND"),
  );
  await createServiceApi(db, admin).call("admin.reviews.moderate", {
    idempotencyKey: key(),
    id: review.id,
    version: review.version,
    decision: "approved",
    note: "Verified fixture",
  });
  const publicPhoto = await readMedia(
    new Request(origin + "/media/" + id),
    id,
    db,
  );
  assert.equal(publicPhoto.status, 200);
  assert.equal(publicPhoto.headers.get("content-type"), "image/webp");
  assert.match(publicPhoto.headers.get("cache-control") ?? "", /no-store/);
});

test("published catalog projects customer fields and media ownership remains isolated", async () => {
  const a = createServiceApi(db, admin);
  const managed = (await a.call("admin.products.list", undefined)).find(
    (p) => p.slug === "p",
  );
  assert.ok(managed);
  const customerProduct = await createServiceApi(db, customer).call(
    "catalog.get",
    { slug: "p" },
  );
  assert.equal("quantity" in customerProduct, false);
  assert.equal("version" in customerProduct, false);
  assert.equal("visibility" in customerProduct, false);
  const saved = await a.call("admin.products.save", {
    idempotencyKey: key(),
    product: { ...managed, visibility: "draft" },
  });
  assert.equal(saved.visibility, "draft");
  await assert.rejects(
    createServiceApi(db, customer).call("catalog.get", { slug: "p" }),
    rejects("NOT_FOUND"),
  );
  await a.call("admin.products.save", {
    idempotencyKey: key(),
    product: { ...saved, visibility: "published" },
  });
});

test("Cloudinary product photos attach only to the matching product and follow publication", async (t) => {
  const origin = process.env.APP_ORIGIN ?? "";
  const slug = "storage-fixture";
  const cloud = "fixture-cloud";
  const apiKey = randomBytes(8).readBigUInt64BE().toString();
  const apiSecret = randomBytes(24).toString("base64url");
  const previous = process.env.PRODUCT_IMAGE_STORAGE_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.PRODUCT_IMAGE_STORAGE_URL;
    else process.env.PRODUCT_IMAGE_STORAGE_URL = previous;
  });
  process.env.PRODUCT_IMAGE_STORAGE_URL = `cloudinary://${apiKey}:${apiSecret}@${cloud}`;

  let storageUnavailable = true;
  const objects = new Map<string, ArrayBuffer>();
  const storage = t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const { origin: remote, pathname } = new URL(request.url);
      assert.equal(request.redirect, "error");
      if (request.method === "POST") {
        assert.equal(remote, "https://api.cloudinary.com");
        assert.equal(pathname, `/v1_1/${cloud}/image/upload`);
        const authorization = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`;
        assert.equal(
          request.headers.get("authorization") === authorization,
          true,
        );
        const form = await request.formData();
        assert.equal(form.get("type"), "authenticated");
        assert.equal(form.get("overwrite"), "true");
        const publicId = form.get("public_id");
        assert.equal(typeof publicId, "string");
        assert.match(
          publicId as string,
          /^products\/storage-fixture\/[a-f0-9]{64}$/,
        );
        const file = form.get("file");
        assert.ok(file instanceof File);
        assert.equal(file.type, "image/webp");
        if (storageUnavailable) return new Response(null, { status: 503 });
        const body = await file.arrayBuffer();
        assert.equal(
          (await sharp(Buffer.from(body)).metadata()).format,
          "webp",
        );
        objects.set(`/${cloud}/image/authenticated/v1/${publicId}.webp`, body);
        return Response.json({
          public_id: publicId,
          resource_type: "image",
          type: "authenticated",
          format: "webp",
        });
      }
      assert.equal(request.method, "GET");
      assert.equal(remote, "https://res.cloudinary.com");
      assert.equal(request.headers.has("authorization"), false);
      const signedPath =
        /^\/fixture-cloud\/image\/authenticated\/s--([a-zA-Z0-9_-]{8})--\/v1\/(products\/storage-fixture\/[a-f0-9]{64}\.webp)$/.exec(
          pathname,
        );
      assert.ok(signedPath);
      const [, signature, assetPath] = signedPath;
      const expectedSignature = createHash("sha256")
        .update(assetPath + apiSecret)
        .digest("base64url")
        .slice(0, 8);
      assert.equal(signature === expectedSignature, true);
      const body = objects.get(`/${cloud}/image/authenticated/v1/${assetPath}`);
      return body
        ? new Response(body, { headers: { "Content-Type": "image/webp" } })
        : new Response(null, { status: 404 });
    },
  );

  const adminToken = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      id: key(),
      sessionToken: createHash("sha256").update(adminToken).digest("hex"),
      userId: "owner",
      scope: "admin",
      expires: new Date(Date.now() + 3600000),
    },
  });
  const adminCookie = `${tokenCookie("admin")}=${adminToken}`;
  const getAdminCsrf = async (cookie: string) => {
    const session = await handleRentalRequest(
      new Request(origin + "/api/v1/admin/session", { headers: { cookie } }),
      ["admin", "session"],
      db,
    );
    assert.equal(session.status, 200);
    const token = (await session.json()).data.csrfToken as string;
    assert.ok(token);
    return token;
  };
  const csrf = await getAdminCsrf(adminCookie);
  const bytes = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#e7adc2" },
  })
    .png()
    .toBuffer();
  const upload = (overrides: Record<string, string> = {}) =>
    uploadMedia(
      new Request(origin + "/api/v1/admin/products/media", {
        method: "POST",
        headers: {
          cookie: adminCookie,
          origin,
          "x-csrf-token": csrf,
          "x-product-slug": slug,
          "content-type": "image/png",
          ...overrides,
        },
        body: bytes,
      }),
      db,
      "product",
    );
  const customerCookie = `${tokenCookie("customer")}=${customerSessionToken}`;
  assert.equal((await upload({ cookie: customerCookie })).status, 401);
  const formerStaff = await db.user.create({
    data: {
      email: "storage-former-staff@test.invalid",
      name: "Former staff",
      staff: { create: {} },
    },
  });
  const staffToken = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      sessionToken: createHash("sha256").update(staffToken).digest("hex"),
      userId: formerStaff.id,
      scope: "admin",
      expires: new Date(Date.now() + 3600000),
    },
  });
  const staffCookie = `${tokenCookie("admin")}=${staffToken}`;
  const staffCsrf = await getAdminCsrf(staffCookie);
  await db.staffProfile.update({
    where: { userId: formerStaff.id },
    data: { active: false },
  });
  assert.equal(
    (await upload({ cookie: staffCookie, "x-csrf-token": staffCsrf })).status,
    401,
  );
  assert.equal((await upload({ origin: "https://other.invalid" })).status, 403);
  const wrongCsrf = "invalid";
  assert.equal((await upload({ "x-csrf-token": wrongCsrf })).status, 403);
  assert.equal(storage.mock.callCount(), 0);
  const legacyCount = await db.mediaAsset.count({
    where: { purpose: "product" },
  });
  assert.equal((await upload()).ok, false);
  assert.equal(storage.mock.callCount(), 1);
  assert.equal(
    await db.auditEvent.count({ where: { entity: "product-photo" } }),
    0,
  );
  assert.equal(await db.product.count({ where: { slug } }), 0);

  storageUnavailable = false;
  const uploaded = await upload();
  assert.equal(uploaded.status, 201);
  const photo = (await uploaded.json()).data.url as string;
  assert.match(photo, /^\/media\/product\/storage-fixture\/[a-f0-9]{64}$/);
  const digest = photo.split("/").at(-1)!;
  const storageUrl = `https://res.cloudinary.com/${cloud}/image/authenticated/v1/products/${slug}/${digest}.webp`;
  assert.equal(
    await db.auditEvent.count({
      where: { entity: "product-photo", entityId: storageUrl },
    }),
    1,
  );
  const read = (cookie?: string, size = "", known = "") =>
    readProductPhoto(
      new Request(origin + photo + size, {
        headers: {
          ...(cookie && { cookie }),
          ...(known && { "if-none-match": known }),
        },
      }),
      slug,
      digest,
      db,
    );
  assert.equal((await read()).status, 404);
  assert.equal((await read(adminCookie)).status, 200);
  // The small copy asks who is there each time, also when the browser has it already.
  const small = await read(adminCookie, "?w=160");
  assert.equal(small.status, 200);
  assert.equal(small.headers.get("content-type"), "image/webp");
  assert.equal(small.headers.get("cache-control"), "private, no-cache");
  const { width } = await sharp(
    Buffer.from(await small.arrayBuffer()),
  ).metadata();
  assert.ok(width && width <= 160);
  const etag = small.headers.get("etag") ?? "";
  assert.ok(etag);
  assert.equal((await read(adminCookie, "?w=160", etag)).status, 304);
  assert.equal((await read(undefined, "?w=160", etag)).status, 404);
  assert.equal((await read(adminCookie, "", etag)).status, 200);
  for (const size of ["?w=480", "?w=", "?w=99999"])
    assert.equal((await read(adminCookie, size)).status, 404);

  const api = createServiceApi(db, admin);
  const managed = (await api.call("admin.products.list", undefined)).find(
    (product) => product.slug === "p",
  );
  assert.ok(managed);
  const draft = {
    ...managed,
    slug,
    image: photo,
    rentalDays: 1,
    visibility: "draft" as const,
    version: 0,
  };
  const save = (product: typeof draft | typeof managed) =>
    api.call("admin.products.save", { idempotencyKey: key(), product });
  await assert.rejects(
    save({ ...draft, slug: "wrong-storage-fixture" }),
    rejects("VALIDATION"),
  );
  const saved = await save(draft);
  assert.equal(saved.image, photo);
  const product = await db.product.findUniqueOrThrow({ where: { slug } });
  const image = await db.productImage.findFirstOrThrow({
    where: { url: storageUrl },
  });
  assert.equal(image.productId, product.id);
  assert.equal(image.position, 0);
  assert.equal((await read()).status, 404);
  assert.equal((await read(adminCookie)).status, 200);
  const published = await save({ ...saved, visibility: "published" });
  const publicPhoto = await read();
  assert.equal(publicPhoto.status, 200);
  assert.equal(publicPhoto.headers.get("content-type"), "image/webp");
  assert.match(publicPhoto.headers.get("cache-control") ?? "", /no-store/);
  const hidden = await save({ ...published, visibility: "draft" });
  assert.equal((await read()).status, 404);
  assert.equal(
    await db.mediaAsset.count({ where: { purpose: "product" } }),
    legacyCount,
  );

  process.env.PRODUCT_IMAGE_STORAGE_URL = `cloudinary://${apiKey}:${apiSecret}@other-fixture-cloud`;
  const stillLinked = await save({
    ...hidden,
    name: "Keep the existing photo",
  });
  assert.equal(stillLinked.image, photo);
  assert.equal(
    (await db.productImage.findUniqueOrThrow({ where: { id: image.id } })).url,
    storageUrl,
  );
});

test("a Supabase connection URL selects private object storage", async (t) => {
  const previous = process.env.PRODUCT_IMAGE_STORAGE_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.PRODUCT_IMAGE_STORAGE_URL;
    else process.env.PRODUCT_IMAGE_STORAGE_URL = previous;
  });
  const secret = ["sb", "secret", randomBytes(24).toString("base64url")].join(
    "_",
  );
  process.env.PRODUCT_IMAGE_STORAGE_URL = `supabase://:${secret}@fixture-project/product-images`;
  const digest = "a".repeat(64);
  const base = "https://fixture-project.supabase.co/storage/v1/object";
  const bucket =
    "https://fixture-project.supabase.co/storage/v1/bucket/product-images";
  const object = `product-images/products/storage-fixture/${digest}.webp`;
  const observed: string[] = [];
  let publicBucket = true;
  t.mock.method(
    globalThis,
    "fetch",
    (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.equal(request.headers.get("apikey") === secret, true);
      assert.equal(request.redirect, "error");
      observed.push(`${request.method} ${request.url}`);
      if (request.url === bucket) {
        return Promise.resolve(Response.json({ public: publicBucket }));
      }
      return Promise.resolve(new Response(null, { status: 200 }));
    },
  );
  const storage = productPhotoStorage({ slug: "storage-fixture", digest });
  assert.equal(storage.url, `${base}/authenticated/${object}`);
  await assert.rejects(storage.upload(new Uint8Array([1])), ApiError);
  assert.deepEqual(observed, [`GET ${bucket}`]);
  publicBucket = false;
  await storage.upload(new Uint8Array([1]));
  await storage.download();
  assert.deepEqual(observed, [
    `GET ${bucket}`,
    `GET ${bucket}`,
    `POST ${base}/${object}`,
    `GET ${base}/authenticated/${object}`,
  ]);
});

/** Orders and blocks around 10-12 March 2031, with hand-written free units. */
const checkDates = { pickupDate: "2031-03-10", returnDate: "2031-03-12" };
type Hold = {
  from: number;
  to: number;
  units?: number;
  as: RentalOrder["status"] | "block";
};
const checkFixtures: Record<
  string,
  { quantity: number; holds: Hold[]; available: number }
> = {
  free: { quantity: 2, holds: [], available: 2 },
  "zero-stock": { quantity: 0, holds: [], available: 0 },
  pending: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "pending" }],
    available: 1,
  },
  confirmed: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "confirmed" }],
    available: 0,
  },
  renting: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "renting" }],
    available: 0,
  },
  returned: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "returned" }],
    available: 1,
  },
  completed: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "completed" }],
    available: 1,
  },
  rejected: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "rejected" }],
    available: 1,
  },
  cancelled: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "cancelled" }],
    available: 1,
  },
  "partly-confirmed": {
    quantity: 3,
    holds: [{ from: 10, to: 12, units: 1, as: "confirmed" }],
    available: 2,
  },
  blocked: {
    quantity: 1,
    holds: [{ from: 10, to: 12, as: "block" }],
    available: 0,
  },
  "partly-blocked": {
    quantity: 3,
    holds: [{ from: 11, to: 11, units: 2, as: "block" }],
    available: 1,
  },
  "order-and-block": {
    quantity: 2,
    holds: [
      { from: 10, to: 11, as: "confirmed" },
      { from: 11, to: 12, as: "block" },
    ],
    available: 0,
  },
  "ends-on-pickup": {
    quantity: 1,
    holds: [{ from: 8, to: 10, as: "confirmed" }],
    available: 0,
  },
  "starts-on-return": {
    quantity: 1,
    holds: [{ from: 12, to: 14, as: "confirmed" }],
    available: 0,
  },
  "covers-range": {
    quantity: 1,
    holds: [{ from: 1, to: 20, as: "renting" }],
    available: 0,
  },
  "day-before": {
    quantity: 1,
    holds: [{ from: 8, to: 9, as: "confirmed" }],
    available: 1,
  },
  "day-after": {
    quantity: 1,
    holds: [{ from: 13, to: 14, as: "block" }],
    available: 1,
  },
  "separate-days": {
    quantity: 2,
    holds: [
      { from: 10, to: 10, as: "confirmed" },
      { from: 12, to: 12, as: "confirmed" },
    ],
    available: 1,
  },
  "separate-days-full": {
    quantity: 1,
    holds: [
      { from: 10, to: 10, as: "confirmed" },
      { from: 12, to: 12, as: "confirmed" },
    ],
    available: 0,
  },
  "shared-day": {
    quantity: 3,
    holds: [
      { from: 10, to: 11, as: "confirmed" },
      { from: 11, to: 12, as: "renting" },
    ],
    available: 1,
  },
  "all-units-held": {
    quantity: 2,
    holds: [{ from: 9, to: 13, units: 2, as: "confirmed" }],
    available: 0,
  },
};
const checkSlug = (name: string) => `check-${name}`;
const orderPath: Partial<
  Record<RentalOrder["status"], RentalOrder["status"][]>
> = {
  confirmed: ["confirmed"],
  renting: ["confirmed", "renting"],
  returned: ["confirmed", "renting", "returned"],
  completed: ["confirmed", "renting", "returned", "completed"],
  rejected: ["rejected"],
  cancelled: ["confirmed", "cancelled"],
};

test("availability check matches a one-item quote for every published product", async () => {
  const day = (value: number) => `2031-03-${String(value).padStart(2, "0")}`;
  const shared = {
    description: "Fixture only",
    category: "Dresses",
    collection: "Tests",
    price: 100000,
    rentalDays: 3,
  };
  const images = {
    create: {
      url: "/images/sakura-muse-dress.png",
      alt: "Fixture",
      position: 0,
    },
  };
  await db.product.create({
    data: {
      ...shared,
      images,
      slug: checkSlug("draft"),
      name: "draft",
      quantity: 5,
      visibility: "draft",
    },
  });
  const api = createServiceApi(db, customer);
  for (const [name, { quantity, holds }] of Object.entries(checkFixtures)) {
    const productSlug = checkSlug(name);
    await db.product.create({
      data: {
        ...shared,
        images,
        slug: productSlug,
        name,
        quantity,
        visibility: "published",
      },
    });
    for (const { from, to, units = 1, as } of holds) {
      const dates = { pickupDate: day(from), returnDate: day(to) };
      if (as === "block") {
        await createServiceApi(db, admin).call("admin.availability.save", {
          idempotencyKey: key(),
          block: {
            ...dates,
            id: "",
            productSlug,
            quantity: units,
            version: 0,
            reason: "PRIVATE reason",
          },
        });
        continue;
      }
      const quote = await api.call("availability.quote", {
        ...dates,
        items: [{ productSlug, quantity: units }],
      });
      let order = await api.call("orders.create", {
        idempotencyKey: key(),
        quoteId: quote.id,
        notes: "PRIVATE note",
      });
      for (const status of orderPath[as] ?? [])
        order = await transition(order, status);
      assert.equal(order.status, as);
    }
  }

  const visitor: ServiceContext = {
    scope: "customer",
    principal: null,
    requestId: key(),
    now: customer.now,
  };
  const unpriced = createServiceApi(db, visitor, {
    mode: null,
    version: "",
    quoteTtlMs: 300000,
  });
  const counts = () =>
    Promise.all([
      db.rentalQuote.count(),
      db.quoteLine.count(),
      db.auditEvent.count(),
    ]);
  const before = await counts();
  const result = await unpriced.call("availability.check", checkDates);
  assert.deepEqual(await counts(), before);

  assert.deepEqual(Object.keys(result).sort(), [
    "checkedAt",
    "items",
    "pickupDate",
    "returnDate",
  ]);
  assert.equal(result.pickupDate, checkDates.pickupDate);
  assert.equal(result.returnDate, checkDates.returnDate);
  assert.equal(result.checkedAt, customer.now.toISOString());
  for (const item of result.items)
    assert.deepEqual(Object.keys(item).sort(), ["available", "productSlug"]);
  const published = await db.product.findMany({
    where: { visibility: "published" },
    select: { slug: true },
    orderBy: { slug: "asc" },
  });
  assert.ok(published.length > 20);
  assert.deepEqual(
    result.items.map(({ productSlug }) => productSlug).sort(),
    published.map(({ slug }) => slug).sort(),
  );
  assert.deepEqual(
    Object.fromEntries(
      result.items
        .filter(({ productSlug }) => productSlug.startsWith("check-"))
        .map(({ productSlug, available }) => [productSlug, available]),
    ),
    Object.fromEntries(
      Object.entries(checkFixtures).map(([name, { available }]) => [
        checkSlug(name),
        available,
      ]),
    ),
  );
  await assert.rejects(
    unpriced.call("availability.quote", {
      ...checkDates,
      items: [{ productSlug: checkSlug("free"), quantity: 1 }],
    }),
    rejects("POLICY_REQUIRED"),
  );

  for (const dates of [
    checkDates,
    { pickupDate: day(11), returnDate: day(11) },
    { pickupDate: day(13), returnDate: day(14) },
  ]) {
    const { items } = await api.call("availability.check", dates);
    for (const { productSlug, available } of items) {
      const quote = api.call("availability.quote", {
        ...dates,
        items: [{ productSlug, quantity: 1 }],
      });
      const label = `${productSlug} ${dates.pickupDate}`;
      if (available >= 1)
        assert.equal((await quote).lines[0].available, available, label);
      else await assert.rejects(quote, rejects("UNAVAILABLE"), label);
    }
  }
});

test("availability check is public, validates dates and stays out of the admin scope", async () => {
  // 17:30 UTC on 1 January is already 2 January in Ho Chi Minh City.
  const visitor: ServiceContext = {
    scope: "customer",
    principal: null,
    requestId: key(),
    now: new Date("2029-01-01T17:30:00Z"),
  };
  const api = createServiceApi(db, visitor);
  const today = { pickupDate: "2029-01-02", returnDate: "2029-01-02" };
  const longest = { pickupDate: "2030-01-01", returnDate: "2031-01-02" };
  for (const dates of [today, longest])
    assert.ok((await api.call("availability.check", dates)).items.length);
  for (const input of [
    {},
    { pickupDate: "2030-01-01" },
    { pickupDate: "2030-02-30", returnDate: "2030-03-01" },
    { pickupDate: "2029-01-01", returnDate: "2029-01-02" },
    { pickupDate: "2030-01-02", returnDate: "2030-01-01" },
    { ...longest, returnDate: "2031-01-03" },
    { ...today, category: "Dresses" },
  ])
    await assert.rejects(
      api.call("availability.check", input as never),
      rejects("VALIDATION"),
      JSON.stringify(input),
    );
  await assert.rejects(
    createServiceApi(db, admin).call("availability.check", today),
    rejects("FORBIDDEN"),
  );
});

test("HTTP availability check allows 120 visitor requests a minute", async (t) => {
  // A fixed clock keeps every request in one rate-limit window.
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2029, 5, 1) });
  const call = (query: Record<string, string>, path = "availability/check") =>
    handleRentalRequest(
      new Request(
        `${process.env.APP_ORIGIN}/api/v1/${path}?${new URLSearchParams(query)}`,
      ),
      path.split("/"),
      db,
    );
  for (const query of [
    {},
    { ...checkDates, returnDate: "2031-03-09" },
    { ...checkDates, category: "Dresses" },
  ] as Record<string, string>[]) {
    const response = await call(query);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "VALIDATION");
  }
  assert.equal(
    (await call(checkDates, "admin/availability/check")).status,
    404,
  );
  for (let request = 4; request <= 120; request += 1) {
    const response = await call(checkDates);
    assert.equal(response.status, 200, `Request ${request}`);
    const body = await response.text();
    assert.doesNotMatch(body, /PRIVATE|orderId|customer|reason/i);
  }
  const limited = await call(checkDates);
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error.code, "UNAVAILABLE");
});

/** Dates relative to the real shop day, because overdue depends on today. */
const day = (offset: number) =>
  new Date(Date.parse(`${rentalToday()}T00:00:00Z`) + offset * 86_400_000);
const iso = (offset: number) => day(offset).toISOString().slice(0, 10);
const live = (context: ServiceContext) =>
  createServiceApi(db, { ...context, now: new Date() });
async function stocked(slug: string, quantity = 1) {
  return db.product.create({
    data: {
      id: slug,
      slug,
      name: slug,
      description: "Fixture only",
      category: "Dresses",
      collection: "Tests",
      price: 100000,
      rentalDays: 3,
      quantity,
      visibility: "published",
      images: {
        create: {
          url: "/images/sakura-muse-dress.png",
          alt: "Fixture",
          position: 0,
        },
      },
    },
  });
}
async function placed(
  slug: string,
  from: number,
  to: number,
  status: RentalOrder["status"],
) {
  const dates = { pickupDate: day(from), returnDate: day(to) };
  return db.rentalOrder.create({
    data: {
      customer: { connect: { id: "c" } },
      contactName: "c",
      contactPhone: "0900000000",
      ...dates,
      total: 100000,
      status,
      quote: {
        create: {
          userId: "c",
          ...dates,
          total: 100000,
          policyLabel: "Fixture",
          policyVersion: "integration-fixture-only",
          expiresAt: new Date(Date.now() + 60_000),
        },
      },
      lines: {
        create: {
          productId: slug,
          productSlug: slug,
          name: slug,
          quantity: 1,
          amount: 100000,
          available: 1,
        },
      },
    },
  });
}
const quote = (slug: string, from: number, to = from) =>
  live(customer).call("availability.quote", {
    pickupDate: iso(from),
    returnDate: iso(to),
    items: [{ productSlug: slug, quantity: 1 }],
  });
const checked = async (slug: string, from: number) =>
  (
    await live(customer).call("availability.check", {
      pickupDate: iso(from),
      returnDate: iso(from),
    })
  ).items.find(({ productSlug }) => productSlug === slug)?.available;
const move = (
  order: { id: string },
  version: number,
  status: RentalOrder["status"],
  noShow?: true,
) =>
  live(admin).call("admin.orders.transition", {
    idempotencyKey: key(),
    orderId: order.id,
    version,
    status,
    note: "Vải bị sờn",
    ...(noShow ? { noShow } : {}),
  });

test("an overdue item holds stock for every date until staff receive it", async () => {
  await stocked("late");
  const overdue = await placed("late", -5, -2, "renting");
  const waiting = await placed("late", 20, 21, "confirmed");
  await assert.rejects(quote("late", 0), rejects("UNAVAILABLE"));
  await assert.rejects(quote("late", 60), rejects("UNAVAILABLE"));
  assert.equal(await checked("late", 60), 0);
  const calendar = () =>
    live(customer).call("availability.calendar", {
      productSlug: "late",
      month: iso(60).slice(0, 7),
    });
  assert.ok((await calendar()).days.every(({ available }) => available === 0));
  const stock = await live(admin).call("admin.availability.stock", {
    productSlug: "late",
    month: iso(60).slice(0, 7),
  });
  assert.ok(stock.days.every(({ reserved }) => reserved === 1));

  const conflictOf = async (id: string) =>
    (await live(admin).call("admin.orders.list", { query: id })).items.find(
      (order) => order.id === id,
    )?.stockConflict;
  assert.deepEqual(await conflictOf(waiting.id), ["late"]);
  assert.equal(await conflictOf(overdue.id), undefined);
  for (const order of await live(customer).call("orders.list", undefined))
    assert.equal("stockConflict" in order, false);

  await move(overdue, 1, "returned");
  assert.equal(await conflictOf(waiting.id), undefined);
  assert.equal((await quote("late", 0)).lines[0].available, 1);
  assert.equal(await checked("late", 60), 1);
});

test("an item due back today is not overdue", async () => {
  await stocked("due-today");
  await placed("due-today", -2, 0, "renting");
  await assert.rejects(quote("due-today", 0), rejects("UNAVAILABLE"));
  assert.equal((await quote("due-today", 1)).lines[0].available, 1);
});

test("cleaning holds stock until ready, and customers only see a return", async () => {
  await stocked("washed");
  const order = await placed("washed", -5, -2, "renting");
  await move(order, 1, "returned");
  await quote("washed", 3);
  await move(order, 2, "cleaning");
  assert.equal(await checked("washed", 60), 0);
  await assert.rejects(quote("washed", 3), rejects("UNAVAILABLE"));
  await assert.rejects(move(order, 3, "returned"), rejects("CONFLICT"));

  const seen = await live(customer).call("orders.get", { orderId: order.id });
  assert.equal(seen.status, "returned");
  assert.deepEqual(
    seen.history.map(({ action }) => action),
    ["Returned"],
  );
  const staffView = await live(admin).call("admin.orders.get", {
    orderId: order.id,
  });
  assert.equal(staffView.status, "cleaning");
  assert.ok(
    staffView.history.some(({ action }) => action === "Cleaning and checking"),
  );

  await move(order, 3, "completed");
  assert.equal((await quote("washed", 3)).lines[0].available, 1);
  const finished = await live(customer).call("orders.get", {
    orderId: order.id,
  });
  assert.deepEqual(
    finished.history.map(({ action, note }) => [action, note]),
    [
      ["Returned", "Vải bị sờn"],
      ["Completed", ""],
    ],
  );

  await stocked("straight-to-wash");
  const direct = await placed("straight-to-wash", -5, -2, "renting");
  await move(direct, 1, "cleaning");
  const masked = await live(customer).call("orders.get", {
    orderId: direct.id,
  });
  assert.deepEqual(
    masked.history.map(({ action, note }) => [action, note]),
    [["Returned", ""]],
  );
});

test("staff see who handled each step, and customers never do", async () => {
  const staffName = "Nhân Viên Riêng Tư";
  const staff = await db.user.findUniqueOrThrow({ where: { id: "owner" } });
  await db.user.update({
    where: { id: "owner" },
    data: { name: staffName },
  });
  try {
    await stocked("handled");
    const shop = live(customer);
    const { id: quoteId } = await quote("handled", 3);
    const input = { idempotencyKey: key(), quoteId, notes: "" };
    const created = await shop.call("orders.create", input);
    const orderId = created.id;
    // Cancelled later, by the customer.
    const pending = await shop.call("orders.create", {
      idempotencyKey: key(),
      quoteId: (await quote("handled", 3)).id,
      notes: "",
    });
    const cancelled = await shop.call("orders.cancel", {
      idempotencyKey: key(),
      orderId: pending.id,
      version: pending.version,
    });
    const saved = await move(created, created.version, "confirmed");
    const opened = await live(admin).call("admin.orders.get", { orderId });
    for (const view of [saved, opened]) {
      assert.deepEqual(
        view.history.map(({ actor }) => actor?.scope),
        ["customer", "admin"],
      );
      assert.equal(view.history[1].actor?.name, staffName);
      assert.equal(view.history[1].actorId, "owner");
      const text = JSON.stringify(view.history);
      assert.ok(!text.includes("@") && !text.includes("phone"));
    }
    const answers = [
      created,
      cancelled,
      // A repeated send, now that staff have confirmed the order.
      await shop.call("orders.create", input),
      await shop.call("orders.get", { orderId }),
      await shop.call("orders.list", undefined),
    ];
    for (const answer of answers) {
      assert.ok(!JSON.stringify(answer).includes(staffName));
      assert.ok(!JSON.stringify(answer).includes('"actor"'));
      for (const order of [answer].flat()) {
        // Other tests add orders without a history straight to the database.
        if (order.id === orderId) assert.ok(order.history.length > 0);
        // Not left out: tabs opened before BL-32 reject an order without the text.
        for (const { actorId } of order.history) assert.equal(actorId, "");
      }
    }
    // The answer to a duplicate leads to the order, and names nobody.
    await assert.rejects(
      shop.call("orders.create", { ...input, idempotencyKey: key() }),
      (error: ApiError) => {
        assert.deepEqual(error.fields, { orderId });
        return error.code === "CONFLICT";
      },
    );
  } finally {
    await db.user.update({
      where: { id: "owner" },
      data: { name: staff.name },
    });
  }
});

test("no-show closes only a confirmed order past pickup and frees its dates", async () => {
  await stocked("missed");
  const missed = await placed("missed", -1, 3, "confirmed");
  await assert.rejects(quote("missed", 1), rejects("UNAVAILABLE"));
  await assert.rejects(move(missed, 1, "renting", true), rejects("CONFLICT"));
  await assert.rejects(
    createServiceApi(db, { ...customer, now: new Date() }).call(
      "admin.orders.transition",
      {
        idempotencyKey: key(),
        orderId: missed.id,
        version: 1,
        status: "cancelled",
        note: "x",
        noShow: true,
      },
    ),
    rejects("FORBIDDEN"),
  );
  const closed = await move(missed, 1, "cancelled", true);
  assert.equal(closed.status, "cancelled");
  assert.ok(
    closed.history.some(({ action }) => action === "Customer did not pick up"),
  );
  assert.equal((await quote("missed", 1)).lines[0].available, 1);

  const today = await placed("missed", 0, 0, "confirmed");
  await assert.rejects(move(today, 1, "cancelled", true), rejects("CONFLICT"));
  assert.equal(
    (await db.rentalOrder.findUniqueOrThrow({ where: { id: today.id } }))
      .status,
    "confirmed",
  );
});

test("started blocks can be extended or ended; new past blocks cannot", async () => {
  await stocked("blocked");
  const block = await db.inventoryBlock.create({
    data: {
      productId: "blocked",
      pickupDate: day(-3),
      returnDate: day(2),
      quantity: 1,
      reason: "Sửa",
      createdById: "owner",
    },
  });
  const save = (
    from: number,
    to: number,
    version: number,
    id = block.id,
    quantity = 1,
  ) =>
    live(admin).call("admin.availability.save", {
      idempotencyKey: key(),
      block: {
        id,
        version,
        productSlug: "blocked",
        pickupDate: iso(from),
        returnDate: iso(to),
        quantity,
        reason: "Sửa",
      },
    });
  assert.equal((await save(-3, 5, 1)).pickupDate, iso(-3));
  await assert.rejects(save(-2, 5, 2), rejects("VALIDATION"));
  await assert.rejects(save(-3, 5, 0, ""), rejects("VALIDATION"));
  await placed("blocked", 8, 9, "confirmed");
  await assert.rejects(save(-3, 8, 2), rejects("UNAVAILABLE"));
  // The overdue item leaves nothing in stock: only edits that free stock may be saved.
  await placed("blocked", -5, -4, "renting");
  assert.equal((await save(-3, 1, 2)).returnDate, iso(1));
  await assert.rejects(save(-3, 2, 3), rejects("UNAVAILABLE"));
  await assert.rejects(save(-3, 1, 3, block.id, 2), rejects("UNAVAILABLE"));
  assert.equal((await save(-3, 0, 3)).returnDate, iso(0));
});

test("only current commitments limit lowering quantity", async () => {
  await stocked("history", 2);
  await db.inventoryBlock.create({
    data: {
      productId: "history",
      pickupDate: day(-60),
      returnDate: day(-50),
      quantity: 2,
      reason: "Cũ",
      createdById: "owner",
    },
  });
  const set = async (quantity: number) => {
    const product = (
      await live(admin).call("admin.products.list", undefined)
    ).find(({ slug }) => slug === "history");
    assert.ok(product);
    return live(admin).call("admin.products.save", {
      idempotencyKey: key(),
      product: { ...product, quantity },
    });
  };
  assert.equal((await set(1)).quantity, 1);
  await placed("history", -5, -2, "renting");
  await placed("history", 5, 6, "confirmed");
  // Two items are now committed on day 5 with one in stock: saving still works.
  assert.equal((await set(1)).quantity, 1);
  await assert.rejects(set(0), rejects("UNAVAILABLE"));
});

test("one incomplete product hides only itself and staff can repair it", async (t) => {
  t.mock.method(console, "error", () => {});
  await stocked("broken");
  const { id: earlierQuote } = await quote("broken", 3);
  assert.equal(await checked("broken", 3), 1);
  await db.product.update({
    where: { id: "broken" },
    data: { category: "Bags", images: { deleteMany: {} } },
  });
  // Calls that skip the page: hidden from the catalog means hidden everywhere.
  const written = () =>
    Promise.all([db.rentalOrder.count(), db.rentalQuote.count()]);
  const before = await written();
  assert.equal(await checked("broken", 3), undefined);
  await assert.rejects(quote("broken", 3), rejects("NOT_FOUND"));
  await assert.rejects(
    live(customer).call("availability.calendar", {
      productSlug: "broken",
      month: iso(3).slice(0, 7),
    }),
    rejects("NOT_FOUND"),
  );
  await assert.rejects(
    live(customer).call("orders.create", {
      idempotencyKey: key(),
      quoteId: earlierQuote,
      notes: "",
    }),
    rejects("UNAVAILABLE"),
  );
  assert.deepEqual(await written(), before);
  const listed = await live(customer).call("catalog.list", {});
  assert.ok(listed.length > 0);
  assert.equal(
    listed.some(({ slug }) => slug === "broken"),
    false,
  );
  await assert.rejects(
    live(customer).call("catalog.get", { slug: "broken" }),
    rejects("NOT_FOUND"),
  );
  const managed = (
    await live(admin).call("admin.products.list", undefined)
  ).find(({ slug }) => slug === "broken");
  assert.equal(managed?.needsRepair, true);
  assert.equal(managed?.category, "Bags");
  const { needsRepair, ...product } = managed!;
  assert.ok(needsRepair);
  const repaired = await live(admin).call("admin.products.save", {
    idempotencyKey: key(),
    product: {
      ...product,
      category: "Dresses",
      image: "/images/sakura-muse-dress.png",
      imageAlt: "Fixture",
      additionalPhotos: [],
    },
  });
  assert.equal(repaired.needsRepair, undefined);
  await live(customer).call("catalog.get", { slug: "broken" });
});

test("health is ok on a migrated database", async () => {
  assert.equal((await healthResponse(db)).status, 200);
});

/** One Staff account. What an older version stored for it must not matter. */
async function staffMember(id: string, permissions: StaffPermission[] = []) {
  const user = await db.user.create({
    data: {
      id,
      name: id,
      email: `${id}@test.invalid`,
      staff: { create: { permissions } },
    },
    include: { staff: true },
  });
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      sessionToken: createHash("sha256").update(token).digest("hex"),
      userId: id,
      scope: "admin",
      expires: new Date(Date.now() + 3_600_000),
    },
  });
  return {
    cookie: `${tokenCookie("admin")}=${token}`,
    context: {
      ...admin,
      principal: principalFromUser(user, "admin"),
    } satisfies ServiceContext,
  };
}

/** Valid input for each staff operation, so only the permission can refuse it. */
const mutationInput = { idempotencyKey: "k", id: "x", version: 1 };
const orderInput = {
  idempotencyKey: "k",
  orderId: "x",
  version: 1,
  note: "n",
};
const adminInputs: Record<
  Extract<OperationName, `admin.${string}`>,
  unknown
> = {
  "admin.products.list": undefined,
  "admin.products.save": {
    idempotencyKey: "k",
    product: {
      slug: "x",
      version: 0,
      name: "x",
      description: "x",
      category: "Dresses",
      collection: "x",
      occasions: [],
      price: 1,
      rentalDays: 1,
      quantity: 1,
      visibility: "draft",
      image: "/images/x.png",
      imageAlt: "x",
    },
  },
  "admin.availability.stock": { month: "2030-01" },
  "admin.availability.save": {
    idempotencyKey: "k",
    block: {
      ...range,
      id: "",
      productSlug: "missing",
      version: 0,
      quantity: 1,
      reason: "x",
    },
  },
  "admin.availability.remove": mutationInput,
  "admin.customers.list": {},
  "admin.customers.get": { customerId: "x" },
  "admin.reviews.list": {},
  "admin.reviews.moderate": {
    ...mutationInput,
    decision: "rejected",
    note: "n",
  },
  "admin.staff.list": undefined,
  "admin.staff.update": { ...mutationInput, active: true },
  "admin.staff.invite": {
    idempotencyKey: "k",
    name: "x",
    email: "table@test.invalid",
  },
  "admin.staff.resend": { idempotencyKey: "k", id: "x" },
  "admin.activity.list": {},
  "admin.orders.list": {},
  "admin.orders.get": { orderId: "x" },
  "admin.orders.summary": undefined,
  "admin.orders.transition": { ...orderInput, status: "confirmed" },
};

/** Every operation not listed is for both roles. */
const forAdminOnly: OperationName[] = [
  "admin.activity.list",
  "admin.staff.invite",
  "admin.staff.list",
  "admin.staff.resend",
  "admin.staff.update",
];

test("BL-82 AC1, AC7: what each role may do, for every staff operation", async () => {
  const operations = Object.keys(inputSchemas).filter((name) =>
    name.startsWith("admin."),
  ) as OperationName[];
  assert.deepEqual(Object.keys(adminInputs).sort(), operations.sort());
  assert.deepEqual(Object.keys(operationPermission).sort(), operations);
  // Stored by an older version: too little for one, too much for the other.
  const narrow = await staffMember("role-narrow", ["reviews_moderate"]);
  const wide = await staffMember("role-wide", [
    "staff_manage",
    "payments_write",
    "content_manage",
  ]);
  const locked = await staffMember("role-locked");
  await db.staffProfile.update({
    where: { userId: "role-locked" },
    data: { active: false },
  });
  const outcome = async (operation: OperationName, context: ServiceContext) => {
    try {
      const input = adminInputs[operation as keyof typeof adminInputs];
      await createServiceApi(db, context).call(operation, input as never);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === "UNAUTHENTICATED") return "signed out";
      if (error.code === "FORBIDDEN") return "refused";
      assert.notEqual(error.code, "VALIDATION", operation);
    }
    return "allowed";
  };
  for (const operation of operations) {
    const staff = forAdminOnly.includes(operation) ? "refused" : "allowed";
    assert.deepEqual(
      {
        operation,
        admin: await outcome(operation, admin),
        narrow: await outcome(operation, narrow.context),
        wide: await outcome(operation, wide.context),
        locked: await outcome(operation, locked.context),
        customer: await outcome(operation, customer),
        nobody: await outcome(operation, { ...admin, principal: null }),
      },
      {
        operation,
        admin: "allowed",
        narrow: staff,
        wide: staff,
        locked: "signed out",
        customer: "refused",
        nobody: "signed out",
      },
    );
  }
  await assert.rejects(
    createServiceApi(db, admin).call("admin.staff.update", {
      ...mutationInput,
      active: true,
      permissions: [],
    } as never),
    rejects("VALIDATION"),
  );
});

test("admin pages check the staff session and permission on the server", async (t) => {
  const logged = t.mock.method(console, "error", () => undefined);
  const access = (href: string, cookie?: string, database = db) =>
    adminAccess(href, new Headers(cookie ? { cookie } : {}), database);
  const reader = await staffMember("page-reader");
  for (const { href, permission } of adminNavigation) {
    assert.equal(await access(href), "signed-out", href);
    assert.equal(
      await access(href, `${tokenCookie("customer")}=${customerSessionToken}`),
      "signed-out",
      href,
    );
    // A customer token sent under the staff cookie name is not a staff session.
    assert.equal(
      await access(href, `${tokenCookie("admin")}=${customerSessionToken}`),
      "signed-out",
      href,
    );
    assert.equal(
      await access(href, reader.cookie),
      permission === "staff:manage" ? "denied" : "allowed",
      href,
    );
  }
  assert.equal(await access("/admin/unknown", reader.cookie), "denied");
  assert.equal(await access("/admin/account", reader.cookie), "allowed");
  assert.equal(await access("/admin/account"), "signed-out");
  assert.equal(
    await access(
      "/admin/account",
      `${tokenCookie("admin")}=${customerSessionToken}`,
    ),
    "signed-out",
  );
  const broken = {
    session: {
      findFirst: () => Promise.reject(new Error("PRIVATE host")),
    },
  } as unknown as typeof db;
  assert.equal(await access("/admin", reader.cookie, broken), "unavailable");
  assert.equal(logged.mock.callCount(), 1);
  assert.doesNotMatch(String(logged.mock.calls[0].arguments[0]), /PRIVATE/);
  await db.staffProfile.update({
    where: { userId: "page-reader" },
    data: { active: false },
  });
  assert.equal(await access("/admin/customers", reader.cookie), "signed-out");
});

test("BL-82 AC2: session and staff list follow the role, not the stored list", async () => {
  const legacy = await staffMember("legacy", ["payments_write"]);
  const response = await handleRentalRequest(
    new Request(`${process.env.APP_ORIGIN}/api/v1/admin/session`, {
      headers: { cookie: legacy.cookie },
    }),
    ["admin", "session"],
    db,
  );
  assert.deepEqual(
    (await response.json()).data.profile.permissions,
    rolePermissions.staff,
  );
  const { members } = await live(admin).call("admin.staff.list", undefined);
  // The list alone has the address, to notice a mistyped invitation.
  assert.equal(
    members.find(({ id }) => id === "legacy")?.email,
    "legacy@test.invalid",
  );
  const roles = new Map(members.map(({ id, role }) => [id, role]));
  assert.equal(roles.get("owner"), "admin");
  assert.equal(roles.get("legacy"), "staff");
  for (const { id, role, permissions } of members) {
    assert.deepEqual(permissions, rolePermissions[role], id);
  }
  // A lock writes the whole role, for a return to an older version of the app.
  const updated = await live(admin).call("admin.staff.update", {
    idempotencyKey: key(),
    id: "legacy",
    version: 1,
    active: false,
  });
  assert.ok(!("email" in updated));
  const stored = await db.staffProfile.findUniqueOrThrow({
    where: { userId: "legacy" },
  });
  assert.deepEqual(stored.permissions, storedRole("staff").permissions);
});

test("the dashboard warns of missing items, and only the Admin sees how the shop does", async () => {
  const product = (id: string, created: number, extra = {}) =>
    db.product.create({
      data: {
        id: `view-${id}`,
        slug: `view-${id}`,
        name: `Món ${id}`,
        description: "Fixture only",
        category: "Dresses",
        collection: "Tests",
        price: 100000,
        rentalDays: 1,
        quantity: 1,
        visibility: "published",
        createdAt: ago(created),
        ...extra,
      },
    });
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
  const order = (
    id: string,
    items: string[],
    [pickup, back]: [number, number],
    status: RentalOrder["status"],
    {
      created = 100,
      ended,
      total = 1000,
    }: Partial<Record<"created" | "ended" | "total", number>> = {},
  ) =>
    db.rentalOrder.create({
      data: {
        id: `view-${id}`,
        customer: { connect: { id: customer.principal!.userId } },
        quote: {
          create: {
            userId: customer.principal!.userId,
            pickupDate: new Date(iso(pickup)),
            returnDate: new Date(iso(back)),
            total,
            policyLabel: "Fixture",
            policyVersion: "fixture",
            expiresAt: ago(-1),
          },
        },
        contactName: "Khách thử",
        contactPhone: "0900000000",
        pickupDate: new Date(iso(pickup)),
        returnDate: new Date(iso(back)),
        total,
        status,
        createdAt: ago(created),
        updatedAt: ago(ended ?? created),
        lines: {
          create: items.map((item) => ({
            productId: `view-${item}`,
            productSlug: `view-${item}`,
            name: `Món ${item}`,
            quantity: 1,
            amount: total,
            available: 1,
          })),
        },
      },
    });
  const read = async (context = admin) =>
    createServiceApi(db, context).call("admin.orders.summary", undefined);
  const before = await read();

  await product("tre", 200); // out and overdue, promised to others
  await product("ranh", 200);
  await product("cu", 200); // last taken long ago
  await product("moi", 5); // too new to judge
  await product("an", 200, { visibility: "draft" });
  await product("cho", 200); // only asked for
  await product("huy", 200); // only cancelled
  await order("tre", ["tre"], [-40, -2], "renting");
  // Seven days count from today: the eighth is left for later.
  await order("sau", ["tre", "ranh"], [6, 6], "confirmed");
  await order("som", ["tre"], [1, 2], "confirmed");
  await order("xa", ["tre"], [7, 8], "confirmed");
  await order("du", ["ranh"], [3, 4], "confirmed");
  await order("cu", ["cu"], [-60, -58], "completed");
  await order("cho-moi", ["cho"], [9, 9], "pending", {
    created: 6,
    total: 5000,
  });
  await order("cho-lau", ["cho"], [10, 10], "pending", {
    created: 7,
    total: 300,
  });
  await order("chua-toi-gio", ["cho"], [10, 10], "pending", {
    created:
      (Date.now() - Date.parse(`${iso(-7)}T23:59:59+07:00`)) / 86_400_000,
    total: 70,
  });
  await order("ky-truoc", ["cho"], [10, 10], "pending", { created: 31 });
  await order("huy", ["huy"], [-20, -19], "cancelled", {
    created: 2,
    ended: 1,
    total: 70000,
  });
  await order("tu-choi", ["huy"], [-20, -19], "rejected", {
    created: 20,
    ended: 13,
  });
  await order("qua-lau", ["huy"], [-20, -19], "cancelled", {
    created: 20,
    ended: 14,
  });

  const after = await read();
  const short = after.queues.find(({ key }) => key === "short");
  const listed = await createServiceApi(db, admin).call("admin.orders.list", {
    queue: "short",
  });
  assert.equal(listed.total, short?.total);
  assert.deepEqual(
    listed.items.map(({ id }) => id).filter((id) => id.startsWith("view-")),
    ["view-som", "view-sau"],
  );
  assert.deepEqual(
    listed.items.find(({ id }) => id === "view-sau")?.stockConflict,
    ["Món tre"],
  );

  assert.ok(before.business && after.business);
  assert.deepEqual(
    after.business.trends.map(({ days, recent, before }) => [
      days,
      recent.length,
      recent[0].date,
      recent.at(-1)?.date,
      before.length,
      before[0].date,
      before.at(-1)?.date,
    ]),
    [
      [7, 7, iso(-6), iso(0), 7, iso(-13), iso(-7)],
      [30, 30, iso(-29), iso(0), 30, iso(-59), iso(-30)],
    ],
  );
  const grew = (name: "newOrders" | "endedOrders" | "orderValue") =>
    [0, 1].flatMap((length) =>
      (["recent", "before"] as const).map((part) => {
        const sum = (summary: typeof after) =>
          summary.business!.trends[length][part].reduce(
            (total, day) => total + day[name],
            0,
          );
        return sum(after) - sum(before);
      }),
    );
  // Last 7 days, the 7 before, last 30, the 30 before. The order sent later in the day
  // seven days ago is in no 7-day figure: this week has not come that far yet.
  assert.deepEqual(grew("newOrders"), [2, 1, 6, 1]);
  assert.deepEqual(grew("endedOrders"), [1, 1, 3, 0]);
  assert.deepEqual(grew("orderValue"), [5000, 300, 5370, 1000]);
  assert.equal(
    after.business.trends[0].recent[0].orderValue -
      before.business.trends[0].recent[0].orderValue,
    5000,
    "on the day it was sent",
  );
  assert.equal(
    after.business.idle.total - before.business.idle.total,
    2,
    "the one last taken long ago and the one only cancelled",
  );
  // Never taken comes first, then the one taken longest ago.
  await db.product.updateMany({
    where: { id: { not: { startsWith: "view-" } } },
    data: { visibility: "draft" },
  });
  assert.deepEqual((await read()).business?.idle, {
    total: 2,
    products: [
      { slug: "view-huy", name: "Món huy", image: "", lastPickup: null },
      { slug: "view-cu", name: "Món cu", image: "", lastPickup: iso(-60) },
    ],
  });

  // Staff get the work, not a trace of the figures.
  const staff = await staffMember("view-staff");
  const seen = await read(staff.context as typeof admin);
  assert.equal("business" in seen, false);
  assert.deepEqual(seen.queues, after.queues);
  assert.deepEqual(seen.week, after.week);
});

test("thousands of orders and customers stay paged, searchable and under 100 KB", async () => {
  const earlier = await live(admin).call("admin.orders.list", {
    queue: "short",
  });
  assert.equal(earlier.items.length, earlier.total);
  // Several long-named items per order, and too few of them, so warnings are included.
  // Neither products, lines nor photos are stored in the order they are shown in.
  for (const number of [3, 1, 2])
    await db.product.create({
      data: {
        id: `bulk-${number}`,
        slug: `bulk-${number}`,
        name: `Đầm dạ hội đính kết hoa anh đào phiên bản giới hạn số ${number} ${"x".repeat(40)}`,
        description: "Fixture only",
        category: "Dresses",
        collection: "Tests",
        price: 100000,
        rentalDays: 3,
        quantity: 1,
        images: {
          create: [1, 0].map((position) => ({
            url: `/images/bulk-${number}-${position}.png`,
            alt: "Ảnh thử",
            position,
          })),
        },
      },
    });
  await db.$executeRaw`
    INSERT INTO "User" ("id", "name", "phone", "createdAt", "updatedAt")
    SELECT 'bulk-' || n, 'Nguyễn Thị Đoan Trang ' || n, '09' || lpad(n::text, 8, '0'), now(), now()
    FROM generate_series(1, 1000) n`;
  await db.$executeRaw`
    INSERT INTO "RentalQuote" ("id", "userId", "pickupDate", "returnDate", "total", "policyLabel", "policyVersion", "expiresAt")
    SELECT 'bulk-' || n, 'bulk-' || (n % 1000 + 1), ${iso(0)}::date + (n % 9 - 4), ${iso(0)}::date + (n % 9 - 2), 300000, 'Fixture', 'fixture', now() + interval '1 day'
    FROM generate_series(1, 3200) n`;
  // One shared creation time makes the order depend on the tie-break alone.
  await db.$executeRaw`
    INSERT INTO "RentalOrder" ("id", "customerId", "quoteId", "contactName", "contactPhone", "pickupDate", "returnDate", "total", "notes", "status", "createdAt", "updatedAt")
    SELECT q."id", q."userId", q."id", 'Nguyễn Thị Đoan Trang ' || row_number() OVER (), '+84 912-000-' || lpad((row_number() OVER ())::text, 4, '0'), q."pickupDate", q."returnDate", 300000, repeat('Ghi chú dài. ', 40),
      (ARRAY['pending','confirmed','renting','cleaning','completed'])[length(q."id") % 2 + 1 + abs(hashtext(q."id")) % 4]::"RentalStatus",
      '2028-01-01T00:00:00Z', now()
    FROM "RentalQuote" q WHERE q."id" LIKE 'bulk-%'`;
  await db.$executeRaw`
    INSERT INTO "OrderLine" ("id", "orderId", "productId", "productSlug", "name", "quantity", "amount", "available")
    SELECT o."id" || p."id", o."id", p."id", p."slug", p."name", 1, 100000, 1
    FROM "RentalOrder" o CROSS JOIN "Product" p
    WHERE o."id" LIKE 'bulk-%' AND p."id" LIKE 'bulk-%'
    ORDER BY p."id" DESC`;
  assert.ok((await db.rentalOrder.count()) >= 3200);

  const staff = await staffMember("bulk-reader");
  const size = async (path: string) => {
    const started = performance.now();
    const response = await handleRentalRequest(
      new Request(`${process.env.APP_ORIGIN}/api/v1/${path}`, {
        headers: { cookie: staff.cookie },
      }),
      path.split("?")[0].split("/"),
      db,
    );
    const body = await response.text();
    assert.equal(response.status, 200, path);
    const bytes = Buffer.byteLength(body);
    console.log(
      `${path}: ${bytes} bytes, ${Math.round(performance.now() - started)} ms`,
    );
    return bytes;
  };
  const session = await size("admin/session");
  for (const path of [
    "admin/orders/summary",
    "admin/orders",
    "admin/orders?query=doan%20trang&page=80",
    "admin/customers",
  ])
    assert.ok(session + (await size(path)) < 102_400, path);

  // Every bulk item is out with no known end, so all of the week's handovers are short.
  const short = new Set([
    ...earlier.items.map(({ id }) => id),
    ...(
      await db.rentalOrder.findMany({
        where: { status: "confirmed", id: { startsWith: "bulk-" } },
      })
    )
      .filter(({ id, pickupDate }) => {
        const day = pickupDate.toISOString().slice(0, 10);
        return id !== "bulk-1" && day >= iso(0) && day <= iso(6);
      })
      .map(({ id }) => id),
    "bulk-1",
  ]);
  // Picked up and returned on the same day: in both of today's queues.
  await placed("bulk-1", 0, 0, "confirmed");
  const api = live(admin);
  const summary = await api.call("admin.orders.summary", undefined);
  assert.equal(summary.today, iso(0));
  const queued: Record<string, (order: RentalOrder) => boolean> = {
    pending: ({ status }) => status === "pending",
    pickup: ({ status, pickupDate }) =>
      status === "confirmed" && pickupDate === iso(0),
    missed: ({ status, pickupDate }) =>
      status === "confirmed" && pickupDate < iso(0),
    return: ({ status, pickupDate, returnDate }) =>
      returnDate === iso(0) &&
      (status === "renting" ||
        (status === "confirmed" && pickupDate >= iso(0))),
    overdue: ({ status, returnDate }) =>
      status === "renting" && returnDate < iso(0),
    cleaning: ({ status }) => status === "cleaning",
    short: ({ id }) => short.has(id),
  };
  const everything = (await db.rentalOrder.findMany()).map(
    (order) =>
      ({
        id: order.id,
        status: order.status,
        pickupDate: order.pickupDate.toISOString().slice(0, 10),
        returnDate: order.returnDate.toISOString().slice(0, 10),
      }) as RentalOrder,
  );
  // The first photo by position, or none.
  const photos = await db.productImage.findMany({
    orderBy: { position: "asc" },
    include: { product: { select: { slug: true } } },
  });
  const coverOf = (slug: string) =>
    photos.find(({ product }) => product.slug === slug)?.url ?? "";
  const inQueues: { id: string }[] = [];
  for (const [index, key] of orderQueueKeys.entries()) {
    const expected = everything.filter(queued[key]).length;
    const queue = summary.queues[index];
    assert.equal(queue.key, key);
    assert.equal(queue.total, expected, key);
    assert.ok(expected > 0, key);
    const list = await api.call("admin.orders.list", { queue: key });
    assert.equal(list.total, expected, key);
    inQueues.push(...list.items);
    // The first one stands for the order, so the order of the names is fixed too.
    for (const { id, products } of list.items.slice(0, 4))
      assert.deepEqual(
        products,
        (
          await db.orderLine.findMany({
            where: { orderId: id },
            orderBy: [{ name: "asc" }, { id: "asc" }],
          })
        ).map(({ name, productSlug }) => ({
          name,
          image: coverOf(productSlug),
        })),
        id,
      );
    // Older fixtures come before the bulk ones wherever the longest wait leads.
    for (const { id, products } of list.items.slice(0, 4))
      if (id.startsWith("bulk-"))
        assert.match(products[0].image, /^\/images\/bulk-1-0/, key);
  }

  assert.ok(inQueues.some(({ id }) => id.startsWith("bulk-")));

  // The dashboard's week starts today and agrees with today's two queues.
  const totalOf = (key: string) =>
    summary.queues.find((queue) => queue.key === key)?.total;
  assert.deepEqual(
    summary.week.map(({ date }) => date),
    Array.from({ length: 7 }, (_, day) => iso(day)),
  );
  for (const [day, { date, pickups, returns }] of summary.week.entries()) {
    const expected = {
      pickups: everything.filter(
        ({ status, pickupDate }) =>
          status === "confirmed" && pickupDate === date,
      ).length,
      returns: everything.filter(
        ({ status, pickupDate, returnDate }) =>
          returnDate === date &&
          (status === "renting" ||
            (status === "confirmed" && pickupDate >= iso(0))),
      ).length,
    };
    assert.deepEqual({ pickups, returns }, expected, date);
    if (day === 0) {
      assert.equal(pickups, totalOf("pickup"));
      assert.equal(returns, totalOf("return"));
    }
  }
  const lines = await db.orderLine.findMany({ include: { order: true } });
  const pieces = (keep: (line: (typeof lines)[number]) => boolean) =>
    lines.filter(keep).reduce((sum, { quantity }) => sum + quantity, 0);
  const { business } = summary;
  assert.ok(business);
  const taken = ["renting", "cleaning", "returned", "completed"];
  const recent = (line: (typeof lines)[number]) => {
    const pickup = line.order.pickupDate.toISOString().slice(0, 10);
    return (
      taken.includes(line.order.status) && pickup > iso(-30) && pickup <= iso(0)
    );
  };
  const slugs = new Map(
    (await db.product.findMany()).map(({ id, slug }) => [id, slug]),
  );
  assert.ok(
    business.topProducts.length > 0 && business.topProducts.length <= 3,
  );
  for (const { slug, quantity } of business.topProducts)
    assert.equal(
      quantity,
      pieces((line) => slugs.get(line.productId) === slug && recent(line)),
      slug,
    );
  for (const { slug, image } of business.topProducts)
    assert.equal(image, coverOf(slug), slug);

  const all = await db.rentalOrder.count();
  const seen = new Set<string>();
  const first = await api.call("admin.orders.list", {});
  for (let page = 1; page <= Math.ceil(all / 20); page += 1)
    for (const { id } of (await api.call("admin.orders.list", { page })).items)
      seen.add(id);
  assert.equal(first.total, all);
  assert.equal(seen.size, all);
  const past = await api.call("admin.orders.list", { page: 9999 });
  assert.equal(past.page, Math.ceil(all / 20));
  assert.ok(past.items.length);

  const target = await db.rentalOrder.findUniqueOrThrow({
    where: { id: "bulk-3021" },
  });
  const digits = target.contactPhone.replace(/\D/g, "");
  for (const query of [
    target.id.toUpperCase(),
    target.contactName,
    target.contactName
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace("Đ", "D")
      .toLowerCase(),
    target.contactPhone,
    digits.slice(-8),
  ]) {
    const found = await api.call("admin.orders.list", { query });
    assert.ok(
      found.items.some(({ id }) => id === target.id),
      query,
    );
    assert.ok(found.total < 12, query);
  }
  for (const query of ["%", "_", "'; DROP TABLE x --", "\\"])
    assert.deepEqual(await api.call("admin.orders.list", { query }), {
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
  const ranged = await api.call("admin.orders.list", {
    status: "pending",
    dateKind: "returnDate",
    from: iso(1),
    to: iso(2),
  });
  assert.equal(
    ranged.total,
    everything.filter(
      ({ status, returnDate }) =>
        status === "pending" && returnDate >= iso(1) && returnDate <= iso(2),
    ).length,
  );
  const history = await api.call("admin.orders.list", {
    customerId: target.customerId,
  });
  assert.equal(
    history.total,
    await db.rentalOrder.count({ where: { customerId: target.customerId } }),
  );
  const customers = await api.call("admin.customers.list", {
    query: "doan trang 99",
  });
  assert.equal(customers.total, 11);
  assert.ok(
    !(await api.call("admin.customers.list", { query: "owner" })).total,
  );

  for (const input of [
    { page: 0 },
    { page: "x" },
    { queue: "unknown" },
    { status: "unknown" },
    { from: "2030-02-30" },
    { from: "0000-01-01" },
    { query: "a\0" },
    { customerId: "a\0" },
    { query: "x".repeat(101) },
    { extra: "1" },
  ])
    await assert.rejects(
      api.call("admin.orders.list", input as never),
      rejects("VALIDATION"),
      JSON.stringify(input),
    );
  await assert.rejects(
    api.call("admin.orders.get", { orderId: "missing" }),
    rejects("NOT_FOUND"),
  );
});

test("reviews are paged and filtered on the server", async () => {
  const completed = await db.rentalOrder.findMany({
    where: { id: { startsWith: "bulk-" }, status: "completed" },
    take: 25,
  });
  assert.equal(completed.length, 25);
  const before = await live(admin).call("admin.reviews.list", {});
  await db.customerReview.createMany({
    data: completed.map(({ id, customerId }) => ({
      orderId: id,
      customerId,
      rating: 5,
      story: "Fixture",
      moderation: "rejected",
      createdAt: new Date("2028-01-01T00:00:00Z"),
    })),
  });
  const first = await live(admin).call("admin.reviews.list", {});
  assert.equal(first.total, before.total + 25);
  assert.equal(first.items.length, 20);
  const pages = await Promise.all(
    [1, 2].map((page) =>
      live(admin).call("admin.reviews.list", { page, moderation: "rejected" }),
    ),
  );
  const ids = pages.flatMap(({ items }) => items.map(({ id }) => id));
  assert.equal(new Set(ids).size, pages[0].total);
  assert.ok(
    pages.every(({ items }) =>
      items.every(({ moderation }) => moderation === "rejected"),
    ),
  );
});

/** A signed-in visitor sending real HTTP requests to the handler. */
async function visitor(id: string, scope: "customer" | "admin" = "customer") {
  if (scope === "customer")
    await db.user.create({
      data: { id, name: id, phone: "0900000000", email: id + "@test.invalid" },
    });
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      sessionToken: createHash("sha256").update(token).digest("hex"),
      userId: id,
      scope,
      expires: new Date(Date.now() + 3600000),
    },
  });
  const origin = process.env.APP_ORIGIN ?? "";
  const cookie = `${tokenCookie(scope)}=${token}`;
  const { csrfToken = "" } = await sessionContext(
    db,
    new Request(origin, { headers: { cookie } }),
    scope,
  );
  const send = async (
    path: string,
    body?: Record<string, unknown>,
    idempotencyKey: string = key(),
    database = db,
  ) => {
    const response = await handleRentalRequest(
      new Request(`${origin}/api/v1/${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          origin,
          "content-type": "application/json",
          "x-csrf-token": csrfToken,
          "idempotency-key": idempotencyKey,
        },
        body: body && JSON.stringify(body),
      }),
      path.split("?")[0].split("/"),
      database,
    );
    const { data, error } = await response.json();
    return { status: response.status, data, error };
  };
  const quote = (slug: string, dates = range) =>
    // Quotes have no idempotency key.
    send(
      "availability/quotes",
      { ...dates, items: [{ productSlug: slug, quantity: 1 }] },
      "",
    );
  const order = (quoteId: string, notes = "Fixture") =>
    send("me/orders", { quoteId, notes });
  return { id, send, quote, order };
}
type Reply = Awaited<ReturnType<Awaited<ReturnType<typeof visitor>>["send"]>>;
const visitors = (prefix: string, count: number) =>
  Promise.all(
    Array.from({ length: count }, (_, index) => visitor(`${prefix}-${index}`)),
  );
const statuses = (replies: Reply[]) => replies.map(({ status }) => status);
const busyReply = {
  code: "UNAVAILABLE",
  message: "Many requests are being processed. Please send again.",
  fields: {},
};
const soldOutMessage =
  "Items are no longer available for these dates. Please check again.";

for (const [name, people, productCount, rounds] of [
  ["8 customers and one product", 8, 1, 10],
  ["8 customers and 8 products", 8, 8, 10],
  ["16 customers and one product", 16, 1, 3],
] as const)
  test(`simultaneous requests succeed: ${name}`, async (t) => {
    t.mock.method(console, "error", () => {});
    const prefix = `rush-${people}-${productCount}`;
    const products = Array.from(
      { length: productCount },
      (_, index) => `${prefix}-p${index}`,
    );
    await Promise.all(products.map((slug) => stocked(slug, 500)));
    const crowd = await visitors(prefix, people);
    const accepted = (reply: Reply) => {
      if (people > 8 && reply.status === 503)
        assert.deepEqual(reply.error, busyReply);
      else assert.equal(reply.status, 200, JSON.stringify(reply.error));
      return reply.status === 200;
    };
    for (let round = 0; round < rounds; round++) {
      const quotes = await Promise.all(
        crowd.map(({ quote }, index) => quote(products[index % productCount])),
      );
      const ready = crowd.flatMap((person, index) =>
        accepted(quotes[index])
          ? [{ person, quoteId: quotes[index].data.id as string }]
          : [],
      );
      const orders = await Promise.all(
        ready.map(({ person, quoteId }) => person.order(quoteId)),
      );
      const sent = ready.filter((_, index) => accepted(orders[index]));
      const stored = await db.rentalOrder.findMany({
        where: { quoteId: { in: ready.map(({ quoteId }) => quoteId) } },
      });
      assert.deepEqual(
        stored.map(({ quoteId }) => quoteId).sort(),
        sent.map(({ quoteId }) => quoteId).sort(),
      );
      assert.ok(stored.every(({ status }) => status === "pending"));
    }
  });

test("one customer can send 8 quotes at once", async () => {
  await stocked("rush-own", 500);
  for (let round = 0; round < 10; round++) {
    const person = await visitor(`rush-own-${round}`);
    const quotes = await Promise.all(
      Array.from({ length: 8 }, () => person.quote("rush-own")),
    );
    assert.deepEqual(statuses(quotes), Array(8).fill(200));
    const orders = await Promise.all(
      quotes.map(({ data }) => person.order(data.id)),
    );
    assert.deepEqual(statuses(orders), Array(8).fill(200));
    const stored = await db.rentalOrder.findMany({
      where: { customerId: person.id, status: "pending" },
    });
    assert.equal(new Set(stored.map(({ quoteId }) => quoteId)).size, 8);
    assert.equal(stored.length, 8);
  }
});

test("8 sends of one request make one order; other keys and data conflict", async () => {
  await stocked("repeat", 500);
  const person = await visitor("repeat");
  for (let round = 0; round < 3; round++) {
    const { data: quote } = await person.quote("repeat");
    const requestKey = key();
    const body = { quoteId: quote.id, notes: "Fixture" };
    const replies = await Promise.all(
      Array.from({ length: 8 }, () =>
        person.send("me/orders", body, requestKey),
      ),
    );
    assert.deepEqual(statuses(replies), Array(8).fill(200));
    assert.equal(new Set(replies.map(({ data }) => data.id)).size, 1);
    const orderId = replies[0].data.id;
    assert.equal(
      await db.rentalOrder.count({ where: { quoteId: quote.id } }),
      1,
    );
    assert.equal(
      await db.auditEvent.count({
        where: { orderId, action: "Request submitted" },
      }),
      1,
    );
    assert.equal(
      await db.idempotencyRecord.count({ where: { key: requestKey } }),
      1,
    );
    const changed = await person.send(
      "me/orders",
      { ...body, notes: "Different" },
      requestKey,
    );
    assert.equal(changed.status, 409);
    assert.equal(changed.error.code, "CONFLICT");

    const { data: shared } = await person.quote("repeat");
    const rivals = await Promise.all(
      Array.from({ length: 8 }, () => person.order(shared.id)),
    );
    const lost = rivals.filter(({ status }) => status !== 200);
    assert.equal(lost.length, 7);
    for (const { status, error } of lost) {
      assert.equal(status, 409);
      assert.equal(error.message, "This quote already belongs to an order.");
    }
  }
});

test("a request that stays in conflict writes nothing and can be sent again", async (t) => {
  await stocked("busy", 5);
  const person = await visitor("busy");
  const { data: quote } = await person.quote("busy");
  let attempts = 0;
  // Every attempt does its real work, then fails the way a COMMIT conflict does.
  const conflicting = new Proxy(db, {
    get: (target, property) =>
      property === "$transaction"
        ? (work: (tx: unknown) => Promise<unknown>, options: object) =>
            target.$transaction(async (tx) => {
              await work(tx);
              attempts += 1;
              throw Object.assign(
                new Error("PRIVATE", {
                  cause: { kind: "TransactionWriteConflict" },
                }),
                { name: "DriverAdapterError" },
              );
            }, options)
        : Reflect.get(target, property),
  });
  const log = t.mock.method(console, "error", () => {});
  // Shortest waits: only the number of attempts matters here.
  t.mock.method(Math, "random", () => 0);
  const requestKey = key();
  const body = { quoteId: quote.id, notes: "Fixture" };
  const counts = async () => [
    await db.rentalOrder.count({ where: { customerId: person.id } }),
    await db.auditEvent.count({ where: { actorId: person.id } }),
    await db.idempotencyRecord.count({ where: { actorId: person.id } }),
  ];
  const failed = await person.send("me/orders", body, requestKey, conflicting);
  assert.equal(failed.status, 503);
  assert.deepEqual(failed.error, busyReply);
  assert.equal(attempts, 8);
  assert.equal(log.mock.callCount(), 1);
  assert.doesNotMatch(String(log.mock.calls[0].arguments[0]), /PRIVATE/);
  assert.deepEqual(await counts(), [0, 0, 0]);
  const again = await person.send("me/orders", body, requestKey);
  assert.equal(again.status, 200);
  assert.deepEqual(await counts(), [1, 1, 1]);
});

const approve = (
  staff: Awaited<ReturnType<typeof visitor>>,
  order: { id: string; version: number },
) =>
  staff.send("admin/orders/transitions", {
    orderId: order.id,
    version: order.version,
    status: "confirmed",
    note: "Fixture approval",
  });

test("4 pending requests for the last item allow one approval", async () => {
  await stocked("last", 1);
  const [staff, crowd] = await Promise.all([
    visitor("owner", "admin"),
    visitors("last", 4),
  ]);
  const quotes = await Promise.all(crowd.map(({ quote }) => quote("last")));
  assert.deepEqual(statuses(quotes), Array(4).fill(200));
  const orders = await Promise.all(
    crowd.map(({ order }, index) => order(quotes[index].data.id)),
  );
  assert.deepEqual(statuses(orders), Array(4).fill(200));
  const approvals = await Promise.all(
    orders.map(({ data }) => approve(staff, data)),
  );
  const refused = approvals.filter(({ status }) => status !== 200);
  assert.equal(refused.length, 3);
  for (const { status, error } of refused) {
    assert.equal(status, 409);
    assert.equal(error.message, soldOutMessage);
  }
  const stored = await db.rentalOrder.groupBy({
    by: ["status"],
    where: { customerId: { startsWith: "last-" } },
    _count: true,
    orderBy: { status: "asc" },
  });
  assert.deepEqual(
    Object.fromEntries(stored.map(({ status, _count }) => [status, _count])),
    { pending: 3, confirmed: 1 },
  );
});

test("two approvals of one order: the second sees a version conflict", async () => {
  await stocked("twice", 500);
  const staff = await visitor("owner", "admin");
  const person = await visitor("twice");
  for (let round = 0; round < 10; round++) {
    const { data: quote } = await person.quote("twice");
    const { data: order } = await person.order(quote.id);
    const replies = await Promise.all([
      approve(staff, order),
      approve(staff, order),
    ]);
    assert.deepEqual(statuses(replies).sort(), [200, 409]);
    assert.equal(
      replies.find(({ status }) => status === 409)?.error.message,
      "This record changed. Refresh it before trying again.",
    );
  }
});

for (const quantity of [500, 4])
  test(`mixed traffic never confirms more than ${quantity} units`, async () => {
    const slug = `mixed-${quantity}`;
    const rounds = 3;
    await stocked(slug, quantity);
    const staff = await visitor("owner", "admin");
    const crowd = await visitors(slug, 3);
    // Three overlapping ranges that share 3 June.
    const dates = [1, 2, 3].map((day) => ({
      pickupDate: `2030-06-0${day}`,
      returnDate: `2030-06-0${day + 2}`,
    }));
    const quoteAll = async () => {
      const replies = await Promise.all(
        crowd.map(({ quote }, index) => quote(slug, dates[index])),
      );
      assert.deepEqual(statuses(replies), [200, 200, 200]);
      return replies.map(({ data }) => data.id as string);
    };
    const waiting: { id: string; version: number }[][] = [];
    const quoted: string[][] = [];
    for (let round = 0; round < rounds; round++) {
      const ids = await quoteAll();
      const orders = await Promise.all(
        crowd.map(({ order }, index) => order(ids[index])),
      );
      assert.deepEqual(statuses(orders), [200, 200, 200]);
      waiting.push(orders.map(({ data }) => data));
      quoted.push(await quoteAll());
    }
    for (let round = 0; round < rounds; round++) {
      const replies = await Promise.all(
        crowd.flatMap((person, index) => [
          person.order(quoted[round][index]),
          person.quote(slug, dates[index]),
          person.send(
            `availability/check?${new URLSearchParams(dates[index])}`,
          ),
          approve(staff, waiting[round][index]),
        ]),
      );
      for (const { status, error } of replies)
        if (quantity === 500) assert.equal(status, 200, JSON.stringify(error));
        else if (status !== 200) {
          assert.equal(status, 409);
          assert.equal(error.message, soldOutMessage);
        }
    }
    const confirmed = await db.orderLine.findMany({
      where: { productId: slug, order: { status: "confirmed" } },
      include: { order: true },
    });
    assert.equal(confirmed.length, Math.min(quantity, rounds * 3));
    for (let date = 1; date <= 5; date++) {
      const at = new Date(`2030-06-0${date}T00:00:00Z`);
      const held = confirmed
        .filter(({ order }) => order.pickupDate <= at && order.returnDate >= at)
        .reduce((total, line) => total + line.quantity, 0);
      assert.ok(held <= quantity, `${held} units confirmed on day ${date}`);
    }
  });

async function mailbox(t: TestContext) {
  await db.orderNotification.deleteMany();
  return mailServer(t);
}
const queued = () =>
  db.orderNotification.findMany({ orderBy: [{ createdAt: "asc" }] });

test("no order email is stored or sent while email is off", async () => {
  await db.orderNotification.deleteMany();
  await stocked("mail-off", 9);
  await book(customer, "mail-off");
  await sendDueNotifications(db);
  assert.deepEqual(await queued(), []);
});

test("order emails reach the customer and the shop once, without contact details", async (t) => {
  const { messages } = await mailbox(t);
  await stocked("mail", 9);
  const quoted = await createServiceApi(db, customer).call(
    "availability.quote",
    { ...range, items: [{ productSlug: "mail", quantity: 1 }] },
  );
  const input = {
    idempotencyKey: key(),
    quoteId: quoted.id,
    notes: "Ghi chú riêng",
  };
  const api = createServiceApi(db, customer);
  const order = await api.call("orders.create", input);
  await api.call("orders.create", input);
  assert.equal((await queued()).length, 2);
  await Promise.all([sendDueNotifications(db), sendDueNotifications(db)]);
  await sendDueNotifications(db);
  assert.deepEqual(messages.map(({ to }) => to.join()).sort(), [
    "a@test.invalid,b@test.invalid",
    "c@test.invalid",
  ]);
  for (const { text } of messages) {
    assert.match(text, new RegExp(order.id));
    assert.match(text, /01\/06\/2030/);
    assert.doesNotMatch(text, /09\d{8}|Ghi chú riêng/);
  }
  const customerMail = messages.find(({ to }) => to[0] === "c@test.invalid");
  assert.doesNotMatch(customerMail?.text ?? "", /admin/);

  // Cancelled before the "confirmed" email left: that one would no longer be true.
  await transition(await transition(order, "confirmed"), "cancelled");
  await sendDueNotifications(db);
  const rows = await queued();
  assert.deepEqual(
    rows
      .map(({ event, status, lastError }) => [event, status, lastError])
      .sort(),
    [
      ["customer.order_cancelled", "sent", null],
      ["customer.order_confirmed", "failed", "OUTDATED"],
      ["customer.order_received", "sent", null],
      ["staff.order_requested", "sent", null],
    ],
  );
  assert.equal(messages.length, 3);
});

test("each decision queues its own email, and handover steps queue none", async (t) => {
  await mailbox(t);
  await stocked("mail-steps", 9);
  /** What was queued since the last look. */
  const fresh = async () => {
    const events = (await queued()).map(({ event }) => event).sort();
    await db.orderNotification.deleteMany();
    return events;
  };
  let order = await book(customer, "mail-steps");
  await fresh();
  for (const [status, expected] of [
    ["confirmed", ["customer.order_confirmed"]],
    ["renting", []],
    ["cleaning", []],
    ["completed", []],
  ] as const) {
    order = await transition(order, status);
    assert.deepEqual(await fresh(), expected);
  }
  for (const status of ["rejected", "cancelled"] as const) {
    const closing = await book(customer, "mail-steps");
    await fresh();
    await transition(closing, status);
    assert.deepEqual(await fresh(), [`customer.order_${status}`]);
  }
});

test("a refused order change queues no email", async (t) => {
  await mailbox(t);
  await stocked("mail-refused", 1);
  const order = await book(customer, "mail-refused");
  await db.orderNotification.deleteMany();
  await assert.rejects(transition(order, "returned"), rejects("CONFLICT"));
  assert.deepEqual(await queued(), []);
});

test("BL-81 AC3-4: an old pending change still blocks the order; old paths are gone", async () => {
  await stocked("old-change", 1);
  const order = await book(customer, "old-change");
  const change = await db.orderChange.create({
    data: {
      orderId: order.id,
      kind: "cancel",
      pickupDate: new Date(order.pickupDate),
      returnDate: new Date(order.returnDate),
      reason: "Đổi kế hoạch",
    },
  });
  await assert.rejects(transition(order, "confirmed"), (error: ApiError) => {
    assert.equal(error.message, "Resolve the pending change request first.");
    return error.code === "CONFLICT";
  });
  await db.orderChange.update({
    where: { id: change.id },
    data: { status: "rejected" },
  });
  assert.equal((await transition(order, "confirmed")).status, "confirmed");

  for (const [method, path] of [
    ["POST", "me/orders/change"],
    ["POST", "admin/orders/resolve"],
    ["GET", "admin/payments"],
    ["POST", "admin/payments/record"],
    ["GET", "admin/content"],
    ["POST", "admin/content/save"],
  ]) {
    const response = await handleRentalRequest(
      new Request(`${process.env.APP_ORIGIN}/api/v1/${path}`, { method }),
      path.split("/"),
      db,
    );
    assert.equal(response.status, 404, path);
  }
});

test("a failing email service keeps the order, retries later and then gives up", async (t) => {
  const { messages, state } = await mailbox(t);
  const log = t.mock.method(console, "error", () => {});
  state.refuse = "@";
  await stocked("mail-down", 9);
  const order = await book(customer, "mail-down");
  assert.equal(order.status, "pending");
  await db.orderNotification.deleteMany({
    where: { event: "staff.order_requested" },
  });
  let now = Date.now();
  const run = () => sendDueNotifications(db, () => new Date(now));
  await run();
  await run();
  let [row] = await queued();
  assert.deepEqual([row.status, row.attempts], ["pending", 1]);
  assert.doesNotMatch(String(log.mock.calls[0].arguments[0]), /PRIVATE|@/);
  now += 61_000;
  state.refuse = "";
  await run();
  [row] = await queued();
  assert.deepEqual([row.status, row.attempts], ["sent", 2]);
  assert.equal(messages.length, 1);

  state.refuse = "@";
  await db.orderNotification.update({
    where: { id: row.id },
    data: { status: "pending", attempts: 0, nextAttemptAt: new Date(now) },
  });
  for (let i = 0; i < 7; i++) {
    await run();
    now += 121 * 60_000;
  }
  [row] = await queued();
  assert.deepEqual([row.status, row.attempts], ["failed", 5]);
  await db.orderNotification.update({
    where: { id: row.id },
    data: { status: "pending", attempts: 0 },
  });
  now += 86_400_000;
  await run();
  [row] = await queued();
  assert.deepEqual([row.status, row.lastError], ["failed", "EXPIRED"]);
});

test("orders still work when email is on before its migration", async (t) => {
  await mailbox(t);
  const log = t.mock.method(console, "error", () => {});
  await db.$executeRawUnsafe(
    'ALTER TABLE "OrderNotification" RENAME TO "OrderNotificationAway"',
  );
  try {
    await stocked("mail-early", 9);
    assert.equal((await book(customer, "mail-early")).status, "pending");
    await sendDueNotifications(db);
    assert.ok(log.mock.callCount() >= 1);
  } finally {
    await db.$executeRawUnsafe(
      'ALTER TABLE "OrderNotificationAway" RENAME TO "OrderNotification"',
    );
  }
});

test("a refused address never holds back the other order emails", async (t) => {
  const { messages, state } = await mailbox(t);
  t.mock.method(console, "error", () => {});
  await stocked("mail-partly", 9);
  state.refuse = "c@test.invalid";
  await book(customer, "mail-partly");
  await sendDueNotifications(db);
  assert.deepEqual(
    messages.map(({ to }) => to),
    [["a@test.invalid", "b@test.invalid"]],
  );
  await db.orderNotification.deleteMany();
  state.refuse = "a@test.invalid";
  await book(customer, "mail-partly");
  await sendDueNotifications(db);
  await sendDueNotifications(db);
  const staff = (await queued()).find(({ event }) => event.startsWith("staff"));
  assert.deepEqual(
    [staff?.status, staff?.lastError],
    ["sent", "RECIPIENT_REJECTED"],
  );
  assert.equal(
    messages.filter(({ to }) => to[0] === "b@test.invalid").length,
    1,
  );
});

test("one account gets 5 request emails a day; its orders keep working", async (t) => {
  const { messages } = await mailbox(t);
  await stocked("mail-many", 9);
  for (let i = 0; i < 7; i++) await book(other, "mail-many");
  await sendDueNotifications(db);
  await sendDueNotifications(db);
  const toCustomer = () =>
    messages.filter(({ to }) => to[0] === "other@test.invalid").length;
  assert.equal(toCustomer(), 5);
  assert.equal(messages.length, 12);
  const limited = (await queued()).filter(
    ({ lastError }) => lastError === "DAILY_LIMIT",
  );
  assert.equal(limited.length, 2);

  const { orderId } = limited[0];
  await db.orderNotification.deleteMany();
  await db.orderNotification.createMany({
    data: Array.from({ length: 20 }, () => ({
      orderId,
      event: "staff.order_requested",
      status: "sent" as const,
      sentAt: new Date(),
    })),
  });
  await db.orderNotification.create({
    data: { orderId, event: "staff.order_requested" },
  });
  await sendDueNotifications(db, () => new Date(Date.now() + 1000));
  assert.deepEqual(
    (await queued())
      .filter(({ status }) => status !== "sent")
      .map(({ lastError }) => lastError),
    ["DAILY_LIMIT"],
  );
});

const earlierConflict = {
  code: "CONFLICT",
  message: "This quote already belongs to an order.",
};

test("a quote that already has an order is refused with that order, before any other check", async (t) => {
  await mailbox(t);
  await stocked("lost-reply", 5);
  const [person, stranger] = [await visitor("lost"), await visitor("lost-2")];
  const quoteId = async (who = person) =>
    (await who.quote("lost-reply")).data.id as string;
  const [first, second, unused] = [
    await quoteId(),
    await quoteId(),
    await quoteId(),
  ];
  const requestKey = key();
  const body = { quoteId: first, notes: "Fixture" };
  const { data: order } = await person.send("me/orders", body, requestKey);
  const state = async () =>
    JSON.stringify([
      await db.rentalOrder.findMany({ where: { customerId: person.id } }),
      await db.rentalQuote.findMany({
        where: { userId: person.id },
        include: { lines: true },
        orderBy: { id: "asc" },
      }),
      await db.auditEvent.count({ where: { actorId: person.id } }),
      await db.idempotencyRecord.count({ where: { actorId: person.id } }),
      (await queued()).map(({ id }) => id),
    ]);
  const refused = async (input: Record<string, unknown>) => {
    const before = await state();
    const reply = await person.send("me/orders", input);
    assert.equal(reply.status, 409);
    assert.deepEqual(reply.error, {
      ...earlierConflict,
      fields: { orderId: order.id },
    });
    assert.equal(await state(), before);
  };
  const next = {
    quoteId: second,
    notes: "",
    unansweredQuoteIds: [unused, first],
  };
  await refused({ quoteId: first, notes: "Different" });
  await refused(next);
  // Sold out, hidden, and a new quote that is too old or gone.
  await db.product.update({
    where: { id: "lost-reply" },
    data: { quantity: 0, visibility: "draft" },
  });
  await refused(next);
  await db.rentalQuote.update({
    where: { id: second },
    data: {
      createdAt: new Date("2020-01-01T00:00:00Z"),
      expiresAt: new Date("2020-01-01T00:10:00Z"),
    },
  });
  await refused(next);
  await refused({ ...next, quoteId: "missing" });
  const replay = await person.send("me/orders", body, requestKey);
  assert.equal(replay.status, 200);
  assert.equal(replay.data.id, order.id);

  // Somebody else's quote ids say nothing and change nothing.
  await db.product.update({
    where: { id: "lost-reply" },
    data: { quantity: 5, visibility: "published" },
  });
  const before = await state();
  const own = await stranger.send("me/orders", {
    quoteId: await quoteId(stranger),
    notes: "",
    unansweredQuoteIds: [first, unused, "missing"],
  });
  assert.equal(own.status, 200);
  assert.notEqual(own.data.id, order.id);
  assert.equal(
    JSON.stringify(JSON.parse(await state()).slice(0, 4)),
    JSON.stringify(JSON.parse(before).slice(0, 4)),
  );
  const foreign = await stranger.send("me/orders", {
    quoteId: first,
    notes: "",
  });
  assert.equal(foreign.status, 404);
  assert.deepEqual(foreign.error.fields, {});
});

test("the same request again returns its order as it is now, and writes nothing", async (t) => {
  await mailbox(t);
  await stocked("replayed", 5);
  const [person, stranger] = [
    await visitor("replayed"),
    await visitor("replayed-2"),
  ];
  const requestKey = key();
  const body = {
    quoteId: (await person.quote("replayed")).data.id,
    notes: "Fixture",
  };
  const again = () => person.send("me/orders", body, requestKey);
  const first = await again();
  assert.equal(first.data.status, "pending");
  assert.deepEqual(await again(), first);
  const orderId = first.data.id;
  const state = async () =>
    JSON.stringify([
      await db.rentalOrder.findMany({ where: { customerId: person.id } }),
      await db.auditEvent.count(),
      await db.idempotencyRecord.findMany({ where: { actorId: person.id } }),
      (await queued()).map(({ id }) => id),
    ]);
  for (const [status, shown] of [
    ["confirmed", "confirmed"],
    ["renting", "renting"],
    ["cleaning", "returned"],
    ["completed", "completed"],
    ["cancelled", "cancelled"],
  ] as const) {
    await db.rentalOrder.update({
      where: { id: orderId },
      data: { status, version: { increment: 1 } },
    });
    await db.auditEvent.create({
      data: {
        actorId: person.id,
        scope: "admin",
        entity: "order",
        entityId: orderId,
        orderId,
        action: orderStatusLabels[status],
        note: `PRIVATE ${status}`,
      },
    });
    const before = await state();
    const replies = await Promise.all([again(), again()]);
    assert.equal(await state(), before);
    const { data: current } = await person.send(
      `me/orders/detail?orderId=${orderId}`,
    );
    for (const reply of replies) {
      assert.equal(reply.status, 200);
      assert.equal(reply.data.status, shown);
      assert.deepEqual(reply.data, current);
      assert.doesNotMatch(JSON.stringify(reply), /leaning/);
    }
  }
  const changed = await person.send(
    "me/orders",
    { ...body, notes: "Different" },
    requestKey,
  );
  assert.equal(changed.status, 409);
  assert.equal(
    (await stranger.send("me/orders", body, requestKey)).status,
    404,
  );
  // A saved response does not give access to an order that is not theirs.
  await db.rentalOrder.update({
    where: { id: orderId },
    data: { customerId: stranger.id },
  });
  const foreign = await again();
  assert.equal(foreign.status, 404);
  assert.equal(foreign.data, undefined);
});

test("a new request replaces unanswered ones, all or nothing", async () => {
  await stocked("replaced", 5);
  const person = await visitor("replaced");
  const [first, second, third] = await Promise.all(
    [1, 2, 3].map(async () => (await person.quote("replaced")).data.id),
  );
  const kept = () =>
    db.rentalQuote.count({ where: { id: { in: [first, second, third] } } });
  const next = {
    quoteId: third,
    notes: "",
    // The quote itself and a repeated id do no harm.
    unansweredQuoteIds: [first, second, second, third],
  };
  await db.product.update({ where: { id: "replaced" }, data: { quantity: 0 } });
  assert.equal((await person.send("me/orders", next)).status, 409);
  assert.equal(await kept(), 3);
  await db.product.update({ where: { id: "replaced" }, data: { quantity: 5 } });
  const { status, data } = await person.send("me/orders", next);
  assert.equal(status, 200);
  assert.equal(await kept(), 1);
  assert.equal(
    await db.quoteLine.count({ where: { quoteId: { in: [first, second] } } }),
    0,
  );
  for (const late of [first, second])
    assert.equal((await person.order(late)).status, 404);
  const orders = await db.rentalOrder.findMany({
    where: { customerId: person.id },
  });
  assert.deepEqual(
    orders.map(({ id }) => id),
    [data.id],
  );
});

test("unanswered quote ids are checked: at most 20 texts", async () => {
  await stocked("listed", 5);
  const person = await visitor("listed");
  const { data: quote } = await person.quote("listed");
  const send = (unansweredQuoteIds: unknown, extra = {}) =>
    person.send("me/orders", {
      quoteId: quote.id,
      notes: "",
      unansweredQuoteIds,
      ...extra,
    });
  const ids = (count: number) =>
    Array.from({ length: count }, (_, index) => `missing-${index}`);
  for (const wrong of [
    ids(21),
    "missing",
    [1],
    [""],
    ["a\0"],
    [null],
    null,
    {},
  ])
    assert.equal((await send(wrong)).status, 400, JSON.stringify(wrong));
  assert.equal((await send([], { unanswered: [] })).status, 400);
  assert.equal((await send(ids(20))).status, 200);
});

test("40 pairs of an old and a new send make one order each", async () => {
  await stocked("pairs", 500);
  const people = await visitors("pair", 40);
  const delay = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));
  const winners = { old: 0, new: 0 };
  for (let start = 0; start < people.length; start += 4)
    await Promise.all(
      people.slice(start, start + 4).map(async (person, lane) => {
        const [old, next] = await Promise.all([
          person.quote("pairs"),
          person.quote("pairs"),
        ]);
        // From the old send well ahead to the new one well ahead.
        const lead = ((start + lane) % 20) * 2 - 14;
        const replies = await Promise.all([
          delay(Math.max(0, -lead)).then(() => person.order(old.data.id)),
          delay(Math.max(0, lead)).then(() =>
            person.send("me/orders", {
              quoteId: next.data.id,
              notes: "New",
              unansweredQuoteIds: [old.data.id],
            }),
          ),
        ]);
        const orders = await db.rentalOrder.findMany({
          where: { customerId: person.id },
        });
        const detail = JSON.stringify([lead, replies]);
        assert.equal(orders.length, 1, detail);
        const [first, second] = replies;
        if (first.status === 200) {
          winners.old++;
          assert.equal(second.status, 409, detail);
          assert.deepEqual(second.error.fields, { orderId: orders[0].id });
        } else {
          winners.new++;
          assert.equal(first.status, 404, detail);
          assert.equal(second.status, 200, detail);
        }
      }),
    );
  assert.ok(winners.old && winners.new, JSON.stringify(winners));
});

/** The stored product as staff would save it again. */
async function managed(slug: string) {
  const found = (await live(admin).call("admin.products.list", undefined)).find(
    (product) => product.slug === slug,
  );
  assert.ok(found);
  return found;
}
const saveProduct = (
  product: Awaited<ReturnType<typeof managed>>,
  details?: ProductDetails,
) =>
  live(admin).call("admin.products.save", {
    idempotencyKey: key(),
    product: { ...product, details },
  });

test("product details save with the product, once, and are kept or emptied on request", async () => {
  await stocked("details");
  const first = await managed("details");
  assert.deepEqual(first.details, emptyProductDetails);
  const details = {
    ...emptyProductDetails,
    bust: " 82 – 86 ",
    length: "120.5",
    material: "Lụa <b>tơ tằm</b>",
  };
  const saved = { ...details, bust: "82-86", length: "120,5" };
  const request = { idempotencyKey: key(), product: { ...first, details } };
  const answers = [
    await live(admin).call("admin.products.save", request),
    await live(admin).call("admin.products.save", request),
  ];
  assert.deepEqual(answers[1], answers[0]);
  const second = await managed("details");
  assert.equal(second.version, first.version + 1);
  assert.deepEqual(second.details, saved);
  assert.deepEqual(await publishedProductDetails(db, "details"), saved);
  assert.equal(
    await db.auditEvent.count({
      where: { entity: "product", entityId: "details" },
    }),
    1,
  );

  // An older open page does not know the boxes: they stay.
  await saveProduct(second);
  assert.deepEqual((await managed("details")).details, saved);
  await assert.rejects(
    saveProduct(second, emptyProductDetails),
    rejects("CONFLICT"),
  );
  assert.deepEqual((await managed("details")).details, saved);

  // Customers read them only while the product is public.
  await saveProduct({ ...(await managed("details")), visibility: "draft" });
  assert.deepEqual(
    await publishedProductDetails(db, "details"),
    emptyProductDetails,
  );
  await saveProduct(await managed("details"), emptyProductDetails);
  assert.deepEqual((await managed("details")).details, emptyProductDetails);

  // The public catalog answer has no new field.
  const listed = await live(customer).call("catalog.list", {});
  assert.equal(JSON.stringify(listed).includes('"details"'), false);
});

test("details saved while the list is being read are not undone by the older page", async () => {
  await stocked("details-race");
  const fresh = { ...emptyProductDetails, bust: "82" };
  let raced = false;
  /** Another person saves right after the first of the two reads. */
  const afterFirstRead = async <T>(read: Promise<T>) => {
    const rows = await read;
    if (!raced) {
      raced = true;
      await saveProduct(await managed("details-race"), fresh);
    }
    return rows;
  };
  const between = db.$extends({
    query: {
      product: { findMany: ({ args, query }) => afterFirstRead(query(args)) },
      productDetail: {
        findMany: ({ args, query }) => afterFirstRead(query(args)),
      },
    },
  });
  const listed = await adminReadServices(between as unknown as PrismaClient)[
    "admin.products.list"
  ](undefined, admin);
  const older = listed.find(({ slug }) => slug === "details-race");
  assert.ok(raced && older);
  await assert.rejects(
    saveProduct(older, { ...emptyProductDetails, waist: "64" }),
    rejects("CONFLICT"),
  );
  assert.deepEqual((await managed("details-race")).details, fresh);
});

test("the server refuses wrong measurements and long texts, and saves nothing", async () => {
  await stocked("details-wrong");
  const product = await managed("details-wrong");
  for (const wrong of [
    { bust: "abc" },
    { waist: "-82" },
    { hips: "86-82" },
    { length: "301" },
    { sizeLabel: "M".repeat(31) },
    { material: "a".repeat(201) },
    { care: "a".repeat(501) },
    { care: "a\0b" },
    { price: "1" },
  ])
    await assert.rejects(
      saveProduct(product, { ...emptyProductDetails, ...wrong }),
      rejects("VALIDATION"),
      JSON.stringify(wrong),
    );
  assert.deepEqual(await managed("details-wrong"), product);
  const longest = {
    ...emptyProductDetails,
    bust: "299,5-299,9",
    sizeLabel: "đ".repeat(30),
    material: "đ".repeat(200),
    care: "đ".repeat(500),
  };
  assert.deepEqual((await saveProduct(product, longest)).details, longest);
});

test("everything works before the product details migration, and right after it", async () => {
  await stocked("details-early", 9);
  await db.$executeRawUnsafe('DROP TABLE "ProductDetail"');
  try {
    const before = await managed("details-early");
    assert.equal("details" in before, false);
    await live(customer).call("catalog.get", { slug: "details-early" });
    assert.ok((await live(customer).call("catalog.list", {})).length);
    assert.equal((await book(customer, "details-early")).status, "pending");
    assert.deepEqual(
      await publishedProductDetails(db, "details-early"),
      emptyProductDetails,
    );
    const saved = await saveProduct({ ...before, name: "Tên mới" });
    assert.equal("details" in saved, false);
    assert.equal(saved.name, "Tên mới");

    await assert.rejects(
      saveProduct(
        { ...saved, name: "Nửa chừng" },
        { ...emptyProductDetails, bust: "82" },
      ),
      (error) => error instanceof ApiError && error.status === 503,
    );
    assert.deepEqual(await managed("details-early"), saved);
  } finally {
    const [statement, foreignKey] = (
      await readFile(
        "prisma/migrations/20261224000000_product_details/migration.sql",
        "utf8",
      )
    ).split("-- AddForeignKey");
    await db.$executeRawUnsafe(statement);
    await db.$executeRawUnsafe(foreignKey);
  }
  // Same process and same connections: no restart needed.
  const after = await managed("details-early");
  assert.deepEqual(after.details, emptyProductDetails);
  const details = { ...emptyProductDetails, bust: "82" };
  assert.deepEqual((await saveProduct(after, details)).details, details);
});

const sizeRow = (size: string, values: Partial<SizeRow> = {}): SizeRow => ({
  ...emptySizeRow,
  size,
  ...values,
});

test("a size chart saves with the product, is replaced or emptied on request, and stays private with it", async () => {
  await stocked("sizes");
  const first = await managed("sizes");
  assert.deepEqual(first.sizeChart, []);
  const chart = [
    sizeRow(" S ", { bust: "82 - 86" }),
    sizeRow("Freesize", { waist: "64.5", length: "120" }),
  ];
  const saved = [
    sizeRow("S", { bust: "82-86" }),
    sizeRow("Freesize", { waist: "64,5", length: "120" }),
  ];
  const request = {
    idempotencyKey: key(),
    product: { ...first, sizeChart: chart },
  };
  const [once, again] = [
    await live(admin).call("admin.products.save", request),
    await live(admin).call("admin.products.save", request),
  ];
  assert.deepEqual(once.sizeChart, saved);
  assert.deepEqual(again, once);
  assert.deepEqual(await publishedSizeChart(db, "sizes"), saved);
  assert.equal(await db.productSize.count(), saved.length);

  // An older open page does not know the chart: it stays.
  await saveProduct({ ...(await managed("sizes")), sizeChart: undefined });
  const current = await managed("sizes");
  assert.deepEqual(current.sizeChart, saved);
  await assert.rejects(
    saveProduct({ ...first, sizeChart: [] }),
    rejects("CONFLICT"),
  );
  for (const wrong of [
    [sizeRow("")],
    [sizeRow("M"), sizeRow("m")],
    [sizeRow("M", { hips: "abc" })],
    [{ ...sizeRow("M"), price: "1" }],
    Array.from({ length: 11 }, (_, i) => sizeRow(`${i}`)),
  ])
    await assert.rejects(
      saveProduct({ ...current, sizeChart: wrong }),
      rejects("VALIDATION"),
      JSON.stringify(wrong),
    );
  await assert.rejects(
    live(customer).call("admin.products.save", {
      idempotencyKey: key(),
      product: { ...current, sizeChart: [] },
    }),
  );
  assert.deepEqual(await managed("sizes"), current);

  const fewer = [sizeRow("đ".repeat(30), { bust: "299,5-299,9" })];
  await saveProduct({ ...current, sizeChart: fewer });
  assert.deepEqual((await managed("sizes")).sizeChart, fewer);
  await saveProduct({ ...(await managed("sizes")), visibility: "draft" });
  assert.deepEqual(await publishedSizeChart(db, "sizes"), []);
  await saveProduct({ ...(await managed("sizes")), sizeChart: [] });
  assert.deepEqual((await managed("sizes")).sizeChart, []);
  assert.equal(
    JSON.stringify(await live(customer).call("catalog.list", {})).includes(
      "sizeChart",
    ),
    false,
  );
});

test("everything works before the size chart migration, and right after it", async () => {
  await stocked("sizes-early", 9);
  await db.$executeRawUnsafe('DROP TABLE "ProductSize"');
  try {
    const before = await managed("sizes-early");
    assert.equal("sizeChart" in before, false);
    assert.ok((await live(customer).call("catalog.list", {})).length);
    assert.equal((await book(customer, "sizes-early")).status, "pending");
    assert.deepEqual(await publishedSizeChart(db, "sizes-early"), []);
    const saved = await saveProduct({ ...before, name: "Tên mới" });
    assert.equal(saved.name, "Tên mới");
    await assert.rejects(
      saveProduct({ ...saved, name: "Nửa chừng", sizeChart: [sizeRow("M")] }),
      (error) => error instanceof ApiError && error.status === 503,
    );
    assert.deepEqual(await managed("sizes-early"), saved);
  } finally {
    for (const statement of (
      await readFile(
        "prisma/migrations/20261227000000_product_sizes/migration.sql",
        "utf8",
      )
    ).split("-- AddForeignKey"))
      await db.$executeRawUnsafe(statement);
  }
  const after = await managed("sizes-early");
  const chart = [sizeRow("M", { bust: "82" })];
  assert.deepEqual(
    (await saveProduct({ ...after, sizeChart: chart })).sizeChart,
    chart,
  );
});

/** Everything a refused order step must leave alone. */
const orderState = async (id: string) =>
  JSON.stringify([
    await db.rentalOrder.findUnique({ where: { id } }),
    await db.auditEvent.findMany({ where: { orderId: id } }),
    await db.orderNotification.findMany({ where: { orderId: id } }),
  ]);

test("BL-67 AC1, AC3, AC6: a customer cancels a pending request once", async (t) => {
  const { messages } = await mailbox(t);
  await stocked("cancel", 2);
  const person = await visitor("cancel");
  const { data: order } = await person.order(
    (await person.quote("cancel")).data.id,
  );
  const body = { orderId: order.id, version: order.version };
  const requestKey = key();
  // The same request twice at once, and again after a lost answer.
  const replies = [
    ...(await Promise.all([
      person.send("me/orders/cancel", body, requestKey),
      person.send("me/orders/cancel", body, requestKey),
    ])),
    await person.send("me/orders/cancel", body, requestKey),
  ];
  assert.deepEqual(statuses(replies), [200, 200, 200]);
  for (const { data } of replies) assert.deepEqual(data, replies[0].data);
  const { data: cancelled } = replies[0];
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.version, order.version + 1);
  const written = await db.auditEvent.findMany({
    where: { orderId: order.id, action: "Cancelled" },
  });
  assert.deepEqual(
    written.map(({ scope, actorId, note }) => [scope, actorId, note]),
    [["customer", person.id, "Cancelled by the customer."]],
  );
  const seen = await live(admin).call("admin.orders.get", {
    orderId: order.id,
  });
  assert.equal(seen.status, "cancelled");
  assert.deepEqual(
    seen.history.map(({ action, actor }) => [action, actor?.scope]),
    [
      ["Request submitted", "customer"],
      ["Cancelled", "customer"],
    ],
  );
  // No email about it, and the waiting ones are no longer true.
  await sendDueNotifications(db);
  assert.deepEqual(
    (await queued()).map(({ event, lastError }) => [event, lastError]).sort(),
    [
      ["customer.order_received", "OUTDATED"],
      ["staff.order_requested", "OUTDATED"],
    ],
  );
  assert.equal(messages.length, 0);

  const before = await orderState(order.id);
  for (const version of [order.version, cancelled.version]) {
    const again = await person.send("me/orders/cancel", { ...body, version });
    assert.equal(again.status, 409);
    assert.equal(again.error.code, "CONFLICT");
  }
  // Staff who still have the old page open are told too.
  const approval = await approve(await visitor("owner", "admin"), order);
  assert.equal(approval.status, 409);
  assert.equal(await orderState(order.id), before);
});

test("BL-67 AC2: only the owner of a pending request can cancel it", async () => {
  await stocked("keep", 20);
  const [person, stranger] = await visitors("keep", 2);
  const { data: order } = await person.order(
    (await person.quote("keep")).data.id,
  );
  const body = { orderId: order.id, version: order.version };
  const before = await orderState(order.id);
  const foreign = await stranger.send("me/orders/cancel", body);
  const missing = await stranger.send("me/orders/cancel", {
    ...body,
    orderId: "missing",
  });
  assert.equal(foreign.status, 404);
  assert.deepEqual(foreign, missing);
  for (const wrong of [
    { ...body, status: "completed" },
    { ...body, customerId: person.id },
    { ...body, version: 0 },
    { ...body, orderId: "a\0b" },
    { orderId: order.id },
  ])
    assert.equal((await person.send("me/orders/cancel", wrong)).status, 400);
  assert.equal(
    (await person.send("me/orders/cancel", { ...body, version: 9 })).status,
    409,
  );
  const origin = process.env.APP_ORIGIN ?? "";
  const unsigned = await handleRentalRequest(
    new Request(`${origin}/api/v1/me/orders/cancel`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ["me", "orders", "cancel"],
    db,
  );
  assert.equal(unsigned.status, 401);
  await assert.rejects(
    live(admin).call("orders.cancel", { ...body, idempotencyKey: key() }),
    rejects("FORBIDDEN"),
  );
  assert.equal(await orderState(order.id), before);

  for (const status of [
    "confirmed",
    "renting",
    "returned",
    "cleaning",
    "completed",
    "rejected",
    "cancelled",
  ] as const) {
    const later = await placed("keep", 5, 6, status);
    const saved = await orderState(later.id);
    await assert.rejects(
      live(customer).call("orders.cancel", {
        idempotencyKey: key(),
        orderId: later.id,
        version: 1,
      }),
      (error) =>
        rejects("CONFLICT")(error) && /Message the store/.test(String(error)),
      status,
    );
    assert.equal(await orderState(later.id), saved);
  }
});

test("BL-67 AC3: an approval and a cancellation at once: exactly one wins", async () => {
  // Earlier tests may have used up this minute's requests.
  await db.rateLimitBucket.deleteMany();
  await stocked("decide", 500);
  const staff = await visitor("owner", "admin");
  const person = await visitor("decide");
  for (let round = 0; round < 10; round++) {
    const { data: order } = await person.order(
      (await person.quote("decide")).data.id,
    );
    const cancelling = () =>
      person.send("me/orders/cancel", {
        orderId: order.id,
        version: order.version,
      });
    // Take turns in being first.
    const [approval, cancellation] =
      round % 2
        ? await Promise.all([approve(staff, order), cancelling()])
        : (await Promise.all([cancelling(), approve(staff, order)])).reverse();
    assert.deepEqual(statuses([approval, cancellation]).sort(), [200, 409]);
    const lost = [approval, cancellation].find(({ status }) => status === 409);
    assert.equal(
      lost?.error.message,
      "This record changed. Refresh it before trying again.",
    );
    const stored = await db.rentalOrder.findUniqueOrThrow({
      where: { id: order.id },
      include: { audits: true },
    });
    assert.equal(
      stored.status,
      approval.status === 200 ? "confirmed" : "cancelled",
    );
    assert.equal(stored.version, order.version + 1);
    assert.equal(stored.audits.length, 2);
  }
});

const earlyMessage = /not free every day before the pickup date/;
/** Units left on each of these days, seen by a customer. */
const left = (slug: string, ...days: number[]) =>
  Promise.all(days.map((offset) => checked(slug, offset)));

for (const quantity of [1, 2])
  test(`BL-70: early handover holds ${quantity === 1 ? "the only item" : "one of two items"} from today`, async () => {
    const slug = `early-${quantity}`;
    await stocked(slug, quantity);
    const order = await placed(slug, 5, 6, "confirmed");
    const all = quantity;
    const rest = quantity - 1;
    assert.deepEqual(await left(slug, 0, 4, 5, 6, 7), [
      all,
      all,
      rest,
      rest,
      all,
    ]);
    // A request that is only waiting holds nothing.
    await placed(slug, 1, 2, "pending");
    const handed = await move(order, 1, "renting");
    assert.deepEqual(
      [handed.status, handed.pickupDate, handed.returnDate],
      ["renting", iso(5), iso(6)],
    );
    assert.equal(
      (await db.rentalOrder.findUniqueOrThrow({ where: { id: order.id } }))
        .total,
      order.total,
    );
    assert.deepEqual(await left(slug, 0, 4, 5, 6, 7), [
      rest,
      rest,
      rest,
      rest,
      all,
    ]);
    const month = { productSlug: slug, month: iso(0).slice(0, 7) };
    const onDay = <T extends { date: string }>(days: T[]) =>
      days.find(({ date }) => date === iso(0));
    assert.equal(
      onDay((await live(customer).call("availability.calendar", month)).days)
        ?.available,
      rest,
    );
    assert.equal(
      onDay((await live(admin).call("admin.availability.stock", month)).days)
        ?.reserved,
      1,
    );
    if (!rest) {
      await assert.rejects(quote(slug, 0), rejects("UNAVAILABLE"));
      const waiting = await placed(slug, 1, 2, "pending");
      await assert.rejects(
        move(waiting, 1, "confirmed"),
        rejects("UNAVAILABLE"),
      );
    } else assert.equal((await quote(slug, 0)).lines[0].available, rest);

    // Back and being cleaned before the pickup date: still away, with no end date.
    await move(order, 2, "cleaning");
    assert.deepEqual(await left(slug, 0, 4, 7, 60), Array(4).fill(rest));
    await move(order, 3, "completed");
    assert.deepEqual(await left(slug, 0, 5, 60), Array(3).fill(all));
  });

test("BL-70: items returned early are free at once", async () => {
  await stocked("early-back");
  const order = await placed("early-back", 5, 6, "confirmed");
  await move(order, 1, "renting");
  assert.deepEqual(await left("early-back", 0, 5), [0, 0]);
  await move(order, 2, "returned");
  assert.deepEqual(await left("early-back", 0, 5), [1, 1]);
});

const hold = (slug: string, from: number, to: number) =>
  db.inventoryBlock.create({
    data: {
      productId: slug,
      pickupDate: day(from),
      returnDate: day(to),
      quantity: 1,
      reason: "Fixture",
      createdById: "owner",
    },
  });
for (const [name, occupy] of [
  ["a confirmed order", (slug) => placed(slug, 1, 1, "confirmed")],
  ["blocked dates", (slug) => hold(slug, 4, 9)],
  ["an overdue rental", (slug) => placed(slug, -5, -2, "renting")],
  ["cleaning", (slug) => placed(slug, -5, -2, "cleaning")],
  ["another early handover", (slug) => placed(slug, 9, 9, "renting")],
] as [string, (slug: string) => Promise<unknown>][])
  test(`BL-70 AC2: ${name} before the pickup date stops an early handover`, async () => {
    for (const quantity of [1, 2]) {
      const slug = `early-${name.replaceAll(" ", "-")}-${quantity}`;
      await stocked(slug, quantity);
      const order = await placed(slug, 5, 6, "confirmed");
      await occupy(slug);
      if (quantity === 2) {
        const second = await placed(slug, 5, 6, "confirmed");
        // One of the two is still free.
        await move(second, 1, "renting");
      }
      const before = await orderState(order.id);
      await assert.rejects(
        move(order, 1, "renting"),
        (error) =>
          rejects("UNAVAILABLE")(error) && earlyMessage.test(String(error)),
      );
      assert.equal(await orderState(order.id), before);
    }
  });

test("BL-70 AC3: a handover on the day or later is not checked again", async () => {
  for (const from of [0, -1]) {
    const slug = `on-time${from}`;
    await stocked(slug);
    const order = await placed(slug, from, 3, "confirmed");
    await placed(slug, -5, -2, "renting");
    assert.equal((await move(order, 1, "renting")).status, "renting");
  }
});

test("BL-70 AC4: early handovers at the same time as other work never overbook", async () => {
  await db.rateLimitBucket.deleteMany();
  const staff = await visitor("owner", "admin");
  const handOver = (order: { id: string }) =>
    staff.send("admin/orders/transitions", {
      orderId: order.id,
      version: 1,
      status: "renting",
      note: "Fixture handover",
    });
  for (let round = 0; round < 6; round++) {
    const slug = (name: string) => `clash-${name}-${round}`;
    /** Alternates who starts first; the replies stay in the given order. */
    const both = async (
      first: () => Promise<Reply>,
      second: () => Promise<Reply>,
    ) => {
      if (round % 2) return Promise.all([first(), second()]);
      const [b, a] = await Promise.all([second(), first()]);
      return [a, b];
    };
    const oneWins = (replies: Reply[], messages: RegExp) => {
      assert.deepEqual(statuses(replies).sort(), [200, 409]);
      const lost = replies.find(({ status }) => status === 409);
      assert.match(lost?.error.message, messages);
    };

    // Two staff press the same button.
    await stocked(slug("same"));
    const same = await placed(slug("same"), 5, 6, "confirmed");
    oneWins(
      await both(
        () => handOver(same),
        () => handOver(same),
      ),
      /This record changed/,
    );

    // Two orders want the one item early.
    await stocked(slug("two"));
    const near = await placed(slug("two"), 5, 6, "confirmed");
    const far = await placed(slug("two"), 8, 9, "confirmed");
    oneWins(
      await both(
        () => handOver(near),
        () => handOver(far),
      ),
      earlyMessage,
    );

    // Another order for the days before is approved.
    await stocked(slug("approve"));
    const early = await placed(slug("approve"), 5, 6, "confirmed");
    const waiting = await placed(slug("approve"), 1, 2, "pending");
    oneWins(
      await both(
        () => handOver(early),
        () => approve(staff, waiting),
      ),
      /not free every day|no longer available/,
    );

    // The days before are blocked.
    await stocked(slug("block"));
    const blocked = await placed(slug("block"), 5, 6, "confirmed");
    const replies = await both(
      () => handOver(blocked),
      () =>
        staff.send("admin/availability/save", {
          block: {
            id: "",
            version: 0,
            productSlug: slug("block"),
            pickupDate: iso(1),
            returnDate: iso(2),
            quantity: 1,
            reason: "Fixture",
          },
        }),
    );
    assert.deepEqual(statuses(replies).sort(), [200, 409]);
    assert.equal(
      await db.inventoryBlock.count({ where: { productId: slug("block") } }),
      replies[0].status === 200 ? 0 : 1,
    );
  }
});

test("BL-71 AC2: a price or name that changed after the quote needs a new check", async () => {
  await stocked("repriced", 5);
  const person = await visitor("repriced");
  const { data: earlier } = await person.order(
    (await person.quote("repriced")).data.id,
  );
  const { data: quoted } = await person.quote("repriced");
  const before = await orderState(earlier.id);
  for (const changed of [
    { price: 90000 },
    { price: 110000 },
    { rentalDays: 1 },
    { name: "Tên khác" },
  ]) {
    await db.product.update({ where: { id: "repriced" }, data: changed });
    const refused = await person.order(quoted.id);
    assert.equal(refused.status, 409);
    assert.equal(refused.error.code, "QUOTE_EXPIRED");
    assert.equal(
      refused.error.message,
      "A product in your quote changed. Check availability again.",
    );
    await db.product.update({
      where: { id: "repriced" },
      data: { price: 100000, rentalDays: 3, name: "repriced" },
    });
  }
  assert.equal(
    await db.rentalOrder.count({ where: { customerId: person.id } }),
    1,
  );
  assert.equal(await orderState(earlier.id), before);
  assert.equal((await person.order(quoted.id)).status, 200);
});

test("BL-71 AC3: a multi-day price is only kept, never introduced", async () => {
  const a = live(admin);
  const save = (product: object) =>
    a.call("admin.products.save", {
      idempotencyKey: key(),
      product: product as ManagedProduct,
    });
  await stocked("three-days");
  const legacy = await managed("three-days");
  assert.equal(legacy.rentalDays, 3);
  await assert.rejects(
    save({ ...legacy, slug: "new-days", version: 0 }),
    rejects("VALIDATION"),
  );
  assert.equal(await db.product.count({ where: { slug: "new-days" } }), 0);
  await assert.rejects(
    save({ ...legacy, rentalDays: 2 }),
    rejects("VALIDATION"),
  );
  const kept = await save({ ...legacy, price: 90000 });
  assert.equal(kept.rentalDays, 3);
  const daily = await save({ ...kept, rentalDays: 1 });
  await assert.rejects(
    save({ ...daily, rentalDays: 3 }),
    rejects("VALIDATION"),
  );
  assert.equal((await managed("three-days")).rentalDays, 1);
});

test("BL-71 AC4-6: a tampered request form saves nothing", async () => {
  await stocked("tampered", 5);
  const person = await visitor("tampered");
  const { data: quoted } = await person.quote("tampered");
  const delivery = "Đề nghị giao hàng (shop xác nhận phí/khu vực):";
  for (const [notes, code] of [
    ["a\0b", "VALIDATION"],
    [delivery, "VALIDATION"],
    [`${delivery}   \nGọi trước`, "VALIDATION"],
  ]) {
    const reply = await person.order(quoted.id, notes);
    assert.equal(reply.status, 400, notes);
    assert.equal(reply.error.code, code);
  }
  // Saved before the rule: no digits to call.
  await db.user.update({
    where: { id: person.id },
    data: { phone: "--------" },
  });
  assert.equal((await person.order(quoted.id)).status, 400);
  await assert.rejects(
    live(customer).call("profile.update", { name: "c", phone: "--------" }),
    rejects("VALIDATION"),
  );
  assert.equal(
    await db.rentalOrder.count({ where: { customerId: person.id } }),
    0,
  );
  await db.user.update({
    where: { id: person.id },
    data: { phone: "+84 90-000-0000" },
  });
  const notes = `${delivery} 1 Đường A`;
  const sent = await person.order(quoted.id, notes);
  assert.equal(sent.status, 200);
  assert.equal(sent.data.notes, notes);
});

/** The month of a day, and one calendar day of it, for the stock page. */
const stockOf = (
  context: ServiceContext,
  productSlug: string,
  month = iso(0).slice(0, 7),
) =>
  live(context).call("admin.availability.stock", {
    productSlug,
    month,
  });
const monthEdge = (month: string, offset: number) => {
  const edge = new Date(`${month}-01T00:00:00Z`);
  edge.setUTCDate(edge.getUTCDate() + offset);
  return edge;
};

test("BL-35 AC3: orders and blocks add up to the numbers of every day", async () => {
  await stocked("held", 10);
  const rows = {
    confirmed: await placed("held", 1, 3, "confirmed"),
    current: await placed("held", -1, 2, "renting"),
    early: await placed("held", 5, 6, "renting"),
    overdue: await placed("held", -40, -2, "renting"),
    cleaning: await placed("held", -3, -2, "cleaning"),
  };
  for (const status of ["pending", "returned", "completed"] as const)
    await placed("held", 0, 4, status);
  for (const [from, to, quantity] of [
    [-35, 1, 2],
    [2, 40, 1],
  ])
    await db.inventoryBlock.create({
      data: {
        productId: "held",
        pickupDate: day(from),
        returnDate: day(to),
        quantity,
        reason: "Sửa",
        createdById: "owner",
      },
    });
  const months = new Set([-40, 0, 5, 40].map((n) => iso(n).slice(0, 7)));
  const seen = new Map<string, { heldFrom: string; heldTo: string | null }>();
  for (const month of months) {
    const stock = await stockOf(admin, "held", month);
    assert.ok(stock.orders);
    for (const order of stock.orders) seen.set(order.id, order);
    for (const { date, reserved, blocked } of stock.days) {
      const sum = (rows: { quantity: number }[]) =>
        rows.reduce((total, { quantity }) => total + quantity, 0);
      assert.equal(
        sum(
          stock.orders.filter(
            ({ heldFrom, heldTo }) =>
              heldFrom <= date && (heldTo === null || date <= heldTo),
          ),
        ),
        reserved,
        date,
      );
      assert.equal(
        sum(
          stock.blocks.filter(
            ({ pickupDate, returnDate }) =>
              pickupDate <= date && date <= returnDate,
          ),
        ),
        blocked,
        date,
      );
    }
  }
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(rows).map(([name, { id }]) => {
        const held = seen.get(id);
        return [name, [held?.heldFrom, held?.heldTo]];
      }),
    ),
    {
      confirmed: [iso(1), iso(3)],
      current: [iso(-1), iso(2)],
      // Handed over before its pickup date: away from today on.
      early: [iso(0), iso(6)],
      overdue: [iso(-40), null],
      cleaning: [iso(-3), null],
    },
  );
  assert.equal(seen.size, 5);
});

test("BL-35 AC4, AC6: who holds the item; only this month and item", async () => {
  await stocked("edges", 5);
  await stocked("edges-other", 5);
  const month = iso(100).slice(0, 7);
  const next = monthEdge(month, 32).toISOString().slice(0, 7);
  const length = monthEdge(next, -1).getUTCDate();
  const block = (productId: string, from: number, to: number, reason: string) =>
    db.inventoryBlock.create({
      data: {
        productId,
        pickupDate: monthEdge(month, from),
        returnDate: monthEdge(month, to),
        quantity: 1,
        reason,
        createdById: "owner",
      },
    });
  await block("edges", -5, -1, "before");
  await block("edges", length, length + 3, "after");
  await block("edges-other", 3, 4, "other item");
  await block("edges", length - 1, length + 1, "last day");
  await block("edges", -2, 0, "first day");
  const order = await placed("edges", 100, 101, "confirmed");

  const keeper = await staffMember("stock-reader");
  const plain = await stockOf(keeper.context, "edges", month);
  assert.deepEqual(
    plain.blocks.map(({ reason }) => reason),
    ["first day", "last day"],
  );
  assert.ok(plain.blocks.every(({ productSlug }) => productSlug === "edges"));
  const reserved = plain.days.find(({ date }) => date === iso(100))?.reserved;
  assert.equal(reserved, 1);
  assert.deepEqual(plain.orders, [
    {
      id: order.id,
      contactName: "c",
      status: "confirmed",
      quantity: 1,
      pickupDate: iso(100),
      returnDate: iso(101),
      heldFrom: iso(100),
      heldTo: iso(101),
    },
  ]);
});

test("BL-36: one customer by id, under the same rule as the list", async () => {
  const reader = await staffMember("reads-customers");
  const api = live(reader.context);
  const get = (customerId: string) =>
    api.call("admin.customers.get", { customerId });
  const buyer = await db.user.findUniqueOrThrow({ where: { id: "c" } });
  assert.deepEqual(await get("c"), {
    id: "c",
    name: buyer.name,
    phone: buyer.phone,
    permissions: [],
  });
  for (const id of ["missing", "reads-customers"])
    await assert.rejects(get(id), rejects("NOT_FOUND"), id);
  // Staff who rented something are customers too.
  await staffMember("staff-renter");
  await stocked("staff-rented");
  const { id: orderId } = await placed("staff-rented", 1, 2, "pending");
  await db.rentalOrder.create({
    data: {
      customer: { connect: { id: "staff-renter" } },
      contactName: "r",
      contactPhone: "0900000000",
      pickupDate: day(1),
      returnDate: day(2),
      total: 1,
      quote: {
        create: {
          userId: "staff-renter",
          pickupDate: day(1),
          returnDate: day(2),
          total: 1,
          policyLabel: "Fixture",
          policyVersion: "fixture",
          expiresAt: day(1),
        },
      },
    },
  });
  assert.equal((await get("staff-renter")).id, "staff-renter");
  const own = await api.call("admin.orders.list", {
    customerId: "staff-renter",
  });
  assert.equal(own.total, 1);
  assert.ok(own.items.every(({ id }) => id !== orderId));
});

test("BL-37: staff see the items and the name on the order", async () => {
  await stocked("reviewed");
  const order = await placed("reviewed", -5, -4, "completed");
  await db.rentalOrder.update({
    where: { id: order.id },
    data: { contactName: "Tên trên đơn" },
  });
  // The order keeps the name the item had when it was rented.
  await db.product.update({
    where: { id: "reviewed" },
    data: { name: "Tên mới" },
  });
  const created = await live(customer).call("reviews.create", {
    idempotencyKey: key(),
    orderId: order.id,
    rating: 5,
    story: "Đẹp",
    consentToPublish: true,
    mediaIds: [],
  });
  const read = async (context: ServiceContext) => {
    const { items } = await live(context).call("admin.reviews.list", {
      moderation: "pending",
    });
    const found = items.find(({ id }) => id === created.id);
    assert.ok(found);
    return found;
  };
  const moderator = await staffMember("moderator");
  const seen = await read(moderator.context);
  assert.deepEqual(seen.items, ["reviewed"]);
  assert.equal(seen.customerName, "Tên trên đơn");
  const decided = await live(moderator.context).call("admin.reviews.moderate", {
    idempotencyKey: key(),
    id: created.id,
    version: 1,
    decision: "approved",
    note: "Ảnh rõ",
  });
  const own = await live(customer).call("orders.get", { orderId: order.id });
  for (const review of [created, decided, own.review!])
    assert.ok(!("items" in review) && !("customerName" in review));
});

const activity = (
  input: { page?: number; kind?: ActivityKind } = {},
  context = admin,
) => live(context).call("admin.activity.list", input);
/** The newest event about this subject. */
async function logged(kind: ActivityKind, subject: string) {
  const entry = (await activity({ kind })).items.find(
    (item) => item.subject === subject,
  );
  assert.ok(entry, `${kind} ${subject}`);
  return entry;
}

test("BL-38 AC1: only the Admin reads the activity log", async () => {
  const trusted = await staffMember("trusted", ["staff_manage"]);
  await assert.rejects(activity({}, trusted.context), rejects("FORBIDDEN"));
  await assert.rejects(activity({}, customer), rejects("FORBIDDEN"));
  const response = await handleRentalRequest(
    new Request(`${process.env.APP_ORIGIN}/api/v1/admin/activity`, {
      headers: { cookie: trusted.cookie },
    }),
    ["admin", "activity"],
    db,
  );
  assert.equal(response.status, 403);
});

test("BL-38 AC2, AC5: pages, kinds and events from older versions", async () => {
  await stocked("logged");
  await staffMember("provisioned");
  // Older than every event the other tests write.
  const at = new Date("2020-01-01T00:00:00Z");
  const event = {
    actorId: "owner",
    scope: "admin",
    entity: "product",
    entityId: "logged",
    action: "Product saved",
    note: "logged",
    createdAt: at,
  } as const;
  const block = {
    ...event,
    entity: "inventory-block",
    action: "Unavailable dates removed",
    note: "Sửa khóa",
  };
  const operator = {
    ...event,
    actorId: "provisioned",
    entity: "staff",
    entityId: "provisioned",
    action: "Staff provisioned by operator",
    note: "Initial role: staff",
  };
  await db.auditEvent.createMany({
    data: [
      ...Array.from({ length: 25 }, (_, n) => ({
        ...event,
        id: `log-${String(n).padStart(2, "0")}`,
      })),
      { ...block, id: "log-block", entityId: "deleted-block" },
      { ...operator, id: "log-operator" },
      // None of these belongs in the log.
      { ...event, id: "log-no-1", entity: "password" },
      {
        ...event,
        id: "log-no-2",
        entity: "product-photo",
        entityId: "https://storage.invalid/a.webp",
      },
      { ...event, id: "log-no-3", entity: "content" },
      {
        ...event,
        id: "log-no-4",
        entity: "review",
        scope: "customer" as const,
        actorId: "c",
      },
    ],
  });
  const pages: ActivityEntry[] = [];
  for (let page = 1; ; page++) {
    const result = await activity({ page });
    assert.equal(result.page, page);
    assert.ok(result.items.length <= 20);
    pages.push(...result.items);
    if (page * result.pageSize >= result.total) {
      assert.equal(pages.length, result.total);
      break;
    }
  }
  const order = pages.map(({ at, id }) => [at, id] as const);
  assert.deepEqual(
    order,
    order.toSorted(([a, x], [b, y]) =>
      a === b ? (x < y ? 1 : -1) : a < b ? 1 : -1,
    ),
  );
  assert.equal(new Set(pages.map(({ id }) => id)).size, pages.length);
  assert.ok(!pages.some(({ id }) => id.startsWith("log-no-")));
  assert.doesNotMatch(JSON.stringify(pages), /storage\.invalid|@test\.invalid/);
  const found = (id: string) => pages.find((entry) => entry.id === id)!;
  assert.deepEqual(found("log-00"), {
    id: "log-00",
    at: at.toISOString(),
    kind: "product",
    action: "Product saved",
    subject: "logged",
    note: "logged",
    actorName: "owner",
  });
  assert.equal(found("log-block").subject, "");
  assert.equal(found("log-block").note, "Sửa khóa");
  assert.equal(found("log-operator").subject, "provisioned");
  assert.equal(found("log-operator").actorName, "");
  assert.equal(found("log-operator").note, "Vai trò ban đầu: nhân viên");

  for (const kind of activityKinds) {
    const result = await activity({ kind });
    assert.equal(
      result.total,
      pages.filter((entry) => entry.kind === kind).length,
    );
    assert.ok(result.items.every((entry) => entry.kind === kind));
  }
  assert.ok((await activity({ page: 9999 })).items.length);
  for (const input of [{ page: 0 }, { kind: "password" }, { extra: 1 }])
    await assert.rejects(
      activity(input as never),
      rejects("VALIDATION"),
      JSON.stringify(input),
    );
});

test("BL-38 AC3: a product save says what changed, once, in its transaction", async () => {
  await stocked("noted", 2);
  const old = await managed("noted");
  const input = {
    idempotencyKey: key(),
    product: {
      ...old,
      name: "Đầm mới",
      price: 150000,
      rentalDays: 1,
      quantity: 3,
      visibility: "draft" as const,
      description: "Khác",
    },
  };
  const count = () =>
    db.auditEvent.count({ where: { entity: "product", entityId: "noted" } });
  await live(admin).call("admin.products.save", input);
  await live(admin).call("admin.products.save", input);
  assert.equal(await count(), 1);
  assert.equal(
    (await logged("product", "Đầm mới")).note.replace(/\u00a0/g, " "),
    "Tên: noted → Đầm mới · Giá: 100.000 ₫ / 3 ngày → 150.000 ₫ / ngày · Số món: 2 → 3 · Đang hiển thị → Đang ẩn · đổi nội dung khác",
  );
  // A refused save leaves no line.
  await assert.rejects(
    live(admin).call("admin.products.save", {
      ...input,
      idempotencyKey: key(),
    }),
    rejects("CONFLICT"),
  );
  assert.equal(await count(), 1);

  const note = async (change: Partial<ManagedProduct>) => {
    const { details, ...product } = await managed("noted");
    assert.ok(details);
    await live(admin).call("admin.products.save", {
      idempotencyKey: key(),
      product: { ...product, details, ...change },
    });
    return (await logged("product", "Đầm mới")).note;
  };
  assert.equal(await note({}), "Lưu lại, không đổi nội dung");
  assert.equal(
    await note({ details: { ...emptyProductDetails, bust: "82" } }),
    "đổi nội dung khác",
  );
  assert.equal(await note({ imageAlt: "Ảnh khác" }), "đổi nội dung khác");
  assert.equal(
    await note({
      additionalPhotos: [{ url: "/images/sakura-luna-dress.png", alt: "Hai" }],
    }),
    "đổi nội dung khác",
  );
  // Leaving out details and further photos keeps them, so nothing changed.
  assert.equal(
    await note({ details: undefined, additionalPhotos: undefined }),
    "Lưu lại, không đổi nội dung",
  );

  await live(admin).call("admin.products.save", {
    idempotencyKey: key(),
    product: {
      ...old,
      slug: "noted-new",
      name: "Món vừa thêm",
      version: 0,
      rentalDays: 1,
    },
  });
  assert.equal(
    (await logged("product", "Món vừa thêm")).note.replace(/\u00a0/g, " "),
    "Thêm mới · Giá: 100.000 ₫ / ngày · Số món: 2 · Đang hiển thị",
  );
});

test("BL-38 AC3, AC4: blocked dates name the item, even after they are removed", async () => {
  await stocked("noted-block", 5);
  await stocked("noted-other", 5);
  const label = (offset: number) => iso(offset).split("-").reverse().join("/");
  const save = (change: Partial<InventoryBlock>) =>
    live(admin).call("admin.availability.save", {
      idempotencyKey: key(),
      block: {
        id: "",
        version: 0,
        productSlug: "noted-block",
        pickupDate: iso(1),
        returnDate: iso(1),
        quantity: 1,
        reason: "Sửa khóa",
        ...change,
      },
    });
  const { id } = await save({});
  const newest = async () => {
    const [entry] = await db.auditEvent.findMany({
      where: { entity: "inventory-block", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    return entry.note;
  };
  assert.equal(
    await newest(),
    `Món: noted-block · Số món: 1 · Ngày: ${label(1)} · Lý do: Sửa khóa`,
  );
  await save({ id, version: 1, returnDate: iso(3), quantity: 2 });
  assert.equal(
    await newest(),
    `Món: noted-block · Số món: 1 → 2 · Ngày: ${label(1)} → ${label(1)} đến ${label(3)} · Lý do: Sửa khóa`,
  );
  const long = "Lý do dài ".repeat(100);
  const moved = await save({
    id,
    version: 2,
    returnDate: iso(3),
    quantity: 2,
    productSlug: "noted-other",
    reason: long,
  });
  assert.equal(moved.reason, long.trim());
  const note = await newest();
  assert.ok(note.length <= 1000);
  assert.ok(
    note.startsWith(
      `Món: noted-other · Chuyển từ: noted-block · Số món: 2 · Ngày: ${label(1)} đến ${label(3)} · Lý do: Sửa khóa → Lý do dài`,
    ),
    note,
  );
  await live(admin).call("admin.availability.remove", {
    idempotencyKey: key(),
    id,
    version: 3,
  });
  const removed = await logged("availability", "noted-other");
  assert.equal(removed.action, "Unavailable dates removed");
  // Each line keeps the item it was about at that time.
  assert.ok(await logged("availability", "noted-block"));
});

test("a closed account is not reopened, and the Admin is told why", async () => {
  await staffMember("closed");
  await db.user.update({
    where: { id: "closed" },
    data: { active: false, staff: { update: { active: false } } },
  });
  const read = () =>
    db.staffProfile.findUniqueOrThrow({ where: { userId: "closed" } });
  const before = await read();
  const audits = () => db.auditEvent.count({ where: { entityId: "closed" } });
  const logged = await audits();
  await assert.rejects(
    live(admin).call("admin.staff.update", {
      idempotencyKey: key(),
      id: "closed",
      version: before.version,
      active: true,
    }),
    (error: ApiError) => {
      assert.match(error.message, /^Tài khoản này đã ngừng dùng/);
      return error.code === "CONFLICT";
    },
  );
  assert.deepEqual(await read(), before);
  assert.equal(await audits(), logged);
});

test("BL-38 AC3: staff locks and review decisions are written out", async () => {
  await staffMember("noted-staff");
  for (const [index, [active, note]] of (
    [
      [false, "Khóa tài khoản"],
      [true, "Mở lại tài khoản"],
      [true, "Lưu lại, không đổi gì"],
    ] as const
  ).entries()) {
    await live(admin).call("admin.staff.update", {
      idempotencyKey: key(),
      id: "noted-staff",
      version: index + 1,
      active,
    });
    const entry = await logged("staff", "noted-staff");
    assert.equal(entry.actorName, "owner");
    assert.equal(entry.note, note);
  }

  await stocked("noted-review");
  const order = await placed("noted-review", -5, -4, "completed");
  const review = await db.customerReview.create({
    data: {
      orderId: order.id,
      customerId: "c",
      rating: 5,
      story: "Đẹp",
      consentToPublish: true,
    },
  });
  for (const [index, decision] of (
    ["approved", "rejected"] as const
  ).entries()) {
    await live(admin).call("admin.reviews.moderate", {
      idempotencyKey: key(),
      id: review.id,
      version: index + 1,
      decision,
      note: "Lý do",
    });
    const entry = await logged("review", order.id);
    assert.equal(entry.action, `Review ${decision}`);
    assert.equal(entry.note, "Lý do");
  }
});
