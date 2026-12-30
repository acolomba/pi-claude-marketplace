/** @fileoverview Exercises the browser driver when Pi redraws the terminal in stages. */

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { finishRefresh } from "../../features/lib/picker-inspection.ts";
import {
  checkSourceSecret,
  isControlRow,
  isWorkRow,
  messageText,
  openPicker,
  pickerBoxes,
  pickerControls,
  pickerHints,
  pickerPaste,
  pickerRange,
  type PickerTerminal,
  pickerText,
  pointerCell,
  pointerReport,
  pressFieldKey,
  pressPickerKey,
  removalChoice,
  scrollbar,
  scrollbarCell,
  searchField,
  sendWhileWorking,
  typePickerText,
  waitForInspectionCompletion,
  waitForPickerSettlement,
  withoutFreeBox,
} from "../../features/lib/plugin-picker.ts";

// Pi brackets each redraw with the terminal's synchronized output sequences.
const BEGIN = "\x1b[?2026h";
const END = "\x1b[?2026l";
const EDITOR = ["", "Pi", "", "────────────", "", "────────────", "project"];
const BROWSER = ["", "  Plugins  Browse", "", "  ❯ app", "", "", "  Esc close"];
const BUSY = ["", "  Plugins  Browse", "", "  Working…", "", "", "  Esc back"];
const DETAILS = ["", "  Plugins  Browse", "", "  ‹ app", "", "", "  Esc back"];
const REMOVAL = [
  "",
  "  Plugins  Installed",
  "",
  "    Cancel    Uninstall",
  "",
  "",
  "Tab/←→ choose · Esc back",
];

interface Redraw {
  readonly lines: readonly string[];
  readonly output?: string;
}

function createFakeTerminal(
  initial: readonly string[],
  redraws: Redraw[],
  buttons = "   \x1b[7m Cancel \x1b[0m   Uninstall ",
) {
  let lines = initial;
  let output = BEGIN + END;
  const inputs: string[] = [];
  const terminal = {
    inputs,
    markOutput: () => output.length,
    screenLines: () => lines,
    snapshot: () =>
      Promise.resolve({
        columns: 60,
        rows: 20,
        cursor: { column: 0, row: 0 },
        lines,
        events: [
          { kind: "resize" as const, columns: 60, rows: 20 },
          { kind: "output" as const, text: buttons },
        ],
      }),
    typeText(text: string) {
      inputs.push(text);
    },
    waitForScreen(
      condition: (lines: readonly string[], output: string) => boolean,
      timeoutMs: number,
      description: string,
    ) {
      if (condition(lines, output)) {
        return Promise.resolve();
      }

      for (const redraw of redraws) {
        lines = redraw.lines;
        output += redraw.output ?? BEGIN + END;
        if (condition(lines, output)) {
          return Promise.resolve();
        }
      }

      return Promise.reject(
        new Error(description + " timed out after " + String(timeoutMs) + " ms"),
      );
    },
    waitForQuiet() {
      const frame = redraws.shift();
      if (frame) {
        lines = frame.lines;
        output += frame.output ?? BEGIN + END;
      }

      return Promise.resolve();
    },
  };
  return terminal satisfies PickerTerminal;
}

describe("pickerControls", () => {
  test("lists the controls above the field as they are drawn", () => {
    // arrange
    const lines = [
      "  Plugins  Browse",
      "    Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A",
      "    Filters (2) ^F   Bootstrap ^B",
      "    Clear messages ^L",
      "  ❯ ⌕ Filters ^F",
      "    ○ Filters (available)  @tools  [project]",
    ];

    // act
    const controls = pickerControls(lines);

    // assert
    assert.deepStrictEqual(controls, [
      "Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A",
      "Filters (2) ^F   Bootstrap ^B",
      "Clear messages ^L",
    ]);
  });
});

describe("isControlRow", () => {
  for (const line of [
    "    Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F",
    "  ❯ Scope ^S: ( ) All  (x) Project  ( ) User   Actions ^A",
    "    Filters ^F",
    "  ❯ Filters (12) ^F",
    "    ⌕ Search plugins…",
    "  ❯ ⌕ lint",
    "    Bootstrap ^B",
    "  ❯ Bootstrap ^B",
    "    Add marketplace ^N   Bootstrap ^B",
    "    Add marketplace ^N   Actions ^A   Bootstrap ^B",
    "  ❯ Add marketplace ^N",
  ]) {
    test("recognizes the control row " + JSON.stringify(line), () => {
      // act
      const control = isControlRow(line);

      // assert
      assert.strictEqual(control, true);
    });
  }

  for (const line of [
    "    ○ Filters (available)  @tools  [project]",
    "  ❯ Filters  [project]  ./tools",
    "    Scope  [user]  ./tools",
    "          Scope ^S: (x) All",
    "          Filters ^F",
    "          Bootstrap ^B",
    "  ❯ Bootstrap",
    "          Add marketplace ^N",
    "  ❯ Add marketplace",
    "          ⌕ Search plugins…",
    "  ‹ tools [project]",
    "",
  ]) {
    test("keeps the content row " + JSON.stringify(line), () => {
      // act
      const control = isControlRow(line);

      // assert
      assert.strictEqual(control, false);
    });
  }
});

describe("isWorkRow", () => {
  // These operations cannot be canceled, so their rows end after the text.
  const rows = [
    "Resetting Project scope…",
    "Still resetting Project scope. Wait for it to finish.",
    "Importing from Claude Code…",
    "Still importing from Claude Code. Wait for it to finish.",
    "Updating app…",
    "Updating lib@tools: 1 of 3 done",
    "Still updating app. Wait for it to finish.",
    "Reinstalling a-long-na…",
    "Still reinstalling app. Wait for it to finish.",
    "Pruning unused dependencies…",
    "Still pruning unused dependencies. Wait for it to finish.",
    "Adding claude-plugins-official…",
    "Still adding claude-plugins-official. Wait for it to finish.",
  ];
  for (const row of [
    ...rows.flatMap((text) => ["  " + text, "  " + text + "    "]),
    "  Working…",
    "  Checking configuration…",
    "  Installing app…",
    "  Uninstalling a-long-na…",
    "  Fetching app…",
    "  Fetching app…   Cancel ^X",
    "  Fetching two@gits: 1 of 3 done   Cancel ^X",
    "  Canceling…",
    "  Still fetching. Wait for it to finish.   Cancel ^X",
    "  Installing two@gits: 1 of 3 done   Cancel ^X",
    "  Installing two@gits: 1 of 3 done   Cancel ^X    ",
    "  Installing three@gits: 2 of 3 done",
    "  Installing three@gits: 2 of 3 done    ",
    "  Still installing. Wait for it to finish.   Cancel ^X",
    "  Still installing. Wait for it to finish.   Cancel ^X    ",
    "  Still enabling app. Wait for it to finish.",
    "  Still disabling a-lo…. Wait for it to finish.",
  ]) {
    test("knows " + JSON.stringify(row), () => {
      assert.equal(isWorkRow(row), true);
    });
  }

  for (const row of [
    ...rows.flatMap((text) => ["    " + text, "  ⊘ " + text, "  " + text + "   Cancel ^X"]),
    "",
    "      Installing app…",
    "  ✓ Installed app.",
    "    Installing app…",
    "  Installing app",
    "  ⊘ Still installing app.",
    "  Installed app…",
    "  Installing app…   Cancel ^X",
    "      Installing two@gits: 1 of 3 done   Cancel ^X",
    "      Installing three@gits: 2 of 3 done",
    "      Still installing. Wait for it to finish.   Cancel ^X",
    "  Installing two@gits: 1 of done",
    "  Fetched app.   Cancel ^X",
    "  ⊘ Fetch canceled: 1 fetched, 1 canceled.",
  ]) {
    test("is false for " + (row || "an empty row"), () => {
      assert.equal(isWorkRow(row), false);
    });
  }
});

describe("withoutFreeBox", () => {
  for (const [title, row, expected] of [
    ["a free box", "    [ ] ○ app (available)", "    ○ app (available)"],
    ["a free box after the marker", "  ❯ [ ] ◌ app (remote)", "  ❯ ◌ app (remote)"],
    [
      "the columns of a row without a box",
      "        ⊘ app (unavailable)",
      "    ⊘ app (unavailable)",
    ],
    ["those columns after the marker", "  ❯     ● app (installed)", "  ❯ ● app (installed)"],
    ["one box before a name that looks like one", "    [ ] ○ [ ] ○ app", "    ○ [ ] ○ app"],
  ] as const) {
    test("takes out " + title, () => {
      // act
      const line = withoutFreeBox(row);

      // assert
      assert.equal(line, expected);
    });
  }

  for (const row of [
    "    [x] ○ app (available)",
    "  ❯ [x] ○ app (available)",
    "    ○ app (available)",
    "    ○ [ ] ○ app",
    "    [ ] Available",
    "  ❯ [ ] tools [project]",
    "    [ ] Partial (omit unsupported components)",
    "  ⊘ Nothing installed.",
    "      ○ a description",
  ]) {
    test("leaves " + JSON.stringify(row), () => {
      // act
      const line = withoutFreeBox(row);

      // assert
      assert.equal(line, row);
    });
  }
});

describe("pickerBoxes", () => {
  test("gives the plugin rows of a list with every box and marker", () => {
    // arrange
    const rows = [
      "    [ ] ○ app (available)  @tools   ",
      "        A description",
      "  ❯ [x] ⊖ lib (partially-available)",
      "        ⊘ old (unavailable)",
      "    [ ] Available",
      "    ○ lint (available)",
    ];

    // act
    const boxes = pickerBoxes([...BROWSER.slice(0, 3), ...rows, ...BROWSER.slice(-2)]);

    // assert
    assert.deepEqual(boxes, [
      "  [ ] ○ app (available)  @tools",
      "❯ [x] ⊖ lib (partially-available)",
      "      ⊘ old (unavailable)",
    ]);
  });
});

describe("sendWhileWorking", () => {
  const busy = (page: string, row = "  Installing app…") => [
    ...BUSY.slice(0, 2),
    page,
    row,
    ...BUSY.slice(4),
  ];

  test("waits until a row shows what the input did", async () => {
    // arrange
    const terminal = createFakeTerminal(busy("  ‹ app"), [
      { lines: busy("  ‹ Info") },
      { lines: busy("  ‹ lib", "  Still installing app. Wait for it to finish.") },
    ]);

    // act
    await sendWhileWorking(terminal, "\r", "‹ lib");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["\r"]);
    assert.equal(terminal.screenLines()[2], "  ‹ lib");
  });

  for (const { title, frame, output } of [
    { title: "the operation ended", frame: busy("  ‹ lib", "  ✓ Installed app."), output: "" },
    { title: "a read took its row", frame: busy("  ‹ lib"), output: "  Working…" },
  ]) {
    test("rejects a frame when " + title, async () => {
      // arrange
      const redraw = { lines: frame, output: BEGIN + output + END };
      const terminal = createFakeTerminal(busy("  ‹ app"), [redraw]);

      // act & assert
      await assert.rejects(sendWhileWorking(terminal, "\r", "‹ lib"), assert.AssertionError);
    });
  }
});

describe("openPicker", () => {
  test("requires a new frame even if a browser is already visible", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, []);

    // act & assert
    await assert.rejects(openPicker(terminal, "/claude:plugin"), {
      name: "Error",
      message: "plugin browser opening timed out after 20000 ms",
    });
  });

  test("waits through an editor echo and a busy browser", async () => {
    // arrange
    const terminal = createFakeTerminal(EDITOR, [
      { lines: [...EDITOR, "/claude:plugin browse"] },
      { lines: ["", "  Plugins  Browse", "", "  ❯ app", "", "", ""] },
      { lines: BUSY },
      { lines: BROWSER },
    ]);

    // act
    await openPicker(terminal, "/claude:plugin browse");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["/claude:plugin browse\r"]);
    assert.deepStrictEqual(terminal.screenLines(), BROWSER);
  });

  test("accepts a plugin description that matches the progress message", async () => {
    // arrange
    const catalog = [
      "",
      "  Plugins  Browse",
      "",
      "  ❯ app",
      "  Working…",
      "",
      "1 of 1",
      "",
      "  Esc close",
    ];
    const terminal = createFakeTerminal(EDITOR, [{ lines: catalog }]);

    // act
    await openPicker(terminal, "/claude:plugin");

    // assert
    assert.deepStrictEqual(terminal.screenLines(), catalog);
  });

  test("times out if the command never opens the browser", async () => {
    // arrange
    const terminal = createFakeTerminal(EDITOR, [{ lines: EDITOR }]);

    // act & assert
    await assert.rejects(openPicker(terminal, "/claude:plugin"), {
      name: "Error",
      message: "plugin browser opening timed out after 20000 ms",
    });
  });
});

describe("pressPickerKey", () => {
  for (const [key, input] of [
    ["Tab", "\t"],
    ["Shift+Tab", "\x1b[Z"],
  ] as const) {
    test(key + " sends one key and waits for the focus redraw", async () => {
      // arrange
      const terminal = createFakeTerminal(REMOVAL, [
        { lines: REMOVAL, output: BEGIN },
        { lines: REMOVAL, output: END },
      ]);

      // act
      await pressPickerKey(terminal, key);

      // assert
      assert.deepStrictEqual(terminal.inputs, [input]);
      assert.strictEqual(terminal.markOutput(), 2 * (BEGIN + END).length);
    });
  }

  test("retains a quiet removal prompt but requires a new frame after Enter", async () => {
    // arrange
    const terminal = createFakeTerminal(REMOVAL, []);

    // act
    await pressPickerKey(terminal, "Left");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["\x1b[D"]);
    assert.deepStrictEqual(terminal.screenLines(), REMOVAL);
    await assert.rejects(pressPickerKey(terminal, "Enter"), /timed out/);
  });

  test("checks the actual marker when a fixed direction causes no repaint", async () => {
    // arrange
    const terminal = createFakeTerminal(REMOVAL, [], "    Cancel  ❯ Uninstall ");

    // act
    await pressPickerKey(terminal, "Right", "marker");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["\x1b[C"]);
    await assert.rejects(pressPickerKey(terminal, "Left", "marker"), {
      name: "AssertionError",
      actual: "Uninstall",
      expected: "Cancel",
    });
  });

  test("rejects a stale Cancel selection after Right", async () => {
    // arrange
    const terminal = createFakeTerminal(REMOVAL, []);

    // act & assert
    await assert.rejects(pressPickerKey(terminal, "Right"), {
      name: "AssertionError",
      actual: "Cancel",
      expected: "Uninstall",
    });
  });

  for (const { key, body, hint } of [
    { key: "Right", body: "Cancel    Uninstall", hint: "Tab/←→ choose · Enter select · Esc back" },
    { key: "Enter", body: "No plugins installed.", hint: "← → tabs · Esc close" },
  ]) {
    test("accepts a fresh redraw with the same text on " + key + " at " + body, async () => {
      // arrange
      const lines = ["", "  Plugins  Browse", "", body, "", "", hint];
      const terminal = createFakeTerminal(lines, [{ lines }]);

      // act
      await pressPickerKey(terminal, key);

      // assert
      assert.deepStrictEqual(terminal.screenLines(), lines);
      assert.strictEqual(terminal.markOutput(), 2 * (BEGIN + END).length);
    });
  }

  test("waits for a changed browser after a repeated or incomplete redraw", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, [
      { lines: BROWSER },
      { lines: ["", "  Plugins  Browse", "", "  ‹ app", "", "", "  Esc close"], output: BEGIN },
      { lines: BUSY, output: END },
      { lines: DETAILS },
    ]);

    // act
    await pressPickerKey(terminal, "Enter");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["\r"]);
    assert.deepStrictEqual(terminal.screenLines(), DETAILS);
  });

  test("waits for the editor when Escape closes the browser", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, [{ lines: [""] }, { lines: EDITOR }]);

    // act
    await pressPickerKey(terminal, "Escape");

    // assert
    assert.deepStrictEqual(terminal.screenLines(), EDITOR);
  });
});

test("pickerText decodes each escape of a scenario text", () => {
  // act
  const text = pickerText("\\u201capp\\u201d 1\\u20132");

  // assert
  assert.equal(text, "\u201capp\u201d 1\u20132");
});

test("pickerPaste keeps the line ending inside the marks of the paste", () => {
  // act
  const paste = pickerPaste("app\r\n");

  // assert
  assert.equal(paste, "\x1b[200~app\r\n\x1b[201~");
});

describe("typePickerText", () => {
  test("sends the whole text in one write", async () => {
    // arrange
    const typed = ["", "  Plugins  Browse", "", "  ❯ ⌕ app", "", "", "  Esc clear"];
    const terminal = createFakeTerminal(BROWSER, [{ lines: typed }]);

    // act
    await typePickerText(terminal, "app");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["app"]);
    assert.deepStrictEqual(terminal.screenLines(), typed);
  });

  test("rejects text that changes nothing", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, [{ lines: BROWSER }]);

    // act
    const typing = typePickerText(terminal, "app");

    // assert
    await assert.rejects(typing, /after typing "app" timed out/u);
  });
});

describe("pressFieldKey", () => {
  test("accepts a caret movement that changes no text", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, [{ lines: BROWSER }]);

    // act
    await pressFieldKey(terminal, "Left");

    // assert
    assert.deepStrictEqual(terminal.inputs, ["\x1b[D"]);
  });

  test("rejects a key that closes the browser", async () => {
    // arrange
    const terminal = createFakeTerminal(BROWSER, [{ lines: EDITOR }]);

    // act
    const pressing = pressFieldKey(terminal, "Escape");

    // assert
    await assert.rejects(pressing, /expected the open browser after Escape/u);
  });
});

test("pickerHints reads the last two rows", () => {
  // arrange
  const terminal = createFakeTerminal(BROWSER, []);

  // act
  const hints = pickerHints(terminal);

  // assert
  assert.deepStrictEqual(hints, ["", "Esc close"]);
});

function frame(...lines: string[]) {
  return [
    { kind: "resize" as const, columns: 30, rows: 5 },
    { kind: "output" as const, text: lines.join("\r\n") },
  ];
}

describe("searchField", () => {
  for (const { title, line, field } of [
    {
      title: "the caret in wide text",
      line: "  ❯ ⌕ 東\x1b[7m京\x1b[0m都",
      field: { focused: true, text: "東|京都" },
    },
    {
      title: "the caret after the text",
      line: "  ❯ ⌕ app\x1b[7m \x1b[0m",
      field: { focused: true, text: "app|" },
    },
    { title: "a committed search", line: "    ⌕ app", field: { focused: false, text: "app" } },
    { title: "no field", line: "    app", field: undefined },
  ]) {
    test("reads " + title, async () => {
      // act
      const read = await searchField(frame("", line));

      // assert
      assert.deepStrictEqual(read, field);
    });
  }

  test("rejects two fields", async () => {
    // act
    const read = searchField(frame("    ⌕ a", "    ⌕ b"));

    // assert
    await assert.rejects(read, /at most one search field/u);
  });
});

describe("scrollbar", () => {
  for (const { title, column, glyphs } of [
    { title: "reads the glyphs four columns from the right", column: 26, glyphs: "↑┃│↓" },
    { title: "ignores the same glyphs one column to the left", column: 25, glyphs: "" },
  ]) {
    test(title, async () => {
      // arrange
      const rows = Array.from("↑┃│↓").map((glyph) => " ".repeat(column) + glyph);

      // act
      const read = await scrollbar(frame(...rows));

      // assert
      assert.equal(read, glyphs);
    });
  }
});

describe("pointerCell", () => {
  test("counts the columns of wide characters before the text", () => {
    // act
    const cell = pointerCell(["", "  漢字 lint"], "lint");

    // assert
    assert.deepStrictEqual(cell, { x: 7, y: 1 });
  });

  test("finds a button of the removal question on its own row", () => {
    // arrange
    const lines = [
      "  ‹ Uninstall app?",
      "",
      "  Cancel removes nothing.",
      "    Cancel    Uninstall",
    ];

    // act
    const cells = ["Cancel", "Uninstall"].map((text) => pointerCell(lines, text));

    // assert
    assert.deepStrictEqual(cells, [
      { x: 4, y: 3 },
      { x: 14, y: 3 },
    ]);
  });

  for (const { title, lines } of [
    { title: "is missing", lines: ["app"] },
    { title: "stands on two rows", lines: ["lint", "lint"] },
    { title: "stands twice on a row", lines: ["lint lint"] },
  ]) {
    test("rejects a text that " + title, () => {
      // act and assert
      assert.throws(() => pointerCell(lines, "lint"), /expected lint once/u);
    });
  }
});

describe("scrollbarCell", () => {
  const lines = [
    "  Plugins",
    ...["↑", "│", "┃", "│", "│", "↓"].map((glyph) => "  app " + glyph),
    "",
  ];

  for (const { part, y } of [
    { part: "↑", y: 1 },
    { part: "start", y: 2 },
    { part: "thumb", y: 3 },
    { part: "middle", y: 4 },
    { part: "end", y: 5 },
    { part: "↓", y: 6 },
  ]) {
    test("finds the part " + part, () => {
      // act
      const cell = scrollbarCell(lines, 10, part);

      // assert
      assert.deepStrictEqual(cell, { x: 6, y });
    });
  }

  test("rejects a part of a page without a scrollbar", () => {
    // act and assert
    assert.throws(() => scrollbarCell(["  Plugins"], 10, "thumb"), /scrollbar part thumb/u);
  });
});

test("pointerReport counts cells from one and ends a press with a small letter", () => {
  // arrange
  const cell = { x: 4, y: 9 };

  // act
  const reports = [pointerReport(0, cell), pointerReport(0, cell, "release")];

  // assert
  assert.deepStrictEqual(reports, ["\x1b[<0;5;10M", "\x1b[<0;5;10m"]);
});

test("pickerRange reads the row above the hints", () => {
  // arrange
  const lines = [...BROWSER.slice(0, -2), "  1\u201314 of 40", ...BROWSER.slice(-2)];

  // act
  const range = pickerRange(lines);

  // assert
  assert.equal(range, "1\u201314 of 40");
});

describe("removalChoice", () => {
  for (const [cue, buttons, expected] of [
    ["marker", "  ❯ Cancel    Uninstall ", "Cancel"],
    ["inverse", "    Cancel   \x1b[7m Uninstall \x1b[0m", "Uninstall"],
    ["inverse", "    Cancel   \x1b[7m Reset \x1b[0m", "Reset"],
    ["marker", "    Cancel  ❯ Clear ", "Clear"],
    ["inverse", "    Cancel   \x1b[7m Clear \x1b[0m", "Clear"],
  ] as const) {
    test(`reads ${expected} from its ${cue} when CancelTools appears in the heading and preview`, async () => {
      // arrange
      const text = [
        "  ‹ Uninstall CancelTools?",
        "  Project / Base · CancelTools",
        "  Will uninstall:",
        "    CancelTools@tools",
        buttons,
      ].join("\r\n");

      // act
      const choice = await removalChoice(
        [
          { kind: "resize", columns: 60, rows: 20 },
          { kind: "output", text },
        ],
        cue,
      );

      // assert
      assert.equal(choice, expected);
    });
  }

  test("rejects an inverse span shifted one column to the right", async () => {
    // arrange
    const text = "    \x1b[7m Cancel \x1b[0m   Uninstall ";

    // act & assert
    await assert.rejects(
      removalChoice([
        { kind: "resize", columns: 80, rows: 24 },
        { kind: "output", text },
      ]),
      assert.AssertionError,
    );
  });

  test("reads the marked choice after a resize and a partial repaint", async () => {
    // arrange
    const initial = [
      { kind: "resize", columns: 60, rows: 20 },
      { kind: "output", text: "  ❯ Cancel    Uninstall " },
    ] as const;

    // act
    const cancel = await removalChoice(initial, "marker");
    const uninstall = await removalChoice(
      [
        ...initial,
        { kind: "resize", columns: 80, rows: 24 },
        { kind: "input", text: "\x1b[C" },
        { kind: "output", text: "\r   \x1b[9C❯" },
      ],
      "marker",
    );

    // assert
    assert.equal(cancel, "Cancel");
    assert.equal(uninstall, "Uninstall");
  });

  for (const [defect, text] of [
    ["a missing marker", "    Cancel    Uninstall "],
    ["two markers", "  ❯ Cancel  ❯ Uninstall "],
    ["a shifted marker", "   ❯Cancel    Uninstall "],
    ["a shifted neighbor", "  ❯ Cancel     Uninstall "],
    ["a trailing cell", "  ❯ Cancel    Uninstall !"],
    ["a hidden marker", "  \x1b[8m❯\x1b[0m Cancel    Uninstall "],
    ["an inverse marker", "  \x1b[7m❯\x1b[0m Cancel    Uninstall "],
    ["an inverse neighbor", "  ❯ Cancel   \x1b[7m Uninstall \x1b[0m"],
    ["two rows", "  ❯ Cancel    Uninstall \r\n    Cancel  ❯ Uninstall "],
  ] as const) {
    test("rejects " + defect + " in a plain prompt", async () => {
      // act & assert
      await assert.rejects(
        removalChoice(
          [
            { kind: "resize", columns: 60, rows: 20 },
            { kind: "output", text },
          ],
          "marker",
        ),
        assert.AssertionError,
      );
    });
  }

  for (const [defect, text] of [
    ["a missing selection", "    Cancel    Uninstall "],
    ["two selected labels", "   \x1b[7m Cancel \x1b[0m  \x1b[7m Uninstall \x1b[0m"],
    ["a marker instead of inverse", "  ❯ Cancel    Uninstall "],
    ["a marker alongside inverse", "  ❯\x1b[7m Cancel \x1b[0m   Uninstall "],
  ] as const) {
    test("rejects " + defect + " in a styled prompt", async () => {
      // act & assert
      await assert.rejects(
        removalChoice([
          { kind: "resize", columns: 80, rows: 24 },
          { kind: "output", text },
        ]),
        assert.AssertionError,
      );
    });
  }

  test("reads the latest style even when the labels stay in place", async () => {
    // arrange
    const initial = "   \x1b[7m Cancel \x1b[0m   Uninstall ";
    const moved = "\r    Cancel   \x1b[7m Uninstall \x1b[0m";

    // act
    const choice = await removalChoice([
      { kind: "resize", columns: 60, rows: 20 },
      { kind: "output", text: initial },
      { kind: "input", text: "\t" },
      { kind: "output", text: moved },
    ]);

    // assert
    assert.equal(choice, "Uninstall");
  });

  test("rejects a single missing inverse cell", async () => {
    // arrange
    const text = "   \x1b[7m Cance\x1b[0ml\x1b[7m \x1b[0m   Uninstall ";

    // act & assert
    await assert.rejects(
      removalChoice([
        { kind: "resize", columns: 60, rows: 20 },
        { kind: "output", text },
      ]),
      /partial focus on Cancel/,
    );
  });
});

describe("waitForPickerSettlement", () => {
  test("waits for the result after a pending read clears the screen", async () => {
    // arrange
    const terminal = createFakeTerminal(BUSY, [{ lines: [""] }, { lines: DETAILS }]);

    // act
    await waitForPickerSettlement(terminal);

    // assert
    assert.deepStrictEqual(terminal.screenLines(), DETAILS);
  });
});

describe("waitForInspectionCompletion", () => {
  const second = "start 1\nstart 2\nsettle 2\n";
  const both = second + "settle 1\n";
  const focus = ["", "  Plugins  Browse", "", "  ❯ Info", "", "", "  Esc back"];
  const info = [
    "",
    "  Plugins  Browse",
    "",
    "  ‹ Info",
    "  ○ lib@tools [project]",
    "",
    "",
    "  Esc back",
  ];

  for (const [reason, trace] of [
    ["missing second completion", "start 1\nstart 2\n"],
    ["unrelated completion", "start 1\nstart 2\nsettle 3\n"],
    ["early first completion", "start 1\nsettle 1\n"],
    ["ambiguous start", "start 1\nstart 2\nstart 3\n"],
  ] as const) {
    test("keeps the first read held on " + reason, async (t) => {
      // arrange
      const terminal = createFakeTerminal(DETAILS, []);
      const release = t.mock.fn(() => Promise.resolve());

      // act
      const completion = waitForInspectionCompletion(
        terminal,
        () => Promise.resolve(trace),
        release,
        0,
      );

      // assert
      await assert.rejects(completion, /Inspection observer expected/u);
      assert.equal(release.mock.callCount(), 0);
      assert.deepStrictEqual(terminal.inputs, []);
    });
  }

  test("a prior ready frame and writer close cannot finish the first inspection", async (t) => {
    // arrange
    const terminal = createFakeTerminal(DETAILS, []);
    const release = t.mock.fn(() => Promise.resolve());
    await waitForPickerSettlement(terminal);

    // act
    const completion = waitForInspectionCompletion(
      terminal,
      () => Promise.resolve(second),
      release,
      0,
    );

    // assert
    await assert.rejects(completion, /Inspection observer expected/u);
    assert.equal(release.mock.callCount(), 1);
    assert.deepStrictEqual(terminal.inputs, []);
  });

  test("requires a new document frame after the focus key", async () => {
    // arrange
    const terminal = createFakeTerminal(info, [{ lines: focus }, { lines: info, output: BEGIN }]);

    let trace = second;

    // act
    const completion = waitForInspectionCompletion(
      terminal,
      () => Promise.resolve(trace),
      () => {
        trace = both;
        return Promise.resolve();
      },
      0,
    );

    // assert
    await assert.rejects(completion, /Info document timed out/u);
    assert.deepStrictEqual(terminal.inputs, ["\x1b[F", "\r"]);
  });

  test("opens Info only after both reads settle and a fresh focus frame arrives", async () => {
    // arrange
    const terminal = createFakeTerminal(DETAILS, [
      { lines: DETAILS },
      { lines: focus },
      { lines: info },
    ]);
    const observations: string[][] = [];
    let trace = second;

    // act
    const order = await waitForInspectionCompletion(
      terminal,
      () => {
        observations.push([...terminal.inputs]);
        return Promise.resolve(trace);
      },
      () => {
        trace = both;
        return Promise.resolve();
      },
    );

    // assert
    assert.equal(order, both);
    assert.deepStrictEqual(observations, [[], [], ["\x1b[F", "\r"]]);
    assert.deepStrictEqual(terminal.screenLines(), info);
  });
});

describe("post-install inspection", () => {
  const form = "start 1\nsettle 1\nstart 2\nsettle 2\n";
  const pending = form + "commit 3\nunlock 3\nstart 3\n";

  for (const [reason, trace] of [
    ["the offer inspection", form],
    ["a locked write", form + "commit 3\nstart 3\n"],
    ["early input", form + "commit 3\ndown 3\nunlock 3\nstart 3\n"],
    ["a missing start", form + "commit 3\nunlock 3\n"],
    ["premature settlement", pending + "settle 3\n"],
  ] as const) {
    test("rejects " + reason + " before sending Down", async (t) => {
      // arrange
      const terminal = createFakeTerminal(BUSY, []);
      const release = t.mock.fn(() => Promise.resolve());

      // act
      const completion = finishRefresh(terminal, () => Promise.resolve(trace), release, true, 0);

      // assert
      await assert.rejects(completion, /unlocked inspection/u);
      assert.deepStrictEqual(terminal.inputs, []);
      assert.equal(release.mock.callCount(), 0);
    });
  }

  for (const event of ["", "release 3\n", "settle 3\n"]) {
    test(
      "requires input acknowledgement before release with " + (event.trim() || "no events"),
      async (t) => {
        // arrange
        const terminal = createFakeTerminal(BUSY, []);
        const release = t.mock.fn(() => Promise.resolve());
        const read = () => Promise.resolve(pending + (terminal.inputs.length ? event : ""));

        // act
        const completion = finishRefresh(terminal, read, release, true, 0);

        // assert
        await assert.rejects(completion, /inspection trace/u);
        assert.deepStrictEqual(terminal.inputs, ["\x1b[B"]);
        assert.equal(release.mock.callCount(), 0);
      },
    );
  }

  test("rejects a ready frame without inspection settlement", async () => {
    // arrange
    const terminal = createFakeTerminal(BUSY, [{ lines: DETAILS }]);
    let trace = pending;

    // act
    const completion = finishRefresh(
      terminal,
      () => Promise.resolve(trace),
      () => {
        trace += "release 3\n";
        return Promise.resolve();
      },
      false,
      0,
    );

    // assert
    await assert.rejects(completion, /inspection trace/u);
    assert.equal(trace, pending + "release 3\n");
  });

  test("rejects a prior ready frame even with the correct start", async (t) => {
    // arrange
    const terminal = createFakeTerminal(DETAILS, []);
    const release = t.mock.fn(() => Promise.resolve());

    // act
    const completion = finishRefresh(terminal, () => Promise.resolve(pending), release, false, 0);

    // assert
    await assert.rejects(completion, /pending inspection/u);
    assert.equal(release.mock.callCount(), 0);
  });
});

describe("the text on the page of a message", () => {
  test("joins every row up to the scope", () => {
    // act
    const text = messageText(["‹ Message", "One warning", "and its end.", "Scope: [user]", "/x"]);

    // assert
    assert.equal(text, "One warning and its end.");
  });

  for (const [name, rows] of [
    ["another page", ["‹ app", "Text.", "Scope: [user]"]],
    ["a page without a text", ["‹ Message", "Scope: [user]"]],
    ["a page that shows no scope", ["‹ Message", "Text."]],
  ] as const) {
    test("refuses " + name, () => {
      // act
      const read = () => messageText(rows);

      // assert
      assert.throws(read, assert.AssertionError);
    });
  }
});

test("detects a source credential on a discarded terminal row", () => {
  // arrange
  const output = "\x1b[6;1H  ❯ Source: alice\x1b[10;1H  Adding alice\x1b[10;1H  Done";

  // act & assert
  assert.throws(() => {
    checkSourceSecret(output, "alice");
  }, /source credential outside the field/u);
});
