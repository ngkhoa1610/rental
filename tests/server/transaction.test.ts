import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import { serializable } from "@/server/db/transaction";
import { handleRentalRequest } from "@/server/http/handler";

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError("PRIVATE " + code, {
    code,
    clientVersion: "test",
    meta,
  });
const driver = (kind: string) =>
  Object.assign(new Error("PRIVATE " + kind, { cause: { kind } }), {
    name: "DriverAdapterError",
  });
const atCommit = driver("TransactionWriteConflict");
const conflicts: [string, Error][] = [
  ["in a query", known("P2034")],
  ["at COMMIT", atCommit],
  ["in a raw row lock", known("P2010", { driverAdapterError: atCommit })],
];

/** Runs waits at once on a fake clock and records them. */
function fakeClock(t: TestContext) {
  const waits: number[] = [];
  let now = Date.UTC(2030, 0, 1);
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "setTimeout", ((done: () => void, ms: number) => {
    waits.push(ms);
    now += ms;
    queueMicrotask(done);
  }) as never);
  return { waits, pass: (ms: number) => (now += ms) };
}
/** Fails with the given errors in turn, repeating the last one unless it is null. */
function failing(errors: (Error | null)[], onAttempt = () => {}) {
  const calls = { count: 0 };
  const $transaction = async (
    work: (tx: unknown) => Promise<unknown>,
    options: { isolationLevel: string },
  ) => {
    assert.equal(options.isolationLevel, "Serializable");
    const error = errors[Math.min(calls.count++, errors.length - 1)];
    onAttempt();
    if (error) throw error;
    return work({});
  };
  return { calls, db: { $transaction } as unknown as PrismaClient };
}
const saved = async () => "saved";
const busy = (error: unknown) =>
  error instanceof ApiError &&
  error.code === "UNAVAILABLE" &&
  error.status === 503;

for (const [name, error] of conflicts) {
  test(`a conflict found ${name} is retried up to 8 times`, async (t) => {
    fakeClock(t);
    const late = failing([...Array(7).fill(error), null]);
    assert.equal(await serializable(late.db, saved), "saved");
    assert.equal(late.calls.count, 8);
    const never = failing([error]);
    await assert.rejects(serializable(never.db, saved), busy);
    assert.equal(never.calls.count, 8);
  });

  test(`a lasting conflict found ${name} answers 503 with one safe log line`, async (t) => {
    fakeClock(t);
    const origin = process.env.APP_ORIGIN;
    process.env.APP_ORIGIN = "http://localhost";
    t.after(() => {
      if (origin === undefined) delete process.env.APP_ORIGIN;
      else process.env.APP_ORIGIN = origin;
    });
    const log = t.mock.method(console, "error", () => {});
    const upsert = t.mock.fn(async () => ({ count: 1 }));
    const quote = (failure: Error) =>
      handleRentalRequest(
        new Request("http://localhost/api/v1/availability/quotes", {
          method: "POST",
          headers: {
            origin: "http://localhost",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            pickupDate: "2030-06-01",
            returnDate: "2030-06-02",
            items: [{ productSlug: "p", quantity: 1 }],
          }),
        }),
        ["availability", "quotes"],
        Object.assign(failing([failure]).db, { rateLimitBucket: { upsert } }),
      );
    const response = await quote(error);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: {
        code: "UNAVAILABLE",
        message: "Many requests are being processed. Please send again.",
        fields: {},
      },
    });
    // Retries inside the server count as one request.
    assert.equal(upsert.mock.callCount(), 1);
    assert.equal(log.mock.callCount(), 1);
    assert.deepEqual(JSON.parse(String(log.mock.calls[0].arguments[0])), {
      event: "rental-api-failure",
      operation: "availability.quote",
      stage: "service",
      requestId: response.headers.get("X-Request-Id"),
      code: "UNAVAILABLE",
    });
    for (const code of ["P2002", "P2025"])
      assert.equal((await quote(known(code))).status, 409);
    assert.equal(log.mock.callCount(), 1);
  });
}

test("waits between attempts are random, growing and stop after 5 seconds", async (t) => {
  const { waits, pass } = fakeClock(t);
  const random = t.mock.method(Math, "random", () => 0);
  await assert.rejects(serializable(failing([atCommit]).db, saved), busy);
  assert.deepEqual(waits.splice(0), [10, 20, 40, 80, 160, 320, 640]);
  random.mock.mockImplementation(() => 0.5);
  await assert.rejects(serializable(failing([atCommit]).db, saved), busy);
  assert.deepEqual(waits, [20, 40, 80, 160, 320, 640, 1280]);
  const slow = failing([atCommit], () => pass(2000));
  await assert.rejects(serializable(slow.db, saved), busy);
  assert.equal(slow.calls.count, 3);
});

test("duplicate keys keep 3 attempts and other failures are not retried", async (t) => {
  fakeClock(t);
  const duplicate = known("P2002");
  for (const [errors, attempts] of [
    [[duplicate], 3],
    [[atCommit, atCommit, atCommit, duplicate], 6],
    [[known("P2025")], 1],
    [[known("P2010", { driverAdapterError: driver("postgres") })], 1],
    [[driver("UniqueConstraintViolation")], 1],
    [[driver("ConnectionClosed")], 1],
    [[new Error("TransactionWriteConflict")], 1],
    [[new ApiError("CONFLICT", "Changed")], 1],
  ] as [Error[], number][]) {
    const { db, calls } = failing(errors);
    await assert.rejects(
      serializable(db, saved),
      (error) => error === errors.at(-1),
    );
    assert.equal(calls.count, attempts);
  }
});
