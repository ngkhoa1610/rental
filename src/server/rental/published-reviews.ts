import "server-only";
import { connection } from "next/server";
import { getDatabase } from "@/server/db/client";

/** Reviews approved for the public wall, or null when they cannot be read. */
export async function publishedReviews() {
  await connection();
  try {
    return await getDatabase().customerReview.findMany({
      where: {
        moderation: "approved",
        consentToPublish: true,
        order: { status: "completed" },
      },
      select: {
        id: true,
        rating: true,
        story: true,
        media: {
          select: { storageKey: true, alt: true },
          orderBy: { position: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    // Shop-supplied feedback does not depend on the database, so the page stays up.
    console.error("[published-reviews]", {
      name: error instanceof Error ? error.name : "UnknownError",
      code: (error as { code?: string } | null)?.code,
    });
    return null;
  }
}
