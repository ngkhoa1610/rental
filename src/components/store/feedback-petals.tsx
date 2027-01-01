import type { CSSProperties } from "react";

/** Quick pen strokes, like doodles on a wall. */
const doodles = {
  heart:
    "M12 20C5 15 2 11 3.5 7 5 3.5 10 4 12 8c2-4 7.5-4.5 8.8-.5C22 11.5 18 15.5 11 20.5",
  star: "M5 21 12 3l6.5 18L3 9.5l18.5-.5L4.5 21.5",
  swirl:
    "M12 12c1.5-1.5 3.5.5 2.5 2.5-1.5 3-7 2-7.5-2C6.5 7.5 12 4.5 16 7c5 3 4.5 10.5-.5 13.5",
  smile:
    "M12 2.5C5 2 2 7 2.5 12.5 3 18 7 21.5 12.5 21.5 18 21.5 21.5 17 21.5 12 21.5 6.5 18 3 11 3M8.5 8v2.5M15.5 8v2.5M7.5 14.5c2 3.5 7 3.5 9 0",
};

type Shape = {
  /** How far across the margin its middle is, 0 to 1. */
  at: number;
  /** How far down its band it starts, 0 to 0.9. */
  start: number;
  /** Its width in px. */
  size: number;
  /** Seconds to fall one band. */
  fall: number;
  flower?: boolean;
  doodle?: keyof typeof doodles;
};

/** Written out, not random, so the server and the browser draw the same page. */
const sides: Record<"left" | "right", Shape[]> = {
  left: [
    { at: 0.3, start: 0.05, size: 30, fall: 30, flower: true },
    { at: 0.75, start: 0.22, size: 22, fall: 26 },
    { at: 0.25, start: 0.4, size: 26, fall: 34, doodle: "star" },
    { at: 0.65, start: 0.56, size: 28, fall: 31, doodle: "smile" },
    { at: 0.2, start: 0.72, size: 22, fall: 27 },
    { at: 0.7, start: 0.88, size: 24, fall: 33, doodle: "heart" },
  ],
  right: [
    { at: 0.65, start: 0.12, size: 26, fall: 32, doodle: "heart" },
    { at: 0.25, start: 0.28, size: 22, fall: 27 },
    { at: 0.7, start: 0.45, size: 32, fall: 34, flower: true },
    { at: 0.3, start: 0.6, size: 24, fall: 29, doodle: "swirl" },
    { at: 0.75, start: 0.76, size: 22, fall: 25 },
    { at: 0.35, start: 0.9, size: 26, fall: 31, doodle: "star" },
  ],
};

const petalPath = "M12 23C4 17 3 8 9 1l3 3 3-3c6 7 5 16-3 22Z";

function Drawing({ flower, doodle }: Pick<Shape, "flower" | "doodle">) {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      {flower ? (
        <>
          {[0, 72, 144, 216, 288].map((turn) => (
            <path
              key={turn}
              d={petalPath}
              transform={`rotate(${turn} 12 12) translate(6.6 0) scale(.45 .52)`}
            />
          ))}
          <circle cx="12" cy="12" r="2" />
        </>
      ) : (
        <path d={doodle ? doodles[doodle] : petalPath} data-doodle={doodle} />
      )}
    </svg>
  );
}

/**
 * Cherry blossom and doodles falling in the margins, behind the note paper.
 * Decoration only. Each side repeats the same band down the page, and a shape
 * falls exactly one band, so it ends where the next one began. The longer the
 * page, the more bands.
 */
export function FeedbackPetals({ clusters }: { clusters: number }) {
  const bands = Array.from(
    { length: Math.ceil(clusters / 2) + 3 },
    (_, band) => band,
  );
  return (["left", "right"] as const).map((side) => (
    <div
      key={side}
      className="store-petals"
      data-side={side}
      aria-hidden="true"
    >
      {bands.flatMap((band) =>
        sides[side].map(({ at, start, size, fall, flower, doodle }) => (
          <span
            key={`${band}-${start}`}
            style={
              {
                "--at": at,
                // The first band starts above the page and falls into it.
                "--from": band - 1 + start,
                "--size": `${size}px`,
                "--fall": `${fall}s`,
              } as CSSProperties
            }
          >
            <Drawing flower={flower} doodle={doodle} />
          </span>
        )),
      )}
    </div>
  ));
}
