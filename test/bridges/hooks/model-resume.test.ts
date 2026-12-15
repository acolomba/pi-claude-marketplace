import assert from "node:assert/strict";
import test from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { resumedModelSwitch } from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts";

import type {
  ModelKey,
  ModelLookup,
  ResumeView,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts";

const FAUX_1: ModelKey = { provider: "faux", id: "faux-1" };
const OPUS: ModelKey = { provider: "faux", id: "claude-opus-4-6" };
const HAIKU: ModelKey = { provider: "faux", id: "claude-haiku-4-5" };

type BranchStep =
  { readonly change: ModelKey } | { readonly reply: ModelKey } | { readonly prompt: string };

// The branch of a session that recorded `steps` in order.
function branchOf(...steps: readonly BranchStep[]): ResumeView["branch"] {
  const sessionManager = SessionManager.inMemory("/sessions");
  for (const step of steps) {
    if ("change" in step) {
      sessionManager.appendModelChange(step.change.provider, step.change.id);
    } else if ("reply" in step) {
      sessionManager.appendMessage({
        role: "assistant",
        content: [{ type: "text", text: "Done." }],
        api: "anthropic-messages",
        provider: step.reply.provider,
        model: step.reply.id,
        usage: {
          input: 0,
          output: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: "stop",
        timestamp: 0,
      });
    } else {
      sessionManager.appendMessage({ role: "user", content: step.prompt, timestamp: 0 });
    }
  }

  return sessionManager.getBranch();
}

// A registry that knows `known` and has auth for `authorized`.
function registryOf(
  known: readonly ModelKey[],
  authorized: readonly ModelKey[] = known,
): ModelLookup {
  return {
    find: (provider, id) => known.find((model) => model.provider === provider && model.id === id),
    hasConfiguredAuth: (model) => authorized.includes(model),
  };
}

// A session that switched from `faux-1` to opus and replied on opus, resumed
// on opus, with `faux-1` as the settings default.
function resumedOnOpus(overrides: Partial<ResumeView> = {}): ResumeView {
  return {
    branch: branchOf({ change: FAUX_1 }, { change: OPUS }, { prompt: "hello" }, { reply: OPUS }),
    current: OPUS,
    settings: { defaultProvider: "faux", defaultModel: "faux-1" },
    scoped: [],
    registry: registryOf([FAUX_1, OPUS]),
    ...overrides,
  };
}

test("D-RG3-04: a resumed session on another model than the settings default switches from the default", () => {
  // act
  const resumed = resumedModelSwitch(resumedOnOpus());

  // assert
  assert.deepStrictEqual(resumed, { from: FAUX_1, to: OPUS });
});

test("D-RG3-04: the model of the last assistant message is the selection when no model change follows it", () => {
  // arrange
  const view = resumedOnOpus({ branch: branchOf({ change: FAUX_1 }, { reply: OPUS }) });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: FAUX_1, to: OPUS });
});

test("D-RG3-04: a model change after the last reply is the selection", () => {
  // arrange
  const view = resumedOnOpus({
    branch: branchOf({ reply: FAUX_1 }, { change: OPUS }),
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: FAUX_1, to: OPUS });
});

test("HEVT-01: a resumed session on the model a fresh start uses runs no hook", () => {
  // arrange
  const view = resumedOnOpus({
    settings: { defaultProvider: "faux", defaultModel: "claude-opus-4-6" },
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.strictEqual(resumed, undefined);
});

for (const [title, overrides] of [
  ["a current model that is not the branch selection, as after a --model flag", { current: HAIKU }],
  ["no current model", { current: undefined }],
  ["a branch with no model change and no reply", { branch: branchOf({ prompt: "hello" }) }],
  ["settings that name no default and no scoped model", { settings: {} }],
  ["settings that name only a default provider", { settings: { defaultProvider: "faux" } }],
  ["a settings default the registry does not know", { registry: registryOf([OPUS]) }],
  ["a settings default with no configured auth", { registry: registryOf([FAUX_1, OPUS], [OPUS]) }],
] as const satisfies readonly (readonly [string, Partial<ResumeView>])[]) {
  test(`D-RG3-04: ${title} starts no resume run`, () => {
    // act
    const resumed = resumedModelSwitch(resumedOnOpus(overrides));

    // assert
    assert.strictEqual(resumed, undefined);
  });
}

test("D-RG3-04: with scoped models the fresh model is the scoped model that the settings name", () => {
  // arrange
  const view = resumedOnOpus({
    scoped: [HAIKU, FAUX_1, OPUS],
    registry: registryOf([]),
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: FAUX_1, to: OPUS });
});

test("D-RG3-04: with scoped models that leave out the settings default the fresh model is the first scoped one", () => {
  // arrange
  const view = resumedOnOpus({ scoped: [HAIKU, OPUS] });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: HAIKU, to: OPUS });
});

test("D-RG3-04: with scoped models and no settings default the fresh model is the first scoped one", () => {
  // arrange
  const view = resumedOnOpus({ scoped: [HAIKU, OPUS], settings: {} });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: HAIKU, to: OPUS });
});

test("HEVT-01: a resumed session on its first scoped model runs no hook", () => {
  // arrange
  const view = resumedOnOpus({ scoped: [OPUS, HAIKU], settings: {} });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.strictEqual(resumed, undefined);
});

const OPUS_OF_OTHER_PROVIDER: ModelKey = { provider: "other", id: "claude-opus-4-6" };

test("D-RG3-04: a settings default that shares its id with the current model of another provider switches from the default", () => {
  // arrange
  const view = resumedOnOpus({
    branch: branchOf({ change: OPUS_OF_OTHER_PROVIDER }),
    current: OPUS_OF_OTHER_PROVIDER,
    settings: { defaultProvider: "faux", defaultModel: "claude-opus-4-6" },
    registry: registryOf([OPUS, OPUS_OF_OTHER_PROVIDER]),
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: OPUS, to: OPUS_OF_OTHER_PROVIDER });
});

test("D-RG3-04: a branch selection that shares its id with the current model of another provider starts no resume run", () => {
  // arrange
  const view = resumedOnOpus({
    branch: branchOf({ change: OPUS_OF_OTHER_PROVIDER }),
    current: OPUS,
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.strictEqual(resumed, undefined);
});

test("D-RG3-04: with scoped models the settings default is matched by provider as well as by id", () => {
  // arrange
  const view = resumedOnOpus({
    scoped: [{ provider: "other", id: "faux-1" }, FAUX_1, OPUS],
    registry: registryOf([]),
  });

  // act
  const resumed = resumedModelSwitch(view);

  // assert
  assert.deepStrictEqual(resumed, { from: FAUX_1, to: OPUS });
});
