import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  redactSecrets,
  secretSpellings,
} from "../../extensions/pi-claude-marketplace/shared/redact-secrets.ts";

const TOKEN = "dummy-value-7";

describe("secretSpellings", () => {
  test("D-PO5-06: gives a secret of eight characters and leaves out one of seven", () => {
    // act
    const spellings = secretSpellings(["eight-ch", "seven-c"]);

    // assert
    assert.deepStrictEqual(spellings, ["eight-ch"]);
  });

  test("D-PO5-06: gives the longest secret first, and each one once", () => {
    // act
    const spellings = secretSpellings([TOKEN, `${TOKEN}-long`, TOKEN]);

    // assert
    assert.deepStrictEqual(spellings, [`${TOKEN}-long`, TOKEN]);
  });
});

describe("redactSecrets", () => {
  for (const { title, value, expected } of [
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
