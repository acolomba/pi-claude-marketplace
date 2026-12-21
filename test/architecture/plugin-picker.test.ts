/** @fileoverview Exercises the browser driver when Pi redraws the terminal in stages. */

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  openPicker,
  type PickerTerminal,
  pressPickerKey,
  waitForPickerSettlement,
} from "../../features/lib/plugin-picker.ts";

// Pi brackets each redraw with the terminal's synchronized output sequences.
const BEGIN = "\x1b[?2026h";
const END = "\x1b[?2026l";
const EDITOR = ["", "Pi", "", "────────────", "", "────────────", "project"];
const BROWSER = ["", "  Plugins  Browse", "", "  ❯ app", "", "", "  Esc close"];
const BUSY = ["", "  Plugins  Browse", "", "  Working…", "", "", "  Esc back"];
const DETAILS = ["", "  Plugins  Browse", "", "  ‹ app", "", "", "  Esc back"];

interface Redraw {
  readonly lines: readonly string[];
  readonly output?: string;
}

function createFakeTerminal(initial: readonly string[], redraws: Redraw[]) {
  let lines = initial;
  let output = BEGIN + END;
  const inputs: string[] = [];
  const terminal = {
    inputs,
    markOutput: () => output.length,
    screenLines: () => lines,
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
    // Each redraw can arrive after a quiet interval.
    waitForQuiet: () => Promise.resolve(),
  };
  return terminal satisfies PickerTerminal;
}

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
