import assert from "node:assert/strict";
import test from "node:test";

import { It, mock, verify, when } from "strong-mock";

import {
  createSubagentBus,
  delegate,
  registerRuntimeAgent,
  spawnBackground,
  watchAsyncRun,
} from "../../extensions/pi-claude-marketplace/platform/subagent-bus.ts";

import { captureDebugLog } from "./debug-log-capture.ts";
import { createSubagentBusFake } from "./subagent-bus-fake.ts";

import type {
  PiEventBus,
  PiEventSource,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { SubagentBus } from "../../extensions/pi-claude-marketplace/platform/subagent-bus.ts";

const STARTED_RUN = "subagent:async-started";
const COMPLETED_RUN = "subagent:async-complete";

// A bus reader whose handlers `publish` (a start) and `complete` (an end) call,
// each on its own channel, as Pi's bus does; any other channel fails the case.
function busWithPublisher(): {
  readonly bus: SubagentBus;
  readonly publish: (data: unknown) => void;
  readonly complete: (data: unknown) => void;
} {
  const handlers = new Map<string, ((data: unknown) => void)[]>([
    [STARTED_RUN, []],
    [COMPLETED_RUN, []],
  ]);
  const events = {
    on: (channel: string, handler: (data: unknown) => void) => {
      const channelHandlers = handlers.get(channel);
      if (channelHandlers === undefined) {
        throw new Error(`unexpected subscription to ${channel}`);
      }

      channelHandlers.push(handler);
      return () => undefined;
    },
  } satisfies PiEventSource;
  const bus = createSubagentBus(events);
  const send = (channel: string, data: unknown): void => {
    for (const handler of handlers.get(channel) ?? []) {
      handler(data);
    }
  };

  return {
    bus,
    publish: (data) => {
      send(STARTED_RUN, data);
    },
    complete: (data) => {
      send(COMPLETED_RUN, data);
    },
  };
}

// The number of times the idle listeners of `bus` ran, read through `count`.
function idleCounter(bus: SubagentBus): { readonly count: () => number } {
  let calls = 0;
  bus.onBackgroundIdle(() => {
    calls += 1;
  });
  return { count: () => calls };
}

test("HEVT-07: subscribes once each to subagent:async-started and subagent:async-complete and knows no run before a payload", () => {
  // arrange
  const events = mock<PiEventSource>({ exactParams: true, name: "event source" });
  const handler = It.willCapture<(data: unknown) => void>("async-started handler");
  when(() => events.on("subagent:async-started", handler))
    .thenReturn(() => undefined)
    .times(1);
  const endHandler = It.willCapture<(data: unknown) => void>("async-complete handler");
  when(() => events.on("subagent:async-complete", endHandler))
    .thenReturn(() => undefined)
    .times(1);

  // act
  const bus = createSubagentBus(events);

  // assert
  assert.strictEqual(bus.isBackgroundRun("run-1"), false);
  verify(events);
});

test("HEVT-07: a payload whose id is a string records that run and no other", () => {
  // arrange
  const { bus, publish } = busWithPublisher();

  // act
  publish({
    id: "run-1",
    toolCallId: "call-1",
    workflowKey: "task-1",
    parentWorkflowRunId: "call-1",
    mode: "single",
    pid: 42,
  });

  // assert
  assert.deepStrictEqual(
    ["run-1", "run-2", "call-1", "task-1"].map((id) => bus.isBackgroundRun(id)),
    [true, false, false, false],
  );
});

const throwingGetter = Object.defineProperty({}, "id", {
  enumerable: true,
  get() {
    throw new Error("hostile payload");
  },
});

for (const { label, payload } of [
  { label: "an id that is not a string", payload: { id: 7 } },
  { label: "no id", payload: { toolCallId: "run-1" } },
  { label: "a tool call id that is not a string", payload: { id: "run-1", toolCallId: 7 } },
  { label: "a workflow key that is not a string", payload: { id: "run-1", workflowKey: 7 } },
  {
    label: "a parent workflow run id that is not a string",
    payload: { id: "run-1", parentWorkflowRunId: 7 },
  },
  { label: "a payload that is not an object", payload: "run-1" },
  { label: "a throwing getter", payload: throwingGetter },
]) {
  test(`D-RG4-04: a payload with ${label} records nothing and does not throw`, () => {
    // arrange
    const { bus, publish } = busWithPublisher();

    // act
    publish(payload);

    // assert
    assert.strictEqual(bus.isBackgroundRun("run-1"), false);
  });
}

test("D-RG4-04: the 257th run id drops the oldest", () => {
  // arrange
  const { bus, publish } = busWithPublisher();
  for (let index = 0; index < 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  // act
  publish({ id: "run-256" });

  // assert
  assert.deepStrictEqual(
    ["run-0", "run-1", "run-256"].map((id) => bus.isBackgroundRun(id)),
    [false, true, true],
  );
});

test("D-RG4-04: a run id announced again takes no second place", () => {
  // arrange
  const { bus, publish } = busWithPublisher();
  for (let index = 0; index < 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  // act
  publish({ id: "run-5" });

  // assert
  assert.deepStrictEqual(
    ["run-0", "run-5", "run-255"].map((id) => bus.isBackgroundRun(id)),
    [true, true, true],
  );
});

test("D-RG9-01: a background run that starts and ends runs each idle listener once", () => {
  // arrange
  const events = createSubagentBusFake();
  const bus = createSubagentBus(events);
  let idleCalls = 0;
  bus.onBackgroundIdle(() => {
    idleCalls += 1;
  });
  events.started("run-1");
  const runningAtStart = { running: bus.backgroundRunning(), idleCalls };

  // act
  events.complete("run-1", "worker");

  // assert
  assert.deepStrictEqual(
    {
      runningAtStart,
      running: bus.backgroundRunning(),
      idleCalls,
      known: bus.isBackgroundRun("run-1"),
    },
    { runningAtStart: { running: true, idleCalls: 0 }, running: false, idleCalls: 1, known: true },
  );
});

test("D-RG9-01: an idle listener that throws writes one debug line and the next listener still runs", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const events = createSubagentBusFake();
  const bus = createSubagentBus(events);
  let laterCalls = 0;
  bus.onBackgroundIdle(() => {
    throw new Error("listener failed");
  });
  bus.onBackgroundIdle(() => {
    laterCalls += 1;
  });
  events.started("run-1");

  // act
  events.complete("run-1", "worker");

  // assert
  assert.deepStrictEqual(
    { logged, laterCalls },
    { logged: ["[hooks] background idle listener failed: listener failed"], laterCalls: 1 },
  );
});

test("D-RG9-01: a removed idle listener does not run at the next idle", () => {
  // arrange
  const events = createSubagentBusFake();
  const bus = createSubagentBus(events);
  let idleCalls = 0;
  const remove = bus.onBackgroundIdle(() => {
    idleCalls += 1;
  });
  events.started("run-1");
  remove();

  // act
  events.complete("run-1", "worker");

  // assert
  assert.strictEqual(idleCalls, 0);
});

test("D-RG9-01: no background run is running before a start", () => {
  // arrange
  const { bus } = busWithPublisher();

  // act
  const running = bus.backgroundRunning();

  // assert
  assert.strictEqual(running, false);
});

for (const { label, payload } of [
  { label: "a string runId", payload: { runId: "run-1", agent: "worker" } },
  { label: "only a string id", payload: { id: "run-1" } },
  { label: "a runId and a different id", payload: { runId: "run-1", id: "run-2" } },
  { label: "a runId that is not a string and a string id", payload: { runId: 7, id: "run-1" } },
]) {
  test(`D-RG9-01: a completion with ${label} ends the run and runs the idle listener`, () => {
    // arrange
    const { bus, publish, complete } = busWithPublisher();
    const idle = idleCounter(bus);
    publish({ id: "run-1" });

    // act
    complete(payload);

    // assert
    assert.deepStrictEqual(
      { running: bus.backgroundRunning(), idleCalls: idle.count() },
      { running: false, idleCalls: 1 },
    );
  });
}

const throwingRunId = Object.defineProperty({}, "runId", {
  enumerable: true,
  get() {
    throw new Error("hostile payload");
  },
});

for (const { label, payload } of [
  { label: "an unknown run", payload: { runId: "run-9", id: "run-9" } },
  { label: "no string runId or id", payload: { runId: 7, id: 8 } },
  { label: "no run id at all", payload: { agent: "worker" } },
  { label: "a payload that is not an object", payload: "run-1" },
  { label: "a throwing getter", payload: throwingRunId },
]) {
  test(`D-RG9-01: a completion of ${label} changes nothing and runs no idle listener`, () => {
    // arrange
    const { bus, publish, complete } = busWithPublisher();
    const idle = idleCounter(bus);
    publish({ id: "run-1" });

    // act
    complete(payload);

    // assert
    assert.deepStrictEqual(
      { running: bus.backgroundRunning(), idleCalls: idle.count() },
      { running: true, idleCalls: 0 },
    );
  });
}

test("D-RG9-01: a completion while no run is running runs no idle listener", () => {
  // arrange
  const { bus, complete } = busWithPublisher();
  const idle = idleCounter(bus);

  // act
  complete({ runId: "run-1" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: false, idleCalls: 0 },
  );
});

test("D-RG9-01: the end of the first of two runs keeps a run running and runs no idle listener", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  const idle = idleCounter(bus);
  publish({ id: "run-1" });
  publish({ id: "run-2" });

  // act
  complete({ runId: "run-1" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: true, idleCalls: 0 },
  );
});

test("D-RG9-01: the end of the second of two runs runs the idle listener once", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  const idle = idleCounter(bus);
  publish({ id: "run-1" });
  publish({ id: "run-2" });
  complete({ runId: "run-1" });

  // act
  complete({ runId: "run-2" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: false, idleCalls: 1 },
  );
});

test("D-RG9-01: a run announced twice ends with one completion", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  const idle = idleCounter(bus);
  publish({ id: "run-1" });
  publish({ id: "run-1" });

  // act
  complete({ runId: "run-1" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: false, idleCalls: 1 },
  );
});

// The start of a workflow's child and its end, in the fields that
// pi-subagents sends: the start from `executeAsyncSingle`, the end of an
// awaited child from `emitWorkflowAwaitedChildComplete`, and the end of a
// child that its workflow does not await from the result watcher, which sends
// the runner's result with `runId`.
const WORKFLOW_CHILD_START = {
  id: "child-1",
  pid: 42,
  sessionId: "session-1",
  mode: "single",
  agent: "worker",
  asyncDir: "/runs/child-1",
  parentWorkflowRunId: "workflow-1",
  workflowKey: "step-1",
};

for (const { label, end } of [
  {
    label: "an awaited workflow child",
    end: {
      id: "child-1",
      runId: "child-1",
      sessionId: "session-1",
      agent: "worker",
      mode: "single",
      state: "complete",
      success: true,
      triggerTurn: false,
      awaitedByWorkflow: true,
      parentWorkflowRunId: "workflow-1",
    },
  },
  {
    label: "a workflow child that its workflow does not await",
    end: {
      id: "child-1",
      runId: "child-1",
      agent: "worker",
      mode: "single",
      success: true,
      state: "complete",
      parentWorkflowRunId: "workflow-1",
      workflowKey: "step-1",
      sessionId: "session-1",
      triggerTurn: true,
      intercomDelivered: false,
    },
  },
]) {
  test(`D-RG9-01: ${label} holds the running list until its end`, () => {
    // arrange
    const { bus, publish, complete } = busWithPublisher();
    const idle = idleCounter(bus);
    publish(WORKFLOW_CHILD_START);
    const atStart = { running: bus.backgroundRunning(), idleCalls: idle.count() };

    // act
    complete(end);

    // assert
    assert.deepStrictEqual(
      {
        atStart,
        running: bus.backgroundRunning(),
        idleCalls: idle.count(),
        known: bus.isBackgroundRun("child-1"),
      },
      { atStart: { running: true, idleCalls: 0 }, running: false, idleCalls: 1, known: true },
    );
  });
}

test("D-RG9-01: after 257 starts drop a run, the end of every run still reads as running and runs no idle listener", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  const idle = idleCounter(bus);
  for (let index = 0; index <= 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  for (let index = 0; index < 256; index += 1) {
    complete({ runId: `run-${index}` });
  }

  // act
  complete({ runId: "run-256" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: true, idleCalls: 0 },
  );
});

test("D-RG9-01: 256 starts drop no run, so the end of the last one runs the idle listener once", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  const idle = idleCounter(bus);
  for (let index = 0; index < 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  for (let index = 0; index < 255; index += 1) {
    complete({ runId: `run-${index}` });
  }

  // act
  complete({ runId: "run-255" });

  // assert
  assert.deepStrictEqual(
    { running: bus.backgroundRunning(), idleCalls: idle.count() },
    { running: false, idleCalls: 1 },
  );
});

test("D-RG9-01: isBackgroundRun keeps a run after its completion", () => {
  // arrange
  const { bus, publish, complete } = busWithPublisher();
  publish({ id: "run-1" });

  // act
  complete({ runId: "run-1" });

  // assert
  assert.strictEqual(bus.isBackgroundRun("run-1"), true);
});

const REGISTER = "pi-subagents:runtime-agent-register:v1";
const REQUEST = "prompt-template:subagent:request";
const STARTED = "prompt-template:subagent:started";
const RESPONSE = "prompt-template:subagent:response";
const CANCEL = "prompt-template:subagent:cancel";

const DEFINITION = { description: "d", systemPrompt: "p" };

const IDS = { requestId: "r-1", ownerRunId: "session-1", nodeId: "fork-r-1" };

const DELEGATION = { ...IDS, agent: "general-purpose-fork-r-1", task: "Do it.", cwd: "/work" };

// `base` with a `key` whose getter throws.
function throwingField(base: object, key: string): object {
  return Object.defineProperty({ ...base }, key, {
    enumerable: true,
    get() {
      throw new Error("hostile result");
    },
  });
}

function revokedProxy(): object {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  return proxy;
}

test("FMRUN-04: a registration that no owner answers is no-owner", () => {
  // arrange
  const bus = createSubagentBusFake();

  // act
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);

  // assert
  assert.deepStrictEqual(registration, { kind: "no-owner" });
  assert.deepStrictEqual(bus.emitted, [
    { channel: REGISTER, data: { version: 1, name: "agent-1", definition: DEFINITION } },
  ]);
});

test("FMRUN-04: a refused registration carries the owner's message", () => {
  // arrange
  const bus = createSubagentBusFake({ owner: "refused", refusal: "too many agents" });

  // act
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);

  // assert
  assert.deepStrictEqual(registration, { kind: "refused", reason: "too many agents" });
});

for (const { label, result } of [
  { label: "a result that is not an object", result: "ok" },
  { label: "an ok result with no registration", result: { ok: true } },
  { label: "an ok result whose dispose is no function", result: { ok: true, registration: {} } },
  { label: "a refusal without an error", result: { ok: false, error: "no" } },
  { label: "a result whose registration getter throws", result: throwingField({}, "registration") },
  { label: "a refusal whose error getter throws", result: throwingField({ ok: false }, "error") },
  { label: "a revoked proxy", result: revokedProxy() },
]) {
  test(`FMRUN-04: ${label} reads as no owner`, () => {
    // arrange
    const events = {
      on: () => () => undefined,
      emit: (_channel: string, data: unknown) => {
        (data as Record<string, unknown>).result = result;
      },
    };

    // act
    const registration = registerRuntimeAgent(events, "agent-1", DEFINITION);

    // assert
    assert.deepStrictEqual(registration, { kind: "no-owner" });
  });
}

test("FMRUN-04 / T-06-04: a registration disposes pi-subagents' registration once", () => {
  // arrange
  const bus = createSubagentBusFake({ owner: "registered" });
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);
  assert.strictEqual(registration.kind, "registered");

  // act
  registration.dispose();
  registration.dispose();

  // assert
  assert.strictEqual(bus.disposals(), 1);
});

test("NFR-2: a dispose that throws gives one debug line and no throw", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ owner: "registered", disposeThrows: true });
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);
  assert.strictEqual(registration.kind, "registered");

  // act
  registration.dispose();
  registration.dispose();

  // assert
  assert.deepStrictEqual(logged, ["[fork] runtime agent agent-1 dispose failed: dispose failed"]);
});

test("FMRUN-04: a delegation sends a fresh text request and answers with the child's text", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });

  // act
  const delegation = delegate(bus, DELEGATION);
  bus.respond("r-1", { status: "completed", result: { kind: "text", text: "Done." } });

  // assert
  assert.strictEqual(delegation.kind, "answered");
  assert.deepStrictEqual(await delegation.response, {
    status: "completed",
    text: "Done.",
    error: undefined,
    runId: undefined,
  });
  assert.deepStrictEqual(bus.emitted.slice(0, 1), [
    {
      channel: REQUEST,
      data: {
        ...DELEGATION,
        context: "fresh",
        intercomBridge: { mode: "off" },
        result: { kind: "text" },
      },
    },
  ]);
});

test("FMRUN-04: a delegation passes the thinking level it is given", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });

  // act
  delegate(bus, { ...DELEGATION, thinking: "high" });

  // assert
  assert.deepStrictEqual(bus.emitted[0], {
    channel: REQUEST,
    data: {
      ...DELEGATION,
      context: "fresh",
      thinking: "high",
      intercomBridge: { mode: "off" },
      result: { kind: "text" },
    },
  });
});

test("FMRUN-04: a terminal response during the emit answers the delegation", async () => {
  // arrange
  const bus = createSubagentBusFake({
    answer: "terminal",
    terminal: { status: "failed", error: "boom", result: { kind: "structured", value: 1 } },
  });

  // act
  const delegation = delegate(bus, DELEGATION);

  // assert
  assert.strictEqual(delegation.kind, "answered");
  assert.deepStrictEqual(await delegation.response, {
    status: "failed",
    text: "",
    error: "boom",
    runId: undefined,
  });
  assert.deepStrictEqual([bus.listenerCount(STARTED), bus.listenerCount(RESPONSE)], [0, 0]);
});

test("FMRUN-04: a delegation that gets no answer during the emit is unanswered and cancelled", () => {
  // arrange
  const bus = createSubagentBusFake();

  // act
  const delegation = delegate(bus, DELEGATION);

  // assert
  assert.deepStrictEqual(delegation, { kind: "unanswered" });
  assert.deepStrictEqual(bus.emitted.slice(1), [{ channel: CANCEL, data: IDS }]);
  assert.deepStrictEqual([bus.listenerCount(STARTED), bus.listenerCount(RESPONSE)], [0, 0]);
});

for (const changed of ["requestId", "ownerRunId", "nodeId"] as const) {
  test(`T-06-01: a started event with another ${changed} does not answer the delegation`, () => {
    // arrange
    const bus = createSubagentBusFake();
    bus.on(REQUEST, () => {
      bus.emitRaw(STARTED, { ...IDS, [changed]: "other" });
    });

    // act
    const delegation = delegate(bus, DELEGATION);

    // assert
    assert.deepStrictEqual(delegation, { kind: "unanswered" });
  });

  test(`T-06-01: a response with another ${changed} leaves the delegation open`, async () => {
    // arrange
    const bus = createSubagentBusFake({ answer: "started" });
    const delegation = delegate(bus, DELEGATION);
    assert.strictEqual(delegation.kind, "answered");

    // act
    bus.emitRaw(RESPONSE, { ...IDS, [changed]: "other", status: "completed" });
    bus.respond("r-1", { status: "cancelled" });

    // assert
    assert.deepStrictEqual(await delegation.response, {
      status: "cancelled",
      text: "",
      error: undefined,
      runId: undefined,
    });
  });
}

test("FMRUN-04: cancel sends exactly the three ids, and close removes the listeners", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  delegation.cancel();
  delegation.close();

  // assert
  assert.deepStrictEqual(bus.emitted.slice(2), [{ channel: CANCEL, data: IDS }]);
  assert.deepStrictEqual([bus.listenerCount(STARTED), bus.listenerCount(RESPONSE)], [0, 0]);
});

test("NFR-2: registerRuntimeAgent when its emit throws disposes the held registration and is no-owner", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ owner: "registered", throwOn: REGISTER });

  // act
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);

  // assert
  assert.deepStrictEqual(registration, { kind: "no-owner" });
  assert.strictEqual(bus.disposals(), 1);
  assert.deepStrictEqual(logged, [
    `[fork] runtime agent agent-1 not registered: emit on ${REGISTER} failed`,
  ]);
});

test("NFR-2: registerRuntimeAgent when its emit throws before an answer is no-owner", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ throwOn: REGISTER });

  // act
  const registration = registerRuntimeAgent(bus, "agent-1", DEFINITION);

  // assert
  assert.deepStrictEqual(registration, { kind: "no-owner" });
  assert.deepStrictEqual(logged, [
    `[fork] runtime agent agent-1 not registered: emit on ${REGISTER} failed`,
  ]);
});

test("NFR-2: delegate when its emit throws cancels, removes its listeners, and is unanswered", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ answer: "started", throwOn: REQUEST });

  // act
  const delegation = delegate(bus, DELEGATION);

  // assert
  assert.deepStrictEqual(delegation, { kind: "unanswered" });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REQUEST, STARTED, CANCEL],
  );
  assert.deepStrictEqual(bus.emitted[2]?.data, IDS);
  assert.deepStrictEqual([bus.listenerCount(STARTED), bus.listenerCount(RESPONSE)], [0, 0]);
  assert.deepStrictEqual(logged, [`[fork] delegation r-1 not sent: emit on ${REQUEST} failed`]);
});

test("NFR-2: the cancel when its emit throws gives one debug line and no throw", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ answer: "started", throwOn: CANCEL });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  delegation.cancel();

  // assert
  assert.deepStrictEqual(logged, [`[fork] delegation r-1 cancel failed: emit on ${CANCEL} failed`]);
});

test("T-06-01: a doubled response leaves the first result", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  bus.respond("r-1", { status: "completed", result: { kind: "text", text: "First." } });
  bus.respond("r-1", { status: "completed", result: { kind: "text", text: "Second." } });

  // assert
  assert.deepStrictEqual(await delegation.response, {
    status: "completed",
    text: "First.",
    error: undefined,
    runId: undefined,
  });
});

test("D-RG6-03: a response carries the run id that pi-subagents gave the child", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  bus.emitRaw(RESPONSE, {
    ...IDS,
    status: "completed",
    runId: "run-7",
    result: { kind: "text", text: "Done." },
  });

  // assert
  assert.deepStrictEqual(await delegation.response, {
    status: "completed",
    text: "Done.",
    error: undefined,
    runId: "run-7",
  });
});

test("D-RG6-03: a response whose run id is of another type keeps its end and has no run id", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  bus.emitRaw(RESPONSE, { ...IDS, status: "failed", error: "boom", runId: 7 });

  // assert
  assert.deepStrictEqual(await delegation.response, {
    status: "failed",
    text: "",
    error: "boom",
    runId: undefined,
  });
});

test("T-06-01: a response after close reaches no listener and settles nothing", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");
  let settled = false;
  void delegation.response.then(() => {
    settled = true;
  });
  delegation.close();

  // act
  bus.respond("r-1", { status: "completed", result: { kind: "text", text: "Late." } });
  await new Promise(setImmediate);

  // assert
  assert.deepStrictEqual(
    [settled, bus.listenerCount(STARTED), bus.listenerCount(RESPONSE)],
    [false, 0, 0],
  );
});

const THROWING_GETTER = Object.defineProperty({ ...IDS }, "status", {
  enumerable: true,
  get: () => {
    throw new Error("hostile getter");
  },
});

for (const { label, payload } of [
  { label: "a missing status", payload: { ...IDS } },
  { label: "a status of another type", payload: { ...IDS, status: 5 } },
  { label: "an unknown status", payload: { ...IDS, status: "done" } },
  {
    label: "a text result of another type",
    payload: { ...IDS, status: "completed", result: { kind: "text", text: 1 } },
  },
  { label: "a getter that throws", payload: THROWING_GETTER },
]) {
  test(`T-06-01: a response with ${label} settles as failed, with one debug line`, async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const bus = createSubagentBusFake({ answer: "started" });
    const delegation = delegate(bus, DELEGATION);
    assert.strictEqual(delegation.kind, "answered");

    // act
    bus.emitRaw(RESPONSE, payload);
    bus.respond("r-1", { status: "cancelled" });

    // assert
    assert.deepStrictEqual(await delegation.response, {
      status: "failed",
      text: "",
      error: "pi-subagents sent a response that cannot be read.",
      runId: undefined,
    });
    assert.deepStrictEqual(lines, ["[fork] delegation r-1 response malformed"]);
  });
}

test("T-06-01: a response of another run that cannot be read does not settle the delegation", async (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, DELEGATION);
  assert.strictEqual(delegation.kind, "answered");

  // act
  bus.emitRaw(RESPONSE, { ...IDS, nodeId: "another", status: "unknown" });
  bus.respond("r-1", { status: "cancelled" });

  // assert
  assert.strictEqual((await delegation.response).status, "cancelled");
  assert.deepStrictEqual(lines, []);
});

test("T-06-01: a started event with a getter that throws does not answer the delegation", () => {
  // arrange
  const bus = createSubagentBusFake();
  bus.on(REQUEST, () => {
    bus.emitRaw(
      STARTED,
      Object.defineProperty({ ...IDS }, "nodeId", {
        enumerable: true,
        get: () => {
          throw new Error("hostile getter");
        },
      }),
    );
  });

  // act
  const delegation = delegate(bus, DELEGATION);

  // assert
  assert.deepStrictEqual(delegation, { kind: "unanswered" });
});

const UPDATE = "prompt-template:subagent:update";

// An update listener that records each update and the cancel it was given.
function recordingUpdates(): {
  readonly updates: unknown[];
  readonly cancels: (() => void)[];
  readonly onUpdate: (update: unknown, cancel: () => void) => void;
} {
  const updates: unknown[] = [];
  const cancels: (() => void)[] = [];
  return {
    updates,
    cancels,
    onUpdate: (update, cancel) => {
      updates.push(update);
      cancels.push(cancel);
    },
  };
}

test("D-RG6-04: an update of the delegation reaches the listener inside its emit", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const { updates, onUpdate } = recordingUpdates();
  delegate(bus, DELEGATION, onUpdate);

  // act
  bus.emitRaw(UPDATE, {
    ...IDS,
    toolCount: 2,
    currentTool: "read",
    recentOutput: "Reading.",
    tokens: 40,
    model: "demo",
  });

  // assert
  assert.deepStrictEqual(updates, [
    { toolCount: 2, currentTool: "read", recentOutput: "Reading.", tokens: 40 },
  ]);
});

test("D-RG6-04: an update that leaves the progress out reads each field as undefined", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const { updates, onUpdate } = recordingUpdates();
  delegate(bus, DELEGATION, onUpdate);

  // act
  bus.emitRaw(UPDATE, IDS);

  // assert
  assert.deepStrictEqual(updates, [
    { toolCount: undefined, currentTool: undefined, recentOutput: undefined, tokens: undefined },
  ]);
});

test("D-RG6-04: the cancel an update gives sends the cancel marker before it returns", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  delegate(bus, DELEGATION, (_update, cancel) => {
    cancel();
  });

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });

  // assert
  assert.deepStrictEqual(bus.emitted.at(-1), { channel: CANCEL, data: IDS });
});

for (const { label, payload } of [
  { label: "another requestId", payload: { ...IDS, requestId: "other" } },
  { label: "another ownerRunId", payload: { ...IDS, ownerRunId: "other" } },
  { label: "another nodeId", payload: { ...IDS, nodeId: "other" } },
  { label: "a toolCount of another type", payload: { ...IDS, toolCount: "1" } },
  { label: "a currentTool of another type", payload: { ...IDS, currentTool: 1 } },
  { label: "a recentOutput of another type", payload: { ...IDS, recentOutput: [] } },
  { label: "tokens of another type", payload: { ...IDS, tokens: "40" } },
  {
    label: "a getter that throws",
    payload: Object.defineProperty({ ...IDS }, "toolCount", {
      enumerable: true,
      get: () => {
        throw new Error("hostile getter");
      },
    }),
  },
]) {
  test(`T-06-01: an update with ${label} reaches no listener`, () => {
    // arrange
    const bus = createSubagentBusFake({ answer: "started" });
    const { updates, onUpdate } = recordingUpdates();
    delegate(bus, DELEGATION, onUpdate);

    // act
    bus.emitRaw(UPDATE, payload);

    // assert
    assert.deepStrictEqual(updates, []);
  });
}

test("D-RG6-04: an update after the response settles reaches no listener", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const { updates, onUpdate } = recordingUpdates();
  const delegation = delegate(bus, DELEGATION, onUpdate);
  bus.respond("r-1", { status: "completed" });
  assert.strictEqual(delegation.kind, "answered");
  await delegation.response;

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });

  // assert
  assert.deepStrictEqual([updates, bus.listenerCount(UPDATE)], [[], 0]);
});

test("D-RG6-04: close and an unanswered delegation remove the update listener", () => {
  // arrange
  const answered = createSubagentBusFake({ answer: "started" });
  const unanswered = createSubagentBusFake();
  const delegation = delegate(answered, DELEGATION, () => undefined);
  assert.strictEqual(delegation.kind, "answered");

  // act
  delegation.close();
  delegate(unanswered, DELEGATION, () => undefined);

  // assert
  assert.deepStrictEqual(
    [answered.listenerCount(UPDATE), unanswered.listenerCount(UPDATE)],
    [0, 0],
  );
});

test("D-RG6-04: an update with no listener given changes nothing", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  delegate(bus, DELEGATION);

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });

  // assert
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REQUEST, STARTED, UPDATE],
  );
});

test("NFR-2: an update listener that throws gives one debug line", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ answer: "started" });
  delegate(bus, DELEGATION, () => {
    throw new Error("listener failed");
  });

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 1 });

  // assert
  assert.deepStrictEqual(logged, ["[fork] delegation r-1 update failed: listener failed"]);
});

const SPAWN_REQUEST = {
  requestId: "req-1",
  agent: "Explore-fork-1a2b3c4d",
  task: "Scan the project.",
  extensionBindings: { "pi-claude-marketplace/1": { rules: ["Write"] } },
};

const SPAWN_REPLY_CHANNEL = "subagents:rpc:v1:reply:req-1";

// Whether `promise` settled once every queued task ran.
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await new Promise(setImmediate);
  return done;
}

test("D-RG6-02: a spawn emits one fresh background request with the bindings and reads the launch", async () => {
  // arrange
  const bus = createSubagentBusFake({ spawn: "launched", asyncId: "run-7" });

  // act
  const reply = await spawnBackground(bus, SPAWN_REQUEST).reply;

  // assert
  assert.deepStrictEqual(reply, { kind: "launched", asyncId: "run-7" });
  assert.deepStrictEqual(bus.emitted[0], {
    channel: "subagents:rpc:v1:request",
    data: {
      version: 1,
      requestId: "req-1",
      method: "spawn",
      params: {
        agent: "Explore-fork-1a2b3c4d",
        task: "Scan the project.",
        async: true,
        context: "fresh",
        extensionBindings: { "pi-claude-marketplace/1": { rules: ["Write"] } },
      },
    },
  });
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY_CHANNEL), 0);
});

test("D-RG6-02: a spawn waits for a reply that comes after its emit", async () => {
  // arrange
  const bus = createSubagentBusFake({ spawn: "later", asyncId: "run-7" });
  const { reply } = spawnBackground(bus, SPAWN_REQUEST);
  const early = await settled(reply);

  // act
  bus.replySpawn("req-1");

  // assert
  assert.strictEqual(early, false);
  assert.deepStrictEqual(await reply, { kind: "launched", asyncId: "run-7" });
});

test("D-RG6-02: a refused spawn gives pi-subagents' error and removes its listener", async () => {
  // arrange
  const bus = createSubagentBusFake({ spawn: "refused", spawnRefusal: "Unknown agent." });

  // act
  const reply = await spawnBackground(bus, SPAWN_REQUEST).reply;

  // assert
  assert.deepStrictEqual(reply, { kind: "refused", error: "Unknown agent." });
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY_CHANNEL), 0);
});

for (const { label, data } of [
  { label: "no details", data: {} },
  { label: "no async id", data: { details: {} } },
  { label: "an empty async id", data: { details: { asyncId: "" } } },
]) {
  test(`D-RG6-02: a successful reply with ${label} gives a refusal that names no background run`, async () => {
    // arrange
    const bus = createSubagentBusFake({ spawn: "never" });
    const { reply } = spawnBackground(bus, SPAWN_REQUEST);

    // act
    bus.emitRaw(SPAWN_REPLY_CHANNEL, {
      version: 1,
      requestId: "req-1",
      success: true,
      data,
    });

    // assert
    assert.deepStrictEqual(await reply, {
      kind: "refused",
      error: "pi-subagents started no background run.",
    });
  });
}

// `base` with `key` holding `value` at its first read, which the schema
// check makes, and throwing at every later one.
function throwsAfterCheck(base: object, key: string, value: unknown): object {
  let reads = 0;
  return Object.defineProperty({ ...base }, key, {
    enumerable: true,
    get() {
      reads += 1;
      if (reads > 1) {
        throw new Error("hostile payload");
      }

      return value;
    },
  });
}

const throwingReply = throwsAfterCheck(
  { version: 1, success: false, error: { message: "x" } },
  "requestId",
  "req-1",
);

for (const { label, payload } of [
  {
    label: "another request's reply",
    payload: { version: 1, requestId: "req-2", success: false, error: { message: "x" } },
  },
  {
    label: "a reply of another version",
    payload: { version: 2, requestId: "req-1", success: false, error: { message: "x" } },
  },
  { label: "a reply with no success", payload: { version: 1, requestId: "req-1" } },
  { label: "a getter that throws after the schema check", payload: throwingReply },
]) {
  test(`T-06-28: a spawn ignores ${label} and settles on its own`, async () => {
    // arrange
    const bus = createSubagentBusFake({ spawn: "later" });
    const { reply } = spawnBackground(bus, SPAWN_REQUEST);

    // act
    bus.emitRaw(SPAWN_REPLY_CHANNEL, payload);
    const early = await settled(reply);
    bus.replySpawn("req-1");

    // assert
    assert.strictEqual(early, false);
    assert.deepStrictEqual(await reply, { kind: "launched", asyncId: "run-1" });
  });
}

test("T-06-28: a doubled reply changes nothing after the first", async () => {
  // arrange
  const bus = createSubagentBusFake({ spawn: "later" });
  const { reply } = spawnBackground(bus, SPAWN_REQUEST);
  bus.replySpawn("req-1");

  // act
  bus.emitRaw(SPAWN_REPLY_CHANNEL, {
    version: 1,
    requestId: "req-1",
    success: false,
    error: { message: "late" },
  });

  // assert
  assert.deepStrictEqual(await reply, { kind: "launched", asyncId: "run-1" });
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY_CHANNEL), 0);
});

test("D-RG6-02: a spawn closed before its reply removes its reply listener and settles on no later reply", async () => {
  // arrange
  const bus = createSubagentBusFake({ spawn: "later" });
  const spawn = spawnBackground(bus, SPAWN_REQUEST);

  // act
  spawn.close();
  const listeners = bus.listenerCount(SPAWN_REPLY_CHANNEL);
  bus.replySpawn("req-1");

  // assert
  assert.strictEqual(listeners, 0);
  assert.strictEqual(await settled(spawn.reply), false);
});

test("NFR-2: a spawn whose emit throws is refused with the thrown message and one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake({ spawn: "never", throwOn: "subagents:rpc:v1:request" });

  // act
  const reply = await spawnBackground(bus, SPAWN_REQUEST).reply;

  // assert
  assert.deepStrictEqual(reply, {
    kind: "refused",
    error: "emit on subagents:rpc:v1:request failed",
  });
  assert.deepStrictEqual(logged, [
    "[fork] spawn req-1 not sent: emit on subagents:rpc:v1:request failed",
  ]);
  assert.strictEqual(bus.listenerCount(SPAWN_REPLY_CHANNEL), 0);
});

const FORK_AGENT = "Explore-fork-1a2b3c4d";

test("D-RG6-02: a followed run calls its end once at its completion and removes the listener", () => {
  // arrange
  const bus = createSubagentBusFake();
  const watch = watchAsyncRun(bus, FORK_AGENT);
  let ends = 0;
  watch.follow("run-7", () => {
    ends += 1;
  });

  // act
  bus.complete("run-7", FORK_AGENT);
  bus.complete("run-7", FORK_AGENT);

  // assert
  assert.strictEqual(ends, 1);
  assert.strictEqual(bus.listenerCount("subagent:async-complete"), 0);
});

test("T-06-28: a completion that comes before the follow ends the run at the follow", () => {
  // arrange
  const bus = createSubagentBusFake();
  const watch = watchAsyncRun(bus, FORK_AGENT);
  bus.complete("run-7", FORK_AGENT);
  let ends = 0;

  // act
  watch.follow("run-7", () => {
    ends += 1;
  });

  // assert
  assert.strictEqual(ends, 1);
});

const throwingCompletion = throwsAfterCheck({ runId: "run-7" }, "agent", FORK_AGENT);

for (const { label, payload } of [
  { label: "another agent's completion", payload: { runId: "run-7", agent: "other-fork" } },
  { label: "another run's completion", payload: { runId: "run-8", agent: FORK_AGENT } },
  { label: "a completion with no agent", payload: { runId: "run-7" } },
  { label: "a getter that throws after the schema check", payload: throwingCompletion },
]) {
  test(`T-06-28: a followed run ignores ${label}`, () => {
    // arrange
    const bus = createSubagentBusFake();
    const watch = watchAsyncRun(bus, FORK_AGENT);
    let ends = 0;
    watch.follow("run-7", () => {
      ends += 1;
    });

    // act
    bus.emitRaw("subagent:async-complete", payload);

    // assert
    assert.strictEqual(ends, 0);
    assert.strictEqual(bus.listenerCount("subagent:async-complete"), 1);
  });
}

test("D-RG6-02: a closed watch removes its listener and calls no end", () => {
  // arrange
  const bus = createSubagentBusFake();
  const watch = watchAsyncRun(bus, FORK_AGENT);
  let ends = 0;
  watch.follow("run-7", () => {
    ends += 1;
  });

  // act
  watch.close();
  bus.complete("run-7", FORK_AGENT);

  // assert
  assert.strictEqual(ends, 0);
  assert.strictEqual(bus.listenerCount("subagent:async-complete"), 0);
});

const STRUCTURED = {
  ...DELEGATION,
  kind: "structured",
  model: "provider/selected",
  timeoutMs: 15_000,
  schema: { type: "object", properties: { ok: { type: "boolean" } } },
} as const;

const USAGE = {
  input: 17,
  output: 4,
  cacheRead: 5,
  cacheWrite: 6,
  cost: 0.125,
  turns: 2,
  toolCalls: 2,
  durationMs: 100,
};

test("HTYP-06: a structured delegation returns the inner value and terminal usage", async () => {
  // arrange
  const verdict = { ok: false, reason: "Run the checks." };
  const bus = createSubagentBusFake({
    answer: "terminal",
    terminal: {
      status: "completed",
      runId: "run-9",
      model: "provider/effective",
      usage: { ...USAGE, extra: "private" },
      result: { kind: "structured", value: verdict },
    },
  });

  // act
  const delegation = delegate(bus, STRUCTURED);

  // assert
  assert.strictEqual(delegation.kind, "answered");
  assert.deepStrictEqual(await delegation.response, {
    status: "completed",
    text: "",
    error: undefined,
    runId: "run-9",
    value: verdict,
    model: "provider/effective",
    usage: USAGE,
  });
  assert.deepStrictEqual(
    bus.emitted.map(({ channel }) => channel),
    [REQUEST, RESPONSE],
  );
  assert.deepStrictEqual(bus.emitted.slice(0, 1), [
    {
      channel: REQUEST,
      data: {
        ...DELEGATION,
        context: "fresh",
        intercomBridge: { mode: "off" },
        model: STRUCTURED.model,
        timeoutMs: 15_000,
        toolBudget: { hard: 50, block: "*" },
        result: { kind: "structured", schema: STRUCTURED.schema },
      },
    },
  ]);
});

for (const [label, result] of [
  ["absent", undefined],
  ["hostile", throwingField({ kind: "structured" }, "value")],
  ["text", { kind: "text", text: '{"ok":false}' }],
] as const) {
  test(`HTYP-06: a failed check retains its usage when the result is ${label}`, async () => {
    // arrange
    const bus = createSubagentBusFake({
      answer: "terminal",
      terminal: { status: "failed", usage: USAGE, result, error: "private" },
    });

    // act
    const delegation = delegate(bus, STRUCTURED);

    // assert
    assert.strictEqual(delegation.kind, "answered");
    assert.deepStrictEqual(await delegation.response, {
      status: "failed",
      text: "",
      error: undefined,
      runId: undefined,
      model: undefined,
      usage: USAGE,
      value: undefined,
    });
  });
}

for (const [label, usage] of [
  ["missing", undefined],
  ["incomplete", { toolCalls: 1 }],
  ["nonfinite", { ...USAGE, cost: Infinity }],
  ["fractional", { ...USAGE, turns: 2.5 }],
  ["unsafe", { ...USAGE, input: 2 ** 53 }],
  ["negative", { ...USAGE, output: -1 }],
  ["hostile", throwingField(USAGE, "cacheRead")],
] as const) {
  test(`HTYP-06: usage stays unknown when the terminal report is ${label}`, async () => {
    // arrange
    const bus = createSubagentBusFake({
      answer: "terminal",
      terminal: { status: "duplicate_node", usage },
    });

    // act
    const delegation = delegate(bus, STRUCTURED);

    // assert
    assert.strictEqual(delegation.kind, "answered");
    const response = await delegation.response;
    assert.strictEqual(response.status, "duplicate_node");
    assert.strictEqual(response.usage, undefined);
  });
}

test("HTYP-06: a malformed terminal cannot displace a report of zero usage", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const usage = {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    cost: 0,
    turns: 0,
    toolCalls: 0,
    durationMs: 0,
  };
  const delegation = delegate(bus, STRUCTURED);

  // act
  bus.emitRaw(RESPONSE, { ...IDS, status: "invalid" });
  bus.emitRaw(RESPONSE, throwingField(IDS, "status"));
  bus.respond("r-1", { status: "invalid_request", usage });

  // assert
  assert.strictEqual(delegation.kind, "answered");
  const response = await delegation.response;
  assert.strictEqual(response.status, "invalid_request");
  assert.deepStrictEqual(response.usage, usage);
});

test("HTYP-06: cancelling a structured check removes all listeners and sends one cancel", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, STRUCTURED);
  assert.strictEqual(delegation.kind, "answered");

  // act
  delegation.cancel();
  delegation.cancel();

  // assert
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === CANCEL),
    [{ channel: CANCEL, data: IDS }],
  );
  assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
});

for (const field of ["requestId", "ownerRunId", "nodeId"]) {
  test(`T-13-05: a different ${field} cannot acknowledge a structured check`, () => {
    // arrange
    const bus = createSubagentBusFake();
    bus.on(REQUEST, () => {
      const other = { ...IDS, [field]: "other" };
      bus.emitRaw(STARTED, other);
      bus.emitRaw(RESPONSE, { ...other, status: "failed" });
    });

    // act
    const delegation = delegate(bus, STRUCTURED);

    // assert
    assert.deepStrictEqual(delegation, { kind: "unanswered" });
    assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
    assert.deepStrictEqual(bus.emitted.at(-1), { channel: CANCEL, data: IDS });
  });

  test(`T-13-05: checks differing only in ${field} receive their own updates and answers`, async () => {
    // arrange
    const other = { ...IDS, [field]: "other" };
    const bus = createSubagentBusFake({ answer: "started" });
    const first = recordingUpdates();
    const second = recordingUpdates();
    const firstCall = delegate(bus, STRUCTURED, first.onUpdate);
    const secondCall = delegate(bus, { ...STRUCTURED, ...other }, second.onUpdate);

    // act
    bus.emitRaw(UPDATE, { ...other, toolCount: 2, tokens: 23, currentTool: "private" });
    bus.emitRaw(RESPONSE, { ...other, status: "failed" });
    bus.emitRaw(RESPONSE, { ...other, status: "completed" });
    bus.emitRaw(UPDATE, { ...IDS, toolCount: 1, recentOutput: "private" });
    bus.emitRaw(RESPONSE, { ...IDS, status: "completed" });

    // assert
    assert.strictEqual(firstCall.kind, "answered");
    assert.strictEqual(secondCall.kind, "answered");
    assert.strictEqual((await firstCall.response).status, "completed");
    assert.strictEqual((await secondCall.response).status, "failed");
    assert.deepStrictEqual(first.updates, [
      {
        toolCount: 1,
        tokens: undefined,
        currentTool: undefined,
        recentOutput: undefined,
        hasOutput: true,
      },
    ]);
    assert.deepStrictEqual(second.updates, [
      {
        toolCount: 2,
        tokens: 23,
        currentTool: undefined,
        recentOutput: undefined,
        hasOutput: true,
      },
    ]);
    assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
  });
}

const PRIVATE_DETAIL = "PRIVATE_SENTINEL";

test("T-13-06: a refused structured registration withholds the peer error", () => {
  // arrange
  const bus = createSubagentBusFake({ owner: "refused", refusal: PRIVATE_DETAIL });

  // act
  const registration = registerRuntimeAgent(bus, "judge", DEFINITION, "structured");

  // assert
  assert.deepStrictEqual(registration, {
    kind: "refused",
    reason: "Runtime agent registration refused.",
  });
});

test("T-13-06: a throwing registration result acts like a missing owner", () => {
  // arrange
  const bus = createSubagentBusFake();
  bus.on(REGISTER, (request) => {
    Object.defineProperty(request, "result", {
      get() {
        throw new Error(PRIVATE_DETAIL);
      },
    });
  });

  // act
  const registration = registerRuntimeAgent(bus, "judge", DEFINITION, "structured");

  // assert
  assert.deepStrictEqual(registration, { kind: "no-owner" });
});

test("T-13-06: a failed registration releases its lease once and omits both errors", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake();
  let disposals = 0;
  bus.on(REGISTER, (request) => {
    Object.defineProperty(request, "result", {
      value: {
        ok: true,
        registration: {
          dispose() {
            disposals++;
            throw new Error(PRIVATE_DETAIL);
          },
        },
      },
    });
    throw new Error(PRIVATE_DETAIL);
  });

  // act
  const registration = registerRuntimeAgent(bus, "judge", DEFINITION, "structured");

  // assert
  assert.deepStrictEqual(registration, { kind: "no-owner" });
  assert.strictEqual(disposals, 1);
  assert.deepStrictEqual(logged, [
    "[hooks] runtime agent dispose failed",
    "[hooks] runtime agent not registered",
  ]);
});

test("T-13-07: a subscription failure removes each earlier listener even if one throws", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake();
  const removed: string[] = [];
  const events: PiEventBus = {
    emit: (channel, data) => {
      bus.emit(channel, data);
    },
    on(channel, handler) {
      if (channel === RESPONSE) {
        throw new Error(PRIVATE_DETAIL);
      }

      const unsubscribe = bus.on(channel, handler);
      return () => {
        removed.push(channel);
        unsubscribe();
        throw new Error(PRIVATE_DETAIL);
      };
    },
  };

  // act
  const delegation = delegate(events, STRUCTURED);

  // assert
  assert.deepStrictEqual(delegation, { kind: "unanswered" });
  assert.deepStrictEqual(removed, [UPDATE, STARTED]);
  assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
  assert.deepStrictEqual(bus.emitted, []);
  assert.deepStrictEqual(logged, [
    "[hooks] delegation subscription failed",
    "[hooks] delegation unsubscribe failed",
    "[hooks] delegation unsubscribe failed",
  ]);
});

test("T-13-07: a synchronous overrun cancels once despite hostile text and emit errors", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createSubagentBusFake();
  const seen: unknown[] = [];
  bus.on(REQUEST, () => {
    bus.emitRaw(STARTED, IDS);
    bus.emitRaw(UPDATE, throwingField({ ...IDS, toolCount: 51, tokens: "bad" }, "currentTool"));
    throw new Error(PRIVATE_DETAIL);
  });
  bus.on(CANCEL, () => {
    bus.emitRaw(UPDATE, { ...IDS, toolCount: 52 });
    bus.emitRaw(RESPONSE, { ...IDS, status: "completed" });
    throw new Error(PRIVATE_DETAIL);
  });

  // act
  const delegation = delegate(bus, STRUCTURED, (update, cancel) => {
    seen.push(update);
    cancel();
    throw new Error(PRIVATE_DETAIL);
  });

  // assert
  assert.deepStrictEqual(delegation, { kind: "unanswered" });
  assert.deepStrictEqual(seen, [
    {
      toolCount: 51,
      tokens: undefined,
      currentTool: undefined,
      recentOutput: undefined,
      hasOutput: false,
    },
  ]);
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === CANCEL),
    [{ channel: CANCEL, data: IDS }],
  );
  assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
  assert.deepStrictEqual(logged, [
    "[hooks] delegation cancel failed",
    "[hooks] delegation update failed",
    "[hooks] delegation not sent",
  ]);
});

test("T-13-07: closing during progress discards callbacks already copied by the bus", () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const { updates, onUpdate } = recordingUpdates();
  const pending: { close?: () => void } = {};
  bus.on(UPDATE, () => {
    pending.close?.();
  });
  const delegation = delegate(bus, STRUCTURED, onUpdate);
  assert.strictEqual(delegation.kind, "answered");
  pending.close = delegation.close;

  // act
  bus.emitRaw(UPDATE, { ...IDS, toolCount: 2 });

  // assert
  assert.deepStrictEqual(updates, []);
  assert.deepStrictEqual(bus.emitted.at(-1), { channel: CANCEL, data: IDS });
});

test("T-13-07: a late cancellation cannot interrupt a settled structured check", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const delegation = delegate(bus, STRUCTURED);
  assert.strictEqual(delegation.kind, "answered");

  // act
  bus.emitRaw(UPDATE, throwingField(IDS, "requestId"));
  bus.emitRaw(UPDATE, { ...IDS, toolCount: -1 });
  bus.respond("r-1", { status: "failed" });
  delegation.cancel();
  delegation.close();

  // assert
  assert.strictEqual((await delegation.response).status, "failed");
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === CANCEL),
    [],
  );
});

test("T-13-05: closing one check leaves its sibling open for a terminal reply", async () => {
  // arrange
  const bus = createSubagentBusFake({ answer: "started" });
  const first = delegate(bus, STRUCTURED);
  const second = delegate(bus, { ...STRUCTURED, nodeId: "sibling" });
  assert.strictEqual(first.kind, "answered");
  assert.strictEqual(second.kind, "answered");

  // act
  first.close();
  first.cancel();
  bus.emitRaw(RESPONSE, { ...IDS, status: "failed" });
  bus.emitRaw(RESPONSE, { ...IDS, nodeId: "sibling", status: "completed" });

  // assert
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === CANCEL),
    [{ channel: CANCEL, data: IDS }],
  );
  assert.strictEqual((await second.response).status, "completed");
  assert.deepStrictEqual([STARTED, UPDATE, RESPONSE].map(bus.listenerCount), [0, 0, 0]);
});
