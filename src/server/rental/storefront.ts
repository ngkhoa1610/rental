import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import type { Product } from "@/lib/catalog";
import { getDatabase } from "@/server/db/client";
import { mapCatalog } from "./mappers";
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
