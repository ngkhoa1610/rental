import "dotenv/config";
import { getDatabase } from "../src/server/db/client";

async function main() {
  const db = getDatabase();
  try {
    const [permissions] = await db.$queryRaw<{ ready: boolean }[]>`
      SELECT has_table_privilege('"RateLimitBucket"', 'SELECT')
         AND has_table_privilege('"RateLimitBucket"', 'INSERT')
         AND has_table_privilege('"RateLimitBucket"', 'UPDATE') AS ready
    `;
    if (!permissions?.ready) {
      throw new Error("Missing rate limit permissions");
    }
    await db.$queryRaw`SELECT "id" FROM "Session" LIMIT 0`;
    await db.$queryRaw`SELECT "id" FROM "ProductImage" LIMIT 0`;
    const count = await db.product.count({
      where: { visibility: "published" },
    });
    console.log(`Catalog ready. Published products: ${count}`);
  } finally {
    await db.$disconnect();
  }
}

void main().catch(() => {
  console.error(
    "Database check failed. Check DATABASE_URL, migrations and permissions for RateLimitBucket, Session, ProductImage and Product.",
  );
  process.exitCode = 1;
});
