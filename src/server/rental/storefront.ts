import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ListedProduct, Product } from "@/lib/catalog";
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

/** The published list, or null when the database fails or takes too long. */
async function storeProductsWithin(limit: number, operation: string) {
  let timer: NodeJS.Timeout | undefined;
  // The connection timeout does not cover a query that hangs.
  const tooLate = new Promise<never>((_, reject) => {
    const error = Object.assign(new Error("No answer in time"), {
      code: "DATABASE_TIMEOUT",
    });
    timer = setTimeout(() => reject(error), limit);
  });
  try {
    return await Promise.race([storeProducts(), tooLate]);
  } catch (error) {
    logFailure(error, { operation, stage: "database" });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** For the sitemap: none when the database fails or does not answer in time. */
export async function publishedSlugs(): Promise<string[]> {
  const products = await storeProductsWithin(8000, "sitemap");
  return (products ?? []).map(({ slug }) => slug);
}

/**
 * The list for the first HTML of `/products`. Null leaves the browser to load it:
 * when the database does not answer, and when the app itself asks for the page,
 * because it already has the list or is loading it.
 */
export async function catalogForHtml(): Promise<ListedProduct[] | null> {
  // Browsers say "document" for a page load; crawlers do not send this header.
  if ((await headers()).get("sec-fetch-dest") === "empty") return null;
  const products = await storeProductsWithin(3000, "catalog.html");
  return (
    products?.map((product) => ({
      slug: product.slug,
      name: product.name,
      category: product.category,
      collection: product.collection,
      occasions: product.occasions,
      price: product.price,
      rentalDays: product.rentalDays,
      image: product.image,
      imageAlt: product.imageAlt,
    })) ?? null
  );
}
