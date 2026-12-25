import Link from "next/link";
import type { CustomerFeedback } from "@/lib/feedback-wall";
import { FeedbackStories, type Story } from "./feedback-stories";

type PublishedReview = {
  id: string;
  rating: number;
  story: string;
  media: { storageKey: string; alt: string }[];
};

function customerStory(
  { id, chats, photos }: CustomerFeedback,
  isSample: boolean,
): Story {
  return {
    id,
    isSample,
    slides: [
      ...chats.map((image) => ({
        kind: "chat" as const,
        key: image.src,
        alt: isSample
          ? "Đoạn chat minh họa"
          : "Ảnh chụp đoạn chat feedback của khách",
        image,
      })),
      ...photos.map((image) => ({
        kind: "photo" as const,
        key: image.src,
        alt: isSample ? "Ảnh minh họa" : "Ảnh khách mặc đồ thuê tại Elmee",
        image,
      })),
    ],
  };
}

function reviewStory({ id, story, rating, media }: PublishedReview): Story {
  return {
    id,
    isSample: false,
    slides: [
      { kind: "words", key: id, text: story, rating },
      ...media.map(({ storageKey, alt }) => ({
        kind: "photo" as const,
        key: storageKey,
        alt,
        image: `/media/${storageKey}`,
      })),
    ],
  };
}

export function FeedbackWall({
  customers,
  reviews,
  reviewsFailed = false,
  samples = [],
}: {
  customers: CustomerFeedback[];
  reviews: PublishedReview[];
  reviewsFailed?: boolean;
  samples?: CustomerFeedback[];
}) {
  const hasFeedback = customers.length + reviews.length > 0;
  const isSample = !hasFeedback && samples.length > 0;
  const stories = [
    ...(isSample ? samples : customers).map((feedback) =>
      customerStory(feedback, isSample),
    ),
    ...reviews.map(reviewStory),
  ];

  return (
    <section className="store-feedback">
      <header>
        <h1>Góc feedback</h1>
        <p>
          Mặc xong rồi, nàng thấy sao?{" "}
          <Link href="/account/orders">Gửi cảm nhận từ đơn đã thuê</Link>
        </p>
      </header>

      {isSample && (
        <p className="store-feedback-notice">
          Góc này đang bày thử. Các ảnh có nhãn Mẫu là nội dung minh họa, không
          phải lời của khách.
        </p>
      )}
      {reviewsFailed && (
        <p role="status" className="store-feedback-notice">
          Chưa tải được cảm nhận gửi từ đơn thuê. Nàng thử tải lại trang sau ít
          phút nhé.
        </p>
      )}
      {stories.length > 0 && <FeedbackStories stories={stories} />}
      {stories.length === 0 && !reviewsFailed && (
        <p role="status">
          Chưa có feedback nào. Tin nhắn và ảnh của nàng sẽ là những mẩu đầu
          tiên.
        </p>
      )}
    </section>
  );
}
