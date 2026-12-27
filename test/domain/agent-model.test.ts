import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AGENT_MODEL_WORDS,
  agentModelOf,
  agentModelValue,
  physicalModels,
  resolveAgentModel,
} from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";

import type { AgentModelChoice } from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";
import type { ModelRef } from "../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ModelScope } from "../../extensions/pi-claude-marketplace/domain/model-scope.ts";

const OPUS_4_8: ModelRef = { provider: "anthropic", id: "claude-opus-4-8" };
const OPUS_5_5: ModelRef = { provider: "anthropic", id: "claude-opus-5-5" };
const SONNET_5: ModelRef = { provider: "anthropic", id: "claude-sonnet-5" };
const SCRIPTED: ModelRef = { provider: "faux", id: "scripted" };

/** Values that have an id, and the value that the id gives back. */
const NAMED: ReadonlyArray<{ readonly value: string; readonly id: string; readonly back: string }> =
  [
    { value: "opus", id: "opus", back: "opus" },
    { value: " Sonnet ", id: "sonnet", back: "sonnet" },
    { value: "HAIKU", id: "haiku", back: "haiku" },
    { value: "fable", id: "fable", back: "fable" },
    { value: "best", id: "best", back: "best" },
    { value: "opusplan", id: "opusplan", back: "opusplan" },
    { value: "Opus[1M]", id: "opus-1m", back: "opus[1m]" },
    { value: "claude-opus-5-5", id: "claude-opus-5-5-or-older", back: "claude-opus-5-5" },
    { value: "claude-opus-5-5[1m]", id: "claude-opus-5-5-or-older", back: "claude-opus-5-5" },
    {
      value: "claude-haiku-4-5@20251001",
      id: "claude-haiku-4-5@20251001-or-older",
      back: "claude-haiku-4-5@20251001",
    },
    { value: "openrouter/a/b-1.5", id: "openrouter/a/b-1.5", back: "openrouter/a/b-1.5" },
    {
      value: "amazon-bedrock/anthropic.claude-haiku-4-5-20251001-v1:0",
      id: "amazon-bedrock/anthropic.claude-haiku-4-5-20251001-v1%3A0",
      back: "amazon-bedrock/anthropic.claude-haiku-4-5-20251001-v1:0",
    },
  ];

describe("agentModelOf", () => {
  for (const { value, id } of NAMED) {
    test(`D-CPL4-09: the value "${value}" gives the id "${id}"`, () => {
      // act
      const model = agentModelOf(value);

      // assert
      assert.deepStrictEqual(model, { kind: "model", id });
    });
  }

  for (const { value, kind } of [
    { value: undefined, kind: "none" },
    { value: "", kind: "none" },
    { value: "  ", kind: "none" },
    { value: "inherit", kind: "inherit" },
    { value: " Inherit ", kind: "inherit" },
    { value: "gpt-5", kind: "unusable" },
    { value: "claude-opus 5", kind: "unusable" },
    { value: "claude-opus-5-5:high", kind: "unusable" },
    { value: "Claude-opus-5-5", kind: "unusable" },
    { value: "faux/helper%3Afree", kind: "unusable" },
    { value: "faux/helper\nname: x", kind: "unusable" },
    { value: "/helper", kind: "unusable" },
    { value: "faux/", kind: "unusable" },
  ]) {
    test(`D-CPL4-09: the value ${JSON.stringify(value)} gives no id, as ${kind}`, () => {
      // act
      const model = agentModelOf(value);

      // assert
      assert.deepStrictEqual(model, { kind });
    });
  }

  for (const { length, kind } of [
    { length: 200, kind: "model" },
    { length: 201, kind: "unusable" },
  ]) {
    test(`T-04-19: an id of ${length} characters is ${kind}`, () => {
      // arrange
      const value = `faux/${"m".repeat(length - "faux/".length)}`;

      // act
      const model = agentModelOf(value);

      // assert
      assert.strictEqual(model.kind, kind);
    });
  }
});

describe("agentModelValue", () => {
  for (const { id, back } of NAMED) {
    test(`T-04-36: the id "${id}" stands for the value "${back}"`, () => {
      // act
      const value = agentModelValue(id);

      // assert
      assert.strictEqual(value, back);
    });
  }

  for (const id of [
    "",
    "inherit",
    "Opus",
    "gpt-5",
    "claude-opus-5-5",
    "faux/helper:free",
    "faux/helper%2Ffree",
  ]) {
    test(`T-04-36: the text "${id}" is no id`, () => {
      // act
      const value = agentModelValue(id);

      // assert
      assert.strictEqual(value, undefined);
    });
  }

  test("D-CPL4-09: every word of Claude Code is an id", () => {
    // act
    const values = AGENT_MODEL_WORDS.map((word) => agentModelValue(word));

    // assert
    assert.deepStrictEqual(values, ["opus", "sonnet", "haiku", "fable", "best", "opusplan"]);
  });
});

test("physicalModels leaves out the provider of the agent models", () => {
  // act
  const models = physicalModels([OPUS_5_5, { provider: "claude-plugins", id: "opus" }, SCRIPTED]);

  // assert
  assert.deepStrictEqual(models, [OPUS_5_5, SCRIPTED]);
});

/** A list of models that a strict setting also refuses. */
function scopeWith(models: readonly ModelRef[], strict: boolean): ModelScope {
  return {
    allows: (model) => models.includes(model),
    refuses: (model) => strict && !models.includes(model),
  };
}

describe("resolveAgentModel", () => {
  const all = [OPUS_4_8, OPUS_5_5, SONNET_5, SCRIPTED];
  const rows: ReadonlyArray<{
    readonly words: string;
    readonly value: string;
    readonly available: readonly ModelRef[];
    readonly parent?: ModelRef;
    readonly scope?: ModelScope;
    readonly choice: AgentModelChoice<ModelRef>;
  }> = [
    {
      words: "D-CPL4-03: a family that the session runs on gives the session's model",
      value: "opus",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "model", model: OPUS_4_8 },
    },
    {
      words: "D-CPL4-03: a family that the session does not run on gives its newest version",
      value: "opus",
      available: all,
      parent: SONNET_5,
      choice: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "D-CPL4-03: the word best does not follow the session",
      value: "best",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "D-CPL4-03: a family with the long context does not follow the session",
      value: "opus[1m]",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "D-CPL4-03: a full id does not follow the session",
      value: "claude-opus-5-5",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "model", model: OPUS_5_5 },
    },
    {
      words: "D-CPL4-02: a full id without a key steps down",
      value: "claude-opus-5-5",
      available: [OPUS_4_8, SCRIPTED],
      parent: SCRIPTED,
      choice: { kind: "model", model: OPUS_4_8, wanted: "claude-opus-5-5" },
    },
    {
      words: "D-CPL4-02: a session without a Claude model has no family",
      value: "opus",
      available: all,
      parent: SCRIPTED,
      choice: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "D-RG7-02: an exact name gives that model",
      value: "faux/scripted",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "model", model: SCRIPTED },
    },
    {
      words: "D-CPL4-05: a family that Pi does not know gives the session's model",
      value: "fable",
      available: all,
      parent: SCRIPTED,
      choice: { kind: "session", model: SCRIPTED, reason: "unknown" },
    },
    {
      words: "D-CPL4-05: a family without a key gives the session's model",
      value: "sonnet",
      available: [OPUS_4_8],
      parent: OPUS_4_8,
      choice: { kind: "session", model: OPUS_4_8, reason: "no-key" },
    },
    {
      words: "D-CPL4-05: with no model of the session nothing can run",
      value: "sonnet",
      available: [OPUS_4_8],
      choice: { kind: "unavailable", reason: "no-key" },
    },
    {
      words: "D-CPL4-05: an empty value names no model",
      value: "",
      available: all,
      parent: OPUS_4_8,
      choice: { kind: "session", model: OPUS_4_8, reason: "unknown" },
    },
    {
      words: "T-04-34: a session's model outside the scope is not followed",
      value: "opus",
      available: all,
      parent: OPUS_4_8,
      scope: scopeWith([OPUS_5_5], false),
      choice: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words:
        "T-04-34: an older version that the scope allows wins over a newer one that it leaves out",
      value: "claude-opus-5-5",
      available: all,
      parent: SCRIPTED,
      scope: scopeWith([OPUS_4_8, SCRIPTED], true),
      choice: { kind: "model", model: OPUS_4_8, wanted: "claude-opus-5-5" },
    },
    {
      words: "T-04-34: the session's model stands in for one that the scope leaves out",
      value: "sonnet",
      available: all,
      parent: SCRIPTED,
      scope: scopeWith([OPUS_5_5], false),
      choice: { kind: "session", model: SCRIPTED, reason: "scope" },
    },
    {
      words: "T-04-34: a strict scope refuses a session's model that it leaves out",
      value: "sonnet",
      available: all,
      parent: SCRIPTED,
      scope: scopeWith([OPUS_5_5], true),
      choice: { kind: "unavailable", reason: "scope" },
    },
    {
      words: "T-04-34: a scope is no reason for a model without a key",
      value: "sonnet",
      available: [SCRIPTED],
      parent: SCRIPTED,
      scope: scopeWith([SCRIPTED], true),
      choice: { kind: "session", model: SCRIPTED, reason: "no-key" },
    },
  ];
  for (const { words, value, available, parent, scope, choice: expectedChoice } of rows) {
    test(words, () => {
      // act
      const choice = resolveAgentModel(value, { snapshot: { all, available }, parent, scope });

      // assert
      assert.deepStrictEqual(choice, expectedChoice);
    });
  }
});
