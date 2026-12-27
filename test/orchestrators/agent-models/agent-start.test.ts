import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  createAgentStarts,
  forkAgentModel,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { plainRow, sameGrantForms, writeIndex } from "../../bridges/agents/agent-grant-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type {
  AgentModelFallback,
  AgentModelStart,
  AgentStartContext,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts";
import type { AgentFileModel } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts";
import type { AgentsIndexRow } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import type {
  ExtensionAPI,
  PiModel,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

function modelOf(provider: string, id: string): PiModel {
  return { ...piModel(true), provider, id };
}

const SCRIPTED = modelOf("faux", "scripted");
const HAIKU = modelOf("faux", "claude-haiku-5-5");
const OPUS_WITHOUT_KEY = modelOf("anthropic", "claude-opus-5-5");
const VIRTUAL = ["opus", "sonnet", "haiku"].map((id) => modelOf("claude-plugins", id));

const TASK = "Review the change.";
const UNKNOWN = { agent: "demo:reviewer", written: "openai/gpt-5", reason: "unknown" } as const;
const OPUS_FALLBACK = { agent: "demo:reviewer", written: "opus", reason: "no-key" } as const;

interface ContextSeed {
  readonly cwd?: string;
  readonly projectTrusted?: boolean;
  readonly model?: PiModel | undefined;
  readonly scoped?: readonly PiModel[];
}

function contextOf(seed: ContextSeed = {}): AgentStartContext {
  const { cwd = "/project", projectTrusted = true, scoped = [] } = seed;
  return {
    cwd,
    isProjectTrusted: () => projectTrusted,
    model: Object.hasOwn(seed, "model") ? seed.model : SCRIPTED,
    modelRegistry: {
      getAll: () => [SCRIPTED, HAIKU, OPUS_WITHOUT_KEY, ...VIRTUAL],
      getAvailable: () => [SCRIPTED, HAIKU, ...VIRTUAL],
    },
    scopedModels: scoped.map((model) => ({ model })),
    sessionManager: { getBranch: () => [] },
  } as unknown as AgentStartContext;
}

/** The row of the agent demo:reviewer whose file has the `model` line `line`. */
function reviewerRow(line: string | undefined, originalModel?: string): AgentsIndexRow {
  const lines = ["---", "name: demo:reviewer", ...(line === undefined ? [] : [line]), "---", ""];
  return {
    ...plainRow("/agents/reviewer.md"),
    sourceAgent: "reviewer",
    generatedName: "pi-claude-marketplace-demo-reviewer",
    ...(originalModel === undefined ? {} : { originalModel }),
    ...sameGrantForms(lines.join("\n")),
  };
}

const UNKNOWN_ROW = reviewerRow("model: claude-plugins/openai/gpt-5", "openai/gpt-5");
const HAIKU_ROW = reviewerRow("model: claude-plugins/haiku", "haiku");
const NO_MODEL_ROW = reviewerRow(undefined);
const INHERIT_ROW = reviewerRow("model:", "inherit");
const UNUSABLE_ROW = reviewerRow("model:", "a model");
const ON_HAIKU = "faux/claude-haiku-5-5";

/** User settings that enforce the list of models `rule`. */
function scopeOf(rule: object): unknown {
  return { subagents: { modelScope: { enforce: true, ...rule } } };
}

const PI = {} as ExtensionAPI;

function toolsThat(own: boolean): Pick<HookToolView, "agentTool"> {
  return { agentTool: () => Promise.resolve(own) };
}

interface StartSeed extends ContextSeed {
  /** Whether the children load the models of agents; they do without this member. */
  readonly childrenKnow?: boolean;
  readonly rows?: readonly unknown[];
  readonly projectRows?: readonly unknown[];
  readonly user?: unknown;
  readonly project?: unknown;
  readonly toolName?: string;
}

/** The starts of a call with `input` in an environment with the agents of `seed`. */
async function startsOf(
  t: TestContext,
  input: Record<string, unknown>,
  seed: StartSeed = {},
): Promise<readonly AgentModelStart[]> {
  const { cwd } = await createHermeticEnvironment(t, "agent-start-");
  await writeIndex(locationsFor("user", cwd), seed.rows ?? []);
  if (seed.projectRows !== undefined) {
    await writeIndex(locationsFor("project", cwd), seed.projectRows);
  }

  const settings = { user: seed.user, project: seed.project };
  const starts = createAgentStarts(PI, {
    childrenKnow: () => seed.childrenKnow ?? true,
    readSettings: () => settings,
    tools: toolsThat(true),
  });
  return starts.read({ toolName: seed.toolName ?? "subagent", input }, contextOf({ ...seed, cwd }));
}

/** The fallbacks of {@link startsOf}. */
async function fallbacksOf(
  t: TestContext,
  input: Record<string, unknown>,
  seed: StartSeed = {},
): Promise<readonly AgentModelFallback[]> {
  const starts = await startsOf(t, input, seed);
  return starts.flatMap(({ fallback }) => fallback ?? []);
}

const REVIEW = { agent: "demo:reviewer", task: TASK };

describe("createAgentStarts", () => {
  for (const { words, row, expected } of [
    { words: "a value that pi does not know", row: UNKNOWN_ROW, expected: [UNKNOWN] },
    {
      words: "a model without a key",
      row: reviewerRow("model: claude-plugins/opus", "opus"),
      expected: [OPUS_FALLBACK],
    },
    {
      words: "a value that names no model",
      row: UNUSABLE_ROW,
      expected: [{ agent: "demo:reviewer", written: "a model", reason: "unknown" }],
    },
    { words: "a model that can run", row: HAIKU_ROW, expected: [] },
    { words: "the model of the session", row: INHERIT_ROW, expected: [] },
    { words: "no model", row: NO_MODEL_ROW, expected: [] },
    {
      words: "the plain id of an earlier release",
      row: reviewerRow("model: claude-opus-5-5", "opus"),
      expected: [],
    },
  ]) {
    test(`D-CPL4-05: an agent whose file has ${words} falls back ${expected.length} times`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, REVIEW, { rows: [row] });

      // assert
      assert.deepStrictEqual(fallbacks, expected);
    });
  }

  for (const { place, input } of [
    { place: "a task", input: { tasks: [REVIEW] } },
    { place: "a step of a chain", input: { options: { chain: [REVIEW] } } },
    {
      place: "a member of a parallel group",
      input: { options: { chain: [{ parallel: [REVIEW] }] } },
    },
    { place: "the template of a group", input: { options: { chain: [{ parallel: REVIEW }] } } },
  ]) {
    test(`D-CPL4-05: the agent of ${place} counts`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, input, { rows: [UNKNOWN_ROW] });

      // assert
      assert.deepStrictEqual(fallbacks, [UNKNOWN]);
    });
  }

  for (const { place, input } of [
    { place: "the call", input: { ...REVIEW, model: "opus" } },
    { place: "the call around a task", input: { model: "opus", tasks: [REVIEW] } },
    { place: "the task", input: { model: "haiku", tasks: [{ ...REVIEW, model: "opus" }] } },
    {
      place: "the step around a group",
      input: { options: { chain: [{ model: "opus", parallel: [REVIEW] }] } },
    },
  ]) {
    test(`D-CPL4-05: the model of ${place} wins over the agent's file`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, input, { rows: [HAIKU_ROW] });

      // assert
      assert.deepStrictEqual(fallbacks, [OPUS_FALLBACK]);
    });
  }

  for (const model of ["claude-plugins/opus", "Claude-Plugins/OPUS", "opus:high", "opus"]) {
    test(`D-CPL4-05: the model ${model} of a call is ours`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, { ...REVIEW, model }, { rows: [HAIKU_ROW] });

      // assert
      assert.deepStrictEqual(fallbacks, [OPUS_FALLBACK]);
    });
  }

  for (const model of ["faux/claude-haiku-5-5", "claude-haiku-5-5", "nowhere", "inherit", " "]) {
    test(`D-CPL4-05: the model ${JSON.stringify(model)} of a call is not ours`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, { ...REVIEW, model }, { rows: [UNKNOWN_ROW] });

      // assert
      assert.deepStrictEqual(fallbacks, []);
    });
  }

  test("D-CPL4-05: an agent of no plugin counts when the call names one of our models", async (t) => {
    // act
    const fallbacks = await fallbacksOf(t, { agent: " scout ", task: TASK, model: "opus" });

    // assert
    assert.deepStrictEqual(fallbacks, [{ agent: "scout", written: "opus", reason: "no-key" }]);
  });

  for (const input of [{ agent: "scout" }, { agent: " " }, { agent: 5 }, {}]) {
    test(`D-CPL4-05: the call ${JSON.stringify(input)} has no fallback`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, { ...input, task: TASK }, { rows: [UNKNOWN_ROW] });

      // assert
      assert.deepStrictEqual(fallbacks, []);
    });
  }

  for (const { words, row, subagents, expected } of [
    {
      words: "an override for the agent wins over its file",
      row: HAIKU_ROW,
      subagents: { agentOverrides: { "demo:reviewer": { model: "opus" } } },
      expected: [OPUS_FALLBACK],
    },
    {
      words: "an override for the provider wins over the one for the agent",
      row: HAIKU_ROW,
      subagents: {
        agentOverrides: { "demo:reviewer": { model: "haiku" } },
        agentOverridesByProvider: { faux: { "demo:reviewer": { model: "opus" } } },
      },
      expected: [OPUS_FALLBACK],
    },
    {
      words: "an override with false gives the session's model",
      row: UNKNOWN_ROW,
      subagents: { agentOverrides: { "demo:reviewer": { model: false } }, defaultModel: "opus" },
      expected: [],
    },
    {
      words: "an agent without a model takes the default",
      row: NO_MODEL_ROW,
      subagents: { defaultModel: "opus" },
      expected: [OPUS_FALLBACK],
    },
  ]) {
    test(`D-CPL4-04: ${words}`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, REVIEW, { rows: [row], user: { subagents } });

      // assert
      assert.deepStrictEqual(fallbacks, expected);
    });
  }

  for (const { projectTrusted, expected } of [
    { projectTrusted: true, expected: [OPUS_FALLBACK] },
    { projectTrusted: false, expected: [UNKNOWN] },
  ]) {
    test(`D-LOC-01: with the project trusted ${String(projectTrusted)}, the agent wants ${expected[0]?.written ?? ""}`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, REVIEW, {
        projectTrusted,
        rows: [UNKNOWN_ROW],
        projectRows: [reviewerRow("model: claude-plugins/opus", "opus")],
      });

      // assert
      assert.deepStrictEqual(fallbacks, expected);
    });
  }

  test("D-CPL4-05: a file without a name counts under the generated name", async (t) => {
    // arrange
    const row = {
      ...UNKNOWN_ROW,
      ...sameGrantForms("---\nmodel: claude-plugins/openai/gpt-5\n---\n"),
    };

    // act
    const fallbacks = await fallbacksOf(t, REVIEW, { rows: [row] });

    // assert
    assert.deepStrictEqual(fallbacks, [
      { ...UNKNOWN, agent: "pi-claude-marketplace-demo-reviewer" },
    ]);
  });

  test("MGRT-01: the file of the built-in MCP form counts", async (t) => {
    // arrange
    const { mcpForms } = UNKNOWN_ROW;
    const row = {
      ...UNKNOWN_ROW,
      mcpImplementation: "builtin",
      mcpForms: { builtin: mcpForms.builtin },
    };

    // act
    const fallbacks = await fallbacksOf(t, REVIEW, { rows: [row] });

    // assert
    assert.deepStrictEqual(fallbacks, [UNKNOWN]);
  });

  test("D-CPL4-04: a list that leaves out the model of the agent gives the reason scope", async (t) => {
    // act
    const fallbacks = await fallbacksOf(t, REVIEW, {
      rows: [HAIKU_ROW],
      user: { subagents: { modelScope: { enforce: true, allow: ["faux/scripted"] } } },
    });

    // assert
    assert.deepStrictEqual(fallbacks, [
      { agent: "demo:reviewer", written: "haiku", reason: "scope" },
    ]);
  });

  test("D-CPL4-04: the word scoped in a list allows the models that the user scoped", async (t) => {
    // act
    const fallbacks = await fallbacksOf(t, REVIEW, {
      rows: [HAIKU_ROW],
      scoped: [HAIKU],
      user: { subagents: { modelScope: { enforce: true, allow: ["scoped"] } } },
    });

    // assert
    assert.deepStrictEqual(fallbacks, []);
  });

  test("D-CPL4-05: a session without a model has no fallback", async (t) => {
    // act
    const fallbacks = await fallbacksOf(t, REVIEW, { model: undefined, rows: [UNKNOWN_ROW] });

    // assert
    assert.deepStrictEqual(fallbacks, []);
  });

  test("D-CPL4-05: an index with a dropped row leaves one debug line and no fallback", async (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const fallbacks = await fallbacksOf(t, REVIEW, { rows: [{ plugin: "demo" }] });

    // assert
    assert.deepStrictEqual(fallbacks, []);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /the agent of a call cannot be looked up: the user scope's/);
  });

  test("D-RG4-04: the agent of a subagent_launch call counts", async (t) => {
    // act
    const fallbacks = await fallbacksOf(t, REVIEW, {
      rows: [UNKNOWN_ROW],
      toolName: "subagent_launch",
    });

    // assert
    assert.deepStrictEqual(fallbacks, [UNKNOWN]);
  });

  for (const { toolName, own } of [
    { toolName: "bash", own: true },
    { toolName: "subagent", own: false },
  ]) {
    test(`D-RG4-01: a ${toolName} call that is pi-subagents' own ${String(own)} reads nothing`, async () => {
      // arrange
      const ctx = {} as AgentStartContext;
      const reader = createAgentStarts(PI, { childrenKnow: () => true, tools: toolsThat(own) });

      // act
      const starts = await reader.read({ toolName, input: REVIEW }, ctx);

      // assert
      assert.deepStrictEqual(starts, []);
    });
  }

  test("D-RG4-01: without a view it asks the tools of the session", async () => {
    // arrange
    const pi = { getAllTools: () => [] } as unknown as ExtensionAPI;

    // act
    const starts = await createAgentStarts(pi, { childrenKnow: () => true }).read(
      { toolName: "subagent", input: REVIEW },
      {} as AgentStartContext,
    );

    // assert
    assert.deepStrictEqual(starts, []);
  });

  for (const { words, seed, model } of [
    { words: "children that know our models and no list", seed: {}, model: undefined },
    {
      words: "children without our models",
      seed: { childrenKnow: false },
      model: "faux/claude-haiku-5-5",
    },
    {
      words: "a list with the model",
      seed: { user: scopeOf({ allow: ["faux/*"] }) },
      model: "faux/claude-haiku-5-5",
    },
    {
      words: "a list of the agent's own with the model",
      seed: { user: scopeOf({ agents: { " demo:reviewer ": { allow: ["faux/*"] } } }) },
      model: "faux/claude-haiku-5-5",
    },
    {
      words: "a list of the agent's own without the model",
      seed: {
        user: scopeOf({
          allow: ["faux/*"],
          agents: { "demo:reviewer": { allow: ["faux/scripted"] } },
        }),
      },
      model: "inherit",
    },
    {
      words: "a list that names only the session's model",
      seed: { user: scopeOf({ allow: ["inherit"] }) },
      model: "inherit",
    },
    {
      words: "the models that the user scoped",
      seed: { scoped: [HAIKU], user: scopeOf({ allow: ["scoped"] }) },
      model: "faux/claude-haiku-5-5",
    },
    {
      words: "a strict list without any model",
      seed: { user: scopeOf({ strict: true, allow: ["other/*"] }) },
      model: "inherit",
    },
    {
      words: "a list that is not enforced",
      seed: { user: scopeOf({ enforce: false, allow: ["faux/scripted"] }) },
      model: undefined,
    },
  ] satisfies readonly { words: string; seed: StartSeed; model: string | undefined }[]) {
    test(`D-CPL4-09: with ${words}, a call of an agent on haiku gets the model ${String(model)}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, { ...seed, rows: [HAIKU_ROW] });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  for (const { words, row, input, model } of [
    { words: "a file with inherit", row: INHERIT_ROW, input: REVIEW, model: undefined },
    { words: "a file without a model", row: NO_MODEL_ROW, input: REVIEW, model: undefined },
    { words: "an unusable value", row: UNUSABLE_ROW, input: REVIEW, model: undefined },
    { words: "an unknown value", row: UNKNOWN_ROW, input: REVIEW, model: "inherit" },
    {
      words: "a level in the call",
      row: UNKNOWN_ROW,
      input: { ...REVIEW, model: "haiku:high" },
      model: "faux/claude-haiku-5-5:high",
    },
    {
      words: "a level in the call and no model with a key",
      row: UNKNOWN_ROW,
      input: { ...REVIEW, model: "opus:low" },
      model: "faux/scripted:low",
    },
  ]) {
    test(`D-CPL4-09: for children without our models, ${words} gives ${String(model)}`, async (t) => {
      // act
      const starts = await startsOf(t, input, { rows: [row], childrenKnow: false });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  for (const { words, row, user, model } of [
    { words: "the agent follows the session", row: INHERIT_ROW, user: undefined, model: ON_HAIKU },
    { words: "the agent names no model", row: NO_MODEL_ROW, user: undefined, model: ON_HAIKU },
    { words: "the value is unusable", row: UNUSABLE_ROW, user: undefined, model: ON_HAIKU },
    { words: "the value is unknown", row: UNKNOWN_ROW, user: undefined, model: ON_HAIKU },
    {
      words: "a list leaves the session's real model out",
      row: UNKNOWN_ROW,
      user: scopeOf({ allow: ["claude-plugins/*"] }),
      model: "inherit",
    },
    {
      words: "a list leaves out the model that the agent follows",
      row: INHERIT_ROW,
      user: scopeOf({ allow: ["claude-plugins/*"] }),
      model: undefined,
    },
  ]) {
    test(`D-CPL4-09: in a session on one of our models, when ${words}, the call gets ${String(model)}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, {
        rows: [row],
        user,
        childrenKnow: false,
        model: VIRTUAL.find(({ id }) => id === "haiku"),
      });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  test("D-CPL4-09: a subagent_launch call gets no model, because pi-subagents takes none", async (t) => {
    // act
    const starts = await startsOf(t, REVIEW, {
      rows: [HAIKU_ROW],
      toolName: "subagent_launch",
      childrenKnow: false,
    });

    // assert
    assert.deepStrictEqual(starts, [{ fields: REVIEW, model: undefined, fallback: undefined }]);
  });

  for (const { words, agentOverrides, expected } of [
    { words: "a real model", agentOverrides: "faux/scripted", expected: [] },
    { words: "one of our models", agentOverrides: "haiku", expected: ["faux/claude-haiku-5-5"] },
  ]) {
    test(`D-CPL4-04: an override with ${words} gives a call the models ${JSON.stringify(expected)}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, {
        rows: [UNKNOWN_ROW],
        childrenKnow: false,
        user: {
          subagents: { agentOverrides: { "demo:reviewer": { model: agentOverrides } } },
        },
      });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        expected,
      );
    });
  }

  test("D-CPL4-09: each entry of a call gets the model in its own fields", async (t) => {
    // arrange
    const task = { ...REVIEW };
    const step = { ...REVIEW, model: "haiku:high" };
    const member = { ...REVIEW };
    const input = { tasks: [task], options: { chain: [step, { parallel: [member] }] } };

    // act
    const starts = await startsOf(t, input, { rows: [HAIKU_ROW], childrenKnow: false });

    // assert
    assert.deepStrictEqual(
      starts.map(({ fields, model }) => [[task, step, member].indexOf(fields as never), model]),
      [
        [0, "faux/claude-haiku-5-5"],
        [1, "faux/claude-haiku-5-5:high"],
        [2, "faux/claude-haiku-5-5"],
      ],
    );
  });

  test("D-CPL4-09: a given folder and trust count before those of the session", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await writeIndex(locationsFor("project", cwd), [HAIKU_ROW]);
    const asked: unknown[] = [];
    const reader = createAgentStarts(PI, {
      childrenKnow: () => false,
      place: { cwd, projectTrusted: true },
      readSettings: (...place) => {
        asked.push(place);
        return { user: undefined };
      },
      tools: toolsThat(true),
    });

    // act
    const starts = await reader.read(
      { toolName: "subagent", input: { tasks: [REVIEW, REVIEW] } },
      contextOf({ projectTrusted: false }),
    );

    // assert
    assert.deepStrictEqual(
      starts.map(({ model }) => model),
      ["faux/claude-haiku-5-5", "faux/claude-haiku-5-5"],
    );
    assert.deepStrictEqual(asked, [[cwd, true]]);
  });

  test("D-CPL4-09: settings that cannot be read make the read fail", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await writeIndex(locationsFor("user", cwd), [HAIKU_ROW]);
    const reader = createAgentStarts(PI, {
      childrenKnow: () => false,
      readSettings: () => {
        throw new SyntaxError("settings");
      },
      tools: toolsThat(true),
    });

    // act
    const act = reader.read({ toolName: "subagent", input: REVIEW }, contextOf({ cwd }));

    // assert
    await assert.rejects(act, new SyntaxError("settings"));
  });
});

describe("forkAgentModel", () => {
  const settings = () => ({ user: undefined });

  for (const { words, model, expected } of [
    { words: "no model", model: { kind: "none" }, expected: undefined },
    { words: "an id of an earlier release", model: { kind: "real" }, expected: undefined },
    { words: "an empty model", model: { kind: "session" }, expected: "faux/scripted" },
    {
      words: "one of our models",
      model: { kind: "virtual", value: "haiku", written: "haiku" },
      expected: "faux/claude-haiku-5-5",
    },
  ] satisfies readonly { words: string; model: AgentFileModel; expected: string | undefined }[]) {
    test(`D-CPL4-05: a fork of an agent with ${words} names ${expected ?? "no model"}`, () => {
      // act
      const answer = forkAgentModel("demo:reviewer", model, contextOf(), settings);

      // assert
      assert.deepStrictEqual(answer, { model: expected, fallback: undefined });
    });
  }

  for (const model of [
    { kind: "virtual", value: "openai/gpt-5", written: "openai/gpt-5" },
    { kind: "unusable", written: "openai/gpt-5" },
  ] satisfies readonly AgentFileModel[]) {
    test(`D-CPL4-05: a fork whose value is ${model.kind} and unknown names the session's model and falls back`, () => {
      // act
      const answer = forkAgentModel("demo:reviewer", model, contextOf(), settings);

      // assert
      assert.deepStrictEqual(answer, { model: "faux/scripted", fallback: UNKNOWN });
    });
  }

  test("D-CPL4-04: a fork that a strict list leaves without a model asks for the session's", () => {
    // arrange
    const modelScope = { enforce: true, strict: true, allow: ["other/*"] };

    // act
    const answer = forkAgentModel("demo:reviewer", { kind: "session" }, contextOf(), () => ({
      user: { subagents: { modelScope } },
    }));

    // assert
    assert.deepStrictEqual(answer, { model: "inherit", fallback: undefined });
  });

  test("D-CPL4-05: settings that cannot be read keep the definition and leave one debug line", async (t) => {
    // arrange
    const { agentDir, cwd } = await createHermeticEnvironment(t, "agent-start-");
    await mkdir(agentDir, { recursive: true });
    await writeFile(path.join(agentDir, "settings.json"), "{");
    const logged = captureDebugLog(t);

    // act
    const answer = forkAgentModel("demo:reviewer", { kind: "session" }, contextOf({ cwd }));

    // assert
    assert.deepStrictEqual(answer, { model: undefined, fallback: undefined });
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /the model of a fork is not known/);
  });
});
