import assert from "node:assert/strict";
import { test } from "node:test";

import {
  namesClaudeModel,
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

/** The choice of `ref` for a value that asked for the name `wanted`. */
function steppedTo(ref: string, wanted: string): ModelChoice<Model> {
  return { kind: "model", model: model(ref), wanted };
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
  "claude-haiku-5-5:high",
  "claude-haiku 5-5",
  "Claude-haiku-5-5",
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
  const snapshot = snapshotOf(["faux/faux-1", "other/claude-opus-5-6"], ["faux"], "faux/faux-1");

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
    all: ["openrouter/anthropic/claude-sonnet-5.6", "anthropic/claude-sonnet-5-6"],
    keyed: ["openrouter", "anthropic"],
    session: "anthropic/claude-opus-4-6",
    raw: "sonnet",
    expected: "anthropic/claude-sonnet-5-6",
  },
  {
    label: "a provider with a key wins over the session's provider without one",
    all: ["anthropic/claude-sonnet-5-6", "openrouter/anthropic/claude-sonnet-5.6"],
    keyed: ["openrouter"],
    session: "anthropic/claude-opus-4-6",
    raw: "sonnet",
    expected: "openrouter/anthropic/claude-sonnet-5.6",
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
    all: ["openrouter/anthropic/claude-sonnet-5.6:batch", "openrouter/anthropic/claude-sonnet-5.6"],
    keyed: ["openrouter"],
    session: "openrouter/openai/gpt-5",
    raw: "sonnet",
    expected: "openrouter/anthropic/claude-sonnet-5.6",
  },
  {
    label: "a plain id wins over a fast id",
    all: [
      "vercel-ai-gateway/anthropic/claude-opus-5.6-fast",
      "vercel-ai-gateway/anthropic/claude-opus-5.6",
    ],
    keyed: ["vercel-ai-gateway"],
    session: "vercel-ai-gateway/openai/gpt-5",
    raw: "opus",
    expected: "vercel-ai-gateway/anthropic/claude-opus-5.6",
  },
  {
    label: "the session's region prefix wins over another region and a bare id",
    all: [
      "amazon-bedrock/anthropic.claude-sonnet-5-6",
      "amazon-bedrock/eu.anthropic.claude-sonnet-5-6",
      "amazon-bedrock/us.anthropic.claude-sonnet-5-6",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "sonnet",
    expected: "amazon-bedrock/us.anthropic.claude-sonnet-5-6",
  },
  {
    label: "a session model with no canonical name gives no prefix, so registry order decides",
    all: [
      "amazon-bedrock/eu.anthropic.claude-sonnet-5-6",
      "amazon-bedrock/us.anthropic.claude-sonnet-5-6",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.meta.llama-4",
    raw: "sonnet",
    expected: "amazon-bedrock/eu.anthropic.claude-sonnet-5-6",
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

const EVERY_VERSION = [
  "vendor/claude-3-haiku-20240307",
  "vendor/claude-3-opus-20240229",
  "vendor/claude-3-sonnet-20240229",
  "vendor/claude-3-5-haiku-20241022",
  "vendor/claude-3-5-sonnet-20241022",
  "vendor/claude-3-7-sonnet-20250219",
  "vendor/claude-sonnet-4-20250514",
  "vendor/claude-sonnet-4-5",
  "vendor/claude-sonnet-4-6",
  "vendor/claude-sonnet-5",
  "vendor/claude-sonnet-5-5",
  "vendor/claude-sonnet-5-6",
  "vendor/claude-opus-4-20250514",
  "vendor/claude-opus-4-1",
  "vendor/claude-opus-4-5",
  "vendor/claude-opus-4-6",
  "vendor/claude-opus-4-7",
  "vendor/claude-opus-4-8",
  "vendor/claude-opus-5",
  "vendor/claude-opus-5-5",
  "vendor/claude-opus-5-6",
  "vendor/claude-haiku-4-5",
  "vendor/claude-haiku-5-5",
  "vendor/claude-fable-5",
  "vendor/claude-fable-5-1",
  "vendor/claude-fable-5-2",
  "vendor/claude-mythos-preview",
  "vendor/claude-mythos-5",
  "vendor/claude-mythos-5-1",
  "vendor/claude-mythos-5-2",
];

for (const { word, expected } of [
  { word: "opus", expected: "vendor/claude-opus-5-6" },
  { word: "best", expected: "vendor/claude-opus-5-6" },
  { word: "sonnet", expected: "vendor/claude-sonnet-5-6" },
  { word: "opusplan", expected: "vendor/claude-sonnet-5-6" },
  { word: "haiku", expected: "vendor/claude-haiku-5-5" },
  { word: "fable", expected: "vendor/claude-fable-5-2" },
]) {
  test(`D-CPL4-02: ${word} gives its first choice, ${expected}, when each version has a key`, () => {
    // arrange
    const snapshot = snapshotOf(EVERY_VERSION, ["vendor"], undefined);

    // act
    const choice = resolveClaudeModel(word, snapshot);

    // assert
    assert.deepStrictEqual(choice, chosen(expected));
  });
}

for (const { raw, missing, wanted, expected } of [
  {
    raw: "opus",
    missing: ["claude-opus-5-6"],
    wanted: "claude-opus-5-6",
    expected: "claude-opus-5-5",
  },
  {
    raw: "best",
    missing: ["claude-opus-5-6", "claude-opus-5-5"],
    wanted: "claude-opus-5-6",
    expected: "claude-opus-5",
  },
  {
    raw: "claude-opus-5-5",
    missing: ["claude-opus-5-5"],
    wanted: "claude-opus-5-5",
    expected: "claude-opus-5",
  },
  {
    raw: "claude-opus-5",
    missing: ["claude-opus-5"],
    wanted: "claude-opus-5",
    expected: "claude-opus-4-8",
  },
  {
    raw: "claude-opus-4-7[1m]",
    missing: ["claude-opus-4-7"],
    wanted: "claude-opus-4-7",
    expected: "claude-opus-4-6",
  },
  {
    raw: "sonnet",
    missing: ["claude-sonnet-5-6", "claude-sonnet-5-5"],
    wanted: "claude-sonnet-5-6",
    expected: "claude-sonnet-5",
  },
  {
    raw: "opusplan",
    missing: ["claude-sonnet-5-6"],
    wanted: "claude-sonnet-5-6",
    expected: "claude-sonnet-5-5",
  },
  {
    raw: "claude-sonnet-4-5",
    missing: ["claude-sonnet-4-5"],
    wanted: "claude-sonnet-4-5",
    expected: "claude-sonnet-4-20250514",
  },
  {
    raw: "claude-sonnet-4-0",
    missing: ["claude-sonnet-4-20250514"],
    wanted: "claude-sonnet-4-0",
    expected: "claude-3-7-sonnet-20250219",
  },
  {
    raw: "haiku",
    missing: ["claude-haiku-5-5"],
    wanted: "claude-haiku-5-5",
    expected: "claude-haiku-4-5",
  },
  {
    raw: "claude-haiku-4-5",
    missing: ["claude-haiku-4-5"],
    wanted: "claude-haiku-4-5",
    expected: "claude-3-5-haiku-20241022",
  },
  {
    raw: "fable",
    missing: ["claude-fable-5-2", "claude-fable-5-1"],
    wanted: "claude-fable-5-2",
    expected: "claude-fable-5",
  },
]) {
  test(`D-CPL4-02: ${raw} steps to ${expected} when pi lacks ${missing.join(" and ")}`, () => {
    // arrange
    const lacking = new Set(missing.map((id) => `vendor/${id}`));
    const offered = EVERY_VERSION.filter((ref) => !lacking.has(ref));
    const snapshot = snapshotOf(offered, ["vendor"], undefined);

    // act
    const choice = resolveClaudeModel(raw, snapshot);

    // assert
    assert.deepStrictEqual(choice, steppedTo(`vendor/${expected}`, wanted));
  });
}

for (const { label, all, keyed, session, raw, expected } of [
  {
    label: "haiku starts at 4.5 in a session on Bedrock",
    all: ["amazon-bedrock/anthropic.claude-haiku-5-5", "amazon-bedrock/anthropic.claude-haiku-4-5"],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "haiku",
    expected: chosen("amazon-bedrock/anthropic.claude-haiku-4-5"),
  },
  {
    label: "haiku starts at the newest one of another provider when Bedrock has none",
    all: ["anthropic/claude-haiku-4-5", "anthropic/claude-haiku-5-5"],
    keyed: ["anthropic"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "haiku",
    expected: chosen("anthropic/claude-haiku-5-5"),
  },
  {
    label: "haiku takes 5.5 before 3.5 in a session on Bedrock without 4.5",
    all: [
      "amazon-bedrock/anthropic.claude-3-5-haiku-20241022-v1:0",
      "amazon-bedrock/anthropic.claude-haiku-5-5",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "Haiku[1m]",
    expected: steppedTo("amazon-bedrock/anthropic.claude-haiku-5-5", "claude-haiku-4-5"),
  },
  {
    label: "a full Haiku id keeps its own version in a session on Bedrock",
    all: ["amazon-bedrock/anthropic.claude-haiku-4-5", "amazon-bedrock/anthropic.claude-haiku-5-5"],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "claude-haiku-5-5",
    expected: chosen("amazon-bedrock/anthropic.claude-haiku-5-5"),
  },
  {
    label: "opus starts at the newest version in a session on Bedrock too",
    all: ["amazon-bedrock/anthropic.claude-opus-5-5", "amazon-bedrock/anthropic.claude-opus-5-6"],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "opus",
    expected: chosen("amazon-bedrock/anthropic.claude-opus-5-6"),
  },
  {
    label: "an older version of the session's provider wins over a newer one of another provider",
    all: ["openrouter/anthropic/claude-opus-5.6", "amazon-bedrock/anthropic.claude-opus-4-7"],
    keyed: ["amazon-bedrock", "openrouter"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "opus",
    expected: steppedTo("amazon-bedrock/anthropic.claude-opus-4-7", "claude-opus-5-6"),
  },
  {
    label: "a full id also steps down on the session's provider before it goes to another one",
    all: ["openrouter/anthropic/claude-sonnet-5.5", "amazon-bedrock/anthropic.claude-sonnet-4-6"],
    keyed: ["amazon-bedrock", "openrouter"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "claude-sonnet-5-5",
    expected: steppedTo("amazon-bedrock/anthropic.claude-sonnet-4-6", "claude-sonnet-5-5"),
  },
  {
    label: "a full id takes the nearest newer version of the session's provider before another one",
    all: [
      "openrouter/anthropic/claude-sonnet-4.6",
      "amazon-bedrock/anthropic.claude-sonnet-5-6",
      "amazon-bedrock/anthropic.claude-sonnet-5-5",
    ],
    keyed: ["amazon-bedrock", "openrouter"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "claude-sonnet-4-6",
    expected: steppedTo("amazon-bedrock/anthropic.claude-sonnet-5-5", "claude-sonnet-4-6"),
  },
  {
    label: "a full id takes an older version of the session's provider before a newer one",
    all: [
      "amazon-bedrock/anthropic.claude-opus-4-7",
      "amazon-bedrock/anthropic.claude-opus-4-5",
      "amazon-bedrock/anthropic.claude-opus-4-1",
    ],
    keyed: ["amazon-bedrock"],
    session: "amazon-bedrock/us.anthropic.claude-sonnet-5-6",
    raw: "claude-opus-4-6",
    expected: steppedTo("amazon-bedrock/anthropic.claude-opus-4-5", "claude-opus-4-6"),
  },
  {
    label: "a full id gives the exact version and no older one of another provider",
    all: [
      "openrouter/anthropic/claude-sonnet-4.5",
      "openrouter/anthropic/claude-sonnet-4.6",
      "amazon-bedrock/anthropic.claude-opus-5-5",
    ],
    keyed: ["amazon-bedrock", "openrouter"],
    session: "amazon-bedrock/anthropic.claude-opus-5-5",
    raw: "claude-sonnet-4-6",
    expected: chosen("openrouter/anthropic/claude-sonnet-4.6"),
  },
  {
    label: "a full id never takes a newer version of another provider",
    all: ["amazon-bedrock/anthropic.claude-opus-5-5", "openrouter/anthropic/claude-sonnet-5.6"],
    keyed: ["amazon-bedrock", "openrouter"],
    session: "amazon-bedrock/anthropic.claude-opus-5-5",
    raw: "claude-sonnet-4-6",
    expected: UNKNOWN,
  },
  {
    label: "a full id that names its provider stays that model beside newer ones of the session",
    all: ["amazon-bedrock/anthropic.claude-sonnet-5-5", "anthropic/claude-sonnet-4-6"],
    keyed: ["amazon-bedrock", "anthropic"],
    session: "amazon-bedrock/anthropic.claude-sonnet-5-5",
    raw: "anthropic/claude-sonnet-4-6",
    expected: chosen("anthropic/claude-sonnet-4-6"),
  },
  {
    label: "a newer version that the session's provider offers without a key gives no-key",
    all: ["faux/faux-1", "anthropic/claude-sonnet-5-5"],
    keyed: ["faux"],
    session: "anthropic/claude-opus-5-5",
    raw: "claude-sonnet-4-6",
    expected: NO_KEY,
  },
  {
    label: "the other providers count when the session's provider has another family only",
    all: [
      "github-copilot/claude-opus-5.5",
      "openrouter/anthropic/claude-opus-5.6",
      "amazon-bedrock/anthropic.claude-sonnet-5-6",
    ],
    keyed: ["amazon-bedrock", "github-copilot", "openrouter"],
    session: "amazon-bedrock/anthropic.claude-sonnet-5-6",
    raw: "opus",
    expected: chosen("openrouter/anthropic/claude-opus-5.6"),
  },
  {
    label: "a session's provider without a key does not hold back the others",
    all: ["amazon-bedrock/anthropic.claude-opus-5-5", "openrouter/anthropic/claude-opus-5.6"],
    keyed: ["openrouter"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "opus",
    expected: chosen("openrouter/anthropic/claude-opus-5.6"),
  },
  {
    label: "without a session's model the newest version of all providers wins",
    all: ["amazon-bedrock/anthropic.claude-opus-5-5", "openrouter/anthropic/claude-opus-5.6"],
    keyed: ["amazon-bedrock", "openrouter"],
    session: undefined,
    raw: "opus",
    expected: chosen("openrouter/anthropic/claude-opus-5.6"),
  },
  {
    label: "a session on Bedrock takes its Haiku 5.5 before the Haiku 4.5 of another provider",
    all: ["anthropic/claude-haiku-4-5", "amazon-bedrock/anthropic.claude-haiku-5-5"],
    keyed: ["amazon-bedrock", "anthropic"],
    session: "amazon-bedrock/us.anthropic.claude-opus-4-6-v1",
    raw: "haiku",
    expected: steppedTo("amazon-bedrock/anthropic.claude-haiku-5-5", "claude-haiku-4-5"),
  },
  {
    label:
      "Opus 4.1 gives the newest Opus of the session's provider before the Opus 4.1 of another",
    all: ["openrouter/anthropic/claude-opus-4.1", "anthropic/claude-opus-5-6"],
    keyed: ["anthropic", "openrouter"],
    session: "anthropic/claude-sonnet-5-6",
    raw: "claude-opus-4-1",
    expected: steppedTo("anthropic/claude-opus-5-6", "claude-opus-4-1"),
  },
  {
    label: "a version without a key is skipped when an older one has a key",
    all: ["anthropic/claude-opus-5-6", "github-copilot/claude-opus-5.5"],
    keyed: ["github-copilot"],
    session: "github-copilot/gpt-5",
    raw: "opus",
    expected: steppedTo("github-copilot/claude-opus-5.5", "claude-opus-5-6"),
  },
  {
    label: "the session's provider wins when both have only the older version",
    all: ["openrouter/anthropic/claude-opus-5.5", "github-copilot/claude-opus-5.5"],
    keyed: ["openrouter", "github-copilot"],
    session: "github-copilot/gpt-5",
    raw: "opus",
    expected: steppedTo("github-copilot/claude-opus-5.5", "claude-opus-5-6"),
  },
  {
    label: "without a session's model a full id never steps to a newer version",
    all: ["anthropic/claude-opus-5-6", "anthropic/claude-opus-4-8"],
    keyed: ["anthropic"],
    session: undefined,
    raw: "claude-opus-4-7",
    expected: UNKNOWN,
  },
  {
    label: "a word never steps to another family",
    all: ["anthropic/claude-sonnet-5-6", "anthropic/claude-haiku-5-5"],
    keyed: ["anthropic"],
    session: "anthropic/claude-sonnet-5-6",
    raw: "opus",
    expected: UNKNOWN,
  },
  {
    label: "an older version that only a provider without a key has gives no-key",
    all: ["faux/faux-1", "other/claude-opus-4-8"],
    keyed: ["faux"],
    session: "faux/faux-1",
    raw: "opus",
    expected: NO_KEY,
  },
  {
    label: "claude-mythos-preview is no step of its family",
    all: ["vendor/claude-mythos-preview"],
    keyed: ["vendor"],
    session: undefined,
    raw: "claude-mythos-5-2",
    expected: UNKNOWN,
  },
  {
    label: "claude-mythos-preview has no other version",
    all: ["vendor/claude-mythos-5", "vendor/claude-mythos-5-2"],
    keyed: ["vendor"],
    session: undefined,
    raw: "claude-mythos-preview",
    expected: UNKNOWN,
  },
  {
    label: "an exact provider/id of a provider without a key never steps",
    all: ["other/claude-opus-5-6", "faux/claude-opus-5-5"],
    keyed: ["faux"],
    session: "faux/claude-opus-5-5",
    raw: "other/claude-opus-5-6",
    expected: NO_KEY,
  },
  {
    label: "Opus 4.1 stays on Opus 4.1 when a provider with a key offers it",
    all: ["openrouter/anthropic/claude-opus-5.6", "openrouter/anthropic/claude-opus-4.1"],
    keyed: ["openrouter"],
    session: undefined,
    raw: "claude-opus-4-1",
    expected: chosen("openrouter/anthropic/claude-opus-4.1"),
  },
]) {
  test(`D-CPL4-02: ${label}`, () => {
    // arrange
    const snapshot = snapshotOf(all, keyed, session);

    // act
    const choice = resolveClaudeModel(raw, snapshot);

    // assert
    assert.deepStrictEqual(choice, expected);
  });
}

for (const { raw, wanted } of [
  { raw: "claude-opus-4-0", wanted: "claude-opus-4-0" },
  { raw: "claude-opus-4-20250514", wanted: "claude-opus-4-0" },
  { raw: "claude-opus-4-1", wanted: "claude-opus-4-1" },
  { raw: "claude-opus-4-1-20250805", wanted: "claude-opus-4-1" },
]) {
  test(`D-CPL4-02: the retired ${raw} gives the newest Opus`, () => {
    // arrange
    const snapshot = snapshotOf(
      ["anthropic/claude-opus-4-8", "anthropic/claude-opus-5-5", "anthropic/claude-opus-5-6"],
      ["anthropic"],
      undefined,
    );

    // act
    const choice = resolveClaudeModel(raw, snapshot);

    // assert
    assert.deepStrictEqual(choice, steppedTo("anthropic/claude-opus-5-6", wanted));
  });
}

test("D-RG7-02: two providers equal on every key keep Pi's registry order", () => {
  // arrange
  const first = model("cloudflare/claude-sonnet-5-6");
  const second = model("opencode/claude-sonnet-5-6");
  const snapshot: ModelSnapshot<Model> = {
    session: undefined,
    all: [first, second],
    available: [second, first],
  };

  // act
  const choice = resolveClaudeModel("sonnet", snapshot);

  // assert
  assert.deepStrictEqual(choice, chosen("cloudflare/claude-sonnet-5-6"));
});

for (const { value, expected } of [
  { value: "opus", expected: true },
  { value: "Best", expected: true },
  { value: "sonnet[1m]", expected: true },
  { value: "claude-opus-4-8", expected: true },
  { value: "claude-sonnet-5-6[1m]", expected: true },
  { value: "inherit", expected: false },
  { value: "gpt-5", expected: false },
  { value: "anthropic/claude-opus-5-6", expected: false },
  { value: "claude-opus-5-6:high", expected: false },
]) {
  test(`D-CPL-08: ${JSON.stringify(value)} ${expected ? "names" : "does not name"} a Claude model`, () => {
    // act
    const names = namesClaudeModel(value);

    // assert
    assert.strictEqual(names, expected);
  });
}

for (const { label, all, keyed = ["bank", "corp", "openai"], provider, raw, expected } of [
  {
    label: "its older version wins over a newer one of the session's provider",
    all: ["openai/claude-opus-5-6", "corp/claude-opus-4-8"],
    provider: "corp",
    raw: "opus",
    expected: steppedTo("corp/claude-opus-4-8", "claude-opus-5-6"),
  },
  {
    label: "a full id takes a newer version of it before another provider gets the prompt",
    all: ["openai/claude-opus-4-8", "corp/claude-opus-5-5"],
    provider: "corp",
    raw: "claude-opus-4-8",
    expected: steppedTo("corp/claude-opus-5-5", "claude-opus-4-8"),
  },
  {
    label: "without a model of the family there, the session's provider comes before the others",
    all: ["bank/claude-opus-5-6", "openai/claude-opus-5-5", "corp/chat"],
    provider: "corp",
    raw: "opus",
    expected: steppedTo("openai/claude-opus-5-5", "claude-opus-5-6"),
  },
  {
    label: "without a model of the family at both, another provider runs it",
    all: ["bank/claude-opus-5-6", "openai/gpt-5.5", "corp/chat"],
    provider: "corp",
    raw: "opus",
    expected: chosen("bank/claude-opus-5-6"),
  },
  {
    label: "haiku starts at 4.5 when it is Bedrock",
    all: ["amazon-bedrock/anthropic.claude-haiku-5-5", "amazon-bedrock/anthropic.claude-haiku-4-5"],
    keyed: ["amazon-bedrock"],
    provider: "amazon-bedrock",
    raw: "haiku",
    expected: chosen("amazon-bedrock/anthropic.claude-haiku-4-5"),
  },
  {
    label: "a newer version of it without a key gives no-key",
    all: ["corp/claude-opus-5-5"],
    keyed: [],
    provider: "corp",
    raw: "claude-opus-4-8",
    expected: NO_KEY,
  },
]) {
  test(`D-CPL4-02: with a preferred provider, ${label}`, () => {
    // arrange
    const snapshot = { ...snapshotOf(all, keyed, "openai/gpt-5.5"), provider };

    // act
    const choice = resolveClaudeModel(raw, snapshot);

    // assert
    assert.deepStrictEqual(choice, expected);
  });
}
