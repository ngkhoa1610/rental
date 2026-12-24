import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { FeedbackContent } from "@/lib/feedback-wall";

type PublishedReview = {
  id: string;
  rating: number;
  story: string;
  media: { storageKey: string; alt: string }[];
};
type Card = {
  key: string;
  kind: "photo" | "chat" | "cloth";
  tone?: number;
  body: ReactNode;
};

/** Take one card from each group in turn so every line mixes photos and words. */
function interleave(groups: Card[][]): Card[] {
  const longest = Math.max(...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, index) =>
    groups.flatMap((group) => group[index] ?? []),
  ).flat();
}

function contentCards(
  { photos, chats, messages }: FeedbackContent,
  isSample: boolean,
): Card[][] {
  return [
    messages.map(({ text, from }, index) => ({
      key: `message-${index}`,
      kind: "cloth",
      tone: index % 3,
      body: (
        <>
          <p>{text}</p>
          {from && <small>{from}</small>}
        </>
      ),
    })),
    photos.map(({ name, image, caption }) => ({
      key: `photo-${name}`,
      kind: "photo",
      body: (
        <>
          <Image
            src={image}
            alt={isSample ? "Ảnh minh họa" : "Ảnh khách mặc đồ thuê tại Elmee"}
            sizes="(max-width: 639px) 50vw, 280px"
          />
          {caption && <p>{caption}</p>}
        </>
      ),
    })),
    chats.map(({ name, image, caption }) => ({
      key: `chat-${name}`,
      kind: "chat",
      body: (
        <Image
          src={image}
          alt={
            isSample
              ? "Ảnh tin nhắn minh họa"
              : (caption ?? "Ảnh chụp tin nhắn feedback của khách")
          }
          sizes="(max-width: 639px) 50vw, 280px"
        />
      ),
    })),
  ];
}

function reviewCards(reviews: PublishedReview[]): Card[] {
  return reviews.map(({ id, story, rating, media }, index) => ({
    key: `review-${id}`,
    kind: "cloth",
    tone: (index + 1) % 3,
    body: (
      <>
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
      </>
    ),
  }));
}

export function FeedbackWall({
  photos,
  chats,
  messages,
  reviews,
  reviewsFailed = false,
  samples = null,
}: FeedbackContent & {
  reviews: PublishedReview[];
  reviewsFailed?: boolean;
  samples?: FeedbackContent | null;
}) {
  const real = interleave([
    ...contentCards({ photos, chats, messages }, false),
    reviewCards(reviews),
  ]);
  const isSample = !real.length && samples !== null;
  const cards = isSample ? interleave(contentCards(samples, true)) : real;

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
          Góc này đang treo thử. Các thẻ có nhãn Mẫu là nội dung minh họa, không
          phải lời của khách.
        </p>
      )}

      {cards.length > 0 ? (
        <ul className="store-clothesline" aria-label="Các thẻ trên dây phơi">
          {cards.map(({ key, kind, tone, body }) => (
            <li key={key}>
              <article
                className="store-clothesline-card"
                data-kind={kind}
                data-tone={tone}
              >
                {isSample && <b className="store-clothesline-sample">Mẫu</b>}
                {body}
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <div className="store-feedback-empty">
          <div className="store-clothesline" aria-hidden="true">
            {["cloth", "photo", "cloth", "photo"].map((kind, index) => (
              <div key={index}>
                <div className="store-clothesline-card" data-kind={kind} />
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
