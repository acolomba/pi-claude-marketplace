import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import { noticeRows } from "../../../extensions/pi-claude-marketplace/edge/browser/notice-rows.ts";

const long = "Installed app. " + "Skipped lib-01@tools (already installed) ".repeat(6).trim();

describe("noticeRows", () => {
  for (const { title, text, isError = false, pointer = false, rows = 2, expected } of [
    { title: "a success in one row", text: "Disabled app.", expected: ["✓ Disabled app."] },
    { title: "an error in one row", text: "Refused.", isError: true, expected: ["⊘ Refused."] },
    {
      title: "a text of two rows",
      text: "app stays installed in Project scope: uninstall it from Local too.",
      isError: true,
      expected: ["⊘ app stays installed in Project scope: uninstall it from", "  Local too."],
    },
    {
      title: "a text of two rows where only one is free",
      text: "app stays installed in Project scope: uninstall it from Local too.",
      isError: true,
      rows: 1,
      expected: ["⊘ app stays installed in Project scope: uninstall it fro…"],
    },
    {
      title: "a success of many rows, and Messages first",
      text: long,
      expected: [
        "✓ See Messages. Installed app. Skipped lib-01@tools",
        "  (already installed) Skipped lib-01@tools (already inst…",
      ],
    },
    {
      title: "an error of many rows, and Messages first, in one row",
      text: long,
      isError: true,
      rows: 1,
      expected: ["⊘ See Messages. Installed app. Skipped lib-01@tools (alr…"],
    },
    {
      title: "an error of many rows with its one lead to Messages",
      text: long,
      isError: true,
      pointer: true,
      rows: 1,
      expected: ["⊘ See Messages. Installed app. Skipped lib-01@tools (alr…"],
    },
    {
      title: "a lead to a new attempt that fills the row",
      text: "x".repeat(41),
      isError: true,
      pointer: true,
      expected: ["⊘ " + "x".repeat(41) + " See Messages."],
    },
    {
      title: "no lead where the row is one column short",
      text: "x".repeat(42),
      isError: true,
      pointer: true,
      expected: ["⊘ " + "x".repeat(42)],
    },
  ]) {
    test("TUI-S61: shows " + title, () => {
      // act
      const shown = noticeRows({ text, isError, pointer, width: 60, rows });

      // assert
      assert.deepStrictEqual(shown.map(stripVTControlCharacters), expected);
    });
  }

  for (const { title, name, second } of [
    {
      title: "the marker",
      name: "❯" + "x".repeat(40),
      second: "  │ ❯" + "x".repeat(40) + ": lock held.",
    },
    {
      title: "a success",
      name: "✓" + "x".repeat(40),
      second: "  │ ✓" + "x".repeat(40) + ": lock held.",
    },
    {
      title: "an error behind an invisible character",
      name: "\u200b⊘" + "x".repeat(40),
      second: "  │ \u200b⊘" + "x".repeat(40) + ": lock held.",
    },
    {
      title: "the marker in a row without room for the quote",
      name: "❯" + "x".repeat(42),
      second: "  │ ❯" + "x".repeat(42) + ": lock he…",
    },
  ]) {
    test("TUI-S61: quotes a second row that starts like " + title, () => {
      // arrange
      const text = "Disable failed for " + name + ": lock held.";

      // act
      const shown = noticeRows({ text, isError: true, pointer: false, width: 60, rows: 2 });

      // assert
      assert.deepStrictEqual(shown.map(stripVTControlCharacters), ["⊘ Disable failed for", second]);
      assert.ok(shown.every((row) => visibleWidth(row) <= 57));
    });
  }

  test("TUI-S61: names Messages from the first word that needs a third row", () => {
    // arrange
    const full = "x".repeat(55) + " " + "y".repeat(55);

    // act
    const fits = noticeRows({ text: full, isError: false, pointer: false, width: 60, rows: 2 });
    const over = noticeRows({
      text: full + " z",
      isError: false,
      pointer: false,
      width: 60,
      rows: 2,
    });

    // assert
    assert.deepStrictEqual(fits, ["✓ " + "x".repeat(55), "  " + "y".repeat(55)]);
    assert.ok(over[0]?.startsWith("✓ See Messages."), over[0]);
    assert.ok(over.every((row) => visibleWidth(row) <= 57));
  });

  test("keeps the warning when the plugin name pushes omissions past the last row", () => {
    // arrange
    const text = "Reinstalled " + "a".repeat(80) + ". Omitted: unsupported hooks.";

    // act
    const rows = noticeRows({
      text,
      hasOmissions: true,
      isError: false,
      pointer: false,
      width: 60,
      rows: 2,
    });

    // assert
    assert.ok(rows[0]?.startsWith("✓ ⚠ Content left out. See Messages."), rows[0]);
  });
});
