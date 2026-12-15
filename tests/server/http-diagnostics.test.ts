import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { handleRentalRequest } from "@/server/http/handler";

test("catalog and session report sanitized database failures only in dev", async (t) => {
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
    Reflect.set(env, "NODE_ENV", "development");
    fail = true;
    const response = await get();
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /PRIVATE|CONNECTION_TERMINATED/);
    assert.deepEqual(log.mock.calls.at(-1)?.arguments, [
      "[rental-api]",
      { operation, stage: "rateLimit", code: "CONNECTION_TERMINATED" },
    ]);
    Reflect.set(env, "NODE_ENV", "production");
    assert.equal((await get()).status, 503);
    fail = false;
    assert.equal((await get()).status, 200);
  }
  assert.equal(log.mock.callCount(), 2);
});
