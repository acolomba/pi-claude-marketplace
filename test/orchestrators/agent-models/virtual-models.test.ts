import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  createMainAgentModels,
  registerBackgroundModels,
  startsAgents,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts";
import {
  registerOfferedModels,
  startingModel,
} from "../../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type { ModelRef } from "../../../extensions/pi-claude-marketplace/domain/claude-model.ts";
import type { ReadScopeSettings } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts";
import type { ModelsContext } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts";
import type {
  ExtensionVirtualModel,
  ModelRoute,
  ModelRouteRequest,
  PiInventory,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AgentModelsPi } from "../../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";

const VARIABLE = "PI_CLAUDE_MARKETPLACE_AGENT_MODELS";

const SLOT_KEY = Symbol.for("pi-claude-marketplace.agent-models.v1");

const WORDS = ["opus", "sonnet", "haiku", "fable", "best", "opusplan"];

const LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

/** The variable while the main session runs on `SCRIPTED` and no child starts an agent. */
const MAIN_TEXT = '{"parent":"faux/scripted","ids":[]}';

const MAIN_FILE = "/sessions/main.jsonl";
const CHILD_FILE = "/sessions/main/child.jsonl";

type RealModel = ModelRoute["model"];

function modelOf(provider: string, id: string): RealModel {
  return { ...piModel(true), api: "anthropic-messages", provider, id };
}

const SCRIPTED = modelOf("faux", "scripted");
const OPUS_4_8 = modelOf("faux", "claude-opus-4-8");
const OPUS_5_5 = modelOf("faux", "claude-opus-5-5");
const OPUS_5_6 = modelOf("faux", "claude-opus-5-6");
const VIRTUAL_OPUS = modelOf("claude-plugins", "opus");
const VIRTUAL_HAIKU = modelOf("claude-plugins", "haiku");

/** A Pi API that keeps what is registered on it. */
interface RecordingPi extends AgentModelsPi, PiInventory {
  readonly models: ExtensionVirtualModel[];
  readonly events: string[];
  /** Runs the handlers of a child's first or later turn. */
  readonly startTurn: (ctx: ModelsContext) => void;
  /** Runs the handlers of the start of the call `id` of the tool `toolName`. */
  readonly startCall: (toolName: string, ctx: ModelsContext, id?: string) => void;
  /** Runs the handlers of the end of the call `id`, which Pi also sends for a refused call. */
  readonly endCall: (toolName: string, ctx: ModelsContext, id?: string) => void;
  /** Runs the handlers of the end of the session. */
  readonly shutDown: (ctx: ModelsContext) => void;
}

interface RecordingPiSeed {
  readonly tools?: readonly string[];
}

function recordingPi({ tools = ["subagent"] }: RecordingPiSeed = {}): RecordingPi {
  const models: ExtensionVirtualModel[] = [];
  const events: string[] = [];
  const handlers: ((event: unknown, ctx: unknown) => unknown)[] = [];
  const fire = (event: { readonly type: string }, ctx: ModelsContext): void => {
    for (const [index, handler] of handlers.entries()) {
      if (events[index] === event.type) {
        handler(event, ctx);
      }
    }
  };

  return {
    models,
    events,
    startTurn: (ctx) => {
      fire({ type: "before_agent_start" }, ctx);
    },
    startCall: (toolName, ctx, id = "call-1") => {
      fire(Object.assign({ type: "tool_call" }, { toolName, toolCallId: id }), ctx);
    },
    endCall: (toolName, ctx, id = "call-1") => {
      fire(Object.assign({ type: "tool_execution_end" }, { toolName, toolCallId: id }), ctx);
    },
    shutDown: (ctx) => {
      fire({ type: "session_shutdown" }, ctx);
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
  /** The real model of the session's last answer. */
  readonly answered?: ModelRef;
}

function contextOf(seed: ContextSeed): ModelsContext {
  const { model, available = [SCRIPTED, OPUS_4_8, OPUS_5_5], all = available } = seed;
  return {
    cwd: "/project",
    isProjectTrusted: () => true,
    model,
    modelRegistry: { getAvailable: () => [...available], getAll: () => [...all] },
    sessionManager: {
      getSessionFile: () => seed.file,
      getBranch: () =>
        seed.answered === undefined
          ? []
          : [
              {
                type: "message",
                message: {
                  role: "assistant",
                  provider: seed.answered.provider,
                  model: seed.answered.id,
                },
              } as ReturnType<ModelsContext["sessionManager"]["getBranch"]>[number],
            ],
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

/** The settings of a user and a project that hold no list of models. */
const noScope: ReadScopeSettings = () => ({ user: undefined });

/** A main session on `model` that registered its models in `slot`. */
function mainSession(
  slot: object,
  model: RealModel,
  env: NodeJS.ProcessEnv = {},
  readSettings = noScope,
): RecordingPi {
  const pi = recordingPi();
  const models = createMainAgentModels(pi, env, slot, readSettings);
  models.follow(contextOf({ model, file: MAIN_FILE }), model);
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
      const pi = recordingPi({ tools: [tool] });
      const models = createMainAgentModels(pi, {}, {});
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
      const env: NodeJS.ProcessEnv = {};
      const pi = recordingPi({ tools });

      // act
      createMainAgentModels(pi, env, slot).follow(contextOf({ available }), undefined);

      // assert
      assert.deepStrictEqual(env, {});
      assert.deepStrictEqual(pi.models, []);
      assert.strictEqual(Reflect.get(slot, SLOT_KEY), undefined);
    });
  }

  test("D-CPL4-09: a session also registers the models of the values that name one, each once", () => {
    // arrange
    const pi = recordingPi();
    const models = createMainAgentModels(pi, {}, {});
    models.follow(contextOf({}), SCRIPTED, ["inherit", "claude-opus-5-5", "gpt-5"]);

    // act
    models.follow(contextOf({}), SCRIPTED, ["claude-opus-5-5", "faux/helper:free"]);

    // assert
    assert.deepStrictEqual(
      pi.models.slice(WORDS.length).map(({ id, name }) => ({ id, name })),
      [
        { id: "claude-opus-5-5-or-older", name: "Agent model claude-opus-5-5" },
        { id: "faux/helper%3Afree", name: "Agent model faux/helper:free" },
      ],
    );
  });

  test("D-CPL4-09: the variable for the background children follows the session and ends with it", () => {
    // arrange
    const env: NodeJS.ProcessEnv = {};
    const models = createMainAgentModels(recordingPi(), env, {});
    const texts: (string | undefined)[] = [];

    // act
    models.follow(contextOf({}), SCRIPTED, ["claude-opus-5-5"]);
    texts.push(env[VARIABLE]);
    models.follow(contextOf({}), OPUS_4_8);
    texts.push(env[VARIABLE]);
    models.follow(contextOf({}), VIRTUAL_OPUS);
    texts.push(env[VARIABLE]);
    models.end();

    // assert
    assert.deepStrictEqual(texts, [
      '{"parent":"faux/scripted","ids":["claude-opus-5-5-or-older"]}',
      '{"parent":"faux/claude-opus-4-8","ids":["claude-opus-5-5-or-older"]}',
      '{"ids":["claude-opus-5-5-or-older"]}',
    ]);
    assert.deepStrictEqual(env, {});
  });

  test("T-04-20: a session registers its models at the first model with a key", () => {
    // arrange
    const pi = recordingPi();
    const models = createMainAgentModels(pi, {}, {});
    models.follow(contextOf({ available: [] }), undefined, ["claude-opus-5-5"]);

    // act
    models.follow(contextOf({ available: [SCRIPTED] }), SCRIPTED);

    // assert
    assert.deepStrictEqual(
      pi.models.map(({ id }) => id),
      [...WORDS, "claude-opus-5-5-or-older"],
    );
  });

  test("D-CPL4-03: the children follow the main session's model of the moment", () => {
    // arrange
    const slot = {};
    const models = createMainAgentModels(recordingPi(), {}, slot);
    models.follow(contextOf({ file: MAIN_FILE }), SCRIPTED);

    // act
    models.follow(contextOf({ file: MAIN_FILE }), OPUS_4_8);

    // assert
    assert.strictEqual(startingModel(MAIN_FILE, slot), "faux/claude-opus-4-8");
    assert.strictEqual(startingModel(undefined, slot), "faux/claude-opus-4-8");
  });

  test("D-CPL4-09: with two sessions open in one process, an agent follows the one that starts it", async () => {
    // arrange
    const slot = {};
    createMainAgentModels(recordingPi(), {}, slot, noScope).follow(
      contextOf({ file: MAIN_FILE }),
      OPUS_4_8,
    );
    createMainAgentModels(recordingPi(), {}, slot, noScope).follow(
      contextOf({ file: "/sessions/second.jsonl" }),
      SCRIPTED,
    );

    // act
    const route = await routeOf(
      childSession(slot),
      contextOf({ model: VIRTUAL_OPUS, file: CHILD_FILE, parentSession: MAIN_FILE }),
      requestOf(VIRTUAL_OPUS),
    );

    // assert
    assert.deepStrictEqual(route, { model: OPUS_4_8, thinkingLevel: "high" });
  });

  test("D-CPL4-09: with two sessions open in one process, the last one that started an agent stands in the variable, also on a virtual model", async () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    const pi = recordingPi();
    const first = createMainAgentModels(pi, env, slot);
    const ctx = contextOf({ model: VIRTUAL_OPUS, file: MAIN_FILE });
    first.follow(ctx, VIRTUAL_OPUS);
    await routeOf(pi, ctx, requestOf(VIRTUAL_OPUS));
    createMainAgentModels(recordingPi(), env, slot).follow(contextOf({}), SCRIPTED);

    // act
    first.follow(ctx, VIRTUAL_OPUS);

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: '{"parent":"faux/claude-opus-5-5","ids":[]}' });
  });

  for (const { words, second } of [
    { words: "that knows the models of agents", second: contextOf({ model: OPUS_4_8 }) },
    { words: "that found no model with a key", second: contextOf({ available: [] }) },
  ]) {
    test(`D-CPL4-09: the end of a second session ${words} leaves the variable to the first one`, () => {
      // arrange
      const slot = {};
      const env: NodeJS.ProcessEnv = {};
      createMainAgentModels(recordingPi(), env, slot).follow(contextOf({}), SCRIPTED);
      const models = createMainAgentModels(recordingPi(), env, slot);
      models.follow(second, second.model);

      // act
      models.end();

      // assert
      assert.deepStrictEqual(env, { [VARIABLE]: MAIN_TEXT });
    });
  }

  for (const { words, model } of [
    { words: "on a virtual model", model: VIRTUAL_OPUS },
    { words: "without a model", model: undefined },
  ]) {
    test(`D-CPL4-03: a main session ${words} gives its children no model until it chose one`, () => {
      // arrange
      const slot = {};
      const models = createMainAgentModels(recordingPi(), {}, slot);
      models.follow(contextOf({ file: MAIN_FILE }), SCRIPTED);

      // act
      models.follow(contextOf({ file: MAIN_FILE }), model);

      // assert
      assert.strictEqual(startingModel(MAIN_FILE, slot), undefined);
    });
  }
});

test("startsAgents names the tools of pi-subagents and of the workflow engine", () => {
  // act
  const starting = ["subagent", "subagent_workflow", "workflow", "subagent_status", "bash"].filter(
    startsAgents,
  );

  // assert
  assert.deepStrictEqual(starting, ["subagent", "subagent_workflow", "workflow"]);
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

  for (const { words, answered, model } of [
    { words: "that answered last", answered: OPUS_4_8, model: OPUS_4_8 },
    {
      words: "that it runs on next, before its first answer",
      answered: undefined,
      model: OPUS_5_5,
    },
  ]) {
    test(`D-CPL4-05: with the session on a virtual model, a workflow step of a family without a key runs on the real model ${words}`, async () => {
      // arrange
      const pi = mainSession({}, VIRTUAL_OPUS);

      // act
      const route = await routeOf(
        pi,
        contextOf({
          model: VIRTUAL_OPUS,
          file: MAIN_FILE,
          ...(answered === undefined ? {} : { answered }),
        }),
        requestOf(VIRTUAL_HAIKU),
      );

      // assert
      assert.deepStrictEqual(route, { model, thinkingLevel: "high" });
    });
  }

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

  test("D-CPL4-03: a call that starts agents keeps the real model of a main session on a virtual one", async () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    const pi = recordingPi();
    const models = createMainAgentModels(pi, env, slot);
    const ctx = contextOf({ model: VIRTUAL_OPUS });
    models.follow(ctx, VIRTUAL_OPUS);
    await routeOf(pi, ctx, requestOf(VIRTUAL_OPUS));

    // act
    models.follow(ctx, VIRTUAL_OPUS, ["faux/helper"]);

    // assert
    assert.strictEqual(startingModel(undefined, slot), "faux/claude-opus-5-5");
    assert.deepStrictEqual(env, {
      [VARIABLE]: '{"parent":"faux/claude-opus-5-5","ids":["faux/helper"]}',
    });
  });

  for (const { words, value, available, all, line } of [
    {
      words: "that pi does not know",
      value: "openai/gpt-5",
      available: [SCRIPTED],
      all: [SCRIPTED],
      line: "claude-plugins/openai/gpt-5 runs on the session's model faux/scripted: unknown",
    },
    {
      words: "without a key for the newest version",
      value: "opus",
      available: [SCRIPTED, OPUS_4_8],
      all: [SCRIPTED, OPUS_4_8, OPUS_5_5],
      line: "claude-plugins/opus runs on faux/claude-opus-4-8: faux has no claude-opus-5-6 that can run",
    },
  ]) {
    test(`D-CPL4-09: a value ${words} leaves one debug line`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const pi = recordingPi();
      const model = modelOf("claude-plugins", value);
      const ctx = contextOf({ model: SCRIPTED, file: MAIN_FILE, available, all });
      createMainAgentModels(pi, {}, {}, noScope).follow(ctx, SCRIPTED, [value]);

      // act
      await routeOf(pi, ctx, requestOf(model));

      // assert
      assert.strictEqual(logged.length, 1);
      assert.ok(logged[0]?.endsWith(line), logged[0]);
    });
  }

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

/** The user's settings with a list of models for subagents that holds `allow`. */
function scopeSettings(allow: readonly string[], strict = false): ReadScopeSettings {
  return () => ({ user: { subagents: { modelScope: { enforce: true, strict, allow } } } });
}

test("D-CPL4-09: an agent whose value names one of our models runs on its session's model", async () => {
  // arrange
  const slot = {};
  const pi = recordingPi();
  const ctx = contextOf({ model: SCRIPTED, available: [SCRIPTED, VIRTUAL_OPUS] });
  createMainAgentModels(pi, {}, slot, noScope).follow(ctx, SCRIPTED, ["claude-plugins/opus"]);
  const asked = modelOf("claude-plugins", "claude-plugins/opus");

  // act
  const route = await routeOf(
    childSession(slot),
    contextOf({ model: asked, available: [SCRIPTED, VIRTUAL_OPUS] }),
    requestOf(asked),
  );

  // assert
  assert.deepStrictEqual(route, { model: SCRIPTED, thinkingLevel: "high" });
});

describe("the user's list of models for subagents", () => {
  for (const { words, settings, model } of [
    {
      words: "a child runs on the older version that the list holds",
      settings: scopeSettings(["faux/claude-opus-4-8"]),
      model: OPUS_4_8,
    },
    {
      words: "a child runs on its session's model when the list leaves the family out",
      settings: scopeSettings(["faux/claude-haiku-5-5"]),
      model: SCRIPTED,
    },
    {
      words: "inherit stands for the model of the child's session",
      settings: scopeSettings(["inherit"], true),
      model: SCRIPTED,
    },
  ]) {
    test(`T-04-34: ${words}`, async () => {
      // arrange
      const slot = {};
      mainSession(slot, SCRIPTED, {}, settings);
      const ctx = contextOf({ model: VIRTUAL_OPUS });

      // act
      const route = await routeOf(childSession(slot), ctx, requestOf(VIRTUAL_OPUS));

      // assert
      assert.deepStrictEqual(route, { model, thinkingLevel: "high" });
    });
  }

  test("NFR-2: a child runs on the newest version when no settings can be found, with one debug line", async (t) => {
    // arrange
    const slot = {};
    mainSession(slot, SCRIPTED, {}, () => {
      throw new Error("no folder");
    });
    const pi = childSession(slot);
    const log = captureDebugLog(t);

    // act
    const route = await routeOf(
      pi,
      contextOf({ model: VIRTUAL_OPUS, available: [SCRIPTED, OPUS_5_6] }),
      requestOf(VIRTUAL_OPUS),
    );

    // assert
    assert.deepStrictEqual(route, { model: OPUS_5_6, thinkingLevel: "high" });
    assert.deepStrictEqual(log, [
      "[models] the settings with subagents.modelScope cannot be found, so no list counts",
    ]);
  });

  for (const { words, register } of [
    {
      words: "in Pi's own process",
      register: (): RecordingPi => {
        const slot = {};
        const main = recordingPi();
        createMainAgentModels(main, {}, slot).follow(contextOf({ model: SCRIPTED }), SCRIPTED);
        return childSession(slot);
      },
    },
    {
      words: "in the background",
      register: (): RecordingPi => {
        const pi = recordingPi();
        registerBackgroundModels(pi, {}, {});
        return pi;
      },
    },
  ]) {
    test(`T-04-34: a child ${words} keeps to the user's strict list after the settings file broke`, async (t) => {
      // arrange
      const { agentDir, cwd } = await createHermeticEnvironment(t, "virtual-models-");
      const file = path.join(agentDir, "settings.json");
      const settings = scopeSettings(["faux/claude-opus-4-8"], true)(cwd, true).user;
      await writeFile(file, JSON.stringify(settings));
      const pi = register();
      const ctx = { ...contextOf({ model: VIRTUAL_OPUS }), cwd };
      await routeOf(pi, ctx, requestOf(VIRTUAL_OPUS));
      await writeFile(file, "");

      // act
      const route = await routeOf(pi, ctx, requestOf(VIRTUAL_OPUS));

      // assert
      assert.deepStrictEqual(route, { model: OPUS_4_8, thinkingLevel: "high" });
    });
  }

  test("T-04-34: a strict list without the session's model fails with a sentence that names the setting", async () => {
    // arrange
    const slot = {};
    mainSession(slot, SCRIPTED, {}, scopeSettings(["faux/claude-haiku-5-5"], true));
    const pi = childSession(slot);

    // act & assert
    await assert.rejects(
      async () => routeOf(pi, contextOf({ model: VIRTUAL_OPUS }), requestOf(VIRTUAL_OPUS)),
      new Error(
        "The setting subagents.modelScope allows no model that can run claude-plugins/opus. Add one to its allow list.",
      ),
    );
  });

  test("D-CPL4-09: the list does not govern the main session and its workflow steps", async () => {
    // arrange
    const pi = recordingPi();
    const settings = scopeSettings(["faux/claude-opus-4-8"], true);
    createMainAgentModels(pi, {}, {}, settings).follow(contextOf({}), SCRIPTED);

    // act
    const route = await routeOf(pi, contextOf({ model: SCRIPTED }), requestOf(VIRTUAL_OPUS));

    // assert
    assert.deepStrictEqual(route, { model: OPUS_5_5, thinkingLevel: "high" });
  });
});

describe("registerBackgroundModels", () => {
  test("T-04-34: a background child reads the settings of its folder, with Pi's trust in it", async () => {
    // arrange
    const pi = recordingPi();
    const reads: unknown[] = [];
    const settings: ReadScopeSettings = (cwd, projectTrusted) => {
      reads.push({ cwd, projectTrusted });
      return scopeSettings(["faux/claude-opus-4-8"])(cwd, projectTrusted);
    };

    registerBackgroundModels(pi, {}, {}, settings);

    // act
    const route = await routeOf(pi, contextOf({ model: VIRTUAL_OPUS }), requestOf(VIRTUAL_OPUS));

    // assert
    assert.deepStrictEqual(route, { model: OPUS_4_8, thinkingLevel: "high" });
    assert.deepStrictEqual(reads, [{ cwd: "/project", projectTrusted: true }]);
  });

  test("D-CPL4-09: a background child registers the words and the ids that it inherits, and follows the session that started it", async () => {
    // arrange
    const pi = recordingPi();
    const env = { [VARIABLE]: '{"parent":"faux/claude-opus-4-8","ids":["faux/a"]}' };

    // act
    registerBackgroundModels(pi, env, {});

    // assert
    const route = await routeOf(pi, contextOf({ model: VIRTUAL_OPUS }), requestOf(VIRTUAL_OPUS));
    assert.deepStrictEqual(
      pi.models.map(({ id }) => id),
      [...WORDS, "faux/a"],
    );
    assert.deepStrictEqual(route, { model: OPUS_4_8, thinkingLevel: "high" });
  });

  test("D-CPL4-05: without a model of the session that started it, an id selects its newest version", async () => {
    // arrange
    const pi = recordingPi();

    // act
    registerBackgroundModels(pi, {}, {});

    // assert
    const route = await routeOf(pi, contextOf({ model: VIRTUAL_OPUS }), requestOf(VIRTUAL_OPUS));
    assert.deepStrictEqual(route, { model: OPUS_5_5, thinkingLevel: "high" });
  });

  test("T-04-15: a model that the registry does not know counts as none", async () => {
    // arrange
    const pi = recordingPi();
    const env = { [VARIABLE]: '{"parent":"evil/claude-opus-9","ids":[]}' };

    // act
    registerBackgroundModels(pi, env, {});

    // assert
    const route = await routeOf(pi, contextOf({ model: VIRTUAL_OPUS }), requestOf(VIRTUAL_OPUS));
    assert.deepStrictEqual(route, { model: OPUS_5_5, thinkingLevel: "high" });
  });

  test("D-CPL4-09: a second child of the process does not read the variable again", () => {
    // arrange
    const slot = {};
    registerBackgroundModels(
      recordingPi(),
      { [VARIABLE]: '{"parent":"p/m","ids":["faux/a"]}' },
      slot,
    );
    const second = recordingPi();

    // act
    registerBackgroundModels(second, { [VARIABLE]: '{"parent":"p/x","ids":["faux/b"]}' }, slot);

    // assert
    assert.deepStrictEqual(
      second.models.map(({ id }) => id),
      [...WORDS, "faux/a"],
    );
    assert.strictEqual(startingModel(undefined, slot), "p/m");
  });
});

describe("a child that starts agents", () => {
  for (const { words, model, text } of [
    {
      words: "on a real model",
      model: OPUS_5_5,
      text: '{"parent":"faux/claude-opus-5-5","ids":[]}',
    },
    {
      words: "on a virtual model whose real one is known",
      model: VIRTUAL_OPUS,
      text: '{"parent":"faux/claude-opus-4-8","ids":[]}',
    },
    {
      words: "without a model",
      model: undefined,
      text: '{"parent":"faux/claude-opus-4-8","ids":[]}',
    },
  ]) {
    test(`D-CPL4-03: during its call, a background child of a child ${words} inherits that child's model`, () => {
      // arrange
      const slot = {};
      const env: NodeJS.ProcessEnv = {};
      mainSession(slot, SCRIPTED, env);
      childSession(slot).startTurn(contextOf({ model: OPUS_4_8, file: CHILD_FILE }));
      const ctx = contextOf({ file: CHILD_FILE, ...(model === undefined ? {} : { model }) });

      // act
      childSession(slot).startCall("subagent", ctx);

      // assert
      assert.deepStrictEqual(env, { [VARIABLE]: text });
    });
  }

  test("D-CPL4-03: another tool leaves the variable alone", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);

    // act
    childSession(slot).startCall("bash", contextOf({ model: OPUS_4_8 }));

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: MAIN_TEXT });
  });

  test("D-CPL4-09: the end of its call, which a refused call has too, gives the variable the main session's model back", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);
    const child = childSession(slot);
    const ctx = contextOf({ model: OPUS_4_8 });
    child.startCall("subagent", ctx);

    // act
    child.endCall("subagent", ctx);

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: MAIN_TEXT });
  });

  test("D-CPL4-09: with two calls open in one child, only the end of the last one gives the main session's model back", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);
    const child = childSession(slot);
    const ctx = contextOf({ model: OPUS_4_8 });
    child.startCall("subagent", ctx, "first");
    child.startCall("subagent", ctx, "second");
    const texts: (string | undefined)[] = [];

    // act
    for (const id of ["first", "second"]) {
      child.endCall("subagent", ctx, id);
      texts.push(env[VARIABLE]);
    }

    // assert
    assert.deepStrictEqual(texts, ['{"parent":"faux/claude-opus-4-8","ids":[]}', MAIN_TEXT]);
  });

  test("D-CPL4-09: the end of another tool's call leaves the variable to the open call", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);
    const child = childSession(slot);
    const ctx = contextOf({ model: OPUS_4_8 });
    child.startCall("subagent", ctx, "open");

    // act
    child.endCall("bash", ctx, "other");

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: '{"parent":"faux/claude-opus-4-8","ids":[]}' });
  });

  test("D-CPL4-09: a child that ends during its call gives the variable the main session's model back", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);
    const child = childSession(slot);
    const ctx = contextOf({ model: OPUS_4_8 });
    child.startCall("subagent", ctx);

    // act
    child.shutDown(ctx);

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: MAIN_TEXT });
  });

  test("D-CPL4-09: a child that ends without an open call leaves the variable to the call of another child", () => {
    // arrange
    const slot = {};
    const env: NodeJS.ProcessEnv = {};
    mainSession(slot, SCRIPTED, env);
    childSession(slot).startCall("subagent", contextOf({ model: OPUS_4_8 }));

    // act
    childSession(slot).shutDown(contextOf({ model: OPUS_5_5 }));

    // assert
    assert.deepStrictEqual(env, { [VARIABLE]: '{"parent":"faux/claude-opus-4-8","ids":[]}' });
  });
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
    assert.deepStrictEqual(real.events, [
      "before_agent_start",
      "tool_call",
      "tool_execution_end",
      "session_shutdown",
    ]);
    assert.deepStrictEqual(
      [CHILD_FILE, "/sessions/virtual.jsonl"].map((file) => startingModel(file, slot)),
      ["faux/claude-opus-4-8", "faux/scripted"],
    );
  });
});
