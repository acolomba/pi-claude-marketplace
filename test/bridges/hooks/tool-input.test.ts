import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import {
  decodeHookToolInput,
  toHookToolInput,
  toolPaths,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts";

const CWD = "/workspace/project";
const HOME = "/workspace/home";

describe("toHookToolInput", () => {
  for (const { name, tool, input, expected } of [
    {
      name: "read path and line options",
      tool: "read",
      input: { path: "notes.txt", offset: 2, limit: 3 },
      expected: { file_path: `${CWD}/notes.txt`, offset: 2, limit: 3 },
    },
    {
      name: "read without optional lines",
      tool: "read",
      input: { path: "notes.txt" },
      expected: { file_path: `${CWD}/notes.txt` },
    },
    {
      name: "write content including empty text",
      tool: "write",
      input: { path: "~/notes.txt", content: "" },
      expected: { file_path: `${HOME}/notes.txt`, content: "" },
    },
    {
      name: "bash seconds as milliseconds",
      tool: "bash",
      input: { command: "echo ok", timeout: 0.25 },
      expected: { command: "echo ok", timeout: 250 },
    },
    {
      name: "powershell without timeout",
      tool: "powershell",
      input: { command: "Write-Output ok" },
      expected: { command: "Write-Output ok" },
    },
    {
      name: "custom input unchanged",
      tool: "Read",
      input: { path: "notes.txt" },
      expected: { path: "notes.txt" },
    },
    {
      name: "glob search without native cap",
      tool: "find",
      input: { pattern: "*.ts", path: "src", limit: 2 },
      expected: { pattern: "*.ts", path: "src" },
    },
    {
      name: "grep content with escaped literal",
      tool: "grep",
      input: { pattern: "a.b", literal: true, limit: 2 },
      expected: { pattern: "a\\.b", output_mode: "content", "-n": true, head_limit: 2 },
    },
  ]) {
    test(`forwards ${name}`, () => {
      // arrange
      const original = structuredClone(input);

      // act
      const hookInput = toHookToolInput(tool, input, CWD, HOME);

      // assert
      assert.deepStrictEqual(hookInput, expected);
      assert.deepStrictEqual(input, original);
      if (tool === "Read") {
        assert.strictEqual(hookInput, input);
      }
    });
  }

  test("keeps an at-prefixed path as written (D-PFL-02)", () => {
    // arrange
    const input = { path: "@types/x.d.ts", content: "" };

    // act
    const hookInput = toHookToolInput("write", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: `${CWD}/@types/x.d.ts`, content: "" });
  });

  for (const space of ["\u00a0", "\u202f", "\u3000"]) {
    test(`keeps the Unicode space U+${space.codePointAt(0)?.toString(16)} as written (D-PFL-02)`, () => {
      // arrange
      const input = { path: `a${space}b.md` };

      // act
      const hookInput = toHookToolInput("read", input, CWD, HOME);

      // assert
      assert.deepStrictEqual(hookInput, { file_path: `${CWD}/a${space}b.md` });
    });
  }

  test("expands no home path after a kept at sign (D-PFL-02)", () => {
    // arrange
    const input = { path: "@~/a" };

    // act
    const hookInput = toHookToolInput("read", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: `${CWD}/@~/a` });
  });

  test("keeps an absolute path outside the working folder (D-PFL-02)", () => {
    // arrange
    const input = { path: "/etc/../tmp/a.txt" };

    // act
    const hookInput = toHookToolInput("read", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: "/tmp/a.txt" });
  });

  test("places a parent-relative path against the working folder (D-PFL-02)", () => {
    // arrange
    const input = { path: "../x" };

    // act
    const hookInput = toHookToolInput("read", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: "/workspace/x" });
  });

  test("expands a bare home path", () => {
    // arrange
    const input = { path: "~" };

    // act
    const hookInput = toHookToolInput("read", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: HOME });
  });

  test("resolves a file URL", () => {
    // arrange
    const input = { path: "file:///workspace/project/note%20one.txt" };

    // act
    const hookInput = toHookToolInput("write", input, CWD, HOME);

    // assert
    assert.deepStrictEqual(hookInput, { file_path: `${CWD}/note one.txt`, content: undefined });
  });

  test("preserves a malformed native path for the hook", () => {
    // arrange
    const input = { path: null, extra: "kept" };

    // act
    const hookInput = toHookToolInput("read", input, CWD, HOME);

    // assert
    assert.strictEqual(hookInput, input);
  });

  for (const input of [undefined, null, []]) {
    test(`preserves malformed native input ${String(input)}`, () => {
      // act
      const hookInput = toHookToolInput("bash", input, CWD, HOME);

      // assert
      assert.strictEqual(hookInput, input);
    });
  }
});

describe("toolPaths", () => {
  for (const { requested, file } of [
    { requested: "~/notes.txt", file: `${HOME}/notes.txt` },
    { requested: "@notes.txt", file: `${CWD}/@notes.txt` },
    { requested: "@~/notes.txt", file: `${CWD}/@~/notes.txt` },
    { requested: "file:///workspace/project/note%20one.txt", file: `${CWD}/note one.txt` },
    { requested: "sub/../notes.txt", file: `${CWD}/notes.txt` },
    { requested: "file://host/notes.txt", file: `${CWD}/file:/host/notes.txt` },
  ]) {
    test(`resolves ${requested} to the file Pi's tools open, or its text when they refuse it`, () => {
      // act
      const resolved = toolPaths(requested, CWD, HOME);

      // assert
      assert.deepStrictEqual(resolved, [file]);
    });
  }

  for (const { requested, files } of [
    {
      requested: "~/wide\u00a0name.txt",
      files: [`${HOME}/wide\u00a0name.txt`, `${HOME}/wide name.txt`],
    },
    {
      requested: "file:///workspace/project/wide%C2%A0name.txt",
      files: [`${CWD}/wide\u00a0name.txt`, `${CWD}/wide name.txt`],
    },
    {
      requested: "Shot 9.41\u2009PM.png",
      files: [
        `${CWD}/Shot 9.41\u2009PM.png`,
        `${CWD}/Shot 9.41 PM.png`,
        `${CWD}/Shot 9.41\u202fPM.png`,
      ],
    },
    {
      requested: "l'\u00e9t\u00e9.txt",
      files: [
        `${CWD}/l'\u00e9t\u00e9.txt`,
        `${CWD}/l'e\u0301te\u0301.txt`,
        `${CWD}/l\u2019\u00e9t\u00e9.txt`,
        `${CWD}/l\u2019e\u0301te\u0301.txt`,
      ],
    },
  ]) {
    test(`gives ${JSON.stringify(requested)} each spelling that Pi's read tool tries, as written first`, () => {
      // act
      const resolved = toolPaths(requested, CWD, HOME);

      // assert
      assert.deepStrictEqual(resolved, files);
    });
  }

  for (const { requested, file } of [
    { requested: "~\\secret\\a.txt", file: "C:\\Users\\me\\secret\\a.txt" },
    { requested: "~/secret/a.txt", file: "C:\\Users\\me\\secret\\a.txt" },
    { requested: "~", file: "C:\\Users\\me" },
    { requested: "/c/Users/me/secret/a.txt", file: "C:\\Users\\me\\secret\\a.txt" },
    { requested: "/mnt/c/Users/me/secret/a.txt", file: "C:\\Users\\me\\secret\\a.txt" },
    { requested: "/cygdrive/d/a.txt", file: "D:\\a.txt" },
    { requested: "/c", file: "C:\\" },
    { requested: "//server/share/a.txt", file: "\\\\server\\share\\a.txt" },
    { requested: "/c\\a.txt", file: "C:\\c\\a.txt" },
    { requested: "/workspace/a.txt", file: "C:\\workspace\\a.txt" },
    { requested: "file:///C:/Users/me/a%20b.txt", file: "C:\\Users\\me\\a b.txt" },
    { requested: "src\\a.txt", file: "C:\\work\\src\\a.txt" },
  ]) {
    test(`resolves ${requested} on Windows to the file Pi's tools open`, () => {
      // act
      const resolved = toolPaths(requested, "C:\\work", "C:\\Users\\me", path.win32);

      // assert
      assert.deepStrictEqual(resolved, [file]);
    });
  }
});

describe("decodeHookToolInput", () => {
  test("preserves every native field of an unchanged translated echo", () => {
    // arrange
    const original = { path: "notes.txt", offset: 1, hidden: "native" };
    const hookInput = { file_path: `${CWD}/notes.txt`, offset: 1 };

    // act
    const decoded = decodeHookToolInput("read", original, hookInput, CWD, HOME);

    // assert
    assert.deepStrictEqual(decoded, { kind: "accepted", input: original });
    if (decoded.kind === "accepted") {
      assert.strictEqual(decoded.input, original);
    }
  });

  for (const { name, tool, original, candidate, expected } of [
    {
      name: "read replacement removes omitted options",
      tool: "read",
      original: { path: "before.txt", offset: 3, limit: 4 },
      candidate: { file_path: "after.txt", offset: 2 },
      expected: { path: `${CWD}/after.txt`, offset: 2 },
    },
    {
      name: "read replacement keeps a supplied limit",
      tool: "read",
      original: { path: "before.txt", offset: 3 },
      candidate: { file_path: "after.txt", limit: 2 },
      expected: { path: `${CWD}/after.txt`, limit: 2 },
    },
    {
      name: "read replacement ignores empty pages",
      tool: "read",
      original: { path: "before.txt" },
      candidate: { file_path: "after.txt", pages: "" },
      expected: { path: `${CWD}/after.txt` },
    },
    {
      name: "read replacement keeps an at-prefixed path as written (D-PFL-02)",
      tool: "read",
      original: { path: "before.txt" },
      candidate: { file_path: "@x" },
      expected: { path: `${CWD}/@x` },
    },
    {
      name: "write replacement keeps empty bytes",
      tool: "write",
      original: { path: "before.txt", content: "old" },
      candidate: { file_path: "after.txt", content: "" },
      expected: { path: `${CWD}/after.txt`, content: "" },
    },
    {
      name: "bash fractional seconds",
      tool: "bash",
      original: { command: "old", timeout: 5 },
      candidate: {
        command: "new",
        timeout: 1250,
        description: "display",
        run_in_background: false,
      },
      expected: { command: "new", timeout: 1.25 },
    },
    {
      name: "powershell replacement",
      tool: "powershell",
      original: { command: "old", timeout: 5 },
      candidate: { command: "new", dangerouslyDisableSandbox: false },
      expected: { command: "new" },
    },
    {
      name: "custom schema",
      tool: "custom",
      original: { file_path: "before" },
      candidate: { file_path: "after" },
      expected: { file_path: "after" },
    },
    {
      name: "glob search with native cap",
      tool: "find",
      original: { pattern: "*.ts", limit: 2 },
      candidate: { pattern: "*.md" },
      expected: { pattern: "*.md", limit: 2 },
    },
    {
      name: "grep equivalent content options",
      tool: "grep",
      original: { pattern: "old", limit: 3 },
      candidate: { pattern: "new", output_mode: "content", "-n": true, "-i": true, head_limit: 2 },
      expected: { pattern: "new", ignoreCase: true, limit: 2 },
    },
    {
      name: "native-shaped ls path and limit",
      tool: "ls",
      original: { path: "before", limit: 2 },
      candidate: { path: "after", limit: 3 },
      expected: { path: "after", limit: 3 },
    },
  ]) {
    test(`accepts ${name}`, () => {
      // arrange
      const unchanged = structuredClone(original);

      // act
      const decoded = decodeHookToolInput(tool, original, candidate, CWD, HOME);

      // assert
      assert.deepStrictEqual(decoded, { kind: "accepted", input: expected });
      assert.deepStrictEqual(original, unchanged);
    });
  }

  for (const { name, tool, candidate, category } of [
    { name: "null candidate", tool: "read", candidate: null, category: "shape" },
    { name: "array candidate", tool: "read", candidate: [], category: "shape" },
    {
      name: "prototype key",
      tool: "read",
      candidate: JSON.parse('{"__proto__":{},"file_path":"x"}') as unknown,
      category: "field",
    },
    {
      name: "constructor key",
      tool: "bash",
      candidate: { constructor: "x", command: "true" },
      category: "field",
    },
    {
      name: "prototype key",
      tool: "read",
      candidate: { prototype: "x", file_path: "after.txt" },
      category: "field",
    },
    {
      name: "unknown read field",
      tool: "read",
      candidate: { file_path: "x", max_bytes: "secret" },
      category: "field",
    },
    {
      name: "nonempty pages",
      tool: "read",
      candidate: { file_path: "x", pages: "1" },
      category: "field",
    },
    {
      name: "mixed supported and unrepresentable read fields",
      tool: "read",
      candidate: { file_path: "after.txt", offset: 2, pages: "1" },
      category: "field",
    },
    { name: "missing read path", tool: "read", candidate: { offset: 1 }, category: "value" },
    { name: "empty read path", tool: "read", candidate: { file_path: "" }, category: "value" },
    {
      name: "malformed read file URL",
      tool: "read",
      candidate: { file_path: "file:///tmp/%ZZ" },
      category: "value",
    },
    {
      name: "read file URL with a remote host",
      tool: "read",
      candidate: { file_path: "file://remotehost/tmp/secret" },
      category: "value",
    },
    {
      name: "fractional offset",
      tool: "read",
      candidate: { file_path: "x", offset: 1.5 },
      category: "value",
    },
    {
      name: "negative limit",
      tool: "read",
      candidate: { file_path: "x", limit: -1 },
      category: "value",
    },
    {
      name: "missing write content",
      tool: "write",
      candidate: { file_path: "x" },
      category: "value",
    },
    {
      name: "malformed write file URL",
      tool: "write",
      candidate: { file_path: "file:///tmp/%ZZ", content: "replacement" },
      category: "value",
    },
    {
      name: "write file URL with a remote host",
      tool: "write",
      candidate: { file_path: "file://remotehost/tmp/secret", content: "replacement" },
      category: "value",
    },
    {
      name: "unknown write field",
      tool: "write",
      candidate: { file_path: "x", content: "", encoding: "binary" },
      category: "field",
    },
    {
      name: "unknown shell field",
      tool: "bash",
      candidate: { command: "true", env: { secret: "x" } },
      category: "field",
    },
    { name: "missing shell command", tool: "bash", candidate: {}, category: "value" },
    {
      name: "non-string description",
      tool: "bash",
      candidate: { command: "true", description: 1 },
      category: "value",
    },
    {
      name: "background shell",
      tool: "bash",
      candidate: { command: "true", run_in_background: true },
      category: "value",
    },
    {
      name: "sandbox override",
      tool: "bash",
      candidate: { command: "true", dangerouslyDisableSandbox: true },
      category: "value",
    },
    {
      name: "zero timeout",
      tool: "bash",
      candidate: { command: "true", timeout: 0 },
      category: "value",
    },
    {
      name: "timeout below native resolution",
      tool: "bash",
      candidate: { command: "true", timeout: Number.MIN_VALUE },
      category: "value",
    },
    {
      name: "infinite timeout",
      tool: "powershell",
      candidate: { command: "true", timeout: Infinity },
      category: "value",
    },
    {
      name: "oversized timeout",
      tool: "powershell",
      candidate: { command: "true", timeout: 2_147_483_648_000 },
      category: "value",
    },
    {
      name: "ls unknown field",
      tool: "ls",
      candidate: { path: "x", sort: "time" },
      category: "field",
    },
    { name: "ls nonstring path", tool: "ls", candidate: { path: 2 }, category: "value" },
    { name: "ls invalid limit", tool: "ls", candidate: { path: "x", limit: 0 }, category: "value" },
  ]) {
    test(`rejects ${name} without changing the original`, () => {
      // arrange
      const original = { path: "original.txt", command: "original", timeout: 2, content: "old" };
      const unchanged = structuredClone(original);

      // act
      const decoded = decodeHookToolInput(tool, original, candidate, CWD, HOME);

      // assert
      assert.deepStrictEqual(decoded, { kind: "ignored", category });
      assert.deepStrictEqual(original, unchanged);
    });
  }
});
