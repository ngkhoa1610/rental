import { Fragment } from "react";
import { parseRichText, type TextLine } from "@/lib/rich-text";

function Line({ line }: { line: TextLine }) {
  return line.map(({ text, bold, italic }, index) => {
    const content = italic ? <em>{text}</em> : text;
    return (
      <Fragment key={index}>
        {bold ? <strong>{content}</strong> : content}
      </Fragment>
    );
  });
}

function Lines({ lines }: { lines: TextLine[] }) {
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      <Line line={line} />
    </Fragment>
  ));
}

/** Staff text becomes React elements, never HTML. */
export function RichText({ source }: { source: string }) {
  return (
    <div className="store-rich-text">
      {parseRichText(source).map((block, index) => {
        if (block.type === "paragraph")
          return (
            <p key={index}>
              <Lines lines={block.lines} />
            </p>
          );
        if (block.type === "heading") {
          const Heading = block.level === 2 ? "h2" : "h3";
          return (
            <Heading key={index}>
              <Line line={block.line} />
            </Heading>
          );
        }
        const items = block.items.map((lines, item) => (
          <li key={item}>
            <Lines lines={lines} />
          </li>
        ));
        return block.ordered ? (
          <ol key={index} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={index}>{items}</ul>
        );
      })}
    </div>
  );
}
