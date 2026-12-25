import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { promisify } from "node:util";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { verifyPassword } from "../../src/server/auth/password";

interface Row {
  id: string;
  email: string;
  active: boolean;
  passwordHash: string;
  isOwner: boolean | null;
  permissions: string | null;
}

const run = (env: Record<string, string>, ...args: string[]) =>
  promisify(execFile)(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "scripts/seed-accounts.ts",
      ...args,
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: "test",
        DATABASE_URL: "",
        SEED_DATABASE_URL: "",
        SEED_ACCOUNT_PASSWORD: "",
        DATABASE_POOL_SIZE: "1",
        ...env,
      },
    },
  );

test("sample accounts refuse unsafe targets and overlong passwords", async () => {
  const local = "postgresql://nobody@127.0.0.1:1/none";
  const remote = "postgresql://nobody@db.example.test/none";
  const disguised = `${local}?host=db.example.test`;
  await Promise.all([
    run({}).then(({ stdout }) => {
      assert.match(stdout, /admin@example\.com/);
      assert.match(stdout, /sẽ bị khóa.*owner@example\.com/);
    }),
    assert.rejects(run({ DATABASE_URL: local }, "--apply"), {
      stderr: /Điền SEED_DATABASE_URL/,
    }),
    assert.rejects(
      run({ SEED_DATABASE_URL: local, NODE_ENV: "production" }, "--apply"),
      { stderr: /production/ },
    ),
    assert.rejects(run({ SEED_DATABASE_URL: remote }, "--apply"), {
      stderr: /--remote/,
    }),
    assert.rejects(run({ SEED_DATABASE_URL: disguised }, "--apply"), {
      stderr: /--remote/,
    }),
    assert.rejects(
      run(
        {
          SEED_DATABASE_URL: local,
          SEED_ACCOUNT_PASSWORD: randomBytes(65).toString("hex"),
        },
        "--apply",
      ),
      { stderr: /tối đa 128/ },
    ),
  ]);
});

/** A database with every migration, which the script reaches over the network. */
async function database() {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  for (const dir of (await readdir("prisma/migrations"))
    .filter((name) => /^\d/.test(name))
    .sort())
    await db.exec(
      await readFile(`prisma/migrations/${dir}/migration.sql`, "utf8"),
    );
  await server.start();
  return {
    db,
    url: `postgresql://${server.getServerConn()}/postgres?user=postgres`,
    close: async () => {
      await server.stop();
      await db.close();
    },
  };
}

test("sample accounts match their role, reset on repeat and keep a real Admin", async () => {
  const { db, url, close } = await database();
  try {
    const rows = async () =>
      (
        await db.query<Row>(
          `SELECT u.id, u.email, u.active, u."passwordHash", s."isOwner", array_to_string(s.permissions, ',') AS permissions
           FROM "User" u LEFT JOIN "StaffProfile" s ON s."userId" = u.id ORDER BY u.email`,
        )
      ).rows;

    const first = await run({ SEED_DATABASE_URL: url }, "--apply");
    const password = /hiện lần này\): (\S+)/.exec(first.stdout)?.[1] ?? "";
    const created = await rows();
    assert.deepEqual(
      created.map(({ email, isOwner, permissions }) => [
        email,
        isOwner,
        permissions,
      ]),
      [
        [
          "admin@example.com",
          true,
          "orders:manage,catalog:manage,availability:manage,customers:read,reviews:moderate,staff:manage",
        ],
        ["customer@example.com", null, null],
        [
          "staff@example.com",
          false,
          "orders:manage,catalog:manage,availability:manage,customers:read,reviews:moderate",
        ],
      ],
    );
    for (const { passwordHash } of created)
      assert.ok(await verifyPassword(password, passwordHash));

    // A repeat run restores the accounts, and never touches anyone else's.
    await db.exec(`
      UPDATE "User" SET active = false;
      UPDATE "StaffProfile" SET active = false, permissions = '{}', "isOwner" = false;
      INSERT INTO "User" (id, email, "passwordHash", "updatedAt") VALUES ('real', 'real@example.test', 'kept', now());
      INSERT INTO "StaffProfile" ("userId", "isOwner", "updatedAt") VALUES ('real', true, now());
      INSERT INTO "Session" (id, "sessionToken", "userId", expires, scope)
        SELECT id, id, id, now() + interval '1 day', 'customer' FROM "User";
    `);
    // Sample accounts may use a password too short for a real account.
    const chosen = "z";
    const second = await run(
      { SEED_DATABASE_URL: url, SEED_ACCOUNT_PASSWORD: chosen },
      "--apply",
    );
    assert.match(second.stdout, /đã có Admin khác/);
    assert.match(second.stdout, /giá trị SEED_ACCOUNT_PASSWORD/);
    const repeated = await rows();
    assert.equal(repeated.length, 4);
    for (const row of repeated) {
      if (row.email === "real@example.test") {
        assert.equal(row.passwordHash, "kept");
        assert.equal(row.isOwner, true);
      } else if (row.email === "admin@example.com") {
        assert.equal(row.active, false);
        assert.equal(row.isOwner, false);
      } else {
        const before = created.find(({ id }) => id === row.id);
        assert.equal(row.active, true);
        assert.equal(row.permissions, before?.permissions);
        assert.ok(await verifyPassword(chosen, row.passwordHash));
      }
    }
    assert.deepEqual(
      (
        await db.query<{ userId: string }>(
          `SELECT "userId" FROM "Session" ORDER BY "userId"`,
        )
      ).rows
        .map(({ userId }) => userId)
        .sort(),
      [created.find(({ isOwner }) => isOwner)?.id, "real"].sort(),
    );
  } finally {
    await close();
  }
});

test("BL-82 AC6: samples of older versions are locked and make room for the new Admin", async () => {
  const { db, url, close } = await database();
  try {
    await db.exec(`
      INSERT INTO "User" (id, email, "passwordHash", "updatedAt")
        SELECT name, name || '@example.com', 'kept', now()
        FROM unnest(ARRAY['owner', 'orders', 'products', 'reviews', 'other']) AS name;
      INSERT INTO "StaffProfile" ("userId", "isOwner", "updatedAt")
        SELECT id, id = 'owner', now() FROM "User";
      INSERT INTO "Session" (id, "sessionToken", "userId", expires, scope)
        SELECT id, id, id, now() + interval '1 day', 'admin' FROM "User";
    `);
    const first = await run({ SEED_DATABASE_URL: url }, "--apply");
    assert.match(first.stdout, /Đã khóa tài khoản mẫu cũ: .*owner@example/);
    assert.doesNotMatch(first.stdout, /Bỏ qua/);
    const { rows } = await db.query(
      `SELECT u.email, s.active, s."isOwner" FROM "User" u
       JOIN "StaffProfile" s ON s."userId" = u.id ORDER BY u.email`,
    );
    assert.deepEqual(rows, [
      { email: "admin@example.com", active: true, isOwner: true },
      { email: "orders@example.com", active: false, isOwner: false },
      { email: "other@example.com", active: true, isOwner: false },
      { email: "owner@example.com", active: false, isOwner: false },
      { email: "products@example.com", active: false, isOwner: false },
      { email: "reviews@example.com", active: false, isOwner: false },
      { email: "staff@example.com", active: true, isOwner: false },
    ]);
    const closed = await db.query(
      `SELECT id FROM "User" WHERE NOT active ORDER BY id`,
    );
    assert.deepEqual(
      closed.rows,
      ["orders", "owner", "products", "reviews"].map((id) => ({ id })),
    );
    assert.deepEqual((await db.query(`SELECT "userId" FROM "Session"`)).rows, [
      { userId: "other" },
    ]);
    // Locked once, not again on every run.
    const second = await run({ SEED_DATABASE_URL: url }, "--apply");
    assert.doesNotMatch(second.stdout, /Đã khóa tài khoản mẫu cũ/);
  } finally {
    await close();
  }
});
