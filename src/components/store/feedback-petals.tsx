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

/**
 * Where each petal or doodle falls (% of the width), its size in px, the seconds one fall
 * takes, how far into it the page opens, and its sideways drift. Written out,
 * not random, so the server and the browser draw the same page.
 */
const petals: {
  left: number;
  size: number;
  fall: number;
  start: number;
  drift: number;
  flower?: boolean;
  doodle?: keyof typeof doodles;
}[] = [
  { left: 4, size: 26, fall: 26, start: 0.12, drift: 4 },
  { left: 93, size: 22, fall: 30, start: 0.38, drift: -4, doodle: "heart" },
  { left: 37, size: 20, fall: 34, start: 0.66, drift: 4 },
  { left: 62, size: 34, fall: 32, start: 0.22, drift: 3, flower: true },
  { left: 20, size: 20, fall: 33, start: 0.5, drift: 8 },
  { left: 66, size: 24, fall: 29, start: 0.8, drift: -5, doodle: "star" },
  { left: 2, size: 32, fall: 36, start: 0.72, drift: 3, flower: true },
  { left: 85, size: 18, fall: 33, start: 0.05, drift: 6, doodle: "swirl" },
  { left: 41, size: 26, fall: 27, start: 0.3, drift: -5 },
  { left: 96, size: 28, fall: 31, start: 0.88, drift: -4 },
  { left: 34, size: 32, fall: 38, start: 0.9, drift: 5, doodle: "smile" },
  { left: 7, size: 20, fall: 35, start: 0.42, drift: -4, doodle: "star" },
  { left: 94, size: 32, fall: 37, start: 0.6, drift: -3, flower: true },
  { left: 52, size: 20, fall: 28, start: 0.15, drift: 7, doodle: "heart" },
];

const petalPath = "M12 23C4 17 3 8 9 1l3 3 3-3c6 7 5 16-3 22Z";

/** Cherry blossom and doodles drifting over the note paper, under the photos. Decoration only. */
export function FeedbackPetals() {
  return (
    <div className="store-petals" aria-hidden="true">
      <div>
        {petals.map(({ left, size, fall, start, drift, flower, doodle }) => (
          <span
            key={left}
            style={
              {
                "--left": `${left}%`,
                "--size": `${size}px`,
                "--fall": `${fall}s`,
                "--start": start,
                "--drift": `${drift}vw`,
              } as CSSProperties
            }
          >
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
                <path
                  d={doodle ? doodles[doodle] : petalPath}
                  data-doodle={doodle}
                />
              )}
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
}
