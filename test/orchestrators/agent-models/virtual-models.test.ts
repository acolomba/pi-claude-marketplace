import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createMainAgentModels } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts";
import {
  registerOfferedModels,
  startingModel,
} from "../../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type { ModelRef } from "../../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ModelsContext } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts";
import type {
  ExtensionVirtualModel,
  ModelRoute,
  ModelRouteRequest,
  PiInventory,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AgentModelsPi } from "../../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";

const SLOT_KEY = Symbol.for("pi-claude-marketplace.agent-models.v1");

const WORDS = ["opus", "sonnet", "haiku", "fable", "best", "opusplan"];

const LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

const MAIN_FILE = "/sessions/main.jsonl";
const CHILD_FILE = "/sessions/main/child.jsonl";

type RealModel = ModelRoute["model"];

function modelOf(provider: string, id: string): RealModel {
  return { ...piModel(true), api: "anthropic-messages", provider, id };
}

const SCRIPTED = modelOf("faux", "scripted");
const OPUS_4_8 = modelOf("faux", "claude-opus-4-8");
const OPUS_5_5 = modelOf("faux", "claude-opus-5-5");
const VIRTUAL_OPUS = modelOf("claude-plugins", "opus");
const VIRTUAL_HAIKU = modelOf("claude-plugins", "haiku");

/** A Pi API that keeps what is registered on it. */
interface RecordingPi extends AgentModelsPi, PiInventory {
  readonly models: ExtensionVirtualModel[];
  readonly events: string[];
  /** Runs the handlers of a child's first or later turn. */
  readonly startTurn: (ctx: ModelsContext) => void;
}

function recordingPi(tools: readonly string[] = ["subagent"]): RecordingPi {
  const models: ExtensionVirtualModel[] = [];
  const events: string[] = [];
  const handlers: ((event: unknown, ctx: unknown) => unknown)[] = [];
  return {
    models,
    events,
    startTurn: (ctx) => {
      for (const handler of handlers) {
        handler({ type: "before_agent_start" }, ctx);
      }
    },
    registerVirtualModel: (model) => {
      models.push(model);
    },
    on: (event: string, handler: (event: never, ctx: never) => unknown) => {
      events.push(event);
      handlers.push(handler as (typeof handlers)[number]);
      return () => undefined;
    },
    getAllTools: () => tools.map((name) => ({ name })),
    getCommands: () => [],
  };
}

interface ContextSeed {
  readonly model?: ModelRef;
  readonly available?: readonly RealModel[];
  readonly all?: readonly RealModel[];
  readonly file?: string;
  readonly parentSession?: string;
  /** A session file without a header, as Pi gives for one that it cannot read. */
  readonly headless?: true;
}

function contextOf(seed: ContextSeed): ModelsContext {
  const { model, available = [SCRIPTED, OPUS_4_8, OPUS_5_5], all = available } = seed;
  return {
    model,
    modelRegistry: { getAvailable: () => [...available], getAll: () => [...all] },
    sessionManager: {
      getSessionFile: () => seed.file,
      getHeader: () =>
        seed.headless === true
          ? null
          : {
              type: "session",
              id: "session-1",
              timestamp: "2026-01-01T00:00:00Z",
              cwd: "/project",
              ...(seed.parentSession === undefined ? {} : { parentSession: seed.parentSession }),
            },
    },
  };
}

function requestOf(model: RealModel, members: Partial<ModelRouteRequest> = {}): ModelRouteRequest {
  return { model, thinkingLevel: "high", reason: "user", messages: [], ...members };
}

/** The route of the model `id` that `pi` holds, for a session with the context `ctx`. */
async function routeOf(
  pi: RecordingPi,
  ctx: ModelsContext,
  request: ModelRouteRequest,
): Promise<ModelRoute> {
  const model = pi.models.find(({ id }) => id === request.model.id);
  assert.ok(model !== undefined, `${request.model.id} is registered`);
  return model.route(request, ctx as Parameters<typeof model.route>[1]);
}

/** A main session on `model` that registered its models in `slot`. */
function mainSession(slot: object, model: RealModel): RecordingPi {
  const pi = recordingPi();
  createMainAgentModels(pi, slot).follow(contextOf({ model, file: MAIN_FILE }), model);
  return pi;
}

/** A child of `slot` whose extensions have loaded. */
function childSession(slot: object): RecordingPi {
  const pi = recordingPi();
  registerOfferedModels(pi, slot);
  return pi;
}

describe("follow", () => {
  for (const tool of ["subagent", "workflow_control"]) {
    test(`D-CPL4-09: a session with the tool ${tool} registers the six words once`, () => {
      // arrange
      const pi = recordingPi([tool]);
      const models = createMainAgentModels(pi, {});
      const ctx = contextOf({ model: SCRIPTED });

      // act
      models.follow(ctx, SCRIPTED);
      models.follow(ctx, OPUS_4_8);

      // assert
      assert.deepStrictEqual(
        pi.models.map(({ provider, id, name, thinkingLevels }) => ({
          provider,
          id,
          name,
          thinkingLevels,
        })),
        WORDS.map((word) => ({
          provider: "claude-plugins",
          id: word,
          name: `Agent model ${word}`,
          thinkingLevels: LEVELS,
        })),
      );
      assert.deepStrictEqual(pi.events, []);
    });
  }

  for (const { words, tools, available } of [
    { words: "neither companion runs", tools: ["read"], available: [SCRIPTED] },
    { words: "no model has a key", tools: ["subagent"], available: [] },
    {
      words: "only its own models have a key",
      tools: ["subagent"],
      available: [VIRTUAL_OPUS],
    },
  ]) {
    test(`T-04-20: a session registers nothing while ${words}`, () => {
      // arrange
      const slot = {};
      const pi = recordingPi(tools);

      // act
      createMainAgentModels(pi, slot).follow(contextOf({ available }), undefined);

      // assert
      assert.deepStrictEqual(pi.models, []);
      assert.strictEqual(Reflect.get(slot, SLOT_KEY), undefined);
    });
  }

  test("D-CPL4-09: a session registers the models of the values that name one", () => {
    // arrange
    const pi = recordingPi();
    const values = ["inherit", "claude-opus-5-5", "gpt-5", "faux/helper:free"];

    // act
    createMainAgentModels(pi, {}, values).follow(contextOf({}), SCRIPTED);

    // assert
    assert.deepStrictEqual(
      pi.models.map(({ id, name }) => ({ id, name })),
      [
        { id: "claude-opus-5-5-or-older", name: "Agent model claude-opus-5-5" },
        { id: "faux/helper%3Afree", name: "Agent model faux/helper:free" },
      ],
    );
  });

  test("T-04-20: a session registers its models at the first model with a key", () => {
    // arrange
    const pi = recordingPi();
    const models = createMainAgentModels(pi, {});
    models.follow(contextOf({ available: [] }), undefined);

    // act
    models.follow(contextOf({ available: [SCRIPTED] }), SCRIPTED);

    // assert
    assert.deepStrictEqual(
      pi.models.map(({ id }) => id),
      WORDS,
    );
  });

  test("D-CPL4-03: the children follow the main session's model of the moment", () => {
    // arrange
    const slot = {};
    const models = createMainAgentModels(recordingPi(), slot);
    models.follow(contextOf({ file: MAIN_FILE }), SCRIPTED);

    // act
    models.follow(contextOf({ file: MAIN_FILE }), OPUS_4_8);

    // assert
    assert.strictEqual(startingModel(MAIN_FILE, slot), "faux/claude-opus-4-8");
    assert.strictEqual(startingModel(undefined, slot), "faux/claude-opus-4-8");
  });

  for (const { words, model } of [
    { words: "on a virtual model", model: VIRTUAL_OPUS },
    { words: "without a model", model: undefined },
  ]) {
    test(`D-CPL4-03: a main session ${words} gives its children no model until it chose one`, () => {
      // arrange
      const slot = {};
      const models = createMainAgentModels(recordingPi(), slot);
      models.follow(contextOf({ file: MAIN_FILE }), SCRIPTED);

      // act
      models.follow(contextOf({ file: MAIN_FILE }), model);

      // assert
      assert.strictEqual(startingModel(MAIN_FILE, slot), undefined);
    });
  }
});

describe("the route of the main session", () => {
  test("D-CPL4-03: a workflow step of the session's family runs on the session's model", async () => {
    // arrange
    const pi = mainSession({}, OPUS_4_8);

    // act
    const route = await routeOf(
      pi,
      contextOf({ model: OPUS_4_8, file: MAIN_FILE }),
      requestOf(VIRTUAL_OPUS),
    );

    // assert
    assert.deepStrictEqual(route, { model: OPUS_4_8, thinkingLevel: "high" });
  });

  test("D-CPL4-05: a workflow step of a family without a key runs on the session's model, which stays the one of the session", async () => {
    // arrange
    const slot = {};
    const pi = mainSession(slot, SCRIPTED);

    // act
    const route = await routeOf(
      pi,
      contextOf({
        model: SCRIPTED,
        file: MAIN_FILE,
        available: [SCRIPTED],
        all: [modelOf("anthropic", "claude-haiku-5-5"), SCRIPTED],
      }),
      requestOf(VIRTUAL_HAIKU),
    );

    // assert
    assert.deepStrictEqual(route, { model: SCRIPTED, thinkingLevel: "high" });
    assert.strictEqual(startingModel(MAIN_FILE, slot), "faux/scripted");
  });

  test("D-CPL4-03: a main session on a virtual model runs on the newest version, also after an older one, and its children follow it", async () => {
    // arrange
    const slot = {};
    const pi = mainSession(slot, VIRTUAL_OPUS);
    const first = contextOf({ model: VIRTUAL_OPUS, file: MAIN_FILE, available: [OPUS_4_8] });
    await routeOf(pi, first, requestOf(VIRTUAL_OPUS));

    // act
    const route = await routeOf(
      pi,
      contextOf({ model: VIRTUAL_OPUS, file: MAIN_FILE }),
      requestOf(VIRTUAL_OPUS),
    );

    // assert
    assert.deepStrictEqual(route, { model: OPUS_5_5, thinkingLevel: "high" });
    assert.strictEqual(startingModel(MAIN_FILE, slot), "faux/claude-opus-5-5");
    assert.strictEqual(startingModel(undefined, slot), "faux/claude-opus-5-5");
  });

  test("T-04-18: a request that no model can run fails with a sentence that names the model", async () => {
    // arrange
    const pi = mainSession({}, VIRTUAL_HAIKU);
    const ctx = contextOf({ model: VIRTUAL_HAIKU, available: [VIRTUAL_HAIKU, SCRIPTED] });

    // act & assert
    await assert.rejects(
      async () => routeOf(pi, ctx, requestOf(VIRTUAL_HAIKU)),
      new Error(
        "No model with a key can run claude-plugins/haiku. Choose a model with /model, or sign in to a provider.",
      ),
    );
  });
});

describe("the route of a child", () => {
  for (const { words, seed, model } of [
    {
      words: "the session that its header names",
      seed: { parentSession: CHILD_FILE },
      model: OPUS_4_8,
    },
    { words: "the main session", seed: {}, model: OPUS_5_5 },
    { words: "the main session without a header", seed: { headless: true }, model: OPUS_5_5 },
  ] satisfies ReadonlyArray<{ words: string; seed: ContextSeed; model: RealModel }>) {
    test(`D-CPL4-03: a child of ${words} follows that session's model`, async () => {
      // arrange
      const slot = {};
      mainSession(slot, OPUS_5_5);
      childSession(slot).startTurn(contextOf({ model: OPUS_4_8, file: CHILD_FILE }));
      const file = "/sessions/main/nested.jsonl";
      const ctx = contextOf({ model: VIRTUAL_OPUS, file, ...seed });

      // act
      const route = await routeOf(childSession(slot), ctx, requestOf(VIRTUAL_OPUS));

      // assert
      assert.deepStrictEqual(route, { model, thinkingLevel: "high" });
      assert.strictEqual(startingModel(file, slot), `faux/${model.id}`);
      assert.strictEqual(startingModel(undefined, slot), "faux/claude-opus-5-5");
    });
  }

  test("D-CPL4-03: a session's model without a key does not count", async () => {
    // arrange
    const slot = {};
    mainSession(slot, OPUS_4_8);
    const ctx = contextOf({
      model: VIRTUAL_OPUS,
      available: [OPUS_5_5],
      all: [OPUS_4_8, OPUS_5_5],
    });

    // act
    const route = await routeOf(childSession(slot), ctx, requestOf(VIRTUAL_OPUS));

    // assert
    assert.deepStrictEqual(route, { model: OPUS_5_5, thinkingLevel: "high" });
  });

  for (const { words, request, model } of [
    {
      words: "a request after a tool result stays on the model of the run",
      request: { reason: "continuation", previous: { model: OPUS_4_8 } },
      model: OPUS_4_8,
    },
    {
      words: "a retry stays on the model that failed",
      request: {
        reason: "retry",
        previous: { model: SCRIPTED },
        failed: { model: OPUS_4_8, message: {} as never },
      },
      model: OPUS_4_8,
    },
    {
      words: "a retry after a failed choice chooses again",
      request: { reason: "retry" },
      model: OPUS_5_5,
    },
    {
      words: "a message of the user chooses again",
      request: { reason: "user", previous: { model: OPUS_4_8 } },
      model: OPUS_5_5,
    },
  ] satisfies ReadonlyArray<{
    words: string;
    request: Partial<ModelRouteRequest>;
    model: RealModel;
  }>) {
    test(`D-CPL4-09: ${words}`, async () => {
      // arrange
      const slot = {};
      mainSession(slot, SCRIPTED);

      // act
      const route = await routeOf(
        childSession(slot),
        contextOf({ model: VIRTUAL_OPUS }),
        requestOf(VIRTUAL_OPUS, request),
      );

      // assert
      assert.deepStrictEqual(route, { model, thinkingLevel: "high" });
    });
  }
});

describe("a child's registration", () => {
  test("T-04-15: a text in the slot that is no id registers nothing", () => {
    // arrange
    const slot = {};
    mainSession(slot, SCRIPTED);
    const held = Reflect.get(slot, SLOT_KEY) as { readonly ids: Set<string> };
    held.ids.add("not\nan id");

    // act
    const pi = childSession(slot);

    // assert
    assert.deepStrictEqual(
      pi.models.map(({ id }) => id),
      WORDS,
    );
  });

  test("D-CPL4-03: a child keeps the model of its first turn, and one on a virtual model keeps none by itself", () => {
    // arrange
    const slot = {};
    mainSession(slot, SCRIPTED);
    const real = childSession(slot);
    const virtual = childSession(slot);

    // act
    real.startTurn(contextOf({ model: OPUS_4_8, file: CHILD_FILE }));
    real.startTurn(contextOf({ model: OPUS_5_5, file: CHILD_FILE }));
    virtual.startTurn(contextOf({ model: VIRTUAL_OPUS, file: "/sessions/virtual.jsonl" }));
    virtual.startTurn(contextOf({ file: "/sessions/virtual.jsonl" }));

    // assert
    assert.deepStrictEqual(real.events, ["before_agent_start"]);
    assert.deepStrictEqual(
      [CHILD_FILE, "/sessions/virtual.jsonl"].map((file) => startingModel(file, slot)),
      ["faux/claude-opus-4-8", "faux/scripted"],
    );
  });
});
