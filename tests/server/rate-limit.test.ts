import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { PrismaClient } from "../../src/generated/prisma/client";
import { rateLimit } from "../../src/server/http/security";

const original = process.env.TRUST_PROXY_IP;
afterEach(() => {
  if (original === undefined) delete process.env.TRUST_PROXY_IP;
  else process.env.TRUST_PROXY_IP = original;
});

/** The key under which a sign-in from this address is counted. */
async function bucket(forwardedFor?: string, email?: string) {
  let key = "";
  const db = {
    rateLimitBucket: {
      async upsert({ where }: { where: { key: string } }) {
        key = where.key;
        return { count: 1 };
      },
    },
  } as unknown as PrismaClient;
  const request = new Request("https://rental.test/api/auth/login", {
    method: "POST",
    headers:
      forwardedFor === undefined ? {} : { "x-forwarded-for": forwardedFor },
  });
  const context = {
    principal: null,
    scope: "customer" as const,
    now: new Date(0),
    requestId: "r",
  };
  await rateLimit(
    db,
    request,
    context,
    email ? "auth.account" : "auth.credentials",
    email,
  );
  return key;
}
const same = async (a?: string, b?: string) => {
  for (const email of [undefined, "a@test.invalid"])
    assert.equal(await bucket(a, email), await bucket(b, email), `${a} ${b}`);
};
const different = async (a?: string, b?: string) => {
  for (const email of [undefined, "a@test.invalid"])
    assert.notEqual(
      await bucket(a, email),
      await bucket(b, email),
      `${a} ${b}`,
    );
};

test("BL-64 AC3: an IPv6 network counts as one address", async () => {
  process.env.TRUST_PROXY_IP = "true";
  await same("2001:db8:1:2::1", "2001:db8:1:2:ffff:ffff:ffff:ffff");
  await same("2001:db8:1:2::1", "2001:0DB8:0001:0002:0:0:0:9");
  await same("2001:db8::1", "2001:db8:0:0:5::");
  await same("fe80::1%eth0", "fe80::2");
  await different("2001:db8:1:2::1", "2001:db8:1:3::1");
  await different("::1:0:0:0:1", "::2:0:0:0:1");
  await different("192.0.2.1", "192.0.2.2");
  // One IPv4 address, also when a proxy writes it as IPv6.
  await same("192.0.2.1", "::ffff:192.0.2.1");
  await same("192.0.2.1", "::FFFF:C000:0201");
  await same("192.0.2.1, 10.0.0.1", " 192.0.2.1 ");
});

test("BL-64 AC3: a missing or malformed address shares one limit", async () => {
  process.env.TRUST_PROXY_IP = "true";
  for (const value of [
    "",
    " , 192.0.2.1",
    "unknown",
    "999.0.0.1",
    "1.2.3",
    "2001:db8::1::2",
    "x".repeat(5000),
  ])
    await same(undefined, value);
  await different(undefined, "192.0.2.1");
});

test("BL-64 AC5: without a trusted proxy the header changes nothing", async () => {
  process.env.TRUST_PROXY_IP = "false";
  await same(undefined, "192.0.2.1");
  await same("192.0.2.1", "2001:db8::1");
  assert.notEqual(
    await bucket(undefined, "a@test.invalid"),
    await bucket(undefined, "b@test.invalid"),
  );
});
