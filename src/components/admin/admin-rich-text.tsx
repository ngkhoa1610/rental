"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Undo2,
} from "lucide-react";
import type { JSONContent } from "@tiptap/core";
import { ListItem } from "@tiptap/extension-list";
import { AllSelection, TextSelection } from "@tiptap/pm/state";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Button } from "@/components/ui/button";
import {
  maxDescriptionLength,
  parseRichText,
  writeRichText,
  type TextBlock,
  type TextLine,
} from "@/lib/rich-text";

function lineContent(line: TextLine): JSONContent[] {
  return line.map(({ text, bold, italic }) => ({
    type: "text",
    text,
    marks: [
      ...(bold ? [{ type: "bold" }] : []),
      ...(italic ? [{ type: "italic" }] : []),
    ],
  }));
}

const paragraph = (lines: TextLine[]): JSONContent => ({
  type: "paragraph",
  content: lines.flatMap((line, index) => [
    ...(index ? [{ type: "hardBreak" }] : []),
    ...lineContent(line),
  ]),
});

function toDocument(source: string): JSONContent {
  const content = parseRichText(source).map((block): JSONContent => {
    if (block.type === "heading")
      return {
        type: "heading",
        attrs: { level: block.level },
        content: lineContent(block.line),
      };
    if (block.type === "paragraph") return paragraph(block.lines);
    return {
      type: block.ordered ? "orderedList" : "bulletList",
      ...(block.ordered && { attrs: { start: block.start } }),
      content: block.items.map((lines) => ({
        type: "listItem",
        content: [paragraph(lines)],
      })),
    };
  });
  return {
    type: "doc",
    content: content.length ? content : [{ type: "paragraph" }],
  };
}

function toLines(node: JSONContent | undefined): TextLine[] {
  const lines: TextLine[] = [[]];
  for (const child of node?.content ?? []) {
    if (child.type === "hardBreak") lines.push([]);
    else if (child.text)
      lines.at(-1)?.push({
        text: child.text,
        bold: child.marks?.some(({ type }) => type === "bold") ?? false,
        italic: child.marks?.some(({ type }) => type === "italic") ?? false,
      });
  }
  return lines;
}

function fromDocument(document: JSONContent): string {
  return writeRichText(
    (document.content ?? []).map((node): TextBlock => {
      if (node.type === "heading")
        return {
          type: "heading",
          level: node.attrs?.level === 3 ? 3 : 2,
          line: toLines(node).flatMap((line, index) =>
            index ? [{ text: " ", bold: false, italic: false }, ...line] : line,
          ),
        };
      if (node.type === "bulletList" || node.type === "orderedList")
        return {
          type: "list",
          ordered: node.type === "orderedList",
          start: Number(node.attrs?.start ?? 1),
          items: (node.content ?? []).map((item) =>
            (item.content ?? []).flatMap(toLines),
          ),
        };
      return { type: "paragraph", lines: toLines(node) };
    }),
  );
}

const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    listItem: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
    // It would add an empty paragraph, a change nobody made.
    trailingNode: false,
    underline: false,
  }),
  // One level of lists: an item holds text, not another list, and Tab leaves
  // the editor instead of indenting.
  ListItem.extend({
    content: "paragraph+",
    addKeyboardShortcuts() {
      return { Enter: () => this.editor.commands.splitListItem(this.name) };
    },
  }),
];

/** Fits pasted pages and Word files to what a description can hold. */
export function cleanPaste(html: string): string {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const rename = (element: Element, name: string) => {
    const copy = body.ownerDocument.createElement(name);
    copy.append(...element.childNodes);
    element.replaceWith(copy);
    return copy;
  };
  for (const title of body.querySelectorAll("h1")) rename(title, "h2");
  for (const title of body.querySelectorAll("h4, h5, h6")) rename(title, "h3");
  // A table row becomes one line.
  for (const table of body.querySelectorAll("table")) {
    for (const part of table.querySelectorAll(
      "br, p, div, li, h2, h3, td, th",
    )) {
      part.before(" ");
      part.after(" ");
    }
    const rows = Array.from(table.rows, (row) => {
      const line = body.ownerDocument.createElement("p");
      line.textContent = Array.from(
        row.cells,
        (cell) => cell.textContent?.replace(/\s+/g, " ").trim() ?? "",
      )
        .filter(Boolean)
        .join(" · ");
      return line;
    });
    table.replaceWith(...rows.filter(({ textContent }) => textContent));
  }
  // Word writes list items as paragraphs that start with a typed marker.
  for (const item of body.querySelectorAll('p[style*="mso-list"]')) {
    const marker = item.querySelector('[style*="mso-list:Ignore" i]');
    if (!marker) continue;
    const number = /\d+/.exec(marker.textContent ?? "")?.[0];
    const name = number ? "OL" : "UL";
    marker.remove();
    const previous = item.previousElementSibling;
    const list =
      previous?.tagName === name && previous.hasAttribute("data-word")
        ? previous
        : body.ownerDocument.createElement(name);
    if (list !== previous) {
      list.setAttribute("data-word", "");
      if (number) list.setAttribute("start", number);
      item.before(list);
    }
    list.append(rename(item, "li"));
  }
  // Lists have one level.
  for (const list of Array.from(
    body.querySelectorAll("li ul, li ol"),
  ).reverse()) {
    list.closest("li")?.after(...list.children);
    list.remove();
  }
  return body.innerHTML;
}

/** Keeps the cursor clear of the phone header and the bar with Save. */
const clearOfBars = { top: 80, right: 0, bottom: 90, left: 0 };

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the selection and the phone keyboard while the button works.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function Tools({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      style: editor.isActive("heading")
        ? String(editor.getAttributes("heading").level)
        : "0",
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  });
  // "Select all" also selects the document itself, which no style applies to.
  const edit = () =>
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        if (tr.selection instanceof AllSelection)
          tr.setSelection(
            TextSelection.between(tr.selection.$from, tr.selection.$to),
          );
        return true;
      });
  return (
    <div className="admin-tools" role="group" aria-label="Định dạng mô tả">
      <select
        aria-label="Kiểu chữ"
        value={state.style}
        onChange={(event) => {
          const level = Number(event.target.value);
          if (level === 2 || level === 3) edit().setHeading({ level }).run();
          else edit().setParagraph().run();
        }}
      >
        <option value="0">Chữ thường</option>
        <option value="2">Tiêu đề lớn</option>
        <option value="3">Tiêu đề nhỏ</option>
      </select>
      <Tool
        label="In đậm"
        active={state.bold}
        onClick={() => edit().toggleBold().run()}
      >
        <Bold aria-hidden="true" />
      </Tool>
      <Tool
        label="In nghiêng"
        active={state.italic}
        onClick={() => edit().toggleItalic().run()}
      >
        <Italic aria-hidden="true" />
      </Tool>
      <Tool
        label="Danh sách chấm"
        active={state.bullets}
        onClick={() => edit().toggleBulletList().run()}
      >
        <List aria-hidden="true" />
      </Tool>
      <Tool
        label="Danh sách số"
        active={state.numbers}
        onClick={() => edit().toggleOrderedList().run()}
      >
        <ListOrdered aria-hidden="true" />
      </Tool>
      <Tool
        label="Xóa định dạng"
        onClick={() => edit().unsetAllMarks().clearNodes().run()}
      >
        <RemoveFormatting aria-hidden="true" />
      </Tool>
      <Tool
        label="Hoàn tác"
        disabled={!state.undo}
        onClick={() => edit().undo().run()}
      >
        <Undo2 aria-hidden="true" />
      </Tool>
      <Tool
        label="Làm lại"
        disabled={!state.redo}
        onClick={() => edit().redo().run()}
      >
        <Redo2 aria-hidden="true" />
      </Tool>
    </div>
  );
}

/** Edits a description as staff will see it; the value stays Markdown text. */
export function AdminRichText({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [initial] = useState(() => toDocument(value));
  const count = value.length.toLocaleString("vi-VN");
  const limit = maxDescriptionLength.toLocaleString("vi-VN");
  const extra = value.length - maxDescriptionLength;
  const editor = useEditor({
    extensions,
    content: initial,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-required": "true",
        "aria-labelledby": "admin-description-label",
        "aria-describedby": "admin-description-hint admin-description-count",
        class: "store-rich-text",
      },
      transformPastedHTML: cleanPaste,
      scrollThreshold: clearOfBars,
      scrollMargin: clearOfBars,
    },
    // Coming back with Shift+Tab can leave the cursor under the phone header.
    onFocus: ({ editor }) =>
      requestAnimationFrame(() => {
        if (!editor.isDestroyed) editor.commands.scrollIntoView();
      }),
    onUpdate: ({ editor }) => onChange(fromDocument(editor.getJSON())),
  });

  useEffect(() => {
    editor?.view.dom.setAttribute("aria-invalid", String(extra > 0));
  }, [editor, extra]);

  return (
    <div className="admin-rich-text">
      <span
        id="admin-description-label"
        className="admin-group-label"
        onClick={() => editor?.commands.focus()}
      >
        {label}
      </span>
      <div className="admin-editor">
        {editor && <Tools editor={editor} />}
        <EditorContent editor={editor} />
      </div>
      <div className="admin-editor-notes">
        <small id="admin-description-hint">{hint}</small>
        <small id="admin-description-count" data-over={extra > 0 || undefined}>
          {count}/{limit} ký tự
        </small>
      </div>
      <p className="sr-only" role="status">
        {extra > 0 ? "Mô tả đã vượt giới hạn ký tự." : ""}
      </p>
    </div>
  );
}
