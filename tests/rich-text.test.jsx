import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText } from "../src/components/store/rich-text";
import {
  parseRichText,
  plainRichText,
  writeRichText,
} from "../src/lib/rich-text";

const span = (text, bold = false, italic = false) => ({ text, bold, italic });
const html = (source) => renderToStaticMarkup(<RichText source={source} />);

test("a description shows headings, lists, bold and italic text", () => {
  assert.equal(
    html(
      "## Chất liệu\nLụa **mềm** và *nhẹ*\nLót kín\n\n- Đầm\n- Đai ***rời***\n  dài 1 m\n\n1. Giặt tay\n2. Phơi mát",
    ),
    '<div class="store-rich-text"><h2>Chất liệu</h2><p>Lụa <strong>mềm</strong> và <em>nhẹ</em><br/>Lót kín</p><ul><li>Đầm</li><li>Đai <strong><em>rời</em></strong><br/>dài 1 m</li></ul><ol start="1"><li>Giặt tay</li><li>Phơi mát</li></ol></div>',
  );
});

test("plain descriptions and stray symbols stay as written, HTML included", () => {
  assert.equal(
    html("Size S * M * L, 5*, **chưa đóng <img src=x onerror=alert(1)>"),
    '<div class="store-rich-text"><p>Size S * M * L, 5*, **chưa đóng &lt;img src=x onerror=alert(1)&gt;</p></div>',
  );
  assert.equal(
    html("[link](javascript:alert(1))"),
    '<div class="store-rich-text"><p>[link](javascript:alert(1))</p></div>',
  );
});

test("written text is read back the same", () => {
  const blocks = [
    { type: "heading", level: 3, line: [span("Số 1. *đẹp*")] },
    {
      type: "paragraph",
      lines: [
        [span("- không phải danh sách")],
        [span("# không phải tiêu đề")],
        [span("12. không phải số thứ tự")],
        [span("a\\*b "), span("đậm ", true), span("cả hai", true, true)],
        [
          span("nghiêng", false, true),
          span(", "),
          span("đậm", true),
          span(" thường"),
        ],
      ],
    },
    {
      type: "list",
      ordered: true,
      start: 3,
      items: [[[span("một")], [span("- vẫn mục một")]], [[span("- hai")]]],
    },
    { type: "list", ordered: false, start: 1, items: [[[span("chấm")]]] },
  ];
  const text = writeRichText(blocks);
  assert.deepEqual(parseRichText(text), blocks);
  assert.equal(writeRichText(parseRichText(text)), text);
});

test("random styles survive, with spaces outside their markers", () => {
  let seed = 7;
  const next = (limit) => (seed = (seed * 48271) % 2147483647) % limit;
  const letters = (blocks) =>
    blocks[0].lines[0].flatMap(({ text, bold, italic }) =>
      Array.from(text, (letter) => ({ letter, bold, italic })),
    );
  for (let round = 0; round < 3000; round += 1) {
    const line = Array.from({ length: 1 + next(7) }, () =>
      span(
        ["(a)", "đ", " b", " ", "*", "\\", "x*", "#"][next(8)],
        !next(2),
        !next(2),
      ),
    );
    line.unshift(span("("));
    line.push(span(")"));
    const blocks = [{ type: "paragraph", lines: [line] }];
    const before = letters(blocks);
    const text = writeRichText(blocks);
    const after = letters(parseRichText(text));
    assert.equal(writeRichText(parseRichText(text)), text);
    assert.deepEqual(
      after.map(({ letter }) => letter),
      before.map(({ letter }) => letter),
    );
    after.forEach(({ letter, bold, italic }, index) => {
      if (letter === " ") return;
      assert.equal(bold, before[index].bold);
      if (/[ax]/.test(letter) && before[index].italic) assert.ok(italic);
    });
  }
});

test("a star inside a word or a size is text, and italic covers whole words", () => {
  const old = "S*M*L, eo 64*66 cm, dài 5*3 *mềm*";
  assert.equal(
    html(old),
    '<div class="store-rich-text"><p>S*M*L, eo 64*66 cm, dài 5*3 <em>mềm</em></p></div>',
  );
  assert.equal(
    plainRichText(writeRichText(parseRichText(old))),
    "S*M*L, eo 64*66 cm, dài 5*3 mềm",
  );
  assert.equal(plainRichText("Size S*, M* còn"), "Size S*, M* còn");
  assert.equal(
    writeRichText([
      {
        type: "paragraph",
        lines: [
          [span("mề", false, true), span("m, "), span("đậ", true), span("m")],
        ],
      },
    ]),
    "*mềm*, **đậ**m",
  );
});

test("empty lines and items leave nothing behind", () => {
  assert.equal(
    writeRichText([
      { type: "paragraph", lines: [[]] },
      { type: "list", ordered: false, start: 1, items: [[[]], [[span(" ")]]] },
    ]),
    "",
  );
  assert.equal(plainRichText("## Lụa\n\n- **mềm**\n- nhẹ"), "Lụa mềm nhẹ");
});
