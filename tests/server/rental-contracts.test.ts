import { rolePermissions } from "../../src/lib/access";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Prisma, type PrismaClient } from "../../src/generated/prisma/client";
import { mapOrder, mapQuote, mapStaff } from "../../src/server/rental/mappers";
import type {
  OrderRecord,
  QuoteRecord,
  StaffRecord,
} from "../../src/server/rental/models";
import { createRentalReadRepository } from "../../src/server/rental/prisma-repository";
import { serializable, lockProducts } from "../../src/server/db/transaction";
import { requireEarlyHandover } from "../../src/server/rental/stock";
import { inputSchemas, parseInput } from "../../src/server/rental/input";
import { ApiError, type OperationName } from "../../src/lib/api/contracts";
import { isContactPhone } from "../../src/lib/contact-details";
import {
  lacksDeliveryAddress,
  requestNotes,
} from "../../src/lib/store-details";

const day = new Date("2030-01-01T00:00:00Z");
test("order mapper preserves customer snapshots and excludes internal payment ledger", () => {
  const record = {
    id: "o",
    customerId: "u",
    contactName: "Snapshot",
    contactPhone: "0900000000",
    pickupDate: day,
    returnDate: day,
    total: 280000,
    notes: "size advice",
    status: "pending",
    version: 1,
    createdAt: day,
    lines: [],
    changes: [],
    audits: [],
    payments: [
      {
        id: "p",
        kind: "collection",
        amount: 100000,
        occurredAt: day,
        actorId: "staff",
        note: "Cash",
      },
    ],
    secret: crypto.randomUUID(),
  } as unknown as OrderRecord;
  const dto = mapOrder(record);
  assert.equal(dto.contact.name, "Snapshot");
  assert.equal(dto.pickupDate, "2030-01-01");
  assert.equal(dto.status, "pending");
  assert.ok(!("payment" in dto));
  assert.ok(!("payments" in dto));
  assert.ok(!("secret" in dto));
});
test("quote and staff mapper return explicit DTOs with correct permission names", () => {
  const quote = {
    id: "q",
    pickupDate: day,
    returnDate: day,
    total: 1,
    currency: "VND",
    policyLabel: "Fixture",
    expiresAt: day,
    lines: [],
    policyVersion: "internal",
  } as unknown as QuoteRecord;
  assert.ok(!("policyVersion" in mapQuote(quote)));
  assert.throws(() => mapQuote({ ...quote, currency: "USD" }));
  const staff = {
    userId: "u",
    active: true,
    version: 2,
    isOwner: false,
    // Left from an older version. The role decides now, not this list.
    permissions: ["payments_write", "orders_manage"],
    user: {
      name: "Staff",
      phone: "090",
      active: true,
      email: "private@test.invalid",
      passwordHash: null,
    },
  } as unknown as StaffRecord;
  assert.deepEqual(mapStaff(staff), {
    id: "u",
    name: "Staff",
    phone: "090",
    role: "staff",
    permissions: rolePermissions.staff,
    active: true,
    needsPassword: true,
    version: 2,
  });
});
test("repository puts owner and publication conditions in SQL query and matches approved held statuses", async () => {
  const calls: unknown[] = [];
  const db = {
    product: {
      findFirst: async (args: unknown) => {
        calls.push(args);
        return null;
      },
    },
    rentalOrder: {
      findFirst: async (args: unknown) => {
        calls.push(args);
        return null;
      },
    },
    orderLine: {
      findMany: async (args: unknown) => {
        calls.push(args);
        return [];
      },
    },
    inventoryBlock: {
      findMany: async (args: unknown) => {
        calls.push(args);
        return [];
      },
    },
  } as unknown as PrismaClient;
  const repository = createRentalReadRepository(db);
  await repository.findCustomerOrder("o", "u");
  assert.deepEqual((calls[0] as { where: unknown }).where, {
    id: "o",
    customerId: "u",
  });
  await repository.findPublishedProduct("muse");
  assert.deepEqual((calls[1] as { where: unknown }).where, {
    slug: "muse",
    visibility: "published",
  });
  await repository.allocations(["p"], { pickupDate: day, returnDate: day });
  // Overdue rentals and items being cleaned hold stock beyond their return date, so
  // neither of those two branches may require returnDate to reach the asked range.
  // Items away from the shop are held from today on, whatever their pickup date.
  type Branch = {
    status: unknown;
    pickupDate?: { lte: Date };
    returnDate?: { gte?: Date };
  };
  const branches = (call: unknown) =>
    (call as { where: { order: { OR: Branch[] } } }).where.order.OR;
  const OR = branches(calls[2]);
  assert.deepEqual(
    OR.map(({ status }) => status),
    ["confirmed", "renting", "renting", "cleaning"],
  );
  assert.deepEqual(
    OR.map(({ returnDate }) => returnDate?.gte),
    [day, day, undefined, undefined],
  );
  assert.deepEqual(
    OR.map(({ pickupDate }) => pickupDate?.lte),
    [day, undefined, undefined, undefined],
  );
  const past = new Date("2020-01-01T00:00:00Z");
  await repository.allocations(["p"], { pickupDate: past, returnDate: past });
  assert.deepEqual(
    branches(calls[4]).map(({ pickupDate }) => pickupDate?.lte),
    [past, past, past, past],
  );
});
test("serializable retry reruns only transient transactions; row locks parameterize product IDs", async () => {
  let attempts = 0;
  const db = {
    $transaction: async (
      work: (tx: unknown) => Promise<unknown>,
      options: unknown,
    ) => {
      assert.equal(
        (options as { isolationLevel: string }).isolationLevel,
        "Serializable",
      );
      if (++attempts < 3)
        throw new Prisma.PrismaClientKnownRequestError("retry", {
          code: "P2034",
          clientVersion: "7.9.1",
        });
      return work({});
    },
  } as unknown as PrismaClient;
  assert.equal(await serializable(db, async () => "committed"), "committed");
  assert.equal(attempts, 3);
  const permanent = {
    $transaction: async () => {
      throw new Error("invalid");
    },
  } as unknown as PrismaClient;
  await assert.rejects(
    serializable(permanent, async () => "bad"),
    /invalid/,
  );
  let values: unknown[] = [];
  const tx = {
    $queryRaw: async (query: { values: unknown[]; sql: string }) => {
      values = query.values;
      assert.ok(!query.sql.includes("DROP"));
    },
  } as unknown as Prisma.TransactionClient;
  await lockProducts(tx, ["z", "a'; DROP TABLE Product; --", "z"]);
  assert.deepEqual(values, ["a'; DROP TABLE Product; --", "z"]);
});

test("a rental becomes overdue at midnight in Vietnam, not in UTC", async (t) => {
  const line = {
    productId: "p",
    quantity: 1,
    order: {
      status: "renting",
      pickupDate: new Date("2030-06-01T00:00:00Z"),
      returnDate: new Date("2030-06-02T00:00:00Z"),
    },
  };
  const db = {
    orderLine: { findMany: async () => [line] },
    inventoryBlock: { findMany: async () => [] },
  } as unknown as PrismaClient;
  const heldUntil = async (now: string) => {
    t.mock.timers.reset();
    t.mock.timers.enable({ apis: ["Date"], now: Date.parse(now) });
    const [hold] = await createRentalReadRepository(db).allocations(["p"], {
      pickupDate: line.order.pickupDate,
      returnDate: new Date("2030-07-01T00:00:00Z"),
    });
    return hold.returnDate.getUTCFullYear();
  };
  assert.equal(await heldUntil("2030-06-02T16:59:59Z"), 2030);
  assert.equal(await heldUntil("2030-06-02T17:00:00Z"), 9999);
});

test("an early handover holds from, and is checked from, the same Vietnamese today", async (t) => {
  const order = {
    id: "early",
    status: "renting",
    pickupDate: new Date("2030-06-03T00:00:00Z"),
    returnDate: new Date("2030-06-04T00:00:00Z"),
    lines: [{ productId: "p", quantity: 1 }],
  };
  const at = (now: string) => {
    t.mock.timers.reset();
    t.mock.timers.enable({ apis: ["Date"], now: Date.parse(now) });
  };
  const held = {
    orderLine: { findMany: async () => [{ ...order.lines[0], order }] },
    inventoryBlock: { findMany: async () => [] },
  } as unknown as PrismaClient;
  const heldFrom = async (now: string) => {
    at(now);
    const [hold] = await createRentalReadRepository(held).allocations(
      ["p"],
      order,
    );
    return hold.pickupDate.toISOString().slice(0, 10);
  };
  assert.equal(await heldFrom("2030-06-01T16:59:59Z"), "2030-06-01");
  assert.equal(await heldFrom("2030-06-01T17:00:00Z"), "2030-06-02");
  assert.equal(await heldFrom("2030-06-09T00:00:00Z"), "2030-06-03");

  const asked: { gte: Date; lte: Date }[] = [];
  const tx = {
    product: { findMany: async () => [{ id: "p", quantity: 1 }] },
    orderLine: { findMany: async () => [] },
    inventoryBlock: {
      findMany: async ({
        where,
      }: {
        where: { pickupDate: { lte: Date }; returnDate: { gte: Date } };
      }) => {
        asked.push({ gte: where.returnDate.gte, lte: where.pickupDate.lte });
        return [];
      },
    },
  } as unknown as Prisma.TransactionClient;
  for (const now of [
    "2030-06-01T16:59:59Z",
    "2030-06-01T17:00:00Z",
    // Pickup day itself, and later: nothing more to check.
    "2030-06-02T17:00:00Z",
    "2030-06-09T00:00:00Z",
  ]) {
    at(now);
    await requireEarlyHandover(tx, order);
  }
  const june = (date: number) => new Date(`2030-06-0${date}T00:00:00Z`);
  assert.deepEqual(asked, [
    { gte: june(1), lte: june(2) },
    { gte: june(2), lte: june(2) },
  ]);
});

/** One accepted input for every operation that takes text. */
const change = { idempotencyKey: "k", orderId: "o", version: 1 };
const dates = { pickupDate: "2030-01-01", returnDate: "2030-01-02" };
const samples: Partial<Record<OperationName, object>> = {
  "reviews.create": {
    idempotencyKey: "k",
    orderId: "o",
    rating: 5,
    story: "s",
    consentToPublish: true,
    mediaIds: ["m"],
  },
  "catalog.list": {
    query: "q",
    category: "c",
    occasion: "o",
    collection: "c",
    sort: "featured",
  },
  "catalog.get": { slug: "s" },
  "profile.update": { name: "n", phone: "0900000000" },
  "availability.calendar": { productSlug: "s", month: "2030-01" },
  "availability.check": dates,
  "availability.quote": {
    ...dates,
    items: [{ productSlug: "s", quantity: 1 }],
  },
  "orders.create": {
    idempotencyKey: "k",
    quoteId: "q",
    notes: "n",
    unansweredQuoteIds: ["u"],
  },
  "orders.get": { orderId: "o" },
  "orders.cancel": change,
  "orders.change": { ...change, kind: "dates", dates, reason: "r" },
  "admin.products.save": {
    idempotencyKey: "k",
    product: {
      slug: "s",
      version: 0,
      name: "n",
      description: "d",
      category: "Dresses",
      collection: "c",
      occasions: ["Party"],
      price: 1,
      rentalDays: 1,
      quantity: 1,
      visibility: "draft",
      image: "/images/a.png",
      imageAlt: "a",
      additionalPhotos: [{ url: "/images/b.png", alt: "b" }],
      details: {
        sizeLabel: "M",
        bust: "82",
        waist: "64",
        hips: "90",
        length: "120",
        material: "m",
        care: "c",
      },
    },
  },
  "admin.availability.stock": { month: "2030-01", productSlug: "s" },
  "admin.availability.save": {
    idempotencyKey: "k",
    block: {
      ...dates,
      id: "b",
      productSlug: "s",
      version: 1,
      quantity: 1,
      reason: "r",
    },
  },
  "admin.availability.remove": { idempotencyKey: "k", id: "b", version: 1 },
  "admin.customers.list": { query: "q" },
  "admin.customers.get": { customerId: "c" },
  "admin.activity.list": { kind: "product" },
  "admin.content.save": {
    idempotencyKey: "k",
    content: {
      id: "i",
      version: 1,
      kind: "lookbook",
      title: "t",
      body: "b",
      productSlugs: ["s"],
      visibility: "draft",
    },
  },
  "admin.reviews.list": { moderation: "pending" },
  "admin.reviews.moderate": {
    idempotencyKey: "k",
    id: "r",
    version: 1,
    decision: "approved",
    note: "n",
  },
  "admin.staff.update": {
    idempotencyKey: "k",
    id: "s",
    version: 1,
    active: true,
  },
  "admin.staff.invite": {
    idempotencyKey: "k",
    name: "n",
    email: "a@test.invalid",
  },
  "admin.staff.resend": { idempotencyKey: "k", id: "s" },
  "admin.orders.list": {
    query: "q",
    queue: "pending",
    status: "pending",
    dateKind: "pickupDate",
    from: "2030-01-01",
    to: "2030-01-02",
    customerId: "c",
  },
  "admin.orders.get": { orderId: "o" },
  "admin.orders.transition": { ...change, status: "confirmed", note: "n" },
  "admin.orders.resolve": {
    ...change,
    changeId: "c",
    decision: "accepted",
    note: "n",
  },
  "admin.payments.record": {
    ...change,
    kind: "refund",
    amount: 1,
    occurredAt: "2030-01-01T00:00:00Z",
    note: "n",
  },
};
/** The value once for every text in it, with a NUL character in that text. */
function* withNul(value: unknown): Generator<unknown> {
  if (typeof value === "string") yield `${value}\0${value}`;
  else if (typeof value === "object" && value !== null)
    for (const [name, part] of Object.entries(value))
      for (const broken of withNul(part))
        yield Array.isArray(value)
          ? value.with(Number(name), broken)
          : { ...value, [name]: broken };
}
test("BL-71 AC5: no text or id of any operation may contain a NUL character", () => {
  for (const [operation, schema] of Object.entries(inputSchemas)) {
    const sample = samples[operation as OperationName];
    if (!sample) {
      assert.ok(schema.safeParse({}).success, `${operation} needs a sample`);
      continue;
    }
    parseInput(operation as OperationName, sample);
    let texts = 0;
    for (const broken of withNul(sample)) {
      texts++;
      assert.throws(
        () => parseInput(operation as OperationName, broken),
        (error) => error instanceof ApiError && error.code === "VALIDATION",
        `${operation} ${JSON.stringify(broken)}`,
      );
    }
    assert.ok(texts > 0);
  }
});

test("BL-71 AC4: a phone needs eight digits, whatever separates them", () => {
  for (const phone of [
    "0900000000",
    "+84 (90) 000-0000",
    " 12345678 ",
    "1234-5678",
  ])
    assert.ok(isContactPhone(phone), phone);
  for (const phone of [
    "--------",
    "        ",
    "1234567-",
    "(((())))",
    "+1234567",
    "09000000a0",
    "0900+000000",
    "123456789012345678901",
    "",
  ]) {
    assert.ok(!isContactPhone(phone), phone);
    assert.throws(() => parseInput("profile.update", { name: "n", phone }));
  }
});

test("BL-71 AC6: a delivery line without an address is found, others are not", () => {
  const filled = requestNotes("Gọi trước", "", "shipping", "1 Đường A");
  const line = filled.split("\n")[0].replace("1 Đường A", "");
  for (const notes of [
    line,
    line.trim(),
    `${line} \t\u00a0`,
    `Size M\n${line}\nGọi trước`,
    `${line}\r\nGọi trước`,
  ])
    assert.ok(lacksDeliveryAddress(notes), JSON.stringify(notes));
  for (const notes of ["", "Gọi trước", filled, `Hỏi: ${line}`])
    assert.ok(!lacksDeliveryAddress(notes), JSON.stringify(notes));
});
