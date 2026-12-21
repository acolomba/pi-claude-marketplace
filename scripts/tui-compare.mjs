/** @fileoverview Exercises the browser comparison with a captured Pi frame. */

import assert from "node:assert/strict";
import { test } from "node:test";

import { cases } from "./tui-browser-cases.mjs";
import { withPair, withReference } from "./tui-reference.mjs";

function difference(expected, actual) {
  return expected.lines.findIndex((line, row) => line !== actual.lines[row]) === -1
    ? undefined
    : "text";
}

if (process.argv[2] === "--self-test") {
  test("focus styling on identical text changes the comparison", async () => {
    const scenario = cases.find(({ id }) => id === "I1");
    await withReference((source) =>
      withPair(
        source,
        scenario.fixture,
        { theme: "dark", columns: 80, rows: 24 },
        async ({ expected: { tui } }) => {
          tui.sendLine("/browser-prototype");
          await tui.waitForScreen(
            (lines) => lines.some((line) => line.includes("❯") && line.includes("formatter")),
            10_000,
            "reference focus",
          );
          await tui.waitForQuiet(150, 5000);
          const frame = await tui.snapshot();
          const row = frame.lines.findIndex((line) => line.includes("❯"));
          const column = frame.lines[row].indexOf("❯");
          const changed = structuredClone(frame);
          changed.events.push({
            kind: "output",
            text: "\x1b[" + (row + 1) + ";" + (column + 1) + "H\x1b[0;7m❯\x1b[0m",
          });
          assert.ok(difference(frame, changed), "one inverse focus cell must be detected");
        },
      ),
    );
  });
}
