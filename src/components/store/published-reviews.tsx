import {
  feedbackChats,
  feedbackMessages,
  feedbackPhotos,
} from "@/lib/feedback-wall";
import { publishedReviews } from "@/server/rental/published-reviews";
import { FeedbackWall } from "./feedback-wall";

export async function PublishedReviews() {
  const reviews = await publishedReviews();
  return (
    <FeedbackWall
      photos={feedbackPhotos}
      chats={feedbackChats}
      messages={feedbackMessages}
      reviews={reviews ?? []}
      reviewsFailed={!reviews}
    />
  );
}
