import assert from "node:assert/strict";
import { test } from "node:test";

import { recordAgentUsage } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-usage.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

const SESSION = piModel(true);
const ENTRY = { pluginId: "policy", claudeEvent: "Stop" } as const;
const TOTAL = {
  input: 10,
  output: 20,
  cacheRead: 30,
  cacheWrite: 40,
  cost: 0.35,
  turns: 4,
  toolCalls: 2,
  durationMs: 300,
};
const REPORT = { status: "failed", model: "local/reader-v2", usage: TOTAL };

test("the parent receives one combined cost and the four reported token counts", () => {
  // arrange
  const { pi, reports } = createPromptRegistry(SESSION);

  // act
  recordAgentUsage(pi, ENTRY, SESSION, REPORT);

  // assert
  assert.deepStrictEqual(reports, [
    {
      kind: "claude_hook",
      provider: "local",
      model: "reader-v2",
      note: "agent hook policy/Stop",
      usage: {
        input: 10,
        output: 20,
        cacheRead: 30,
        cacheWrite: 40,
        totalTokens: 100,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.35 },
      },
    },
  ]);
});

for (const model of [undefined, "unqualified", "ambiguous/multi/part", "https://private"]) {
  test(`uses the selected model for an unclear identity ${String(model)}`, () => {
    // arrange
    const { pi, reports } = createPromptRegistry(SESSION);

    // act
    recordAgentUsage(pi, { ...ENTRY, pluginId: "private ".repeat(100) }, SESSION, {
      ...REPORT,
      model,
    });

    // assert
    assert.strictEqual(reports[0]?.provider, "faux");
    assert.strictEqual(reports[0]?.model, "faux-1");
    assert.strictEqual(reports[0]?.note, "agent hook plugin/Stop");
  });
}

for (const [label, terminal] of [
  ["progress", { usage: TOTAL }],
  ["missing report", { status: "completed" }],
  ["refused request", { ...REPORT, status: "invalid_request" }],
  ["unavailable context", { ...REPORT, status: "unavailable_context" }],
  ["duplicate node", { ...REPORT, status: "duplicate_node" }],
  ["negative tokens", { ...REPORT, usage: { ...TOTAL, input: -1 } }],
  ["fractional tokens", { ...REPORT, usage: { ...TOTAL, cacheWrite: 4.2 } }],
  ["overflow", { ...REPORT, usage: { ...TOTAL, output: Number.MAX_SAFE_INTEGER } }],
  ["infinite cost", { ...REPORT, usage: { ...TOTAL, cost: Infinity } }],
  ["negative cost", { ...REPORT, usage: { ...TOTAL, cost: -1 } }],
] as const) {
  test(`appends no entry for ${label}`, () => {
    // arrange
    const { pi, reports } = createPromptRegistry(SESSION);

    // act
    recordAgentUsage(pi, ENTRY, SESSION, terminal);

    // assert
    assert.deepStrictEqual(reports, []);
  });
}

test("an append failure emits one fixed diagnostic without a retry", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { pi } = createPromptRegistry(SESSION);
  const append = t.mock.method(pi, "appendUsage", () => {
    throw new Error("PRIVATE");
  });

  // act
  recordAgentUsage(pi, ENTRY, SESSION, REPORT);

  // assert
  assert.strictEqual(append.mock.callCount(), 1);
  assert.deepStrictEqual(logged, ["[hooks] agent: could not record usage"]);
});
