import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { promisify } from "node:util";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

test("sample products are insert-only and images are transactional", async () => {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  try {
    for (const dir of (await readdir("prisma/migrations"))
      .filter((name) => /^\d/.test(name))
      .sort()) {
      await db.exec(
        await readFile(`prisma/migrations/${dir}/migration.sql`, "utf8"),
      );
    }
    await server.start();
    const url = `postgresql://${server.getServerConn()}/postgres?user=postgres`;
    const run = (target, ...args) =>
      promisify(execFile)(
        process.execPath,
        [
          "--conditions=react-server",
          "--import",
          "tsx",
          "scripts/seed-products.ts",
          ...args,
        ],
        {
          env: {
            ...process.env,
            NODE_ENV: "test",
            DATABASE_URL: "",
            SEED_DATABASE_URL: target,
            DATABASE_POOL_SIZE: "1",
          },
        },
      );
    await run(url);
    await assert.rejects(run("", "--apply"));
    await db.exec(
      'ALTER TABLE "ProductImage" ADD CONSTRAINT reject_images CHECK (false)',
    );
    await assert.rejects(run(url, "--apply"));
    assert.equal((await db.query('SELECT id FROM "Product"')).rows.length, 0);
    await db.exec('ALTER TABLE "ProductImage" DROP CONSTRAINT reject_images');
    assert.match((await run(url, "--apply")).stdout, /Inserted: 6/);
    await db.exec('UPDATE "Product" SET quantity = 9, price = 777000');
    assert.match((await run(url, "--apply")).stdout, /Inserted: 0/);
    const rows = await db.query(
      `SELECT p.slug FROM "Product" p JOIN "ProductImage" i ON i."productId"=p.id WHERE p.visibility='published' AND p.quantity=9 AND p.price=777000 AND p."rentalDays"=1 AND i.position=0`,
    );
    assert.equal(rows.rows.length, 6);
  } finally {
    await server.stop();
    await db.close();
  }
});
