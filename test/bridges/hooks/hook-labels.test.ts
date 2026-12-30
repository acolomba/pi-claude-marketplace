import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  compactionBlockedText,
  hookBlockingErrorText,
  hookDisplayName,
  hookErrorText,
  hookEventLabel,
  hookFailureText,
  hookMatchLabel,
  hookSaysText,
  hookStoppedText,
  postCompactLineText,
  promptBlockedText,
  promptStoppedText,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts";

import type { HookFailure } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { FailedHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts";

const GUARD_COMMAND = "$" + "{CLAUDE_PLUGIN_ROOT}/hooks/guard.sh";
const EXIT_HEAD = "UserPromptSubmit hook error: Failed with non-blocking status code: ";
const SPAWN_HEAD =
  "PreToolUse:Bash hook error: Failed with non-blocking status code: Error occurred while executing hook command: ";
const FAILED_HOOK = {
  command: GUARD_COMMAND,
  plugin: "demo",
  marketplace: "fixtures",
  scope: "user",
} satisfies FailedHook;
// The em dash (U+2014) of the missing-script notice, escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const EM_DASH = "\u2014";
const MISSING_STDERR = "python3: can't open file '/x/gone.py': [Errno 2] No such file or directory";

describe("hookDisplayName", () => {
  test("keeps the reason for an agent denial separate from the rule", () => {
    // arrange
    const decl = {
      type: "agent",
      prompt: "private rule $ARGUMENTS",
      command: "private child input",
    };

    // act
    const name = hookDisplayName(decl);
    const feedback = hookBlockingErrorText("PostToolUse:Bash", "Check the changes.", name, false);

    // assert
    assert.strictEqual(name, "agent hook");
    assert.strictEqual(
      feedback,
      'PostToolUse:Bash hook blocking error from command: "agent hook": Check the changes.',
    );
  });

  for (const { name, decl, expected } of [
    {
      name: "the exact command",
      decl: { type: "command", command: GUARD_COMMAND },
      expected: GUARD_COMMAND,
    },
    { name: "no text for a missing command", decl: { type: "command" }, expected: "" },
    {
      name: "the declared prompt with literal input markers",
      decl: { type: "prompt", prompt: "Check $ARGUMENTS", command: "unused" },
      expected: "Check $ARGUMENTS",
    },
    { name: "no text for a malformed prompt", decl: { type: "prompt", prompt: 1 }, expected: "" },
    {
      name: "the HTTP path without credentials",
      decl: { type: "http", url: "https://name:pass@hooks.example/api/guard?trace=hidden#private" },
      expected: "https://hooks.example/api/guard",
    },
    {
      name: "the path without credentials after an extra slash",
      decl: { type: "http", url: "http:///alice:pw@localhost/$&" },
      expected: "http://localhost/$&",
    },
    {
      name: "the server and the tool of a plugin's MCP tool hook",
      decl: { type: "mcp_tool", server: "plugin:demo:guard", tool: "echo", command: "unused" },
      expected: "plugin:demo:guard/echo",
    },
    {
      name: "the server and the tool of a user's MCP server",
      decl: { type: "mcp_tool", server: "guard", tool: "echo" },
      expected: "guard/echo",
    },
    {
      name: "the tool after a slash for an empty MCP server name",
      decl: { type: "mcp_tool", server: "", tool: "echo" },
      expected: "/echo",
    },
    {
      name: "an MCP server and tool name without credentials",
      decl: { type: "mcp_tool", server: `ghp_${"x".repeat(30)}`, tool: `ghp_${"y".repeat(30)}` },
      expected: "***/***",
    },
    { name: "a missing URL", decl: { type: "http" }, expected: "[redacted URL]" },
    { name: "an empty URL", decl: { type: "http", url: "" }, expected: "[redacted URL]" },
    {
      name: "a relative URL",
      decl: { type: "http", url: "bad?hidden" },
      expected: "[redacted URL]",
    },
    {
      name: "a malformed host",
      decl: { type: "http", url: "http://[bad" },
      expected: "[redacted URL]",
    },
    {
      name: "a multiline URL",
      decl: { type: "http", url: "http://a/\n?hidden" },
      expected: "[redacted URL]",
    },
  ]) {
    test(`shows ${name}`, () => {
      // arrange
      const handler = { ...decl };

      // act
      const label = hookDisplayName(handler);

      // assert
      assert.strictEqual(label, expected);
    });
  }
});

describe("hookEventLabel", () => {
  for (const { name, claudeEvent, piToolName, label } of [
    {
      name: "an event without a tool by its name",
      claudeEvent: "SessionStart",
      label: "SessionStart",
    },
    {
      name: "a tool event by its name and Claude's tool name",
      claudeEvent: "PreToolUse",
      piToolName: "bash",
      label: "PreToolUse:Bash",
    },
    {
      name: "an MCP tool event by the tool's own name",
      claudeEvent: "PostToolUse",
      piToolName: "mcp__plugin_demo_stub__echo",
      label: "PostToolUse:mcp__plugin_demo_stub__echo",
    },
  ]) {
    test(`labels ${name} (D-CF5-11)`, () => {
      // act
      const text = hookEventLabel(claudeEvent, piToolName);

      // assert
      assert.strictEqual(text, label);
    });
  }
});

describe("hookErrorText", () => {
  for (const { name, reason, fromStderr, text } of [
    {
      name: "a decision reason alone",
      reason: "no echo",
      fromStderr: false,
      text: "PreToolUse:Bash hook error: no echo",
    },
    {
      name: "an exit-2 stderr reason after the bracketed command",
      reason: "blocked by policy",
      fromStderr: true,
      text: `PreToolUse:Bash hook error: [${GUARD_COMMAND}]: blocked by policy`,
    },
    {
      name: "a reason that already names the command without bracketing it again",
      reason: `[${GUARD_COMMAND}]: failed; blocking because onFailure is "block"`,
      fromStderr: false,
      text: `PreToolUse:Bash hook error: [${GUARD_COMMAND}]: failed; blocking because onFailure is "block"`,
    },
    {
      name: "Claude Code's default for a decision without a reason",
      reason: undefined,
      fromStderr: false,
      text: "PreToolUse:Bash hook error: Blocked by hook",
    },
    {
      name: "Claude Code's default for an exit 2 without stderr",
      reason: undefined,
      fromStderr: true,
      text: `PreToolUse:Bash hook error: [${GUARD_COMMAND}]: No stderr output`,
    },
  ]) {
    test(`writes ${name} (D-CF5-11)`, () => {
      // act
      const errorText = hookErrorText("PreToolUse:Bash", reason, GUARD_COMMAND, fromStderr);

      // assert
      assert.strictEqual(errorText, text);
    });
  }
});

describe("hookBlockingErrorText", () => {
  for (const { name, reason, fromStderr, text } of [
    {
      name: "a decision reason after the quoted command",
      reason: "check the output",
      fromStderr: false,
      text: `PostToolUse:Bash hook blocking error from command: "${GUARD_COMMAND}": check the output`,
    },
    {
      name: "an exit-2 stderr reason after the bracketed command",
      reason: "look again",
      fromStderr: true,
      text: `PostToolUse:Bash hook blocking error from command: "${GUARD_COMMAND}": [${GUARD_COMMAND}]: look again`,
    },
  ]) {
    test(`writes ${name} (D-CF5-11)`, () => {
      // act
      const feedback = hookBlockingErrorText("PostToolUse:Bash", reason, GUARD_COMMAND, fromStderr);

      // assert
      assert.strictEqual(feedback, text);
    });
  }
});

describe("hookSaysText", () => {
  for (const { name, label, message, text } of [
    {
      name: "a prompt hook's system message after its event",
      label: "UserPromptSubmit",
      message: "hi",
      text: "UserPromptSubmit says: hi",
    },
    {
      name: "a tool hook's system message after its event and tool",
      label: "PreToolUse:Bash",
      message: "checked",
      text: "PreToolUse:Bash says: checked",
    },
  ]) {
    test(`writes ${name} (D-CF5-14)`, () => {
      // act
      const notice = hookSaysText(label, message);

      // assert
      assert.strictEqual(notice, text);
    });
  }
});

describe("hookMatchLabel", () => {
  for (const { claudeEvent, matchValue, label } of [
    { claudeEvent: "SessionStart", matchValue: "startup", label: "SessionStart:startup" },
    { claudeEvent: "SessionEnd", matchValue: "clear", label: "SessionEnd:clear" },
    { claudeEvent: "PostCompact", matchValue: "auto", label: "PostCompact:auto" },
  ]) {
    test(`labels ${claudeEvent} by the value ${matchValue} its matcher selects on (D-CF5-14)`, () => {
      // act
      const text = hookMatchLabel(claudeEvent, matchValue);

      // assert
      assert.strictEqual(text, label);
    });
  }
});

describe("promptBlockedText", () => {
  for (const { name, claudeEvent, reason, fromStderr, text } of [
    {
      name: "an exit-2 stderr reason after the bracketed command",
      claudeEvent: "UserPromptSubmit",
      reason: "no prompts today",
      fromStderr: true,
      text: `UserPromptSubmit operation blocked by hook:\n[${GUARD_COMMAND}]: no prompts today`,
    },
    {
      name: "a decision reason alone",
      claudeEvent: "UserPromptSubmit",
      reason: "not now",
      fromStderr: false,
      text: "UserPromptSubmit operation blocked by hook:\nnot now",
    },
    {
      name: "Claude Code's default for a decision without a reason",
      claudeEvent: "UserPromptSubmit",
      reason: undefined,
      fromStderr: false,
      text: "UserPromptSubmit operation blocked by hook:\nBlocked by hook",
    },
    {
      name: "the expansion event's name before an exit-2 stderr reason (D-PG6-20)",
      claudeEvent: "UserPromptExpansion",
      reason: "not this command",
      fromStderr: true,
      text: `UserPromptExpansion operation blocked by hook:\n[${GUARD_COMMAND}]: not this command`,
    },
    {
      name: "the expansion event's name before a decision reason (D-PG6-20)",
      claudeEvent: "UserPromptExpansion",
      reason: "not now",
      fromStderr: false,
      text: "UserPromptExpansion operation blocked by hook:\nnot now",
    },
  ] as const) {
    test(`writes ${name} (D-CF5-24)`, () => {
      // act
      const notice = promptBlockedText(claudeEvent, reason, GUARD_COMMAND, fromStderr);

      // assert
      assert.strictEqual(notice, text);
    });
  }

  for (const { name, claudeEvent, reason, fromStderr, text } of [
    {
      name: "the original prompt after an expansion's exit-2 stderr reason",
      claudeEvent: "UserPromptExpansion",
      reason: "no deploys today",
      fromStderr: true,
      text: `UserPromptExpansion operation blocked by hook:\n[${GUARD_COMMAND}]: no deploys today\n\nOriginal prompt: /demo:deploy production`,
    },
    {
      name: "the original prompt after an expansion's decision reason",
      claudeEvent: "UserPromptExpansion",
      reason: "not now",
      fromStderr: false,
      text: "UserPromptExpansion operation blocked by hook:\nnot now\n\nOriginal prompt: /demo:deploy production",
    },
  ] as const) {
    test(`writes ${name} (D-PG6-20)`, () => {
      // act
      const notice = promptBlockedText(
        claudeEvent,
        reason,
        GUARD_COMMAND,
        fromStderr,
        "/demo:deploy production",
      );

      // assert
      assert.strictEqual(notice, text);
    });
  }
});

describe("compactionBlockedText", () => {
  test("joins the message of each blocking hook in routing order (Claude Code 2.1.316)", () => {
    // act
    const text = compactionBlockedText([
      { reason: "not now", command: GUARD_COMMAND, fromStderr: true },
      { reason: "keep the history", command: "other", fromStderr: false },
      { reason: undefined, command: "quiet", fromStderr: true },
    ]);

    // assert
    assert.strictEqual(
      text,
      `Compaction blocked by PreCompact hook: [${GUARD_COMMAND}]: not now\nkeep the history\n[quiet]: No stderr output`,
    );
  });
});

describe("postCompactLineText", () => {
  for (const { name, succeeded, output, text } of [
    {
      name: "a hook that succeeded with its output",
      succeeded: true,
      output: "notes saved",
      text: `PostCompact [${GUARD_COMMAND}] completed successfully: notes saved`,
    },
    {
      name: "a hook that succeeded with no output",
      succeeded: true,
      output: "",
      text: `PostCompact [${GUARD_COMMAND}] completed successfully`,
    },
    {
      name: "a hook that failed with its output",
      succeeded: false,
      output: "disk full",
      text: `PostCompact [${GUARD_COMMAND}] failed: disk full`,
    },
    {
      name: "a hook that failed with no output",
      succeeded: false,
      output: "",
      text: `PostCompact [${GUARD_COMMAND}] failed`,
    },
    {
      name: "white space alone as no output",
      succeeded: false,
      output: " \n\t",
      text: `PostCompact [${GUARD_COMMAND}] failed`,
    },
    {
      name: "the output trimmed and its inner line breaks kept",
      succeeded: true,
      output: "\n first\nsecond \n",
      text: `PostCompact [${GUARD_COMMAND}] completed successfully: first\nsecond`,
    },
  ]) {
    test(`writes ${name} (D-BG-501)`, () => {
      // act
      const line = postCompactLineText(GUARD_COMMAND, succeeded, output);

      // assert
      assert.strictEqual(line, text);
    });
  }
});

describe("hookFailureText", () => {
  test("a timeout names the hook and its time limit", () => {
    // arrange
    const hook = { ...FAILED_HOOK, command: "slow.sh" };

    // act
    const notice = hookFailureText("UserPromptSubmit", { kind: "timeout", seconds: 1 }, hook);

    // assert
    assert.strictEqual(
      notice,
      `UserPromptSubmit hook [slow.sh] timed out after 1s\nIts output was discarded. Raise the hook's "timeout" to allow more time.`,
    );
  });

  for (const [cause, reason] of [
    ["unavailable-input", "The hook input was unavailable"],
    ["unavailable-model", "No model is available"],
    ["registration", "The agent could not be registered"],
    ["guard", "The agent could not confirm its permissions"],
    ["delegate", "The agent request failed"],
    ["timeout", "The agent check timed out"],
    ["capacity", "Previous checks are still running"],
    ["tool-budget", "The agent reached its tool limit"],
    ["missing-usage", "The agent did not report valid usage"],
    ["invalid-fields", "The answer had invalid fields"],
    ["missing-result", "The agent returned no result"],
  ] as const) {
    test(`reports an agent failure for ${cause} without exposing the child response`, () => {
      // arrange
      const hook = { ...FAILED_HOOK, command: "private rule $ARGUMENTS" };
      const failure = {
        kind: "agent",
        cause,
        error: "private peer error",
        answer: "private child answer".repeat(50),
        input: "private input",
        file: "private file",
        key: "private key",
      } as const;

      // act
      const notice = hookFailureText("PreToolUse:Bash", failure, hook);

      // assert
      assert.strictEqual(
        notice,
        `PreToolUse:Bash hook error: demo@fixtures agent hook: ${reason}. The hook did not check this action.`,
      );
    });
  }

  test("redacts and bounds a long agent hook identity without losing the cause", () => {
    // arrange
    const hook = { ...FAILED_HOOK, plugin: `ghp_${"x".repeat(30)}`, marketplace: "m".repeat(300) };
    const message = " agent hook: The agent check timed out. The hook did not check this action.";

    // act
    const notice = hookFailureText("Stop", { kind: "agent", cause: "timeout" }, hook);

    // assert
    assert.strictEqual(
      notice,
      `Stop hook error: ***@${"m".repeat(196 - message.length)}${message}`,
    );
  });

  for (const [cause, reason] of [
    ["unavailable-model", "No model is available"],
    ["provider-error", "The model request failed"],
    ["aborted", "The model request was canceled"],
    ["timeout", "The model request timed out"],
    ["capacity", "Previous model requests are still running"],
    ["missing-text", "The model returned no text"],
    ["incomplete-text", "The model returned an incomplete answer"],
    ["invalid-json", "The answer was not valid JSON"],
    ["invalid-fields", "The answer had invalid fields"],
    ["unavailable-input", "The hook input was unavailable"],
  ] as const) {
    test(`reports ${cause} without the prompt, input or model response`, () => {
      // arrange
      const hook = { ...FAILED_HOOK, command: "private-prompt $ARGUMENTS" };
      const failure = {
        kind: "prompt",
        cause,
        error: "private-provider-error",
        answer: "private-answer",
        input: "private-input",
        key: "private-key",
      } as const;

      // act
      const notice = hookFailureText("PreToolUse:Bash", failure, hook);

      // assert
      assert.strictEqual(
        notice,
        `PreToolUse:Bash hook error: demo@fixtures prompt hook: ${reason}. The hook did not check this action.`,
      );
    });
  }

  test("keeps the prompt failure cause after a long plugin name", () => {
    // arrange
    const hook = { ...FAILED_HOOK, plugin: "p".repeat(300) };
    const message =
      " prompt hook: The model request timed out. The hook did not check this action.";

    // act
    const notice = hookFailureText("Stop", { kind: "prompt", cause: "timeout" }, hook);

    // assert
    assert.strictEqual(notice, `Stop hook error: ${"p".repeat(200 - message.length)}${message}`);
  });

  test("redacts credentials in the plugin name before reporting a prompt failure", () => {
    // arrange
    const hook = { ...FAILED_HOOK, plugin: `ghp_${"x".repeat(30)}` };

    // act
    const notice = hookFailureText("Stop", { kind: "prompt", cause: "timeout" }, hook);

    // assert
    assert.strictEqual(
      notice,
      "Stop hook error: ***@fixtures prompt hook: The model request timed out. The hook did not check this action.",
    );
  });

  test("redacts an MCP tool failure before cutting its first line", () => {
    // arrange
    const error = `MCP server 'ghp_${"z".repeat(30)}' /home/private/file ${"x".repeat(200)}\nnext`;

    // act
    const notice = hookFailureText("PreToolUse:Bash", { kind: "mcp", error }, FAILED_HOOK);

    // assert
    assert.strictEqual(
      notice,
      `PreToolUse:Bash hook error: MCP server '***' file ${"x".repeat(178)}…`,
    );
  });

  test("limits an HTTP error without a URL to 200 characters", () => {
    // arrange
    const error = "x".repeat(201);

    // act
    const notice = hookFailureText("Stop", { kind: "http", error }, FAILED_HOOK);

    // assert
    assert.strictEqual(notice, `Stop hook error: ${"x".repeat(200)}…`);
  });

  test("redacts the HTTP error before cutting its first line", () => {
    // arrange
    const url = "https://user:pass@hooks.example/guard?trace=hidden#private";
    const error = `HTTP 500 from ${url} /home/private/file ${"x".repeat(144)} ghp_${"z".repeat(24)}\nnext`;

    // act
    const notice = hookFailureText(
      "PreToolUse:Bash",
      { kind: "http", error },
      { ...FAILED_HOOK, url },
    );

    // assert
    assert.strictEqual(
      notice,
      `PreToolUse:Bash hook error: HTTP 500 from https://hooks.example/guard file ${"x".repeat(144)} ***`,
    );
  });

  for (const { name, label, failure, text } of [
    {
      name: "a failed exit with its stderr",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "boom" },
      text: `${EXIT_HEAD}boom`,
    },
    {
      name: "a failed exit with the first line of its stderr only",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "first line\nsecond line" },
      text: `${EXIT_HEAD}first line`,
    },
    {
      name: "a failed exit without the blank lines and white space around its stderr",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "\n  \n  boom  \n" },
      text: `${EXIT_HEAD}boom`,
    },
    {
      name: "a failed exit with no stderr as Claude Code's default",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "" },
      text: `${EXIT_HEAD}No stderr output`,
    },
    {
      name: "a failed exit with blank stderr as Claude Code's default",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: " \n\t\n" },
      text: `${EXIT_HEAD}No stderr output`,
    },
    {
      name: "a failed exit whose line holds 200 characters whole",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "x".repeat(162) },
      text: `${EXIT_HEAD}${"x".repeat(162)}`,
    },
    {
      name: "a failed exit whose line holds 201 characters cut to 200 and an ellipsis",
      label: "UserPromptSubmit",
      failure: { kind: "exit", stderr: "x".repeat(163) },
      text: `${EXIT_HEAD}${"x".repeat(162)}…`,
    },
    {
      name: "a command that cannot be spawned with its error",
      label: "PreToolUse:Bash",
      failure: { kind: "spawn", error: "spawn guard.sh ENOENT" },
      text: `${SPAWN_HEAD}spawn guard.sh ENOENT`,
    },
    {
      name: "a command that cannot be spawned with the first line of its error",
      label: "PreToolUse:Bash",
      failure: { kind: "spawn", error: "spawn guard.sh ENOENT\n    at spawn" },
      text: `${SPAWN_HEAD}spawn guard.sh ENOENT`,
    },
    {
      name: "a command that cannot be spawned cut to 200 characters and an ellipsis",
      label: "PreToolUse:Bash",
      failure: { kind: "spawn", error: "e".repeat(118) },
      text: `${SPAWN_HEAD}${"e".repeat(117)}…`,
    },
    {
      name: "an invalid answer from a command that ran",
      label: "UserPromptSubmit",
      failure: { kind: "output", error: "Invalid JSON hook output" },
      text: "UserPromptSubmit hook error: Invalid JSON hook output",
    },
    {
      name: "an exception in the runner with its error",
      label: "SessionStart:startup",
      failure: { kind: "run", error: "bad root" },
      text: "SessionStart:startup hook error: Failed to run: bad root",
    },
    {
      name: "an exception in the runner with the first line of its error",
      label: "SessionStart:startup",
      failure: { kind: "run", error: "bad root\n    at runner" },
      text: "SessionStart:startup hook error: Failed to run: bad root",
    },
    {
      name: "an exception in the runner whose line holds 200 characters whole",
      label: "SessionStart:startup",
      failure: { kind: "run", error: "r".repeat(185) },
      text: `SessionStart:startup hook error: Failed to run: ${"r".repeat(185)}`,
    },
    {
      name: "an exception in the runner cut to 200 characters and an ellipsis",
      label: "SessionStart:startup",
      failure: { kind: "run", error: "r".repeat(186) },
      text: `SessionStart:startup hook error: Failed to run: ${"r".repeat(185)}…`,
    },
  ] satisfies { name: string; label: string; failure: HookFailure; text: string }[]) {
    test(`writes ${name} (D-PG5-11)`, () => {
      // act
      const notice = hookFailureText(label, failure, FAILED_HOOK);

      // assert
      assert.strictEqual(notice, text);
    });
  }

  for (const { name, stderr, hook, text } of [
    {
      name: "the trimmed stderr and the reinstall command of a user-scope hook",
      stderr: `\n  ${MISSING_STDERR}  \n`,
      hook: FAILED_HOOK,
      text: `Stop hook error: Hook script appears to be missing ${EM_DASH} "${GUARD_COMMAND}" exited 2 with: ${MISSING_STDERR}. Treating as non-blocking. Run /claude:plugin reinstall demo@fixtures --scope user --keep-data to reinstall it.`,
    },
    {
      name: "the plugin, marketplace, and scope of a project-scope hook",
      stderr: "no such file",
      hook: { command: "./run.sh", plugin: "lint", marketplace: "tools", scope: "project" },
      text: `Stop hook error: Hook script appears to be missing ${EM_DASH} "./run.sh" exited 2 with: no such file. Treating as non-blocking. Run /claude:plugin reinstall lint@tools --scope project --keep-data to reinstall it.`,
    },
    {
      name: "a stderr of 400 characters whole",
      stderr: "n".repeat(400),
      hook: FAILED_HOOK,
      text: `Stop hook error: Hook script appears to be missing ${EM_DASH} "${GUARD_COMMAND}" exited 2 with: ${"n".repeat(400)}. Treating as non-blocking. Run /claude:plugin reinstall demo@fixtures --scope user --keep-data to reinstall it.`,
    },
  ] satisfies { name: string; stderr: string; hook: FailedHook; text: string }[]) {
    test(`writes the missing-script notice with ${name} (D-PG5-08, D-PG5-11)`, () => {
      // act
      const notice = hookFailureText("Stop", { kind: "missing-script", stderr }, hook);

      // assert
      assert.strictEqual(notice, text);
    });
  }
});

describe("hookStoppedText", () => {
  for (const { name, reason, text } of [
    {
      name: "the stop reason",
      reason: "halt",
      text: "PreToolUse:Bash hook stopped continuation: halt",
    },
    {
      name: "Claude Code's default for no reason",
      reason: undefined,
      text: "PreToolUse:Bash hook stopped continuation: Execution stopped by hook",
    },
    {
      name: "Claude Code's default for an empty reason",
      reason: "",
      text: "PreToolUse:Bash hook stopped continuation: Execution stopped by hook",
    },
  ]) {
    test(`writes ${name} (D-PG5-13)`, () => {
      // act
      const notice = hookStoppedText("PreToolUse:Bash", reason);

      // assert
      assert.strictEqual(notice, text);
    });
  }
});

describe("promptStoppedText", () => {
  for (const { name, stopReason, text } of [
    { name: "the stop reason", stopReason: "not now", text: "Operation stopped by hook: not now" },
    {
      name: "no reason as the bare text",
      stopReason: undefined,
      text: "Operation stopped by hook",
    },
    { name: "an empty reason as the bare text", stopReason: "", text: "Operation stopped by hook" },
  ]) {
    test(`writes ${name} (D-PG5-13)`, () => {
      // act
      const notice = promptStoppedText(stopReason);

      // assert
      assert.strictEqual(notice, text);
    });
  }
});
