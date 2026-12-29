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
      expected: [
        "%20eight-ch%09",
        "+eight-ch%09",
        " eight-ch\\t",
        "%20eight-ch",
        " eight-ch\t",
        "eight-ch",
      ],
    },
    {
      title: "a secret whose white space makes it long enough only as it is",
      secrets: ["seven-c "],
      expected: ["seven-c%20", "seven-c ", "seven-c+"],
    },
    {
      title: "a quote and a backslash as a JSON text and an address write them",
      secrets: ['quo"te\\x'],
      expected: [
        "quo\\u0022te\\\\x",
        "quo%22te%5Cx",
        "quo%22te%5cx",
        'quo\\"te\\\\x',
        "quo%22te\\x",
        "quo%22te/x",
        'quo"te\\x',
      ],
    },
    {
      title: "a slash, a plus, and a space as each part of an address writes them",
      secrets: ["sla/sh+a b"],
      expected: [
        "sla%2Fsh%2Ba%20b",
        "sla%2fsh%2ba%20b",
        "sla/sh\\u002ba b",
        "sla/sh\\u002Ba b",
        "sla%2Fsh%2Ba+b",
        "sla%2fsh%2ba+b",
        "sla%2Fsh+a%20b",
        "sla%2fsh+a%20b",
        "sla/sh+a%20b",
        "sla\\/sh+a b",
        "sla/sh+a b",
      ],
    },
    {
      title: "a letter that is not ASCII in a JSON text and in an address",
      secrets: ["caf\u00e9-code"],
      expected: [
        "caf\\u00e9-code",
        "caf\\u00E9-code",
        "caf%C3%A9-code",
        "caf%c3%a9-code",
        "caf\u00e9-code",
      ],
    },
    {
      title: "a lone surrogate as a URL parser replaces it",
      secrets: ["surrogate\ud800"],
      expected: [
        "surrogate%EF%BF%BD",
        "surrogate%ef%bf%bd",
        "surrogate\\ud800",
        "surrogate\\uD800",
        "surrogate\ud800",
      ],
    },
    {
      title: "no form that lost the tabs of the secret and is too short",
      secrets: ["a\t\t\t\t\t\tb"],
      expected: ["a%09%09%09%09%09%09b", "a\\t\\t\\t\\t\\t\\tb", "a\t\t\t\t\t\tb"],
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
  for (const { writer, secret, printed, expected } of [
    {
      writer: "a URL parser in a query",
      secret: "pass'word-1",
      printed: "?key=pass%27word-1",
      expected: "?key=[secret]",
    },
    {
      writer: "a URL parser in a query with a bar",
      secret: "ab|cd efgh",
      printed: "?key=ab|cd%20efgh",
      expected: "?key=[secret]",
    },
    {
      writer: "a URL parser in a query with braces",
      secret: "tok{en} 12345",
      printed: "?key=tok{en}%2012345",
      expected: "?key=[secret]",
    },
    {
      writer: "a URL parser in a query that a # ends",
      secret: "tok{en}#1 2345",
      printed: "?key=tok{en}#1%202345",
      expected: "?key=[secret]",
    },
    {
      writer: "a URL parser in the query part of an address",
      secret: "tok{en}#1 2345",
      printed: "?key=tok{en}%231%202345",
      expected: "?key=[secret]",
    },
    {
      writer: "a URL parser in a path with a part of two dots",
      secret: "tok{e'n}/../1|2",
      printed: "https://host/tok%7Be'n%7D/../1|2/",
      expected: "https://host/[secret]/",
    },
    {
      writer: "a URL parser in a password",
      secret: "p@ss/w'ord",
      printed: "https://me:p%40ss%2Fw'ord@host/",
      expected: "https://me:[secret]@host/",
    },
    {
      writer: "a form",
      secret: "abc def~ghij",
      printed: "k=abc+def%7Eghij",
      expected: "k=[secret]",
    },
    {
      writer: "an RFC 3986 encoder",
      secret: "abc! (def)*'g",
      printed: "k=abc%21%20%28def%29%2A%27g",
      expected: "k=[secret]",
    },
    {
      writer: "an RFC 3986 encoder that writes a space as +",
      secret: "abc! (def)*'g",
      printed: "k=abc%21+%28def%29%2A%27g",
      expected: "k=[secret]",
    },
    {
      writer: "an encoder with small hex digits",
      secret: "abc/defghij",
      printed: "k=abc%2fdefghij",
      expected: "k=[secret]",
    },
    {
      writer: "a JSON encoder that escapes a slash",
      secret: "abc/def+ghij==",
      printed: String.raw`"abc\/def+ghij=="`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that escapes the characters of HTML",
      secret: "abc&def<ghij>",
      printed: String.raw`"abc\u0026def\u003cghij\u003e"`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that writes ASCII only",
      secret: "caf\u00e9/code",
      printed: String.raw`"caf\u00e9/code"`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that writes ASCII only and escapes a slash",
      secret: "caf\u00e9/code",
      printed: String.raw`"caf\u00e9\/code"`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that escapes a plus",
      secret: "abc+def/ghij",
      printed: String.raw`"abc\u002Bdef/ghij"`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that escapes the characters of HTML in capital hex digits",
      secret: "abc&def<ghij>",
      printed: String.raw`"abc\u0026def\u003Cghij\u003E"`,
      expected: '"[secret]"',
    },
    {
      writer: "a JSON encoder that escapes quotes and writes ASCII only in capital hex digits",
      secret: "p\u00e4ss\"'`\\word",
      printed: String.raw`"p\u00E4ss\u0022\u0027\u0060\\word"`,
      expected: '"[secret]"',
    },
  ]) {
    test(`D-PO5-06: replaces a secret as ${writer} writes it`, () => {
      // arrange
      const spellings = secretSpellings([secret]);

      // act
      const shown = redactSecrets(printed, spellings);

      // assert
      assert.strictEqual(shown, expected);
    });
  }

  test("D-PO5-06: leaves a secret inside base64, as in a Basic header", () => {
    // arrange
    const text = `Basic ${Buffer.from("user:abcdefgh:ij").toString("base64")}`;

    // act
    const shown = redactSecrets(text, secretSpellings(["abcdefgh:ij"]));

    // assert
    assert.strictEqual(shown, text);
  });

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
