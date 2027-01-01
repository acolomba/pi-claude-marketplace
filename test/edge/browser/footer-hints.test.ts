import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  emptyHints,
  pageHints,
  installHint,
  pluginHints,
} from "../../../extensions/pi-claude-marketplace/edge/browser/footer-hints.ts";

describe("installHint", () => {
  for (const { count, hidden, expected } of [
    { count: 0, hidden: 0, expected: "" },
    { count: 1, hidden: 0, expected: "i install 1" },
    { count: 12, hidden: 0, expected: "i install 12" },
    { count: 2, hidden: 1, expected: "i install 2 (1 hidden)" },
    { count: 2, hidden: 2, expected: "i install 2 (2 hidden)" },
  ]) {
    test("TUI-S87: names " + String(count) + " with " + String(hidden) + " hidden", () => {
      // act
      const hint = installHint(count, hidden);

      // assert
      assert.equal(hint, expected);
    });
  }
});

describe("emptyHints", () => {
  for (const { way, install, expected } of [
    { way: "search", install: undefined, expected: "type to search" },
    { way: "filters", install: undefined, expected: "Ctrl+F filters" },
    { way: undefined, install: undefined, expected: "" },
    { way: "search", install: "", expected: "type to search" },
    {
      way: "search",
      install: installHint(1, 1),
      expected: "i install 1 (1 hidden) · type to search",
    },
    {
      way: "filters",
      install: installHint(12, 12),
      expected: "i install 12 (12 hidden) · Ctrl+F filters",
    },
    { way: undefined, install: installHint(1, 1), expected: "i install 1 (1 hidden)" },
  ] as const) {
    test(`TUI-S87: a list without rows says "${expected}" and fits 60 columns`, () => {
      // act
      const hints = emptyHints(way, install);

      // assert
      assert.equal(hints, expected);
      assert.ok(visibleWidth(hints) <= 57);
    });
  }
});

describe("pluginHints", () => {
  const wide = "↑ ↓ navigate · Space deselect · i install 1";
  for (const { width, checked, install, expected } of [
    {
      width: 60,
      checked: false,
      install: "",
      expected: "↑↓ move · Space select · Enter open · type to search",
    },
    {
      width: 100,
      checked: false,
      install: "",
      expected: "↑ ↓ navigate · Space select · Enter details · type to search",
    },
    {
      width: 60,
      checked: undefined,
      install: "",
      expected: "↑↓ move · Enter open · type to search",
    },
    {
      width: 60,
      checked: undefined,
      install: "i install 1",
      expected: "↑↓ move · i install 1 · Enter open · type to search",
    },
    {
      width: 60,
      checked: true,
      install: "i install 1",
      expected: "↑↓ move · Space deselect · i install 1 · Enter open",
    },
    {
      width: 62,
      checked: true,
      install: "i install 2 (1 hidden)",
      expected: "Space deselect · i install 2 (1 hidden) · Enter open",
    },
    {
      width: 65,
      checked: true,
      install: "i install 2 (1 hidden)",
      expected: "↑↓ move · Space deselect · i install 2 (1 hidden) · Enter open",
    },
    {
      width: 69,
      checked: true,
      install: "i install 1",
      expected: "↑↓ move · Space deselect · i install 1 · Enter open",
    },
    { width: 70, checked: true, install: "i install 1", expected: wide + " · Enter details" },
    {
      width: 70,
      checked: true,
      install: "i install 2 (1 hidden)",
      expected: "Space deselect · i install 2 (1 hidden) · Enter details",
    },
    { width: 78, checked: true, install: "i install 1", expected: wide + " · Enter details" },
    {
      width: 79,
      checked: true,
      install: "i install 1",
      expected: wide + " · Enter details · type to search",
    },
  ]) {
    test(
      "PBL-04: fits " +
        String(width) +
        " columns with " +
        (install || "nothing checked") +
        (checked === undefined ? " on a row without a box" : checked ? " on a checked row" : ""),
      () => {
        // act
        const hints = pluginHints(width, checked, install);

        // assert
        assert.equal(hints, expected);
      },
    );
  }

  for (const width of [60, 62, 63, 69, 70, 71, 87, 88]) {
    for (const install of ["i install 1", "i install 2", "i install 2 (1 hidden)"]) {
      test("PBL-04: " + String(width) + " columns keep " + install, () => {
        // act
        const hints = pluginHints(width, true, install);

        // assert
        assert.ok(hints.includes(install + " · Enter "), hints);
        assert.ok(visibleWidth(hints) <= width - 3, hints);
        const all = [width < 70 ? "↑↓ move" : "↑ ↓ navigate", "Space deselect", install];
        const complete = [...all, width < 70 ? "Enter open" : "Enter details", "type to search"];
        assert.equal(
          hints.endsWith("type to search"),
          visibleWidth(complete.join(" · ")) <= width - 3,
        );
        assert.equal(
          hints.startsWith("↑"),
          visibleWidth(complete.slice(0, -1).join(" · ")) <= width - 3,
        );
      });
    }
  }
});

describe("pageHints", () => {
  test("keeps the Help shortcut after the page keys only when it works", () => {
    // arrange
    const keys = ["←→ tabs", "Esc close"];

    // act
    const list = pageHints(keys, true);
    const field = pageHints(keys, false);

    // assert
    assert.equal(list, "←→ tabs · Esc close · ? help");
    assert.equal(field, "←→ tabs · Esc close");
  });
});
