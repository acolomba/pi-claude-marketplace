import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  redactSecrets,
  secretSpellings,
} from "../../extensions/pi-claude-marketplace/shared/redact-secrets.ts";

const TOKEN = "dummy-value-7";

/** `text` in `levels` lists, one in the other. */
function nested(text: string, levels: number): unknown {
  let value: unknown = text;
  for (let level = 0; level < levels; level++) {
    value = [value];
  }

  return value;
}

/** How many lists hold the innermost part of `value`, and that part. */
function opened(value: unknown): { levels: number; innermost: unknown } {
  let levels = 0;
  let innermost = value;
  while (Array.isArray(innermost)) {
    innermost = innermost[0];
    levels++;
  }

  return { levels, innermost };
}

describe("secretSpellings", () => {
  for (const { title, secrets, expected } of [
    { title: "a secret of eight characters", secrets: ["eight-ch"], expected: ["eight-ch"] },
    { title: "nothing for a secret of seven characters", secrets: ["seven-c"], expected: [] },
    {
      title: "a secret as it is, without the white space at its ends, and in an address",
      secrets: [" eight-ch\t"],
      expected: ["%20eight-ch%09", " eight-ch\\t", " eight-ch\t", "eight-ch"],
    },
    {
      title: "a secret whose white space makes it long enough only as it is",
      secrets: ["seven-c "],
      expected: ["seven-c%20", "seven-c "],
    },
    {
      title: "a quote and a backslash as a JSON text and an address write them",
      secrets: ['quo"te\\x'],
      expected: ["quo%22te%5Cx", 'quo\\"te\\\\x', 'quo"te\\x'],
    },
    {
      title: "a slash, a plus, and a space as each part of an address writes them",
      secrets: ["sla/sh+a b"],
      expected: ["sla%2Fsh%2Ba%20b", "sla/sh+a%20b", "sla/sh+a b"],
    },
    {
      title: "a letter that is not ASCII in an address",
      secrets: ["caf\u00e9-code"],
      expected: ["caf%C3%A9-code", "caf\u00e9-code"],
    },
    {
      title: "no address form for a lone surrogate",
      secrets: ["surrogate\ud800"],
      expected: ["surrogate\\ud800", "surrogate\ud800"],
    },
    {
      title: "the longer of two secrets first, and each one once",
      secrets: [TOKEN, `${TOKEN}-long`, TOKEN],
      expected: [`${TOKEN}-long`, TOKEN],
    },
  ]) {
    test(`D-PO5-06: gives ${title}`, () => {
      // act
      const spellings = secretSpellings(secrets);

      // assert
      assert.deepStrictEqual(spellings, expected);
    });
  }
});

describe("redactSecrets", () => {
  for (const { title, value, expected } of [
    {
      title: "a text beside an image, whose bytes stay",
      value: [
        { type: "image", data: TOKEN, mimeType: `x-${TOKEN}` },
        { type: "text", data: TOKEN },
      ],
      expected: [
        { type: "image", data: TOKEN, mimeType: "x-[secret]" },
        { type: "text", data: "[secret]" },
      ],
    },
    {
      title: "each hit of a text",
      value: `a ${TOKEN} b ${TOKEN}`,
      expected: "a [secret] b [secret]",
    },
    {
      title: "a secret that holds another one as a whole",
      value: `${TOKEN}-long ${TOKEN}`,
      expected: "[secret] [secret]",
    },
    {
      title: "a member of an object",
      value: { text: TOKEN, count: 2, none: null },
      expected: { text: "[secret]", count: 2, none: null },
    },
    {
      title: "an item of a nested list",
      value: { parts: ["plain", [TOKEN]] },
      expected: { parts: ["plain", ["[secret]"]] },
    },
    {
      title: "a key",
      value: { [`x-${TOKEN}`]: true },
      expected: { "x-[secret]": true },
    },
  ]) {
    test(`D-PO5-06: replaces ${title}`, () => {
      // act
      const shown = redactSecrets(value, [`${TOKEN}-long`, TOKEN]);

      // assert
      assert.deepStrictEqual(shown, expected);
    });
  }

  for (const { title, levels } of [
    { title: "a text in the 200th list", levels: 200 },
    { title: "the 201st list as a whole", levels: 201 },
    { title: "everything below the 200th of 10,000 lists", levels: 10_000 },
  ]) {
    test(`D-PO5-06: replaces ${title}`, () => {
      // arrange
      const value = nested(TOKEN, levels);

      // act
      const shown = redactSecrets(value, [TOKEN]);

      // assert
      assert.deepStrictEqual(opened(shown), { levels: 200, innermost: "[secret]" });
    });
  }

  test("D-PO5-06: gives a value back without a walk when there is no secret", () => {
    // arrange
    const value = nested(TOKEN, 10_000);

    // act
    const shown = redactSecrets(value, []);

    // assert
    assert.strictEqual(shown, value);
  });

  test("D-PO5-06: gives back the same value when it holds no secret", () => {
    // arrange
    const value = { parts: [{ text: "plain" }], count: 1, none: undefined };

    // act
    const shown = redactSecrets(value, [TOKEN]);

    // assert
    assert.strictEqual(shown, value);
  });

  test("D-PO5-06: keeps the reference of each part without a secret", () => {
    // arrange
    const plain = { text: "plain" };

    // act
    const shown = redactSecrets([plain, { text: TOKEN }], [TOKEN]);

    // assert
    assert.ok(Array.isArray(shown));
    assert.deepStrictEqual(shown, [{ text: "plain" }, { text: "[secret]" }]);
    assert.strictEqual(shown[0], plain);
  });

  test("D-PO5-06: leaves an object that is no plain object as it is", () => {
    // arrange
    const failure = Object.assign(new TypeError(TOKEN), { hint: TOKEN });

    // act
    const shown = redactSecrets(failure, [TOKEN]);

    // assert
    assert.strictEqual(shown, failure);
    assert.strictEqual(failure.hint, TOKEN);
  });

  test("D-PO5-06: goes through an object without a prototype", () => {
    // arrange
    const bare = Object.assign(Object.create(null) as object, { text: TOKEN });

    // act
    const shown = redactSecrets(bare, [TOKEN]);

    // assert
    assert.deepStrictEqual(shown, { text: "[secret]" });
  });

  test("D-PO5-06: keeps a key that is named __proto__ as an own key", () => {
    // arrange
    const value: unknown = JSON.parse(`{"__proto__": {"text": "${TOKEN}"}}`);

    // act
    const shown = redactSecrets(value, [TOKEN]);

    // assert
    assert.strictEqual(JSON.stringify(shown), '{"__proto__":{"text":"[secret]"}}');
  });
});
