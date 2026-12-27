/** @fileoverview Drawing rules for text that comes from a catalog. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  caption,
  clean,
  cleanLine,
  cut,
  plain,
  proseRows,
  safeProse,
  shownVersion,
} from "../../../extensions/pi-claude-marketplace/edge/browser/browser-text.ts";

describe("clean", () => {
  for (const { title, text, cleaned } of [
    { title: "an escape sequence", text: "a\u001b[31mb", cleaned: "a [31mb" },
    { title: "a bidirectional override", text: "a\u202eb", cleaned: "a b" },
    { title: "line and paragraph separators", text: "a\nb\u2028c\u2029d", cleaned: "a b c d" },
    { title: "outer spaces and controls", text: "\t a \u0000", cleaned: "a" },
  ]) {
    test("replaces " + title, () => {
      // act
      const drawn = clean(text);

      // assert
      assert.equal(drawn, cleaned);
    });
  }
});

test("caption changes only the first letter", () => {
  // act
  const words = ["user", "all Done", ""].map(caption);

  // assert
  assert.deepStrictEqual(words, ["User", "All Done", ""]);
});

test("plain keeps the length and the outer spaces of a text", () => {
  // act
  const drawn = plain(" a\u001b\u202eb\n ");

  // assert
  assert.equal(drawn, " a  b  ");
});

describe("shownVersion", () => {
  for (const [version, expected] of [
    ["1.0.0", "1.0.0"],
    [" 1.0\n.0 ", "1.0 .0"],
    ["2ea95f857031", "2ea95f857031"],
    ["hash-2ea95f85703d", undefined],
    ["", undefined],
    [undefined, undefined],
  ] as const) {
    test(`PBL-07: reads ${JSON.stringify(version)} as ${expected ?? "no version"}`, () => {
      // act
      const shown = shownVersion(version);

      // assert
      assert.equal(shown, expected);
    });
  }
});

describe("cut", () => {
  test("counts cells and marks the cut", () => {
    // act
    const rows = [cut("東京都", 6), cut("東京都", 5)];

    // assert
    assert.deepStrictEqual(
      rows.map((row) => row.replaceAll("\u001b[0m", "")),
      ["東京都", "東京…"],
    );
  });
});

describe("safeProse", () => {
  for (const { text, row } of [
    { text: "❯ Install", row: "│ ❯ Install" },
    { text: "  ✓ Installed", row: "│ ✓ Installed" },
    { text: "\u0301⊘ Failed", row: "│ \u0301⊘ Failed" },
    { text: "Press ❯ Install", row: "Press ❯ Install" },
  ]) {
    test("draws " + JSON.stringify(text) + " as " + JSON.stringify(row), () => {
      // act
      const drawn = safeProse(text);

      // assert
      assert.equal(drawn, row);
    });
  }
});

describe("cleanLine", () => {
  test("cleans catalog text and keeps an inspection line", () => {
    // arrange
    const inspection = { inspection: "⊘ source missing" };

    // act
    const lines = [cleanLine(" a\tb "), cleanLine(inspection)];

    // assert
    assert.deepStrictEqual(lines, ["a b", { inspection: "⊘ source missing" }]);
  });
});

describe("proseRows", () => {
  test("wraps text and quotes a mark that starts a continuation", () => {
    // act
    const rows = proseRows("aaaa bbbb ✓ cc", 9);

    // assert
    assert.deepStrictEqual(rows, ["aaaa bbbb", "│ ✓ cc"]);
  });

  test("keeps the mark of an inspection and quotes only its continuation", () => {
    // act
    const rows = proseRows({ inspection: "⊘ missing ✓ yes" }, 9);

    // assert
    assert.deepStrictEqual(rows, ["⊘ missing", "│ ✓ yes"]);
  });

  test("wraps again when the quote needs more cells than the row has", () => {
    // act
    const rows = proseRows("✓aaaaaaaa", 9);

    // assert
    assert.deepStrictEqual(rows, ["│ ✓aaaaaa", "aa"]);
  });
});
