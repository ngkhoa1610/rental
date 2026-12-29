import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import { handleRentalRequest, traced } from "@/server/http/handler";
import { healthResponse } from "@/server/http/health";

test("catalog and session report one sanitized failure line in every environment", async (t) => {
  const env: NodeJS.ProcessEnv = process.env;
  const original = env.NODE_ENV;
  t.after(() => {
    if (original === undefined) Reflect.deleteProperty(env, "NODE_ENV");
    else Reflect.set(env, "NODE_ENV", original);
  });
  const log = t.mock.method(console, "error", () => {});
  let fail = true;
  const db = {
    rateLimitBucket: {
      upsert: async () => {
        if (fail) throw new Error("Connection terminated unexpectedly PRIVATE");
        return { count: 1 };
      },
    },
    $queryRaw: async () => [{ ready: false }],
    product: { findMany: async () => [] },
  } as unknown as PrismaClient;
  for (const [path, operation] of [
    ["session", "session.get"],
    ["products", "catalog.list"],
  ]) {
    const get = () =>
      handleRentalRequest(
        new Request("http://localhost/api/v1/" + path),
        [path],
        db,
      );
    for (const mode of ["development", "production"]) {
      Reflect.set(env, "NODE_ENV", mode);
      fail = true;
      const before = log.mock.callCount();
      const response = await get();
      assert.equal(response.status, 503);
      assert.doesNotMatch(
        await response.text(),
        /PRIVATE|CONNECTION_TERMINATED/,
      );
      assert.equal(log.mock.callCount(), before + 1);
      const requestId = response.headers.get("X-Request-Id");
      assert.ok(requestId);
      assert.deepEqual(
        JSON.parse(String(log.mock.calls.at(-1)?.arguments[0])),
        {
          event: "rental-api-failure",
          operation,
          stage: "rateLimit",
          requestId,
          code: "CONNECTION_TERMINATED",
        },
      );
      fail = false;
      const recovered = await get();
      assert.equal(recovered.status, 200);
      assert.ok(recovered.headers.get("X-Request-Id"));
      assert.equal(log.mock.callCount(), before + 1);
    }
  }
});

test("a missing database setting is logged with its operation", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const original = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  t.after(() => {
    if (original !== undefined) process.env.DATABASE_URL = original;
  });
  const response = await handleRentalRequest(
    new Request("http://localhost/api/v1/products"),
    ["products"],
  );
  assert.equal(response.status, 503);
  const line = JSON.parse(String(log.mock.calls[0].arguments[0]));
  assert.equal(line.operation, "catalog.list");
  assert.equal(line.code, "POLICY_REQUIRED");
});

test("rejected requests carry a request id but are not logged", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const missing = await handleRentalRequest(
    new Request("http://localhost/api/v1/none"),
    ["none"],
    {} as PrismaClient,
  );
  const rejected = await traced({}, () => {
    throw new ApiError("VALIDATION", "Invalid JSON request.");
  });
  assert.deepEqual([missing.status, rejected.status], [404, 400]);
  assert.ok(missing.headers.get("X-Request-Id"));
  assert.ok(rejected.headers.get("X-Request-Id"));
  assert.equal(log.mock.callCount(), 0);
});

test("health reports only ok or unavailable and logs the reason without details", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const database = (findFirst: () => Promise<unknown>) =>
    ({ rentalOrder: { findFirst } }) as unknown as PrismaClient;
  const healthy = await healthResponse(database(async () => null));
  assert.equal(healthy.status, 200);
  assert.deepEqual(await healthy.json(), { status: "ok" });
  assert.equal(log.mock.callCount(), 0);
  const down = await healthResponse(
    database(async () => {
      throw new Error("PRIVATE invalid input value for enum");
    }),
  );
  assert.equal(down.status, 503);
  assert.equal(down.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await down.json(), { status: "unavailable" });
  assert.equal(log.mock.callCount(), 1);
  const line = String(log.mock.calls[0].arguments[0]);
  assert.doesNotMatch(line, /PRIVATE|enum/);
  assert.equal(JSON.parse(line).requestId, down.headers.get("X-Request-Id"));
});
