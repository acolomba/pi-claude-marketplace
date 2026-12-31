import assert from "node:assert/strict";
import { test } from "node:test";

import { compactWithHooks } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-compaction.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { SessionBeforeCompactEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function compactEvent(): SessionBeforeCompactEvent {
  return {
    type: "session_before_compact",
    preparation: {
      firstKeptEntryId: "kept",
      messagesToSummarize: [],
      turnPrefixMessages: [],
      isSplitTurn: false,
      tokensBefore: 47,
      fileOps: { read: new Set(), written: new Set(), edited: new Set() },
      settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 50 },
    },
    branchEntries: [],
    customInstructions: "Keep names.",
    reason: "manual",
    willRetry: false,
    signal: new AbortController().signal,
  };
}

const HOOKS = [
  { kind: "noop" },
  { kind: "mutate", compactionInstructions: "Keep tags." },
  { kind: "mutate", compactionInstructions: "Keep dates." },
] as const;

for (const { settings, timeoutMs } of [
  { settings: {}, timeoutMs: undefined },
  { settings: { httpIdleTimeoutMs: 0, websocketConnectTimeoutMs: 1200 }, timeoutMs: 2_147_483_647 },
  { settings: { retry: { provider: { timeoutMs: 6000 } } }, timeoutMs: 6000 },
]) {
  test(`sends the user and hook instructions in order and keeps the usage with timeout ${timeoutMs ?? "default"}`, async () => {
    // arrange
    const model = piModel(true);
    const { ctx, pi, calls, answer, reports } = createPromptRegistry(model);
    const event = compactEvent();
    const usage = {
      input: 1,
      output: 2,
      cacheRead: 3,
      cacheWrite: 4,
      totalTokens: 10,
      cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 },
    };
    answer.resolve({
      role: "assistant",
      content: [{ type: "text", text: "Summary." }],
      stopReason: "stop",
      api: "faux",
      model: model.id,
      provider: model.provider,
      timestamp: 1,
      usage,
    });

    // act
    const summary = await compactWithHooks(HOOKS, event, {
      ctx,
      pi: { ...pi, getSettings: () => settings },
    });

    // assert
    assert.deepStrictEqual(summary, {
      compaction: {
        summary: "Summary.",
        firstKeptEntryId: "kept",
        tokensBefore: 47,
        usage,
        details: { readFiles: [], modifiedFiles: [] },
      },
    });
    assert.deepStrictEqual(reports, []);
    const [request] = calls;
    assert.ok(request);
    const [selected, context, options] = request;
    assert.deepStrictEqual(selected, model);
    assert.strictEqual(options?.signal, event.signal);
    assert.strictEqual(options?.cacheRetention, "none");
    assert.strictEqual(options?.websocketConnectTimeoutMs, settings.websocketConnectTimeoutMs);
    if (timeoutMs !== undefined) {
      assert.strictEqual(options?.timeoutMs, timeoutMs);
    }

    const content = context.messages.at(-1)?.content;
    assert.ok(Array.isArray(content));
    const [part] = content;
    assert.ok(part?.type === "text");
    assert.deepStrictEqual(part.text.split("Additional focus: ").slice(1), [
      "Keep names.\nKeep tags.\nKeep dates.",
    ]);
  });
}

test("keeps Pi's default summary for empty hook output or a missing model or host", async () => {
  // arrange
  const { ctx, pi, calls } = createPromptRegistry(piModel(false));
  const event = compactEvent();

  // act
  const empty = await compactWithHooks([], event, { ctx, pi });
  const missing = await compactWithHooks(HOOKS, event, { ctx: { ...ctx, model: undefined }, pi });
  const noHost = await compactWithHooks(HOOKS, event, { ctx, pi: undefined });

  // assert
  assert.deepStrictEqual([empty, missing, noHost, calls], [undefined, undefined, undefined, []]);
});

test("cancels after a failed summary so Pi does not call the provider again", async () => {
  // arrange
  const { ctx, pi, calls, answer } = createPromptRegistry(piModel(false));
  const event = compactEvent();
  const host = { ...pi, getSettings: () => ({ retry: { enabled: false } }) };

  // act
  const pending = compactWithHooks(HOOKS, event, { ctx, pi: host });
  answer.reject(new Error("failed"));
  const cancellation = await pending;

  // assert
  assert.deepStrictEqual(cancellation, { cancel: true });
  assert.strictEqual(calls.length, 1);
});
