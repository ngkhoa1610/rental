/**
 * Who may do what, checked through the HTTP boundary for every route in `apiRoutes`.
 * The expected access is written out here and not taken from the code it checks.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import type { OperationName } from "../../src/lib/api/contracts";
import { apiRoutes } from "../../src/lib/api/http";
import { handleAuth } from "../../src/server/auth/handler";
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
type Scope = "customer" | "admin";
type Access = "public" | "customer" | "staff" | "admin";
interface Visitor {
  id: string;
  scope: Scope;
  token: string;
  csrf: string;
}
const nobody: Visitor = { id: "", scope: "customer", token: "", csrf: "" };
let owner: Visitor, stranger: Visitor, staff: Visitor, admin: Visitor;

const range = { pickupDate: "2031-03-01", returnDate: "2031-03-02" };
const slug = "access-dress";
const feedbackPhoto = "00000000-0000-4000-8000-000000000001";
const product = {
  slug,
  version: 1,
  name: "Access dress",
  description: "Fixture",
  category: "Dresses",
  collection: "Tests",
  occasions: [],
  price: 100000,
  rentalDays: 1,
  quantity: 5,
  visibility: "published",
  image: "/images/sakura-muse-dress.png",
  imageAlt: "Fixture",
};
/** Every operation: who may use it, and a request with the right shape. */
const operations: Record<
  OperationName,
  { access: Access; input: Record<string, unknown> }
> = {
  "catalog.list": { access: "public", input: { query: "a", sort: "featured" } },
  "catalog.get": { access: "public", input: { slug } },
  "session.get": { access: "public", input: {} },
  "availability.calendar": {
    access: "public",
    input: { productSlug: slug, month: "2031-03" },
  },
  "availability.check": { access: "public", input: range },
  "availability.quote": {
    access: "public",
    input: { ...range, items: [{ productSlug: slug, quantity: 1 }] },
  },
  "session.logout": { access: "customer", input: {} },
  "profile.update": {
    access: "customer",
    input: { name: "Fixture", phone: "0900000000" },
  },
  "orders.create": {
    access: "customer",
    input: { quoteId: "access-quote", notes: "", unansweredQuoteIds: [] },
  },
  "orders.list": { access: "customer", input: {} },
  "orders.get": { access: "customer", input: { orderId: "access-order" } },
  "orders.cancel": {
    access: "customer",
    input: { orderId: "access-order", version: 1 },
  },
  "admin.products.list": { access: "staff", input: {} },
  "admin.products.save": { access: "staff", input: { product } },
  "admin.categories.list": { access: "staff", input: {} },
  "admin.categories.save": {
    access: "admin",
    input: {
      category: {
        id: "access-category",
        kind: "category",
        version: 1,
        name: "Access category",
        accessory: false,
        position: 100,
      },
    },
  },
  "admin.categories.remove": {
    access: "admin",
    input: { id: "access-category", kind: "category", version: 1, moves: [] },
  },
  "admin.availability.stock": {
    access: "staff",
    input: { month: "2031-03", productSlug: slug },
  },
  "admin.availability.save": {
    access: "staff",
    input: {
      block: {
        ...range,
        id: "",
        productSlug: slug,
        version: 0,
        quantity: 1,
        reason: "Fixture",
      },
    },
  },
  "admin.availability.remove": {
    access: "staff",
    input: { id: "access-block", version: 1 },
  },
  "admin.customers.list": {
    access: "staff",
    input: { page: "1", query: "a" },
  },
  "admin.customers.get": {
    access: "staff",
    input: { customerId: "access-owner" },
  },
  "admin.reviews.list": { access: "staff", input: { page: "1" } },
  "admin.reviews.moderate": {
    access: "staff",
    input: {
      id: "access-review",
      version: 1,
      decision: "rejected",
      note: "Fixture",
    },
  },
  "admin.orders.list": {
    access: "staff",
    input: { page: "1", query: "a", from: "2031-01-01", to: "2031-12-31" },
  },
  "admin.orders.get": { access: "staff", input: { orderId: "access-order" } },
  "admin.orders.summary": { access: "staff", input: {} },
  "admin.orders.transition": {
    access: "staff",
    input: {
      orderId: "access-order",
      version: 1,
      status: "rejected",
      note: "Fixture",
    },
  },
  "admin.feedback.list": { access: "admin", input: { page: "1" } },
  "admin.feedback.save": {
    access: "admin",
    input: {
      feedback: {
        id: "access-feedback",
        version: 1,
        label: "Fixture",
        visibility: "draft",
        photos: [{ id: feedbackPhoto, kind: "chat" }],
      },
    },
  },
  "admin.feedback.remove": {
    access: "admin",
    input: { id: "access-feedback", version: 1 },
  },
  "admin.staff.list": { access: "admin", input: {} },
  "admin.staff.update": {
    access: "admin",
    input: { id: "access-staff", version: 1, active: true },
  },
  "admin.staff.invite": {
    access: "admin",
    input: { name: "Fixture", email: "access-new@test.invalid" },
  },
  "admin.staff.resend": { access: "admin", input: { id: "access-staff" } },
  "admin.activity.list": { access: "admin", input: { page: "1" } },
};
const names = Object.keys(operations) as OperationName[];
const isWrite = (name: OperationName) => apiRoutes[name]!.method !== "GET";
const isAdmin = (name: OperationName) => name.startsWith("admin.");

async function send(
  name: OperationName,
  who: Visitor,
  input: Record<string, unknown> = operations[name].input,
  options: { headers?: Record<string, string>; cookie?: string } = {},
) {
  // The limits have their own tests; here they would hide the answer.
  await db.rateLimitBucket.deleteMany();
  const { method, path } = apiRoutes[name]!;
  const address = new URL(`${origin}/api/v1${path}`);
  const body = { ...input };
  if (method === "GET")
    for (const [field, value] of Object.entries(body))
      address.searchParams.set(
        field,
        typeof value === "object" ? JSON.stringify(value) : String(value),
      );
  else if (
    !["session.logout", "profile.update", "availability.quote"].includes(name)
  )
    body.idempotencyKey ??= crypto.randomUUID();
  const response = await handleRentalRequest(
    new Request(address, {
      method,
      headers: {
        cookie:
          options.cookie ??
          (who.token ? `${tokenCookie(who.scope)}=${who.token}` : ""),
        ...(method !== "GET" && {
          origin,
          "content-type": "application/json",
          "x-csrf-token": who.csrf,
        }),
        ...options.headers,
      },
      ...(method !== "GET" && { body: JSON.stringify(body) }),
    }),
    path.slice(1).split("/"),
    db,
  );
  return { status: response.status, text: await response.text() };
}

async function signIn(id: string, scope: Scope): Promise<Visitor> {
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
  return { id, scope, token, csrf: (await reply.json()).data.csrfToken };
}

before(async () => {
  for (const id of [
    "access-owner",
    "access-other",
    "access-staff",
    "access-admin",
  ])
    await db.user.create({
      data: { id, name: id, phone: "0900000000", email: `${id}@test.invalid` },
    });
  await db.staffProfile.create({
    data: { userId: "access-staff", ...storedRole("staff") },
  });
  // The shop has one Admin; another file of this run may have made it already.
  const present = await db.staffProfile.findFirst({
    where: { isOwner: true, active: true },
  });
  if (!present)
    await db.staffProfile.create({
      data: { userId: "access-admin", ...storedRole("admin") },
    });
  const { slug: address, image, imageAlt, ...rest } = product;
  await db.product.create({
    data: {
      ...rest,
      id: "access-product",
      slug: address,
      category: "Dresses",
      visibility: "published",
      images: { create: { url: image, alt: imageAlt, position: 0 } },
    },
  });
  await db.inventoryBlock.create({
    data: {
      id: "access-block",
      productId: "access-product",
      pickupDate: new Date("2031-04-01"),
      returnDate: new Date("2031-04-02"),
      quantity: 1,
      reason: "Fixture",
      createdById: "access-staff",
    },
  });
  const dates = {
    pickupDate: new Date(range.pickupDate),
    returnDate: new Date(range.returnDate),
  };
  const quote = (id: string) => ({
    id,
    userId: "access-owner",
    ...dates,
    total: 200000,
    policyVersion: process.env.RENTAL_PRICING_VERSION ?? "",
    policyLabel: "Fixture",
    expiresAt: new Date(Date.now() + 3_600_000),
  });
  await db.rentalQuote.create({
    data: {
      ...quote("access-quote"),
      lines: {
        create: {
          productId: "access-product",
          productSlug: slug,
          name: product.name,
          quantity: 1,
          amount: 200000,
          available: 5,
        },
      },
    },
  });
  for (const [id, status] of [
    ["access-order", "pending"],
    ["access-done", "completed"],
    ["access-reviewed", "completed"],
  ] as const) {
    await db.rentalQuote.create({ data: quote(`${id}-quote`) });
    await db.rentalOrder.create({
      data: {
        id,
        status,
        customerId: "access-owner",
        quoteId: `${id}-quote`,
        contactName: "Private name",
        contactPhone: "0911222333",
        ...dates,
        total: 200000,
        notes: "",
      },
    });
  }
  await db.customerReview.create({
    data: {
      id: "access-review",
      orderId: "access-reviewed",
      customerId: "access-owner",
      rating: 5,
      story: "Fixture",
      consentToPublish: true,
    },
  });
  await db.category.create({
    data: {
      kind: "category",
      id: "access-category",
      name: "Access category",
      position: 100,
    },
  });
  await db.feedback.create({
    data: {
      id: "access-feedback",
      label: "Fixture",
      photos: { create: { id: feedbackPhoto, data: new Uint8Array([1]) } },
    },
  });
  owner = await signIn("access-owner", "customer");
  stranger = await signIn("access-other", "customer");
  staff = await signIn("access-staff", "admin");
  admin = await signIn(present?.userId ?? "access-admin", "admin");
});
after(async () => {
  await db.category.deleteMany({ where: { id: "access-category" } });
  await db.$disconnect();
});

/** Rows that a refused request must leave alone. */
const state = async () =>
  JSON.stringify([
    await db.rentalOrder.findMany({ orderBy: { id: "asc" } }),
    await db.product.findMany({ orderBy: { id: "asc" } }),
    await db.staffProfile.findMany({ orderBy: { userId: "asc" } }),
    await db.user.findMany({ orderBy: { id: "asc" } }),
    await db.inventoryBlock.findMany({ orderBy: { id: "asc" } }),
    await db.customerReview.findMany({ orderBy: { id: "asc" } }),
    await db.category.findMany({ orderBy: { id: "asc" } }),
    await db.feedback.findMany({ orderBy: { id: "asc" } }),
    await db.feedbackPhoto.findMany({ orderBy: { id: "asc" } }),
    await db.auditEvent.count(),
  ]);

test("every operation has a route and an expected access here", () => {
  assert.deepEqual(names.toSorted(), Object.keys(apiRoutes).toSorted());
});

test("a visitor, a customer and staff are refused what is not theirs", async () => {
  const before = await state();
  for (const name of names) {
    const { access } = operations[name];
    if (access === "public") continue;
    assert.equal((await send(name, nobody)).status, 401, `${name}: visitor`);
    if (isAdmin(name)) {
      assert.equal((await send(name, owner)).status, 401, `${name}: customer`);
      // A customer session under the name of the staff cookie is still no staff session.
      const renamed = `${tokenCookie("admin")}=${owner.token}`;
      assert.equal(
        (await send(name, owner, undefined, { cookie: renamed })).status,
        401,
        `${name}: renamed cookie`,
      );
    } else {
      const renamed = `${tokenCookie("customer")}=${admin.token}`;
      assert.equal(
        (await send(name, admin, undefined, { cookie: renamed })).status,
        401,
        `${name}: staff session in the customer area`,
      );
    }
    if (access === "admin")
      assert.equal((await send(name, staff)).status, 403, `${name}: staff`);
  }
  assert.equal(await state(), before);
});

test("ended, expired and locked sessions open nothing", async () => {
  const before = await state();
  const visitor = await signIn("access-staff", "admin");
  const where = { sessionToken: hashSessionToken(visitor.token) };
  await db.session.update({
    where,
    data: { expires: new Date(Date.now() - 1) },
  });
  for (const name of names.filter(isAdmin))
    assert.equal((await send(name, visitor)).status, 401, `${name}: expired`);
  await db.session.update({
    where,
    data: { expires: new Date(Date.now() + 3_600_000) },
  });
  const lock = (active: boolean) =>
    db.staffProfile.update({
      where: { userId: "access-staff" },
      data: { active },
    });
  await lock(false);
  for (const name of names.filter(isAdmin))
    assert.equal((await send(name, visitor)).status, 401, `${name}: locked`);
  await lock(true);
  await db.session.delete({ where });
  assert.equal((await send("admin.orders.list", visitor)).status, 401);
  // updatedAt moves with the lock, so compare what matters.
  const strip = (value: string) => value.replace(/"updatedAt":"[^"]+"/g, "");
  assert.equal(strip(await state()), strip(before));
});

test("every write needs this session's form token and the shop's own origin", async () => {
  const before = await state();
  for (const name of names.filter(isWrite)) {
    const who = isAdmin(name) ? admin : owner;
    const refused: [string, Record<string, string>][] = [
      ["other origin", { origin: "https://other.test" }],
      ["null origin", { origin: "null" }],
      ["similar origin", { origin: `${origin}.other.test` }],
      ["cross-site", { "sec-fetch-site": "cross-site" }],
    ];
    if (name !== "availability.quote")
      refused.push(
        ["no token", { "x-csrf-token": "" }],
        ["token of somebody else", { "x-csrf-token": stranger.csrf }],
        [
          "token of the other area",
          { "x-csrf-token": isAdmin(name) ? owner.csrf : admin.csrf },
        ],
      );
    for (const [label, headers] of refused)
      assert.equal(
        (await send(name, who, undefined, { headers })).status,
        403,
        `${name}: ${label}`,
      );
  }
  assert.equal(await state(), before);
});

test("a customer cannot see or use what belongs to another customer", async () => {
  const before = await state();
  for (const name of [
    "orders.get",
    "orders.cancel",
    "orders.create",
  ] as const) {
    const { status, text } = await send(name, stranger);
    assert.equal(status, 404, name);
    assert.doesNotMatch(text, /Private name|0911222333|access-owner/);
  }
  const list = await send("orders.list", stranger);
  assert.equal(list.text, '{"data":[]}');
  assert.equal(await state(), before);
});

test("fields that the server decides are refused", async () => {
  const before = await state();
  const extras = {
    id: "access-owner",
    role: "admin",
    isOwner: true,
    permissions: ["staff:manage"],
    customerId: "access-other",
    userId: "access-other",
    total: 1,
    amount: 1,
    scope: "admin",
  };
  for (const name of names.filter(isWrite))
    for (const [field, value] of Object.entries(extras)) {
      if (field in operations[name].input) continue;
      const input = { ...operations[name].input, [field]: value };
      const who = isAdmin(name) ? admin : owner;
      assert.equal(
        (await send(name, who, input)).status,
        400,
        `${name}: ${field}`,
      );
    }
  assert.equal(await state(), before);
});

test("replies carry no password, session or form secrets", async () => {
  for (const name of names.filter((name) => !isWrite(name))) {
    const { status, text } = await send(name, isAdmin(name) ? admin : owner);
    assert.equal(status, 200, `${name}: ${text}`);
    assert.doesNotMatch(
      text,
      /passwordHash|scrypt-v1|sessionToken|fingerprint/,
      name,
    );
    if (name !== "admin.staff.list")
      assert.doesNotMatch(text, /@test\.invalid/, `${name}: email`);
  }
});

test("malformed values are refused, never a server failure", async () => {
  const values: unknown[] = [
    null,
    "",
    " ",
    "\0",
    "\ud800",
    "' OR 1=1 --",
    "%_\\",
    "<script>",
    "../../etc",
    "9999-12-31",
    "0000-00-00",
    "2031-02-31",
    "9999-99",
    "x".repeat(6000),
    -1,
    0,
    1.5,
    2147483647,
    1e308,
    true,
    [],
    {},
    [null],
    { toString: "x" },
  ];
  const failures: string[] = [];
  const attempt = async (
    name: OperationName,
    input: Record<string, unknown>,
    label: string,
  ) => {
    const { status } = await send(name, isAdmin(name) ? admin : owner, input);
    if (status >= 500) failures.push(`${name} ${label}: ${status}`);
  };
  for (const name of names) {
    if (name === "session.logout") continue;
    const { input } = operations[name];
    for (const [field, current] of Object.entries(input))
      for (const value of values) {
        const label = JSON.stringify(value)?.slice(0, 30);
        await attempt(name, { ...input, [field]: value }, `${field}=${label}`);
        if (current && typeof current === "object" && !Array.isArray(current))
          for (const inner of Object.keys(current))
            await attempt(
              name,
              { ...input, [field]: { ...current, [inner]: value } },
              `${field}.${inner}=${label}`,
            );
      }
  }
  assert.deepEqual(failures, []);
});

test("sign-in and registration refuse malformed values", async () => {
  const failures: string[] = [];
  const secret = randomBytes(20).toString("hex");
  const nul = "\0";
  for (const scope of ["customer", "admin"] as const)
    for (const action of [
      "login",
      "register",
      "reset-password",
      "change-password",
    ])
      for (const body of [
        "",
        "null",
        "[]",
        "{",
        ...[
          { email: { contains: "@" }, password: { not: "" } },
          { email: ["a@test.invalid"], password: secret },
          { email: `a${nul}@test.invalid`, password: secret },
          { token: { not: "" }, password: secret },
          { token: nul, password: secret },
          {
            name: "a",
            email: "b@test.invalid",
            password: secret,
            staff: { create: { isOwner: true } },
          },
        ].map((value) => JSON.stringify(value)),
      ]) {
        await db.rateLimitBucket.deleteMany();
        const prefix = scope === "admin" ? "/api/admin/auth/" : "/api/auth/";
        const { status } = await handleAuth(
          scope,
          new Request(origin + prefix + action, {
            method: "POST",
            headers: { origin, "content-type": "application/json" },
            body,
          }),
          db,
          () => {},
        );
        if (status < 400 || status >= 500)
          failures.push(
            `${scope} ${action} ${body.replace(secret, "…")}: ${status}`,
          );
      }
  assert.deepEqual(failures, []);
});
