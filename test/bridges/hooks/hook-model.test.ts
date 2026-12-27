import assert from "node:assert/strict";
import { test } from "node:test";

import { selectPromptModel } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

const SESSION = piModel(false);
const HAIKU = { ...SESSION, id: "claude-haiku-5-5" };
const REMOTE = { ...HAIKU, provider: "other" };
const SONNET = { ...SESSION, id: "claude-sonnet-5-6", provider: "other" };
const SONNET_OF_SESSION = { ...SESSION, id: "claude-sonnet-5-6" };
const VIRTUAL = { ...SESSION, id: "router", provider: "virtual", api: "pi-virtual" };

for (const [label, raw, expected] of [
  ["the default", undefined, HAIKU],
  ["an explicit alias", "sonnet", SONNET],
  ["a full id", "claude-sonnet-5-6", SONNET],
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

for (const raw of ["secret/route", 42, "other/claude-sonnet-5-6"]) {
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
  const selected = selectPromptModel("other/claude-sonnet-5-6", ctx, "agent");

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

test("D-CPL4-02: the default is an older Haiku of the session provider, with one debug line per check", (t) => {
  // arrange
  const older = { ...SESSION, id: "claude-haiku-4-5" };
  const { ctx } = createPromptRegistry(SESSION, [SESSION, REMOTE, older]);
  const diagnostics = captureDebugLog(t);

  // act
  const selected = selectPromptModel(undefined, ctx);
  const agent = selectPromptModel(undefined, ctx, "agent");

  // assert
  assert.strictEqual(selected, older);
  assert.strictEqual(agent, older);
  assert.deepStrictEqual(diagnostics, [
    `[hooks] prompt: default model: the session provider lacks claude-haiku-5-5, so ${SESSION.provider}/claude-haiku-4-5 runs`,
    `[hooks] agent: default model: the session provider lacks claude-haiku-5-5, so ${SESSION.provider}/claude-haiku-4-5 runs`,
  ]);
});

test("D-CPL4-02: the default of a session on Bedrock is Haiku 4.5, with no debug line", (t) => {
  // arrange
  const session = {
    ...SESSION,
    id: "us.anthropic.claude-opus-4-6-v1",
    provider: "amazon-bedrock",
  };
  const newer = { ...session, id: "us.anthropic.claude-haiku-5-5" };
  const older = { ...session, id: "us.anthropic.claude-haiku-4-5-20251001-v1:0" };
  const { ctx } = createPromptRegistry(session, [session, newer, older]);
  const diagnostics = captureDebugLog(t);

  // act
  const selected = selectPromptModel(undefined, ctx);

  // assert
  assert.strictEqual(selected, older);
  assert.deepStrictEqual(diagnostics, []);
});

test("D-CPL4-09: a requested model that gives an older version writes one debug line", (t) => {
  // arrange
  const older = { ...SONNET, id: "claude-sonnet-5-5" };
  const { ctx } = createPromptRegistry(SESSION, [SESSION, HAIKU, older]);
  const diagnostics = captureDebugLog(t);

  // act
  const selected = selectPromptModel("\tsonnet", ctx, "agent");

  // assert
  assert.strictEqual(selected, older);
  assert.deepStrictEqual(diagnostics, [
    '[hooks] agent: requested model "\\tsonnet": no provider with a key offers claude-sonnet-5-6, so other/claude-sonnet-5-5 runs',
  ]);
});

for (const { label, raw, all, expected } of [
  {
    label: "the default is a Haiku of the real model's provider",
    raw: undefined,
    all: [REMOTE, HAIKU],
    expected: HAIKU,
  },
  {
    label: "with no Haiku of that provider the default is the real model",
    raw: undefined,
    all: [REMOTE],
    expected: SONNET_OF_SESSION,
  },
  {
    label: "a request for an agent model gives the default",
    raw: "claude-plugins/haiku",
    all: [HAIKU],
    expected: HAIKU,
  },
]) {
  test(`D-CPL4-09: in a session on an agent model, ${label}`, () => {
    // arrange
    const agentSonnet = { ...SESSION, provider: "claude-plugins", id: "sonnet" };
    const agentHaiku = { ...agentSonnet, id: "haiku" };
    const { ctx } = createPromptRegistry(agentSonnet, [
      agentSonnet,
      agentHaiku,
      SONNET_OF_SESSION,
      ...all,
    ]);

    // act
    const selected = selectPromptModel(raw, ctx);

    // assert
    assert.strictEqual(selected, expected);
  });
}

test("D-CPL4-09: a session on an agent model that no model can run checks nothing", () => {
  // arrange
  const agentOpus = { ...SESSION, provider: "claude-plugins", id: "opus" };
  const { ctx } = createPromptRegistry(agentOpus, [agentOpus, HAIKU]);

  // act
  const selected = selectPromptModel("haiku", ctx);

  // assert
  assert.strictEqual(selected, undefined);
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
