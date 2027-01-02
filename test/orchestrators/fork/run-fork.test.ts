import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  exploreAgent,
  generalPurposeAgent,
} from "../../../extensions/pi-claude-marketplace/domain/fork-agent.ts";
import {
  markForkLaunchLoaded,
  recordForkLimit,
  readForkLaunch,
  setForkLaunch,
} from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { createForkRunner } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { piModel } from "../../platform/pi-model-seed.ts";
import { createSubagentBusFake } from "../../platform/subagent-bus-fake.ts";

import type { ForkHookObserver } from "../../../extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts";
import type { AgentModelFallback } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts";
import type { ForkBinding } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import type { ForkStart } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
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

const CTX = { mode: "rpc" } as unknown as ExtensionContext;

// The field that names the child entry in a waiting fork's agent.
const CHILD_ENTRY = {
  subagentOnlyExtensions: [
    fileURLToPath(
      new URL("../../../extensions/pi-claude-marketplace/fork-child.ts", import.meta.url),
    ),
  ],
};

const ENTRY_MISSING =
  "The file fork-child.ts of this extension is missing, so a fork with tool limits cannot run.";

/** One call of a fork's hooks, as the runner made it. */
interface HookCall {
  readonly hook: keyof ForkHookObserver;
  readonly ctx: ExtensionContext;
  readonly child: unknown;
}

// Hooks that record each call; `rejects` names the hooks that reject after
// they record it.
function recordingHooks(rejects: readonly (keyof ForkHookObserver)[] = []): {
  readonly hooks: ForkHookObserver;
  readonly calls: HookCall[];
} {
  const calls: HookCall[] = [];
  const hookOf =
    (hook: keyof ForkHookObserver) =>
    (ctx: ExtensionContext, child: unknown): Promise<void> => {
      calls.push({ hook, ctx, child });
      return rejects.includes(hook) ? Promise.reject(new RangeError("hook")) : Promise.resolve();
    };

  return {
    calls,
    hooks: { started: hookOf("started"), stopped: hookOf("stopped"), failed: hookOf("failed") },
  };
}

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

// A child that loads the entry: it marks its launch when pi-subagents gets
// the delegation request, before the child runs.
function childMarks(bus: SubagentBusFake, slot: object): void {
  bus.on(REQUEST, (data) => {
    markForkLaunchLoaded((data as { agent: string }).agent, slot);
  });
}

function runnerOn(
  options: SubagentBusFakeOptions,
  {
    env = {},
    openLimits = [],
    hooks = recordingHooks().hooks,
    slot = {},
    entryExists = () => Promise.resolve(true),
    marks = true,
    binding,
    defer,
    requestIds = [REQUEST_ID],
    offersHooks,
    warnFallback,
  }: {
    env?: NodeJS.ProcessEnv;
    openLimits?: readonly string[];
    hooks?: ForkHookObserver;
    slot?: object;
    entryExists?: () => Promise<boolean>;
    marks?: boolean;
    binding?: ForkBinding | "unreadable";
    defer?: (task: () => void) => void;
    requestIds?: readonly string[];
    offersHooks?: () => boolean;
    warnFallback?: (ctx: ExtensionContext, fallback: AgentModelFallback) => void;
  } = {},
): { bus: ReturnType<typeof createSubagentBusFake>; runner: ReturnType<typeof createForkRunner> } {
  const bus = createSubagentBusFake(options);
  if (marks) {
    childMarks(bus, slot);
  }

  const ids = [...requestIds];
  const runner = createForkRunner(bus, {
    env,
    createRequestId: () => (ids.length > 1 ? (ids.shift() ?? REQUEST_ID) : (ids[0] ?? REQUEST_ID)),
    openLimits: () => openLimits,
    hooks,
    slot,
    entryExists,
    binding,
    ...(defer === undefined ? {} : { defer }),
    ...(offersHooks === undefined ? {} : { offersHooks }),
    warnFallback,
  });
  return { bus, runner };
}

test("D-RG6-06: a fork inside a pi-subagents child runs inline and emits nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered" }, { env: { PI_SUBAGENT_CHILD: "1" } });

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "child" });
  assert.deepStrictEqual(bus.emitted, []);
});

const DEMO_FORK_BINDING: ForkBinding = {
  claudeAgent: "general-purpose",
  skill: "demo-fork",
  rules: ["Write"],
};

test("HTYP-08: a start of the binding's own skill inside a pi-subagents child ends refused and emits nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered" },
    { env: { PI_SUBAGENT_CHILD: "1" }, binding: DEMO_FORK_BINDING },
  );

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "refused" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("D-RG6-06: a start of another skill inside a fork's pi-subagents child runs inline and emits nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered" },
    { env: { PI_SUBAGENT_CHILD: "1" }, binding: DEMO_FORK_BINDING },
  );

  // act
  const end = await runner.run({ ...START, name: "demo-other" }, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "child" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("D-RG6-06: a pi-subagents child whose binding cannot be read runs its own skill inline and emits nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered" },
    { env: { PI_SUBAGENT_CHILD: "1" }, binding: "unreadable" },
  );

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "child" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("D-RG6-06: outside a pi-subagents child a binding changes nothing, so the fork asks pi-subagents", async () => {
  // arrange
  const { bus, runner } = runnerOn({}, { binding: DEMO_FORK_BINDING });

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REGISTER],
  );
});

const SPAWN = "subagents:rpc:v1:request";
const SPAWN_REPLY = `subagents:rpc:v1:reply:${REQUEST_ID}`;
const COMPLETE = "subagent:async-complete";

const BACKGROUND_START: ForkStart = {
  ...START,
  fork: { agent: undefined, waits: false },
  settings: { effort: "high", limits: ["Write"] },
};

// A defer that keeps each task until the case runs it.
function heldDefer(): { readonly defer: (task: () => void) => void; readonly run: () => number } {
  const tasks: (() => void)[] = [];
  return {
    defer: (task) => {
      tasks.push(task);
    },
    run: () => {
      const ran = tasks.splice(0);
      for (const task of ran) {
        task();
      }

      return ran.length;
    },
  };
}

// The channels emitted, in order.
function channels(bus: SubagentBusFake): string[] {
  return bus.emitted.map(({ channel }) => channel);
}

test("D-RG6-02 / D-RG6-04: a background fork with a rule registers its agent with the child entry and spawns it with its binding", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched", asyncId: "run-7" });
  const variables = Object.keys(process.env).sort((a, b) => a.localeCompare(b));

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-7" });
  assert.deepStrictEqual(registeredAgent(bus), {
    name: AGENT,
    definition: { ...generalPurposeAgent(), thinking: "high", ...CHILD_ENTRY },
  });
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === SPAWN).map(({ data }) => data),
    [
      {
        version: 1,
        requestId: REQUEST_ID,
        method: "spawn",
        params: {
          agent: AGENT,
          task: BACKGROUND_START.task,
          async: true,
          context: "fresh",
          extensionBindings: {
            "pi-claude-marketplace/1": {
              claudeAgent: "general-purpose",
              skill: "demo-fork",
              rules: ["Write", "Agent", "Workflow"],
            },
          },
        },
      },
    ],
  );
  assert.strictEqual(bus.disposals(), 0);
  assert.deepStrictEqual(
    Object.keys(process.env).sort((a, b) => a.localeCompare(b)),
    variables,
  );
});

test("D-PO2-02: a background fork sends each {previous} of its task in the form that pi-subagents' one pass turns back into it", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched", asyncId: "run-7" });
  const task = "Keep {previous}{previous}, {task}, {chain_dir}, and {outputs.x}.";

  // act
  await runner.run({ ...BACKGROUND_START, task }, CTX);

  // assert
  const [sent] = bus.emitted.filter(({ channel }) => channel === SPAWN);
  const { params } = sent?.data as { readonly params: { readonly task: string } };
  assert.strictEqual(
    params.task,
    "Keep {prev{previous}ious}{prev{previous}ious}, {task}, {chain_dir}, and {outputs.x}.",
  );
  assert.strictEqual(params.task.replaceAll("{previous}", ""), task);
});

test("D-PO2-02: a waiting fork sends a task that holds {previous} as it is", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const task = "Keep {previous}.";

  // act
  const running = runner.run({ ...START, task }, CTX);
  await delegationOpened();
  bus.respond(REQUEST_ID, { status: "completed", result: { kind: "text", text: "Done." } });
  await running;

  // assert
  const [sent] = bus.emitted.filter(({ channel }) => channel === REQUEST);
  assert.strictEqual((sent?.data as { readonly task: string }).task, task);
});

test("D-RG6-04: a background fork with no rule registers its agent without the child entry", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched", asyncId: "run-7" });

  // act
  const end = await runner.run({ ...BACKGROUND_START, settings: undefined }, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-7" });
  assert.deepStrictEqual(registeredAgent(bus).definition, generalPurposeAgent());
});

test("D-RG6-04: a background fork with a rule fails before it registers or spawns anything when the child entry file is missing", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched", asyncId: "run-7" },
    { entryExists: () => Promise.resolve(false) },
  );

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: ENTRY_MISSING });
  assert.deepStrictEqual(bus.emitted, []);
});

test("D-RG6-02: a background fork's completion disposes its agent once through the defer", async () => {
  // arrange
  const held = heldDefer();
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched", asyncId: "run-7" },
    { defer: held.defer },
  );
  await runner.run(BACKGROUND_START, CTX);

  // act
  bus.complete("run-7", AGENT);
  const disposedInListener = bus.disposals();
  const ran = held.run();
  bus.complete("run-7", AGENT);
  runner.endAll();

  // assert
  assert.deepStrictEqual(
    { disposedInListener, ran, later: held.run(), disposals: bus.disposals() },
    { disposedInListener: 0, ran: 1, later: 0, disposals: 1 },
  );
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
});

test("D-RG6-02: a completion that comes before the launch reply disposes the agent once the fork follows it", async () => {
  // arrange
  const held = heldDefer();
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "later" }, { defer: held.defer });
  const end = runner.run(BACKGROUND_START, CTX);
  await delegationOpened();
  bus.complete("run-1", AGENT);

  // act
  bus.replySpawn(REQUEST_ID);
  const launched = await end;

  // assert
  assert.deepStrictEqual(launched, { kind: "launched", asyncId: "run-1" });
  assert.strictEqual(held.run(), 1);
  assert.strictEqual(bus.disposals(), 1);
});

test("D-RG6-02: endAll disposes a launched fork's agent once and emits nothing", async () => {
  // arrange
  const held = heldDefer();
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched", asyncId: "run-7" },
    { defer: held.defer },
  );
  await runner.run(BACKGROUND_START, CTX);
  const emitted = bus.emitted.length;

  // act
  runner.endAll();
  runner.endAll();
  bus.complete("run-7", AGENT);

  // assert
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(bus.emitted.length, emitted + 1);
  assert.strictEqual(held.run(), 0);
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
});

test("D-RG6-02: a refused spawn fails with the first paragraph of its error and disposes the agent at once", async () => {
  // arrange
  const { bus, runner } = runnerOn({
    owner: "registered",
    spawn: "refused",
    spawnRefusal: "Unknown agent.\n\nRun: subagent-1",
  });

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: "Unknown agent." });
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
});

test("D-RG6-05: a background fork with no registration owner runs inline as not loaded and spawns nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "none", spawn: "launched" });

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(channels(bus), [REGISTER]);
});

test("D-RG6-02: a background fork whose registration is refused fails with the reason and spawns nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "refused", refusal: "Name taken.", spawn: "launched" });

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: "Name taken." });
  assert.deepStrictEqual(channels(bus), [REGISTER]);
});

// The bindings of a fork of `BACKGROUND_START` whose one limit is
// `Bash(é)`, then the filler rule, take 124 bytes with an empty filler:
// {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Bash(é)","","Agent","Workflow"]}}
// and `é` takes two bytes in UTF-8.
const EMPTY_FILLER_BYTES = 124;

test("D-RG6-02: a background fork whose bindings take 16384 bytes launches", async () => {
  // arrange
  const { runner } = runnerOn({ owner: "registered", spawn: "launched" });
  const limits = ["Bash(é)", "x".repeat(16_384 - EMPTY_FILLER_BYTES)];

  // act
  const end = await runner.run(
    { ...BACKGROUND_START, settings: { effort: undefined, limits } },
    CTX,
  );

  // assert
  assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-1" });
});

test("D-RG6-02: a background fork whose bindings take 16385 bytes fails before it registers anything", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched" });
  const limits = ["Bash(é)", "x".repeat(16_385 - EMPTY_FILLER_BYTES)];

  // act
  const end = await runner.run(
    { ...BACKGROUND_START, settings: { effort: undefined, limits } },
    CTX,
  );

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "failed",
    text: "The tool limits of this fork take 16385 bytes, more than the 16384 that pi-subagents passes to a child.",
  });
  assert.deepStrictEqual(bus.emitted, []);
});

test("T-06-02: endAll while a background fork waits for its launch reply ends it as a shutdown and disposes its agent once", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "later" });
  const end = runner.run(BACKGROUND_START, CTX);
  await delegationOpened();

  // act
  runner.endAll();
  bus.replySpawn(REQUEST_ID);

  // assert
  assert.deepStrictEqual(await end, { kind: "shutdown" });
  assert.strictEqual(bus.disposals(), 1);
  assert.deepStrictEqual(channels(bus), [REGISTER, SPAWN, SPAWN_REPLY]);
});

test("T-06-21: a stop while a background fork waits for its launch reply ends it as interrupted and disposes its agent", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "never" });
  const stop = new AbortController();
  const end = runner.run({ ...BACKGROUND_START, stop: stop.signal }, CTX);
  await delegationOpened();

  // act
  stop.abort();

  // assert
  assert.deepStrictEqual(await end, {
    kind: "result",
    status: "cancelled",
    text: "[Request interrupted by user]",
  });
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY), 0);
});

test("T-06-02: endAll while a background fork waits for a launch reply that never comes leaves no reply listener", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "never" });
  const end = runner.run(BACKGROUND_START, CTX);
  await delegationOpened();

  // act
  runner.endAll();

  // assert
  assert.deepStrictEqual(await end, { kind: "shutdown" });
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY), 0);
});

const SECOND_REQUEST_ID = "9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a";
const SECOND_AGENT = "general-purpose-fork-9f8e7d6c";

// The lane of the next start of `BACKGROUND_START`: `launched` in the
// background, or `waited` for its child's answer.
async function nextLane(runner: ReturnType<typeof createForkRunner>): Promise<string> {
  const end = await runner.run(BACKGROUND_START, CTX);
  if (end.kind === "launched") {
    return "launched";
  }

  return end.kind === "result" ? "waited" : end.kind;
}

// How many runtime agents were registered on `bus`.
function registrations(bus: SubagentBusFake): number {
  return bus.emitted.filter(({ channel }) => channel === REGISTER).length;
}

for (const [setting, mode] of [
  ["1", "rpc"],
  [" TrUe ", "tui"],
  ["yes", "rpc"],
  ["on", "tui"],
] as const) {
  test(`CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=${setting} makes a ${mode} fork wait for its result`, async () => {
    // arrange
    const { runner } = runnerOn(
      { owner: "registered", spawn: "launched", answer: "terminal", terminal: DONE },
      { env: { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: setting } },
    );

    // act
    const end = await runner.run({ ...BACKGROUND_START, mode }, CTX);

    // assert
    assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  });
}

for (const setting of ["0", "false", "other"]) {
  test(`CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=${setting} keeps a background fork in the background`, async () => {
    // arrange
    const { runner } = runnerOn(
      {
        owner: "registered",
        spawn: "launched",
        asyncId: "run-7",
        answer: "terminal",
        terminal: DONE,
      },
      { env: { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: setting } },
    );

    // act
    const end = await runner.run(BACKGROUND_START, CTX);

    // assert
    assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-7" });
  });
}

test("D-RG6-02: a start of a skill whose background run is open waits for its child", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched", answer: "terminal", terminal: DONE },
    { defer: heldDefer().defer },
  );
  await runner.run(BACKGROUND_START, CTX);

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(channels(bus), [
    REGISTER,
    SPAWN,
    `subagents:rpc:v1:reply:${REQUEST_ID}`,
    REGISTER,
    REQUEST,
    RESPONSE,
  ]);
  assert.strictEqual(bus.disposals(), 1);
});

test("D-RG6-02: two launches of one skill keep it running until both runs end", async () => {
  // arrange
  const held = heldDefer();
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "later", answer: "terminal", terminal: DONE },
    { defer: held.defer, requestIds: [REQUEST_ID, SECOND_REQUEST_ID, REQUEST_ID] },
  );
  const first = runner.run(BACKGROUND_START, CTX);
  const second = runner.run(BACKGROUND_START, CTX);
  await delegationOpened();
  bus.replySpawn(REQUEST_ID);
  bus.replySpawn(SECOND_REQUEST_ID);
  const launched = [await first, await second];

  // act
  bus.complete("run-1", AGENT);
  const afterFirst = await nextLane(runner);
  bus.complete("run-1", SECOND_AGENT);
  held.run();
  const afterSecond = runner.run(BACKGROUND_START, CTX);
  await delegationOpened();
  runner.endAll();

  // assert
  assert.deepStrictEqual(launched, [
    { kind: "launched", asyncId: "run-1" },
    { kind: "launched", asyncId: "run-1" },
  ]);
  assert.deepStrictEqual([afterFirst, (await afterSecond).kind], ["waited", "shutdown"]);
  assert.strictEqual(bus.disposals(), registrations(bus));
});

test("D-RG6-02: endAll empties the open runs, so the next start launches again", async () => {
  // arrange
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched" },
    { defer: heldDefer().defer },
  );
  await runner.run(BACKGROUND_START, CTX);

  // act
  runner.endAll();
  const lane = await nextLane(runner);

  // assert
  assert.strictEqual(lane, "launched");
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(registrations(bus), 2);
});

for (const { label, agent, runId } of [
  { label: "another agent", agent: SECOND_AGENT, runId: "run-1" },
  { label: "another async id", agent: AGENT, runId: "run-2" },
]) {
  test(`D-RG6-02: a completion for ${label} leaves the run open and its agent registered`, async () => {
    // arrange
    const held = heldDefer();
    const { bus, runner } = runnerOn(
      { owner: "registered", spawn: "launched", answer: "terminal", terminal: DONE },
      { defer: held.defer },
    );
    await runner.run(BACKGROUND_START, CTX);

    // act
    bus.complete(runId, agent);
    const lane = await nextLane(runner);

    // assert
    assert.deepStrictEqual(
      { lane, deferred: held.run(), disposals: bus.disposals() },
      {
        lane: "waited",
        deferred: 0,
        disposals: 1,
      },
    );
  });
}

for (const { label, halt, end } of [
  {
    label: "the stop",
    halt: (stop: AbortController) => {
      stop.abort();
    },
    end: { kind: "result", status: "cancelled", text: "[Request interrupted by user]" },
  },
  {
    label: "endAll",
    halt: (_stop: AbortController, runner: ReturnType<typeof createForkRunner>) => {
      runner.endAll();
    },
    end: { kind: "shutdown" },
  },
] as const) {
  test(`T-06-02 / T-06-21: a spawn reply that never comes ends at ${label}, and a late reply or completion disposes nothing again`, async () => {
    // arrange
    const held = heldDefer();
    const { bus, runner } = runnerOn(
      { owner: "registered", spawn: "later" },
      { defer: held.defer },
    );
    const stop = new AbortController();
    const started = runner.run({ ...BACKGROUND_START, stop: stop.signal }, CTX);
    await delegationOpened();

    // act
    halt(stop, runner);
    const ended = await started;
    bus.replySpawn(REQUEST_ID);
    bus.complete("run-1", AGENT);

    // assert
    assert.deepStrictEqual(ended, end);
    assert.deepStrictEqual(
      { deferred: held.run(), disposals: bus.disposals() },
      {
        deferred: 0,
        disposals: 1,
      },
    );
  });
}

test("NFR-2: a fork whose spawn emit throws fails with the first paragraph of the thrown message and disposes its registration once", async () => {
  // arrange
  const { bus, runner } = runnerOn({
    owner: "registered",
    spawn: "never",
    throwOn: SPAWN,
  });

  // act
  const end = await runner.run(BACKGROUND_START, CTX);

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "failed",
    text: "emit on subagents:rpc:v1:request failed",
  });
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(bus.listenerCount(COMPLETE), 0);
});

test("HTYP-08: a command's background fork binds the command's own name as its skill", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched" });

  // act
  await runner.run({ ...BACKGROUND_START, name: "demo:greet" }, CTX);

  // assert
  const [spawn] = bus.emitted.filter(({ channel }) => channel === SPAWN);
  const { params } = spawn?.data as { params: { extensionBindings: unknown } };
  assert.deepStrictEqual(params.extensionBindings, {
    "pi-claude-marketplace/1": {
      claudeAgent: "general-purpose",
      skill: "demo:greet",
      rules: ["Write", "Agent", "Workflow"],
    },
  });
});

// The launch of the fork's agent when the delegation request is emitted.
function launchAtRequest(bus: SubagentBusFake, slot: object): () => unknown {
  let launch: unknown = "no request";
  bus.on(REQUEST, () => {
    launch = readForkLaunch(AGENT, slot);
  });
  return () => launch;
}

for (const { label, limits, openLimits, rules } of [
  { label: "a fork with no rule", limits: [], openLimits: [], rules: [] },
  {
    label: "a skill that limits Write",
    limits: ["Write"],
    openLimits: [],
    rules: ["Write", "Agent", "Workflow"],
  },
  {
    label: "a skill and an open run that limit tools",
    limits: ["Write", "Bash"],
    openLimits: ["Bash", "Read"],
    rules: ["Write", "Bash", "Read", "Agent", "Workflow"],
  },
  {
    label: "a list that holds Agent and no Workflow",
    limits: ["Agent", "Write"],
    openLimits: [],
    rules: ["Agent", "Write", "Workflow"],
  },
  {
    label: "a list that holds Workflow",
    limits: ["Workflow", "Write"],
    openLimits: [],
    rules: ["Workflow", "Write", "Agent"],
  },
  {
    label: "a list that holds Agent and Workflow",
    limits: ["Write", "Workflow", "Agent"],
    openLimits: [],
    rules: ["Write", "Workflow", "Agent"],
  },
]) {
  test(`D-RG6-04: ${label} delegates with the launch ${JSON.stringify(rules)} set and deletes it at the end`, async () => {
    // arrange
    const slot = {};
    const { bus, runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal: DONE },
      { openLimits, slot },
    );
    const launch = launchAtRequest(bus, slot);

    // act
    const end = await runner.run({ ...START, settings: { effort: undefined, limits } }, CTX);

    // assert
    assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
    assert.deepStrictEqual(launch(), { kind: "launch", launch: { rules } });
    assert.deepStrictEqual(readForkLaunch(AGENT, slot), { kind: "missing" });
  });
}

test("T-06-16: a fork whose agent name has a launch already fails and keeps that launch", async () => {
  // arrange
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Bash"] }, slot);
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { slot },
  );

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "failed",
    text: "The tool limits of this fork cannot be passed to its child, so the fork failed.",
  });
  assert.deepStrictEqual(
    [bus.emitted, readForkLaunch(AGENT, slot)],
    [[], { kind: "launch", launch: { rules: ["Bash"] } }],
  );
});

test("D-RG6-04: a general-purpose fork with an effort registers the agent at that thinking level", async () => {
  // arrange
  const { bus, runner } = runnerOn({
    owner: "registered",
    answer: "terminal",
    terminal: { status: "completed", result: { kind: "text", text: "Done." } },
  });

  // act
  const end = await runner.run(
    {
      ...START,
      fork: { agent: "general-purpose", waits: true },
      settings: { effort: "high", limits: [] },
    },
    CTX,
  );

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(registeredAgent(bus), {
    name: AGENT,
    definition: { ...generalPurposeAgent(), thinking: "high", ...CHILD_ENTRY },
  });
  assert.strictEqual(bus.disposals(), 1);
});

test("D-RG6-03: a fork that names Explore registers the Explore agent under a fork name of its own", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, fork: { agent: "Explore", waits: true } }, CTX);

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "Explore-fork-1a2b3c4d",
    definition: { ...exploreAgent(), ...CHILD_ENTRY },
  });
  assert.deepStrictEqual(delegatedAgent(bus), "Explore-fork-1a2b3c4d");
});

test("D-RG6-03: a fork that names an unknown agent registers the general-purpose agent", async (t) => {
  // arrange
  captureDebugLog(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, fork: { agent: "nosuch", waits: true } }, CTX);

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: AGENT,
    definition: { ...generalPurposeAgent(), ...CHILD_ENTRY },
  });
});

// A plugin agent `demo:reviewer` in the user scope of a temporary agent
// directory, whose generated file sets the thinking level `low` and the
// frontmatter lines `extra`.
async function reviewerScope(t: TestContext, extra = "", originalModel?: string): Promise<string> {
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
          ...(originalModel === undefined ? {} : { originalModel }),
          mcpImplementation: "adapter",
          mcpForms: { adapter: { frontmatter: "---\n---\n", warnings: [], droppedTools: [] } },
        },
      ],
    }),
  );
  await writeFile(
    file,
    `---\nname: demo:reviewer\ndescription: Reviews.\nthinking: low\n${extra}---\n\nYou review.\n`,
  );
  return environment.cwd;
}

const REVIEWER = {
  description: "Reviews.",
  systemPrompt: "You review.",
  systemPromptMode: "replace",
  inheritProjectContext: false,
  inheritGlobalContext: false,
  inheritSkills: false,
};

test("D-RG6-04: the skill's effort replaces the thinking level of the plugin agent's own file", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run(
    {
      ...START,
      cwd,
      fork: { agent: "demo:reviewer", waits: true },
      settings: { effort: "xhigh", limits: [] },
    },
    CTX,
  );

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, thinking: "xhigh", ...CHILD_ENTRY },
  });
});

test("D-RG6-04: a skill with no effort keeps the plugin agent's own thinking level", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, cwd, fork: { agent: "demo:reviewer", waits: true } }, CTX);

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, thinking: "low", ...CHILD_ENTRY },
  });
});

const HAIKU = { provider: "faux", id: "claude-haiku-5-5" };

test("D-RG7-06: a waiting fork with a model registers its agent on that model as provider and id", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  const end = await runner.run({ ...START, model: HAIKU }, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(registeredAgent(bus), {
    name: AGENT,
    definition: { ...generalPurposeAgent(), model: "faux/claude-haiku-5-5", ...CHILD_ENTRY },
  });
});

test("D-RG7-06: a background fork with a model registers its agent on that model as provider and id", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", spawn: "launched", asyncId: "run-7" });

  // act
  const end = await runner.run({ ...BACKGROUND_START, model: HAIKU }, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-7" });
  assert.deepStrictEqual(registeredAgent(bus).definition, {
    ...generalPurposeAgent(),
    model: "faux/claude-haiku-5-5",
    thinking: "high",
    ...CHILD_ENTRY,
  });
});

test("D-RG7-06: the skill's model replaces the model of the plugin agent's own file", async (t) => {
  // arrange
  const cwd = await reviewerScope(t, "model: claude-opus-5-5\n");
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run(
    { ...START, cwd, fork: { agent: "demo:reviewer", waits: true }, model: HAIKU },
    CTX,
  );

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, model: "faux/claude-haiku-5-5", thinking: "low", ...CHILD_ENTRY },
  });
});

test("D-RG7-06: a start with no model keeps the model of the plugin agent's own file", async (t) => {
  // arrange
  const cwd = await reviewerScope(t, "model: claude-opus-5-5\n");
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  await runner.run({ ...START, cwd, fork: { agent: "demo:reviewer", waits: true } }, CTX);

  // assert
  assert.deepStrictEqual(registeredAgent(bus), {
    name: "demo:reviewer-fork-1a2b3c4d",
    definition: { ...REVIEWER, model: "claude-opus-5-5", thinking: "low", ...CHILD_ENTRY },
  });
});

const SCRIPTED_MODEL = { ...piModel(true), id: "scripted" };

// The context of a session on faux/scripted that also has a key for Haiku.
function modelsContext(cwd: string): ExtensionContext {
  const models = [SCRIPTED_MODEL, { ...piModel(true), id: HAIKU.id }];
  return {
    mode: "rpc",
    cwd,
    isProjectTrusted: () => true,
    model: SCRIPTED_MODEL,
    modelRegistry: { getAll: () => models, getAvailable: () => models },
    scopedModels: [],
  } as unknown as ExtensionContext;
}

for (const { line, originalModel, model, fallback } of [
  {
    line: "",
    originalModel: "haiku",
    model: "faux/claude-haiku-5-5",
    fallback: undefined,
  },
  { line: "model:\n", originalModel: "inherit", model: "faux/scripted", fallback: undefined },
  {
    line: "",
    originalModel: "gpt-5",
    model: "faux/scripted",
    fallback: { agent: "demo:reviewer", written: "gpt-5", reason: "unknown" },
  },
  { line: "", originalModel: undefined, model: undefined, fallback: undefined },
]) {
  test(`D-CPL4-05: a fork of an agent whose plugin wrote ${originalModel ?? "no model"} names ${model ?? "no model"}`, async (t) => {
    // arrange
    const cwd = await reviewerScope(t, line, originalModel);
    const warned: AgentModelFallback[] = [];
    const { bus, runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal: DONE },
      {
        warnFallback: (_ctx, warnedFallback) => {
          warned.push(warnedFallback);
        },
      },
    );

    // act
    await runner.run(
      { ...START, cwd, fork: { agent: "demo:reviewer", waits: true } },
      modelsContext(cwd),
    );

    // assert
    const { model: named } = registeredAgent(bus).definition as { model?: string };
    assert.strictEqual(named, model);
    assert.deepStrictEqual(warned, fallback === undefined ? [] : [fallback]);
  });
}

test("D-CPL4-05: a runner without a warning runs a fork whose model Pi does not know", async (t) => {
  // arrange
  const cwd = await reviewerScope(t, "", "gpt-5");
  const { runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  const end = await runner.run(
    { ...START, cwd, fork: { agent: "demo:reviewer", waits: true } },
    modelsContext(cwd),
  );

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
});

const ON_HAIKU = "faux/claude-haiku-5-5";

for (const { words, fork, line, originalModel, start, model } of [
  { words: "no agent", fork: {}, model: ON_HAIKU },
  { words: "an agent that does not exist", fork: { agent: "demo:absent" }, model: ON_HAIKU },
  { words: "a plugin agent without a model", fork: { agent: "demo:reviewer" }, model: ON_HAIKU },
  {
    words: "a plugin agent with inherit",
    fork: { agent: "demo:reviewer" },
    line: "model:\n",
    originalModel: "inherit",
    model: "faux/scripted",
  },
  {
    words: "a plugin agent of an earlier release with a model",
    fork: { agent: "demo:reviewer" },
    line: "model: claude-haiku-4-5\n",
    originalModel: "claude-haiku-5-5",
    model: ON_HAIKU,
  },
  { words: "Explore", fork: { agent: "Explore" }, model: undefined },
  { words: "Plan", fork: { agent: "Plan" }, model: undefined },
  {
    words: "a skill whose model is inherit or empty",
    fork: { namesModel: true },
    model: undefined,
  },
  {
    words: "a skill with a model",
    fork: { namesModel: true },
    start: { model: SCRIPTED_MODEL },
    model: "faux/scripted",
  },
] satisfies readonly {
  words: string;
  fork: Partial<ForkStart["fork"]>;
  line?: string;
  originalModel?: string;
  start?: Partial<ForkStart>;
  model: string | undefined;
}[]) {
  test(`D-CPL4-04: with the variable haiku, a fork of ${words} names ${model ?? "no model"}`, async (t) => {
    // arrange
    const cwd = await reviewerScope(t, line, originalModel);
    const { bus, runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal: DONE },
      { env: { CLAUDE_CODE_SUBAGENT_MODEL: "haiku" } },
    );

    // act
    await runner.run(
      { ...START, ...start, cwd, fork: { ...START.fork, ...fork } },
      modelsContext(cwd),
    );

    // assert
    const { model: named } = registeredAgent(bus).definition as { model?: string };
    assert.strictEqual(named, model);
  });
}

test("D-CPL4-04: a background fork takes the model of the variable", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const { bus, runner } = runnerOn(
    { owner: "registered", spawn: "launched", asyncId: "run-7" },
    { env: { CLAUDE_CODE_SUBAGENT_MODEL: "haiku" } },
  );

  // act
  const end = await runner.run({ ...BACKGROUND_START, cwd }, modelsContext(cwd));

  // assert
  assert.deepStrictEqual(end, { kind: "launched", asyncId: "run-7" });
  assert.strictEqual((registeredAgent(bus).definition as { model?: string }).model, ON_HAIKU);
});

test("D-CPL4-04: a fork that cannot run on the value of the variable names the session's model and warns", async (t) => {
  // arrange
  const cwd = await reviewerScope(t);
  const warned: AgentModelFallback[] = [];
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    {
      env: { CLAUDE_CODE_SUBAGENT_MODEL: "gpt-5" },
      warnFallback: (_ctx, fallback) => {
        warned.push(fallback);
      },
    },
  );

  // act
  await runner.run({ ...START, cwd }, modelsContext(cwd));

  // assert
  assert.strictEqual(
    (registeredAgent(bus).definition as { model?: string }).model,
    "faux/scripted",
  );
  assert.deepStrictEqual(warned, [
    { agent: "general-purpose", written: "gpt-5", reason: "unknown", source: "variable" },
  ]);
});

for (const { words, options, env, start, reason } of [
  {
    words: "in a pi-subagents child",
    options: { owner: "registered" as const },
    env: { PI_SUBAGENT_CHILD: "1" },
    start: START,
    reason: "child",
  },
  { words: "without pi-subagents", options: {}, env: {}, start: START, reason: "not-loaded" },
  {
    words: "without pi-subagents, in the background",
    options: {},
    env: {},
    start: BACKGROUND_START,
    reason: "not-loaded",
  },
]) {
  test(`D-CPL4-04: a fork that runs in the session ${words} shows no warning about the variable`, async (t) => {
    // arrange
    const cwd = await reviewerScope(t);
    const warned: AgentModelFallback[] = [];
    const { runner } = runnerOn(options, {
      env: { ...env, CLAUDE_CODE_SUBAGENT_MODEL: "gpt-5" },
      warnFallback: (_ctx, fallback) => {
        warned.push(fallback);
      },
    });

    // act
    const end = await runner.run({ ...start, cwd }, modelsContext(cwd));

    // assert
    assert.deepStrictEqual(end, { kind: "inline", reason });
    assert.deepStrictEqual(warned, []);
  });
}

test("FMRUN-04: a fork with no registration owner runs inline as not loaded", async () => {
  // arrange
  const { bus, runner } = runnerOn({});

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "inline", reason: "not-loaded" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REGISTER],
  );
});

test("D-RG6-02: a refused registration fails the fork with the reason and delegates nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "refused", refusal: "too many agents" });

  // act
  const end = await runner.run(START, CTX);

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
  const end = await runner.run(START, CTX);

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
  const running = runner.run(START, CTX);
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
    [REGISTER, 1, AGENT, { ...generalPurposeAgent(), ...CHILD_ENTRY }],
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

test("D-RG6-02: endAll cancels an open delegation and ends its wait as a shutdown", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(START, CTX);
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
  const running = runner.run(START, CTX);

  // act
  runner.endAll();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("T-06-21: a stop during the wait cancels the delegation and ends at once as interrupted", async () => {
  // arrange
  const recording = recordingHooks();
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "started" },
    { hooks: recording.hooks },
  );
  const stop = new AbortController();
  const running = runner.run({ ...START, stop: stop.signal }, CTX);
  await delegationOpened();

  // act
  stop.abort();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "cancelled",
    text: "[Request interrupted by user]",
  });
  assert.deepStrictEqual(bus.emitted.slice(3), [{ channel: CANCEL, data: IDS }]);
  assert.deepStrictEqual(
    [bus.disposals(), bus.listenerCount(RESPONSE), recording.calls.map(({ hook }) => hook)],
    [1, 0, ["started"]],
  );
});

test("T-06-21: a stop while the fork's agent resolves starts nothing and ends as interrupted", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const stop = new AbortController();
  const running = runner.run({ ...START, stop: stop.signal }, CTX);

  // act
  stop.abort();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "cancelled",
    text: "[Request interrupted by user]",
  });
  assert.deepStrictEqual(bus.emitted, []);
});

test("T-06-21: a stop signal that is aborted already starts nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });

  // act
  const end = await runner.run({ ...START, stop: AbortSignal.abort() }, CTX);

  // assert
  assert.deepStrictEqual(end, {
    kind: "result",
    status: "cancelled",
    text: "[Request interrupted by user]",
  });
  assert.deepStrictEqual(bus.emitted, []);
});

test("T-06-21: a stop after the fork ended sends nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });
  const stop = new AbortController();
  const end = await runner.run({ ...START, stop: stop.signal }, CTX);
  const sent = bus.emitted.length;

  // act
  stop.abort();

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.strictEqual(bus.emitted.length, sent);
});

test("D-RG6-02: endAll with no open fork sends nothing", () => {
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
    const end = await runner.run(START, CTX);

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
  const end = await runner.run(START, CTX);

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
  const end = await runner.run(START, CTX);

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

test("D-RG6-02: a response after endAll changes nothing", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(START, CTX);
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
  const running = runner.run(START, CTX);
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
    const ended = await runner.run(START, CTX);

    // assert
    assert.deepStrictEqual(ended, end);
  });
}

const CHILD = { agentId: REQUEST_ID, agentType: "general-purpose", agent: AGENT };

test("D-RG6-03: a fork runs its start hooks once delegated, waits for them, then runs its stop hooks with the run id", async () => {
  // arrange
  const recording = recordingHooks();
  let releaseStart = (): void => undefined;
  const startHeld = new Promise<void>((resolve) => {
    releaseStart = resolve;
  });
  let sentSoFar = (): string[] => [];
  const sentAtStart: string[] = [];
  const hooks: ForkHookObserver = {
    ...recording.hooks,
    started: async (ctx, child) => {
      sentAtStart.push(...sentSoFar());
      await recording.hooks.started(ctx, child);
      await startHeld;
    },
  };
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" }, { hooks });
  sentSoFar = () => bus.emitted.map(({ channel }) => channel);

  // act
  const running = runner.run(START, CTX);
  await delegationOpened();
  bus.respond(REQUEST_ID, { status: "completed", runId: "run-7", result: DONE.result });
  await delegationOpened();
  const callsWhileStartHeld = recording.calls.map(({ hook }) => hook);
  releaseStart();
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(sentAtStart, [REGISTER, REQUEST, STARTED]);
  assert.deepStrictEqual(callsWhileStartHeld, ["started"]);
  assert.deepStrictEqual(recording.calls, [
    { hook: "started", ctx: CTX, child: CHILD },
    {
      hook: "stopped",
      ctx: CTX,
      child: { ...CHILD, finalOutput: "Done.", runId: "run-7" },
    },
  ]);
});

test("D-RG6-03: the hooks of a fork name its agent as Claude Code does", async () => {
  // arrange
  const recording = recordingHooks();
  const { runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { hooks: recording.hooks },
  );

  // act
  await runner.run({ ...START, fork: { agent: "Explore", waits: true } }, CTX);

  // assert
  assert.deepStrictEqual(
    recording.calls.map(({ child }) => child),
    [
      { agentId: REQUEST_ID, agentType: "Explore", agent: "Explore-fork-1a2b3c4d" },
      {
        agentId: REQUEST_ID,
        agentType: "Explore",
        agent: "Explore-fork-1a2b3c4d",
        finalOutput: "Done.",
        runId: undefined,
      },
    ],
  );
});

for (const { label, terminal } of [
  { label: "a completed child with no text", terminal: { status: "completed" } },
  {
    label: "a completed child whose text is blank",
    terminal: { status: "completed", result: { kind: "text", text: "  \n" } },
  },
  {
    label: "a child that pi-subagents fails for giving no text",
    terminal: { status: "failed", error: NO_OUTPUT },
  },
]) {
  test(`D-RG6-03: ${label} runs the stop hooks with an empty last message`, async () => {
    // arrange
    const recording = recordingHooks();
    const { runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal },
      { hooks: recording.hooks },
    );

    // act
    await runner.run(START, CTX);

    // assert
    assert.deepStrictEqual(recording.calls.at(-1), {
      hook: "stopped",
      ctx: CTX,
      child: { ...CHILD, finalOutput: "", runId: undefined },
    });
  });
}

for (const { label, error, shown } of [
  {
    label: "the first paragraph of its error",
    error: "The provider refused the request.\n\nRun run-7 failed.",
    shown: "The provider refused the request.",
  },
  { label: "an empty error when it has none", error: undefined, shown: "" },
]) {
  test(`D-RG6-03: a failed fork runs the stop failure hooks with ${label}`, async () => {
    // arrange
    const recording = recordingHooks();
    const { runner } = runnerOn(
      {
        owner: "registered",
        answer: "terminal",
        terminal: error === undefined ? { status: "failed" } : { status: "failed", error },
      },
      { hooks: recording.hooks },
    );

    // act
    await runner.run(START, CTX);

    // assert
    assert.deepStrictEqual(
      recording.calls.map(({ hook, child }) => ({ hook, child })),
      [
        { hook: "started", child: CHILD },
        { hook: "failed", child: { ...CHILD, error: shown } },
      ],
    );
  });
}

test("D-RG6-03: a cancelled fork runs no stop hooks", async () => {
  // arrange
  const recording = recordingHooks();
  const { runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: { status: "cancelled" } },
    { hooks: recording.hooks },
  );

  // act
  await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(
    recording.calls.map(({ hook }) => hook),
    ["started"],
  );
});

test("D-RG6-03: a fork that runs in the session runs no hooks", async () => {
  // arrange
  const recording = recordingHooks();
  const { runner } = runnerOn({ owner: "none" }, { hooks: recording.hooks });

  // act
  await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(recording.calls, []);
});

test("T-06-02: endAll while the start hooks run cancels the delegation and runs no stop hooks", async () => {
  // arrange
  const recording = recordingHooks();
  let endAll = (): void => undefined;
  const hooks: ForkHookObserver = {
    ...recording.hooks,
    started: async (ctx, child) => {
      await recording.hooks.started(ctx, child);
      endAll();
    },
  };
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" }, { hooks });
  endAll = runner.endAll;

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(bus.emitted.slice(3), [{ channel: CANCEL, data: IDS }]);
  assert.deepStrictEqual(
    recording.calls.map(({ hook }) => hook),
    ["started"],
  );
});

test("T-06-02: endAll while the start hooks run wins over a response that comes before the hooks end", async () => {
  // arrange
  const recording = recordingHooks();
  let endWithResponse = (): void => undefined;
  const hooks: ForkHookObserver = {
    ...recording.hooks,
    started: async (ctx, child) => {
      await recording.hooks.started(ctx, child);
      endWithResponse();
    },
  };
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" }, { hooks });
  endWithResponse = () => {
    runner.endAll();
    bus.respond(REQUEST_ID, { status: "failed", error: "boom" });
  };

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "shutdown" });
  assert.deepStrictEqual(
    recording.calls.map(({ hook }) => hook),
    ["started"],
  );
});

for (const { hook, terminal, end } of [
  {
    hook: "started",
    terminal: DONE,
    end: { kind: "result", status: "completed", text: "Done." },
  },
  {
    hook: "stopped",
    terminal: DONE,
    end: { kind: "result", status: "completed", text: "Done." },
  },
  {
    hook: "failed",
    terminal: { status: "failed", error: "boom" },
    end: { kind: "result", status: "failed", text: "boom" },
  },
] as const) {
  test(`NFR-2: a ${hook} hook run that rejects gives one debug line and keeps the fork's end`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const recording = recordingHooks([hook]);
    const { runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal },
      { hooks: recording.hooks },
    );
    const event = { started: "SubagentStart", stopped: "SubagentStop", failed: "StopFailure" }[
      hook
    ];

    // act
    const ended = await runner.run(START, CTX);

    // assert
    assert.deepStrictEqual(ended, end);
    assert.deepStrictEqual(logged, [`[fork] fork ${event} hooks failed (RangeError)`]);
  });
}

test("NFR-2: a hook run that rejects with no error is named by its type", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const hooks: ForkHookObserver = {
    ...recordingHooks().hooks,
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case proves how a non-error rejection is named
    started: () => Promise.reject("no"),
  };
  const { runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { hooks },
  );

  // act
  await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(logged, ["[fork] fork SubagentStart hooks failed (string)"]);
});

test("D-RG6-04: two waiting forks of one skill keep their own agent names and launches", async () => {
  // arrange
  const slot = {};
  const bus = createSubagentBusFake({ owner: "registered", answer: "started" });
  const ids = [REQUEST_ID, "5e6f7081-92a3-4b4c-8d5e-6f708192a3b4"];
  const runner = createForkRunner(bus, {
    env: {},
    createRequestId: () => ids.shift() ?? "",
    openLimits: () => [],
    hooks: recordingHooks().hooks,
    slot,
    entryExists: () => Promise.resolve(true),
  });
  childMarks(bus, slot);
  const second = "general-purpose-fork-5e6f7081";
  const writing = runner.run({ ...START, settings: { effort: undefined, limits: ["Write"] } }, CTX);
  const running = runner.run({ ...START, settings: { effort: undefined, limits: ["Bash"] } }, CTX);
  await delegationOpened();
  const launches = [readForkLaunch(AGENT, slot), readForkLaunch(second, slot)];

  // act
  bus.respond(REQUEST_ID, DONE);
  const firstEnd = await writing;

  // assert
  assert.deepStrictEqual(launches, [
    { kind: "launch", launch: { rules: ["Write", "Agent", "Workflow"] } },
    { kind: "launch", launch: { rules: ["Bash", "Agent", "Workflow"] } },
  ]);
  assert.deepStrictEqual(firstEnd, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(
    [readForkLaunch(AGENT, slot), readForkLaunch(second, slot), bus.disposals()],
    [{ kind: "missing" }, { kind: "launch", launch: { rules: ["Bash", "Agent", "Workflow"] } }, 1],
  );
  bus.respond("5e6f7081-92a3-4b4c-8d5e-6f708192a3b4", DONE);
  assert.deepStrictEqual(await running, { kind: "result", status: "completed", text: "Done." });
});

test("FMRUN-04: two forks that wait at once each end with their own child's result", async () => {
  // arrange
  const second = "5e6f7081-92a3-4b4c-8d5e-6f708192a3b4";
  const ids = [REQUEST_ID, second];
  const slot = {};
  const bus = createSubagentBusFake({ owner: "registered", answer: "started" });
  childMarks(bus, slot);
  const runner = createForkRunner(bus, {
    env: {},
    createRequestId: () => ids.shift() ?? "",
    openLimits: () => [],
    hooks: recordingHooks().hooks,
    slot,
    entryExists: () => Promise.resolve(true),
  });
  const reading = runner.run(START, CTX);
  const reviewing = runner.run({ ...START, name: "demo-review" }, CTX);
  await delegationOpened();

  // act
  bus.respond(second, { status: "completed", result: { kind: "text", text: "Reviewed." } });
  bus.respond(REQUEST_ID, { status: "completed", result: { kind: "text", text: "Read." } });

  // assert
  assert.deepStrictEqual(
    [await reading, await reviewing],
    [
      { kind: "result", status: "completed", text: "Read." },
      { kind: "result", status: "completed", text: "Reviewed." },
    ],
  );
});

for (const { label, options, settle, end } of [
  {
    label: "a completed fork",
    options: { owner: "registered", answer: "terminal", terminal: DONE },
    settle: undefined,
    end: { kind: "result", status: "completed", text: "Done." },
  },
  {
    label: "a failed fork",
    options: {
      owner: "registered",
      answer: "terminal",
      terminal: { status: "failed", error: "boom" },
    },
    settle: undefined,
    end: { kind: "result", status: "failed", text: "boom" },
  },
  {
    label: "a cancelled fork",
    options: { owner: "registered", answer: "terminal", terminal: { status: "cancelled" } },
    settle: undefined,
    end: { kind: "result", status: "cancelled", text: "[Request interrupted by user]" },
  },
  {
    label: "a fork ended by a shutdown",
    options: { owner: "registered", answer: "started" },
    settle: (runner: ReturnType<typeof createForkRunner>) => {
      runner.endAll();
    },
    end: { kind: "shutdown" },
  },
  {
    label: "a fork whose registration is refused",
    options: { owner: "refused", refusal: "too many agents" },
    settle: undefined,
    end: { kind: "result", status: "failed", text: "too many agents" },
  },
  {
    label: "a fork whose start is unanswered",
    options: { owner: "registered" },
    settle: undefined,
    end: { kind: "inline", reason: "not-loaded" },
  },
] satisfies {
  label: string;
  options: SubagentBusFakeOptions;
  settle: ((runner: ReturnType<typeof createForkRunner>) => void) | undefined;
  end: unknown;
}[]) {
  test(`D-RG6-04: ${label} leaves no launch`, async () => {
    // arrange
    const slot = {};
    const { runner } = runnerOn(options, { slot });
    const start = { ...START, settings: { effort: undefined, limits: ["Write"] } };

    // act
    const running = runner.run(start, CTX);
    await delegationOpened();
    settle?.(runner);
    const ended = await running;

    // assert
    assert.deepStrictEqual([ended, readForkLaunch(AGENT, slot)], [end, { kind: "missing" }]);
  });
}

const UPDATE = "prompt-template:subagent:update";

const NOT_LOADED = "The child of this fork did not load its tool limits, so the fork failed.";

const LIMITED: ForkStart = { ...START, settings: { effort: undefined, limits: ["Write"] } };

test("D-RG6-04: a waiting fork checks the child entry file that ships with the extension", async () => {
  // arrange
  const bus = createSubagentBusFake({ owner: "registered", answer: "terminal", terminal: DONE });
  const slot = {};
  childMarks(bus, slot);
  const runner = createForkRunner(bus, {
    env: {},
    createRequestId: () => REQUEST_ID,
    openLimits: () => [],
    hooks: recordingHooks().hooks,
    slot,
  });

  // act
  const end = await runner.run(LIMITED, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(registeredAgent(bus).definition, {
    ...generalPurposeAgent(),
    ...CHILD_ENTRY,
  });
});

test("D-RG6-04: a fork with tool limits fails before it registers anything when the child entry file is missing", async () => {
  // arrange
  const slot = {};
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { slot, entryExists: () => Promise.resolve(false) },
  );

  // act
  const end = await runner.run(LIMITED, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: ENTRY_MISSING });
  assert.deepStrictEqual([bus.emitted, Reflect.ownKeys(slot)], [[], []]);
});

test("D-RG6-04: a fork with no rule runs without the child entry when the file is missing", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { entryExists: () => Promise.resolve(false), marks: false },
  );

  // act
  const end = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.deepStrictEqual(registeredAgent(bus).definition, generalPurposeAgent());
  assert.deepStrictEqual(logged, ["[fork] fork child entry missing"]);
});

test("D-RG6-04: a fork with tool limits is cancelled at the first update of its child's work when the child entry left no mark", async () => {
  // arrange
  const { hooks, calls } = recordingHooks();
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "started" },
    { hooks, marks: false },
  );
  const running = runner.run(LIMITED, CTX);
  await delegationOpened();
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 0 });
  const cancelledBeforeWork = bus.emitted.some(({ channel }) => channel === CANCEL);

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  const lastAfterWork = bus.emitted.at(-1);
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 2 });
  bus.respond(REQUEST_ID, { status: "cancelled" });
  const end = await running;

  // assert
  assert.deepStrictEqual(
    [cancelledBeforeWork, lastAfterWork],
    [false, { channel: CANCEL, data: IDS }],
  );
  assert.strictEqual(bus.emitted.filter(({ channel }) => channel === CANCEL).length, 1);
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: NOT_LOADED });
  assert.deepStrictEqual(
    calls.map(({ hook, child }) => [hook, child]),
    [
      ["started", CHILD],
      ["failed", { ...CHILD, error: NOT_LOADED }],
    ],
  );
});

for (const update of [
  { currentTool: "write" },
  { recentOutput: "Writing the notes." },
  { tokens: 12 },
]) {
  test(`D-RG6-04: an update with ${JSON.stringify(update)} shows the child's work`, async () => {
    // arrange
    const { bus, runner } = runnerOn({ owner: "registered", answer: "started" }, { marks: false });
    const running = runner.run(LIMITED, CTX);
    await delegationOpened();

    // act
    bus.emitRaw(UPDATE, { ...IDS, currentTool: "", recentOutput: "", tokens: 0, ...update });
    const last = bus.emitted.at(-1);
    bus.respond(REQUEST_ID, { status: "cancelled" });

    // assert
    assert.deepStrictEqual(last, { channel: CANCEL, data: IDS });
    assert.deepStrictEqual(await running, { kind: "result", status: "failed", text: NOT_LOADED });
  });
}

test("D-RG6-04: a fork with tool limits fails at its end when the child entry left no mark", async () => {
  // arrange
  const recorded = recordingHooks();
  const { runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: DONE },
    { hooks: recorded.hooks, marks: false },
  );

  // act
  const end = await runner.run(LIMITED, CTX);

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: NOT_LOADED });
  assert.deepStrictEqual(
    recorded.calls.map(({ hook }) => hook),
    ["started", "failed"],
  );
  assert.ok(!JSON.stringify([end, recorded.calls]).includes("Done."));
});

test("D-RG6-04: a fork whose child entry marked its launch ends with its child's answer", async () => {
  // arrange
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" });
  const running = runner.run(LIMITED, CTX);
  await delegationOpened();

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  bus.respond(REQUEST_ID, DONE);
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.ok(!bus.emitted.some(({ channel }) => channel === CANCEL));
});

test("D-RG6-04: a fork with no rule keeps its child's answer when the child entry left no mark", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { bus, runner } = runnerOn({ owner: "registered", answer: "started" }, { marks: false });
  const running = runner.run(START, CTX);
  await delegationOpened();

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  bus.respond(REQUEST_ID, DONE);
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "completed", text: "Done." });
  assert.ok(!bus.emitted.some(({ channel }) => channel === CANCEL));
  assert.deepStrictEqual(logged, ["[fork] fork child entry left no mark"]);
});

for (const { label, settings, rules } of [
  { label: "no tool limit", settings: undefined, rules: [] },
  {
    label: "a tool limit",
    settings: { effort: undefined, limits: ["Write"] },
    rules: ["Write", "Agent", "Workflow"],
  },
]) {
  for (const { offer, offersHooks, launch } of [
    { offer: "no offer of hooks", offersHooks: undefined, launch: { rules } },
    { offer: "an offer that does not stand", offersHooks: () => false, launch: { rules } },
    {
      offer: "a standing offer",
      offersHooks: () => true,
      launch: { rules, hooks: { claudeAgent: "Explore" } },
    },
  ]) {
    test(`D-FCH-03: a waiting fork with ${label} and ${offer} sets the launch ${JSON.stringify(launch)}`, async () => {
      // arrange
      const slot = {};
      const { bus, runner } = runnerOn(
        { owner: "registered", answer: "terminal", terminal: DONE },
        { slot, ...(offersHooks === undefined ? {} : { offersHooks }) },
      );
      const launches: unknown[] = [];
      bus.on(REQUEST, (data) => {
        launches.push(readForkLaunch((data as { agent: string }).agent, slot));
      });

      // act
      await runner.run({ ...START, fork: { agent: "Explore", waits: true }, settings }, CTX);

      // assert
      assert.deepStrictEqual(launches, [{ kind: "launch", launch }]);
    });
  }
}

test("D-FCH-03: each waiting fork asks for the offer once, and a background fork does not ask", async () => {
  // arrange
  let asked = 0;
  const { bus, runner } = runnerOn(
    {
      owner: "registered",
      answer: "terminal",
      terminal: DONE,
      spawn: "launched",
      asyncId: "run-7",
    },
    {
      offersHooks: () => {
        asked += 1;
        return true;
      },
    },
  );

  // act
  await runner.run(BACKGROUND_START, CTX);
  const askedInBackground = asked;
  await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual([askedInBackground, asked], [0, 1]);
  assert.strictEqual(bus.disposals(), 1);
});

const OFFERED = { offersHooks: () => true };

// The hooks that a recording saw, in order.
function hooksOf(calls: readonly HookCall[]): string[] {
  return calls.map(({ hook }) => hook);
}

test("D-FCH-04: a fork that may run its own hooks reports its start at the first update that shows work, once", async () => {
  // arrange
  const recording = recordingHooks();
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "started" },
    { ...OFFERED, hooks: recording.hooks },
  );
  const running = runner.run(START, CTX);
  await delegationOpened();
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 0 });
  const beforeWork = hooksOf(recording.calls);

  // act
  bus.emitRaw(UPDATE, { ...IDS, recentOutput: "Reading." });
  const atWork = hooksOf(recording.calls);
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  bus.respond(REQUEST_ID, DONE);
  await running;

  // assert
  assert.deepStrictEqual([beforeWork, atWork], [[], ["started"]]);
  assert.deepStrictEqual(recording.calls, [
    { hook: "started", ctx: CTX, child: CHILD },
    { hook: "stopped", ctx: CTX, child: { ...CHILD, finalOutput: "Done.", runId: undefined } },
  ]);
});

for (const { terminal, end } of [
  { terminal: DONE, end: "stopped" },
  { terminal: { status: "failed", error: "boom" }, end: "failed" },
]) {
  test(`D-FCH-04: a fork that showed no work reports its start at its end, before ${end}`, async () => {
    // arrange
    const recording = recordingHooks();
    const { runner } = runnerOn(
      { owner: "registered", answer: "terminal", terminal },
      { ...OFFERED, hooks: recording.hooks },
    );

    // act
    await runner.run(START, CTX);

    // assert
    assert.deepStrictEqual(hooksOf(recording.calls), ["started", end]);
  });
}

// Hooks whose start waits until the case releases it.
function heldStart(): {
  readonly hooks: ForkHookObserver;
  readonly calls: HookCall[];
  readonly release: () => void;
} {
  const recording = recordingHooks();
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    calls: recording.calls,
    release: () => {
      release();
    },
    hooks: {
      ...recording.hooks,
      started: async (ctx, child) => {
        await recording.hooks.started(ctx, child);
        await held;
      },
    },
  };
}

test("D-FCH-04: the end of a fork waits for the start that its work reported", async () => {
  // arrange
  const recording = heldStart();
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "started" },
    { ...OFFERED, hooks: recording.hooks },
  );
  const running = runner.run(START, CTX);
  await delegationOpened();
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  bus.respond(REQUEST_ID, DONE);
  await delegationOpened();
  const whileHeld = hooksOf(recording.calls);

  // act
  recording.release();
  await running;

  // assert
  assert.deepStrictEqual(whileHeld, ["started"]);
  assert.deepStrictEqual(hooksOf(recording.calls), ["started", "stopped"]);
});

for (const { label, halt, end } of [
  {
    label: "a stop",
    halt: (stop: AbortController) => {
      stop.abort();
    },
    end: { kind: "result", status: "cancelled", text: "[Request interrupted by user]" },
  },
  {
    label: "a shutdown",
    halt: (_stop: AbortController, runner: ReturnType<typeof createForkRunner>) => {
      runner.endAll();
    },
    end: { kind: "shutdown" },
  },
]) {
  for (const { moment, updates, responses, reported } of [
    { moment: "before any work", updates: [], responses: [], reported: [] },
    {
      moment: "while the hooks of its start run",
      updates: [{ toolCount: 1 }],
      responses: [],
      reported: ["started"],
    },
    {
      moment: "after its child ended, while the hooks of its start run",
      updates: [{ toolCount: 1 }],
      responses: [DONE],
      reported: ["started"],
    },
  ]) {
    test(`D-FCH-04: a fork that ${label} ends ${moment} ends at once and reports ${JSON.stringify(reported)}`, async () => {
      // arrange
      const recording = heldStart();
      const { bus, runner } = runnerOn(
        { owner: "registered", answer: "started" },
        { ...OFFERED, hooks: recording.hooks },
      );
      const stop = new AbortController();
      const running = runner.run({ ...START, stop: stop.signal }, CTX);
      await delegationOpened();
      for (const update of updates) {
        bus.emitRaw(UPDATE, { ...IDS, ...update });
      }

      for (const response of responses) {
        bus.respond(REQUEST_ID, response);
      }

      await delegationOpened();

      // act
      halt(stop, runner);
      const ended = await running;

      // assert
      assert.deepStrictEqual(ended, end);
      assert.deepStrictEqual(hooksOf(recording.calls), reported);
    });
  }
}

test("D-FCH-04: a limited fork whose child did not load its entry reports its start and its failure", async () => {
  // arrange
  const recording = recordingHooks();
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "started" },
    { ...OFFERED, hooks: recording.hooks, marks: false },
  );
  const running = runner.run(LIMITED, CTX);
  await delegationOpened();

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });
  bus.respond(REQUEST_ID, { status: "cancelled" });
  const end = await running;

  // assert
  assert.deepStrictEqual(end, { kind: "result", status: "failed", text: NOT_LOADED });
  assert.deepStrictEqual(
    recording.calls.map(({ hook, child }) => [hook, child]),
    [
      ["started", CHILD],
      ["failed", { ...CHILD, error: NOT_LOADED }],
    ],
  );
});

for (const waits of [true, false]) {
  test(`D-RG6-03: a fork ${waits ? "that waits" : "in the background"} whose plugin agent cannot be read fails and registers nothing`, async (t) => {
    // arrange
    const cwd = await reviewerScope(t);
    await writeFile(
      path.join(process.env.PI_CODING_AGENT_DIR ?? "", "pi-claude-marketplace/agents-index.json"),
      "{ not json",
    );
    const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

    // act
    const end = await runner.run({ ...START, cwd, fork: { agent: "demo:reviewer", waits } }, CTX);

    // assert
    assert.deepStrictEqual(end, {
      kind: "result",
      status: "failed",
      text: "The installed agent of this fork cannot be read, so the fork failed.",
    });
    assert.deepStrictEqual(bus.emitted, []);
  });
}

test("a child that reaches its own limit reports a partial result instead of a generic failure", async () => {
  // arrange
  const slot = {};
  const { bus, runner } = runnerOn(
    { owner: "registered", answer: "terminal", terminal: { status: "failed", error: "aborted" } },
    { slot, offersHooks: () => true },
  );
  bus.on(REQUEST, () => {
    const read = readForkLaunch(AGENT, slot);
    assert.strictEqual(read.kind, "launch");
    recordForkLimit(read.launch, 2);
  });

  // act
  const result = await runner.run(START, CTX);

  // assert
  assert.deepStrictEqual(result, {
    kind: "result",
    status: "completed",
    text: "Partial result: this agent stopped at its 2-turn limit before finishing.",
  });
});

test("a fork refuses an agent with only unknown tools before registering it", async (t) => {
  // arrange
  const cwd = await reviewerScope(t, "unknownTools: Missing\n");
  const { bus, runner } = runnerOn({ owner: "registered", answer: "terminal", terminal: DONE });

  // act
  const result = await runner.run(
    { ...START, cwd, fork: { agent: "demo:reviewer", waits: true } },
    CTX,
  );

  // assert
  assert.deepStrictEqual(
    [result, registrations(bus)],
    [
      {
        kind: "result",
        status: "failed",
        text: 'Agent "demo:reviewer" cannot start. Unknown tools: Missing.',
      },
      0,
    ],
  );
});
