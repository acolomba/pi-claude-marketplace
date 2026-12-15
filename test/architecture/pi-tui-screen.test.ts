/** @fileoverview Pins the screen model that the terminal driver reads the current screen through. */

import assert from "node:assert/strict";
import { test } from "node:test";

import { TuiScreen } from "../../features/lib/tui-screen.ts";

async function terminalScreen(output: string, rows: number, columns: number): Promise<string[]> {
  const terminal = new TuiScreen(columns, rows);
  try {
    await terminal.write(output);
    return terminal.lines();
  } finally {
    await terminal.dispose();
  }
}

test("replays plain lines from the top of the screen", async () => {
  // arrange
  const output = "first\r\nsecond";

  // act
  const screen = await terminalScreen(output, 3, 10);

  // assert
  assert.deepStrictEqual(screen, ["first", "second", ""]);
});

test("reads a row a differential redraw rewrote as its last value", async () => {
  // arrange
  const output = "status: old\r\nprompt\r\n\u001b[2A\r\u001b[2Kstatus: new\u001b[2B\r";

  // act
  const screen = await terminalScreen(output, 4, 20);

  // assert
  assert.deepStrictEqual(screen, ["status: new", "prompt", "", ""]);
});

test("replays absolute positioning with an erased line", async () => {
  // arrange
  const output = "keep\r\nstale text\u001b[2;1H\u001b[2K fresh\u001b[3;5Hx\u001b[1;3fY";

  // act
  const screen = await terminalScreen(output, 3, 12);

  // assert
  assert.deepStrictEqual(screen, ["keYp", " fresh", "    x"]);
});

test("moves the cursor forward, back, and to a column", async () => {
  // arrange
  const output = "abcdef\u001b[3DX\u001b[2CY\u001b[1GZ";

  // act
  const screen = await terminalScreen(output, 1, 10);

  // assert
  assert.deepStrictEqual(screen, ["ZbcXefY"]);
});

test("scrolls up when a line feed reaches past the bottom row", async () => {
  // arrange
  const output = "one\r\ntwo\r\nthree\r\nfour";

  // act
  const screen = await terminalScreen(output, 3, 10);

  // assert
  assert.deepStrictEqual(screen, ["two", "three", "four"]);
});

test("wraps a character past the right edge onto the next row", async () => {
  // arrange
  const output = "abcdefgh\r\nnext";

  // act
  const screen = await terminalScreen(output, 3, 4);

  // assert
  assert.deepStrictEqual(screen, ["abcd", "efgh", "next"]);
});

test("erases the display below, above, and whole", async () => {
  // arrange
  const below = "aaa\r\nbbb\r\nccc\u001b[2;2H\u001b[J";
  const above = "aaa\r\nbbb\r\nccc\u001b[2;2H\u001b[1J";
  const whole = "aaa\r\nbbb\u001b[2J\u001b[Hz";

  // act
  const screens = await Promise.all(
    [below, above, whole].map((output) => terminalScreen(output, 3, 5)),
  );

  // assert
  assert.deepStrictEqual(screens, [
    ["aaa", "b", ""],
    ["", "  b", "ccc"],
    ["z", "", ""],
  ]);
});

test("keeps the screen on an erase of the scrollback alone", async () => {
  // arrange
  const output = "aaa\r\nbbb\u001b[3J";

  // act
  const screen = await terminalScreen(output, 2, 5);

  // assert
  assert.deepStrictEqual(screen, ["aaa", "bbb"]);
});

test("interprets C1 control sequences", async () => {
  // arrange
  const output = "a\u0080b\u009bc\u009fd";

  // act
  const screen = await terminalScreen(output, 1, 8);

  // assert
  assert.deepStrictEqual(screen, ["ab"]);
});

test("erases a line from its start to the cursor", async () => {
  // arrange
  const output = "abcdef\u001b[1;3H\u001b[1K";

  // act
  const screen = await terminalScreen(output, 1, 8);

  // assert
  assert.deepStrictEqual(screen, ["   def"]);
});

test("drops color, hyperlink, synchronized-output, and mode sequences", async () => {
  // arrange
  const output =
    "\u001b[?2026h\u001b[?25l\u001b[1;32mgreen\u001b[0m \u001b]8;;https://example.test\u0007link\u001b]8;;\u0007" +
    "\u001b_Gdata\u001b\\\u001b=\u001b[?2026l";

  // act
  const screen = await terminalScreen(output, 1, 20);

  // assert
  assert.deepStrictEqual(screen, ["green link"]);
});

test("gives a box-drawing border and a non-ASCII glyph one column each", async () => {
  // arrange
  const output = "╭──╮\r\n│✓ │\r\n╰──╯x";

  // act
  const screen = await terminalScreen(output, 3, 6);

  // assert
  assert.deepStrictEqual(screen, ["╭──╮", "│✓ │", "╰──╯x"]);
});

test("removes the trailing spaces of each row", async () => {
  // arrange
  const output = "text   \r\n    \r\n  indented  ";

  // act
  const screen = await terminalScreen(output, 3, 14);

  // assert
  assert.deepStrictEqual(screen, ["text", "", "  indented"]);
});

test("keeps wide and combining characters aligned when output arrives in chunks", async () => {
  // arrange
  const terminal = new TuiScreen(8, 2);
  try {
    // act
    await terminal.write("界e");
    await terminal.write("\u0301\u001b[");
    await terminal.write("5GX");

    // assert
    assert.deepStrictEqual(terminal.lines(), ["界é X", ""]);
    assert.deepStrictEqual((await terminal.snapshot()).cursor, { column: 5, row: 0 });
  } finally {
    await terminal.dispose();
  }
});

test("reads only the active screen and restores the normal screen after an alternate screen", async () => {
  // arrange
  const terminal = new TuiScreen(12, 2);
  try {
    // act
    await terminal.write("normal\u001b[?1049h\u001b[Hpicker");
    const alternate = terminal.lines();
    await terminal.write("\u001b[?1049l");

    // assert
    assert.deepStrictEqual(alternate, ["picker", ""]);
    assert.deepStrictEqual(terminal.lines(), ["normal", ""]);
  } finally {
    await terminal.dispose();
  }
});

test("records resize and input in order without rendering input as output", async () => {
  // arrange
  const terminal = new TuiScreen(8, 2);
  try {
    // act
    const written = terminal.write("before");
    terminal.recordInput("secret input");
    await written;
    await terminal.resize(4, 3);
    await terminal.write("\u001b[2J\u001b[Hnow");
    const snapshot = await terminal.snapshot();

    // assert
    assert.deepStrictEqual(snapshot, {
      columns: 4,
      rows: 3,
      lines: ["now", "", ""],
      cursor: { column: 3, row: 0 },
      events: [
        { kind: "resize", columns: 8, rows: 2 },
        { kind: "output", text: "before" },
        { kind: "input", text: "secret input" },
        { kind: "resize", columns: 4, rows: 3 },
        { kind: "output", text: "\u001b[2J\u001b[Hnow" },
      ],
    });
  } finally {
    await terminal.dispose();
  }
});

test("rejects an invalid resize without changing the screen", async () => {
  // arrange
  const terminal = new TuiScreen(8, 2);
  try {
    await terminal.write("keep");
    const before = await terminal.snapshot();

    // act
    assert.throws(() => terminal.resize(0, 24), RangeError);

    // assert
    assert.deepStrictEqual(await terminal.snapshot(), before);
  } finally {
    await terminal.dispose();
  }
});
