import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  agentDescriptionOf,
  agentOverrideOf,
  modelScopeOf,
  projectRootPolicyOf,
  subagentDefaultModelOf,
  subagentFoldersOf,
  subagentProviderOf,
} from "../../extensions/pi-claude-marketplace/domain/model-scope.ts";

import type { ModelRef } from "../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ModelScopeSources } from "../../extensions/pi-claude-marketplace/domain/model-scope.ts";

const OPUS: ModelRef = { provider: "anthropic", id: "claude-opus-5-5" };
const HAIKU: ModelRef = { provider: "anthropic", id: "claude-haiku-5-5" };
const SCRIPTED: ModelRef = { provider: "faux", id: "scripted" };
const MODELS = [OPUS, HAIKU, SCRIPTED];

const PARENT: ModelScopeSources = { parent: SCRIPTED };

function settingsWith(modelScope: unknown): unknown {
  return { subagents: { modelScope } };
}

/** The ids of the models that `settings` allows and refuses, or `undefined` without a scope. */
function verdictOf(
  settings: unknown,
  sources: ModelScopeSources,
): { readonly allowed: string[]; readonly refused: string[] } | undefined {
  const scope = modelScopeOf({ user: settings }, sources);
  return (
    scope && {
      allowed: MODELS.filter(scope.allows).map(({ id }) => id),
      refused: MODELS.filter(scope.refuses).map(({ id }) => id),
    }
  );
}

describe("modelScopeOf", () => {
  for (const { words, settings, agent } of [
    { words: "settings that are no object", settings: undefined },
    { words: "no key subagents", settings: {} },
    { words: "subagents that is a list", settings: { subagents: [] } },
    { words: "no modelScope", settings: { subagents: {} } },
    { words: "a modelScope that is null", settings: settingsWith(null) },
    { words: "a list without enforce", settings: settingsWith({ allow: ["faux/*"] }) },
    {
      words: "enforce that is a text",
      settings: settingsWith({ enforce: "true", allow: ["a/b"] }),
    },
    { words: "enforce without a list", settings: settingsWith({ enforce: true }) },
    { words: "a list that is a text", settings: settingsWith({ enforce: true, allow: "faux/*" }) },
    { words: "a list with a number", settings: settingsWith({ enforce: true, allow: ["a/b", 5] }) },
    { words: "a list of spaces", settings: settingsWith({ enforce: true, allow: ["  "] }) },
    {
      words: "a list of another agent",
      settings: settingsWith({ enforce: true, agents: { "demo:other": { allow: ["faux/*"] } } }),
      agent: "demo:reader",
    },
    {
      words: "a list of one agent and no name of an agent",
      settings: settingsWith({ enforce: true, agents: { "demo:reader": { allow: ["faux/*"] } } }),
    },
  ]) {
    test(`D-CPL4-09: ${words}: no scope`, () => {
      // act
      const scope = modelScopeOf(
        { user: settings },
        { ...PARENT, ...(agent === undefined ? {} : { agent }) },
      );

      // assert
      assert.strictEqual(scope, undefined);
    });
  }

  const RULES: ReadonlyArray<{
    readonly words: string;
    readonly allow: readonly string[];
    readonly sources?: ModelScopeSources;
    readonly allowed: readonly string[];
  }> = [
    { words: "a whole name", allow: ["faux/scripted"], allowed: ["scripted"] },
    {
      words: "a name in another letter case, with spaces around it",
      allow: [" Anthropic/Claude-Opus-5-5 "],
      allowed: ["claude-opus-5-5"],
    },
    { words: "an id without its provider", allow: ["claude-opus-5-5"], allowed: [] },
    { words: "a part of a name", allow: ["faux/script"], allowed: [] },
    {
      words: "a star at the end",
      allow: ["anthropic/*"],
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
    },
    {
      words: "a star at the start",
      allow: ["*-5-5"],
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
    },
    { words: "stars around a text", allow: ["*haiku*"], allowed: ["claude-haiku-5-5"] },
    { words: "a text that a star may not share", allow: ["faux/scripted*ed"], allowed: [] },
    { words: "texts in another order", allow: ["*haiku*anthropic*"], allowed: [] },
    { words: "another character of a pattern", allow: ["faux/s.ripted", "faux/[s]*"], allowed: [] },
    { words: "the word inherit", allow: ["inherit"], allowed: ["scripted"] },
    {
      words: "the word inherit without a parent",
      allow: ["inherit"],
      sources: { parent: undefined },
      allowed: [],
    },
    {
      words: "the word scoped",
      allow: ["scoped"],
      sources: { parent: SCRIPTED, scoped: [OPUS, HAIKU] },
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
    },
    {
      words: "the word scoped with an empty list",
      allow: ["scoped"],
      sources: { parent: SCRIPTED, scoped: [] },
      allowed: ["scripted"],
    },
    {
      words: "the word scoped without a list and without a parent",
      allow: ["scoped"],
      sources: { parent: undefined },
      allowed: [],
    },
  ];
  for (const { words, allow, sources = PARENT, allowed } of RULES) {
    test(`D-CPL4-09: ${words} allows [${allowed.join(", ")}]`, () => {
      // act
      const verdict = verdictOf(settingsWith({ enforce: true, allow }), sources);

      // assert
      assert.deepStrictEqual(verdict, { allowed, refused: [] });
    });
  }

  const HAIKU_ONLY = { allow: ["*haiku*"] };
  const ANTHROPIC_ONLY = { allow: ["anthropic/*"] };

  for (const { words, modelScope, allowed, refused } of [
    {
      words: "a strict list refuses what it leaves out",
      modelScope: { enforce: true, strict: true, ...ANTHROPIC_ONLY },
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
      refused: ["scripted"],
    },
    {
      words: "strict that is a text refuses nothing",
      modelScope: { enforce: true, strict: "true", ...ANTHROPIC_ONLY },
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
      refused: [],
    },
    {
      words: "a model must stand in the list for all agents and in that of the agent",
      modelScope: { enforce: true, ...ANTHROPIC_ONLY, agents: { "demo:reader": HAIKU_ONLY } },
      allowed: ["claude-haiku-5-5"],
      refused: [],
    },
    {
      words: "the list of the agent takes enforce and strict from the other",
      modelScope: { enforce: true, strict: true, agents: { "demo:reader": HAIKU_ONLY } },
      allowed: ["claude-haiku-5-5"],
      refused: ["claude-opus-5-5", "scripted"],
    },
    {
      words: "the list of the agent has its own strict",
      modelScope: {
        enforce: true,
        strict: true,
        ...ANTHROPIC_ONLY,
        agents: { "demo:reader": { strict: false, ...HAIKU_ONLY } },
      },
      allowed: ["claude-haiku-5-5"],
      refused: ["scripted"],
    },
    {
      words: "the list of the agent has its own enforce",
      modelScope: {
        enforce: true,
        ...ANTHROPIC_ONLY,
        agents: { "demo:reader": { enforce: false, ...HAIKU_ONLY } },
      },
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
      refused: [],
    },
  ]) {
    test(`D-CPL4-09: ${words}`, () => {
      // act
      const verdict = verdictOf(settingsWith(modelScope), { ...PARENT, agent: "demo:reader" });

      // assert
      assert.deepStrictEqual(verdict, { allowed, refused });
    });
  }

  const USER_LIST = settingsWith({ enforce: true, strict: true, ...HAIKU_ONLY });

  for (const { words, project, allowed } of [
    {
      words: "a list of the project replaces the user's",
      project: settingsWith({ enforce: true, ...ANTHROPIC_ONLY }),
      allowed: ["claude-opus-5-5", "claude-haiku-5-5"],
    },
    {
      words: "a list of the project without enforce ends the user's",
      project: settingsWith(ANTHROPIC_ONLY),
      allowed: undefined,
    },
    {
      words: "a project that only turns enforce off ends the user's list",
      project: settingsWith({ enforce: false }),
      allowed: undefined,
    },
    {
      words: "a project with an empty modelScope keeps the user's list",
      project: settingsWith({}),
      allowed: ["claude-haiku-5-5"],
    },
    {
      words: "a project with other settings keeps the user's list",
      project: { subagents: { projectRootResolution: "nearest" } },
      allowed: ["claude-haiku-5-5"],
    },
  ]) {
    test(`D-CPL4-09: ${words}`, () => {
      // act
      const scope = modelScopeOf({ user: USER_LIST, project }, PARENT);

      // assert
      assert.deepStrictEqual(scope && MODELS.filter(scope.allows).map(({ id }) => id), allowed);
    });
  }

  test(
    "T-04-35: a pattern with 200 stars answers at once for a long id",
    { timeout: 1_000 },
    () => {
      // arrange
      const pattern = `${"*a".repeat(200)}*b`;
      const long: ModelRef = { provider: "faux", id: "a".repeat(20_000) };

      // act
      const scope = modelScopeOf(
        { user: settingsWith({ enforce: true, allow: [pattern] }) },
        PARENT,
      );

      // assert
      assert.strictEqual(scope?.allows(long), false);
    },
  );

  test("D-CPL4-09: the name of an agent in the setting counts without the spaces around it", () => {
    // arrange
    const settings = settingsWith({
      enforce: true,
      agents: { " demo:reader ": { allow: ["faux/*"] } },
    });

    // act
    const verdict = verdictOf(settings, { ...PARENT, agent: "demo:reader" });

    // assert
    assert.deepStrictEqual(verdict?.allowed, ["scripted"]);
  });
});

describe("projectRootPolicyOf", () => {
  for (const { setting, policy } of [
    { setting: "nearest", policy: "nearest" },
    { setting: "git-root", policy: "git-root" },
    { setting: "other", policy: undefined },
    { setting: undefined, policy: undefined },
  ]) {
    test(`D-CPL4-09: projectRootResolution ${String(setting)} gives ${String(policy)}`, () => {
      // act
      const named = projectRootPolicyOf({ subagents: { projectRootResolution: setting } });

      // assert
      assert.strictEqual(named, policy);
    });
  }
});

describe("agentDescriptionOf", () => {
  test("a project can enable an agent and keep the user's description for this provider", () => {
    // arrange
    const user = {
      subagents: {
        agentOverrides: { "demo:reader": { disabled: true, description: "User" } },
        agentOverridesByProvider: { faux: { "demo:reader": { description: "  Preview  " } } },
      },
    };
    const project = { subagents: { agentOverrides: { "demo:reader": { disabled: false } } } };

    // act
    const description = agentDescriptionOf({ user, project }, "demo:reader", "faux", "File");

    // assert
    assert.equal(description, "Preview");
  });

  test("a provider can hide one agent without hiding another", () => {
    // arrange
    const user = {
      subagents: {
        agentOverridesByProvider: { faux: { "demo:reader": { disabled: true } } },
      },
    };

    // act
    const hidden = agentDescriptionOf({ user }, "demo:reader", "faux", "Read");
    const shown = agentDescriptionOf({ user }, "demo:writer", "faux", "Write");

    // assert
    assert.equal(hidden, undefined);
    assert.equal(shown, "Write");
  });
});

describe("agentOverrideOf", () => {
  function overrides(model: unknown): unknown {
    return { "demo:reader": { model } };
  }

  for (const { words, user, project, expected } of [
    { words: "no settings give none", user: undefined, project: undefined, expected: undefined },
    {
      words: "the user's override counts",
      user: { agentOverrides: overrides("opus") },
      project: undefined,
      expected: "opus",
    },
    {
      words: "the project's override wins",
      user: { agentOverrides: overrides("opus") },
      project: { agentOverrides: overrides(false) },
      expected: false,
    },
    {
      words: "the override for the provider wins within one file",
      user: {
        agentOverrides: overrides("opus"),
        agentOverridesByProvider: { faux: overrides("haiku") },
      },
      project: undefined,
      expected: "haiku",
    },
    {
      words: "the project's override wins over the user's one for the provider",
      user: { agentOverridesByProvider: { faux: overrides("haiku") } },
      project: { agentOverrides: overrides("opus") },
      expected: "opus",
    },
    {
      words: "an override for another provider does not count",
      user: { agentOverridesByProvider: { other: overrides("haiku") } },
      project: undefined,
      expected: undefined,
    },
    {
      words: "an override for another agent does not count",
      user: { agentOverrides: { "demo:other": { model: "haiku" } } },
      project: undefined,
      expected: undefined,
    },
    {
      words: "an override that is a number does not count",
      user: { agentOverrides: overrides(5) },
      project: undefined,
      expected: undefined,
    },
  ]) {
    test(`D-CPL4-04: ${words}`, () => {
      // act
      const model = agentOverrideOf(
        { user: { subagents: user }, project: { subagents: project } },
        "demo:reader",
        "faux",
      );

      // assert
      assert.strictEqual(model, expected);
    });
  }

  test("D-CPL4-04: without a provider only the override for the agent counts", () => {
    // act
    const model = agentOverrideOf(
      {
        user: {
          subagents: {
            agentOverrides: overrides("opus"),
            agentOverridesByProvider: { faux: overrides("haiku") },
          },
        },
      },
      "demo:reader",
      undefined,
    );

    // assert
    assert.strictEqual(model, "opus");
  });
});

describe("subagentDefaultModelOf", () => {
  for (const { words, user, project, expected } of [
    { words: "the user's default counts", user: "opus", project: undefined, expected: "opus" },
    { words: "the project's default wins", user: "opus", project: "haiku", expected: "haiku" },
    {
      words: "a default that is a number does not count",
      user: 5,
      project: 5,
      expected: undefined,
    },
  ]) {
    test(`D-CPL4-04: ${words}`, () => {
      // act
      const model = subagentDefaultModelOf({
        user: { subagents: { defaultModel: user } },
        project: { subagents: { defaultModel: project } },
      });

      // assert
      assert.strictEqual(model, expected);
    });
  }
});

describe("subagentProviderOf", () => {
  function preferring(defaultProvider: unknown): unknown {
    return { "demo:reader": { defaultProvider } };
  }

  for (const { words, user, project, expected } of [
    { words: "no settings name none", expected: undefined },
    {
      words: "the user's setting counts, without the spaces around it",
      user: { defaultProvider: " corp " },
      expected: "corp",
    },
    {
      words: "the project's setting wins",
      user: { defaultProvider: "corp" },
      project: { defaultProvider: "team" },
      expected: "team",
    },
    {
      words: "the override of the agent wins over the project's setting",
      user: { agentOverrides: preferring("corp") },
      project: { defaultProvider: "team" },
      expected: "corp",
    },
    {
      words: "the project's override wins over the user's one for the provider",
      user: { agentOverridesByProvider: { faux: preferring("corp") } },
      project: { agentOverrides: preferring("team") },
      expected: "team",
    },
    {
      words: "the override for the provider wins within one file",
      user: {
        agentOverrides: preferring("corp"),
        agentOverridesByProvider: { faux: preferring("team") },
      },
      expected: "team",
    },
    {
      words: "an override with false takes the setting for all agents away",
      user: { defaultProvider: "corp", agentOverrides: preferring(false) },
      expected: undefined,
    },
    {
      words: "a blank text does not count",
      user: { defaultProvider: "corp", agentOverrides: preferring(" ") },
      project: { defaultProvider: "" },
      expected: "corp",
    },
  ]) {
    test(`D-CPL4-04: of the preferred providers, ${words}`, () => {
      // act
      const provider = subagentProviderOf(
        { user: { subagents: user }, project: { subagents: project } },
        "demo:reader",
        "faux",
      );

      // assert
      assert.strictEqual(provider, expected);
    });
  }

  test("D-CPL4-04: without an agent only the preferred provider for all agents counts", () => {
    // act
    const provider = subagentProviderOf(
      { user: { subagents: { defaultProvider: "corp", agentOverrides: preferring("team") } } },
      undefined,
      "faux",
    );

    // assert
    assert.strictEqual(provider, "corp");
  });
});

describe("subagentFoldersOf", () => {
  for (const { words, subagents, folders } of [
    {
      words: "each text",
      subagents: { agentScanDirs: ["one", "~/two"] },
      folders: ["one", "~/two"],
    },
    {
      words: "no blank text and no other value",
      subagents: { agentScanDirs: ["one", " ", 2, null] },
      folders: ["one"],
    },
    {
      words: "nothing of a value that is no list",
      subagents: { agentScanDirs: "one" },
      folders: [],
    },
    { words: "nothing without the setting", subagents: { agentExcludeDirs: ["one"] }, folders: [] },
  ]) {
    test(`D-CPL-09: agentScanDirs gives ${words}`, () => {
      // act
      const found = subagentFoldersOf({ subagents }, "agentScanDirs");

      // assert
      assert.deepStrictEqual(found, folders);
    });
  }

  test("D-CPL-09: agentExcludeDirs gives the folders of its own setting", () => {
    // arrange
    const settings = { subagents: { agentScanDirs: ["one"], agentExcludeDirs: ["two"] } };

    // act
    const found = subagentFoldersOf(settings, "agentExcludeDirs");

    // assert
    assert.deepStrictEqual(found, ["two"]);
  });
});
