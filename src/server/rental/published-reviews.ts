import "server-only";
import { connection } from "next/server";
import { getDatabase } from "@/server/db/client";
import { publishedFeedback } from "./feedback";

/** What the public wall shows, or null for a part that cannot be read. */
export async function feedbackWall() {
  const [feedback, reviews] = await Promise.all([
    reading(() => publishedFeedback(getDatabase())),
    reading(publishedReviews),
  ]);
  return { feedback, reviews };
}
async function reading<T>(read: () => Promise<T>): Promise<T | null> {
  await connection();
  try {
    return await read();
  } catch (error) {
    // One part that fails leaves the other on the page.
    console.error("[published-reviews]", {
      name: error instanceof Error ? error.name : "UnknownError",
      code: (error as { code?: string } | null)?.code,
    });
    return null;
  }
}

function publishedReviews() {
  return getDatabase().customerReview.findMany({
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
}
