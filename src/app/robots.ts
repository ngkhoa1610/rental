import type { MetadataRoute } from "next";
import { searchOrigin } from "@/lib/site-metadata";

/**
 * Never add a disallow rule: a crawler must read a private page to see its
 * noindex, and `/products` needs `/api` to show products.
 */
export default function robots(): MetadataRoute.Robots {
  const origin = searchOrigin();
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(origin && { sitemap: `${origin}/sitemap.xml` }),
  };
}
