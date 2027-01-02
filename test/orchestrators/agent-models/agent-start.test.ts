import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  launchAgentId,
  requestAgentBinding,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts";
import {
  agentGatewayRefusal,
  createAgentStarts,
  forkAgentModel,
  localPluginAgent,
  SUBAGENT_MODEL_VARIABLE,
  subagentModelVariable,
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
  AgentModelStartResult,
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

const TASK = "Review the change.";
const GENERATED = "pi-claude-marketplace-demo-reviewer";
const UNKNOWN = { agent: "demo:reviewer", written: "openai/gpt-5", reason: "unknown" } as const;
const OPUS_FALLBACK = { agent: "demo:reviewer", written: "opus", reason: "no-key" } as const;

interface ContextSeed {
  readonly cwd?: string;
  readonly projectTrusted?: boolean;
  readonly model?: PiModel | undefined;
  readonly scoped?: readonly PiModel[];
  /** The models of pi's registry that have a key. */
  readonly available?: readonly PiModel[];
}

function contextOf(seed: ContextSeed = {}): AgentStartContext {
  const {
    cwd = "/project",
    projectTrusted = true,
    scoped = [],
    available = [SCRIPTED, HAIKU],
  } = seed;
  return {
    cwd,
    isProjectTrusted: () => projectTrusted,
    model: Object.hasOwn(seed, "model") ? seed.model : SCRIPTED,
    modelRegistry: {
      getAll: () => [...new Set([SCRIPTED, HAIKU, OPUS_WITHOUT_KEY, ...available])],
      getAvailable: () => [...available],
    },
    scopedModels: scoped.map((model) => ({ model })),
  };
}

/** The text of the file of an agent named demo:reviewer. */
const REVIEWER_FILE = "---\nname: demo:reviewer\ndescription: Reviews\n---\n\nReview.\n";

/** Puts `rows` into the index of `scope`, each with its agent file. */
async function installAgents(
  scope: "user" | "project",
  cwd: string,
  rows: readonly unknown[],
): Promise<void> {
  const locations = locationsFor(scope, cwd);
  const targetPath = path.join(locations.agentsDir, `${GENERATED}.md`);
  await mkdir(locations.agentsDir, { recursive: true });
  await writeIndex(
    locations,
    rows.map((row) => ({ ...(row as object), targetPath })),
  );
  if (rows.length > 0) {
    await writeFile(targetPath, REVIEWER_FILE);
  }
}

/** The row of the agent demo:reviewer to which its plugin gave `originalModel`. */
function reviewerRow(originalModel?: string): AgentsIndexRow {
  return {
    ...plainRow("/agents/reviewer.md"),
    sourceAgent: "reviewer",
    generatedName: GENERATED,
    ...(originalModel === undefined ? {} : { originalModel }),
    ...sameGrantForms("---\nname: demo:reviewer\n---\n"),
  };
}

const UNKNOWN_ROW = reviewerRow("openai/gpt-5");
const HAIKU_ROW = reviewerRow("haiku");
const NO_MODEL_ROW = reviewerRow();
const INHERIT_ROW = reviewerRow("inherit");
const UNUSABLE_ROW = reviewerRow("a model");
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
  readonly rows?: readonly unknown[];
  readonly projectRows?: readonly unknown[];
  readonly user?: unknown;
  readonly project?: unknown;
  readonly toolName?: string;
  /** The value of `CLAUDE_CODE_SUBAGENT_MODEL`. */
  readonly variable?: string | undefined;
}

/** An environment whose `CLAUDE_CODE_SUBAGENT_MODEL` is `variable`. */
function envOf(variable: string | undefined): NodeJS.ProcessEnv {
  return variable === undefined ? {} : { CLAUDE_CODE_SUBAGENT_MODEL: variable };
}

/** The starts of `read` that get a model. */
function withModel(read: readonly AgentModelStartResult[]): readonly AgentModelStart[] {
  return read.filter((start) => "model" in start);
}

/** The starts of a call with `input` in an environment with the agents of `seed`. */
async function startsOf(
  t: TestContext,
  input: Record<string, unknown>,
  seed: StartSeed = {},
): Promise<readonly AgentModelStart[]> {
  const { cwd } = await createHermeticEnvironment(t, "agent-start-");
  await installAgents("user", cwd, seed.rows ?? []);
  if (seed.projectRows !== undefined) {
    await installAgents("project", cwd, seed.projectRows);
  }

  const settings = { user: seed.user, project: seed.project };
  const starts = createAgentStarts(PI, {
    env: envOf(seed.variable),
    readSettings: () => settings,
    tools: toolsThat(true),
  });
  return withModel(
    await starts.read(
      { toolName: seed.toolName ?? "subagent", input },
      contextOf({ ...seed, cwd }),
    ),
  );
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

describe("localPluginAgent", () => {
  const pinned = { "demo:reviewer": { machine: "other" } };
  const byProvider = { faux: pinned };

  for (const { words, user, project, trusted = true, expected } of [
    { words: "accepts a local plugin agent", expected: true },
    { words: "rejects a user machine pin", user: { agentOverrides: pinned }, expected: false },
    {
      words: "rejects a project machine pin",
      project: { agentOverrides: pinned },
      expected: false,
    },
    {
      words: "ignores a pin in an untrusted project",
      project: { agentOverrides: pinned },
      trusted: false,
      expected: true,
    },
    {
      words: "rejects a pin for one provider",
      user: { agentOverridesByProvider: byProvider },
      expected: false,
    },
    {
      words: "keeps a pin on a different agent separate",
      user: { agentOverrides: { writer: { machine: "other" } } },
      expected: true,
    },
    {
      words: "accepts an explicit removal of a machine pin",
      user: { agentOverrides: { "demo:reviewer": { machine: false } } },
      expected: true,
    },
    {
      words: "rejects a disabled plugin agent",
      project: { agentOverrides: { "demo:reviewer": { disabled: true } } },
      expected: false,
    },
    { words: "rejects malformed overrides", user: { agentOverrides: [] }, expected: false },
  ]) {
    test(words, async (t) => {
      // arrange
      const { cwd, agentDir } = await createHermeticEnvironment(t, "agent-placement-");
      await installAgents("user", cwd, [NO_MODEL_ROW]);
      const folder = path.join(cwd, ".pi");
      await mkdir(folder);
      await writeFile(path.join(agentDir, "settings.json"), JSON.stringify({ subagents: user }));
      await writeFile(path.join(folder, "settings.json"), JSON.stringify({ subagents: project }));
      const child = path.join(cwd, "child");
      await mkdir(child);
      const expectedFile = expected ? path.join(agentDir, "agents", `${GENERATED}.md`) : undefined;

      // act
      const local = await localPluginAgent(REVIEW.agent, child, trusted);

      // assert
      assert.deepStrictEqual(
        local,
        expectedFile ? { file: expectedFile, worktree: false } : undefined,
      );
    });
  }

  test("reads the worktree default of the verified file", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-worktree-");
    await installAgents("project", cwd, [NO_MODEL_ROW]);
    const file = path.join(locationsFor("project", cwd).agentsDir, `${GENERATED}.md`);
    await writeFile(
      file,
      REVIEWER_FILE.replace("description:", "claudeWorktree: true\ndescription:"),
    );

    // act
    const local = await localPluginAgent(REVIEW.agent, cwd, true);

    // assert
    assert.deepStrictEqual(local, { file, worktree: true });
  });

  for (const line of ["machine: other", "runner: { type: external-cli }", "package: team"]) {
    test(`rejects an installed file that sets ${line}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "agent-placement-");
      await installAgents("project", cwd, [NO_MODEL_ROW]);
      const file = path.join(locationsFor("project", cwd).agentsDir, `${GENERATED}.md`);
      await writeFile(file, REVIEWER_FILE.replace("description:", `${line}\ndescription:`));

      // act
      const local = await localPluginAgent(REVIEW.agent, cwd, true);

      // assert
      assert.strictEqual(local, undefined);
    });
  }

  test("rejects a project file that takes the place of the installed user agent", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-placement-");
    await installAgents("user", cwd, [NO_MODEL_ROW]);
    const folder = path.join(cwd, ".pi", "agents");
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, "shadow.md"), REVIEWER_FILE);

    // act
    const local = await localPluginAgent(REVIEW.agent, cwd, true);

    // assert
    assert.strictEqual(local, undefined);
  });

  test("rejects an agent whose plugin names only unknown tools", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-placement-");
    const form = '---\nname: demo:reviewer\ntools: ""\nunknownTools: Bad\n---\n';
    await installAgents("project", cwd, [{ ...NO_MODEL_ROW, ...sameGrantForms(form) }]);

    // act
    const local = await localPluginAgent(REVIEW.agent, cwd, true);

    // assert
    assert.strictEqual(local, undefined);
  });

  test("rejects a name missing from the plugin index", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-placement-");

    // act
    const local = await localPluginAgent(REVIEW.agent, cwd, true);

    // assert
    assert.strictEqual(local, undefined);
  });

  test("rejects an installed agent when settings cannot be read", async (t) => {
    // arrange
    const { cwd, agentDir } = await createHermeticEnvironment(t, "agent-placement-");
    await installAgents("user", cwd, [NO_MODEL_ROW]);
    await writeFile(path.join(agentDir, "settings.json"), "{");

    // act
    const local = await localPluginAgent(REVIEW.agent, cwd, true);

    // assert
    assert.strictEqual(local, undefined);
  });
});

describe("createAgentStarts", () => {
  for (const toolName of ["subagent", "subagent_launch"]) {
    test(toolName + " refuses unknown tools before choosing a model", async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "agent-start-");
      const form = '---\nname: demo:reviewer\ntools: ""\nunknownTools: Bad, Worse\n---\n';
      await installAgents("user", cwd, [{ ...HAIKU_ROW, ...sameGrantForms(form) }]);
      const reader = createAgentStarts(PI, { env: {}, tools: toolsThat(true) });

      // act
      const starts = await reader.read({ toolName, input: REVIEW }, contextOf({ cwd }));

      // assert
      assert.deepStrictEqual(starts, [
        { refusal: 'Agent "demo:reviewer" cannot start. Unknown tools: Bad, Worse.' },
      ]);
    });
  }

  test("leaves the model of a workflow child to pi-subagents", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [HAIKU_ROW]);
    const reader = createAgentStarts(PI, { env: {}, tools: toolsThat(true) });

    // act
    const starts = await reader.read(
      { toolName: "subagent_launch", input: REVIEW },
      contextOf({ cwd }),
    );

    // assert
    assert.deepStrictEqual(starts, []);
  });

  for (const { words, row, expected } of [
    { words: "a value that pi does not know", row: UNKNOWN_ROW, expected: [UNKNOWN] },
    {
      words: "a model without a key",
      row: reviewerRow("opus"),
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
  ]) {
    test(`D-CPL4-05: an agent whose plugin gives it ${words} falls back ${expected.length} times`, async (t) => {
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

  for (const model of ["opus", " OPUS ", "opus[1m]", "opus:high"]) {
    test(`D-CPL-08: the model ${model} of a call names a Claude model`, async (t) => {
      // act
      const fallbacks = await fallbacksOf(t, { ...REVIEW, model }, { rows: [HAIKU_ROW] });

      // assert
      const written = model.trim().replace(":high", "");
      assert.deepStrictEqual(fallbacks, [{ ...OPUS_FALLBACK, written }]);
    });
  }

  test("D-CPL4-02: a version that the provider lacks writes one debug line and no fallback", async (t) => {
    // arrange
    const lines = captureDebugLog(t);

    // act
    const starts = await startsOf(t, REVIEW, { rows: [reviewerRow("claude-haiku-4-5")] });

    // assert
    assert.deepStrictEqual(
      starts.map(({ model, fallback }) => ({ model, fallback })),
      [{ model: ON_HAIKU, fallback: undefined }],
    );
    assert.deepStrictEqual(lines, [
      "[models] the model of an agent is faux/claude-haiku-5-5: faux has no claude-haiku-4-5 that can run",
    ]);
  });

  for (const model of [
    "faux/claude-haiku-5-5",
    "claude-haiku-5-5",
    "claude-haiku-5-5:high",
    "nowhere",
    "inherit",
    " ",
  ]) {
    test(`D-CPL-08: the model ${JSON.stringify(model)} of a call is left to pi-subagents`, async (t) => {
      // act
      const starts = await startsOf(t, { ...REVIEW, model }, { rows: [UNKNOWN_ROW] });

      // assert
      assert.deepStrictEqual(starts, []);
    });
  }

  test("D-CPL-08: an id that one other provider offers is left to pi-subagents", async (t) => {
    // act
    const starts = await startsOf(
      t,
      { ...REVIEW, model: "claude-haiku-5-5" },
      { rows: [UNKNOWN_ROW], model: OPUS_WITHOUT_KEY },
    );

    // assert
    assert.deepStrictEqual(starts, []);
  });

  test("D-CPL4-05: an agent of no plugin counts when the call names a Claude model", async (t) => {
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
        projectRows: [reviewerRow("opus")],
      });

      // assert
      assert.deepStrictEqual(fallbacks, expected);
    });
  }

  test("D-CPL4-05: a file without a name counts under the generated name", async (t) => {
    // arrange
    const row = {
      ...UNKNOWN_ROW,
      ...sameGrantForms("---\nadvertise: false\n---\n"),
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

  for (const { words, scope, agent = "demo:reviewer", index, line } of [
    {
      words: "a dropped row of the user scope",
      scope: "user",
      index: '{"schemaVersion":1,"agents":[{"plugin":"demo"}]}',
      line: /cannot be looked up: the user scope's agents index holds a dropped row$/,
    },
    {
      words: "a dropped row of the project scope",
      scope: "project",
      index: '{"schemaVersion":1,"agents":[{"plugin":"demo"}]}',
      line: /cannot be looked up: the project scope's agents index holds a dropped row$/,
    },
    {
      words: "a dropped row and the generated name in the call",
      scope: "user",
      agent: GENERATED,
      index: '{"schemaVersion":1,"agents":[{"plugin":"demo"}]}',
      line: /cannot be looked up: the user scope's agents index holds a dropped row$/,
    },
    {
      words: "an index that is no JSON",
      scope: "user",
      index: "{",
      line: /cannot be looked up: Failed to parse agents-index/,
    },
  ] as const) {
    test(`D-CPL4-05: with ${words} the start says that the model cannot be looked up`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const { cwd } = await createHermeticEnvironment(t, "agent-start-");
      const { extensionRoot } = locationsFor(scope, cwd);
      await mkdir(extensionRoot, { recursive: true });
      await writeFile(path.join(extensionRoot, "agents-index.json"), index);
      const reader = createAgentStarts(PI, {
        env: {},
        readSettings: () => ({ user: undefined }),
        tools: toolsThat(true),
      });

      // act
      const starts = await reader.read(
        { toolName: "subagent", input: { ...REVIEW, agent } },
        contextOf({ cwd }),
      );

      // assert
      assert.deepStrictEqual(starts, [{ agent, reason: "unread", scope }]);
      assert.strictEqual(logged.length, 1);
      assert.match(logged[0] ?? "", line);
    });
  }

  test("D-CPL4-05: with a stored agent file that is no YAML the start says that the model cannot be looked up", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [{ ...HAIKU_ROW, ...sameGrantForms("---\nname: [\n---\n") }]);
    const reader = createAgentStarts(PI, { env: {}, tools: toolsThat(true) });

    // act
    const starts = await reader.read({ toolName: "subagent", input: REVIEW }, contextOf({ cwd }));

    // assert
    assert.deepStrictEqual(starts, [
      { agent: "demo:reviewer", reason: "unread", scope: undefined },
    ]);
    assert.strictEqual(logged.length, 1);
  });

  test("D-CPL4-05: with a dropped row a call that names a Claude model gets that model", async (t) => {
    // act
    const starts = await startsOf(t, { ...REVIEW, model: "haiku" }, { rows: [{ plugin: "demo" }] });

    // assert
    assert.deepStrictEqual(
      starts.map(({ model }) => model),
      [ON_HAIKU],
    );
  });

  test("D-CPL4-05: with a dropped row an agent that no plugin can have installed is left as it is", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [{ plugin: "demo" }]);
    const reader = createAgentStarts(PI, { env: {}, tools: toolsThat(true) });

    // act
    const starts = await reader.read(
      { toolName: "subagent", input: { ...REVIEW, agent: "scout" } },
      contextOf({ cwd }),
    );

    // assert
    assert.deepStrictEqual(starts, []);
  });

  test("D-CPL-08: a call of an agent that runs in another program is left as it is", async (t) => {
    // act
    const starts = await startsOf(t, { agent: "claude-code", task: TASK, model: "haiku" });

    // assert
    assert.deepStrictEqual(starts, []);
  });

  for (const { toolName, own } of [
    { toolName: "bash", own: true },
    { toolName: "subagent_launch", own: false },
    { toolName: "subagent", own: false },
  ]) {
    test(`D-RG4-01: a ${toolName} call that is pi-subagents' own ${String(own)} reads nothing`, async () => {
      // arrange
      const ctx = {} as AgentStartContext;
      const reader = createAgentStarts(PI, { tools: toolsThat(own) });

      // act
      const starts = await reader.read({ toolName, input: REVIEW }, ctx);

      // assert
      assert.deepStrictEqual(starts, []);
    });
  }

  test("D-RG4-01: without a view it asks the tools of the session", async (t) => {
    // arrange
    const getAllTools = t.mock.fn(() => []);
    const pi = { getAllTools } as unknown as ExtensionAPI;

    // act
    const starts = await createAgentStarts(pi).read(
      { toolName: "subagent", input: REVIEW },
      {} as AgentStartContext,
    );

    // assert
    assert.deepStrictEqual(starts, []);
    assert.strictEqual(getAllTools.mock.callCount(), 1);
  });

  for (const { words, seed, model } of [
    { words: "no list", seed: {}, model: "faux/claude-haiku-5-5" },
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
      model: "faux/claude-haiku-5-5",
    },
  ] satisfies readonly { words: string; seed: StartSeed; model: string }[]) {
    test(`D-CPL-08: with ${words}, a call of an agent on haiku gets the model ${model}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, { ...seed, rows: [HAIKU_ROW] });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  for (const { words, row, input, user, model } of [
    { words: "an unusable value", row: UNUSABLE_ROW, input: REVIEW, model: "inherit" },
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
    {
      words: "a level in the call and a list of only the session's model",
      row: UNKNOWN_ROW,
      input: { ...REVIEW, model: "haiku:high" },
      user: scopeOf({ allow: ["faux/scripted"] }),
      model: "faux/scripted:high",
    },
    {
      words: "a level in the call and a list without any model",
      row: UNKNOWN_ROW,
      input: { ...REVIEW, model: "haiku:high" },
      user: scopeOf({ allow: ["other/*"] }),
      model: "inherit",
    },
  ]) {
    test(`D-CPL-08: ${words} gives the call ${model}`, async (t) => {
      // act
      const starts = await startsOf(t, input, { rows: [row], user });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  for (const { words, agentOverrides, expected } of [
    { words: "a real model", agentOverrides: "faux/scripted", expected: [] },
    { words: "a Claude model", agentOverrides: "haiku", expected: ["faux/claude-haiku-5-5"] },
  ]) {
    test(`D-CPL4-04: an override with ${words} gives a call the models ${JSON.stringify(expected)}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, {
        rows: [UNKNOWN_ROW],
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

  test("D-CPL-08: each entry of a call gets the model in its own fields", async (t) => {
    // arrange
    const task = { ...REVIEW };
    const step = { ...REVIEW, model: "haiku:high" };
    const member = { ...REVIEW };
    const input = { tasks: [task], options: { chain: [step, { parallel: [member] }] } };

    // act
    const starts = await startsOf(t, input, { rows: [HAIKU_ROW] });

    // assert
    const entries: readonly unknown[] = [task, step, member];
    assert.deepStrictEqual(
      starts.map(({ fields, model }) => [entries.indexOf(fields), model]),
      [
        [0, "faux/claude-haiku-5-5"],
        [1, "faux/claude-haiku-5-5:high"],
        [2, "faux/claude-haiku-5-5"],
      ],
    );
  });

  test("D-CPL-08: a given trust counts before that of the session, and the settings of a folder are read once", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("project", cwd, [HAIKU_ROW]);
    const asked: unknown[] = [];
    const reader = createAgentStarts(PI, {
      projectTrusted: true,
      env: {},
      readSettings: (...place) => {
        asked.push(place);
        return { user: undefined };
      },
      tools: toolsThat(true),
    });

    // act
    const starts = await reader.read(
      { toolName: "subagent", input: { tasks: [REVIEW, REVIEW] } },
      contextOf({ cwd, projectTrusted: false }),
    );

    // assert
    assert.deepStrictEqual(
      withModel(starts).map(({ model }) => model),
      [ON_HAIKU, ON_HAIKU],
    );
    assert.deepStrictEqual(asked, [[cwd, true]]);
  });

  test("D-CPL-08: settings that cannot be read make the read fail", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [HAIKU_ROW]);
    const reader = createAgentStarts(PI, {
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

describe("the place that a call names", () => {
  for (const { words, options, model } of [
    { words: "no agentScope", options: {}, model: "faux/scripted" },
    { words: "agentScope both", options: { agentScope: "both" }, model: "faux/scripted" },
    { words: "agentScope user", options: { agentScope: "user" }, model: ON_HAIKU },
    { words: "agentScope project", options: { agentScope: "project" }, model: "faux/scripted" },
    { words: "options that are no object", options: "user", model: "faux/scripted" },
  ]) {
    test(`D-CPL4-04: with ${words} a call gets the model ${model}, by the agent that pi-subagents starts`, async (t) => {
      // act
      const starts = await startsOf(
        t,
        { ...REVIEW, options },
        {
          rows: [HAIKU_ROW],
          projectRows: [reviewerRow("faux/scripted")],
        },
      );

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  test("D-CPL4-04: agentScope project finds no agent of the user and does not count the user's settings", async (t) => {
    // arrange
    const seed = {
      variable: "haiku",
      user: { subagents: { agentOverrides: { "demo:reviewer": { model: "opus" } } } },
    };
    const input = { ...REVIEW, options: { agentScope: "project" } };

    // act
    const ofUser = await startsOf(t, input, { ...seed, rows: [NO_MODEL_ROW], projectRows: [] });
    const ofProject = await startsOf(t, input, { ...seed, projectRows: [NO_MODEL_ROW] });

    // assert
    assert.deepStrictEqual(ofUser, []);
    assert.deepStrictEqual(
      ofProject.map(({ model }) => model),
      [ON_HAIKU],
    );
  });

  for (const { words, input } of [
    { words: "the call", input: { ...REVIEW, cwd: "other/src" } },
    { words: "a step", input: { options: { chain: [{ ...REVIEW, cwd: "other/src" }] } } },
    {
      words: "a step, from the folder of the call",
      input: { cwd: "other", options: { chain: [{ ...REVIEW, cwd: "src" }] } },
    },
  ]) {
    test(`D-CPL4-04: the agent and the settings of the project that ${words} names count`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "agent-start-");
      const other = path.join(cwd, "other");
      await installAgents("project", cwd, [HAIKU_ROW]);
      await installAgents("project", other, [NO_MODEL_ROW]);
      const folders: string[] = [];
      const reader = createAgentStarts(PI, {
        env: envOf("haiku"),
        readSettings: (folder) => {
          folders.push(folder);
          return { user: undefined };
        },
        tools: toolsThat(true),
      });

      // act
      const starts = await reader.read({ toolName: "subagent", input }, contextOf({ cwd }));

      // assert
      assert.deepStrictEqual(
        withModel(starts).map(({ model }) => model),
        [ON_HAIKU],
      );
      assert.deepStrictEqual(folders, [path.join(other, "src")]);
    });
  }
});

describe("an agent of the user with the name of an installed one", () => {
  /** The starts of `input` beside the user's own agent demo:reviewer in the project. */
  async function startsBesideOwn(
    t: TestContext,
    input: Record<string, unknown>,
    projectTrusted: boolean,
  ): Promise<readonly AgentModelStart[]> {
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [HAIKU_ROW]);
    const { agentsDir } = locationsFor("project", cwd);
    await mkdir(agentsDir, { recursive: true });
    await writeFile(path.join(agentsDir, "mine.md"), REVIEWER_FILE);
    const reader = createAgentStarts(PI, {
      env: envOf("haiku"),
      readSettings: () => ({ user: undefined }),
      tools: toolsThat(true),
    });
    return withModel(
      await reader.read({ toolName: "subagent", input }, contextOf({ cwd, projectTrusted })),
    );
  }

  for (const { words, input = REVIEW, projectTrusted = true, models } of [
    { words: "is left as it is", models: [] },
    {
      words: "is left as it is by its other name",
      input: { ...REVIEW, agent: GENERATED },
      models: [],
    },
    {
      words: "gets the model that it names itself",
      input: { ...REVIEW, model: "haiku" },
      models: [ON_HAIKU],
    },
    {
      words: "with agentScope user runs the installed one",
      input: { ...REVIEW, options: { agentScope: "user" } },
      models: [ON_HAIKU],
    },
    {
      words: "in a project that pi does not trust runs the installed one",
      projectTrusted: false,
      models: [ON_HAIKU],
    },
  ]) {
    test(`D-CPL-09: a call of it ${words}`, async (t) => {
      // act
      const starts = await startsBesideOwn(t, input, projectTrusted);

      // assert
      assert.deepStrictEqual(
        starts.map(({ model }) => model),
        models,
      );
    });
  }

  test("D-CPL-09: with agentScope project the folders that the user's settings exclude still count", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("project", cwd, [HAIKU_ROW]);
    const own = path.join(locationsFor("project", cwd).agentsDir, "team");
    await mkdir(own);
    await writeFile(path.join(own, "mine.md"), REVIEWER_FILE);
    const reader = createAgentStarts(PI, {
      env: {},
      readSettings: () => ({ user: { subagents: { agentExcludeDirs: [own] } } }),
      tools: toolsThat(true),
    });

    // act
    const starts = await reader.read(
      { toolName: "subagent", input: { ...REVIEW, options: { agentScope: "project" } } },
      contextOf({ cwd }),
    );

    // assert
    assert.deepStrictEqual(
      withModel(starts).map(({ model }) => model),
      [ON_HAIKU],
    );
  });
});

describe("the provider that the user's settings prefer", () => {
  const OPUS = "claude-opus-4-8";
  const GPT = modelOf("openai", "gpt-5.5");
  const TWO_PROVIDERS = {
    model: GPT,
    available: [GPT, modelOf("anthropic", OPUS), modelOf("corp", OPUS)],
  };
  const ON_CORP = `corp/${OPUS}`;
  const CORP = { subagents: { defaultProvider: "corp" } };

  for (const { words, input, rows, user } of [
    { words: "a call with a full id", input: { ...REVIEW, model: `${OPUS}[1m]` }, user: CORP },
    { words: "a call with a word", input: { ...REVIEW, model: "opus" }, user: CORP },
    {
      words: "an override with a word and a provider",
      rows: [NO_MODEL_ROW],
      user: {
        subagents: {
          agentOverrides: { "demo:reviewer": { model: "opus", defaultProvider: "corp" } },
        },
      },
    },
    {
      words: "a word as the default model",
      rows: [NO_MODEL_ROW],
      user: { subagents: { defaultModel: "opus", defaultProvider: "corp" } },
    },
    { words: "a file with a full id", rows: [reviewerRow(OPUS)], user: CORP },
    { words: "a file with a word", rows: [reviewerRow("opus")], user: CORP },
    {
      words: "a setting in another letter case",
      rows: [reviewerRow("opus")],
      user: { subagents: { defaultProvider: " Corp " } },
    },
  ]) {
    test(`D-CPL4-04: ${words} gives the model of that provider`, async (t) => {
      // act
      const starts = await startsOf(t, input ?? REVIEW, {
        ...TWO_PROVIDERS,
        rows: rows ?? [],
        user,
      });

      // assert
      assert.deepStrictEqual(
        starts.map(({ model, fallback }) => ({ model, fallback })),
        [{ model: ON_CORP, fallback: undefined }],
      );
    });
  }

  for (const { words, input, subagents } of [
    {
      words: "a call",
      input: { ...REVIEW, model: OPUS },
      subagents: { defaultProvider: "corp" },
    },
    {
      words: "an override",
      input: REVIEW,
      subagents: { agentOverrides: { "demo:reviewer": { model: OPUS, defaultProvider: "corp" } } },
    },
    {
      words: "the default model",
      input: REVIEW,
      subagents: { defaultModel: OPUS, defaultProvider: "corp" },
    },
  ]) {
    test(`D-CPL4-04: an id of that provider in ${words} is left to pi-subagents`, async (t) => {
      // act
      const starts = await startsOf(t, input, {
        ...TWO_PROVIDERS,
        rows: [NO_MODEL_ROW],
        user: { subagents },
      });

      // assert
      assert.deepStrictEqual(starts, []);
    });
  }

  test("D-CPL4-04: a provider without a Claude model leaves the choice to the conversation's provider", async (t) => {
    // act
    const starts = await startsOf(t, REVIEW, {
      ...TWO_PROVIDERS,
      model: modelOf("corp", "chat"),
      rows: [reviewerRow("opus")],
      user: { subagents: { defaultProvider: "openai" } },
    });

    // assert
    assert.deepStrictEqual(
      starts.map(({ model }) => model),
      [ON_CORP],
    );
  });
});

describe("the variable CLAUDE_CODE_SUBAGENT_MODEL", () => {
  for (const { words, variable, model } of [
    { words: "a word", variable: "haiku", model: ON_HAIKU },
    { words: "a full id", variable: " claude-haiku-5-5 ", model: ON_HAIKU },
  ]) {
    test(`D-CPL4-04: with ${words} in the variable, an agent without a model gets ${model}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, { rows: [NO_MODEL_ROW], variable });

      // assert
      assert.deepStrictEqual(
        starts.map((start) => start.model),
        [model],
      );
    });
  }

  for (const { words, input, seed, models = [] } of [
    { words: "an agent with inherit", seed: { rows: [INHERIT_ROW] } },
    {
      words: "an agent with an unusable value",
      seed: { rows: [UNUSABLE_ROW] },
      models: ["inherit"],
    },
    {
      words: "an agent with a model",
      seed: { rows: [reviewerRow("faux/scripted")] },
      models: ["faux/scripted"],
    },
    { words: "an agent that no plugin installed", seed: {} },
    {
      words: "a call with a model",
      input: { ...REVIEW, model: "faux/scripted" },
      seed: { rows: [NO_MODEL_ROW] },
    },
    {
      words: "a call with an empty model",
      input: { ...REVIEW, model: "" },
      seed: { rows: [NO_MODEL_ROW] },
    },
    {
      words: "a task under a call with a model",
      input: { model: "faux/scripted", tasks: [REVIEW] },
      seed: { rows: [NO_MODEL_ROW] },
    },
    {
      words: "an override of the agent",
      seed: {
        rows: [NO_MODEL_ROW],
        user: { subagents: { agentOverrides: { "demo:reviewer": { model: "faux/scripted" } } } },
      },
    },
    {
      words: "an override of the agent for the provider",
      seed: {
        rows: [NO_MODEL_ROW],
        user: {
          subagents: {
            agentOverridesByProvider: { faux: { "demo:reviewer": { model: "faux/scripted" } } },
          },
        },
      },
    },
    {
      words: "an override with false",
      seed: {
        rows: [NO_MODEL_ROW],
        user: { subagents: { agentOverrides: { "demo:reviewer": { model: false } } } },
      },
    },
  ] satisfies readonly {
    words: string;
    input?: Record<string, unknown>;
    seed: StartSeed;
    models?: readonly string[];
  }[]) {
    test(`D-CPL4-04: the variable does not decide for ${words}`, async (t) => {
      // act
      const starts = await startsOf(t, input ?? REVIEW, { ...seed, variable: "haiku" });

      // assert
      assert.deepStrictEqual(
        starts.map(({ model }) => model),
        models,
      );
    });
  }

  test("D-CPL4-04: the variable wins over the user's subagents.defaultModel", async (t) => {
    // act
    const starts = await startsOf(t, REVIEW, {
      rows: [NO_MODEL_ROW],
      user: { subagents: { defaultModel: "faux/scripted" } },
      variable: "haiku",
    });

    // assert
    assert.deepStrictEqual(
      starts.map(({ model }) => model),
      [ON_HAIKU],
    );
  });

  test("D-CPL4-04: each entry of a call says where it stands, what it asked for, and how its agent is called", async (t) => {
    // arrange
    const step = { ...REVIEW, agent: GENERATED };
    const input = {
      tasks: [{ agent: "scout", task: TASK }, REVIEW],
      options: { chain: [{ parallel: [step] }] },
    };

    // act
    const starts = await startsOf(t, input, { rows: [NO_MODEL_ROW], variable: "haiku" });

    // assert
    const shared = { asked: undefined, model: ON_HAIKU, fallback: undefined };
    assert.deepStrictEqual(starts, [
      {
        ...shared,
        fields: REVIEW,
        index: 2,
        agents: ["demo:reviewer", "demo:reviewer", GENERATED],
      },
      { ...shared, fields: step, index: 4, agents: [GENERATED, "demo:reviewer", GENERATED] },
    ]);
  });

  for (const { words, seed, start } of [
    {
      words: "a value that pi does not know",
      seed: { variable: "openai/gpt-5" },
      start: { model: "inherit", fallback: { ...UNKNOWN, source: "variable" } },
    },
    {
      words: "a model without a key",
      seed: { variable: "opus" },
      start: { model: "inherit", fallback: { ...OPUS_FALLBACK, source: "variable" } },
    },
    {
      words: "a list that leaves out the model",
      seed: { variable: "haiku", user: scopeOf({ allow: ["faux/scripted"] }) },
      start: {
        model: "inherit",
        fallback: {
          agent: "demo:reviewer",
          written: "haiku",
          reason: "scope",
          source: "variable",
        },
      },
    },
    {
      words: "a session without a model",
      seed: { variable: "opus", model: undefined },
      start: { model: "inherit", fallback: undefined },
    },
  ] satisfies readonly {
    words: string;
    seed: StartSeed;
    start: Pick<AgentModelStart, "model" | "fallback">;
  }[]) {
    test(`D-CPL4-04: ${words} gives the start the model ${start.model}`, async (t) => {
      // act
      const starts = await startsOf(t, REVIEW, { ...seed, rows: [NO_MODEL_ROW] });

      // assert
      assert.deepStrictEqual(
        starts.map(({ model, fallback }) => ({ model, fallback })),
        [start],
      );
    });
  }
});

describe("forkAgentModel", () => {
  const settings = () => ({ user: undefined });

  for (const { words, model, expected } of [
    { words: "no file", model: undefined, expected: undefined },
    { words: "no model", model: { kind: "none" }, expected: undefined },
    { words: "an empty model", model: { kind: "session" }, expected: "faux/scripted" },
    {
      words: "a Claude family",
      model: { kind: "value", value: "haiku" },
      expected: "faux/claude-haiku-5-5",
    },
  ] satisfies readonly {
    words: string;
    model: AgentFileModel | undefined;
    expected: string | undefined;
  }[]) {
    test(`D-CPL4-05: a fork of an agent with ${words} names ${expected ?? "no model"}`, () => {
      // act
      const answer = forkAgentModel("demo:reviewer", { model }, contextOf(), settings);

      // assert
      assert.deepStrictEqual(answer, { model: expected, fallback: undefined });
    });
  }

  test("D-CPL4-05: a fork whose value is unknown names the session's model and falls back", () => {
    // act
    const answer = forkAgentModel(
      "demo:reviewer",
      { model: { kind: "value", value: "openai/gpt-5" } },
      contextOf(),
      settings,
    );

    // assert
    assert.deepStrictEqual(answer, { model: "faux/scripted", fallback: UNKNOWN });
  });

  test("D-CPL4-04: a fork runs on the provider that the user's settings prefer for all agents", () => {
    // arrange
    const subagents = {
      defaultProvider: "corp",
      agentOverrides: { "demo:reviewer": { defaultProvider: "faux" } },
    };

    // act
    const answer = forkAgentModel(
      "demo:reviewer",
      { model: { kind: "value", value: "haiku" } },
      contextOf({ available: [SCRIPTED, HAIKU, modelOf("corp", "claude-haiku-5-5")] }),
      () => ({ user: { subagents } }),
    );

    // assert
    assert.deepStrictEqual(answer, { model: "corp/claude-haiku-5-5", fallback: undefined });
  });

  test("D-CPL4-04: a fork that a strict list leaves without a model asks for the session's", () => {
    // arrange
    const modelScope = { enforce: true, strict: true, allow: ["other/*"] };

    // act
    const answer = forkAgentModel(
      "demo:reviewer",
      { model: { kind: "session" } },
      contextOf(),
      () => ({
        user: { subagents: { modelScope } },
      }),
    );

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
    const answer = forkAgentModel(
      "demo:reviewer",
      { model: { kind: "session" } },
      contextOf({ cwd }),
    );

    // assert
    assert.deepStrictEqual(answer, { model: undefined, fallback: undefined });
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /the model of a fork is not known/);
  });
});

describe("the variable for a fork", () => {
  for (const { words, variable, seed, user, expected } of [
    {
      words: "a word gives its model",
      variable: "haiku",
      expected: { model: ON_HAIKU, fallback: undefined },
    },
    {
      words: "a value that pi does not know gives the session's model",
      variable: "openai/gpt-5",
      expected: { model: "faux/scripted", fallback: { ...UNKNOWN, source: "variable" } },
    },
    {
      words: "the user's list for all agents leaves the model out",
      variable: "haiku",
      user: scopeOf({ allow: ["faux/scripted"] }),
      expected: {
        model: "faux/scripted",
        fallback: { agent: "demo:reviewer", written: "haiku", reason: "scope", source: "variable" },
      },
    },
    {
      words: "a session without a model asks for the session's",
      variable: "opus",
      seed: { model: undefined },
      expected: { model: "inherit", fallback: undefined },
    },
  ] satisfies readonly {
    words: string;
    variable: string;
    seed?: ContextSeed;
    user?: unknown;
    expected: object;
  }[]) {
    test(`D-CPL4-04: ${words}`, () => {
      // act
      const answer = forkAgentModel(
        "demo:reviewer",
        { model: { kind: "none" }, variable },
        contextOf(seed),
        () => ({
          user,
        }),
      );

      // assert
      assert.deepStrictEqual(answer, expected);
    });
  }
});

describe("subagentModelVariable", () => {
  for (const { words, value, expected } of [
    { words: "a word", value: " haiku ", expected: "haiku" },
    { words: "no value", value: undefined, expected: undefined },
    { words: "only spaces", value: "  ", expected: undefined },
    { words: "inherit", value: " Inherit ", expected: undefined },
  ]) {
    test(`D-CPL4-04: ${words} in the variable reads as ${String(expected)}`, () => {
      // act
      const variable = subagentModelVariable({ [SUBAGENT_MODEL_VARIABLE]: value });

      // assert
      assert.strictEqual(variable, expected);
    });
  }
});

describe("agentGatewayRefusal", () => {
  const denied = { deniedMcpServers: "plugin_demo_other_,plugin_demo_stub_" };
  const blocked = { block: true, reason: "Error: No such tool available: echo" };
  for (const { words, toolName, frontmatter, input, expected } of [
    {
      words: "blocks a malformed tool name",
      toolName: "mcp",
      frontmatter: denied,
      input: { tool: {} },
      expected: { block: true, reason: "Error: No such tool available: mcp" },
    },
    {
      words: "refuses a call that names a denied server",
      toolName: "mcp",
      frontmatter: denied,
      input: { tool: "echo", server: "plugin_demo_stub_" },
      expected: blocked,
    },
    {
      words: "refuses a call that names no server",
      toolName: "mcp",
      frontmatter: denied,
      input: { tool: "echo" },
      expected: blocked,
    },
    {
      words: "refuses a call whose server is blank",
      toolName: "mcp",
      frontmatter: denied,
      input: { tool: "echo", server: "" },
      expected: blocked,
    },
    {
      words: "allows another server",
      toolName: "mcp",
      frontmatter: denied,
      input: { tool: "echo", server: "plugin_demo_allowed_" },
      expected: undefined,
    },
    {
      words: "allows a server when the agent denies none",
      toolName: "mcp",
      frontmatter: {},
      input: { tool: "echo", server: "plugin_demo_stub_" },
      expected: undefined,
    },
    {
      words: "ignores a call of another tool",
      toolName: "read",
      frontmatter: denied,
      input: { tool: "echo" },
      expected: undefined,
    },
    {
      words: "lets the adapter list its servers",
      toolName: "mcp",
      frontmatter: denied,
      input: { action: "list" },
      expected: undefined,
    },
    {
      words: "lets the adapter cancel a task",
      toolName: "mcp",
      frontmatter: denied,
      input: { cancelTask: "123" },
      expected: undefined,
    },
    {
      words: "lets the adapter search for tools",
      toolName: "mcp",
      frontmatter: denied,
      input: { search: "echo" },
      expected: undefined,
    },
  ]) {
    test(words, () => {
      // arrange
      const event = { toolName, input };

      // act
      const refusal = agentGatewayRefusal(frontmatter, event);

      // assert
      assert.deepStrictEqual(refusal, expected);
    });
  }
});

for (const [agent, asyncMode, bind] of [
  ["demo:reviewer", undefined, true],
  ["demo:reviewer", true, true],
  ["demo:reviewer", false, false],
  ["external-cli", undefined, false],
  ["external-cli", true, false],
  ["external-job", undefined, false],
  ["external-job", true, false],
  ["unknown", true, false],
] as const) {
  test(`the final agent handler checks the selected runner for ${agent}, async ${String(asyncMode)}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-start-");
    await installAgents("user", cwd, [NO_MODEL_ROW]);
    const folder = locationsFor("user", cwd).agentsDir;
    for (const [name, runner] of [
      ["external-cli", { type: "external-cli", command: "run" }],
      ["external-job", { type: "external-job", provider: "jobs" }],
    ] as const) {
      await writeFile(
        path.join(folder, name + ".md"),
        `---\nname: ${name}\ndescription: External\nrunner: ${JSON.stringify(runner)}\n---\nRun.\n`,
      );
    }

    const reader = createAgentStarts(PI, { tools: toolsThat(true) });
    const options = { timeoutMs: 3000 };
    const input = { ...REVIEW, options, ...(asyncMode === undefined ? {} : { async: asyncMode }) };
    requestAgentBinding(input);
    input.agent = agent;

    // act
    await reader.read({ toolName: "subagent", input }, contextOf({ cwd }));

    // assert
    assert.strictEqual(launchAgentId(input) !== undefined, bind);
    if (!bind) {
      assert.strictEqual(input.options, options);
      assert.deepStrictEqual(input.options, { timeoutMs: 3000 });
    }
  });
}
