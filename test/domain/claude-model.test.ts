import assert from "node:assert/strict";
import { test } from "node:test";

import {
  aliasModel,
  fullModelId,
  resolveClaudeModel,
} from "../../extensions/pi-claude-marketplace/domain/claude-model.ts";

import type {
  ModelChoice,
  ModelSnapshot,
} from "../../extensions/pi-claude-marketplace/domain/claude-model.ts";

interface Model {
  readonly provider: string;
  readonly id: string;
}

/** A model of the registry, written as `provider/id`. */
function model(ref: string): Model {
  const slash = ref.indexOf("/");
  return { provider: ref.slice(0, slash), id: ref.slice(slash + 1) };
}

/**
 * A snapshot of the models `all`, in registry order, of which those of the
 * providers `keyed` have a key, with `session` as the session's model.
 */
function snapshotOf(
  all: readonly string[],
  keyed: readonly string[],
  session: string | undefined,
): ModelSnapshot<Model> {
  const models = all.map(model);
  return {
    session: session === undefined ? undefined : model(session),
    all: models,
    available: models.filter((entry) => keyed.includes(entry.provider)),
  };
}

function chosen(ref: string): ModelChoice<Model> {
  return { kind: "model", model: model(ref) };
}

const UNKNOWN: ModelChoice<Model> = { kind: "unavailable", reason: "unknown" };
const NO_KEY: ModelChoice<Model> = { kind: "unavailable", reason: "no-key" };

// The scripted model's provider with its extra model, both with a key.
const FAUX = snapshotOf(["faux/faux-1", "faux/claude-haiku-5-5"], ["faux"], "faux/faux-1");

for (const raw of ["haiku", " Haiku ", "HAIKU[1M]", "claude-haiku-5-5[1m]", "claude-haiku-5-5"]) {
  test(`D-RG7-02: ${JSON.stringify(raw)} gives the model whose canonical name its mapped id has`, () => {
    // act
    const choice = resolveClaudeModel(raw, FAUX);

    // assert
    assert.deepStrictEqual(choice, chosen("faux/claude-haiku-5-5"));
  });
}

test("D-RG7-02: an exact provider/id gives that model", () => {
  // act
  const choice = resolveClaudeModel("faux/faux-1", FAUX);

  // assert
  assert.deepStrictEqual(choice, chosen("faux/faux-1"));
});

test("D-RG7-02: the model of an exact provider/id is the object of the models with a key", () => {
  // arrange
  const keyedModel = model("faux/faux-1");
  const snapshot: ModelSnapshot<Model> = {
    session: undefined,
    all: [model("faux/faux-1")],
    available: [keyedModel],
  };

  // act
  const choice = resolveClaudeModel("faux/faux-1", snapshot);

  // assert
  assert.strictEqual(choice.kind === "model" && choice.model, keyedModel);
});

for (const { label, raw } of [
  { label: "inherit", raw: "inherit" },
  { label: "INHERIT", raw: " INHERIT " },
  { label: "an empty string", raw: "" },
  { label: "a blank string", raw: "  " },
  { label: "a number", raw: 5 },
  { label: "a boolean", raw: true },
  { label: "a list", raw: ["haiku"] },
  { label: "a mapping", raw: { model: "haiku" } },
  { label: "null", raw: null },
  { label: "no value", raw: undefined },
]) {
  test(`D-RG7-02: ${label} names no model`, () => {
    // act
    const choice = resolveClaudeModel(raw, FAUX);

    // assert
    assert.deepStrictEqual(choice, { kind: "none" });
  });
}

for (const raw of [
  "default",
  "banana",
  "sonet",
  "gpt-5",
  "claude-sonnet-9-9",
  "claude-sonnet-5-5:batch",
  "haiku[1m][1m]",
  "other/model-y",
]) {
  test(`D-RG7-03: ${JSON.stringify(raw)} names no model of the registry`, () => {
    // act
    const choice = resolveClaudeModel(raw, FAUX);

    // assert
    assert.deepStrictEqual(choice, UNKNOWN);
  });
}

test("D-RG7-03: a word that only a provider without a key offers gives no-key", () => {
  // arrange
  const snapshot = snapshotOf(["faux/faux-1", "other/claude-opus-5-5"], ["faux"], "faux/faux-1");

  // act
  const choice = resolveClaudeModel("opus", snapshot);

  // assert
  assert.deepStrictEqual(choice, NO_KEY);
});

test("D-RG7-03: an exact provider/id of a provider without a key gives no-key", () => {
  // arrange
  const snapshot = snapshotOf(["faux/faux-1", "other/model-x"], ["faux"], "faux/faux-1");

  // act
  const choice = resolveClaudeModel("other/model-x", snapshot);

  // assert
  assert.deepStrictEqual(choice, NO_KEY);
});

test("D-RG7-02: a value with a slash that names no registry model is read as a name", () => {
  // arrange
  const snapshot = snapshotOf(["vendor/claude-opus-5-5"], ["vendor"], undefined);

  // act
  const choice = resolveClaudeModel("anthropic/claude-opus-5-5", snapshot);

  // assert
  assert.deepStrictEqual(choice, UNKNOWN);
});

test("D-RG7-02: a claude- id with no canonical name matches a registry id spelled the same way", () => {
  // arrange
  const snapshot = snapshotOf(["vendor/claude-Nova-1.2"], ["vendor"], undefined);

  // act
  const choice = resolveClaudeModel("claude-Nova-1.2", snapshot);

  // assert
  assert.deepStrictEqual(choice, chosen("vendor/claude-Nova-1.2"));
});

test("D-RG7-02: a claude- id with no canonical name matches a registry id with a dot between digits", () => {
  // arrange
  const snapshot = snapshotOf(
    ["vendor/claude-nova-1.2-batch", "vendor/Claude-Nova-1.2"],
    ["vendor"],
    undefined,
  );

  // act
  const choice = resolveClaudeModel("claude-nova-1-2", snapshot);

  // assert
  assert.deepStrictEqual(choice, chosen("vendor/Claude-Nova-1.2"));
});

for (const { label, all, keyed, session, raw, expected } of [
  {
    label: "the session's provider wins over a provider earlier in the registry",
    all: ["openrouter/anthropic/claude-sonnet-5.5", "anthropic/claude-sonnet-5-5"],
    keyed: ["openrouter", "anthropic"],
    session: "anthropic/claude-opus-4-6",
    raw: "sonnet",
    expected: "anthropic/claude-sonnet-5-5",
  },
  {
    label: "a provider with a key wins over the session's provider without one",
    all: ["anthropic/claude-sonnet-5-5", "openrouter/anthropic/claude-sonnet-5.5"],
    keyed: ["openrouter"],
    session: "anthropic/claude-opus-4-6",
    raw: "sonnet",
    expected: "openrouter/anthropic/claude-sonnet-5.5",
  },
  {
    label: "the exact mapped id wins over a shorter id of the same name",
    all: ["anthropic/claude-haiku-4-5", "anthropic/claude-haiku-4-5-20251001"],
    keyed: ["anthropic"],
    session: "anthropic/claude-opus-4-6",
    raw: "claude-haiku-4-5-20251001",
    expected: "anthropic/claude-haiku-4-5-20251001",
  },
  {
    label: "a plain id wins over a batch id",
    all: ["openrouter/anthropic/claude-sonnet-5.5:batch", "openrouter/anthropic/claude-sonnet-5.5"],
    keyed: ["openrouter"],
    session: "openrouter/openai/gpt-5",
    raw: "sonnet",
    expected: "openrouter/anthropic/claude-sonnet-5.5",
  },
  {
    label: "a plain id wins over a fast id",
    all: [
      "vercel-ai-gateway/anthropic/claude-opus-5.5-fast",
      "vercel-ai-gateway/anthropic/claude-opus-5.5",
    ],
    keyed: ["vercel-ai-gateway"],
    session: "vercel-ai-gateway/openai/gpt-5",
    raw: "opus",
    expected: "vercel-ai-gateway/anthropic/claude-opus-5.5",
  },
  {
    label: "the session's region prefix wins over another region and a bare id",
    all: [
      "amazon-bedrock/anthropic.claude-sonnet-5-5",
      "amazon-bedrock/eu.anthropic.claude-sonnet-5-5",
      "amazon-bedrock/us.anthropic.claude-sonnet-5-5",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "sonnet",
    expected: "amazon-bedrock/us.anthropic.claude-sonnet-5-5",
  },
  {
    label: "a session model with no canonical name gives no prefix, so registry order decides",
    all: [
      "amazon-bedrock/eu.anthropic.claude-sonnet-5-5",
      "amazon-bedrock/us.anthropic.claude-sonnet-5-5",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.meta.llama-4",
    raw: "sonnet",
    expected: "amazon-bedrock/eu.anthropic.claude-sonnet-5-5",
  },
]) {
  test(`D-RG7-02: ${label}`, () => {
    // arrange
    const snapshot = snapshotOf(all, keyed, session);

    // act
    const choice = resolveClaudeModel(raw, snapshot);

    // assert
    assert.deepStrictEqual(choice, chosen(expected));
  });
}

test("D-RG7-02: two providers equal on every key keep Pi's registry order", () => {
  // arrange
  const first = model("cloudflare/claude-sonnet-5-5");
  const second = model("opencode/claude-sonnet-5-5");
  const snapshot: ModelSnapshot<Model> = {
    session: undefined,
    all: [first, second],
    available: [second, first],
  };

  // act
  const choice = resolveClaudeModel("sonnet", snapshot);

  // assert
  assert.deepStrictEqual(choice, chosen("cloudflare/claude-sonnet-5-5"));
});

for (const { word, mapped } of [
  { word: "sonnet", mapped: "claude-sonnet-5-5" },
  { word: "opusplan", mapped: "claude-sonnet-5-5" },
  { word: "opus", mapped: "claude-opus-5-5" },
  { word: "haiku", mapped: "claude-haiku-5-5" },
  { word: "fable", mapped: "claude-fable-5-2" },
  { word: "best", mapped: "claude-opus-5-5" },
  { word: "Opus[1M]", mapped: "claude-opus-5-5" },
  { word: "claude-opus-5-5", mapped: undefined },
  { word: "inherit", mapped: undefined },
]) {
  test(`D-CF4-07: aliasModel maps ${JSON.stringify(word)} to ${String(mapped)}`, () => {
    // act
    const alias = aliasModel(word);

    // assert
    assert.strictEqual(alias, mapped);
  });
}

for (const { value, id } of [
  { value: "claude-opus-4-7", id: "claude-opus-4-7" },
  { value: "claude-opus-4-7[1m]", id: "claude-opus-4-7[1m]" },
  { value: "claude-opus-4-7:high", id: undefined },
  { value: "claude-opus 4", id: undefined },
  { value: "gpt-5", id: undefined },
  { value: "Claude-opus-4-7", id: undefined },
]) {
  test(`D-CF4-07: fullModelId passes ${JSON.stringify(value)} as ${String(id)}`, () => {
    // act
    const passed = fullModelId(value);

    // assert
    assert.strictEqual(passed, id);
  });
}
