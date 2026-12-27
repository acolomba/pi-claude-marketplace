import assert from "node:assert/strict";
import { test } from "node:test";

import { subagentDefaultOf } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type {
  ModelRef,
  ModelSnapshot,
} from "../../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ModelScope } from "../../../extensions/pi-claude-marketplace/domain/model-scope.ts";
import type { SubagentDefaultSources } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts";

const OPUS_4_7: ModelRef = { provider: "anthropic", id: "claude-opus-4-7" };
const OPUS_5_6: ModelRef = { provider: "anthropic", id: "claude-opus-5-6" };
const SONNET_4_5: ModelRef = { provider: "anthropic", id: "claude-sonnet-4-5" };
const HAIKU: ModelRef = { provider: "anthropic", id: "claude-haiku-5-5" };
const GPT_5: ModelRef = { provider: "openai", id: "gpt-5" };

/** Pi with a session on Opus 4.7 and no key for `HAIKU`. */
function snapshotOf(): ModelSnapshot<ModelRef> {
  const available = [OPUS_4_7, OPUS_5_6, SONNET_4_5, GPT_5];
  return { session: OPUS_4_7, all: [...available, HAIKU], available };
}

/** What the variable selects from in {@link snapshotOf}, with the user's list `scope`. */
function sourcesWith(scope?: ModelScope): () => SubagentDefaultSources<ModelRef> {
  return () => ({ snapshot: snapshotOf(), scope });
}

function envOf(value: string | undefined): NodeJS.ProcessEnv {
  return value === undefined ? {} : { CLAUDE_CODE_SUBAGENT_MODEL: value };
}

/** A list of the user that allows `allowed`. */
function scopeWith(...allowed: readonly ModelRef[]): ModelScope {
  return {
    allows: ({ id }) => allowed.some((model) => model.id === id),
    refuses: () => false,
  };
}

for (const value of [undefined, "", "   ", "inherit", " Inherit ", "INHERIT"]) {
  test(`D-CPL4-04: the value ${JSON.stringify(value)} gives no model and reads none`, () => {
    // act
    const given = subagentDefaultOf(envOf(value), () => {
      throw new Error("read");
    });

    // assert
    assert.deepStrictEqual(given, { kind: "none" });
  });
}

for (const { value, model } of [
  { value: "opus", model: OPUS_5_6 },
  { value: " OPUS ", model: OPUS_5_6 },
  { value: "claude-sonnet-4-5", model: SONNET_4_5 },
  { value: "openai/gpt-5", model: GPT_5 },
]) {
  test(`D-CPL4-04: in a session on Opus 4.7 the value ${JSON.stringify(value)} gives ${model.id} without a debug line`, (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const given = subagentDefaultOf(envOf(value), sourcesWith());

    // assert
    assert.deepStrictEqual(given, { kind: "model", model });
    assert.deepStrictEqual(logged, []);
  });
}

const LONG = "a".repeat(10_000);

for (const { words, value, reason } of [
  { words: "a model without a key", value: "haiku", reason: "no-key" },
  { words: "a full name without a key", value: "anthropic/claude-haiku-5-5", reason: "no-key" },
  { words: "a model that pi does not know", value: "other/gpt-5", reason: "unknown" },
  { words: "a text that names no model", value: "the best one", reason: "unknown" },
  { words: "a text with a line break", value: "opus\nsonnet", reason: "unknown" },
  { words: "a text of 10,000 characters", value: LONG, reason: "unknown" },
]) {
  test(`D-CPL4-04: ${words} cannot run, for the reason ${reason}`, () => {
    // act
    const given = subagentDefaultOf(envOf(` ${value} `), sourcesWith());

    // assert
    assert.deepStrictEqual(given, { kind: "unusable", written: value, reason });
  });
}

test("T-04-34: a list that leaves out the newest version gives the next one and one debug line", (t) => {
  // arrange
  const logged = captureDebugLog(t);

  // act
  const given = subagentDefaultOf(envOf("opus"), sourcesWith(scopeWith(OPUS_4_7)));

  // assert
  assert.deepStrictEqual(given, { kind: "model", model: OPUS_4_7 });
  assert.deepStrictEqual(logged, [
    "[models] CLAUDE_CODE_SUBAGENT_MODEL gives anthropic/claude-opus-4-7: no provider with a key offers claude-opus-5-6",
  ]);
});

test("T-04-34: a list that leaves out the whole family gives the reason scope", () => {
  // act
  const given = subagentDefaultOf(envOf("opus"), sourcesWith(scopeWith(SONNET_4_5)));

  // assert
  assert.deepStrictEqual(given, { kind: "unusable", written: "opus", reason: "scope" });
});
