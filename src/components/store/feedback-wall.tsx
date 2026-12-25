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
    <div className="store-feedback">
      <header className="store-feedback-opening">
        <h1>Góc feedback</h1>
        <div className="store-feedback-reply">
          <p>Mặc xong rồi, nàng thấy sao?</p>
          <Link href="/account/orders">Gửi cảm nhận từ đơn đã thuê</Link>
        </div>
      </header>

      {isSample && (
        <p className="store-feedback-notice">
          Góc này đang treo thử. Các ảnh có nhãn Mẫu là nội dung minh họa, không
          phải lời của khách.
        </p>
      )}

      {hasFeedback || isSample ? (
        <FeedbackStories stories={stories} />
      ) : (
        <div className="store-feedback-empty">
          <div className="store-clothesline" aria-hidden="true">
            {[1, 2, 3].map((peg) => (
              <div key={peg}>
                <div className="store-peg-bundle">
                  <div className="store-peg-cloth" />
                </div>
              </div>
            ))}
          </div>
          {!reviewsFailed && (
            <p role="status">
              Dây phơi còn trống. Tin nhắn và ảnh của nàng sẽ là những mẩu đầu
              tiên.
            </p>
          )}
        </div>
      )}

      {reviewsFailed && (
        <p role="status" className="store-feedback-notice">
          Chưa tải được cảm nhận gửi từ đơn thuê. Nàng thử tải lại trang sau ít
          phút nhé.
        </p>
      )}
    </div>
  );
}
