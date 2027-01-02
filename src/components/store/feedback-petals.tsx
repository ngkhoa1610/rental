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

type Kind = "petal" | "flower" | keyof typeof doodles;

/** Mostly petals, so the doodles stay a small surprise. */
const kinds: Kind[] = [
  "petal",
  "heart",
  "flower",
  "petal",
  "star",
  "petal",
  "smile",
  "flower",
  "petal",
  "swirl",
];

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

/** A new fall on every visit: nothing in it repeats or keeps a column. */
function scatter(bands: number) {
  const count = bands * 16;
  return Array.from({ length: count }, (_, index) => ({
    kind: kinds[index % kinds.length],
    style: {
      // Steps of the golden ratio reach the whole width without clumps; the
      // random part keeps them from forming a pattern.
      "--at": (index * 0.618 + between(0, 0.2)) % 1,
      "--start": (index + Math.random()) / count,
      "--size": `${Math.round(between(20, 34))}px`,
      "--fall": `${Math.round(bands * between(24, 40))}s`,
      "--sway": `${between(5, 9).toFixed(1)}s`,
      "--reach": `${between(0.75, 2.5).toFixed(2)}rem`,
      "--turn": `${Math.round(between(0, 360))}deg`,
    } as CSSProperties,
  }));
}

const petalPath = "M12 23C4 17 3 8 9 1l3 3 3-3c6 7 5 16-3 22Z";

function Drawing({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      {kind === "flower" ? (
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
      ) : kind === "petal" ? (
        <path d={petalPath} />
      ) : (
        <path d={doodles[kind]} data-doodle={kind} />
      )}
    </svg>
  );
}

/**
 * Cherry blossom and doodles falling behind the note paper, which is thin
 * enough to let them show through. Decoration only. The layer is cut at the
 * footer; `bands` makes it at least as long as the page, and the time to fall
 * grows with it, so the speed stays the same.
 */
export function FeedbackPetals({ clusters }: { clusters: number }) {
  const bands = Math.ceil(clusters / 2) + 2;
  return (
    <>
      <div className="store-petals" aria-hidden="true">
        <div style={{ "--bands": bands } as CSSProperties}>
          {scatter(bands).map(({ kind, style }, index) => (
            <span key={index} style={style}>
              <Drawing kind={kind} />
            </span>
          ))}
        </div>
      </div>
      <div className="store-sheet" aria-hidden="true" />
    </>
  );
}
