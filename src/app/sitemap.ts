import type { MetadataRoute } from "next";
import { productPath, publicPaths, searchOrigin } from "@/lib/site-metadata";
import { publishedSlugs } from "@/server/rental/storefront";

// Otherwise the build, which may have no database, would fix its content.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = searchOrigin();
  // Closed to search engines: the database is not read.
  if (!origin) return [];
  return [...publicPaths, ...(await publishedSlugs()).map(productPath)].map(
    (path) => ({ url: origin + path }),
  );
}
