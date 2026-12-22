import assert from "node:assert/strict";
import { test } from "node:test";

import { dispatchPromptHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { HookInvocation } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import type { AssistantMessage } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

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
    return dispatchPromptHook(entry, EVENT, context, pi, runtime);
  }

  return { ...registry, runtime, run };
}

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

test("sends one tool-free request with literal input and accepts combined text", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: 1234 });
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
  assert.deepStrictEqual(decision, { kind: "noop" });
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
    const { run, answer, ctx } = setup();
    const diagnostics = captureDebugLog(t);
    const error = new Error("secret");
    if (mode === "throw") {
      t.mock.method(ctx.modelRegistry, "streamSimple", () => {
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
    assert.strictEqual(diagnostics.length, 1);
    assert.doesNotMatch(diagnostics.join(""), /secret/);
  });
}

for (const [label, entry] of [
  ["an untrusted project", { ...ENTRY, scope: "project" }],
  ["a non-prompt hook", { ...ENTRY, handlerDecl: { type: "command", prompt: "Check" } }],
  ["a missing prompt", { ...ENTRY, handlerDecl: { type: "prompt" } }],
  ["a blank prompt", { ...ENTRY, handlerDecl: { type: "prompt", prompt: " " } }],
  ["a startup hook", { ...ENTRY, claudeEvent: "SessionStart" }],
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

test("ignores a denial after project trust is revoked", async () => {
  // arrange
  const { runtime, run, answer, ctx, calls } = setup();
  runtime.recordProjectTrust(ctx.cwd, true);

  // act
  const pending = run({ ...ENTRY, scope: "project" });
  runtime.recordProjectTrust(ctx.cwd, false);
  answer.resolve(reply(DENY));
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.strictEqual(calls.length, 1);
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
  assert.deepStrictEqual(decision, { kind: "noop" });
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
  assert.deepStrictEqual(
    calls.map(([selected]) => selected),
    [route],
  );
});
