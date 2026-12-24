import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const address = (credentials: string, target = "db.invalid/shop") =>
  `postgresql://${credentials}@${target}`;

/** Without a terminal the command stops where it would ask for the password. */
const run = (url: string) =>
  spawnSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "scripts/staff-password.ts",
      "--email",
      "staff@passwords.invalid",
    ],
    {
      encoding: "utf8",
      env: { ...process.env, USER: "op", USERNAME: "op", DATABASE_URL: url },
    },
  );

test("BL-63 AC10: the operator sees the database before typing, without credentials", () => {
  const { stdout, stderr, status } = run(
    address(
      "PRIVATE-user:PRIVATE-secret",
      "db.invalid:6543/shop?schema=public&application_name=PRIVATE-app",
    ),
  );
  assert.match(stdout, /^Database: shop on db\.invalid$/m);
  assert.match(stderr, /interactive terminal/);
  assert.equal(status, 1);
  assert.doesNotMatch(stdout + stderr, /PRIVATE/);
});

test("BL-63 AC10: a database address that cannot be read is not repeated", () => {
  for (const url of [
    "",
    "PRIVATE",
    address("user:PRIVATE", "db.invalid:port/shop"),
    // Passwords that needed escaping.
    address("user:12/PRIVATE"),
    address("user:12#PRIVATE"),
    address("user:12/PRIVATE#more"),
    address("user:12/PRIVATE?more"),
  ]) {
    const { stdout, stderr, status } = run(url);
    assert.equal(status, 1);
    assert.match(stderr, /DATABASE_URL is not|Check the database/);
    assert.doesNotMatch(stdout + stderr, /PRIVATE|Database:|terminal/);
  }
});
