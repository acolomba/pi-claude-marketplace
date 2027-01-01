import assert from "node:assert/strict";
import test from "node:test";

import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";

import { postToolBatch } from "../../../extensions/pi-claude-marketplace/bridges/hooks/post-tool-batch.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function batchHost(count = 1) {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket(
    "PostToolBatch",
    Array.from({ length: count }, (_, index) => ({
      scope: "user",
      marketplace: "catalog",
      pluginId: "batch",
      resolvedSource: asAbsolutePluginRoot("/plugin"),
      claudeEvent: "PostToolBatch",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: { type: "command", command: `echo ${index}` },
      declarationIndex: index,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    })),
  );
  const sent: unknown[] = [];
  const notices = createJsonCapture();
  const pi = {
    ...notices.entrySink,
    getAllTools: () => [],
    getCommands: () => [],
    sendMessage: (...args: unknown[]) => sent.push(args),
  } as unknown as ExtensionAPI;
  const ctx = {
    mode: "json",
    cwd: "/test",
    abort: () => sent.push(["abort", runtime.hookStopped]),
  } as unknown as ExtensionContext;
  return { runtime, ctx, pi, sent, notices };
}

function completedTurn() {
  const message = fauxAssistantMessage([
    fauxToolCall("bash", { command: "original" }, { id: "first" }),
    fauxToolCall("unknown", { a: 1 }, { id: "second" }),
  ]);
  const toolResults = [
    {
      role: "toolResult" as const,
      toolCallId: "first",
      toolName: "bash",
      content: [{ type: "text" as const, text: "rewritten" }],
      timestamp: 1,
      isError: false,
    },
    {
      role: "toolResult" as const,
      toolCallId: "second",
      toolName: "unknown",
      content: [{ type: "text" as const, text: "no tool" }],
      timestamp: 2,
      isError: true,
    },
  ];
  return { message, toolResults };
}

test("pairs final results with rewritten inputs and keeps rejected calls in the batch", async () => {
  // arrange
  const { runtime, ctx, pi, sent } = batchHost(2);
  runtime.batchInputs.set("first", { toolName: "bash", input: { command: "changed" } });
  const events: unknown[] = [];

  // act
  await postToolBatch(completedTurn(), ctx, runtime, pi, (entry, event) => {
    events.push(event);
    return Promise.resolve({ kind: "mutate", additionalContext: `note ${entry.declarationIndex}` });
  });

  // assert
  const batch = {
    tool_calls: [
      {
        toolCallId: "first",
        toolName: "bash",
        input: { command: "changed" },
        content: [{ type: "text", text: "rewritten" }],
      },
      {
        toolCallId: "second",
        toolName: "unknown",
        input: { a: 1 },
        content: [{ type: "text", text: "no tool" }],
      },
    ],
  };
  assert.deepStrictEqual(events, [batch, batch]);
  assert.equal(runtime.batchInputs.size, 0);
  assert.deepStrictEqual(sent, [
    [
      {
        customType: "claude-hook-tool-context",
        content: "PostToolBatch hook additional context: note 0\nnote 1",
        display: false,
      },
      { triggerTurn: false },
    ],
  ]);
});

for (const { answer, text } of [
  { answer: { kind: "stop", stopReason: "done" }, text: "done" },
  { answer: { kind: "block", reason: "stop here" }, text: "stop here" },
  { answer: { kind: "block" }, text: "A hook stopped the run." },
] satisfies Array<{ answer: HookExecResult; text: string }>) {
  test(`warns and keeps "${text}" in the conversation before aborting`, async () => {
    // arrange
    const { runtime, ctx, pi, sent, notices } = batchHost();
    const warning = `PostToolBatch: ${text}`;

    // act
    await postToolBatch(completedTurn(), ctx, runtime, pi, () => Promise.resolve(answer));

    // assert
    notices.assertValid();
    assert.deepStrictEqual(notices.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "hook" },
          kind: "hook-notice",
          severity: "warning",
          needsReload: false,
          text: warning,
        },
      },
    ]);
    assert.deepStrictEqual(sent, [
      [
        { customType: "claude-hook-tool-context", content: warning, display: false },
        { triggerTurn: false },
      ],
      ["abort", true],
    ]);
  });
}

test("a failed transcript write cannot undo a block", async () => {
  // arrange
  const { runtime, ctx, pi, sent } = batchHost();
  pi.sendMessage = () => {
    throw new Error("closed");
  };

  // act
  await postToolBatch(completedTurn(), ctx, runtime, pi, () => Promise.resolve({ kind: "block" }));

  // assert
  assert.deepStrictEqual(sent, [["abort", true]]);
});

test("a batch with no decision or context sends nothing", async () => {
  // arrange
  const { runtime, ctx, pi, sent } = batchHost();

  // act
  await postToolBatch(completedTurn(), ctx, runtime, pi, () => Promise.resolve({ kind: "noop" }));

  // assert
  assert.deepStrictEqual(sent, []);
});

for (const skip of ["no hooks", "aborted", "hook stopped", "no assistant", "no results"]) {
  test(`discards the batch without dispatch when the turn has ${skip}`, async () => {
    // arrange
    const { runtime, ctx, pi } = batchHost(skip === "no hooks" ? 0 : 1);
    const turn = completedTurn();
    const events: unknown[] = [];
    runtime.batchInputs.set("first", { toolName: "bash", input: {} });
    runtime.hookStopped = skip === "hook stopped";

    // act
    await postToolBatch(
      {
        message:
          skip === "no assistant" ? { role: "user", content: "go", timestamp: 1 } : turn.message,
        toolResults: skip === "no results" ? [] : turn.toolResults,
      },
      { ...ctx, signal: skip === "aborted" ? AbortSignal.abort() : undefined },
      runtime,
      pi,
      (_entry, event) => {
        events.push(event);
        return Promise.resolve({ kind: "noop" });
      },
    );

    // assert
    assert.deepStrictEqual(events, []);
    assert.equal(runtime.batchInputs.size, 0);
  });
}

test("keeps a user interrupt when a batch hook returns a late block", async () => {
  // arrange
  const { runtime, ctx, pi, sent, notices } = batchHost();
  const controller = new AbortController();
  const context = { ...ctx, signal: controller.signal };

  // act
  await postToolBatch(completedTurn(), context, runtime, pi, () => {
    controller.abort();
    return Promise.resolve({ kind: "block", reason: "late block" });
  });

  // assert
  assert.equal(controller.signal.aborted, true);
  assert.equal(runtime.hookStopped, false);
  assert.deepStrictEqual(notices.entries, []);
  assert.deepStrictEqual(sent, []);
});
