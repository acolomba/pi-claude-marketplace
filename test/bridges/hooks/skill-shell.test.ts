import assert from "node:assert/strict";
import { test } from "node:test";

import {
  compileIfPredicate,
  MATCH_ALL_IF,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { preSkillShellCommand } from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-shell.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { SkillShellRequest } from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-shell.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const REQUEST: SkillShellRequest = {
  toolName: "Bash",
  toolCallId: "id:inner:preamble-1",
  commandName: "demo:show",
  command: "echo private",
  displayCommand: "echo ***",
  invokedBy: "user",
};

function hook(command: string, rawMatcher = "", filter?: string): RoutingEntry {
  return {
    claudeEvent: "PreSkillShellCommand",
    rawMatcher,
    matcher: parseNameMatcher(rawMatcher),
    pluginId: "policy",
    marketplace: "local",
    scope: "user",
    handlerDecl: { type: "command", command },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    resolvedSource: asAbsolutePluginRoot("/plugins/policy"),
    options: resolveOptions(undefined),
    ifPredicate: filter
      ? compileIfPredicate(filter, "PreSkillShellCommand", {
          cwd: "/project",
          homedir: "/home",
          projectRoot: "/project",
        })
      : MATCH_ALL_IF,
  };
}

function fixture(entries: RoutingEntry[]) {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("PreSkillShellCommand", entries);
  let trusted = false;
  let aborted = 0;
  const notices: string[] = [];
  const ctx = {
    cwd: "/project",
    mode: "tui",
    isProjectTrusted: () => trusted,
    ui: {
      notify: (message: string) => {
        notices.push(message);
      },
    },
    abort() {
      aborted++;
    },
  } as ExtensionContext;
  const pi = {} as ExtensionAPI;
  const calls: unknown[] = [];
  const current: Array<() => boolean> = [];
  const run = (answers: HookExecResult[], request: SkillShellRequest = REQUEST) =>
    preSkillShellCommand(runtime, pi, ctx, request, (entry, event) => {
      calls.push([entry.handlerDecl.command, event]);
      assert.ok(entry.isCurrentFileEvent);
      current.push(entry.isCurrentFileEvent);
      const answer = answers.shift();
      assert.ok(answer);
      return Promise.resolve(answer);
    });
  return {
    runtime,
    ctx,
    pi,
    notices,
    calls,
    current,
    run,
    aborts: () => aborted,
    trust: (value: boolean) => {
      trusted = value;
    },
  };
}

test("a command without hooks runs without a notice", async () => {
  // arrange
  const f = fixture([]);

  // act
  const decision = await preSkillShellCommand(f.runtime, f.pi, f.ctx, REQUEST);

  // assert
  assert.deepStrictEqual(decision, { kind: "allow" });
  assert.deepStrictEqual(f.notices, []);
});

test("the matcher checks the shell and the filter checks the expanded command", async () => {
  // arrange
  const f = fixture([
    hook("wrong name", "demo:show"),
    hook("wrong tool", "PowerShell"),
    hook("wrong command", "Bash", "Bash(ls *)"),
    hook("right", "Bash|PowerShell", "Bash(echo private)"),
    { ...hook("project"), scope: "project" },
  ]);

  // act
  const decision = await f.run([
    { kind: "noop", additionalContext: "ignore", systemMessage: "confirmed" },
  ]);

  // assert
  assert.deepStrictEqual(decision, { kind: "allow" });
  assert.deepStrictEqual(f.calls, [
    [
      "right",
      {
        toolName: "bash",
        input: { command: "echo private" },
        toolCallId: "id:inner:preamble-1",
        commandName: "demo:show",
        invokedBy: "user",
      },
    ],
  ]);
  assert.deepStrictEqual(f.notices, ["PreSkillShellCommand:Bash says: confirmed"]);
});

test("a project hook rechecks ownership when it starts", async () => {
  // arrange
  const f = fixture([
    { ...hook("check", "PowerShell", "PowerShell(Write-Output *)"), scope: "project" },
  ]);
  f.trust(true);

  // act
  await f.run([{ kind: "mutate", permissionDecision: "allow" }], {
    ...REQUEST,
    toolName: "PowerShell",
    command: "Write-Output private",
  });
  const before = f.current.map((active) => active());
  f.trust(false);

  // assert
  assert.deepStrictEqual(before, [true]);
  assert.deepStrictEqual(
    f.current.map((active) => active()),
    [false],
  );
});

for (const [answer, reason] of [
  [{ kind: "block", reason: "refused" }, "refused"],
  [{ kind: "block" }, "Blocked by hook"],
  [
    { kind: "block", fromStderr: true, reason: "failed" },
    "failed This hook comes from the policy@local plugin.",
  ],
  [
    { kind: "block", fromStderr: true },
    "No stderr output This hook comes from the policy@local plugin.",
  ],
] as const) {
  test(`blocks only the embedded command for ${JSON.stringify(answer)}`, async () => {
    // arrange
    const f = fixture([hook("review")]);

    // act
    const decision = await f.run([answer]);

    // assert
    assert.deepStrictEqual(decision, { kind: "block", reason });
    assert.deepStrictEqual(f.notices, [
      `Not run in /demo:show: echo *** (blocked by hook: ${reason})`,
    ]);
    assert.equal(f.aborts(), 0);
  });
}

test("a stop overrides a block and leaves the typed start to report its reason", async () => {
  // arrange
  const f = fixture([hook("one"), hook("two")]);

  // act
  const decision = await f.run([
    { kind: "block", reason: "block" },
    { kind: "stop", stopReason: "stop now" },
  ]);

  // assert
  assert.deepStrictEqual(decision, { kind: "stop", reason: "stop now" });
  assert.deepStrictEqual(f.notices, []);
  assert.equal(f.aborts(), 0);
});

test("a stop on a model command ends the run only once", async () => {
  // arrange
  const f = fixture([hook("stop")]);
  const request = { ...REQUEST, invokedBy: "claude" } as const;

  // act
  const decision = await f.run([{ kind: "stop" }], request);
  await f.run([{ kind: "stop", stopReason: "again" }], request);

  // assert
  assert.deepStrictEqual(decision, { kind: "stop", reason: "" });
  assert.equal(f.runtime.hookStopped, true);
  assert.equal(f.aborts(), 1);
  assert.deepStrictEqual(f.notices, ["Operation stopped by hook"]);
});

test("nonblocking failures warn without showing the actual command", async () => {
  // arrange
  const f = fixture(["one", "two", "three", "four"].map((name) => hook(name)));

  // act
  const decision = await f.run([
    { kind: "noop", failure: { kind: "timeout", seconds: 2 } },
    { kind: "noop", failure: { kind: "exit", stderr: " broken\n" } },
    { kind: "noop", failure: { kind: "exit", stderr: "" } },
    { kind: "noop", failure: { kind: "output", error: "invalid" } },
  ]);

  // assert
  assert.deepStrictEqual(decision, { kind: "allow" });
  assert.deepStrictEqual(f.notices, [
    "Ran anyway in /demo:show: echo *** (hook timed out)",
    "Ran anyway in /demo:show: echo *** (hook failed: broken)",
    "Ran anyway in /demo:show: echo *** (hook failed: No stderr output)",
    "Ran anyway in /demo:show: echo *** (PreSkillShellCommand hook error: invalid)",
  ]);
});

test("a session change during a hook stops the command without stale notices", async () => {
  // arrange
  const f = fixture([hook("check")]);

  // act
  const pending = f.run([{ kind: "noop", systemMessage: "stale" }]);
  f.runtime.advanceGeneration();
  const result = await pending;

  // assert
  assert.deepStrictEqual(result, { kind: "stop", reason: "The plugin session ended." });
  assert.deepStrictEqual(
    f.current.map((active) => active()),
    [false],
  );
  assert.deepStrictEqual(f.notices, []);
});

test("exit 2 from a skill's own hook has no plugin attribution", async () => {
  // arrange
  const f = fixture([
    {
      ...hook("check"),
      origin: { kind: "skill", skill: "demo:show", start: 1, group: 0, handler: 0 },
    },
  ]);

  // act
  const result = await f.run([{ kind: "block", fromStderr: true, reason: "denied" }]);

  // assert
  assert.deepStrictEqual(result, { kind: "block", reason: "denied" });
  assert.deepStrictEqual(f.notices, ["Not run in /demo:show: echo *** (blocked by hook: denied)"]);
});
