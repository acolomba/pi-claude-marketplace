import assert from "node:assert/strict";
import { test } from "node:test";

import { selectPromptModel } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

const SESSION = piModel(false);
const HAIKU = { ...SESSION, id: "claude-haiku-5-5" };
const REMOTE = { ...HAIKU, provider: "other" };
const SONNET = { ...SESSION, id: "claude-sonnet-5-5", provider: "other" };
const VIRTUAL = { ...SESSION, id: "router", provider: "virtual", api: "pi-virtual" };

for (const [label, raw, expected] of [
  ["the default", undefined, HAIKU],
  ["an explicit alias", "sonnet", SONNET],
  ["a full id", "claude-sonnet-5-5", SONNET],
  ["an exact provider and model", "other/claude-haiku-5-5", REMOTE],
  ["a virtual route", "virtual/router", VIRTUAL],
] as const) {
  test(`selects the configured model for ${label} in prompt and agent checks`, (t) => {
    // arrange
    const { ctx } = createPromptRegistry(SESSION, [SESSION, REMOTE, HAIKU, SONNET, VIRTUAL]);
    const diagnostics = captureDebugLog(t);

    // act
    const selected = selectPromptModel(raw, ctx);
    const agent = selectPromptModel(raw, ctx, "agent");

    // assert
    assert.strictEqual(selected, expected);
    assert.strictEqual(agent, expected);
    assert.strictEqual(ctx.model, SESSION);
    assert.deepStrictEqual(diagnostics, []);
  });
}

for (const raw of ["secret/route", 42, "other/claude-sonnet-5-5"]) {
  test(`reports one safe fallback for ${raw}`, (t) => {
    // arrange
    const { ctx } = createPromptRegistry(
      SESSION,
      [SESSION, REMOTE, HAIKU, SONNET],
      [SESSION, REMOTE, HAIKU],
    );
    const diagnostics = captureDebugLog(t);

    // act
    const selected = selectPromptModel(raw, ctx);

    // assert
    assert.strictEqual(selected, HAIKU);
    assert.strictEqual(diagnostics.length, 1);
    assert.match(diagnostics.join(""), /trying the session provider/);
    assert.ok(!diagnostics.join("").includes(String(raw)));
  });
}

test("reports an unavailable agent model without revealing the request", (t) => {
  // arrange
  const { ctx, calls } = createPromptRegistry(
    SESSION,
    [SESSION, REMOTE, HAIKU, SONNET],
    [SESSION, REMOTE, HAIKU],
  );
  const diagnostics = captureDebugLog(t);

  // act
  const selected = selectPromptModel("other/claude-sonnet-5-5", ctx, "agent");

  // assert
  assert.strictEqual(selected, HAIKU);
  assert.strictEqual(ctx.model, SESSION);
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(diagnostics, [
    "[hooks] agent: requested model unavailable, trying the session provider",
  ]);
});

test("keeps the session model when only another provider offers a keyed Haiku", () => {
  // arrange
  const { ctx } = createPromptRegistry(SESSION, [SESSION, REMOTE, HAIKU], [SESSION, REMOTE]);

  // act
  const selected = selectPromptModel(undefined, ctx);
  const agent = selectPromptModel(undefined, ctx, "agent");

  // assert
  assert.strictEqual(selected, SESSION);
  assert.strictEqual(agent, SESSION);
});

test("uses no default when the session provider is unavailable", () => {
  // arrange
  const { ctx } = createPromptRegistry(SESSION, [SESSION, REMOTE], [REMOTE]);

  // act
  const selected = selectPromptModel(undefined, ctx);
  const agent = selectPromptModel(undefined, ctx, "agent");

  // assert
  assert.strictEqual(selected, undefined);
  assert.strictEqual(agent, undefined);
});

test("requires a session model even for an explicit request", () => {
  // arrange
  const { ctx } = createPromptRegistry(SESSION, [SESSION, SONNET]);

  // act
  const selected = selectPromptModel("sonnet", { ...ctx, model: undefined });

  // assert
  assert.strictEqual(selected, undefined);
});
