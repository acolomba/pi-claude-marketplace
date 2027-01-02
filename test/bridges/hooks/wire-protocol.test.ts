import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  normalizeClaudeStdout,
  parseHookStdout,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts";
import { BUCKET_A_EVENTS } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { BucketAEvent } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

const INVALID_ANSWER = {
  kind: "noop",
  failure: { kind: "output", error: "Hook JSON output validation failed" },
} as const;
const INVALID_JSON = {
  kind: "noop",
  failure: { kind: "output", error: "Invalid JSON hook output" },
} as const;

test("rejects a command block when continue has a nonboolean value", () => {
  // arrange
  const stdout = '{"continue":"yes","decision":"block","reason":"guard"}';

  // act
  const decision = parseHookStdout(0, stdout, "", "PreToolUse");

  // assert
  assert.deepStrictEqual(decision, INVALID_ANSWER);
});

test("blocks exit 2 with its trimmed stderr reason, marked, when stdout names no block reason", () => {
  // arrange
  const exitCode = 2;
  const stdout = '{"continue":false,"stopReason":"ignored stop"}';
  const stderr = "  denied by hook  ";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "block",
    reason: "denied by hook",
    fromStderr: true,
  });
});

test("blocks exit 2 with a marked stderr block and no reason when stderr is blank", () => {
  // arrange
  const exitCode = 2;
  const stdout = "plain text";
  const stderr = " \n ";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, { kind: "block", fromStderr: true });
});

for (const { name, stdout, reason } of [
  {
    name: "a block decision",
    stdout: '{"decision":"block","reason":"json block reason"}',
    reason: "json block reason",
  },
  {
    name: "a deny decision",
    stdout:
      '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"json deny reason"}}',
    reason: "json deny reason",
  },
]) {
  test(`blocks exit 2 with the reason of ${name} over stderr, unmarked (D-CF5-11)`, () => {
    // act
    const hookOutcome = parseHookStdout(2, stdout, "stderr reason\n", "PreToolUse");

    // assert
    assert.deepStrictEqual(hookOutcome, { kind: "block", reason });
  });
}

test("blocks exit 2 with stderr when the stdout block decision has no reason", () => {
  // act
  const hookOutcome = parseHookStdout(2, '{"decision":"block"}', "stderr reason\n", "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "block",
    reason: "stderr reason",
    fromStderr: true,
  });
});

const MISSING_STDERR =
  "python3: can't open file '/x/gone.py': [Errno 2] No such file or directory\n";

describe("the exit 2 of a missing script (D-PG5-08)", () => {
  for (const claudeEvent of ["Stop", "SubagentStop", "UserPromptSubmit"] as const) {
    for (const { name, stdout, stderr } of [
      { name: "an interpreter that cannot open its file", stdout: "", stderr: MISSING_STDERR },
      { name: "a blank stdout", stdout: " \n\t", stderr: MISSING_STDERR },
      { name: "a shell's no such file", stdout: "", stderr: "sh: /x/gone.sh: no such file" },
      { name: "an upper-case report", stdout: "", stderr: "CAN'T OPEN /x/gone.py" },
      {
        name: "a capitalized No such file or directory",
        stdout: "",
        stderr: "bash: /x/gone.sh: No such file or directory",
      },
    ]) {
      test(`passes on ${claudeEvent} with ${name}, carrying the stderr as written`, () => {
        // act
        const hookOutcome = parseHookStdout(2, stdout, stderr, claudeEvent);

        // assert
        assert.deepStrictEqual(hookOutcome, {
          kind: "noop",
          failure: { kind: "missing-script", stderr },
        });
      });
    }
  }

  test("reports a missing script in a debug line", (t) => {
    // arrange
    const lines = captureDebugLog(t);

    // act
    parseHookStdout(2, "", MISSING_STDERR, "Stop");

    // assert
    assert.deepStrictEqual(lines, [
      "[hooks] wire-protocol: exit 2 of a missing script on Stop; defaulting to noop",
    ]);
  });

  for (const { name, stdout, stderr, hookOutcome } of [
    {
      name: "any text on stdout",
      stdout: "partial output",
      stderr: MISSING_STDERR,
      hookOutcome: { kind: "block", reason: MISSING_STDERR.trim(), fromStderr: true },
    },
    {
      name: "a JSON object on stdout",
      stdout: "{}",
      stderr: MISSING_STDERR,
      hookOutcome: { kind: "block", reason: MISSING_STDERR.trim(), fromStderr: true },
    },
    {
      name: "a stderr that names no missing file",
      stdout: "",
      stderr: "permission denied",
      hookOutcome: { kind: "block", reason: "permission denied", fromStderr: true },
    },
    {
      name: "an empty stderr",
      stdout: "",
      stderr: "",
      hookOutcome: { kind: "block", fromStderr: true },
    },
  ] satisfies { name: string; stdout: string; stderr: string; hookOutcome: HookExecResult }[]) {
    test(`keeps the exit-2 block of a prompt hook with ${name}`, () => {
      // act
      const outcome = parseHookStdout(2, stdout, stderr, "UserPromptSubmit");

      // assert
      assert.deepStrictEqual(outcome, hookOutcome);
    });
  }

  test("leaves PermissionRequest unanswered on exit 2", () => {
    // act
    const outcome = parseHookStdout(2, "", "stop echo", "PermissionRequest");

    // assert
    assert.deepStrictEqual(outcome, { kind: "noop" });
  });

  for (const claudeEvent of BUCKET_A_EVENTS.filter(
    (event) =>
      event !== "Stop" &&
      event !== "SubagentStop" &&
      event !== "UserPromptSubmit" &&
      event !== "WorktreeCreate" &&
      event !== "PermissionRequest",
  )) {
    test(`keeps the exit-2 block of a missing script on ${claudeEvent}`, () => {
      // act
      const hookOutcome = parseHookStdout(2, "", MISSING_STDERR, claudeEvent);

      // assert
      assert.deepStrictEqual(hookOutcome, {
        kind: "block",
        reason: MISSING_STDERR.trim(),
        fromStderr: true,
      });
    });
  }

  for (const exitCode of [1, 127, null]) {
    test(`reads an exit ${String(exitCode)} with a missing-file stderr as a failed exit`, () => {
      // act
      const hookOutcome = parseHookStdout(exitCode, "", MISSING_STDERR, "Stop");

      // assert
      assert.deepStrictEqual(hookOutcome, {
        kind: "noop",
        failure: { kind: "exit", stderr: MISSING_STDERR },
      });
    });
  }
});

for (const { name, stdout, hookOutcome } of [
  {
    name: "a deny decision",
    stdout:
      '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no echo"}}',
    hookOutcome: { kind: "block", reason: "no echo" },
  },
  {
    name: "a block decision",
    stdout: '{"decision":"block","reason":"r"}',
    hookOutcome: { kind: "block", reason: "r" },
  },
]) {
  test(`applies ${name} that a hook prints before it exits 1 (D-CF5-11)`, (t) => {
    // arrange
    const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
    const hadDebug = Object.hasOwn(process.env, debugKey);
    const previousDebug = process.env[debugKey];
    process.env[debugKey] = "1";
    t.after(() => {
      if (hadDebug) {
        process.env[debugKey] = previousDebug;
      } else {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      }
    });
    const consoleErrorSpy = t.mock.method(console, "error", () => undefined);

    // act
    const parsed = parseHookStdout(1, stdout, "ignored stderr", "PreToolUse");

    // assert
    assert.deepStrictEqual(parsed, hookOutcome);
    assert.deepStrictEqual(
      consoleErrorSpy.mock.calls.map(({ arguments: consoleArguments }) => consoleArguments),
      [["[hooks] wire-protocol: non-zero exit (1); applying its JSON output"]],
    );
  });
}

for (const { name, stdout } of [
  { name: "empty", stdout: "" },
  { name: "plain", stdout: "denied, sort of" },
  { name: "unterminated JSON", stdout: '{"decision":"block"' },
  { name: "braced text that does not parse", stdout: "{not json}" },
  { name: "a JSON array", stdout: '["deny"]' },
  { name: "JSON null", stdout: "null" },
]) {
  test(`carries the stderr of exit 1 with ${name} stdout as a failure (D-PG5-10)`, () => {
    // act
    const hookOutcome = parseHookStdout(1, stdout, "\nboom \n", "PreToolUse");

    // assert
    assert.deepStrictEqual(hookOutcome, {
      kind: "noop",
      failure: { kind: "exit", stderr: "\nboom \n" },
    });
  });
}

test("carries the failure of another nonzero exit and reports its semantic diagnostic", (t) => {
  // arrange
  const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
  const hadDebug = Object.hasOwn(process.env, debugKey);
  const previousDebug = process.env[debugKey];
  process.env[debugKey] = "1";
  t.after(() => {
    if (hadDebug) {
      process.env[debugKey] = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  const consoleErrorSpy = t.mock.method(console, "error", () => undefined);
  const exitCode = 7;
  const stdout = "ignored plain stdout";
  const stderr = "exit seven";
  let hookOutcome: HookExecResult | undefined;
  let thrown: unknown;

  // act
  try {
    hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");
  } catch (error) {
    thrown = error;
  }

  // assert
  assert.equal(thrown, undefined);
  assert.deepStrictEqual(hookOutcome, {
    kind: "noop",
    failure: { kind: "exit", stderr: "exit seven" },
  });
  const diagnostic = String(consoleErrorSpy.mock.calls[0]?.arguments[0]);
  assert.deepEqual(
    {
      callCount: consoleErrorSpy.mock.callCount(),
      argumentCount: consoleErrorSpy.mock.calls[0]?.arguments.length,
      hookDestination: diagnostic.startsWith("[hooks] "),
      category: diagnostic.includes("non-zero exit (7)"),
      outcome: diagnostic.includes("defaulting to noop"),
    },
    {
      callCount: 1,
      argumentCount: 1,
      hookDestination: true,
      category: true,
      outcome: true,
    },
  );
});

test("carries the failure of a signal-kill exit, ignoring its JSON, and reports it", (t) => {
  // arrange
  const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
  const hadDebug = Object.hasOwn(process.env, debugKey);
  const previousDebug = process.env[debugKey];
  process.env[debugKey] = "1";
  t.after(() => {
    if (hadDebug) {
      process.env[debugKey] = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  const consoleErrorSpy = t.mock.method(console, "error", () => undefined);
  const exitCode = null;
  const stdout = '{"continue":false,"stopReason":"ignored stop"}';
  const stderr = "killed";
  let hookOutcome: HookExecResult | undefined;
  let thrown: unknown;

  // act
  try {
    hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");
  } catch (error) {
    thrown = error;
  }

  // assert
  assert.equal(thrown, undefined);
  assert.deepStrictEqual(hookOutcome, {
    kind: "noop",
    failure: { kind: "exit", stderr: "killed" },
  });
  const diagnostic = String(consoleErrorSpy.mock.calls[0]?.arguments[0]);
  assert.deepEqual(
    {
      callCount: consoleErrorSpy.mock.callCount(),
      argumentCount: consoleErrorSpy.mock.calls[0]?.arguments.length,
      hookDestination: diagnostic.startsWith("[hooks] "),
      category: diagnostic.includes("non-zero exit"),
      detail: diagnostic.includes("signal-kill"),
      outcome: diagnostic.includes("defaulting to noop"),
    },
    {
      callCount: 1,
      argumentCount: 1,
      hookDestination: true,
      category: true,
      detail: true,
      outcome: true,
    },
  );
});

for (const claudeEvent of [
  "UserPromptSubmit",
  "SessionStart",
  "UserPromptExpansion",
  "PostModelSwitch",
] as const) {
  test(`reads plain stdout on exit 0 as ${claudeEvent} additional context (D-CF5-13)`, () => {
    // act
    const hookOutcome = parseHookStdout(0, "  plain words\n", "ignored stderr", claudeEvent);

    // assert
    assert.deepStrictEqual(hookOutcome, { kind: "mutate", additionalContext: "plain words" });
  });
}

for (const { name, stdout } of [
  { name: "a JSON array", stdout: '["a","b"]' },
  { name: "a quoted JSON string", stdout: '"quoted"' },
  { name: "an unclosed brace", stdout: "{not closed" },
]) {
  test(`reads ${name} on exit 0 as plain UserPromptSubmit context (D-CF5-13)`, () => {
    // act
    const hookOutcome = parseHookStdout(0, stdout, "", "UserPromptSubmit");

    // assert
    assert.deepStrictEqual(hookOutcome, { kind: "mutate", additionalContext: stdout });
  });
}

test("adds no context for UserPromptSubmit stdout that is braced but not JSON", () => {
  // act
  const hookOutcome = parseHookStdout(0, "{not json}", "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_JSON);
});

describe("parseHookStdout", () => {
  test("keeps exit 2 stderr when a model refusal supplies no reason", () => {
    // arrange
    const stdout =
      '{"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"deny"}}';

    // act
    const outcome = parseHookStdout(2, stdout, "quota exceeded\n", "PreModelSwitch");

    // assert
    assert.deepStrictEqual(outcome, { kind: "block", reason: "quota exceeded", fromStderr: true });
  });

  test("ignores plain PreModelSwitch output on success", () => {
    // arrange
    const stdout = "deny";

    // act
    const outcome = parseHookStdout(0, stdout, "", "PreModelSwitch");

    // assert
    assert.deepStrictEqual(outcome, { kind: "noop" });
  });

  test("reads the last nonblank WorktreeCreate line after it removes terminal colors", () => {
    // arrange
    const stdout = "/work/first\r\n  \u001b[32m/work/my topic\u001b[0m\r\n \u001b[0m\n";

    // act
    const outcome = parseHookStdout(0, stdout, "", "WorktreeCreate");

    // assert
    assert.deepStrictEqual(outcome, { kind: "mutate", worktreePath: "/work/my topic" });
  });

  test("reports a missing path when WorktreeCreate prints only blank lines", () => {
    // arrange
    const stdout = " \n\t\n";

    // act
    const outcome = parseHookStdout(0, stdout, "", "WorktreeCreate");

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "noop",
      failure: { kind: "output", error: "WorktreeCreate returned no path" },
    });
  });

  for (const exitCode of [1, 2, null]) {
    test(`rejects WorktreeCreate JSON when the exit code is ${String(exitCode)}`, () => {
      // arrange
      const stdout =
        '{"hookSpecificOutput":{"hookEventName":"WorktreeCreate","worktreePath":"/work/topic"}}';

      // act
      const outcome = parseHookStdout(exitCode, stdout, "failed\n", "WorktreeCreate");

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "noop",
        failure: { kind: "exit", stderr: "failed\n" },
      });
    });
  }
});

describe("normalizeClaudeStdout", () => {
  for (const { response, expected } of [
    { response: { continue: false }, expected: { kind: "noop" } },
    {
      response: { decision: "block", continue: false },
      expected: { kind: "block" },
    },
    {
      response: {
        reason: "policy",
        hookSpecificOutput: {
          hookEventName: "PreModelSwitch",
          permissionDecision: "deny",
          permissionDecisionReason: "",
        },
      },
      expected: { kind: "block", reason: "policy" },
    },
    {
      response: {
        hookSpecificOutput: { hookEventName: "PreModelSwitch", additionalContext: "ignored" },
      },
      expected: { kind: "noop" },
    },
    {
      response: {
        hookSpecificOutput: { hookEventName: "PreModelSwitch", permissionDecision: "ask" },
      },
      expected: { kind: "mutate", permissionDecision: "ask" },
    },
  ]) {
    test(`reads the model switch decision in ${JSON.stringify(response)}`, () => {
      // arrange
      const event = "PreModelSwitch";

      // act
      const outcome = normalizeClaudeStdout(response, event);

      // assert
      assert.deepStrictEqual(outcome, expected);
    });
  }

  test("blocks a model switch with the denial reason", () => {
    // arrange
    const response = {
      continue: false,
      reason: "fallback",
      systemMessage: "quota",
      hookSpecificOutput: {
        hookEventName: "PreModelSwitch",
        permissionDecision: "deny",
        permissionDecisionReason: "over budget",
      },
    };

    // act
    const outcome = normalizeClaudeStdout(response, "PreModelSwitch");

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "block",
      reason: "over budget",
      systemMessage: "quota",
    });
  });

  for (const permissionDecision of ["allow", "ask"]) {
    test(`keeps a PreModelSwitch ${permissionDecision} and its reason without changing tool input`, () => {
      // arrange
      const response = {
        hookSpecificOutput: {
          hookEventName: "PreModelSwitch",
          permissionDecision,
          permissionDecisionReason: "cache cost",
          updatedInput: { model: "another" },
        },
      };

      // act
      const outcome = normalizeClaudeStdout(response, "PreModelSwitch");

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "mutate",
        permissionDecision,
        permissionDecisionReason: "cache cost",
      });
    });
  }

  test("reads the path from a WorktreeCreate HTTP response", () => {
    // arrange
    const response = {
      continue: false,
      hookSpecificOutput: { hookEventName: "WorktreeCreate", worktreePath: "/work/topic" },
      systemMessage: "Ready",
    };

    // act
    const outcome = normalizeClaudeStdout(response, "WorktreeCreate");

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "mutate",
      worktreePath: "/work/topic",
      systemMessage: "Ready",
    });
  });

  test("ignores a worktree path on a different event", () => {
    // arrange
    const response = {
      hookSpecificOutput: { hookEventName: "SubagentStart", worktreePath: "/work/topic" },
    };

    // act
    const outcome = normalizeClaudeStdout(response, "SubagentStart");

    // assert
    assert.deepStrictEqual(outcome, { kind: "noop" });
  });
});

test("uses plain PreCompact stdout as instructions for this summary", () => {
  // arrange
  const stdout = "  Keep names.\n";

  // act
  const outcome = parseHookStdout(0, stdout, "unused", "PreCompact");

  // assert
  assert.deepStrictEqual(outcome, { kind: "mutate", compactionInstructions: "Keep names." });
});

for (const claudeEvent of [
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PostCompact",
  "SessionEnd",
  "Stop",
  "StopFailure",
  "SubagentStart",
  "SubagentStop",
  "Notification",
] as const) {
  test(`ignores plain stdout on exit 0 for ${claudeEvent} and reports it (D-CF5-13)`, (t) => {
    // arrange
    const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
    const hadDebug = Object.hasOwn(process.env, debugKey);
    const previousDebug = process.env[debugKey];
    process.env[debugKey] = "1";
    t.after(() => {
      if (hadDebug) {
        process.env[debugKey] = previousDebug;
      } else {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      }
    });
    const consoleErrorSpy = t.mock.method(console, "error", () => undefined);

    // act
    const hookOutcome = parseHookStdout(0, "plain words\n", "", claudeEvent);

    // assert
    assert.deepStrictEqual(hookOutcome, { kind: "noop" });
    assert.deepStrictEqual(
      consoleErrorSpy.mock.calls.map(({ arguments: consoleArguments }) => consoleArguments),
      [[`[hooks] wire-protocol: plain stdout ignored on ${claudeEvent}; defaulting to noop`]],
    );
  });
}

test("parses JSON stdout on exit 0 for UserPromptSubmit as for every event", () => {
  // act
  const hookOutcome = parseHookStdout(
    0,
    '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"json ctx"}}',
    "",
    "UserPromptSubmit",
  );

  // assert
  assert.deepStrictEqual(hookOutcome, { kind: "mutate", additionalContext: "json ctx" });
});

test("defaults empty UserPromptSubmit stdout on exit 0 to noop", () => {
  // act
  const hookOutcome = parseHookStdout(0, " \n", "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(hookOutcome, { kind: "noop" });
});

test("defaults zero exit with empty stdout to noop", () => {
  // arrange
  const exitCode = 0;
  const stdout = " \n\t ";
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepEqual(hookOutcome, { kind: "noop" });
});

test("defaults malformed JSON to noop and reports its semantic diagnostic", (t) => {
  // arrange
  const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
  const hadDebug = Object.hasOwn(process.env, debugKey);
  const previousDebug = process.env[debugKey];
  process.env[debugKey] = "1";
  t.after(() => {
    if (hadDebug) {
      process.env[debugKey] = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  const consoleErrorSpy = t.mock.method(console, "error", () => undefined);
  const exitCode = 0;
  const stdout = "{not-json}";
  const stderr = "ignored stderr";
  let hookOutcome: HookExecResult | undefined;
  let thrown: unknown;

  // act
  try {
    hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");
  } catch (error) {
    thrown = error;
  }

  // assert
  assert.equal(thrown, undefined);
  assert.deepStrictEqual(hookOutcome, INVALID_JSON);
  const diagnostic = String(consoleErrorSpy.mock.calls[0]?.arguments[0]);
  assert.deepEqual(
    {
      callCount: consoleErrorSpy.mock.callCount(),
      argumentCount: consoleErrorSpy.mock.calls[0]?.arguments.length,
      hookDestination: diagnostic.startsWith("[hooks] "),
      category: diagnostic.includes("JSON.parse failed"),
      outcome: diagnostic.includes("defaulting to noop"),
    },
    {
      callCount: 1,
      argumentCount: 1,
      hookDestination: true,
      category: true,
      outcome: true,
    },
  );
});

test("defaults a non-Error JSON parser failure to noop without throwing", (t) => {
  // arrange
  class ParserFailure implements Error {
    readonly name = "ParserFailure";
    readonly message = "parser unavailable";

    toString(): string {
      return this.message;
    }
  }

  const debugKey = "PI_CLAUDE_MARKETPLACE_DEBUG";
  const hadDebug = Object.hasOwn(process.env, debugKey);
  const previousDebug = process.env[debugKey];
  process.env[debugKey] = "1";
  t.after(() => {
    if (hadDebug) {
      process.env[debugKey] = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  const parserFailure: Error = new ParserFailure();
  t.mock.method(JSON, "parse", () => {
    throw parserFailure;
  });
  const consoleErrorSpy = t.mock.method(console, "error", () => undefined);
  const exitCode = 0;
  const stdout = '{"otherwise":"valid"}';
  const stderr = "ignored stderr";
  let hookOutcome: HookExecResult | undefined;
  let thrown: unknown;

  // act
  try {
    hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");
  } catch (error) {
    thrown = error;
  }

  // assert
  assert.equal(thrown, undefined);
  assert.deepStrictEqual(hookOutcome, INVALID_JSON);
  const diagnostic = String(consoleErrorSpy.mock.calls[0]?.arguments[0]);
  assert.deepStrictEqual(
    {
      callCount: consoleErrorSpy.mock.callCount(),
      argumentCount: consoleErrorSpy.mock.calls[0]?.arguments.length,
      hookDestination: diagnostic.startsWith("[hooks] "),
      category: diagnostic.includes("JSON.parse failed"),
      detail: diagnostic.includes("parser unavailable"),
      outcome: diagnostic.includes("defaulting to noop"),
    },
    {
      callCount: 1,
      argumentCount: 1,
      hookDestination: true,
      category: true,
      detail: true,
      outcome: true,
    },
  );
});

test("defaults a JSON primitive to noop", () => {
  // arrange
  const exitCode = 0;
  const stdout = "42";
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepEqual(hookOutcome, { kind: "noop" });
});

test("defaults JSON null to noop", () => {
  // arrange
  const exitCode = 0;
  const stdout = "null";
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepEqual(hookOutcome, { kind: "noop" });
});

test("gives top-level stop precedence over top-level block and nested output", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"continue":false,"stopReason":"top stop","decision":"block","reason":"top block","hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"nested deny","updatedInput":{"source":"nested mutation"}},"suppressOutput":true}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepEqual(hookOutcome, { kind: "stop", stopReason: "top stop" });
});

test("gives top-level block precedence over nested decisions", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"decision":"block","reason":"top block","hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"nested deny","updatedToolOutput":{"source":"nested mutation"}},"suppressOutput":true}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepEqual(hookOutcome, { kind: "block", reason: "top block" });
});

test("gives a nested deny precedence over every mutation field and keeps its context", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"nested deny","updatedInput":{"command":"ignored input"},"updatedToolOutput":{"content":"ignored output"},"additionalContext":"denied context"},"suppressOutput":true}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "block",
    reason: "nested deny",
    additionalContext: "denied context",
  });
});

test("rejects a wrong-type nested deny reason", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":["not","a","reason"],"updatedInput":{"command":"ignored input"}}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("returns updated input as an exact mutation", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"replacement input"}}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    updatedInput: { command: "replacement input" },
  });
});

test("returns updated tool output as an exact mutation", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":{"content":[{"type":"text","text":"replacement output"}],"isError":false}}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PostToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    updatedToolOutput: {
      content: [{ type: "text", text: "replacement output" }],
      isError: false,
    },
  });
});

test("keeps modern and legacy MCP output fields without choosing between them", () => {
  // arrange
  const stdout = JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      updatedToolOutput: false,
      updatedMCPToolOutput: [{ type: "text", text: "legacy" }],
    },
  });

  // act
  const hookOutcome = parseHookStdout(0, stdout, "", "PostToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    updatedToolOutput: false,
    updatedMCPToolOutput: [{ type: "text", text: "legacy" }],
  });
});

test("returns additional context as an exact mutation", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"replacement context"}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    additionalContext: "replacement context",
  });
});

test("retains an allow decision with its string reason", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","permissionDecisionReason":"approved by policy"}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    permissionDecision: "allow",
    permissionDecisionReason: "approved by policy",
  });
});

test("retains an ask decision with its string reason", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"confirm with the user"}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    permissionDecision: "ask",
    permissionDecisionReason: "confirm with the user",
  });
});

test("keeps PreToolUse fields and ignores a tool output before output suppression", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"combined input"},"updatedToolOutput":{"content":[{"type":"text","text":"combined output"}],"isError":true},"additionalContext":"combined context","permissionDecision":"allow","permissionDecisionReason":"combined approval"},"suppressOutput":true}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "mutate",
    updatedInput: { command: "combined input" },
    additionalContext: "combined context",
    permissionDecision: "allow",
    permissionDecisionReason: "combined approval",
  });
});

test("rejects wrong-type optional mutation fields without coercion", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":{"text":"not a string"},"permissionDecision":"allow","permissionDecisionReason":17}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("rejects a wrong-type top-level stop reason", () => {
  // arrange
  const exitCode = 0;
  const stdout = '{"continue":false,"stopReason":{"text":"not a string"}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("rejects a wrong-type top-level block reason", () => {
  // arrange
  const exitCode = 0;
  const stdout = '{"decision":"block","reason":false}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("honors output suppression when nested output has no mutation", () => {
  // arrange
  const exitCode = 0;
  const stdout = '{"hookSpecificOutput":{"hookEventName":"PreToolUse"},"suppressOutput":true}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, { kind: "noop", suppressOutput: true });
});

test("rejects null nested output and nonboolean output suppression", () => {
  // arrange
  const exitCode = 0;
  const stdout = '{"hookSpecificOutput":null,"suppressOutput":"true"}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("ignores unrecognized nested fields instead of widening the mutation whitelist", () => {
  // arrange
  const exitCode = 0;
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","replacementInput":{"command":"not allowed"},"replacementOutput":"not allowed","context":["not allowed"]}}';
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, { kind: "noop" });
});

test("returns the final noop outcome for an otherwise valid empty object", () => {
  // arrange
  const exitCode = 0;
  const stdout = "{}";
  const stderr = "ignored stderr";

  // act
  const hookOutcome = parseHookStdout(exitCode, stdout, stderr, "PreToolUse");

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "noop",
  });
});

for (const { name, stdout, hookOutcome } of [
  {
    name: "a block",
    stdout:
      '{"decision":"block","reason":"r","systemMessage":"shown","hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"ctx"}}',
    hookOutcome: { kind: "block", reason: "r", systemMessage: "shown", additionalContext: "ctx" },
  },
  {
    name: "a stop",
    stdout:
      '{"continue":false,"stopReason":"halt","systemMessage":"shown","hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"ctx"}}',
    hookOutcome: {
      kind: "stop",
      stopReason: "halt",
      systemMessage: "shown",
      additionalContext: "ctx",
    },
  },
  {
    name: "a mutation",
    stdout:
      '{"systemMessage":"shown","hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"x"},"additionalContext":"ctx"}}',
    hookOutcome: {
      kind: "mutate",
      updatedInput: { command: "x" },
      systemMessage: "shown",
      additionalContext: "ctx",
    },
  },
  {
    name: "a noop",
    stdout: '{"systemMessage":"shown","suppressOutput":true}',
    hookOutcome: { kind: "noop", suppressOutput: true, systemMessage: "shown" },
  },
]) {
  test(`keeps the system message and context on ${name} (D-CF5-13, D-CF5-14)`, () => {
    // act
    const parsed = parseHookStdout(0, stdout, "ignored stderr", "PreToolUse");

    // assert
    assert.deepStrictEqual(parsed, hookOutcome);
  });
}

test("keeps the stdout outputs on an exit-2 stderr block", () => {
  // act
  const hookOutcome = parseHookStdout(
    2,
    '{"systemMessage":"shown","hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"ctx"}}',
    "denied\n",
    "PreToolUse",
  );

  // assert
  assert.deepStrictEqual(hookOutcome, {
    kind: "block",
    reason: "denied",
    fromStderr: true,
    systemMessage: "shown",
    additionalContext: "ctx",
  });
});

for (const { name, exitCode, claudeEvent } of [
  { name: "exit 0", exitCode: 0, claudeEvent: "UserPromptExpansion" },
  { name: "exit 1", exitCode: 1, claudeEvent: "UserPromptExpansion" },
  { name: "a UserPromptSubmit exit 0", exitCode: 0, claudeEvent: "UserPromptSubmit" },
] as const) {
  test(`marks a block on ${name} whose hook suppresses the original prompt (D-PG6-20)`, () => {
    // act
    const hookOutcome = parseHookStdout(
      exitCode,
      `{"decision":"block","reason":"r","hookSpecificOutput":{"hookEventName":"${claudeEvent}","suppressOriginalPrompt":true,"additionalContext":"ctx"}}`,
      "ignored stderr",
      claudeEvent,
    );

    // assert
    assert.deepStrictEqual(hookOutcome, {
      kind: "block",
      reason: "r",
      suppressOriginalPrompt: true,
      additionalContext: "ctx",
    });
  });
}

for (const { name, exitCode, claudeEvent, stdout, hookOutcome } of [
  {
    name: "a non-true suppressOriginalPrompt on a block",
    exitCode: 0,
    claudeEvent: "UserPromptExpansion",
    stdout:
      '{"decision":"block","reason":"r","hookSpecificOutput":{"hookEventName":"UserPromptExpansion","suppressOriginalPrompt":"true"}}',
    hookOutcome: INVALID_ANSWER,
  },
  {
    name: "suppressOriginalPrompt on a stop",
    exitCode: 0,
    claudeEvent: "UserPromptExpansion",
    stdout:
      '{"continue":false,"hookSpecificOutput":{"hookEventName":"UserPromptExpansion","suppressOriginalPrompt":true}}',
    hookOutcome: { kind: "stop" },
  },
  {
    name: "suppressOriginalPrompt on an exit-2 block",
    exitCode: 2,
    claudeEvent: "UserPromptExpansion",
    stdout:
      '{"decision":"block","reason":"r","hookSpecificOutput":{"hookEventName":"UserPromptExpansion","suppressOriginalPrompt":true}}',
    hookOutcome: { kind: "block", reason: "r" },
  },
  {
    name: "suppressOriginalPrompt without a hookEventName",
    exitCode: 0,
    claudeEvent: "UserPromptSubmit",
    stdout:
      '{"decision":"block","reason":"r","hookSpecificOutput":{"suppressOriginalPrompt":true}}',
    hookOutcome: INVALID_ANSWER,
  },
  {
    name: "suppressOriginalPrompt under another event's hookEventName",
    exitCode: 0,
    claudeEvent: "UserPromptSubmit",
    stdout:
      '{"decision":"block","reason":"r","hookSpecificOutput":{"hookEventName":"UserPromptExpansion","suppressOriginalPrompt":true}}',
    hookOutcome: { kind: "block", reason: "r" },
  },
  {
    name: "suppressOriginalPrompt on an event that does not read it",
    exitCode: 0,
    claudeEvent: "PreToolUse",
    stdout:
      '{"decision":"block","reason":"r","hookSpecificOutput":{"hookEventName":"PreToolUse","suppressOriginalPrompt":true}}',
    hookOutcome: { kind: "block", reason: "r" },
  },
] satisfies ReadonlyArray<{
  readonly name: string;
  readonly exitCode: number;
  readonly claudeEvent: BucketAEvent;
  readonly stdout: string;
  readonly hookOutcome: HookExecResult;
}>) {
  test(`ignores ${name} (D-PG6-20)`, () => {
    // act
    const parsed = parseHookStdout(exitCode, stdout, "ignored stderr", claudeEvent);

    // assert
    assert.deepStrictEqual(parsed, hookOutcome);
  });
}

test("rejects a non-string system message and context", () => {
  // act
  const hookOutcome = parseHookStdout(
    0,
    '{"systemMessage":7,"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":["ctx"]}}',
    "ignored stderr",
    "PreToolUse",
  );

  // assert
  assert.deepStrictEqual(hookOutcome, INVALID_ANSWER);
});

test("PHRN-11: keeps a deferred call without forwarding its private reason or rewrite", () => {
  // arrange
  const stdout = JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "defer",
      permissionDecisionReason: "later",
      updatedInput: { command: "changed" },
    },
  });

  // act
  const result = parseHookStdout(0, stdout, "", "PreToolUse");

  // assert
  assert.deepStrictEqual(result, { kind: "mutate", permissionDecision: "defer" });
});

test("keeps a top-level block and message but no context from a different event", () => {
  // arrange
  const stdout = JSON.stringify({
    decision: "block",
    reason: "guard",
    systemMessage: "notice",
    hookSpecificOutput: { hookEventName: "Stop", additionalContext: "wrong event" },
  });

  // act
  const decision = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "guard", systemMessage: "notice" });
});

test("discards a nested denial and message from a different event", () => {
  // arrange
  const stdout = JSON.stringify({
    systemMessage: "notice",
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny" },
  });

  // act
  const decision = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "output", error: "Hook returned incorrect event name" },
  });
});

test("keeps two JSON log lines together as prompt context", () => {
  // arrange
  const stdout = '{"x":1}\n{"y":2}';

  // act
  const decision = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(decision, { kind: "mutate", additionalContext: stdout });
});

test("rejects several JSON lines when one gives a hook answer", () => {
  // arrange
  const stdout = '{"x":1}\n{"continue":true}';

  // act
  const decision = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(decision, INVALID_JSON);
});

test("ignores a permission decision supplied on a prompt", () => {
  // arrange
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","permissionDecision":"deny"}}';

  // act
  const decision = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("blocks a PreToolUse denial without a reason", () => {
  // arrange
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny"}}';

  // act
  const decision = parseHookStdout(0, stdout, "", "PreToolUse");

  // assert
  assert.deepStrictEqual(decision, { kind: "block" });
});

for (const hookEventName of ["SessionStart", "FileChanged"] as const) {
  test(`keeps the watch list from ${hookEventName}`, () => {
    // arrange
    const stdout = JSON.stringify({
      hookSpecificOutput: { hookEventName, watchPaths: ["/one", "/two"] },
    });

    // act
    const result = parseHookStdout(0, stdout, "", hookEventName);

    // assert
    assert.deepStrictEqual(result, { kind: "noop", watchPaths: ["/one", "/two"] });
  });
}

test("keeps the session actions of a start hook alongside the context", () => {
  // arrange
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"SessionStart","initialUserMessage":"begin","sessionTitle":"Review","reloadSkills":true,"additionalContext":"notes"}}';

  // act
  const result = parseHookStdout(0, stdout, "", "SessionStart");

  // assert
  assert.deepStrictEqual(result, {
    kind: "mutate",
    initialUserMessage: "begin",
    sessionTitle: "Review",
    reloadSkills: true,
    additionalContext: "notes",
  });
});

test("a prompt can rename the session but cannot start another prompt or reload skills", () => {
  // arrange
  const stdout =
    '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","initialUserMessage":"begin","sessionTitle":"Review","reloadSkills":true}}';

  // act
  const result = parseHookStdout(0, stdout, "", "UserPromptSubmit");

  // assert
  assert.deepStrictEqual(result, { kind: "noop", sessionTitle: "Review" });
});

test("a terminal sequence survives an otherwise empty hook answer", () => {
  // arrange
  const stdout = '{"terminalSequence":"\\u001b]0;Build\\u0007"}';

  // act
  const result = parseHookStdout(0, stdout, "", "Notification");

  // assert
  assert.deepStrictEqual(result, { kind: "noop", terminalSequence: "\u001b]0;Build\u0007" });
});

for (const { decision, expected } of [
  { decision: { behavior: "allow" }, expected: { kind: "mutate", permissionDecision: "allow" } },
  {
    decision: { behavior: "allow", updatedInput: { command: "date" } },
    expected: { kind: "mutate", permissionDecision: "allow", updatedInput: { command: "date" } },
  },
  { decision: { behavior: "deny" }, expected: { kind: "block" } },
  {
    decision: { behavior: "deny", interrupt: true, message: "stop" },
    expected: { kind: "block", reason: "stop", endsTurn: true },
  },
]) {
  test(`reads the PermissionRequest decision ${JSON.stringify(decision)}`, () => {
    // arrange
    const stdout = JSON.stringify({
      hookSpecificOutput: { hookEventName: "PermissionRequest", decision },
    });

    // act
    const answer = parseHookStdout(0, stdout, "", "PermissionRequest");

    // assert
    assert.deepStrictEqual(answer, expected);
  });
}

test("uses only stderr for a FileChanged exit 2", () => {
  // arrange
  const stdout = '{"decision":"block","reason":"ignored","systemMessage":"hidden"}';

  // act
  const warning = parseHookStdout(2, stdout, " warning ", "FileChanged");
  const silent = parseHookStdout(2, stdout, "", "FileChanged");

  // assert
  assert.deepStrictEqual(warning, { kind: "block", fromStderr: true, reason: "warning" });
  assert.deepStrictEqual(silent, { kind: "noop" });
});

for (const hookEventName of ["PreSkillShellCommand", "PreToolUse"]) {
  test(`rejects ${hookEventName} input changes before spending a skill hook`, () => {
    // arrange
    const updatedInput = { command: "echo changed" };
    const answer = JSON.stringify({
      hookSpecificOutput: { hookEventName, updatedInput, permissionDecision: "allow" },
    });

    // act
    const result = parseHookStdout(0, answer, "", "PreSkillShellCommand");

    // assert
    assert.deepStrictEqual(result, {
      kind: "block",
      reason: "the hook changed the command, which isn't supported here",
    });
  });
}

for (const [fields, expected] of [
  [{ permissionDecision: "allow", additionalContext: "ignore" }, { kind: "noop" }],
  [{ permissionDecision: "deny" }, { kind: "block" }],
  [
    { permissionDecision: "ask", permissionDecisionReason: "check first" },
    { kind: "block", reason: "check first" },
  ],
  [
    { permissionDecision: "defer" },
    { kind: "block", reason: "the hook asked for approval, which a skill can't wait for" },
  ],
] as const) {
  test(`a skill shell hook answers ${fields.permissionDecision} with a user message`, () => {
    // arrange
    const hookEventName = "PreSkillShellCommand";
    const answer = JSON.stringify({
      systemMessage: "checked",
      hookSpecificOutput: { hookEventName, ...fields },
    });

    // act
    const result = parseHookStdout(0, answer, "", hookEventName);

    // assert
    assert.deepStrictEqual(result, { ...expected, systemMessage: "checked" });
  });
}

test("a skill shell hook can stop the entire invocation", () => {
  // arrange
  const answer = JSON.stringify({ continue: false, stopReason: "stop" });

  // act
  const result = parseHookStdout(0, answer, "", "PreSkillShellCommand");

  // assert
  assert.deepStrictEqual(result, { kind: "stop", stopReason: "stop" });
});
