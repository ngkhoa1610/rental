import { feedbackSamples } from "@/lib/feedback-samples";
import {
  feedbackChats,
  feedbackMessages,
  feedbackPhotos,
} from "@/lib/feedback-wall";
import { searchOrigin } from "@/lib/site-metadata";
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
      // Once the site is open to search engines, only real feedback may show.
      samples={searchOrigin() ? null : feedbackSamples}
    />
  );
}
