import "dotenv/config";
import { access } from "node:fs/promises";
import preview from "../src/components/layout-preview/fixtures.json";
import { getDatabase } from "../src/server/db/client";

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== "--apply")) {
    throw new Error("Usage: npm run db:seed:products -- [--apply]");
  }

  // The shop charges per day. The layout preview may show other examples.
  const products = preview.products.map((product) => ({
    ...product,
    rentalDays: 1,
  }));
  for (const product of products) {
    await access(`public${product.image}`);
  }
  if (!args.length) {
    console.table(
      products.map(({ slug, name, price, rentalDays }) => ({
        slug,
        name,
        price,
        rentalDays,
      })),
    );
    console.log(
      "Preview only. Set SEED_DATABASE_URL and use --apply to insert missing products.",
    );
    return;
  }

  const url = process.env.SEED_DATABASE_URL?.trim();
  if (!url || process.env.NODE_ENV === "production") {
    console.error(
      "Use a development or test SEED_DATABASE_URL outside production.",
    );
    process.exitCode = 1;
    return;
  }
  process.env.DATABASE_URL = url;
  const db = getDatabase();
  try {
    const count = await db.$transaction(async (tx) => {
      const added = await tx.product.createManyAndReturn({
        data: products.map(
          ({
            slug,
            name,
            description,
            category,
            collection,
            occasions,
            price,
            rentalDays,
          }) => ({
            slug,
            name,
            description,
            category,
            collection,
            occasions,
            price,
            rentalDays,
            quantity: 1,
            visibility: "published",
          }),
        ),
        skipDuplicates: true,
        select: { id: true, slug: true },
      });
      if (added.length) {
        await tx.productImage.createMany({
          data: added.map(({ id, slug }) => {
            const product = products.find((item) => item.slug === slug)!;
            return {
              productId: id,
              url: product.image,
              alt: product.imageAlt,
              position: 0,
            };
          }),
        });
      }
      return added.length;
    });
    console.log(`Inserted: ${count}. Skipped: ${products.length - count}.`);
  } finally {
    await db.$disconnect();
  }
}

void main().catch(() => {
  console.error(
    "Seed failed. Check arguments, local images, SEED_DATABASE_URL and migrations. Production mode is blocked.",
  );
  process.exitCode = 1;
});
