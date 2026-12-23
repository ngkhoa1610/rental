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
    // A retired permission may still be stored; it is not sent to the staff page.
    permissions: ["payments_write", "orders_manage"],
    user: {
      name: "Staff",
      phone: "090",
      active: true,
      email: "private@test.invalid",
    },
  } as unknown as StaffRecord;
  assert.deepEqual(mapStaff(staff).permissions, ["orders:manage"]);
  assert.ok(!("email" in mapStaff(staff)));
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
  const { OR } = (
    calls[2] as {
      where: {
        order: { OR: { status: unknown; returnDate?: { gte?: Date } }[] };
      };
    }
  ).where.order;
  assert.deepEqual(
    OR.map(({ status }) => status),
    [{ in: ["confirmed", "renting"] }, "renting", "cleaning"],
  );
  assert.deepEqual(
    OR.map(({ returnDate }) => returnDate?.gte),
    [day, undefined, undefined],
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
