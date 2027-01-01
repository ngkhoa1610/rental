import { feedbackPhotoPath, type FeedbackPhotoKind } from "@/lib/feedback";
import type { SampleFeedback } from "@/lib/feedback-wall";
import { FeedbackPetals } from "./feedback-petals";
import { FeedbackStories, type Story } from "./feedback-stories";

type PublishedReview = {
  id: string;
  rating: number;
  story: string;
  media: { storageKey: string; alt: string }[];
};

/** What the Admin posted for one customer. */
type PostedFeedback = {
  id: string;
  photos: { id: string; kind: FeedbackPhotoKind }[];
};

const sampleStory = ({ id, chats, photos }: SampleFeedback): Story => ({
  id,
  isSample: true,
  slides: [
    ...chats.map((image) => ({
      kind: "chat" as const,
      key: image.src,
      alt: "Đoạn chat minh họa",
      image,
    })),
    ...photos.map((image) => ({
      kind: "photo" as const,
      key: image.src,
      alt: "Ảnh minh họa",
      image,
    })),
  ],
});

/** The words come first, however the photos were arranged. */
const postedStory = ({ id, photos }: PostedFeedback): Story => ({
  id,
  isSample: false,
  slides: [
    ...photos.filter(({ kind }) => kind === "chat"),
    ...photos.filter(({ kind }) => kind === "outfit"),
  ].map((photo) => ({
    kind: photo.kind === "chat" ? "chat" : "photo",
    key: photo.id,
    alt:
      photo.kind === "chat"
        ? "Ảnh chụp đoạn chat feedback của khách"
        : "Ảnh khách mặc đồ thuê tại Elmee",
    image: feedbackPhotoPath(photo.id),
    card: feedbackPhotoPath(photo.id, "card"),
  })),
});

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

const tagline = ["Mặc xong rồi,", "nàng thấy sao?"];

/** Each letter hops in, then a small wave runs along the line now and then. */
function Tagline() {
  let letter = 0;
  return (
    <p className="store-tagline">
      <span className="sr-only">{tagline.join(" ")}</span>
      {tagline.map((line) => (
        <span key={line} aria-hidden="true">
          {line.split(" ").map((word) => (
            <b key={word}>
              {Array.from(word, (character) => (
                <i
                  key={letter}
                  style={{ "--letter": letter++ } as React.CSSProperties}
                >
                  {character}
                </i>
              ))}
            </b>
          ))}
        </span>
      ))}
      <svg viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
        <path d="M3 7c18-7 31-5 48 0s31 5 48-1 31-5 48 0 31 5 48 0 31-6 48-1 34 5 53-1" />
      </svg>
    </p>
  );
}

export function FeedbackWall({
  feedback,
  reviews,
  failed = false,
  samples = [],
}: {
  feedback: PostedFeedback[];
  reviews: PublishedReview[];
  /** Some of it could not be read, so an empty page proves nothing. */
  failed?: boolean;
  samples?: SampleFeedback[];
}) {
  const hasFeedback = feedback.length + reviews.length > 0;
  const isSample = !hasFeedback && !failed && samples.length > 0;
  const stories = [
    ...(isSample ? samples.map(sampleStory) : feedback.map(postedStory)),
    ...reviews.map(reviewStory),
  ];

  return (
    <section className="store-feedback">
      <FeedbackPetals clusters={stories.length} />
      <header>
        <h1>Góc feedback</h1>
        <Tagline />
      </header>

      {isSample && (
        <p className="store-feedback-notice">
          Góc này đang bày thử. Các ảnh có nhãn Mẫu là nội dung minh họa, không
          phải lời của khách.
        </p>
      )}
      {failed && (
        <p role="status" className="store-feedback-notice">
          Chưa tải được hết feedback. Nàng thử tải lại trang sau ít phút nhé.
        </p>
      )}
      {stories.length > 0 && <FeedbackStories stories={stories} />}
      {stories.length === 0 && !failed && (
        <p role="status">
          Chưa có feedback nào. Shop sẽ sớm đăng tin nhắn và ảnh lên đồ của
          khách.
        </p>
      )}
    </section>
  );
}
