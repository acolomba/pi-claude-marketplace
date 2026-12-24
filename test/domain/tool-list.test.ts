import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  disallowedToolTokens,
  mapToolListText,
  memoryTools,
  splitToolList,
  toolListEntries,
  toolNameOf,
} from "../../extensions/pi-claude-marketplace/domain/tool-list.ts";

describe("splitToolList", () => {
  for (const { label, value, entries } of [
    { label: "no value", value: undefined, entries: [] },
    { label: "a blank value", value: "   ", entries: [] },
    { label: "names between spaces", value: "Read Grep  Glob", entries: ["Read", "Grep", "Glob"] },
    { label: "names between commas", value: "Read,Grep, Glob", entries: ["Read", "Grep", "Glob"] },
    {
      label: "a rule whose specifier holds spaces and a comma",
      value: "Bash(git log *, -n 1) Write",
      entries: ["Bash(git log *, -n 1)", "Write"],
    },
    { label: "empty parts", value: ",Read,, ,Write,", entries: ["Read", "Write"] },
    {
      label: "a bracketed list with quoted items",
      value: " [Read, 'Bash(rm *)', \"Write\"] ",
      entries: ["Read", "Bash(rm *)", "Write"],
    },
    { label: "a quote mark outside brackets", value: "'Read'", entries: ["'Read'"] },
    { label: "an unbalanced quote in brackets", value: "['Read]", entries: ["'Read"] },
    {
      label: "a closing parenthesis with none open",
      value: "Read) Write",
      entries: ["Read)", "Write"],
    },
    { label: "a parenthesis left open", value: "Bash(rm, Write", entries: ["Bash(rm, Write"] },
    {
      label: "a bracketed item whose open parenthesis keeps a trailing space",
      value: "[Bash(a ]",
      entries: ["Bash(a"],
    },
  ]) {
    test(`D-CF4-08: splits ${label}`, () => {
      // act
      const split = splitToolList(value);

      // assert
      assert.deepStrictEqual(split, entries);
    });
  }
});

describe("toolNameOf", () => {
  for (const { token, name } of [
    { token: "Write", name: "Write" },
    { token: "Bash(rm *)", name: "Bash" },
    { token: "Bash(", name: "Bash(" },
    { token: "(rm *)", name: "(rm *)" },
  ]) {
    test(`D-CF4-08: reads the tool of ${token} as ${name}`, () => {
      // act
      const toolName = toolNameOf(token);

      // assert
      assert.strictEqual(toolName, name);
    });
  }
});

describe("disallowedToolTokens", () => {
  for (const { label, value, tokens } of [
    { label: "*", value: "*", tokens: [] },
    { label: "*, Read", value: "*, Read", tokens: [] },
    { label: "Read, *", value: "Read, *", tokens: [] },
    { label: '[Read, "*"]', value: '[Read, "*"]', tokens: [] },
    { label: "*(*), Read", value: "*(*), Read", tokens: ["*(*)", "Read"] },
    { label: "G*, Read", value: "G*, Read", tokens: ["G*", "Read"] },
    { label: "mcp__*, Read", value: "mcp__*, Read", tokens: ["mcp__*", "Read"] },
    { label: "no value", value: undefined, tokens: [] },
  ]) {
    test(`D-RG17-08: a deny list of ${label} removes ${tokens.length} names`, () => {
      // act
      const denied = disallowedToolTokens(value);

      // assert
      assert.deepStrictEqual(denied, tokens);
    });
  }
});

describe("memoryTools", () => {
  for (const { memory, tools } of [
    { memory: "project", tools: ["Write", "Edit", "Read"] },
    { memory: "user", tools: ["Write", "Edit", "Read"] },
    { memory: "local", tools: [] },
    { memory: "Project", tools: [] },
    { memory: undefined, tools: [] },
  ]) {
    test(`D-RG15-01: the memory value ${String(memory)} adds ${tools.length} tools`, () => {
      // act
      const added = memoryTools(memory);

      // assert
      assert.deepStrictEqual(added, tools);
    });
  }
});

describe("mapToolListText", () => {
  for (const { label, value, changed } of [
    { label: "a text", value: "Read, Bash", changed: "<Read, Bash>" },
    {
      label: "each text of a list and drops its other items",
      value: ["Read", 7, "Bash(ls, x)", null, { Write: "x" }],
      changed: ["<Read>", "<Bash(ls, x)>"],
    },
  ]) {
    test(`changes ${label}`, () => {
      // act
      const mapped = mapToolListText(value, (text) => `<${text}>`);

      // assert
      assert.deepStrictEqual(mapped, changed);
    });
  }

  for (const value of [undefined, null, 7, { Read: "x" }]) {
    test(`returns ${JSON.stringify(value)} as it is`, () => {
      // act
      const mapped = mapToolListText(value, (text) => `<${text}>`);

      // assert
      assert.strictEqual(mapped, value);
    });
  }
});

describe("toolListEntries", () => {
  for (const { label, value, entries } of [
    { label: "a string", value: "Bash(rm *), Write", entries: ["Bash(rm *)", "Write"] },
    { label: "a list", value: ["Read", "Bash(echo *)"], entries: ["Read", "Bash(echo *)"] },
    {
      label: "a list whose items hold several names",
      value: ["Read Grep", "Write"],
      entries: ["Read", "Grep", "Write"],
    },
    {
      label: "a list with an item that is no string",
      value: ["Read", 42, "Write"],
      entries: ["Read", "Write"],
    },
    {
      label: "a list with an item whose parenthesis is not closed",
      value: ["Bash(git push", "Write"],
      entries: ["Bash(git push", "Write"],
    },
    {
      label: "a string whose parenthesis is not closed",
      value: "Bash(git push, Write",
      entries: ["Bash(git push, Write"],
    },
    { label: "a bare *", value: "* # every tool", entries: ["*", "#", "every", "tool"] },
    { label: "a * in brackets", value: "[*]", entries: [] },
    { label: "a * at the start of brackets", value: "[*, Read, Bash]", entries: ["Read", "Bash"] },
    {
      label: "a * between two names in brackets",
      value: "[Read, *, Bash]",
      entries: ["Read", "*", "Bash"],
    },
    { label: "a list that holds *", value: ["*"], entries: ["*"] },
    { label: "an empty list", value: [], entries: [] },
    { label: "an empty string", value: "", entries: [] },
    { label: "a number", value: 42, entries: [] },
    { label: "a mapping", value: { Write: true }, entries: [] },
    { label: "no value", value: undefined, entries: [] },
  ]) {
    test(`D-RG5-04: lists the entries of ${label}`, () => {
      // act
      const listed = toolListEntries(value);

      // assert
      assert.deepStrictEqual(listed, entries);
    });
  }
});
