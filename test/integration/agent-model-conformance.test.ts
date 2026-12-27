// test/integration/agent-model-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents and Pi's virtual models.
// The extension registers one virtual model for each Claude name that an agent
// can hold, in the main Pi and in each child, and the model that a child asks
// for is chosen when it sends its first request (D-CPL4-09). Only the
// installed pi-subagents shows whether a child finds such a model, so these
// cases start real children and compare the model of every request that each
// child sent to a scripted provider.

import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { getBuiltinProviders } from "@earendil-works/pi-ai/providers/all";

import { AGENT_MODEL_PROVIDER } from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";
import {
  FIXTURE_TIMEOUT_MS,
  realStarts,
  runRealSubagentChild,
} from "../../features/lib/real-subagent-child.ts";

import type {
  RealChildAgent,
  RealChildObservation,
  RealStart,
  RealStartObservation,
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

test("D-CPL4-09: Pi's own catalog has no provider with the id of the agent models", () => {
  // act
  const providers: readonly string[] = getBuiltinProviders();

  // assert
  assert.ok(!providers.includes(AGENT_MODEL_PROVIDER));
});

test(
  "D-CPL4-09: a child in the foreground runs on the model that its agent's name selects",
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

/** The agents of the table. A model beside the six words reaches Pi through the index of the install. */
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

/** pi-subagents runs a child in the background unless its start says `async: false`. */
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

/** The `subagent` call that starts `agent` with the task `task`. */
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

/** The models that the children of each start asked, each named once, by the child's marker. */
function askedModels(observed: Readonly<Record<string, RealStartObservation>>): StartModels {
  return Object.fromEntries(
    Object.entries(observed).map(([name, { models }]) => [
      name,
      Object.fromEntries(
        Object.entries(models).map(([marker, asked]) => [marker, [...new Set(asked)]]),
      ),
    ]),
  );
}

/** Makes the starts of `options`, and returns the {@link askedModels} of their children. */
async function modelsOfStarts(options: RealStartsOptions): Promise<StartModels> {
  return askedModels(await realStarts.run(options));
}

test(
  "D-CPL4-09: every way of one Pi to start a subagent gives it the model that its agent's name selects",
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
        [taskMarker("front-haiku")]: [HAIKU],
      },
      "subagent_workflow in the background": {
        [taskMarker("back-opus")]: [OPUS_4_8],
        [taskMarker("back-haiku")]: [HAIKU],
      },
      "a step of the workflow engine": { [taskMarker("engine")]: [HAIKU] },
      "a background fork, over the event bus": { [forkMarker("beside")]: [HAIKU] },
      "a waiting fork": { [forkMarker("waiting")]: [HAIKU] },
      "/run, typed": { [taskMarker("run")]: [HAIKU] },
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
  "D-CPL4-09: an agent that a subagent starts gets the model that its name selects",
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
        "/run in the background, after that child": {
          typed: `/run demo:opus ${taskText("after")} --bg`,
          children: { [taskMarker("after")]: [BASH] },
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
      "/run in the background, after that child": { [taskMarker("after")]: [OPUS_4_8] },
    });
  },
);

/** The refusal of the hook in {@link REFUSE_OPUS_AGENT}. */
const HOOK_REFUSAL = "That agent is not for you.";

/** A hook of the plugin that refuses each call that starts `demo:opus`. */
const REFUSE_OPUS_AGENT: RealStartsOptions["extraHooks"] = [
  ["name", "event", "matcher", "form", "on reentry", "output", "when agent", "matched output"],
  [
    "refuse",
    "PreToolUse",
    "Agent",
    "script",
    "",
    "",
    "demo:opus",
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: HOOK_REFUSAL,
      },
    }),
  ],
];

test(
  "D-CPL4-09: a background agent follows the session again after a hook refused the call of a child that starts an agent",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const observed = await realStarts.run({
      ...TABLE,
      agents: AGENTS,
      extraHooks: REFUSE_OPUS_AGENT,
      starts: {
        "a child whose call a hook refuses": {
          calls: [launch("demo:parent", "refused", { model: "claude-opus-5-5" })],
          children: {
            [taskMarker("refused")]: [launch("demo:opus", "never")],
          },
        },
        "/run in the background, after that child": {
          typed: `/run demo:opus ${taskText("after")} --bg`,
          children: { [taskMarker("after")]: [BASH] },
        },
      },
    });

    // assert
    assert.deepStrictEqual(askedModels(observed), {
      "a child whose call a hook refuses": { [taskMarker("refused")]: [OPUS_5_5] },
      "/run in the background, after that child": { [taskMarker("after")]: [OPUS_4_8] },
    });
    assert.deepStrictEqual(
      observed["a child whose call a hook refuses"]?.childResults.map((result) =>
        result.includes(HOOK_REFUSAL),
      ),
      [true],
    );
  },
);

/** This whole extension, which an agent file can list, so that its child loads it a second time. */
const EXTENSION = fileURLToPath(
  new URL("../../extensions/pi-claude-marketplace/index.ts", import.meta.url),
);

test(
  "D-CPL4-09: a subagent whose file lists this extension leaves the model and the ids to the next background agent of the session",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      userAgents: [userAgent("copy", OPUS_5_5, [`extensions: ${EXTENSION}`])],
      starts: {
        "an agent that lists this extension": oneCall("copy", "copy"),
        "/run in the background, a word, after that agent": {
          typed: `/run demo:opus ${taskText("word")} --bg`,
          children: { [taskMarker("word")]: [BASH] },
        },
        "/run in the background, a full id, after that agent": {
          typed: `/run demo:pinned ${taskText("full-id")} --bg`,
          children: { [taskMarker("full-id")]: [BASH] },
        },
      },
    });

    // assert
    assert.deepStrictEqual(models, {
      "an agent that lists this extension": { [taskMarker("copy")]: [OPUS_5_5] },
      "/run in the background, a word, after that agent": { [taskMarker("word")]: [OPUS_4_8] },
      "/run in the background, a full id, after that agent": {
        [taskMarker("full-id")]: [OPUS_5_5],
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
  "D-CPL4-09: a subagent on one of our models still counts for pi-subagents as a session of the provider claude-plugins",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // arrange
    const subagentSettings = {
      agentOverridesByProvider: {
        [realStarts.provider]: { "demo:plain": { model: SONNET_5 } },
      },
    };

    // act
    const observed = await realStarts.run({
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
            [taskMarker("nested-override")]: [BASH],
          },
        },
      },
    });

    // assert
    assert.deepStrictEqual(askedModels(observed), {
      "the session starts an agent with a bare id": { [taskMarker("main-bare")]: [HAIKU] },
      "the session starts an agent with an override": { [taskMarker("main-override")]: [SONNET_5] },
      "the subagent starts both": {
        [taskMarker("nested")]: [HAIKU],
        [taskMarker("nested-override")]: [HAIKU],
      },
    });
    assert.ok(
      observed["the subagent starts both"]?.childResults.some((result) =>
        result.startsWith(
          "Unknown subagent model 'claude-haiku-5-5' in the active Pi model registry.",
        ),
      ),
    );
  },
);

test(
  "D-CPL4-09: each step of options.chain runs on the model that its agent's name selects",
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
  "D-CPL4-09: a child in the background that does not load this extension runs on the model that its agent's name selects",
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

/** What pi-subagents says when it refuses a model that the setting leaves out. */
const SCOPE_REFUSAL = "is outside the configured subagent model scope (modelScope)";

/** `/run` of `agent` while the user's settings hold `modelScope`. */
function scopedRun(agent: string, task: string, modelScope: object): RealStart {
  return {
    typed: `/run ${agent} ${taskText(task)}`,
    subagentSettings: { modelScope },
    children: { [taskMarker(task)]: [BASH] },
  };
}

test(
  "D-CPL4-09: the subagents.modelScope of the project replaces the user's for our models too",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const models = await modelsOfStarts({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "a project's list without enforce": {
          ...scopedRun("demo:pinned", "project-pinned", { enforce: true, allow: [HAIKU] }),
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
  "T-04-34: a subagent on one of our models stays inside the user's subagents.modelScope",
  { timeout: 2 * FIXTURE_TIMEOUT_MS },
  async () => {
    // arrange
    const allow = [OPUS_4_8, HAIKU];
    const warned = { enforce: true, allow };
    const strict = { enforce: true, strict: true, allow: [...allow, "claude-plugins/*"] };
    const without = { enforce: true, strict: true, allow };

    // act
    const observed = await realStarts.run({
      ...TABLE,
      agents: AGENTS,
      starts: {
        "enforce, an allowed model": scopedRun("demo:haiku", "warned-haiku", warned),
        "enforce, a model outside": scopedRun("demo:older", "warned-older", warned),
        "strict, an allowed model": scopedRun("demo:haiku", "strict-haiku", strict),
        "strict, a model outside": scopedRun("demo:older", "strict-older", strict),
        "strict, without our provider": {
          ...scopedRun("demo:haiku", "without-haiku", without),
          refusal: SCOPE_REFUSAL,
        },
        "strict, without our provider, a model outside": {
          ...scopedRun("demo:older", "without-older", without),
          refusal: SCOPE_REFUSAL,
        },
      },
    });

    // assert
    assert.deepStrictEqual(askedModels(observed), {
      "enforce, an allowed model": { [taskMarker("warned-haiku")]: [HAIKU] },
      "enforce, a model outside": { [taskMarker("warned-older")]: [OPUS_4_8] },
      "strict, an allowed model": { [taskMarker("strict-haiku")]: [HAIKU] },
      "strict, a model outside": { [taskMarker("strict-older")]: [OPUS_4_8] },
      "strict, without our provider": { [taskMarker("without-haiku")]: [] },
      "strict, without our provider, a model outside": { [taskMarker("without-older")]: [] },
    });
    assert.deepStrictEqual(
      Object.entries(observed)
        .filter(([, { records }]) => records.includes(SCOPE_REFUSAL))
        .map(([name]) => name),
      ["strict, without our provider", "strict, without our provider, a model outside"],
    );
  },
);

test(
  "D-CPL4-09: a call starts an agent on the real model that the user's subagents.modelScope allows",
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
