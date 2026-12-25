"use client";

import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { Dialog } from "radix-ui";
import { useRef, useState, type ReactNode } from "react";

export type StorySlide =
  | {
      kind: "chat" | "photo";
      key: string;
      alt: string;
      image: StaticImageData | string;
    }
  | { kind: "words"; key: string; text: string; rating: number };
export type Story = { id: string; isSample: boolean; slides: StorySlide[] };

const SWIPE_PX = 40;
const HOLD_MS = 250;

/** Six seconds a slide, longer when a review takes longer to read. */
const secondsFor = (slide: StorySlide) =>
  slide.kind === "words" ? Math.max(6, slide.text.length / 15) : 6;

function Slide({
  slide,
  sizes,
  onReady,
}: {
  slide: StorySlide;
  sizes: string;
  onReady?: () => void;
}) {
  if (slide.kind === "words")
    return (
      <div className="store-board-words">
        <p>{slide.text}</p>
        <small>Đã thuê tại Elmee, chấm {slide.rating}/5</small>
      </div>
    );
  return (
    <Image
      src={slide.image}
      alt={slide.alt}
      sizes={sizes}
      draggable={false}
      onLoad={onReady}
      onError={onReady}
      loading={onReady ? "eager" : "lazy"}
      // Review photos are permission checked, so they skip the optimizer.
      {...(typeof slide.image === "string" && {
        width: 400,
        height: 500,
        unoptimized: true,
      })}
    />
  );
}

/** One customer's pictures, held together like a hand of cards. */
function Cluster({ story }: { story: Story }) {
  const [front, ...others] = story.slides;
  const words = front?.kind === "photo" ? undefined : front;
  const photos = story.slides.filter(({ kind }) => kind === "photo");
  // The board shows a few; the story shows all of them.
  const cards = (photos.length > 0 ? photos : others).slice(0, 3);
  return (
    <div className="store-hand" data-cards={cards.length}>
      {cards.map((slide) => (
        <div className="store-hand-card" key={slide.key}>
          <Slide slide={slide} sizes="(max-width: 1023px) 42vw, 280px" />
        </div>
      ))}
      {words && (
        <div className="store-hand-words">
          <Slide slide={words} sizes="(max-width: 1023px) 48vw, 340px" />
        </div>
      )}
      {story.isSample && <b className="store-board-sample">Mẫu</b>}
    </div>
  );
}

/** Everything pinned on the board, and the story viewer a cluster opens. */
export function FeedbackStories({
  stories,
  children,
}: {
  stories: Story[];
  /** A last note, pinned after the customers. */
  children?: ReactNode;
}) {
  const [position, setPosition] = useState({ story: 0, slide: 0 });
  const [isOpen, setIsOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const opener = useRef<HTMLButtonElement>(null);
  const press = useRef<{ x: number; at: number } | null>(null);
  const isPressSpent = useRef(false);

  const story = stories[position.story];
  const slide = story?.slides[position.slide];
  const isFirst = position.story === 0 && position.slide === 0;
  const isReady = slide?.kind === "words" || loaded.has(slide?.key ?? "");

  function next() {
    if (position.slide + 1 < story.slides.length)
      setPosition({ ...position, slide: position.slide + 1 });
    else if (position.story + 1 < stories.length)
      setPosition({ story: position.story + 1, slide: 0 });
    else setIsOpen(false);
  }
  function previous() {
    if (position.slide > 0)
      setPosition({ ...position, slide: position.slide - 1 });
    else if (position.story > 0)
      setPosition({
        story: position.story - 1,
        slide: stories[position.story - 1].slides.length - 1,
      });
  }
  function release(x?: number) {
    setIsHeld(false);
    const start = press.current;
    press.current = null;
    if (!start || x === undefined) return;
    const distance = x - start.x;
    const isSwipe = Math.abs(distance) > SWIPE_PX;
    // The click that follows a swipe or a hold must not turn the page again.
    isPressSpent.current = isSwipe || Date.now() - start.at > HOLD_MS;
    if (isSwipe) (distance < 0 ? next : previous)();
  }
  function tap(turn: () => void) {
    if (!isPressSpent.current) turn();
    isPressSpent.current = false;
  }

  return (
    <>
      <ul className="store-board-items" aria-label="Feedback trên bảng">
        {stories.map((item, index) => (
          <li key={item.id}>
            <div className="store-cluster">
              <Cluster story={item} />
              <button
                type="button"
                className="store-cluster-open"
                aria-haspopup="dialog"
                aria-label={
                  item.isSample
                    ? `Mở feedback mẫu ${index + 1}`
                    : `Mở feedback ${index + 1}`
                }
                onClick={(event) => {
                  opener.current = event.currentTarget;
                  setPosition({ story: index, slide: 0 });
                  setIsPaused(false);
                  setIsOpen(true);
                }}
              />
            </div>
          </li>
        ))}
        {children && <li>{children}</li>}
      </ul>

      <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="store-story-overlay" />
          {story && slide && (
            <Dialog.Content
              className="store-story"
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                opener.current?.focus({ preventScroll: true });
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") next();
                if (event.key === "ArrowLeft") previous();
              }}
            >
              <div
                className="store-story-stage"
                data-paused={isPaused || isHeld || !isReady}
                onPointerDown={(event) => {
                  press.current = { x: event.clientX, at: Date.now() };
                  isPressSpent.current = false;
                  setIsHeld(true);
                }}
                onPointerUp={(event) => release(event.clientX)}
                onPointerCancel={() => release()}
                onPointerLeave={() => release()}
              >
                <div className="store-story-bars" aria-hidden="true">
                  {story.slides.map((item, index) => (
                    <i
                      key={`${story.id}-${item.key}`}
                      data-state={
                        index < position.slide
                          ? "done"
                          : index === position.slide
                            ? "now"
                            : "next"
                      }
                    >
                      <b
                        style={{ animationDuration: `${secondsFor(item)}s` }}
                        onAnimationEnd={() =>
                          index === position.slide && next()
                        }
                      />
                    </i>
                  ))}
                </div>
                <div className="store-story-head">
                  <Dialog.Title>
                    {story.isSample ? "Feedback mẫu" : "Feedback của khách"}
                  </Dialog.Title>
                  <p className="sr-only">
                    Ảnh {position.slide + 1} trên {story.slides.length}
                  </p>
                  <button
                    type="button"
                    className="store-story-pause"
                    aria-label={isPaused ? "Phát tiếp" : "Tạm dừng"}
                    onClick={() => setIsPaused(!isPaused)}
                  >
                    {isPaused ? (
                      <Play aria-hidden="true" />
                    ) : (
                      <Pause aria-hidden="true" />
                    )}
                  </button>
                  <Dialog.Close aria-label="Đóng">
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>

                {/* Every slide of this story loads now, so turning is instant. */}
                {story.slides.map((item, index) => (
                  <div
                    key={`${story.id}-${item.key}`}
                    className="store-story-slide"
                    data-kind={item.kind}
                    hidden={index !== position.slide}
                    // A long review scrolls, also from the keyboard.
                    tabIndex={item.kind === "words" ? 0 : undefined}
                  >
                    <Slide
                      slide={item}
                      sizes="(max-width: 639px) 92vw, 460px"
                      onReady={() =>
                        setLoaded((keys) => new Set(keys).add(item.key))
                      }
                    />
                  </div>
                ))}

                <button
                  type="button"
                  className="store-story-turn"
                  data-side="left"
                  aria-label="Ảnh trước"
                  disabled={isFirst}
                  onClick={() => tap(previous)}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="store-story-turn"
                  data-side="right"
                  aria-label="Ảnh sau"
                  onClick={() => tap(next)}
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
              <p className="store-story-hint">Bấm ra ngoài để đóng</p>
            </Dialog.Content>
          )}
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
