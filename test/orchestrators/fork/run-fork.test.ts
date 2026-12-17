import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  exploreAgent,
  generalPurposeAgent,
} from "../../../extensions/pi-claude-marketplace/domain/fork-agent.ts";
import { createForkRunner } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { createSubagentBusFake } from "../../platform/subagent-bus-fake.ts";

import type { ForkStart } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { SubagentBusFake, SubagentBusFakeOptions } from "../../platform/subagent-bus-fake.ts";
import type { TestContext } from "node:test";

const REQUEST_ID = "1a2b3c4d-5e6f-7081-92a3-b4c5d6e7f809";
const AGENT = "general-purpose-fork-1a2b3c4d";
const IDS = { requestId: REQUEST_ID, ownerRunId: "session-1", nodeId: `fork-${REQUEST_ID}` };

const REGISTER = "pi-subagents:runtime-agent-register:v1";
const REQUEST = "prompt-template:subagent:request";
const STARTED = "prompt-template:subagent:started";
const RESPONSE = "prompt-template:subagent:response";
const CANCEL = "prompt-template:subagent:cancel";

const DONE = { status: "completed", result: { kind: "text", text: "Done." } };

const START: ForkStart = {
  name: "demo-fork",
  task: "Base directory for this skill: /s/d\n\nSummarize.",
  fork: { agent: undefined, waits: true },
  settings: undefined,
  sessionId: "session-1",
  cwd: "/work",
  projectTrusted: true,
  mode: "rpc",
};

// Lets the runner finish resolving a built-in agent, which reads no file.
async function delegationOpened(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

// The name and definition of the one runtime agent registration emitted.
function registeredAgent(bus: SubagentBusFake): { name: unknown; definition: unknown } {
  const registrations = bus.emitted.filter(({ channel }) => channel === REGISTER);
  assert.strictEqual(registrations.length, 1);
  const { name, definition } = registrations[0]?.data as Record<string, unknown>;
  return { name, definition };
}

// The agent of the one delegation request emitted.
function delegatedAgent(bus: SubagentBusFake): unknown {
  const requests = bus.emitted.filter(({ channel }) => channel === REQUEST);
  assert.strictEqual(requests.length, 1);
  return (requests[0]?.data as Record<string, unknown>).agent;
}

function runnerOn(
  options: SubagentBusFakeOptions,
  { env = {}, openLimits = false }: { env?: NodeJS.ProcessEnv; openLimits?: boolean } = {},
): { bus: ReturnType<typeof createSubagentBusFake>; runner: ReturnType<typeof createForkRunner> } {
  const bus = createSubagentBusFake(options);
  const runner = createForkRunner(bus, {
    env,
    createRequestId: () => REQUEST_ID,
    openLimits: () => (openLimits ? ["Bash"] : []),
  });
  return { bus, runner };
}

test("D-RG6-06: a fork inside a pi-subagents child runs inline and emits nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered" }, { env: { PI_SUBAGENT_CHILD: "1" } });

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "child" });
  assert.deepStrictEqual(bus.emitted, []);
});

for (const { label, start, openLimits } of [
  {
    label: "runs in the background lane",
    start: { ...START, fork: { agent: undefined, waits: false } },
    openLimits: false,
  },
  {
    label: "has tool limits",
    start: { ...START, settings: { effort: undefined, limits: ["Bash"] } },
    openLimits: false,
  },
  { label: "starts while a run's limits are open", start: START, openLimits: true },
]) {
  test(`FMRUN-04: a fork that ${label} runs inline with its settings and emits nothing`, async () => {
    // arrange
    const { bus, runner } = runnerOn({ owner: "registered" }, { openLimits });

    // act
    const end = await runner.run(start);

    // assert
    assert.deepStrictEqual(end, { kind: "inline", reason: "pending" });
    assert.deepStrictEqual(bus.emitted, []);
  });
}

test("D-RG6-04: a general-purpose fork with an effort registers the agent at that thinking level", async () => {
  // arrange
  const { bus, runner } = runnerOn({
    owner: "registered",
    answer: "terminal",
    terminal: { status: "completed", result: { kind: "text", text: "Done." } },
  });

  // act
  const end = await runner.run({
    ...START,
    fork: { agent: "general-purpose", waits: true },
    settings: { effort: "high", limits: [] },
  });

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(registeredAgent(bus), {
    name: AGENT,
    definition: { ...generalPurposeAgent(), thinking: "high" },
  });
  assert.strictEqual(bus.disposals(), 1);
});

test("D-RG6-03: a fork that names Explore registers the Explore agent under a fork name of its own", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, fork: { agent: "Explore", waits: true } });

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "Explore-fork-1a2b3c4d",
    definition: exploreAgent(),
  });
  assert.deepStrictEqual(delegatedAgent(bus), "Explore-fork-1a2b3c4d");
});

test("D-RG6-03: a fork that names an unknown agent registers the general-purpose agent", async (t) => {
  // arrange
  captureDebugLog(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, fork: { agent: "nosuch", waits: true } });

  // assert
  assert.deepStrictEqual(registeredAgent(bus), { name: AGENT, definition: generalPurposeAgent() });
});

// A plugin agent `demo:reviewer` in the user scope of a temporary agent
// directory, whose generated file sets the thinking level `low`.
async function reviewerScope(t: TestContext): Promise<string> {
  const environment = await createHermeticEnvironment(t, "fork-run-");
  const root = environment.agentDir;
  const file = path.join(root, "agents", "pi-claude-marketplace-demo-reviewer.md");
  await mkdir(path.join(root, "agents"), { recursive: true });
  await mkdir(path.join(root, "pi-claude-marketplace"), { recursive: true });
  await writeFile(
    path.join(root, "pi-claude-marketplace", "agents-index.json"),
    JSON.stringify({
      schemaVersion: 1,
      agents: [
        {
          plugin: "demo",
          marketplace: "mp",
          sourceAgent: "reviewer",
          generatedName: "pi-claude-marketplace-demo-reviewer",
          sourcePath: "/plugins/demo/agents/reviewer.md",
          targetPath: file,
          sourceHash: "sha256:reviewer",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
          mcpImplementation: "adapter",
          mcpForms: { adapter: { frontmatter: "---\n---\n", warnings: [], droppedTools: [] } },
        },
      ],
    }),
  );
  await writeFile(
    file,
    "---\nname: demo:reviewer\ndescription: Reviews.\nthinking: low\n---\n\nYou review.\n",
  );
  return environment.cwd;
}

const REVIEWER = {
  description: "Reviews.",
  systemPrompt: "You review.",
  systemPromptMode: "replace",
  inheritProjectContext: false,
  inheritSkills: false,
};

test("D-RG6-04: the skill's effort replaces the thinking level of the plugin agent's own file", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({
    ...START,
    cwd,
    fork: { agent: "demo:reviewer", waits: true },
    settings: { effort: "xhigh", limits: [] },
  });

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, thinking: "xhigh" },
  });
});

test("D-RG6-04: a skill with no effort keeps the plugin agent's own thinking level", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, cwd, fork: { agent: "demo:reviewer", waits: true } });

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, thinking: "low" },
  });
});

test("FMRUN-04: a fork with no registration owner runs inline as not loaded", async () => {
  // arrange
  const { bus, runner } = runnerOn({});

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REGISTER],
  );
});

test("R11: a refused registration fails the fork with the reason and delegates nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "refused", refusal: "too many agents" });

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: "too many agents" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REGISTER],
  );
});

test("FMRUN-04: an unanswered delegation runs inline as not loaded and disposes the agent", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered" });

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REGISTER, REQUEST, CANCEL],
  );
  assert.strictEqual(bus.disposals(), 1);
});

test("FMRUN-04 / T-06-04: a fork registers, delegates, waits, and disposes in that order", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });

  // act
  const running = runner.run(START);
  await delegationOpened();
  const disposedWhileRunning = bus.disposals();
  bus.respond(REQUEST_ID, { status: "completed", result: { kind: "text", text: "Done." } });
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(
    [disposedWhileRunning, bus.disposals(), bus.listenerCount("prompt-template:subagent:response")],
    [0, 1, 0],
  );
  const [registration, request] = bus.emitted;
  const { version, name, definition } = registration?.data as Record<string, unknown>;
  assert.deepStrictEqual(
    [registration?.channel, version, name, definition],
    [REGISTER, 1, AGENT, generalPurposeAgent()],
  );
  assert.deepStrictEqual(request, {
    channel: REQUEST,
    data: {
      ...IDS,
      agent: AGENT,
      task: START.task,
      context: "fresh",
      cwd: "/work",
      intercomBridge: { mode: "off" },
      result: { kind: "text" },
    },
  });
});

test("R9: endAll cancels an open delegation and ends its wait as a shutdown", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(START);
  await delegationOpened();

  // act
  runner.endAll();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(bus.emitted.slice(3), [{ channel: CANCEL, data: IDS }]);
  assert.strictEqual(bus.disposals(), 1);
});

test("T-06-02: endAll while the fork's agent resolves ends the fork as a shutdown and sends nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(START);

  // act
  runner.endAll();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("R9: endAll with no open fork sends nothing", () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered" });

  // act
  runner.endAll();

  // assert
  assert.deepStrictEqual(bus.emitted, []);
});

for (const value of ["0", "", "true", undefined]) {
  test(`D-MB-12: PI_SUBAGENT_CHILD of ${JSON.stringify(value)} is no child, so the fork asks pi-subagents`, async () => {
    // arrange
    const env = value === undefined ? {} : { PI_SUBAGENT_CHILD: value };
    const { bus, runner } = runnerOn({}, { env });

    // act
    const end = await runner.run(START);

    // assert
    assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
    assert.deepStrictEqual(
      bus.emitted.map(({ channel }) => channel),
      [REGISTER],
    );
  });
}

test("NFR-2: a registration whose emit throws runs inline as not loaded and disposes the held agent", async (t) => {
  // arrange
  captureDebugLog(t);
  const { bus, runner } = runnerOn({ owner: "registered", throwOn: REGISTER });

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    [bus.emitted.map(({ channel }) => channel), bus.disposals()],
    [[REGISTER], 1],
  );
});

test("NFR-2: a delegation whose emit throws runs inline as not loaded and holds no agent", async (t) => {
  // arrange
  captureDebugLog(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started", throwOn: REQUEST });

  // act
  const end = await runner.run(START);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    [
      bus.emitted.map(({ channel }) => channel),
      bus.disposals(),
      bus.listenerCount(STARTED),
      bus.listenerCount(RESPONSE),
    ],
    [[REGISTER, REQUEST, STARTED, CANCEL], 1, 0, 0],
  );
});

test("R9: a response after endAll changes nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(START);
  await delegationOpened();
  runner.endAll();
  const end = await running;

  // act
  bus.respond(REQUEST_ID, { status: "completed", result: { kind: "text", text: "Late." } });

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual([bus.disposals(), bus.listenerCount(RESPONSE)], [1, 0]);
});

test("NFR-2: endAll whose cancel emit throws gives one debug line and still ends the wait", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { runner } = runnerOn({ owner: "registered", answer: "started", throwOn: CANCEL });
  const running = runner.run(START);
  await delegationOpened();

  // act
  runner.endAll();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(logged, [
    `[fork] delegation ${REQUEST_ID} cancel failed: emit on ${CANCEL} failed`,
  ]);
});

const NO_OUTPUT = "Subagent produced no output (possible model cold-start or empty response).";

for (const { label, terminal, end } of [
  {
    label: "completed gives the child's text",
    terminal: { status: "completed", result: { kind: "text", text: "Done." } },
    end: { kind: "result", status: "completed", text: "Done." },
  },
  {
    label: "completed with blank text gives Command completed",
    terminal: { status: "completed", result: { kind: "text", text: " \n" } },
    end: { kind: "result", status: "completed", text: "Command completed" },
  },
  {
    label: "completed with no text gives Command completed",
    terminal: { status: "completed" },
    end: { kind: "result", status: "completed", text: "Command completed" },
  },
  {
    label: "failed with pi-subagents' no-output error gives Command completed",
    terminal: { status: "failed", error: NO_OUTPUT },
    end: { kind: "result", status: "completed", text: "Command completed" },
  },
  {
    label: "failed gives the first paragraph of its error",
    terminal: { status: "failed", error: "boom\n\nAgent 'delegate' ran for 3s." },
    end: { kind: "result", status: "failed", text: "boom" },
  },
  {
    label: "cancelled gives the interrupted text",
    terminal: { status: "cancelled", error: "Cancelled." },
    end: { kind: "result", status: "cancelled", text: "[Request interrupted by user]" },
  },
  ...[
    "timed_out",
    "interrupted",
    "tool_budget_exhausted",
    "structured_output_failed",
    "acceptance_failed",
    "invalid_request",
    "unavailable_context",
    "duplicate_node",
  ].flatMap((status) => [
    {
      label: `${status} gives the first paragraph of its error`,
      terminal: { status, error: `The ${status} end.\n\nMore detail.` },
      end: { kind: "result", status: "failed", text: `The ${status} end.` },
    },
    {
      label: `${status} with no error gives the status name`,
      terminal: { status },
      end: { kind: "result", status: "failed", text: status },
    },
  ]),
]) {
  test(`FMRUN-04: a response ${label}`, async () => {
    // arrange
    const { runner } = runnerOn({ owner: "registered", answer: "terminal", terminal });

    // act
    const ended = await runner.run(START);

    // assert
    assert.deepStrictEqual(ended, end);
  });
}
