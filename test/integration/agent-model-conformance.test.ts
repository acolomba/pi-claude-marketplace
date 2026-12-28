// test/integration/agent-model-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents. The extension writes the
// real model of an agent into each call that starts it, and the file of the
// agent names none (D-CPL-08). Only the installed pi-subagents shows which
// model a child then runs on, so these cases start real children and compare
// the model of every request that each child sent to a scripted provider.

import assert from "node:assert/strict";
import test from "node:test";

import {
  FIXTURE_TIMEOUT_MS,
  realStarts,
  runRealSubagentChild,
} from "../../features/lib/real-subagent-child.ts";

import type {
  RealChildAgent,
  RealChildObservation,
  RealStart,
  RealStartsOptions,
  ScriptedToolCall,
} from "../../features/lib/real-subagent-child.ts";

const { forkMarker, taskMarker, taskText } = realStarts;

const PLUGIN = "demo";

/** An agent whose child runs in the foreground and makes one tool call. */
function foregroundAgent(name: string, model: string): RealChildAgent {
  return {
    name,
    frontmatter: [
      ["model", model],
      ["tools", "Bash"],
    ],
    body: "Run the tools the task names.",
    calls: [{ tool: "bash", arguments: { command: "echo from-child" } }],
  };
}

/** The model of each request that the child of `agent` sent, in order. */
function modelsAsked(run: RealChildObservation, agent: string): readonly (string | undefined)[] {
  return run.requests
    .filter(({ marker }) => marker === taskMarker(`${PLUGIN}:${agent}`))
    .map(({ model }) => model);
}

test(
  "D-CPL-08: a child in the foreground runs on the model that its agent's value selects",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const run = await runRealSubagentChild({
      mcpProfile: "builtin",
      piPath: process.env.PATH ?? "",
      asyncByDefault: false,
      models: ["claude-opus-4-8", "claude-opus-5-5"],
      agents: [foregroundAgent("newest", "opus"), foregroundAgent("missing", "fable")],
    });

    // assert
    assert.deepStrictEqual(
      { opus: modelsAsked(run, "newest"), fable: modelsAsked(run, "missing") },
      { opus: ["claude-opus-5-5", "claude-opus-5-5"], fable: ["scripted", "scripted"] },
    );
  },
);

test(
  "D-CPL4-03: a child of the family of its session's model runs on the session's model",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const run = await runRealSubagentChild({
      mcpProfile: "builtin",
      piPath: process.env.PATH ?? "",
      asyncByDefault: false,
      models: ["claude-opus-4-8", "claude-opus-5-5"],
      mainModel: "claude-opus-4-8",
      agents: [foregroundAgent("follower", "opus")],
    });

    // assert
    assert.deepStrictEqual(modelsAsked(run, "follower"), ["claude-opus-4-8", "claude-opus-4-8"]);
  },
);

const OPUS_4_8 = `${realStarts.provider}/claude-opus-4-8`;
const OPUS_5_5 = `${realStarts.provider}/claude-opus-5-5`;
const SONNET_5 = `${realStarts.provider}/claude-sonnet-5`;
const HAIKU = `${realStarts.provider}/claude-haiku-5-5`;
const SECOND_HAIKU = `${realStarts.secondProvider}/claude-haiku-5-5`;

const BASH: ScriptedToolCall = { tool: "bash", arguments: { command: "echo from-child" } };

/** An agent whose plugin file holds the model `model`. */
function modelAgent(name: string, model: string | undefined): RealChildAgent {
  return {
    name,
    frontmatter: [...(model === undefined ? [] : [["model", model] as const]), ["tools", "Bash"]],
    body: "Run the tools the task names.",
    calls: [],
  };
}

/** The agents of the table. */
const AGENTS: readonly RealChildAgent[] = [
  modelAgent("opus", "opus"),
  modelAgent("pinned", "claude-opus-5-5"),
  modelAgent("older", "claude-sonnet-5-5"),
  modelAgent("exact", `${realStarts.provider}/helper:free`),
  modelAgent("haiku", "haiku"),
  modelAgent("plain", undefined),
  {
    ...modelAgent("parent", undefined),
    frontmatter: [
      ["model", "claude-haiku-5-5"],
      ["tools", "Bash, Agent"],
    ],
  },
];

/** An agent file of the user's own that names `model`, with the further `lines` in its frontmatter. */
function userAgent(
  name: string,
  model: string,
  more: readonly string[] = [],
): readonly [string, string] {
  const lines = [
    `name: ${name}`,
    "description: The user's own.",
    `model: ${model}`,
    "tools: bash",
    ...more,
  ];
  return [name, `---\n${lines.join("\n")}\n---\nRun the tools the task names.\n`];
}

/** The options that the cases with several starts share. */
const TABLE: Omit<RealStartsOptions, "starts" | "agents"> = {
  mcpProfile: "builtin",
  piPath: process.env.PATH ?? "",
  models: [
    "claude-opus-4-8",
    "claude-opus-5-5",
    "claude-sonnet-5",
    "claude-haiku-5-5",
    "helper:free",
  ],
  secondProviderModels: ["claude-haiku-5-5"],
  mainModel: "claude-opus-4-8",
  userAgents: [userAgent("own", SECOND_HAIKU), userAgent("bare", "claude-haiku-5-5")],
};

/**
 * The `subagent` call that starts `agent` with the task `task`. pi-subagents
 * runs a child in the background unless its start says `async: false`, so the
 * call says it, and `members` can replace it.
 */
function launch(
  agent: string,
  task: string,
  members: Readonly<Record<string, unknown>> = {},
): ScriptedToolCall {
  return {
    tool: "subagent",
    arguments: { agent, task: taskText(task), async: false, ...members },
  };
}

/** A start of one child by the main model, whose task is `task`. */
function oneCall(
  agent: string,
  task: string,
  members: Readonly<Record<string, unknown>> = {},
): RealStart {
  return {
    calls: [launch(agent, task, members)],
    children: { [taskMarker(task)]: [BASH] },
  };
}

/** A workflow of pi-subagents. Its first child runs in Pi's own process, and its second one does not. */
function workflow(name: string, members: Readonly<Record<string, unknown>>): RealStart {
  const inProcess = { agent: "demo:opus", task: taskText(`${name}-opus`), async: false };
  const runner = { agent: "demo:haiku", task: taskText(`${name}-haiku`) };
  const script =
    `await runs.run("one", ${JSON.stringify(inProcess)});` +
    `return await runs.run("two", ${JSON.stringify(runner)});`;
  return {
    calls: [{ tool: "subagent_workflow", arguments: { script, ...members } }],
    children: {
      [taskMarker(`${name}-opus`)]: [BASH],
      [taskMarker(`${name}-haiku`)]: [BASH],
    },
  };
}

function forkSkill(name: string, agent: string, lines: readonly string[] = []): string {
  return [
    "---",
    `name: ${name}`,
    "description: Runs a tool in a child.",
    "context: fork",
    `agent: ${agent}`,
    ...lines,
    "---",
    "",
    "Run the tools.",
  ].join("\n");
}

/** A child that starts three agents in turn. */
function nestedStarts(name: string, members: Readonly<Record<string, unknown>>): RealStart {
  const tasks = ["plugin", "plain", "own"].map((child) => `${name}-${child}`);
  const [plugin = "", plain = "", own = ""] = tasks;
  return {
    calls: [launch("demo:parent", name, members)],
    children: {
      [taskMarker(name)]: [
        launch("demo:haiku", plugin),
        launch("demo:plain", plain),
        launch("own", own),
      ],
      ...Object.fromEntries(tasks.map((task) => [taskMarker(task), [BASH]])),
    },
  };
}

type StartModels = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;

/** Makes the starts of `options`, and returns the models that their children asked, each named once, by the child's marker. */
async function modelsOfStarts(options: RealStartsOptions): Promise<StartModels> {
  const observed = await realStarts.run(options);
  return Object.fromEntries(
    Object.entries(observed).map(([name, { models }]) => [
      name,
      Object.fromEntries(
        Object.entries(models).map(([marker, asked]) => [marker, [...new Set(asked)]]),
      ),
    ]),
  );
}

test(
  "D-CPL-08: an agent gets the model that its value selects where a tool call or a fork starts it, and not where a workflow or /run starts it",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      forkSkills: [
        { name: "beside", text: forkSkill("beside", "demo:haiku"), calls: [BASH] },
        {
          name: "waiting",
          text: forkSkill("waiting", "demo:haiku", ["background: false"]),
          calls: [BASH],
        },
      ],
      workflows: [
        [
          "route",
          'export const meta = {name:"route",description:"Runs an agent."};\n\n' +
            `return await agent(${JSON.stringify(taskText("engine"))}, {agentType:"demo:haiku"});\n`,
        ],
      ],
      starts: {
        "one call in the background, while the session is on another family": {
          ...oneCall("demo:opus", "before-switch", { async: true }),
          mainModel: "scripted",
        },
        "one call in the background, after a switch of the session": {
          ...oneCall("demo:opus", "after-switch", { async: true }),
          mainModel: "claude-opus-4-8",
        },
        "one call in the background, a full id": oneCall("demo:pinned", "pinned", { async: true }),
        "one call in the foreground, a full id one step down": oneCall("demo:older", "older"),
        "one call in the foreground, an id with a colon": oneCall("demo:exact", "exact"),
        "one call in the background, an id with a colon": oneCall(
          "demo:exact",
          "exact-background",
          {
            async: true,
          },
        ),
        "one call that names a real model": oneCall("demo:opus", "called", {
          model: "claude-haiku-5-5",
        }),
        "tasks with two agents": {
          calls: [
            {
              tool: "subagent",
              arguments: {
                tasks: [
                  { agent: "demo:opus", task: taskText("tasks-opus") },
                  { agent: "demo:haiku", task: taskText("tasks-haiku") },
                ],
                async: false,
              },
            },
          ],
          children: {
            [taskMarker("tasks-opus")]: [BASH],
            [taskMarker("tasks-haiku")]: [BASH],
          },
        },
        "subagent_workflow in the foreground": workflow("front", { async: false }),
        "subagent_workflow in the background": workflow("back", { async: true }),
        "a step of the workflow engine": {
          typed: "/demo:route",
          children: { [taskMarker("engine")]: [] },
        },
        "a background fork, over the event bus": {
          typed: "/skill:demo-beside",
          children: { [forkMarker("beside")]: [BASH] },
        },
        "a waiting fork": {
          typed: "/skill:demo-waiting",
          children: { [forkMarker("waiting")]: [BASH] },
        },
        "/run, typed": {
          typed: `/run demo:haiku ${taskText("run")}`,
          children: { [taskMarker("run")]: [BASH] },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "one call in the background, while the session is on another family": {
        [taskMarker("before-switch")]: [OPUS_5_5],
      },
      "one call in the background, after a switch of the session": {
        [taskMarker("after-switch")]: [OPUS_4_8],
      },
      "one call in the background, a full id": { [taskMarker("pinned")]: [OPUS_5_5] },
      "one call in the foreground, a full id one step down": { [taskMarker("older")]: [SONNET_5] },
      "one call in the foreground, an id with a colon": {
        [taskMarker("exact")]: [`${realStarts.provider}/helper:free`],
      },
      "one call in the background, an id with a colon": {
        [taskMarker("exact-background")]: [`${realStarts.provider}/helper:free`],
      },
      "one call that names a real model": { [taskMarker("called")]: [HAIKU] },
      "tasks with two agents": {
        [taskMarker("tasks-opus")]: [OPUS_4_8],
        [taskMarker("tasks-haiku")]: [HAIKU],
      },
      "subagent_workflow in the foreground": {
        [taskMarker("front-opus")]: [OPUS_4_8],
        [taskMarker("front-haiku")]: [OPUS_4_8],
      },
      "subagent_workflow in the background": {
        [taskMarker("back-opus")]: [OPUS_4_8],
        [taskMarker("back-haiku")]: [OPUS_4_8],
      },
      // An engine step without a model runs on Pi's default model.
      "a step of the workflow engine": {
        [taskMarker("engine")]: [`${realStarts.provider}/scripted`],
      },
      "a background fork, over the event bus": { [forkMarker("beside")]: [HAIKU] },
      "a waiting fork": { [forkMarker("waiting")]: [HAIKU] },
      "/run, typed": { [taskMarker("run")]: [OPUS_4_8] },
    });
  },
);

/** The model of each child of a start whose name is `name`, by {@link nestedStarts}. */
function nestedModels(name: string): Readonly<Record<string, readonly string[]>> {
  return {
    [taskMarker(name)]: [HAIKU],
    [taskMarker(`${name}-plugin`)]: [HAIKU],
    [taskMarker(`${name}-plain`)]: [HAIKU],
    [taskMarker(`${name}-own`)]: [SECOND_HAIKU],
  };
}

test(
  "D-CPL-08: an agent that a subagent starts gets the model that its value selects",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "from a child in the foreground": nestedStarts("front", {}),
        "from a child in the background": nestedStarts("back", { async: true }),
        "in the background, of the family of a child in the foreground": {
          calls: [launch("demo:parent", "keeper", { model: "claude-opus-5-5" })],
          children: {
            [taskMarker("keeper")]: [launch("demo:opus", "kept", { async: true })],
            [taskMarker("kept")]: [BASH],
          },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "from a child in the foreground": nestedModels("front"),
      "from a child in the background": nestedModels("back"),
      "in the background, of the family of a child in the foreground": {
        [taskMarker("keeper")]: [OPUS_5_5],
        [taskMarker("kept")]: [OPUS_5_5],
      },
    });
  },
);

/** A child of `name` on Opus 5.5 that starts an agent without a model. */
function opusStartsPlain(name: string, members: Readonly<Record<string, unknown>>): RealStart {
  return {
    calls: [launch("demo:parent", name, { model: "claude-opus-5-5", ...members })],
    children: {
      [taskMarker(name)]: [launch("demo:plain", `${name}-plain`)],
      [taskMarker(`${name}-plain`)]: [BASH],
    },
  };
}

test(
  "D-CPL4-04: CLAUDE_CODE_SUBAGENT_MODEL gives an agent without a model its model where a tool call starts it, also in a child",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      variables: { CLAUDE_CODE_SUBAGENT_MODEL: "haiku" },
      starts: {
        "from the session": oneCall("demo:plain", "main-plain"),
        "from a child in the foreground": opusStartsPlain("front", {}),
        "from a child in the background": opusStartsPlain("back", { async: true }),
        "/run, typed": {
          typed: `/run demo:plain ${taskText("run-plain")}`,
          children: { [taskMarker("run-plain")]: [BASH] },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "from the session": { [taskMarker("main-plain")]: [HAIKU] },
      "from a child in the foreground": {
        [taskMarker("front")]: [OPUS_5_5],
        [taskMarker("front-plain")]: [HAIKU],
      },
      "from a child in the background": {
        [taskMarker("back")]: [OPUS_5_5],
        [taskMarker("back-plain")]: [HAIKU],
      },
      "/run, typed": { [taskMarker("run-plain")]: [OPUS_4_8] },
    });
  },
);

test(
  "D-CPL-08: a subagent counts for pi-subagents as a session of the provider of its real model",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // arrange
    const subagentSettings = {
      agentOverridesByProvider: {
        [realStarts.provider]: { "demo:plain": { model: SONNET_5 } },
      },
    };

    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "the session starts an agent with a bare id": oneCall("bare", "main-bare"),
        "the session starts an agent with an override": {
          ...oneCall("demo:plain", "main-override"),
          subagentSettings,
        },
        "the subagent starts both": {
          calls: [launch("demo:parent", "nested")],
          children: {
            [taskMarker("nested")]: [
              launch("bare", "nested-bare"),
              launch("demo:plain", "nested-override"),
            ],
            [taskMarker("nested-bare")]: [BASH],
            [taskMarker("nested-override")]: [BASH],
          },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "the session starts an agent with a bare id": { [taskMarker("main-bare")]: [HAIKU] },
      "the session starts an agent with an override": { [taskMarker("main-override")]: [SONNET_5] },
      "the subagent starts both": {
        [taskMarker("nested")]: [HAIKU],
        [taskMarker("nested-bare")]: [HAIKU],
        [taskMarker("nested-override")]: [SONNET_5],
      },
    });
  },
);

test(
  "D-CPL4-04: an agent runs on the provider that the user's subagents.defaultProvider prefers, as pi-subagents runs the user's own",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // arrange
    const defaultProvider = realStarts.secondProvider;

    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      forkSkills: [
        {
          name: "waiting",
          text: forkSkill("waiting", "demo:haiku", ["background: false"]),
          calls: [BASH],
        },
      ],
      starts: {
        "the user's own agent with a bare id": {
          ...oneCall("bare", "prefer-bare"),
          subagentSettings: { defaultProvider },
        },
        "a file with a word": oneCall("demo:haiku", "prefer-file"),
        "a call with a bare id": oneCall("demo:plain", "prefer-call", {
          model: "claude-haiku-5-5",
        }),
        "a file with a full id whose family only the session's provider offers": oneCall(
          "demo:older",
          "prefer-lacks",
        ),
        "a waiting fork": {
          typed: "/skill:demo-waiting",
          children: { [forkMarker("waiting")]: [BASH] },
        },
        "the user's own agent with an override of false": {
          ...oneCall("bare", "false-bare"),
          subagentSettings: {
            defaultProvider,
            agentOverrides: {
              bare: { defaultProvider: false },
              "demo:haiku": { defaultProvider: false },
            },
          },
        },
        "a file with a word and an override of false": oneCall("demo:haiku", "false-file"),
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "the user's own agent with a bare id": { [taskMarker("prefer-bare")]: [SECOND_HAIKU] },
      "a file with a word": { [taskMarker("prefer-file")]: [SECOND_HAIKU] },
      "a call with a bare id": { [taskMarker("prefer-call")]: [SECOND_HAIKU] },
      "a file with a full id whose family only the session's provider offers": {
        [taskMarker("prefer-lacks")]: [SONNET_5],
      },
      "a waiting fork": { [forkMarker("waiting")]: [SECOND_HAIKU] },
      "the user's own agent with an override of false": { [taskMarker("false-bare")]: [HAIKU] },
      "a file with a word and an override of false": { [taskMarker("false-file")]: [HAIKU] },
    });
  },
);

test(
  "D-CPL-08: each step of options.chain runs on the model that its agent's value selects",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      workflowScripts: false,
      starts: {
        "options.chain with two agents": {
          calls: [
            {
              tool: "subagent",
              arguments: {
                options: {
                  chain: [
                    { agent: "demo:opus", task: taskText("chain-opus") },
                    { agent: "demo:haiku", task: taskText("chain-haiku") },
                  ],
                },
                async: false,
              },
            },
          ],
          children: {
            [taskMarker("chain-opus")]: [BASH],
            [taskMarker("chain-haiku")]: [BASH],
          },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "options.chain with two agents": {
        [taskMarker("chain-opus")]: [OPUS_4_8],
        [taskMarker("chain-haiku")]: [HAIKU],
      },
    });
  },
);

test(
  "D-CPL-08: a child in the background that does not load this extension runs on the model that its agent's value selects",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      onlyMainLoadsExtension: true,
      starts: {
        "one call in the background": oneCall("demo:haiku", "alone", { async: true }),
        "one call in the background, a full id": oneCall("demo:pinned", "alone-pinned", {
          async: true,
        }),
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "one call in the background": { [taskMarker("alone")]: [HAIKU] },
      "one call in the background, a full id": { [taskMarker("alone-pinned")]: [OPUS_5_5] },
    });
  },
);

test(
  "D-CPL4-04: the subagents.modelScope of the project replaces the user's",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "a project's list without enforce": {
          ...oneCall("demo:pinned", "project-pinned"),
          subagentSettings: { modelScope: { enforce: true, allow: [HAIKU] } },
          projectSubagentSettings: { modelScope: { allow: [OPUS_4_8] } },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "a project's list without enforce": { [taskMarker("project-pinned")]: [OPUS_5_5] },
    });
  },
);

test(
  "T-04-34: a call starts an agent on the model that the user's subagents.modelScope allows",
  { timeout: 3 * FIXTURE_TIMEOUT_MS },
  async () => {
    // arrange
    const allow = [OPUS_4_8, HAIKU];
    const strict = { modelScope: { enforce: true, strict: true, allow } };
    const warned = { modelScope: { enforce: true, allow } };
    const own = { enforce: true, agents: { "demo:haiku": { allow: [OPUS_4_8] } } };

    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "strict, a file, in the foreground": {
          ...oneCall("demo:haiku", "real-front"),
          subagentSettings: strict,
        },
        "strict, a file, in the background": oneCall("demo:haiku", "real-back", { async: true }),
        "strict, a file, in tasks": {
          calls: [
            {
              tool: "subagent",
              arguments: {
                tasks: [{ agent: "demo:haiku", task: taskText("real-tasks") }],
                async: false,
              },
            },
          ],
          children: { [taskMarker("real-tasks")]: [BASH] },
        },
        "strict, a file with a model outside": oneCall("demo:older", "real-older"),
        "strict, a call": oneCall("demo:plain", "real-called", { model: "haiku" }),
        "strict, a child in the foreground": {
          calls: [launch("demo:parent", "real-parent")],
          children: {
            [taskMarker("real-parent")]: [launch("demo:haiku", "real-nested")],
            [taskMarker("real-nested")]: [BASH],
          },
        },
        "strict, a child in the background": {
          calls: [launch("demo:parent", "back-parent", { async: true })],
          children: {
            [taskMarker("back-parent")]: [launch("demo:haiku", "back-nested")],
            [taskMarker("back-nested")]: [BASH],
          },
        },
        "enforce, a call with a model outside": {
          ...oneCall("demo:plain", "real-outside", { model: "sonnet" }),
          subagentSettings: warned,
        },
        "a list of the agent's own": {
          ...oneCall("demo:haiku", "real-own"),
          subagentSettings: { modelScope: own },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "strict, a file, in the foreground": { [taskMarker("real-front")]: [HAIKU] },
      "strict, a file, in the background": { [taskMarker("real-back")]: [HAIKU] },
      "strict, a file, in tasks": { [taskMarker("real-tasks")]: [HAIKU] },
      "strict, a file with a model outside": { [taskMarker("real-older")]: [OPUS_4_8] },
      "strict, a call": { [taskMarker("real-called")]: [HAIKU] },
      "strict, a child in the foreground": {
        [taskMarker("real-parent")]: [HAIKU],
        [taskMarker("real-nested")]: [HAIKU],
      },
      "strict, a child in the background": {
        [taskMarker("back-parent")]: [HAIKU],
        [taskMarker("back-nested")]: [HAIKU],
      },
      "enforce, a call with a model outside": { [taskMarker("real-outside")]: [OPUS_4_8] },
      "a list of the agent's own": { [taskMarker("real-own")]: [OPUS_4_8] },
    });
  },
);
