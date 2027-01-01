import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { createWorktreeForCall } from "../../../extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function entry(command = "create"): RoutingEntry {
  return {
    claudeEvent: "WorktreeCreate",
    handlerDecl: { type: "command", command },
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/test/demo"),
    rawMatcher: "",
    matcher: parseNameMatcher(""),
    options: resolveOptions(undefined),
    origin: PLUGIN_HOOK_ORIGIN,
    scope: "user",
    ifPredicate: MATCH_ALL_IF,
    declarationIndex: 0,
  };
}

function call(input: Record<string, unknown> = {}, toolName = "subagent"): ToolCallEvent {
  return {
    type: "tool_call",
    toolName,
    toolCallId: "call-1",
    input: { agent: "demo:review", worktree: true, ...input },
  };
}

function host(entries = [entry()], cwd = "/project") {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("WorktreeCreate", entries);
  const { pi } = makeMockPi([]);
  const { ctx } = makeCtx(cwd);
  return { pi, runtime, ctx };
}

async function workspace(t: TestContext): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "worktree-create-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

for (const { title, event, hooks } of [
  { title: "a different tool", event: call({}, "other") },
  { title: "a call without isolation", event: call({ worktree: false }) },
  { title: "a batch", event: call({ tasks: [{}] }) },
  { title: "a chain", event: call({ options: { chain: [{}] } }) },
  { title: "a scoped launch", event: call({ options: { agentScope: "user" } }) },
  { title: "a remote launch", event: call({ options: { machine: "other" } }) },
  { title: "a machine at the top level", event: call({ machine: "other" }) },
  { title: "a call without hooks", event: call(), hooks: [] },
  {
    title: "a hook whose condition fails",
    event: call(),
    hooks: [{ ...entry(), ifPredicate: { kind: "no-call" } } satisfies RoutingEntry],
  },
]) {
  test(`leaves ${title} to pi-subagents`, async () => {
    // arrange
    const { pi, runtime, ctx } = host(hooks);
    const original = structuredClone(event);

    // act
    const refusal = await createWorktreeForCall(pi, runtime, event, ctx, () => {
      assert.fail("unexpected worktree hook");
    });

    // assert
    assert.strictEqual(refusal, undefined);
    assert.deepStrictEqual(event, original);
  });
}

test("gives both hooks the same name and resolves the first directory from the hook folder", async (t) => {
  // arrange
  const root = await workspace(t);
  const { pi, runtime, ctx } = host([entry(), entry("another")], root);
  const folder = path.join(root, "child");
  await mkdir(folder);
  const event = call({ cwd: "/other", async: true, options: { skill: "test" } });
  const requests: unknown[] = [];

  // act
  const refusal = await createWorktreeForCall(
    pi,
    runtime,
    event,
    ctx,
    (hook, request) => {
      requests.push(request);
      return Promise.resolve({
        kind: "mutate",
        worktreePath: hook.handlerDecl.command === "create" ? "./child" : root,
      });
    },
    () => "123",
  );

  // assert
  assert.strictEqual(refusal, undefined);
  assert.deepStrictEqual(event.input, {
    agent: "demo:review",
    worktree: false,
    cwd: folder,
    async: true,
    options: { skill: "test" },
  });
  assert.deepStrictEqual(requests, [{ name: "agent-123" }, { name: "agent-123" }]);
});

test("accepts an absolute worktree outside the project", async (t) => {
  // arrange
  const worktreePath = await workspace(t);
  const { pi, runtime, ctx } = host();
  const event = call();

  // act
  const refusal = await createWorktreeForCall(pi, runtime, event, ctx, () =>
    Promise.resolve({ kind: "mutate", worktreePath }),
  );

  // assert
  assert.strictEqual(refusal, undefined);
  assert.deepStrictEqual(event.input, { agent: "demo:review", worktree: false, cwd: worktreePath });
});

for (const { title, answer, reason } of [
  {
    title: "reports a command failure",
    answer: { kind: "noop", failure: { kind: "exit", stderr: "creation failed\n" } },
    reason: "WorktreeCreate hook error: creation failed",
  },
  {
    title: "fails without stderr",
    answer: { kind: "noop", failure: { kind: "exit", stderr: "" } },
  },
  {
    title: "includes terminal colors in stderr",
    answer: { kind: "noop", failure: { kind: "exit", stderr: "\u001b[31mfailed\u001b[0m" } },
    reason: "WorktreeCreate hook error: failed",
  },
  { title: "returns no answer", answer: { kind: "noop" } },
  { title: "returns no path", answer: { kind: "mutate" } },
  { title: "returns a blank path", answer: { kind: "mutate", worktreePath: " " } },
] satisfies { title: string; answer: HookExecResult; reason?: string }[]) {
  test(`blocks the launch when a second hook ${title}`, async (t) => {
    // arrange
    const root = await workspace(t);
    const { pi, runtime, ctx } = host([entry(), entry("another")], root);
    const event = call();

    // act
    const refusal = await createWorktreeForCall(pi, runtime, event, ctx, (hook) =>
      Promise.resolve(
        hook.handlerDecl.command === "create" ? { kind: "mutate", worktreePath: root } : answer,
      ),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: reason ?? "WorktreeCreate failed to create a working directory.",
    });
    assert.deepStrictEqual(event, call());
  });
}

for (const name of ["missing", "file", "link", "link/child", "./child", "child/.."]) {
  test(`refuses an invalid absolute path ending in ${name}`, async (t) => {
    // arrange
    const root = await workspace(t);
    await mkdir(path.join(root, "child"));
    await writeFile(path.join(root, "file"), "text", { mode: 0o755 });
    await symlink(root, path.join(root, "link"), "dir");
    const { pi, runtime, ctx } = host([entry()], root);
    const event = call();
    const worktreePath = `${root}/${name}`;

    // act
    const refusal = await createWorktreeForCall(pi, runtime, event, ctx, () =>
      Promise.resolve({ kind: "mutate", worktreePath }),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: "WorktreeCreate must return a safe, accessible directory.",
    });
    assert.deepStrictEqual(event, call());
  });
}

test("blocks a launch if the hook executor throws", async () => {
  // arrange
  const { pi, runtime, ctx } = host();
  const event = call();

  // act
  const refusal = await createWorktreeForCall(pi, runtime, event, ctx, () => {
    throw new Error("executor failed");
  });

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "WorktreeCreate failed to create a working directory.",
  });
  assert.deepStrictEqual(event, call());
});

test("blocks a launch if the session changes while the hook runs", async () => {
  // arrange
  const { pi, runtime, ctx } = host();
  const event = call();

  // act
  const refusal = await createWorktreeForCall(pi, runtime, event, ctx, () => {
    runtime.advanceGeneration();
    return Promise.resolve({ kind: "mutate", worktreePath: "/other" });
  });

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "The session changed while WorktreeCreate ran.",
  });
  assert.deepStrictEqual(event, call());
});

for (const observer of [{ async: true }, { asyncRewake: true }]) {
  test(`a ${Object.keys(observer).join("")} observer cannot veto the synchronous directory`, async (t) => {
    // arrange
    const root = await workspace(t);
    const background = entry("observe");
    const { pi, runtime, ctx } = host(
      [{ ...background, handlerDecl: { ...background.handlerDecl, ...observer } }, entry()],
      root,
    );
    const event = call();

    // act
    const result = await createWorktreeForCall(pi, runtime, event, ctx, (hook) =>
      Promise.resolve(
        hook.handlerDecl.command === "observe"
          ? { kind: "noop" }
          : { kind: "mutate", worktreePath: root },
      ),
    );

    // assert
    assert.strictEqual(result, undefined);
    const input: Record<string, unknown> = event.input;
    assert.strictEqual(input.cwd, root);
    assert.strictEqual(input.worktree, false);
  });
}
