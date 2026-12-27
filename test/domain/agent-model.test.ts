import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AGENT_MODEL_WORDS,
  agentModelOf,
  agentModelValue,
  allowedModel,
  isAgentModelName,
  outsideModelName,
  physicalModels,
  realModel,
  resolveAgentModel,
} from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";

import type {
  AgentModelChoice,
  ModelSession,
} from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";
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
    { value: "claude-opus-5-5", id: "claude-opus-5-5-or-nearest", back: "claude-opus-5-5" },
    { value: "claude-opus-5-5[1m]", id: "claude-opus-5-5-or-nearest", back: "claude-opus-5-5" },
    {
      value: "claude-haiku-4-5@20251001",
      id: "claude-haiku-4-5@20251001-or-nearest",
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

describe("isAgentModelName", () => {
  for (const { name, ours } of [
    { name: "claude-plugins/opus", ours: true },
    { name: " Claude-Plugins/OPUS:high ", ours: true },
    { name: "opus", ours: false },
    { name: "faux/claude-plugins/opus", ours: false },
    { name: "claude-plugins-eu/opus", ours: false },
  ]) {
    test(`D-CPL4-09: "${name}" ${ours ? "names" : "does not name"} a model of ours`, () => {
      // act
      const answer = isAgentModelName(name);

      // assert
      assert.strictEqual(answer, ours);
    });
  }
});

describe("outsideModelName", () => {
  for (const { name, shown } of [
    { name: "claude-plugins/opus", shown: "opus" },
    { name: "claude-plugins/opus:high", shown: "opus:high" },
    { name: "claude-plugins/sonnet-1m", shown: "sonnet[1m]" },
    { name: "claude-plugins/claude-opus-5-5-or-nearest", shown: "claude-opus-5-5" },
    { name: "claude-plugins/faux/helper%3Afree:low", shown: "faux/helper:free:low" },
    { name: " Claude-Plugins/OPUS ", shown: "OPUS" },
    { name: "claude-opus-5-5-or-nearest", shown: "claude-opus-5-5" },
    { name: "opus", shown: "opus" },
    { name: "faux/helper%3Afree", shown: "faux/helper%3Afree" },
    { name: "faux/claude-opus-5-5:high", shown: "faux/claude-opus-5-5:high" },
    { name: "llama3:8b", shown: "llama3:8b" },
    { name: "", shown: "" },
  ]) {
    test(`D-CPL4-09: "${name}" reads as "${shown}" outside Pi`, () => {
      // act
      const answer = outsideModelName(name);

      // assert
      assert.strictEqual(answer, shown);
    });
  }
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
      words:
        "D-CPL4-02: an agent stays on the session's provider while another one has a newer model",
      value: "opus",
      available: [{ provider: "other", id: "claude-opus-5-6" }, OPUS_4_8, SONNET_5],
      parent: SONNET_5,
      choice: { kind: "model", model: OPUS_4_8, wanted: "claude-opus-5-6" },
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

/** An entry of a session's branch in which `model` answered. */
function answerOf({ provider, id }: ModelRef): Branch[number] {
  return { type: "message", message: { role: "assistant", provider, model: id } };
}

type Branch = ReturnType<ModelSession<ModelRef>["sessionManager"]["getBranch"]>;

const CHANGE: Branch[number] = { type: "model_change" };

const VIRTUAL_OPUS: ModelRef = { provider: "claude-plugins", id: "opus" };

/** A session with `branch` whose registry holds `all`, each with a key unless `available` says otherwise. */
function sessionOf(
  branch: Branch,
  all: readonly ModelRef[],
  available: readonly ModelRef[] = all,
): ModelSession<ModelRef> {
  return {
    modelRegistry: { getAll: () => all, getAvailable: () => available },
    sessionManager: { getBranch: () => branch },
  };
}

function refuseRead(): never {
  throw new Error("a real model needs no read of the session");
}

describe("realModel", () => {
  for (const { label, model } of [
    { label: "a real model", model: SCRIPTED },
    { label: "no model", model: undefined },
  ]) {
    test(`D-CPL4-09: a session on ${label} keeps it, and nothing of the session is read`, () => {
      // act
      const real = realModel(model, {
        get modelRegistry() {
          return refuseRead();
        },
        get sessionManager() {
          return refuseRead();
        },
      });

      // assert
      assert.strictEqual(real, model);
    });
  }

  const all = [VIRTUAL_OPUS, SCRIPTED, OPUS_4_8, OPUS_5_5];
  const rows: ReadonlyArray<{
    readonly words: string;
    readonly model?: ModelRef;
    readonly branch: Branch;
    readonly all?: readonly ModelRef[];
    readonly available?: readonly ModelRef[];
    readonly real: ModelRef | undefined;
  }> = [
    {
      words: "before the first answer it is the model that the id selects",
      branch: [CHANGE],
      real: OPUS_5_5,
    },
    {
      words:
        "a branch with no change of the model and no answer gives the model that the id selects",
      branch: [{ type: "custom" }],
      real: OPUS_5_5,
    },
    {
      words: "before the first answer it steps down to a version with a key",
      branch: [CHANGE],
      available: [VIRTUAL_OPUS, SCRIPTED, OPUS_4_8],
      real: OPUS_4_8,
    },
    {
      words: "after answers it is the model of the last one",
      branch: [CHANGE, answerOf(OPUS_4_8), answerOf(SCRIPTED), { type: "custom" }],
      real: SCRIPTED,
    },
    {
      words: "a message of the user after the answer changes nothing",
      branch: [CHANGE, answerOf(OPUS_4_8), { type: "message", message: { role: "user" } }],
      real: OPUS_4_8,
    },
    {
      words: "an answer from before the last change of the model does not count",
      branch: [answerOf(SCRIPTED), CHANGE],
      real: OPUS_5_5,
    },
    {
      words: "after an answer of a model that Pi no longer has it is the model that the id selects",
      branch: [CHANGE, answerOf(SONNET_5)],
      real: OPUS_5_5,
    },
    {
      words: "a request that reached no real model does not count as an answer",
      branch: [CHANGE, answerOf(VIRTUAL_OPUS)],
      real: OPUS_5_5,
    },
    {
      words: "with no model of the family it names none",
      branch: [CHANGE],
      all: [VIRTUAL_OPUS, SCRIPTED],
      real: undefined,
    },
    {
      words: "an id that no value gives names none",
      model: { provider: "claude-plugins", id: "gpt-5" },
      branch: [CHANGE],
      real: undefined,
    },
  ];
  for (const { words, model = VIRTUAL_OPUS, branch, all: known = all, available, real } of rows) {
    test(`D-CPL4-09: for a session on an agent model, ${words}`, () => {
      // act
      const named = realModel(model, sessionOf(branch, known, available));

      // assert
      assert.strictEqual(named, real);
    });
  }
});

describe("allowedModel", () => {
  const snapshot = {
    session: OPUS_4_8,
    all: [OPUS_4_8, OPUS_5_5, SONNET_5, SCRIPTED],
    available: [OPUS_4_8, OPUS_5_5, SCRIPTED],
  };
  const scopeWith = (...allowed: readonly ModelRef[]): ModelScope => ({
    allows: (model) => allowed.some(({ id }) => id === model.id),
    refuses: () => false,
  });

  for (const { words, value, scope, expected } of [
    {
      words: "the newest version with a key, also in a session on an older one",
      value: "opus",
      scope: undefined,
      expected: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "the next version when the list leaves out the newest",
      value: "opus",
      scope: scopeWith(OPUS_4_8),
      expected: { kind: "model", model: OPUS_4_8, wanted: "claude-opus-5-6" },
    },
    {
      words: "the reason scope when the list leaves out the family",
      value: "opus",
      scope: scopeWith(SCRIPTED),
      expected: { kind: "unavailable", reason: "scope" },
    },
    {
      words: "the reason no-key for a model without a key",
      value: "sonnet",
      scope: undefined,
      expected: { kind: "unavailable", reason: "no-key" },
    },
    {
      words: "the reason unknown for a value that pi does not know",
      value: "openai/gpt-5",
      scope: undefined,
      expected: { kind: "unavailable", reason: "unknown" },
    },
  ]) {
    test(`T-04-34: ${value} gives ${words}`, () => {
      // act
      const choice = allowedModel(value, snapshot, scope);

      // assert
      assert.deepStrictEqual(choice, expected);
    });
  }
});
