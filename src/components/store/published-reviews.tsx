import { connection } from "next/server";
import {
  feedbackChats,
  feedbackMessages,
  feedbackPhotos,
} from "@/lib/feedback-wall";
import { getDatabase } from "@/server/db/client";
import { FeedbackWall } from "./feedback-wall";

function findPublishedReviews() {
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

export async function PublishedReviews() {
  await connection();
  let reviews: Awaited<ReturnType<typeof findPublishedReviews>> = [];
  let reviewsFailed = false;
  try {
    reviews = await findPublishedReviews();
  } catch (error) {
    // Shop-supplied feedback does not depend on the database, so keep it visible.
    console.error("Published reviews are unavailable.", error);
    reviewsFailed = true;
  }
  return (
    <FeedbackWall
      photos={feedbackPhotos}
      chats={feedbackChats}
      messages={feedbackMessages}
      reviews={reviews}
      reviewsFailed={reviewsFailed}
    />
  );
}
