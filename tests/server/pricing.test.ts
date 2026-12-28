import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../../src/lib/api/contracts";
import {
  priceLines,
  pricingConfiguration,
} from "../../src/server/rental/pricing";

const config = {
  mode: "per-block",
  version: "test",
  quoteTtlMs: 300000,
} as const;
const until = (day: number) => ({
  pickupDate: new Date("2030-12-25T00:00:00Z"),
  returnDate: new Date(`2030-12-${day}T00:00:00Z`),
});
const amount = (
  price: number,
  rentalDays: number,
  quantity: number,
  day: number,
) => priceLines([{ price, rentalDays, quantity }], until(day), config)[0];

test("each day after the first adds 30,000 for each item, pickup and return days included", () => {
  for (const [day, one, two] of [
    [25, 100000, 200000],
    [26, 130000, 260000],
    [27, 160000, 320000],
  ]) {
    assert.equal(amount(100000, 1, 1, day), one);
    assert.equal(amount(100000, 1, 2, day), two);
  }
});

test("a price for three days covers them, then each day adds 30,000", () => {
  assert.deepEqual(
    [25, 27, 28, 30, 31].map((day) => amount(280000, 3, 1, day)),
    [280000, 280000, 310000, 370000, 400000],
  );
});

test("a quote is valid for one hour unless the setting is usable", (context) => {
  const name = "RENTAL_QUOTE_TTL_SECONDS";
  const before = process.env[name];
  context.after(() => {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  });
  delete process.env[name];
  assert.equal(pricingConfiguration().quoteTtlMs, 3600000);
  for (const [value, expected] of [
    ["", 3600000],
    ["7200", 3600000],
    ["600", 600000],
  ] as const) {
    process.env[name] = value;
    assert.equal(pricingConfiguration().quoteTtlMs, expected);
  }
});

test("no quote when either pricing setting is missing", (context) => {
  const names = ["RENTAL_PRICING_MODE", "RENTAL_PRICING_VERSION"];
  const before = names.map((name) => process.env[name]);
  context.after(() =>
    names.forEach((name, index) => {
      if (before[index] === undefined) delete process.env[name];
      else process.env[name] = before[index];
    }),
  );
  for (const [mode, version] of [
    ["", "2026-12-24-theo-ngay"],
    ["per-block", ""],
    ["per-day", "2026-12-24-theo-ngay"],
  ]) {
    process.env.RENTAL_PRICING_MODE = mode;
    process.env.RENTAL_PRICING_VERSION = version;
    assert.throws(
      () => priceLines([], until(25), pricingConfiguration()),
      (error) => error instanceof ApiError && error.code === "POLICY_REQUIRED",
    );
  }
});
