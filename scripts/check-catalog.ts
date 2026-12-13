import "dotenv/config";
import { getDatabase } from "../src/server/db/client";

async function main() {
  const db = getDatabase();
  try {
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
    "Catalog check failed. Check DATABASE_URL and database permissions.",
  );
  process.exitCode = 1;
});
