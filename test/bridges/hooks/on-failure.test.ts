import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isBrokenJson,
  onFailureBlock,
  type HookExitFacts,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { BucketAEvent } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

const COMMAND = "${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh";

const FAILED_REASON = `[${COMMAND}]: failed; blocking because onFailure is "block"\nboom`;

const CLEAN_EXIT = {
  startFailed: false,
  timedOut: false,
  exitCode: 0,
  stdout: "",
  stderr: "boom\n",
} satisfies HookExitFacts;

const NOOP = { kind: "noop" } satisfies HookExecResult;

function guardEntry(
  handler: Readonly<Record<string, unknown>>,
  claudeEvent: BucketAEvent = "UserPromptSubmit",
): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId: "guard-plugin",
    resolvedSource: asAbsolutePluginRoot("/plugins/guard-plugin"),
    claudeEvent,
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: COMMAND, ...handler },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  };
}

function observeDebug(t: import("node:test").TestContext): string[] {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (...parts: unknown[]) => {
    lines.push(parts.map(String).join(" "));
  });
  return lines;
}

describe("isBrokenJson", () => {
  for (const [stdout, broken] of [
    ['{"x":1}\n{"continue":true}', true],
    [" {not json}\n", true],
    ['{"x":1}\n{not json}', true],
    ['{"x":true}\n\n{"y":true}\n', false],
    ['{"continue":true}', false],
    ["all good", false],
    [" {not json\n", false],
  ] as const) {
    test(`recognizes ${JSON.stringify(stdout)} as ${broken ? "broken" : "valid"} output`, () => {
      // act
      const result = isBrokenJson(stdout);

      // assert
      assert.strictEqual(result, broken);
    });
  }
});

describe("onFailureBlock with onFailure block", () => {
  const entry = guardEntry({ onFailure: "block" });

  for (const { name, facts } of [
    {
      name: "a hook that cannot start",
      facts: { ...CLEAN_EXIT, startFailed: true, exitCode: null },
    },

    { name: "exit code 1", facts: { ...CLEAN_EXIT, exitCode: 1 } },
    { name: "an exit with no code", facts: { ...CLEAN_EXIT, exitCode: null } },
  ] as const) {
    test(`blocks with upstream's failed message for ${name}`, () => {
      // act
      const block = onFailureBlock(entry, facts, NOOP);

      // assert
      assert.deepStrictEqual(block, {
        kind: "block",
        reason: FAILED_REASON,
        suppressOriginalPrompt: true,
      });
    });
  }

  test("blocks an answer that failed validation even on exit zero", () => {
    // arrange
    const facts = { ...CLEAN_EXIT, stdout: '{"reason":42}' };

    // act
    const block = onFailureBlock(entry, facts, {
      kind: "noop",
      failure: { kind: "output", error: "invalid" },
    });

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: FAILED_REASON,
      suppressOriginalPrompt: true,
    });
  });

  test("says timed out for a hook that exits 0 after its timeout fired", () => {
    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, timedOut: true, exitCode: 0 }, NOOP);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: `[${COMMAND}]: timed out; blocking because onFailure is "block"\nboom`,
      suppressOriginalPrompt: true,
    });
  });

  test("says timed out for a hook its timeout killed", () => {
    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, timedOut: true, exitCode: null }, NOOP);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: `[${COMMAND}]: timed out; blocking because onFailure is "block"\nboom`,
      suppressOriginalPrompt: true,
    });
  });

  test("ends the message at the reason when the hook printed no stderr", () => {
    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, exitCode: 1, stderr: " \n" }, NOOP);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: `[${COMMAND}]: failed; blocking because onFailure is "block"`,
      suppressOriginalPrompt: true,
    });
  });

  test("quotes an absent command as empty brackets", () => {
    // arrange
    const commandless = { ...entry, handlerDecl: { type: "command", onFailure: "block" } };

    // act
    const block = onFailureBlock(commandless, { ...CLEAN_EXIT, exitCode: 1, stderr: "" }, NOOP);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: '[]: failed; blocking because onFailure is "block"',
      suppressOriginalPrompt: true,
    });
  });

  for (const { name, facts } of [
    { name: "exit 0 with a decision", facts: { ...CLEAN_EXIT, stdout: '{"decision":"approve"}' } },
    { name: "exit 0 with valid JSON", facts: { ...CLEAN_EXIT, stdout: '{"continue":true}' } },
    { name: "exit 0 with plain text", facts: { ...CLEAN_EXIT, stdout: "all good" } },
    {
      name: "exit 0 with text that opens a JSON object and does not close it",
      facts: { ...CLEAN_EXIT, stdout: " {not json\n" },
    },
    {
      name: "exit 0 with JSON lines",
      facts: { ...CLEAN_EXIT, stdout: '{"x":true}\n\n{"y":true}\n' },
    },
    { name: "exit 2", facts: { ...CLEAN_EXIT, exitCode: 2 } },
  ] as const) {
    test(`leaves ${name} to the wire protocol`, () => {
      // act
      const block = onFailureBlock(entry, facts, NOOP);

      // assert
      assert.strictEqual(block, undefined);
    });
  }

  test("leaves the JSON deny of a hook that exits 1 to apply with its own reason", (t) => {
    // arrange
    const lines = observeDebug(t);
    const deny = { kind: "block", reason: "no echo" } satisfies HookExecResult;

    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, exitCode: 1 }, deny);

    // assert
    assert.strictEqual(block, undefined);
    assert.deepStrictEqual(lines, [
      "[hooks] on-failure: the JSON block of a failed hook applies (guard-plugin/UserPromptSubmit)",
    ]);
  });

  test("blocks with the timed out message over the JSON deny of a hook its timeout killed", () => {
    // arrange
    const deny = { kind: "block", reason: "no echo" } satisfies HookExecResult;

    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, timedOut: true, exitCode: 1 }, deny);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: `[${COMMAND}]: timed out; blocking because onFailure is "block"\nboom`,
      suppressOriginalPrompt: true,
    });
  });

  test("blocks a hook that exits 1 whose JSON allows the call", () => {
    // arrange
    const allow = { kind: "mutate", permissionDecision: "allow" } satisfies HookExecResult;

    // act
    const block = onFailureBlock(entry, { ...CLEAN_EXIT, exitCode: 1 }, allow);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: FAILED_REASON,
      suppressOriginalPrompt: true,
    });
  });
});

describe("onFailureBlock for HTTP hooks", () => {
  const url = "https://user:pass@hooks.example/guard?trace=hidden#private";

  for (const { flag, timedOut, stderr, reason } of [
    {
      flag: "async",
      timedOut: false,
      stderr: `HTTP 500 from ${url}`,
      reason:
        '[https://hooks.example/guard]: failed; blocking because onFailure is "block"\nHTTP 500 from https://hooks.example/guard',
    },
    {
      flag: "asyncRewake",
      timedOut: true,
      stderr: "",
      reason: '[https://hooks.example/guard]: timed out; blocking because onFailure is "block"',
    },
  ]) {
    test(`blocks a failed HTTP hook even with ${flag}`, () => {
      // arrange
      const entry = guardEntry({ type: "http", url, onFailure: "block", [flag]: true });
      const facts = { ...CLEAN_EXIT, exitCode: null, timedOut, stderr };
      const answer = {
        kind: "noop",
        failure: { kind: "http", error: stderr },
      } satisfies HookExecResult;

      // act
      const block = onFailureBlock(entry, facts, answer);

      // assert
      assert.deepStrictEqual(block, { kind: "block", reason, suppressOriginalPrompt: true });
    });
  }

  for (const event of ["Stop", "SubagentStop"] as const) {
    test(`ignores onFailure on an HTTP ${event} hook`, () => {
      // arrange
      const entry = guardEntry({ type: "http", url, onFailure: "block" }, event);
      const facts = { ...CLEAN_EXIT, exitCode: 1 };

      // act
      const block = onFailureBlock(entry, facts, NOOP);

      // assert
      assert.strictEqual(block, undefined);
    });
  }

  test("keeps an explicit HTTP block reason", () => {
    // arrange
    const entry = guardEntry({ type: "http", url, onFailure: "block" });
    const facts = { ...CLEAN_EXIT, exitCode: 1 };
    const deny = { kind: "block", reason: "denied" } satisfies HookExecResult;

    // act
    const block = onFailureBlock(entry, facts, deny);

    // assert
    assert.strictEqual(block, undefined);
  });
});

describe("onFailureBlock for MCP tool hooks", () => {
  const facts = {
    ...CLEAN_EXIT,
    startFailed: true,
    exitCode: null,
    stderr: "The MCP tool returned an error.",
    strict: { tail: " and nobody answered.", detail: "Ask the user." },
  } satisfies HookExitFacts;

  function mcpEntry(handler: Readonly<Record<string, unknown>>): RoutingEntry {
    return guardEntry({ type: "mcp_tool", server: "guard", tool: "check", ...handler });
  }

  for (const onFailure of ["block", "bogus", "", 1, null]) {
    test(`D-RG14-05: blocks a failed hook whose onFailure is ${JSON.stringify(onFailure)}`, () => {
      // act
      const block = onFailureBlock(mcpEntry({ onFailure }), facts, NOOP);

      // assert
      assert.deepStrictEqual(block, {
        kind: "block",
        reason:
          '[guard/check]: failed; blocking because onFailure is "block" and nobody answered.\nAsk the user.',
        suppressOriginalPrompt: true,
      });
    });
  }

  for (const { name, handler } of [
    { name: "no onFailure", handler: {} },
    { name: "onFailure continue", handler: { onFailure: "continue" } },
  ]) {
    test(`D-RG14-05: changes nothing for a failed hook with ${name}`, () => {
      // act
      const block = onFailureBlock(mcpEntry(handler), facts, NOOP);

      // assert
      assert.strictEqual(block, undefined);
    });
  }

  test("D-RG14-05: ends the message at the first line after a timeout", () => {
    // arrange
    const late = { ...facts, timedOut: true, strict: { ...facts.strict, detail: "" } };

    // act
    const block = onFailureBlock(mcpEntry({ onFailure: "block" }), late, NOOP);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason:
        '[guard/check]: timed out; blocking because onFailure is "block" and nobody answered.',
      suppressOriginalPrompt: true,
    });
  });
});

describe("onFailureBlock with an unknown onFailure", () => {
  for (const handler of [
    { type: "command", command: COMMAND },
    { type: "http", url: "https://hooks.example/guard" },
  ]) {
    for (const onFailure of ["Block", "", 1, null]) {
      test(`D-RG17-13: blocks a failed ${handler.type} hook whose onFailure is ${JSON.stringify(onFailure)}`, () => {
        // arrange
        const entry = guardEntry({ ...handler, onFailure });
        const name = handler.type === "http" ? handler.url : COMMAND;

        // act
        const block = onFailureBlock(entry, { ...CLEAN_EXIT, exitCode: 1, stderr: "" }, NOOP);

        // assert
        assert.deepStrictEqual(block, {
          kind: "block",
          reason: `[${name}]: failed; blocking because onFailure is "block"`,
          suppressOriginalPrompt: true,
        });
      });
    }
  }
});

describe("onFailureBlock without onFailure block", () => {
  for (const { name, handler } of [
    { name: "no onFailure", handler: {} },
    { name: "onFailure continue", handler: { onFailure: "continue" } },
  ] as const) {
    test(`changes nothing for a failing hook with ${name}`, () => {
      // act
      const block = onFailureBlock(guardEntry(handler), { ...CLEAN_EXIT, exitCode: 1 }, NOOP);

      // assert
      assert.strictEqual(block, undefined);
    });
  }

  for (const { name, entry, debugLine } of [
    {
      name: "a Stop hook",
      entry: guardEntry({ onFailure: "block" }, "Stop"),
      debugLine: '[hooks] on-failure: onFailure "block" ignored on Stop (guard-plugin/Stop)',
    },
    {
      name: "a SubagentStop hook (HEVT-06)",
      entry: guardEntry({ onFailure: "block" }, "SubagentStop"),
      debugLine:
        '[hooks] on-failure: onFailure "block" ignored on SubagentStop (guard-plugin/SubagentStop)',
    },
    {
      name: "an async hook",
      entry: guardEntry({ onFailure: "block", async: true }),
      debugLine:
        '[hooks] on-failure: onFailure "block" ignored on an async hook (guard-plugin/UserPromptSubmit)',
    },
    {
      name: "an asyncRewake hook",
      entry: guardEntry({ onFailure: "block", asyncRewake: true }),
      debugLine:
        '[hooks] on-failure: onFailure "block" ignored on an async hook (guard-plugin/UserPromptSubmit)',
    },
  ] as const) {
    test(`ignores onFailure block on ${name} with a debug line`, (t) => {
      // arrange
      const lines = observeDebug(t);

      // act
      const block = onFailureBlock(entry, { ...CLEAN_EXIT, exitCode: 1 }, NOOP);

      // assert
      assert.strictEqual(block, undefined);
      assert.deepStrictEqual(lines, [debugLine]);
    });
  }
});

describe("onFailureBlock for the exit 2 of a missing script (D-PG5-09)", () => {
  const stderr = "python3: can't open file '/x/gone.py': [Errno 2] No such file or directory\n";
  const facts = { ...CLEAN_EXIT, exitCode: 2, stderr } satisfies HookExitFacts;
  const missing = { kind: "noop", failure: { kind: "missing-script", stderr } } as const;

  test("blocks a prompt hook with onFailure block, ending with the trimmed stderr", () => {
    // act
    const block = onFailureBlock(guardEntry({ onFailure: "block" }), facts, missing);

    // assert
    assert.deepStrictEqual(block, {
      kind: "block",
      reason: `[${COMMAND}]: failed; blocking because onFailure is "block"\n${stderr.trim()}`,
      suppressOriginalPrompt: true,
    });
  });

  test("ignores onFailure block on a Stop hook with a debug line", (t) => {
    // arrange
    const lines = observeDebug(t);

    // act
    const block = onFailureBlock(guardEntry({ onFailure: "block" }, "Stop"), facts, missing);

    // assert
    assert.strictEqual(block, undefined);
    assert.deepStrictEqual(lines, [
      '[hooks] on-failure: onFailure "block" ignored on Stop (guard-plugin/Stop)',
    ]);
  });

  test("changes nothing for a prompt hook with no onFailure", () => {
    // act
    const block = onFailureBlock(guardEntry({}), facts, missing);

    // assert
    assert.strictEqual(block, undefined);
  });

  test("leaves an exit-2 block to apply as the wire protocol read it", () => {
    // arrange
    const stderrBlock = {
      kind: "block",
      reason: "denied",
      fromStderr: true,
    } satisfies HookExecResult;

    // act
    const block = onFailureBlock(guardEntry({ onFailure: "block" }), facts, stderrBlock);

    // assert
    assert.strictEqual(block, undefined);
  });
});

test("a Windows guard without Git Bash blocks a tool on failure", () => {
  // arrange
  const entry = guardEntry({}, "PreToolUse");
  const failure = { ...CLEAN_EXIT, blockWithoutBash: true, exitCode: 1 };

  // act
  const block = onFailureBlock(entry, failure, NOOP);

  // assert
  assert.deepStrictEqual(block, {
    kind: "block",
    reason: `[${COMMAND}]: failed; blocking because Git Bash wasn't found, so only exit code 0 or 2 counts as this hook's verdict.\nboom`,
    suppressOriginalPrompt: true,
  });
});

test("explains why a Windows guard that prints its command did not run", () => {
  // arrange
  const entry = guardEntry({}, "PreToolUse");
  const failure = { ...CLEAN_EXIT, blockWithoutBash: true, exitCode: 127, stderr: "" };

  // act
  const block = onFailureBlock(entry, failure, NOOP);

  // assert
  assert.deepStrictEqual(block, {
    kind: "block",
    reason: `[${COMMAND}]: failed; blocking because Git Bash wasn't found, so only exit code 0 or 2 counts as this hook's verdict. The hook ended with exit code 127. If its command is only quoted strings, PowerShell started no program.`,
    suppressOriginalPrompt: true,
  });
});
