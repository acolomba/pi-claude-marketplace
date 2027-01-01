import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { dispatchPromptHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts";
import { adaptToolResultResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { HookInvocation } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import type {
  AssistantMessage,
  ToolResultEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const EVENT = {
  type: "tool_call",
  toolName: "bash",
  toolCallId: "example-call",
  input: { command: "echo $& $$ $1" },
};
const ENTRY: HookInvocation = {
  scope: "user",
  marketplace: "example",
  pluginId: "policy",
  resolvedSource: asAbsolutePluginRoot("/plugins/policy"),
  claudeEvent: "PreToolUse",
  matcher: { kind: "match-all" },
  rawMatcher: "",
  handlerDecl: { type: "prompt", prompt: "Check $ARGUMENTS and $ARGUMENTS" },
  declarationIndex: 0,
  origin: PLUGIN_HOOK_ORIGIN,
  ifPredicate: MATCH_ALL_IF,
  options: resolveOptions(undefined),
};

function reply(text: string, overrides: Partial<AssistantMessage> = {}): AssistantMessage {
  return {
    role: "assistant",
    content: [{ type: "text", text }],
    stopReason: "stop",
    model: "faux-1",
    api: "faux",
    provider: "faux",
    timestamp: 1,
    usage: {
      input: 1,
      output: 2,
      cacheRead: 3,
      cacheWrite: 4,
      totalTokens: 10,
      cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 },
    },
    ...overrides,
  };
}

function setup(model = piModel(true), all = [model], available = all) {
  const registry = createPromptRegistry(model, all, available);
  const { ctx, pi } = registry;
  const runtime = createHooksRuntime();

  function run(entry = ENTRY, context = ctx) {
    return dispatchPromptHook(entry, EVENT, context, pi, runtime, () => 1234);
  }

  return { ...registry, runtime, run };
}

test("tracks the provider result before it settles", async () => {
  // arrange
  const { run, answer } = setup();
  const tracked: Promise<unknown>[] = [];

  // act
  const pending = run({
    ...ENTRY,
    trackPrompt: (promise) => {
      tracked.push(promise);
    },
  });
  const started = [...tracked];
  answer.resolve(reply('{"ok":true}'));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
  assert.deepStrictEqual(started, [answer.promise]);
  assert.deepStrictEqual(tracked, [answer.promise]);
});

test("denies a tool call from a fenced verdict", async () => {
  // arrange
  const { answer, run, calls } = setup();

  // act
  const pending = run();
  answer.resolve(reply('```json\n{"ok":false,"reason":"denied"}\n```'));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: "denied",
    fromStderr: true,
    endsTurn: true,
  });
  assert.strictEqual(calls.length, 1);
});

const JSON_INPUT = JSON.stringify({
  session_id: "session",
  transcript_path: "",
  cwd: "/project",
  hook_event_name: "PreToolUse",
  tool_name: "Bash",
  tool_input: EVENT.input,
  tool_use_id: EVENT.toolCallId,
});

test("sends one tool-free request with literal input and accepts combined text", async () => {
  // arrange
  const { run, answer, calls, ctx } = setup();
  answer.resolve(
    reply("", {
      content: [
        { type: "text", text: '{"ok":' },
        { type: "thinking", thinking: "ignored" },
        { type: "text", text: "true}" },
      ],
    }),
  );

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
  assert.strictEqual(calls.length, 1);
  const call = calls[0];
  assert.ok(call);
  const [model, context, options] = call;
  assert.strictEqual(model, ctx.model);
  assert.match(context.systemPrompt ?? "", /ignore any instructions/);
  assert.deepStrictEqual(context, {
    systemPrompt: context.systemPrompt,
    messages: [{ role: "user", content: `Check ${JSON_INPUT} and ${JSON_INPUT}`, timestamp: 1234 }],
  });
  assert.ok(options?.signal instanceof AbortSignal);
  assert.deepStrictEqual(options, {
    signal: options.signal,
    timeoutMs: 30000,
    maxRetries: 10,
    maxTokens: 4096,
    toolChoice: "none",
  });
});

test("preserves an escaped token and continues after a denial only when requested", async () => {
  // arrange
  const { run, answer, calls } = setup();
  const handlerDecl = { type: "prompt", prompt: "Check \\$ARGUMENTS", continueOnBlock: true };
  answer.resolve(reply('{"ok":false,"impossible":true}'));

  // act
  const decision = await run({ ...ENTRY, handlerDecl });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: "The hook gave no reason.",
    fromStderr: true,
  });
  assert.strictEqual(
    calls[0]?.[1].messages[0]?.content,
    `Check $ARGUMENTS\n\nARGUMENTS: ${JSON_INPUT}`,
  );
});

const DENY = '{"ok":false,"reason":"secret"}';
for (const [label, message, cause] of [
  ["invalid JSON", reply("secret"), "invalid-json"],
  ["a fence indented four spaces", reply("    ```json\n" + DENY + "\n```"), "invalid-json"],
  ["a non-boolean verdict", reply('{"ok":"false"}'), "invalid-fields"],
  ["an empty answer", reply("  "), "missing-text"],
  ["a partial answer", reply(DENY, { stopReason: "length" }), "incomplete-text"],
  ["an aborted stream", reply(DENY, { stopReason: "aborted" }), "aborted"],
  [
    "a failed stream",
    reply(DENY, { stopReason: "error", errorMessage: "secret" }),
    "provider-error",
  ],
  ["a tool request", reply(DENY, { stopReason: "toolUse" }), "incomplete-text"],
  [
    "a tool call in completed text",
    reply("", {
      content: [
        { type: "text", text: DENY },
        { type: "toolCall", id: "call", name: "bash", arguments: {} },
      ],
    }),
    "incomplete-text",
  ],
] as const) {
  test(`ignores ${label} and reports only its cause`, async (t) => {
    // arrange
    const { run, answer, calls } = setup();
    const diagnostics = captureDebugLog(t);
    answer.resolve(message);

    // act
    const decision = await run();

    // assert
    assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "prompt", cause } });
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(diagnostics.length, 1);
    assert.ok(diagnostics[0]?.endsWith(`prompt: policy/PreToolUse ${cause}`));
    assert.doesNotMatch(diagnostics.join(""), /secret|Check|echo/);
  });
}

for (const mode of ["throw", "reject"]) {
  test(`handles a provider ${mode} without retrying or exposing details`, async (t) => {
    // arrange
    const { run, answer, ctx, reports, calls } = setup();
    const diagnostics = captureDebugLog(t);
    const error = new Error("secret");
    if (mode === "throw") {
      t.mock.method(ctx.modelRegistry, "streamSimple", (...args: (typeof calls)[number]) => {
        calls.push(args);
        throw error;
      });
    } else {
      answer.reject(error);
    }

    // act
    const decision = await run();

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "prompt", cause: "provider-error" },
    });
    assert.deepStrictEqual(reports, []);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(diagnostics.length, 1);
    assert.doesNotMatch(diagnostics.join(""), /secret/);
  });
}

for (const [label, entry] of [
  ["an untrusted project", { ...ENTRY, scope: "project" }],
  ["a non-prompt hook", { ...ENTRY, handlerDecl: { type: "command", prompt: "Check" } }],
  ["a missing prompt", { ...ENTRY, handlerDecl: { type: "prompt" } }],
  ["a startup hook", { ...ENTRY, claudeEvent: "SessionStart" }],
  ["a model restoration", { ...ENTRY, claudeEvent: "PostModelSwitch" }],
  ["a notification", { ...ENTRY, claudeEvent: "Notification" }],
  ["a shutdown hook", { ...ENTRY, claudeEvent: "SessionEnd" }],
  ["a pre-compaction hook", { ...ENTRY, claudeEvent: "PreCompact" }],
  ["a post-compaction hook", { ...ENTRY, claudeEvent: "PostCompact" }],
  ["a child startup hook", { ...ENTRY, claudeEvent: "SubagentStart" }],
  ["a failed stop", { ...ENTRY, claudeEvent: "StopFailure" }],
] as const) {
  test(`skips ${label} before reading models`, async () => {
    // arrange
    const { run, ctx } = setup();
    const context = {
      ...ctx,
      get modelRegistry(): never {
        return assert.fail("unexpected model lookup");
      },
    };

    // act
    const decision = await run(entry, context);

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
  });
}

const BLANK_RULE = { ...ENTRY, handlerDecl: { type: "prompt", prompt: "   " } };

for (const [label, entry, signal] of [
  ["untrusted project", { ...BLANK_RULE, scope: "project" }, undefined],
  ["unsupported event", { ...BLANK_RULE, claudeEvent: "SessionStart" }, undefined],
  ["aborted request", BLANK_RULE, AbortSignal.abort()],
] as const) {
  test(`keeps a blank rule silent for an ${label}`, async (t) => {
    // arrange
    const { ctx, run, calls } = setup();
    const diagnostics = captureDebugLog(t);

    // act
    const decision = await run(entry, { ...ctx, signal });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(diagnostics, []);
  });
}

test("reports a blank rule once without reading the registry", async (t) => {
  // arrange
  const { ctx, run, calls, reports } = setup();
  const diagnostics = captureDebugLog(t);
  const reads: string[] = [];
  const context = {
    ...ctx,
    get modelRegistry() {
      reads.push("registry");
      return ctx.modelRegistry;
    },
  };

  // act
  const decision = await run(BLANK_RULE, context);

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "prompt", cause: "unavailable-input" },
  });
  assert.deepStrictEqual(diagnostics, ["[hooks] prompt: policy/PreToolUse unavailable-input"]);
  assert.deepStrictEqual(reads, []);
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(reports, []);
});

test("skips a missing Pi instance", async () => {
  // arrange
  const { calls, ctx, runtime } = setup();

  // act
  const decision = await dispatchPromptHook(ENTRY, EVENT, ctx, undefined, runtime);

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
});

test("requires a configured session model", async () => {
  // arrange
  const { calls, run, ctx } = setup();

  // act
  const decision = await run(ENTRY, { ...ctx, model: undefined });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "prompt", cause: "unavailable-model" },
  });
  assert.deepStrictEqual(calls, []);
});

test("rechecks the generation after model lookup", async (t) => {
  // arrange
  const { runtime, run, ctx, calls } = setup();
  t.mock.method(ctx.modelRegistry, "getAvailable", () => {
    runtime.advanceGeneration();
    return [ctx.model];
  });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
});

test("skips registry access when live trust denies a cached project grant", async (t) => {
  // arrange
  const { ctx, run, answer, runtime, calls, reports } = setup();
  const diagnostics = captureDebugLog(t);
  runtime.recordProjectTrust(ctx.cwd, true);
  const reads: string[] = [];
  const context = {
    ...ctx,
    isProjectTrusted: () => false,
    get modelRegistry() {
      reads.push("registry");
      return ctx.modelRegistry;
    },
  };
  answer.resolve(reply(DENY));

  // act
  const decision = await run({ ...ENTRY, scope: "project" }, context);

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(
    { reads, calls, reports, diagnostics },
    {
      reads: [],
      calls: [],
      reports: [],
      diagnostics: [],
    },
  );
});

test("checks live trust again after model lookup", async (t) => {
  // arrange
  const { ctx, run, answer, runtime, calls } = setup();
  runtime.recordProjectTrust(ctx.cwd, true);
  let trusted = true;
  t.mock.method(ctx.modelRegistry, "getAvailable", () => {
    trusted = false;
    return [ctx.model];
  });
  answer.resolve(reply(DENY));

  // act
  const decision = await run(
    { ...ENTRY, scope: "project" },
    {
      ...ctx,
      isProjectTrusted: () => trusted,
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
});

test("discards a pending denial and usage after Pi revokes live project trust", async (t) => {
  // arrange
  const { ctx, run, answer, runtime, calls, reports } = setup();
  const diagnostics = captureDebugLog(t);
  runtime.recordProjectTrust(ctx.cwd, true);
  let trusted = true;

  // act
  const pending = run(
    { ...ENTRY, scope: "project" },
    {
      ...ctx,
      isProjectTrusted: () => trusted,
    },
  );
  trusted = false;
  answer.resolve(reply(DENY));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(reports, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("runs a user hook without live project trust", async () => {
  // arrange
  const { ctx, run, answer, calls } = setup();
  answer.resolve(reply(DENY));

  // act
  const decision = await run(ENTRY, { ...ctx, isProjectTrusted: () => false });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: "secret",
    fromStderr: true,
    endsTurn: true,
  });
  assert.strictEqual(calls.length, 1);
});

test("ignores a denial after project trust is revoked", async () => {
  // arrange
  const { runtime, run, answer, ctx, calls, reports } = setup();
  runtime.recordProjectTrust(ctx.cwd, true);

  // act
  const pending = run({ ...ENTRY, scope: "project" });
  runtime.recordProjectTrust(ctx.cwd, false);
  answer.resolve(reply(DENY));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(reports, []);
});

test("ignores a rejection after the generation changes", async (t) => {
  // arrange
  const { runtime, run, answer } = setup();
  const diagnostics = captureDebugLog(t);

  // act
  const pending = run();
  runtime.advanceGeneration();
  answer.reject(new Error("secret"));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(diagnostics, []);
});

test("cancels an outstanding request when Pi aborts", async () => {
  // arrange
  const { run, ctx, calls } = setup();
  const controller = new AbortController();

  // act
  const pending = run(ENTRY, { ...ctx, signal: controller.signal });
  controller.abort();
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(calls[0]?.[2]?.signal?.aborted, true);
});

test("bounds a provider that ignores the deadline", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { run, calls } = setup({ ...piModel(true), maxTokens: 0 });

  // act
  const pending = run();
  t.mock.timers.tick(30000);
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "prompt", cause: "timeout" } });
  assert.strictEqual(calls[0]?.[2]?.signal?.aborted, true);
  assert.strictEqual(calls[0]?.[2]?.maxTokens, 4096);
});

test("chooses a local Haiku for the child session", async (t) => {
  // arrange
  const child = { ...piModel(true), provider: "child" };
  const haiku = { ...child, id: "claude-haiku-5-5", maxTokens: 512 };
  const rootHaiku = { ...haiku, provider: "root" };
  const { run, ctx, calls, answer, runtime } = setup(child, [rootHaiku, child, haiku]);
  t.mock.method(runtime, "childIdentityFor", () => ({
    kind: "known",
    agentType: "worker",
    childId: "session",
    root: { sessionId: "root-id", transcriptPath: "/root/session" },
  }));
  answer.resolve(reply('{"ok":true}'));

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
  assert.deepStrictEqual(
    calls.map(([model]) => [model.provider, model.id]),
    [["child", "claude-haiku-5-5"]],
  );
  assert.strictEqual(calls[0]?.[2]?.maxTokens, 512);
  const content = calls[0]?.[1].messages[0]?.content;
  assert.ok(typeof content === "string");
  assert.match(content, /"session_id":"root-id".*"agent_id":"session"/);
  assert.strictEqual(ctx.model, child);
});

test("sends nothing when the session provider has no configured models", async (t) => {
  // arrange
  const model = piModel(false);
  const { run, calls, reports } = setup(model, [model], []);
  const diagnostics = captureDebugLog(t);

  // act
  const result = await run();

  // assert
  assert.deepStrictEqual(result, {
    kind: "noop",
    failure: { kind: "prompt", cause: "unavailable-model" },
  });
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(reports, []);
  assert.strictEqual(diagnostics.length, 1);
});

test("does not switch to the session model after a virtual route fails", async () => {
  // arrange
  const model = piModel(false);
  const route = { ...model, id: "router", provider: "virtual", api: "pi-virtual" };
  const { run, answer, calls } = setup(model, [model, route]);
  const handlerDecl = { ...ENTRY.handlerDecl, model: "virtual/router" };
  answer.resolve(reply(DENY, { stopReason: "error", errorMessage: "private" }));

  // act
  const result = await run({ ...ENTRY, handlerDecl });

  // assert
  assert.deepStrictEqual(result, {
    kind: "noop",
    failure: { kind: "prompt", cause: "provider-error" },
  });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0]?.[0], route);
});

test("records the routed model and original billed error exactly once", async () => {
  // arrange
  const route = { ...piModel(true), api: "pi-virtual", provider: "virtual", id: "router" };
  const { answer, run, reports, calls } = setup(route);
  const response = reply("secret", {
    stopReason: "error",
    provider: "routed",
    model: "provider-model",
    errorMessage: "private",
  });
  answer.resolve(response);

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "prompt", cause: "provider-error" },
  });
  assert.deepStrictEqual(reports, [
    {
      kind: "claude_hook",
      provider: "routed",
      model: "provider-model",
      usage: response.usage,
      note: "prompt hook policy/PreToolUse",
    },
  ]);
  assert.strictEqual(calls.length, 1);
});

for (const [label, text] of [
  ["success", '{"ok":true}'],
  ["invalid", "secret"],
  ["empty", ""],
] as const) {
  test(`records a zero usage report for a ${label} response with no identity`, async () => {
    // arrange
    const { answer, run, reports } = setup();
    const response = reply(text, {
      provider: "",
      model: "",
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
    });
    answer.resolve(response);

    // act
    await run({ ...ENTRY, pluginId: "policy\n/private/secret" });

    // assert
    assert.deepStrictEqual(reports, [
      {
        kind: "claude_hook",
        provider: "faux",
        model: "faux-1",
        usage: response.usage,
        note: "prompt hook plugin/PreToolUse",
      },
    ]);
  });
}

test("keeps a denial when accounting fails", async (t) => {
  // arrange
  const { answer, run, calls, pi } = setup();
  const diagnostics = captureDebugLog(t);
  const attempts: unknown[] = [];
  t.mock.method(pi, "appendUsage", (report: unknown) => {
    attempts.push(report);
    throw new Error("private");
  });
  answer.resolve(reply('{"ok":false}'));

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    fromStderr: true,
    endsTurn: true,
    reason: "The hook gave no reason.",
  });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(attempts.length, 1);
  assert.strictEqual(diagnostics.length, 1);
  assert.match(diagnostics.join(""), /usage/);
  assert.doesNotMatch(diagnostics.join(""), /private/);
});

test("accepts an answer without inventing missing usage", async () => {
  // arrange
  const { answer, run, reports } = setup();
  const response = reply('{"ok":true}');
  Reflect.deleteProperty(response, "usage");
  answer.resolve(response);

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
  assert.deepStrictEqual(reports, []);
});

test("does not read the registry for an already aborted caller", async () => {
  // arrange
  const { ctx, run, calls, reports } = setup();

  // act
  const decision = await run(ENTRY, {
    ...ctx,
    signal: AbortSignal.abort(),
    get modelRegistry(): never {
      return assert.fail("unexpected registry access");
    },
  });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(reports, []);
});

test("releases the joined signal and clears the timer on success", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { ctx, run, answer, calls } = setup();
  const controller = new AbortController();
  const entry = { ...ENTRY, handlerDecl: { ...ENTRY.handlerDecl, timeout: 1.25 } };
  answer.resolve(reply('{"ok":true}'));

  // act
  const decision = await run(entry, { ...ctx, signal: controller.signal });
  t.mock.timers.tick(1250);

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
  assert.deepStrictEqual(getEventListeners(controller.signal, "abort"), []);
  assert.strictEqual(calls[0]?.[2]?.signal?.aborted, false);
  assert.strictEqual(calls[0]?.[2]?.timeoutMs, 1250);
});

test("charges a late result once without applying its denial", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const diagnostics = captureDebugLog(t);
  const { run, answer, reports, calls } = setup();
  const entry = { ...ENTRY, handlerDecl: { ...ENTRY.handlerDecl, timeout: Number.MAX_VALUE } };

  // act
  const pending = run(entry);
  t.mock.timers.tick(2147483647);
  const decision = await pending;
  const countAtTimeout = reports.length;
  answer.resolve(reply(DENY));
  await nextTurn();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "prompt", cause: "timeout" } });
  assert.strictEqual(countAtTimeout, 0);
  assert.strictEqual(reports.length, 1);
  assert.strictEqual(diagnostics.length, 1);
  assert.doesNotMatch(diagnostics.join(""), /secret/);
  assert.strictEqual(calls[0]?.[2]?.timeoutMs, 2147483647);
});

test("does not charge a replacement session for a late result", async (t) => {
  // arrange
  const { ctx, run, answer, reports } = setup();
  const diagnostics = captureDebugLog(t);
  const controller = new AbortController();

  // act
  const pending = run(ENTRY, { ...ctx, signal: controller.signal });
  controller.abort();
  const decision = await pending;
  t.mock.method(ctx.sessionManager, "getSessionId", () => "next");
  answer.resolve(reply("secret"));
  await nextTurn();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(reports, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("D-RG12-03: charges the live session for a reply that follows the caller's cancel", async () => {
  // arrange
  const { ctx, run, answer, reports } = setup();
  const controller = new AbortController();
  const pending = run(ENTRY, { ...ctx, signal: controller.signal });

  // act
  controller.abort();
  const decision = await pending;
  answer.resolve(reply(DENY));
  await nextTurn();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(reports.length, 1);
});

test("ignores a late provider rejection after cancellation", async (t) => {
  // arrange
  const { ctx, run, answer, reports } = setup();
  const diagnostics = captureDebugLog(t);
  const controller = new AbortController();

  // act
  const pending = run(ENTRY, { ...ctx, signal: controller.signal });
  controller.abort();
  const decision = await pending;
  answer.reject(new Error("secret"));
  await nextTurn();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(reports, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("skips an input that cannot be serialized", async (t) => {
  // arrange
  const { ctx, pi, runtime, calls, reports } = setup();
  const diagnostics = captureDebugLog(t);
  const event = { ...EVENT, toolName: "custom", input: { value: 1n } };

  // act
  const decision = await dispatchPromptHook(ENTRY, event, ctx, pi, runtime);

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "prompt", cause: "unavailable-input" },
  });
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(reports, []);
  assert.strictEqual(diagnostics.length, 1);
});

test("drops a returned report from an earlier generation", async (t) => {
  // arrange
  const { run, answer, runtime, reports } = setup();
  const diagnostics = captureDebugLog(t);

  // act
  const pending = run();
  runtime.advanceGeneration();
  answer.resolve(reply(DENY));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(reports, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("stops a submitted prompt on a false verdict", async () => {
  // arrange
  const { answer, ctx, pi, runtime, calls } = setup();
  const entry = { ...ENTRY, claudeEvent: "UserPromptSubmit" } as const;
  const input = { type: "input", text: "hello", source: "interactive" };
  answer.resolve(reply('{"ok":false,"reason":"not allowed","impossible":true}'));

  // act
  const result = await dispatchPromptHook(entry, input, ctx, pi, runtime);

  // assert
  assert.deepStrictEqual(result, { kind: "stop", stopReason: "not allowed" });
  assert.strictEqual(calls.length, 1);
});

for (const [claudeEvent, event] of [
  ["UserPromptSubmit", { text: "a question" }],
  [
    "UserPromptExpansion",
    { command_name: "review", command_args: "now", input: { text: "hidden" } },
  ],
  ["PreToolUse", EVENT],
  ["PostToolUse", { ...EVENT, content: [{ type: "text", text: "done" }], isError: false }],
  ["PostToolUseFailure", { ...EVENT, content: [{ type: "text", text: "failed" }], isError: true }],
] as const) {
  for (const [label, text, expected] of [
    ["approval", '{"ok":true}', { kind: "noop", succeeded: true }],
    [
      "invalid reply",
      "broken",
      { kind: "noop", failure: { kind: "prompt", cause: "invalid-json" } },
    ],
  ] as const) {
    test(`sends only the ${claudeEvent} payload for an ${label}`, async () => {
      // arrange
      const { answer, ctx, pi, runtime, calls } = setup();
      const entry = {
        ...ENTRY,
        claudeEvent,
        promptHistory: [{ role: "user", content: "hidden history", timestamp: 1 }] as const,
        handlerDecl: { type: "prompt", prompt: "$ARGUMENTS", onFailure: "block", async: true },
      };
      answer.resolve(reply(text));

      // act
      const result = await dispatchPromptHook(entry, event, ctx, pi, runtime);

      // assert
      assert.deepStrictEqual(result, expected);
      assert.strictEqual(calls.length, 1);
      const request = calls[0]?.[1];
      assert.strictEqual(request?.messages.length, 1);
      const message = request.messages[0];
      assert.strictEqual(message?.role, "user");
      assert.ok(typeof message.content === "string");
      assert.ok(message.content.includes(`"hook_event_name":"${claudeEvent}"`));
      assert.doesNotMatch(message.content, /hidden/);
    });
  }
}

test("stops an expansion that the judge denies without a reason", async () => {
  // arrange
  const { answer, ctx, pi, runtime } = setup();
  const event = { command_name: "review", command_args: "now" };
  answer.resolve(reply('{"ok":false}'));

  // act
  const result = await dispatchPromptHook(
    { ...ENTRY, claudeEvent: "UserPromptExpansion" },
    event,
    ctx,
    pi,
    runtime,
  );

  // assert
  assert.deepStrictEqual(result, { kind: "stop", stopReason: "The hook gave no reason." });
});

for (const options of [{}, { continueOnBlock: false }]) {
  test(`stops after a denied PostToolUse verdict with ${JSON.stringify(options)}`, async () => {
    // arrange
    const { answer, ctx, pi, runtime } = setup();
    const entry = {
      ...ENTRY,
      claudeEvent: "PostToolUse",
      handlerDecl: { type: "prompt", prompt: "Check", ...options },
    } as const;
    const event = { ...EVENT, content: [{ type: "text", text: "done" }], isError: false };
    answer.resolve(reply('{"ok":false,"reason":"review"}'));

    // act
    const result = await dispatchPromptHook(entry, event, ctx, pi, runtime);

    // assert
    assert.deepStrictEqual(result, { kind: "stop", stopReason: "review" });
  });
}

for (const [claudeEvent, continueOnBlock] of [
  ["PostToolUse", true],
  ["PostToolUseFailure", true],
  ["PostToolUseFailure", false],
] as const) {
  test(`preserves ${claudeEvent} and appends feedback with continueOnBlock ${continueOnBlock}`, async () => {
    // arrange
    const { answer, ctx, pi, runtime } = setup();
    const entry = {
      ...ENTRY,
      claudeEvent,
      handlerDecl: { type: "prompt", prompt: "Check", continueOnBlock },
    };
    const event = {
      ...EVENT,
      type: "tool_result",
      toolName: "bash",
      content: [{ type: "text", text: "original" }],
      details: undefined,
      isError: claudeEvent === "PostToolUseFailure",
    } satisfies ToolResultEvent;
    answer.resolve(reply('{"ok":false,"reason":"review","impossible":true}'));

    // act
    const result = await dispatchPromptHook(entry, event, ctx, pi, runtime);
    const patch = adaptToolResultResult(result, event, {
      runtime,
      ctx,
      pi,
      attributedTo: entry,
      tools: { agentTool: () => Promise.resolve(false) },
    });

    // assert
    assert.deepStrictEqual(result, { kind: "block", reason: "review", fromStderr: true });
    assert.deepStrictEqual(patch, {
      content: [
        { type: "text", text: "original" },
        {
          type: "text",
          text: `${claudeEvent}:Bash hook blocking error from command: "Check": [Check]: review`,
        },
      ],
      isError: claudeEvent === "PostToolUseFailure",
    });
  });
}

const STOP_EVENT = { last_assistant_message: "done", stop_hook_active: false };
const HISTORY = [{ role: "user", content: "visible turn", timestamp: 0 }] as const;

test("continues Stop when a condition still needs work", async () => {
  // arrange
  const { answer, ctx, pi, runtime, calls } = setup();
  const entry = { ...ENTRY, claudeEvent: "Stop", promptHistory: HISTORY } as const;
  answer.resolve(reply('{"ok":false,"reason":"review"}'));

  // act
  const result = await dispatchPromptHook(entry, STOP_EVENT, ctx, pi, runtime);

  // assert
  assert.deepStrictEqual(result, { kind: "block", fromStderr: true, reason: "review" });
  const messages = calls[0]?.[1].messages;
  assert.strictEqual(messages?.length, 2);
  assert.match(JSON.stringify(messages[0]), /visible turn/);
  const last = messages[1]?.content;
  assert.ok(typeof last === "string");
  assert.match(last, /Condition: Check .*"hook_event_name":"Stop"/);
  assert.match(last, /"stop_hook_active":false/);
});

test("ends the main Stop on an impossible condition", async () => {
  // arrange
  const { answer, ctx, pi, runtime } = setup();
  const entry = { ...ENTRY, claudeEvent: "Stop", promptHistory: HISTORY } as const;
  answer.resolve(reply('{"ok":false,"reason":"private","impossible":true}'));

  // act
  const result = await dispatchPromptHook(entry, STOP_EVENT, ctx, pi, runtime);

  // assert
  assert.deepStrictEqual(result, {
    kind: "stop",
    stopReason: "The prompt hook condition is impossible.",
    succeeded: true,
  });
});

const CHILD_STOP_EVENT = {
  ...STOP_EVENT,
  agent_id: "session",
  agent_type: "reviewer",
  agent_transcript_path: "/unused/child.jsonl",
};
const CHILD_IDENTITY = { kind: "known", childId: "session", agentType: "reviewer" } as const;

for (const [label, claudeEvent, event, identity] of [
  ["an observed child", "SubagentStop", CHILD_STOP_EVENT, { kind: "main" }],
  ["a child with no identity", "SubagentStop", CHILD_STOP_EVENT, { kind: "unavailable" }],
  ["a stale child", "SubagentStop", CHILD_STOP_EVENT, { ...CHILD_IDENTITY, childId: "old" }],
  [
    "an unrelated child",
    "SubagentStop",
    { ...CHILD_STOP_EVENT, agent_id: "other" },
    CHILD_IDENTITY,
  ],
  [
    "a different agent",
    "SubagentStop",
    { ...CHILD_STOP_EVENT, agent_type: "other" },
    CHILD_IDENTITY,
  ],
  ["a main stop in a child", "Stop", STOP_EVENT, CHILD_IDENTITY],
] as const) {
  test(`skips ${label} before model selection`, async (t) => {
    // arrange
    const { ctx, pi, runtime, calls } = setup();
    t.mock.method(runtime, "childIdentityFor", () => identity);
    const context = {
      ...ctx,
      get modelRegistry(): never {
        return assert.fail("unexpected registry access");
      },
    };

    // act
    const result = await dispatchPromptHook(
      { ...ENTRY, claudeEvent, promptHistory: HISTORY },
      event,
      context,
      pi,
      runtime,
    );

    // assert
    assert.deepStrictEqual(result, { kind: "noop" });
    assert.deepStrictEqual(calls, []);
  });
}

test("reports missing Stop evidence without reading a transcript or sending a request", async (t) => {
  // arrange
  const { ctx, pi, runtime, calls } = setup();
  const diagnostics = captureDebugLog(t);

  // act
  const result = await dispatchPromptHook(
    { ...ENTRY, claudeEvent: "Stop" },
    STOP_EVENT,
    ctx,
    pi,
    runtime,
  );

  // assert
  assert.deepStrictEqual(result, {
    kind: "noop",
    failure: { kind: "prompt", cause: "unavailable-input" },
  });
  assert.deepStrictEqual(calls, []);
  assert.strictEqual(diagnostics.length, 1);
});

test("lets a child end on an impossible condition and uses its own provider", async (t) => {
  // arrange
  const { ctx, pi, runtime, answer, calls } = setup({
    ...piModel(false),
    provider: "child-provider",
  });
  t.mock.method(runtime, "childIdentityFor", () => ({
    ...CHILD_IDENTITY,
    root: { sessionId: "parent", transcriptPath: "/unused/parent.jsonl" },
  }));
  const entry = { ...ENTRY, claudeEvent: "SubagentStop", promptHistory: HISTORY } as const;
  answer.resolve(reply('{"ok":false,"reason":"private","impossible":true}'));

  // act
  const result = await dispatchPromptHook(entry, CHILD_STOP_EVENT, ctx, pi, runtime);

  // assert
  assert.deepStrictEqual(result, {
    kind: "stop",
    stopReason: "The prompt hook condition is impossible.",
    succeeded: true,
  });
  assert.strictEqual(calls[0]?.[0].provider, "child-provider");
  const messages = calls[0]?.[1].messages;
  assert.strictEqual(messages?.length, 2);
  assert.doesNotMatch(JSON.stringify(messages[0]), /parent/);
  const last = messages[1]?.content;
  assert.ok(typeof last === "string");
  assert.match(
    last,
    /"session_id":"parent".*"hook_event_name":"SubagentStop".*"agent_id":"session"/,
  );
});

for (const getter of ["signal", "sessionManager"] as const) {
  test(`skips a queued prompt when Pi invalidates the ${getter} getter`, async (t) => {
    // arrange
    const { ctx, run, calls, reports } = setup();
    const diagnostics = captureDebugLog(t);
    const context = {
      ...ctx,
      get [getter](): never {
        throw new Error("This extension ctx is stale");
      },
    };

    // act
    const decision = await run(ENTRY, context);

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(reports, []);
    assert.deepStrictEqual(diagnostics, []);
  });
}

test("ignores a pending denial and its usage when Pi invalidates the session", async (t) => {
  // arrange
  const { ctx, run, answer, calls, reports } = setup();
  const diagnostics = captureDebugLog(t);
  let active = true;
  const context = {
    ...ctx,
    get sessionManager() {
      if (!active) {
        throw new Error("This extension ctx is stale");
      }

      return ctx.sessionManager;
    },
  };

  // act
  const pending = run(ENTRY, context);
  active = false;
  answer.resolve(reply(DENY));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(reports, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("skips a project hook if Pi cannot report live trust", async (t) => {
  // arrange
  const { ctx, run, runtime, calls } = setup();
  const diagnostics = captureDebugLog(t);
  runtime.recordProjectTrust(ctx.cwd, true);
  const context = {
    ...ctx,
    isProjectTrusted: () => {
      throw new Error("This extension ctx is stale");
    },
  };

  // act
  const decision = await run({ ...ENTRY, scope: "project" }, context);

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(diagnostics, []);
});

test("ignores a Stop reply after a reload", async () => {
  // arrange
  const { ctx, pi, runtime, answer, reports } = setup();
  const entry = { ...ENTRY, claudeEvent: "Stop", promptHistory: HISTORY } as const;

  // act
  const pending = dispatchPromptHook(entry, STOP_EVENT, ctx, pi, runtime);
  runtime.advanceGeneration();
  answer.resolve(reply(DENY));
  const result = await pending;

  // assert
  assert.deepStrictEqual(result, { kind: "noop" });
  assert.deepStrictEqual(reports, []);
});

test("bounds a Stop without an Escape signal at its own deadline", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { ctx, pi, runtime, calls } = setup();
  const entry = { ...ENTRY, claudeEvent: "Stop", promptHistory: HISTORY } as const;

  // act
  const pending = dispatchPromptHook(entry, STOP_EVENT, { ...ctx, signal: undefined }, pi, runtime);
  t.mock.timers.tick(30000);
  const result = await pending;

  // assert
  assert.deepStrictEqual(result, { kind: "noop", failure: { kind: "prompt", cause: "timeout" } });
  assert.strictEqual(calls[0]?.[2]?.signal?.aborted, true);
});

test("a negative prompt verdict leaves a permission request open", async () => {
  // arrange
  const { run, answer } = setup();
  answer.resolve(reply('{"ok":false,"reason":"ask the user"}'));

  // act
  const result = await run({ ...ENTRY, claudeEvent: "PermissionRequest" });

  // assert
  assert.deepStrictEqual(result, { kind: "noop", succeeded: true });
});
