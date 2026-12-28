import { sampleFeedback } from "@/lib/feedback-wall";
import { searchOrigin } from "@/lib/site-metadata";
import { feedbackWall } from "@/server/rental/published-reviews";
import { FeedbackWall } from "./feedback-wall";

export async function PublishedReviews() {
  const { feedback, reviews } = await feedbackWall();
  return (
    <FeedbackWall
      feedback={feedback ?? []}
      reviews={reviews ?? []}
      failed={!feedback || !reviews}
      // Once the site is open to search engines, only real feedback may show.
      samples={searchOrigin() ? [] : sampleFeedback()}
    />
  );
}
