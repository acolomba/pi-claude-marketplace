import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  readHookVerdict,
  verdictOf,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts";

describe("verdictOf", () => {
  for (const value of [
    null,
    42,
    [],
    {},
    { ok: "false" },
    { ok: false, reason: null },
    { ok: true, impossible: 0 },
  ]) {
    test(`rejects ${JSON.stringify(value)}`, () => {
      // arrange
      const expected = { kind: "no-verdict", cause: "invalid-fields" };

      // act
      const verdict = verdictOf(value);

      // assert
      assert.deepStrictEqual(verdict, expected);
    });
  }

  test("keeps a denial with no reason and ignores extra fields", () => {
    // arrange
    const value = { ok: false, extra: true };

    // act
    const verdict = verdictOf(value);

    // assert
    assert.deepStrictEqual(verdict, {
      kind: "verdict",
      ok: false,
      reason: undefined,
      impossible: false,
    });
  });
});

describe("readHookVerdict", () => {
  const value = { ok: true, reason: 'Use "quotes"\nand braces {}', impossible: true };
  const json = JSON.stringify(value);
  for (const [label, text] of [
    ["whitespace", ` \n${json}\t`],
    ["a bare fence", "```\n" + json + "\n```"],
    ["three spaces before both fences", "Reply\n   ```\n" + json + "\n   ```"],
    ["a JSON fence after a JavaScript block", "```js\nignore()\n```\n```JSON\n" + json + "\n```"],
    [
      "the first JSON fence surrounded by prose",
      "Check\n```json\r\n" + json + "\r\n```\nextra\n```\n{}\n```",
    ],
  ] as const) {
    test(`accepts ${label}`, () => {
      // arrange
      const expected = { kind: "parsed", value };

      // act
      const reading = readHookVerdict(text);

      // assert
      assert.deepStrictEqual(reading, expected);
    });
  }

  test("accepts an indented JSON denial after prose", () => {
    // arrange
    const answer = 'Decision:\n  ```json\n  {"ok":false}\n  ```';

    // act
    const verdict = readHookVerdict(answer);

    // assert
    assert.deepStrictEqual(verdict, { kind: "parsed", value: { ok: false } });
  });

  for (const [label, text] of [
    ["prose", `Answer: ${json}`],
    ["four spaces before the opening fence", "    ```json\n" + json + "\n```"],
    ["four spaces before the closing fence", "```json\n" + json + "\n    ```"],
    [
      "a denial after an indented JavaScript block",
      'Example:\n  ```js\n  foo()\n```\n{"ok":false}\n```\ntext\n```',
    ],
    ["malformed JSON", "{"],
    ["an unsupported fence", "```js\n" + json + "\n```"],
    ["a JSON opener inside an unsupported block", "```js\n```json\n" + json + "\n```"],
    ["JSON between two blocks", '```js\nignore()\n```\n{"ok":false}\n```\ntext\n```'],
    ["an unfinished fence", "```json\n" + json],
    ["a broken first answer", "```\nbad\n```\n```\n" + json + "\n```"],
  ] as const) {
    test(`rejects ${label}`, () => {
      // arrange
      const expected = { kind: "no-verdict", cause: "invalid-json" };

      // act
      const reading = readHookVerdict(text);

      // assert
      assert.deepStrictEqual(reading, expected);
    });
  }
});
