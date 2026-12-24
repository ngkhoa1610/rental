import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import type { Product } from "@/lib/catalog";
import { getDatabase } from "@/server/db/client";
import { logFailure } from "@/server/http/failure-log";
import { mapCatalog } from "./mappers";
import { publishedProductDetails } from "./product-details";
export const storeProducts = cache(async (): Promise<readonly Product[]> => {
  await connection();
  return mapCatalog(
    await getDatabase().product.findMany({
      where: { visibility: "published" },
      include: { images: true },
      orderBy: { createdAt: "asc" },
    }),
  );
});
export async function storeProduct(slug: string) {
  return (await storeProducts()).find((p) => p.slug === slug);
}
/** Read apart from the catalog, which must not depend on this newer table. */
export const storeProductDetails = (slug: string) =>
  publishedProductDetails(getDatabase(), slug);

const sitemapLimit = 8000;

/** For the sitemap: none when the database fails or does not answer in time. */
export async function publishedSlugs(): Promise<string[]> {
  let timer: NodeJS.Timeout | undefined;
  // The connection timeout does not cover a query that hangs.
  const tooLate = new Promise<never>((_, reject) => {
    const error = Object.assign(new Error("No answer in time"), {
      code: "DATABASE_TIMEOUT",
    });
    timer = setTimeout(() => reject(error), sitemapLimit);
  });
  try {
    const products = await Promise.race([storeProducts(), tooLate]);
    return products.map(({ slug }) => slug);
  } catch (error) {
    logFailure(error, { operation: "sitemap", stage: "database" });
    return [];
  } finally {
    clearTimeout(timer);
  }
}
