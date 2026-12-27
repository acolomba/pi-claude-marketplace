import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  resolveAgentModel,
  resolveSubagentModel,
  sessionStandIn,
} from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";

import type { AgentModelChoice } from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";
import type { ModelRef } from "../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ModelScope } from "../../extensions/pi-claude-marketplace/domain/model-scope.ts";

const OPUS_4_8: ModelRef = { provider: "anthropic", id: "claude-opus-4-8" };
const OPUS_5_5: ModelRef = { provider: "anthropic", id: "claude-opus-5-5" };
const SONNET_5: ModelRef = { provider: "anthropic", id: "claude-sonnet-5" };
const SCRIPTED: ModelRef = { provider: "faux", id: "scripted" };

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
      const choice = resolveAgentModel(value, { session: parent, all, available }, scope);

      // assert
      assert.deepStrictEqual(choice, expectedChoice);
    });
  }
});

describe("resolveAgentModel with a preferred provider", () => {
  const CORP_OPUS: ModelRef = { provider: "corp", id: "claude-opus-4-8" };

  for (const { words, provider, available, expected } of [
    {
      words: "takes the family from that provider, not from the session",
      provider: "corp",
      available: [OPUS_5_5, CORP_OPUS],
      expected: { kind: "model", model: CORP_OPUS, wanted: "claude-opus-5-6" },
    },
    {
      words: "keeps the session's model when that provider lacks the family",
      provider: "faux",
      available: [OPUS_4_8, OPUS_5_5, SCRIPTED],
      expected: { kind: "model", model: OPUS_4_8 },
    },
    {
      words: "keeps the session's model when that is the session's provider",
      provider: "anthropic",
      available: [OPUS_4_8, OPUS_5_5],
      expected: { kind: "model", model: OPUS_4_8 },
    },
  ]) {
    test(`D-CPL4-03: a value of the session's family ${words}`, () => {
      // act
      const choice = resolveAgentModel("opus", {
        session: OPUS_4_8,
        provider,
        all: available,
        available,
      });

      // assert
      assert.deepStrictEqual(choice, expected);
    });
  }
});

describe("resolveSubagentModel", () => {
  const snapshot = {
    session: OPUS_4_8,
    all: [OPUS_4_8, OPUS_5_5, SONNET_5, SCRIPTED],
    available: [OPUS_4_8, OPUS_5_5, SCRIPTED],
  };

  for (const { words, value, scope, expected } of [
    {
      words: "the newest version with a key, also in a session on an older one",
      value: "opus",
      scope: undefined,
      expected: { kind: "model", model: OPUS_5_5, wanted: "claude-opus-5-6" },
    },
    {
      words: "the session's model with the reason scope when the list leaves out the family",
      value: "opus",
      scope: scopeWith([SCRIPTED], false),
      expected: { kind: "session", model: OPUS_4_8, reason: "scope" },
    },
    {
      words: "the session's model with the reason no-key for a model without a key",
      value: "sonnet",
      scope: undefined,
      expected: { kind: "session", model: OPUS_4_8, reason: "no-key" },
    },
  ]) {
    test(`D-CPL4-04: ${value} gives ${words}`, () => {
      // act
      const choice = resolveSubagentModel(value, snapshot, scope);

      // assert
      assert.deepStrictEqual(choice, expected);
    });
  }
});

describe("sessionStandIn", () => {
  for (const { words, session, scope, expected } of [
    {
      words: "the session's model with the reason",
      session: SCRIPTED,
      scope: undefined,
      expected: { kind: "session", model: SCRIPTED, reason: "no-key" },
    },
    {
      words: "no model in a session without one",
      session: undefined,
      scope: undefined,
      expected: { kind: "unavailable", reason: "no-key" },
    },
    {
      words: "no model when a strict list leaves the session's out",
      session: SCRIPTED,
      scope: scopeWith([OPUS_5_5], true),
      expected: { kind: "unavailable", reason: "scope" },
    },
  ]) {
    test(`D-CPL4-05: it gives ${words}`, () => {
      // act
      const choice = sessionStandIn<ModelRef>(session, "no-key", scope);

      // assert
      assert.deepStrictEqual(choice, expected);
    });
  }
});
