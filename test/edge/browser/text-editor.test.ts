/** @fileoverview Editing and drawing of the search field. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  SearchEditor,
  typedText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/text-editor.ts";

const left = "\x1b[D";
const right = "\x1b[C";
const backspace = "\x7f";
const family = "👩‍💻";

const theme = {
  fg: (color: string, text: string) => (text && color === "muted" ? "(" + text + ")" : text),
  inverse: (text: string) => "|" + text + "|",
};

function editorWith(text: string, ...keys: string[]): SearchEditor {
  const editor = new SearchEditor();
  editor.open(text);
  for (const key of keys) {
    editor.handle(key);
  }

  return editor;
}

function draw(editor: SearchEditor, width: number): string {
  return stripVTControlCharacters(editor.render(width, theme, "Search plugins…"));
}

describe("typedText", () => {
  for (const { input, data, text } of [
    { input: "a letter", data: "a", text: "a" },
    { input: "a space", data: " ", text: " " },
    { input: "a Kitty-encoded letter", data: "\x1b[97u", text: "a" },
    { input: "a combining mark", data: "\u0301", text: "\u0301" },
    { input: "a wide character", data: "東", text: "東" },
    { input: "an arrow", data: left, text: undefined },
    { input: "Enter", data: "\r", text: undefined },
    { input: "a C1 control", data: "\u009b", text: undefined },
    { input: "a bracketed paste", data: "\x1b[200~app\x1b[201~", text: undefined },
    { input: "no input", data: "", text: undefined },
  ]) {
    test((text === undefined ? "refuses " : "accepts ") + input, () => {
      // act
      const typed = typedText(data);

      // assert
      assert.equal(typed, text);
    });
  }
});

describe("SearchEditor", () => {
  for (const { title, text, keys, expected } of [
    { title: "types at the end", text: "", keys: ["a", "b"], expected: "ab| |" },
    { title: "types at the caret", text: "ac", keys: [left, "b"], expected: "ab|c|" },
    {
      title: "deletes before the caret",
      text: "abc",
      keys: [left, backspace],
      expected: "a|c|",
    },
    { title: "stops at both ends", text: "a", keys: [right, left, left, "b"], expected: "b|a|" },
    {
      title: "deletes nothing at the start",
      text: "a",
      keys: [left, backspace],
      expected: "|a|",
    },
    {
      title: "moves over a whole character",
      text: "a" + family + "b",
      keys: [left, left],
      expected: "a|" + family + "|b",
    },
    {
      title: "returns over a whole character",
      text: family + "b",
      keys: [left, left, right],
      expected: family + "|b|",
    },
    {
      title: "deletes a whole character",
      text: "a" + family,
      keys: [backspace],
      expected: "a| |",
    },
    {
      title: "keeps the caret after a letter that joins the next mark",
      text: "\u0301",
      keys: [left, "e"],
      expected: "e\u0301| |",
    },
  ]) {
    test(title, () => {
      // act
      const editor = editorWith(text, ...keys);

      // assert
      assert.equal(draw(editor, 20), expected);
      assert.equal(editor.text, expected.replaceAll("|", "").trimEnd());
    });
  }

  test("says which keys belong to a field", () => {
    // arrange
    const editor = editorWith("a");

    // act
    const handled = ["b", left, right, backspace, "\t", "\x1b[A", "\x1b[200~x\x1b[201~"].map(
      (key) => editor.handle(key),
    );

    // assert
    assert.deepStrictEqual(handled, [true, true, true, true, false, false, false]);
    assert.equal(editor.text, "a");
  });

  test("starts again at the first cell after a clear", () => {
    // arrange
    const editor = editorWith("app");

    // act
    editor.clear();
    editor.handle("b");

    // assert
    assert.equal(draw(editor, 20), "b| |");
  });

  for (const { title, editor, width, drawn } of [
    {
      title: "TUI-S86: the hint with its first letter under the caret",
      editor: editorWith(""),
      width: 20,
      drawn: "|S|(earch plugins…)",
    },
    { title: "the caret after the text", editor: editorWith("app"), width: 20, drawn: "app| |" },
    { title: "the caret in the text", editor: editorWith("app", left), width: 20, drawn: "ap|p|" },
    {
      title: "an ellipsis at the cut start",
      editor: editorWith("abcdefghij"),
      width: 6,
      drawn: "…ghij| |",
    },
    {
      title: "an ellipsis at each cut end",
      editor: editorWith("abcdefghij", left, left, left, left),
      width: 6,
      drawn: "…def|g|…",
    },
    {
      title: "an ellipsis at the cut end",
      editor: editorWith("abcdefghij", ...Array.from({ length: 10 }, () => left)),
      width: 6,
      drawn: "|a|bcde…",
    },
    {
      title: "no half of a wide character",
      editor: editorWith("東京都"),
      width: 6,
      drawn: "…京都| |",
    },
    {
      title: "no escape sequence, line break or bidirectional mark",
      editor: editorWith("a\x1b[2Jb\nc\u202ed", left, left),
      width: 20,
      drawn: "a [2Jb c| |d",
    },
  ]) {
    test("draws " + title, () => {
      // act
      const field = draw(editor, width);

      // assert
      assert.equal(field, drawn);
      if (editor.text) {
        assert.ok(visibleWidth(field.replaceAll("|", "")) <= width, field);
      }
    });
  }
});
