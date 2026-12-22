import { Camera, Heart, Shirt } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { FeedbackImage, FeedbackMessage } from "@/lib/feedback-wall";

type PublishedReview = {
  id: string;
  rating: number;
  story: string;
  media: { storageKey: string; alt: string }[];
};

export function FeedbackWall({
  photos,
  chats,
  messages,
  reviews,
  reviewsFailed = false,
}: {
  photos: FeedbackImage[];
  chats: FeedbackImage[];
  messages: FeedbackMessage[];
  reviews: PublishedReview[];
  reviewsFailed?: boolean;
}) {
  const hasMessages = chats.length + messages.length + reviews.length > 0;
  const isEmpty = !hasMessages && !photos.length;

  return (
    <div className="store-feedback">
      <header className="store-feedback-opening">
        <h1>Góc feedback</h1>
        <div className="store-feedback-reply">
          <p>Mặc xong rồi, nàng thấy sao?</p>
          <Link href="/account/orders">Gửi cảm nhận từ đơn đã thuê</Link>
        </div>
      </header>

      {photos.length > 0 && (
        <section aria-labelledby="feedback-photos-title">
          <h2 id="feedback-photos-title">Nàng lên đồ</h2>
          <ul className="store-feedback-line">
            {photos.map(({ name, image, caption }) => (
              <li key={name}>
                <figure>
                  <Image
                    src={image}
                    alt="Ảnh khách mặc đồ thuê tại Elmee"
                    sizes="(max-width: 639px) 50vw, 280px"
                  />
                  {caption && <figcaption>{caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasMessages && (
        <section aria-labelledby="feedback-messages-title">
          <h2 id="feedback-messages-title">Nàng nhắn Elmee</h2>
          <ul className="store-feedback-chat">
            {messages.map(({ text, from }, index) => (
              <li key={`message-${index}`} className="store-feedback-bubble">
                <p>{text}</p>
                {from && <small>{from}</small>}
              </li>
            ))}
            {chats.map(({ name, image, caption }) => (
              <li key={name} className="store-feedback-shot">
                <Image
                  src={image}
                  alt={caption ?? "Ảnh chụp tin nhắn feedback của khách"}
                  sizes="(max-width: 639px) 100vw, 380px"
                />
              </li>
            ))}
            {reviews.map(({ id, story, rating, media }) => (
              <li key={id} className="store-feedback-bubble">
                <p>{story}</p>
                {media.map(({ storageKey, alt }) => (
                  <Image
                    key={storageKey}
                    src={`/media/${storageKey}`}
                    alt={alt}
                    width={400}
                    height={500}
                    unoptimized
                  />
                ))}
                <small>Đã thuê tại Elmee, chấm {rating}/5</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isEmpty && (
        <section className="store-feedback-empty">
          <ul className="store-feedback-line" aria-hidden="true">
            {[Camera, Shirt, Heart].map((Icon, index) => (
              <li key={index}>
                <figure>
                  <span>
                    <Icon />
                  </span>
                </figure>
              </li>
            ))}
          </ul>
          <div className="store-feedback-waiting">
            <span className="store-feedback-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {!reviewsFailed && (
              <p role="status">
                Chưa có feedback nào ở đây. Tin nhắn và ảnh của nàng sẽ là những
                mẩu đầu tiên.
              </p>
            )}
          </div>
        </section>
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
