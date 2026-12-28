import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  displayLink,
  displayText,
} from "../../extensions/pi-claude-marketplace/shared/display-text.ts";

describe("displayLink", () => {
  for (const [text, expected] of [
    ["https://example.org", "https://example.org/"],
    ["HTTP://EXAMPLE.ORG:8080/a", "http://example.org:8080/a"],
    ["https://а.com/\u202e", "https://xn--80a.com/%E2%80%AE"],
    ["https://user@example.org", undefined],
    ["https://:pass@example.org", undefined],
    ["javascript:alert(1)", undefined],
    ["ftp://example.org", undefined],
    ["mailto:a@example.org", undefined],
    ["file:///path", undefined],
    ["example.org", undefined],
    ["https://", undefined],
    ["", undefined],
  ] as const) {
    test("checks the web address " + JSON.stringify(text), () => {
      // arrange
      const address = text;

      // act
      const link = displayLink(address);

      // assert
      assert.equal(link, expected);
    });
  }
});

describe("displayText", () => {
  for (const [input, expected] of [
    ["\x1b]8;;https://x.example\x07link\x1b]8;;\x07", "link"],
    ["\x1b]52;c;QQ==\x07clip", "clip"],
    ["\x1bPdata\x1b\\\x1bXdata\x07\x1b^data\x07\x1b_data\x07", ""],
    ["\x90data\x9c\x98data\x9c\x9ddata\x9c\x9edata\x9c\x9fdata\x9c", ""],
    ["\x9b31mred", "red"],
    ["\x1b\x1b[0m[31mred", "[31mred"],
    ["x\x1b]open", "xopen"],
    [" one\n  two\r\nthree\tfour ", "one two three four"],
    ["a\u202eb\u2066c\u200ed\u061ce", "a b c d e"],
    ["a\u2028b\u2029c\x85d\xa0e\u3000f", "a b c d e f"],
    ["\u200c\u200d\u200b", "\u200c\u200d\u200b"],
    ["  ", ""],
  ] as const) {
    test("displayText shows " + JSON.stringify(input) + " on one plain line", () => {
      // arrange
      const text = input;

      // act
      const actual = displayText(text);

      // assert
      assert.equal(actual, expected);
    });
  }

  for (const [limit, expected] of [
    [0, ""],
    [1, "😀"],
    [2, "😀"],
    [3, "😀 x"],
    [4, "😀 x"],
  ] as const) {
    test("displayText cuts after " + String(limit) + " code points and trims the end", () => {
      // arrange
      const text = "😀 x";

      // act
      const actual = displayText(text, limit);

      // assert
      assert.equal(actual, expected);
    });
  }

  for (const start of ["\x1b]", "\x1b[", " "]) {
    test(
      "displayText finishes 200,000 repetitions of " + JSON.stringify(start) + " within a second",
      () => {
        // arrange
        const text = start.repeat(200_000);

        // act
        const before = performance.now();
        const line = displayText(text);
        const elapsed = performance.now() - before;

        // assert
        assert.equal(line, "");
        assert.ok(elapsed < 1_000, String(elapsed));
      },
    );
  }
});
