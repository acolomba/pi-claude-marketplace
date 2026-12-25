import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  fillMcpToolInput,
  isMcpInputTooDeep,
  mcpToolInputKey,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-input.ts";

const PAYLOAD = {
  tool_name: "Bash",
  "dotted.key": "hidden",
  tool_input: {
    command: "touch file",
    _x: "underscore",
    A9: "letters",
    0: "zero",
    "": "empty key",
    "a.b": "hidden",
    items: [{ id: 1 }, "second"],
    none: null,
    off: false,
    ratio: 1.5,
    absent: undefined,
  },
};

describe("fillMcpToolInput", () => {
  for (const text of [
    "",
    "plain text",
    "${}",
    "${ tool_name }",
    "${0}",
    "${tool-name}",
    "${.tool_name}",
    "${tool_name:-x}",
    "${tool_input.a-b}",
    "${tool_name",
    "$tool_name",
    "${tool name}",
    "${tool/name}",
    "${tool:name}",
    "${tool$name}",
    "${tool_nam\u00e9}",
    "${tool_input.items[0]}",
    "${tool@name}",
    "${tool{name}",
    "${tool\nname}",
  ]) {
    test(`D-RG14-02: sends ${JSON.stringify(text)} as written`, () => {
      // act
      const filled = fillMcpToolInput(text, PAYLOAD);

      // assert
      assert.strictEqual(filled, text);
    });
  }

  for (const { text, expected } of [
    { text: "${tool_name}", expected: "Bash" },
    { text: "${tool_name}: ${tool_input.command}", expected: "Bash: touch file" },
    { text: "${tool_${tool_name}}", expected: "${tool_Bash}" },
    { text: "$${tool_name}", expected: "$Bash" },
    { text: String.raw`\${tool_name}`, expected: String.raw`\Bash` },
    { text: "${tool_input._x}", expected: "underscore" },
    { text: "${tool_input.A9}", expected: "letters" },
    { text: "${tool_input.0}", expected: "zero" },
    { text: "${tool_input.}", expected: "empty key" },
    { text: "${tool_input.items}", expected: '[{"id":1},"second"]' },
    { text: "${tool_input.items.0}", expected: '{"id":1}' },
    { text: "${tool_input.items.0.id}", expected: "1" },
    { text: "${tool_input.items.1}", expected: "second" },
    { text: "${tool_input.items.length}", expected: "2" },
    { text: "${tool_input.items.2}", expected: "" },
    { text: "${tool_input.none}", expected: "" },
    { text: "${tool_input.absent}", expected: "" },
    { text: "${tool_input.none.x}", expected: "" },
    { text: "${tool_input.off}", expected: "false" },
    { text: "${tool_input.ratio}", expected: "1.5" },
    { text: "${tool_input.command.0}", expected: "" },
    { text: "${tool_input.command.length}", expected: "" },
    { text: "${TOOL_NAME}", expected: "" },
    { text: "${user_config.token}", expected: "" },
    { text: "${CLAUDE_PLUGIN_ROOT}", expected: "" },
    { text: "${__proto__.x}", expected: "" },
    { text: "${tool_input.__proto__.x}", expected: "" },
    { text: "${tool_input..A9}", expected: "" },
    { text: "${dotted.key}", expected: "" },
    { text: "${tool_input.a.b}", expected: "" },
    { text: "${constructor}", expected: "" },
  ]) {
    test(`D-RG14-02: fills ${text} as ${JSON.stringify(expected)}`, () => {
      // act
      const filled = fillMcpToolInput(text, PAYLOAD);

      // assert
      assert.strictEqual(filled, expected);
    });
  }

  test("D-RG14-02: a filled value is not read again", () => {
    // act
    const filled = fillMcpToolInput("${a}", { a: "$& ${b}", b: "again" });

    // assert
    assert.strictEqual(filled, "$& ${b}");
  });

  test("D-RG14-02: fills texts at every level and keeps keys and other types", () => {
    // arrange
    const declared = {
      "${tool_name}": "x",
      list: ["${tool_name}", 3, null, true],
      nested: { name: "${tool_name}" },
    };

    // act
    const filled = fillMcpToolInput(declared, PAYLOAD);

    // assert
    assert.deepStrictEqual(filled, {
      "${tool_name}": "x",
      list: ["Bash", 3, null, true],
      nested: { name: "Bash" },
    });
    assert.deepStrictEqual(declared.list, ["${tool_name}", 3, null, true]);
  });

  test("a key named __proto__ stays plain data", () => {
    // arrange
    const declared: unknown = JSON.parse('{"__proto__":{"polluted":"${tool_name}"}}');

    // act
    const filled = fillMcpToolInput(declared, PAYLOAD) as object;

    // assert
    assert.strictEqual(JSON.stringify(filled), '{"__proto__":{"polluted":"Bash"}}');
    assert.strictEqual(Object.getPrototypeOf(filled), Object.prototype);
    assert.strictEqual("polluted" in {}, false);
  });
});

describe("isMcpInputTooDeep", () => {
  for (const { kind, wrap } of [
    { kind: "objects", wrap: (inner: unknown): unknown => ({ inner }) },
    { kind: "lists", wrap: (inner: unknown): unknown => [inner] },
  ]) {
    for (const { levels, tooDeep } of [
      { levels: 1, tooDeep: false },
      { levels: 256, tooDeep: false },
      { levels: 257, tooDeep: true },
      { levels: 100_000, tooDeep: true },
    ]) {
      test(`D-RG14-05: ${levels} levels of ${kind} are ${tooDeep ? "too deep" : "allowed"}`, () => {
        // arrange
        let input: unknown = "text";
        for (let level = 0; level < levels; level++) {
          input = wrap(input);
        }

        // act
        const verdict = isMcpInputTooDeep(input);

        // assert
        assert.strictEqual(verdict, tooDeep);
      });
    }
  }

  test("D-RG14-05: an input of many members at one level is allowed", () => {
    // act
    const verdict = isMcpInputTooDeep({
      list: Array.from({ length: 1000 }, () => ({})),
      end: null,
    });

    // assert
    assert.strictEqual(verdict, false);
  });
});

describe("mcpToolInputKey", () => {
  for (const { name, input, key } of [
    { name: "no input", input: undefined, key: "{}" },
    { name: "an empty input", input: {}, key: "{}" },
    { name: "two members", input: { a: 1, b: 2 }, key: '{"a":1,"b":2}' },
    { name: "the same members in another order", input: { b: 2, a: 1 }, key: '{"b":2,"a":1}' },
  ]) {
    test(`D-RG14-05: the key of ${name} is ${key}`, () => {
      // act
      const inputKey = mcpToolInputKey(input);

      // assert
      assert.strictEqual(inputKey, key);
    });
  }

  test("D-RG14-05: every input that is too deep has one key", () => {
    // arrange
    let input: unknown = {};
    for (let level = 0; level < 100_000; level++) {
      input = { input };
    }

    // act
    const inputKey = mcpToolInputKey(input);

    // assert
    assert.strictEqual(inputKey, "too deep");
  });
});
