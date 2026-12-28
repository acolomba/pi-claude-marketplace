/** @fileoverview Editing, cuts, paste and drawing of the text fields. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  CutRing,
  type Field,
  SearchEditor,
  typedText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/text-editor.ts";

const left = "\x1b[D";
const right = "\x1b[C";
const backspace = "\x7f";
const paste = (text: string) => "\x1b[200~" + text + "\x1b[201~";
const cutPath = "\x17";
const cutToStart = "\x15";
const cutToEnd = "\x0b";
const cutWordAfter = "\x1bd";
const restore = "\x19";
const restoreOlder = "\x1by";
const family = "👩‍💻";

const theme = {
  fg: (color: string, text: string) => (text && color === "muted" ? "(" + text + ")" : text),
  inverse: (text: string) => "|" + text + "|",
};

function openEditor(text: string, field: Field): SearchEditor {
  const editor = new SearchEditor(new CutRing(), field);
  editor.open(text);
  return editor;
}

function editorWith(text: string, ...keys: string[]): SearchEditor {
  const editor = openEditor(text, "search");
  press(editor, ...keys);
  return editor;
}

function press(editor: SearchEditor, ...keys: string[]): void {
  for (const key of keys) {
    editor.handle(key);
  }
}

/** Opens a text with the caret at its bar. */
function editorAt(state: string, field: Field = "search"): SearchEditor {
  const [before = "", after = ""] = state.split("|");
  const editor = openEditor(before + after, field);
  press(editor, ...Array.from(new Intl.Segmenter().segment(after), () => left));
  return editor;
}

/** Reads the text back with a bar at the caret. */
function stateOf(editor: SearchEditor): string {
  const bar = { fg: (_color: string, text: string) => text, inverse: (text: string) => "|" + text };
  return editor.render(200, bar, "").trimEnd();
}

function draw(editor: SearchEditor, width: number): string {
  return stripVTControlCharacters(editor.render(width, theme, "Search plugins…"));
}

const caretModifiers = {
  Shift: "2",
  Alt: "3",
  "Shift+Alt": "4",
  "Ctrl+Shift": "6",
  "Ctrl+Alt": "7",
  "Ctrl+Shift+Alt": "8",
};

/** The sequences of one key with each modifier. */
function withModifiers(
  name: string,
  start: string,
  end: string,
  modifiers: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(modifiers).map(([held, code]) => [held + " and " + name, start + code + end]),
  );
}

/** What a key leaves in Source, where some keys do something else than in a search. */
function inSource(key: string, from: string, to: string): string {
  // Home and End with Ctrl and another modifier.
  if (/^Ctrl\+\S+ and /u.test(key)) {
    return from;
  }

  return /^(?:Ctrl\+)?Alt\+Delete$/u.test(key) ? from.slice(0, from.indexOf("|") + 1) : to;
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
    { input: "a paste", data: paste("a b"), text: "a b" },
    { input: "a paste with line endings at its end", data: paste("app\r\n\n\r"), text: "app" },
    { input: "an empty paste", data: paste(""), text: undefined },
    { input: "a paste of line endings", data: paste("\r\n\n"), text: undefined },
    { input: "a paste with a line ending in it", data: paste("a\nb"), text: undefined },
    { input: "a paste with a tab", data: paste("a\tb"), text: undefined },
    { input: "a paste with a bell", data: paste("a\x07b"), text: undefined },
    { input: "a paste with an escape code", data: paste("a\x1b[2Jb"), text: undefined },
    { input: "a paste with a C1 control", data: paste("a\u009b2Jb"), text: undefined },
    { input: "a paste with a paste in it", data: paste(paste("a")), text: undefined },
    { input: "a paste without its end", data: "\x1b[200~app", text: undefined },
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

describe("CutRing", () => {
  test("has nothing to restore at first", () => {
    // arrange
    const ring = new CutRing();

    // act
    const latest = ring.latest();

    // assert
    assert.equal(latest, undefined);
  });

  test("TUI-S92: joins the cuts of a chain in reading order", () => {
    // arrange
    const ring = new CutRing();

    // act
    ring.add("b", "before");
    ring.add("a", "before");
    ring.add("c", "after");

    // assert
    assert.equal(ring.latest(), "abc");
    assert.equal(ring.older(), "abc");
  });

  test("starts a new cut after the end of a chain", () => {
    // arrange
    const ring = new CutRing();

    // act
    ring.add("a", "after");
    ring.endChain();
    ring.add("b", "after");

    // assert
    assert.equal(ring.latest(), "b");
    assert.equal(ring.older(), "a");
    assert.equal(ring.older(), "b");
  });

  test("TUI-S94: keeps the ten latest cuts", () => {
    // arrange
    const ring = new CutRing();
    const cuts = Array.from({ length: 11 }, (_, index) => "cut " + String(index));

    // act
    for (const cut of cuts) {
      ring.add(cut, "after");
      ring.endChain();
    }

    // assert
    assert.equal(ring.latest(), "cut 10");
    assert.deepStrictEqual(
      Array.from({ length: 10 }, () => ring.older()),
      [...cuts.slice(1, 10).reverse(), "cut 10"],
    );
  });
});

describe("SearchEditor", () => {
  for (const { action, from, to, keys } of [
    {
      action: "moves back one character",
      from: "a東|c",
      to: "a|東c",
      keys: { Left: left, "Shift+Left": "\x1b[1;2D", "Ctrl+B": "\x02" },
    },
    {
      action: "moves forward one character",
      from: "a|東c",
      to: "a東|c",
      keys: { Right: right, "Shift+Right": "\x1b[1;2C", "Ctrl+F": "\x06" },
    },
    {
      action: "TUI-S96, TUI-S97, TUI-S98: moves to the start",
      from: "one t|wo",
      to: "|one two",
      keys: {
        "Ctrl+A": "\x01",
        "SS3 H": "\x1bOH",
        "CSI H": "\x1b[H",
        ...withModifiers("Home", "\x1b[1;", "H", caretModifiers),
        "CSI 1~": "\x1b[1~",
        ...withModifiers("CSI 1~", "\x1b[1;", "~", caretModifiers),
        "CSI 7~": "\x1b[7~",
        ...withModifiers("CSI 7~", "\x1b[7;", "~", caretModifiers),
      },
    },
    {
      action: "TUI-S96, TUI-S97, TUI-S98: moves to the end",
      from: "one t|wo",
      to: "one two|",
      keys: {
        "Ctrl+E": "\x05",
        "SS3 F": "\x1bOF",
        "CSI F": "\x1b[F",
        ...withModifiers("End", "\x1b[1;", "F", caretModifiers),
        "CSI 4~": "\x1b[4~",
        ...withModifiers("CSI 4~", "\x1b[4;", "~", caretModifiers),
        "CSI 8~": "\x1b[8~",
        ...withModifiers("CSI 8~", "\x1b[8;", "~", caretModifiers),
      },
    },
    {
      action: "TUI-S97: stays",
      from: "one t|wo",
      to: "one t|wo",
      keys: {
        "Ctrl+Home, CSI H": "\x1b[1;5H",
        "Ctrl+End, CSI F": "\x1b[1;5F",
        "Ctrl+Home, CSI 1~": "\x1b[1;5~",
        "Ctrl+End, CSI 4~": "\x1b[4;5~",
        "Ctrl+Home, CSI 7~": "\x1b[7;5~",
        "Ctrl+End, CSI 8~": "\x1b[8;5~",
      },
    },
    {
      action: "TUI-S93: moves back one word",
      from: "one/cafe\u0301, |x",
      to: "one/|cafe\u0301, x",
      keys: {
        "Ctrl+Left": "\x1b[1;5D",
        "Alt+Left": "\x1b[1;3D",
        "Ctrl+Alt+Left": "\x1b[1;7D",
        "Shift+Ctrl+Left": "\x1b[1;6D",
        "Alt+B": "\x1bb",
        "Alt+B, Kitty": "\x1b[98;3u",
      },
    },
    {
      action: "TUI-S93: moves forward one word",
      from: "one|/cafe\u0301, x",
      to: "one/cafe\u0301|, x",
      keys: {
        "Ctrl+Right": "\x1b[1;5C",
        "Alt+Right": "\x1b[1;3C",
        "Ctrl+Alt+Right": "\x1b[1;7C",
        "Shift+Ctrl+Right": "\x1b[1;6C",
        "Alt+F": "\x1bf",
        "Alt+F, Kitty": "\x1b[102;3u",
      },
    },
    {
      action: "deletes the character before the caret",
      from: "ae\u0301|b",
      to: "a|b",
      keys: { Backspace: backspace, "Shift+Backspace": "\x1b[127;2u" },
    },
    {
      action: "TUI-S98: deletes the character after the caret",
      from: "a|e\u0301b",
      to: "a|b",
      keys: {
        Delete: "\x1b[3~",
        "Shift+Delete": "\x1b[3;2~",
        "Ctrl+Delete": "\x1b[3;5~",
        "Alt+Delete": "\x1b[3;3~",
        "Ctrl+Alt+Delete": "\x1b[3;7~",
      },
    },
    {
      action: "TUI-S92: cuts back to a space",
      from: "go ~/a/東.c  |x",
      to: "go |x",
      keys: { "Ctrl+W": cutPath },
    },
    {
      action: "TUI-S93, TUI-S94: cuts back one word",
      from: "go ~/a/b.c  |x",
      to: "go ~/a/b.|x",
      keys: {
        "Alt+Backspace": "\x1b\x7f",
        "Ctrl+Backspace": "\x1b[127;5u",
        "Ctrl+Alt+Backspace": "\x1b[127;7u",
      },
    },
    {
      action: "TUI-S93: cuts forward one word",
      from: "go| ~/a/b",
      to: "go|/b",
      keys: { "Alt+D": cutWordAfter, "Alt+D, Kitty": "\x1b[100;3u" },
    },
    {
      action: "TUI-S92: cuts to the start",
      from: "one t|wo",
      to: "|wo",
      keys: { "Ctrl+U": cutToStart },
    },
    {
      action: "TUI-S92: cuts to the end",
      from: "one t|wo",
      to: "one t|",
      keys: { "Ctrl+K": cutToEnd },
    },
  ]) {
    for (const [name, key] of Object.entries(keys)) {
      test(action + " on " + name, () => {
        // arrange
        const editor = editorAt(from);

        // act
        editor.handle(key);

        // assert
        assert.equal(stateOf(editor), to);
      });

      test(action + " or follows TUI-S93, TUI-S97 and TUI-S98 in Source on " + name, () => {
        // arrange
        const editor = editorAt(from, "source");

        // act
        editor.handle(key);

        // assert
        assert.equal(stateOf(editor), inSource(name, from, to));
      });
    }
  }

  for (const { title, from, keys, to } of [
    {
      title: "TUI-S92: restores two cuts back as one text",
      from: "one two three|",
      keys: [cutPath, cutPath, restore],
      to: "one two three|",
    },
    {
      title: "TUI-S92: restores two cuts forward as one text",
      from: "|one two three",
      keys: [cutWordAfter, cutWordAfter, restore],
      to: "one two| three",
    },
    {
      title: "TUI-S92: restores cuts in opposite directions in reading order",
      from: "one two| three",
      keys: [cutPath, cutToEnd, restore],
      to: "one two three|",
    },
    {
      title: "ends a chain of cuts at a caret movement",
      from: "one two|",
      keys: [cutPath, left, right, cutPath, restore],
      to: "one |",
    },
    {
      title: "ends a chain of cuts at an empty cut",
      from: "one two|",
      keys: [cutPath, cutToEnd, cutPath, restore],
      to: "one |",
    },
    {
      title: "ends a chain of cuts at a key of no field",
      from: "one two|",
      keys: [cutPath, "\x1b[A", cutPath, restore],
      to: "one |",
    },
    {
      title: "ends a chain of cuts at a refused paste",
      from: "one two|",
      keys: [cutPath, paste("a\x07"), cutPath, restore],
      to: "one |",
    },
    {
      title: "keeps an earlier cut through an empty one",
      from: "one|",
      keys: [cutToStart, cutToStart, restore],
      to: "one|",
    },
    { title: "restores nothing without a cut", from: "a|b", keys: [restore], to: "a|b" },
    {
      title: "restores the latest cut again at the caret",
      from: "ab|c",
      keys: [cutToStart, restore, restore],
      to: "abab|c",
    },
    {
      title: "TUI-S94: replaces only the text it restored last",
      from: "one|",
      keys: [cutToStart, "t", "w", "o", cutToStart, "a", "b", left, restore, restore, restoreOlder],
      to: "atwoone|b",
    },
    {
      title: "TUI-S94: starts again at the latest cut after the oldest",
      from: "one|",
      keys: [cutToStart, "t", "w", "o", cutToStart, restore, restoreOlder, restoreOlder],
      to: "two|",
    },
    {
      title: "TUI-S94: restores the latest cut after an older one",
      from: "one|",
      keys: [cutToStart, "2", cutToStart, restore, restoreOlder, " ", restore, restoreOlder],
      to: "one one|",
    },
    {
      title: "TUI-S94: replaces a restored mark that joined its neighbor",
      from: "\u0301|",
      keys: [cutToStart, "b", cutToStart, "e", restore, restoreOlder, restoreOlder],
      to: "eb|",
    },
    {
      title: "TUI-S94: replaces nothing after another key",
      from: "one|",
      keys: [cutToStart, "2", cutToStart, restore, left, right, restoreOlder],
      to: "2|",
    },
    {
      title: "TUI-S94: replaces nothing after a cut",
      from: "one|",
      keys: [cutToStart, "2", cutToStart, restore, cutToStart, restoreOlder],
      to: "|",
    },
    {
      title: "replaces nothing when nothing was restored",
      from: "a|b",
      keys: [restore, restoreOlder],
      to: "a|b",
    },
    {
      title: "joins a lone mark to the letter before the caret",
      from: "e|x",
      keys: ["\u0301", left],
      to: "|e\u0301x",
    },
    {
      title: "takes a lone mark in an empty field for one character",
      from: "|",
      keys: ["\u0301", left, right, backspace],
      to: "|",
    },
    {
      title: "TUI-S111: pastes at the caret without the line ending",
      from: "a|d",
      keys: [paste("b c\r\n")],
      to: "ab c|d",
    },
    {
      title: "TUI-S111: ignores a paste of line endings",
      from: "a|d",
      keys: [paste("\r\n")],
      to: "a|d",
    },
    {
      title: "TUI-S111: ignores a paste with an escape code",
      from: "a|d",
      keys: [paste("b\x1b]52;c;YQ==\x07")],
      to: "a|d",
    },
  ]) {
    test(title, () => {
      // arrange
      const editor = editorAt(from);

      // act
      press(editor, ...keys);

      // assert
      assert.equal(stateOf(editor), to);
      assert.equal(editor.text, to.replace("|", ""));
    });
  }

  for (const [name, key] of Object.entries({
    "Alt+Delete": "\x1b[3;3~",
    "Shift+Alt+Delete": "\x1b[3;4~",
    "Ctrl+Alt+Delete": "\x1b[3;7~",
  })) {
    test("TUI-S98: a source gives back what " + name + " cut to its end", () => {
      // arrange
      const editor = editorAt("one| two", "source");

      // act
      press(editor, key, restore);

      // assert
      assert.equal(stateOf(editor), "one two|");
    });
  }

  for (const { title, text, expected } of [
    { title: "100,000 characters", text: "a".repeat(100_000), expected: "a".repeat(100_000) },
    { title: "nothing", text: "", expected: "" },
    { title: "a lone line ending", text: "\n", expected: "" },
    { title: "a line ending at its end", text: "a\r\n", expected: "a" },
    { title: "a line ending in it", text: "a\nb", expected: "" },
  ]) {
    test("TUI-S111: a source takes a paste of " + title + " as any field does", () => {
      // arrange
      const editor = openEditor("", "source");

      // act
      editor.handle(paste(text));

      // assert
      assert.equal(editor.text, expected);
    });
  }

  for (const { title, text } of [
    { title: "a letter with a mark", text: "e\u0301" },
    { title: "a flag", text: "\u{1f1ee}\u{1f1f9}" },
    { title: "a person at a computer", text: family },
  ]) {
    test("TUI-S86: in a source, " + title + " is one step and one deletion", () => {
      // arrange
      const moved = editorAt("a|" + text + "b", "source");
      const deleted = editorAt("a|" + text + "b", "source");

      // act
      moved.handle(right);
      deleted.handle("\x1b[3~");

      // assert
      assert.equal(stateOf(moved), "a" + text + "|b");
      assert.equal(stateOf(deleted), "a|b");
    });
  }

  test("TUI-S96: moving to the end keeps a chain of cuts unless the caret moves", () => {
    // arrange
    const still = editorWith("one two three", cutPath);
    const moved = editorWith("one two three", cutPath, left);

    // act
    for (const editor of [still, moved]) {
      editor.moveToEnd();
      press(editor, cutPath, restore);
    }

    // assert
    assert.deepStrictEqual([still.text, moved.text], ["one two three", "one two "]);
  });

  test("ends a chain of cuts and a restored text when the field opens again", () => {
    // arrange
    const editor = editorWith("one", cutToStart);

    // act
    editor.open("two");
    press(editor, cutToStart, restore);
    editor.open("three");
    press(editor, restoreOlder);

    // assert
    assert.equal(editor.text, "three");
    press(editor, cutToStart, restore, restoreOlder, restoreOlder);
    assert.equal(editor.text, "one");
  });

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

  for (const { answer, keys } of [
    {
      answer: true,
      keys: ["b", left, right, backspace, paste("x"), cutToStart, cutToStart, restore],
    },
    { answer: true, keys: [restoreOlder, left, restoreOlder] },
    { answer: false, keys: ["\t", "\x1b[A", "\r", paste("\x07"), paste("\r\n")] },
  ]) {
    test((answer ? "takes " : "leaves ") + JSON.stringify(keys), () => {
      // arrange
      const editor = editorWith("");

      // act
      const handled = keys.map((key) => editor.handle(key));

      // assert
      assert.deepStrictEqual(
        handled,
        keys.map(() => answer),
      );
    });
  }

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
      title: "the caret after a paste of 200 wide characters",
      editor: editorWith("", paste("東".repeat(200))),
      width: 7,
      drawn: "…東東| |",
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
