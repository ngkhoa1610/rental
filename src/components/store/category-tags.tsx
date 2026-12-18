// Match the shallow quadratic curve in category-line.svg (5px at the center).
function lineDrop(position: number) {
  return 20 * position * (1 - position);
}

export function CategoryTags({
  category,
  start,
  lineLength,
}: {
  category: string;
  start: number;
  lineLength: number;
}) {
  return (
    <li>
      <span className="sr-only">{category}</span>
      {Array.from(category, (letter, index) =>
        letter === " " ? (
          <span key={index} className="store-tag-space" />
        ) : (
          <span
            key={index}
            className="store-tag"
            aria-hidden="true"
            style={{
              top: lineDrop((start + index + 0.5) / lineLength),
              animationDelay: `${40 + (start + index) * 10}ms`,
            }}
          >
            <span data-letter={letter} />
          </span>
        ),
      )}
    </li>
  );
}
