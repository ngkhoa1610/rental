/**
 * Product descriptions: a small Markdown subset, stored as plain text.
 * Two heading sizes, bold, italic, bulleted and numbered lists. Everything
 * else, HTML included, stays literal text.
 */
export const maxDescriptionLength = 5000;

export type TextSpan = { text: string; bold: boolean; italic: boolean };
export type TextLine = TextSpan[];
export type TextBlock =
  | { type: "heading"; level: 2 | 3; line: TextLine }
  | { type: "paragraph"; lines: TextLine[] }
  | {
      type: "list";
      ordered: boolean;
      start: number;
      /** Each item holds one or more lines. */
      items: TextLine[][];
    };

type StyledCharacter = { value: string; bold: boolean; italic: boolean };

const isWord = (value: string | undefined) =>
  value !== undefined && /[\p{L}\p{N}\p{M}]/u.test(value);
const isSpace = (value: string | undefined) => !value || /\s/.test(value);

/** Joins neighbours with the same style. */
function toSpans(characters: StyledCharacter[]): TextLine {
  const spans: TextLine = [];
  for (const { value, bold, italic } of characters) {
    const last = spans.at(-1);
    if (last && last.bold === bold && last.italic === italic)
      last.text += value;
    else spans.push({ text: value, bold, italic });
  }
  return spans;
}

/**
 * `**` and `*` switch a style on and off; one without a partner is text, and
 * so is a single `*` inside a word or a size such as "64*66".
 */
function parseLine(source: string): TextLine {
  const characters: (StyledCharacter & { marker?: boolean })[] = [];
  const open = { bold: -1, italic: -1 };
  for (let index = 0; index < source.length; ) {
    const value = source[index];
    if (value === "\\" && /[!-/:-@[-`{-~]/.test(source[index + 1] ?? "")) {
      characters.push({
        value: source[index + 1],
        bold: open.bold >= 0,
        italic: open.italic >= 0,
      });
      index += 2;
      continue;
    }
    if (value === "*") {
      const marker = source[index + 1] === "*" ? "**" : "*";
      const style = marker === "**" ? "bold" : "italic";
      let before = index - 1;
      while (source[before] === "*") before -= 1;
      let after = index + marker.length;
      while (source[after] === "*") after += 1;
      const closes = open[style] >= 0;
      // A single `*` never sits on the inner side of a word, as in "S*, M*".
      const beside = source[closes ? after : before];
      if (
        !isSpace(source[closes ? before : after]) &&
        !(marker === "*" && isWord(beside))
      ) {
        open[style] = closes ? -1 : characters.length;
        characters.push({
          value: marker,
          bold: open.bold >= 0,
          italic: open.italic >= 0,
          marker: true,
        });
      } else
        characters.push({
          value: marker,
          bold: open.bold >= 0,
          italic: open.italic >= 0,
        });
      index += marker.length;
      continue;
    }
    characters.push({
      value,
      bold: open.bold >= 0,
      italic: open.italic >= 0,
    });
    index += 1;
  }
  for (const style of ["bold", "italic"] as const) {
    if (open[style] < 0) continue;
    characters[open[style]].marker = false;
    for (let index = open[style]; index < characters.length; index += 1)
      characters[index][style] = false;
  }
  return toSpans(characters.filter(({ marker }) => !marker));
}

export function parseRichText(source: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let current: TextBlock | undefined;
  for (const raw of source.split(/\r\n?|\n/)) {
    const line = raw.trim();
    if (!line) {
      current = undefined;
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length === 3 ? 3 : 2,
        line: parseLine(heading[2]),
      });
      current = undefined;
      continue;
    }
    const item = /^(?:[-*]|(\d{1,9})[.)])\s+(.+)$/.exec(line);
    if (item) {
      const ordered = item[1] !== undefined;
      if (current?.type !== "list" || current.ordered !== ordered) {
        current = {
          type: "list",
          ordered,
          start: ordered ? Number(item[1]) : 1,
          items: [],
        };
        blocks.push(current);
      }
      current.items.push([parseLine(item[2])]);
      continue;
    }
    if (current?.type === "list" && /^\s{2}/.test(raw)) {
      current.items.at(-1)?.push(parseLine(line));
      continue;
    }
    if (current?.type !== "paragraph") {
      current = { type: "paragraph", lines: [] };
      blocks.push(current);
    }
    current.lines.push(parseLine(line));
  }
  return blocks;
}

function writeLine(line: TextLine): string {
  const characters = line.flatMap(({ text, bold, italic }) =>
    Array.from(text.replace(/\s/g, " "), (value) => ({ value, bold, italic })),
  );
  // A single `*` beside a word is text, so italic covers whole words and
  // leaves out the punctuation between it and a plain word.
  for (let start = 0; start < characters.length; ) {
    let end = start + 1;
    if (isWord(characters[start].value))
      while (isWord(characters[end]?.value)) end += 1;
    const word = characters.slice(start, end);
    if (word.some(({ italic }) => italic))
      for (const character of word) character.italic = true;
    start = end;
  }
  const plainWord = (character: StyledCharacter | undefined) =>
    isWord(character?.value) && !character?.italic;
  characters.forEach((character, index) => {
    if (
      !isWord(character.value) &&
      (plainWord(characters[index - 1]) || plainWord(characters[index + 1]))
    )
      character.italic = false;
  });
  // A marker next to a space would not be read back, so a space only keeps a
  // style that the text on both of its sides has.
  let previous = -1;
  for (let index = 0; index <= characters.length; index += 1) {
    if (characters[index]?.value === " ") continue;
    for (let space = previous + 1; space < index; space += 1)
      for (const style of ["bold", "italic"] as const)
        characters[space][style] = Boolean(
          characters[previous]?.[style] && characters[index]?.[style],
        );
    previous = index;
  }
  let result = "";
  let bold = false;
  let italic = false;
  for (const character of [
    ...characters,
    { value: "", bold: false, italic: false },
  ]) {
    if (character.bold !== bold) result += "**";
    if (character.italic !== italic) result += "*";
    ({ bold, italic } = character);
    result += /[\\*]/.test(character.value)
      ? `\\${character.value}`
      : character.value;
  }
  return result.trim();
}

/** Text that only looks like a heading or a list item is escaped. */
const writeParagraphLine = (line: TextLine) =>
  writeLine(line)
    .replace(/^(#{1,3}\s|-\s)/, "\\$1")
    .replace(/^(\d{1,9})([.)]\s)/, "$1\\$2");

export function writeRichText(blocks: TextBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === "heading") {
        const text = writeLine(block.line);
        return text && `${"#".repeat(block.level)} ${text}`;
      }
      if (block.type === "paragraph")
        return block.lines.map(writeParagraphLine).filter(Boolean).join("\n");
      return block.items
        .map((lines) =>
          lines
            .map((line, index) =>
              index ? writeParagraphLine(line) : writeLine(line),
            )
            .filter(Boolean),
        )
        .filter((lines) => lines.length)
        .map(
          (lines, index) =>
            (block.ordered ? `${block.start + index}. ` : "- ") +
            lines.join("\n  "),
        )
        .join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}

/** The words alone, for search and page metadata. */
export function plainRichText(source: string): string {
  const words = (line: TextLine) => line.map(({ text }) => text).join("");
  return parseRichText(source)
    .flatMap((block) => {
      if (block.type === "heading") return [words(block.line)];
      if (block.type === "paragraph") return block.lines.map(words);
      return block.items.flat().map(words);
    })
    .join(" ");
}
