import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { CustomerFeedback } from "@/lib/feedback-wall";
import { FeedbackFocus } from "./feedback-focus";

type PublishedReview = {
  id: string;
  rating: number;
  story: string;
  media: { storageKey: string; alt: string }[];
};

type Photo = { key: string; alt: string; image: StaticImageData | string };

/** The same pieces twice: small on the line, then full size in the focus view. */
function Bundle({
  words,
  photos,
  size,
}: {
  words: ReactNode;
  photos: Photo[];
  size: "line" | "focus";
}) {
  return (
    <>
      {words}
      {photos.length > 0 && (
        <div
          className={size === "line" ? "store-peg-photos" : undefined}
          data-count={Math.min(photos.length, 3)}
        >
          {photos.map(({ key, alt, image }) => (
            <Image
              key={key}
              src={image}
              alt={alt}
              sizes={
                size === "line"
                  ? "(max-width: 639px) 60vw, 260px"
                  : "(max-width: 767px) 90vw, 480px"
              }
              // Review photos are permission checked, so they skip the optimizer.
              {...(typeof image === "string" && {
                width: 400,
                height: 500,
                unoptimized: true,
              })}
            />
          ))}
        </div>
      )}
    </>
  );
}

function CustomerBundle({
  feedback,
  isSample,
}: {
  feedback: CustomerFeedback;
  isSample: boolean;
}) {
  const words = feedback.chats.map((chat) => (
    <Image
      key={chat.src}
      className="store-peg-chat"
      src={chat}
      alt={
        isSample
          ? "Đoạn chat minh họa"
          : "Ảnh chụp đoạn chat feedback của khách"
      }
      sizes="(max-width: 639px) 90vw, 480px"
    />
  ));
  const photos = feedback.photos.map((image) => ({
    key: image.src,
    alt: isSample ? "Ảnh minh họa" : "Ảnh khách mặc đồ thuê tại Elmee",
    image,
  }));
  const tag = isSample && <b className="store-peg-sample">Mẫu</b>;
  return (
    <FeedbackFocus
      isSample={isSample}
      preview={
        <article className="store-peg-bundle">
          <Bundle words={words} photos={photos} size="line" />
          {tag}
        </article>
      }
    >
      {words.length > 0 && <div>{words}</div>}
      <Bundle words={null} photos={photos} size="focus" />
      {tag}
    </FeedbackFocus>
  );
}

function ReviewBundle({ story, rating, media }: PublishedReview) {
  const words = (
    <div className="store-peg-cloth">
      <p>{story}</p>
      <small>Đã thuê tại Elmee, chấm {rating}/5</small>
    </div>
  );
  const photos = media.map(({ storageKey, alt }) => ({
    key: storageKey,
    alt,
    image: `/media/${storageKey}`,
  }));
  return (
    <FeedbackFocus
      preview={
        <article className="store-peg-bundle">
          <Bundle words={words} photos={photos} size="line" />
        </article>
      }
    >
      <Bundle words={words} photos={photos} size="focus" />
    </FeedbackFocus>
  );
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
  const bundles = isSample ? samples : customers;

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
        <ul className="store-clothesline" aria-label="Feedback trên dây phơi">
          {bundles.map((feedback) => (
            <li key={feedback.id}>
              <CustomerBundle feedback={feedback} isSample={isSample} />
            </li>
          ))}
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewBundle {...review} />
            </li>
          ))}
        </ul>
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
