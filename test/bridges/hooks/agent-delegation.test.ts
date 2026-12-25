import assert from "node:assert/strict";
import { test } from "node:test";

import { delegateAgent } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { makeCtx } from "../../platform/mock-pi.ts";
import { createSubagentBusFake } from "../../platform/subagent-bus-fake.ts";

import type { SubagentBusFakeOptions } from "../../platform/subagent-bus-fake.ts";

const UPDATE = "prompt-template:subagent:update";
const REQUEST = "prompt-template:subagent:request";
const CANCEL = "prompt-template:subagent:cancel";
const RESPONSE = "prompt-template:subagent:response";
const USAGE = {
  input: 1,
  output: 1,
  cacheRead: 0,
  cacheWrite: 0,
  cost: 0,
  turns: 1,
  toolCalls: 1,
  durationMs: 2,
};
const REGISTER = "pi-subagents:runtime-agent-register:v1";
const VALUE = { ok: false };
const END = { status: "completed", usage: USAGE, result: { kind: "structured", value: VALUE } };

function setup(options: SubagentBusFakeOptions = {}) {
  const bus = createSubagentBusFake({ owner: "registered", answer: "started", ...options });
  const controller = new AbortController();
  const state = { ready: true, loaded: true, current: true, releaseCount: 0 };
  const runtime = createHooksRuntime({
    acquireAgentGuard: () => ({
      tools: ["read"],
      excludeTools: ["grep", "find", "ls"],
      subagentOnlyExtensions: ["guard.ts"],
      loaded: () => state.loaded,
      current: () => state.ready,
      release: () => {
        state.releaseCount++;
      },
    }),
  });
  const { ctx } = makeCtx("/work");
  const check = {
    task: "check",
    instruction: "inspect",
    model: "faux/local",
    seconds: 1.25,
    signal: controller.signal,
    current: () => state.current,
    companionLoaded: () => Promise.resolve(false),
    track: undefined,
  };
  function run() {
    return delegateAgent(bus, ctx, runtime, check);
  }

  function ids() {
    const request = bus.emitted.find(({ channel }) => channel === REQUEST)?.data as {
      requestId: string;
      ownerRunId: string;
      nodeId: string;
    };
    const { requestId, ownerRunId, nodeId } = request;
    return { requestId, ownerRunId, nodeId };
  }

  return { run, ids, bus, controller, state, runtime, check, ctx };
}

test("D-RG13-02: registers a guarded agent and delegates one bounded structured check to it", async () => {
  // arrange
  const { run, bus } = setup({ answer: "terminal", terminal: END });

  // act
  await run();

  // assert
  assert.deepStrictEqual(
    bus.emitted.slice(0, 2).map(({ channel }) => channel),
    [REGISTER, REQUEST],
  );
  const registration = bus.emitted[0]?.data as { name: string; definition: unknown };
  assert.match(registration.name, /^pcm-hook-[a-z0-9-]+$/);
  assert.deepStrictEqual(registration.definition, {
    description: "Check one hook condition",
    systemPrompt: "inspect",
    systemPromptMode: "replace",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
    allowNestedSubagents: false,
    tools: ["read"],
    excludeTools: ["grep", "find", "ls"],
    subagentOnlyExtensions: ["guard.ts"],
  });
  const request = bus.emitted[1]?.data as { requestId: string; ownerRunId: string; nodeId: string };
  const { requestId, ownerRunId, nodeId } = request;
  assert.deepStrictEqual(request, {
    requestId,
    ownerRunId,
    nodeId,
    agent: registration.name,
    model: "faux/local",
    task: "check",
    cwd: "/work",
    context: "fresh",
    intercomBridge: { mode: "off" },
    timeoutMs: 1250,
    toolBudget: { hard: 50, block: "*" },
    result: {
      kind: "structured",
      schema: {
        type: "object",
        required: ["ok"],
        properties: {
          ok: { type: "boolean" },
          reason: { type: "string" },
          impossible: { type: "boolean" },
        },
      },
    },
  });
});

for (const [status, cause] of [
  ["timed_out", "timeout"],
  ["tool_budget_exhausted", "tool-budget"],
  ["invalid_request", "delegate"],
  ["cancelled", "delegate"],
  ["failed", "delegate"],
  ["structured_output_failed", "delegate"],
  ["duplicate_node", "delegate"],
  ["unavailable_context", "delegate"],
  ["interrupted", "delegate"],
  ["acceptance_failed", "delegate"],
] as const) {
  test(`a terminal ${status} cannot supply a verdict`, async () => {
    // arrange
    const { run } = setup({ answer: "terminal", terminal: { ...END, status, error: "private" } });

    // act
    const outcome = await run();

    // assert
    assert.strictEqual(outcome, cause);
  });
}

for (const [label, usage, expected] of [
  ["absent", undefined, "missing-usage"],
  ["nonfinite", { ...USAGE, turns: Infinity }, "missing-usage"],
  ["fractional", { ...USAGE, toolCalls: 1.2 }, "missing-usage"],
  ["no tool calls", { ...USAGE, toolCalls: 0 }, "missing-usage"],
  ["no turns", { ...USAGE, turns: 0 }, "missing-usage"],
  ["too many turns", { ...USAGE, turns: 51 }, "tool-budget"],
  ["too many calls", { ...USAGE, toolCalls: 51 }, "tool-budget"],
  ["at the limit", { ...USAGE, turns: 50, toolCalls: 50 }, { value: VALUE }],
] as const) {
  test(`checks the terminal report when it is ${label}`, async () => {
    // arrange
    const { run } = setup({ answer: "terminal", terminal: { ...END, usage } });

    // act
    const outcome = await run();

    // assert
    assert.deepStrictEqual(outcome, expected);
  });
}

for (const [label, options, expected] of [
  ["no owner without pi-subagents", { owner: "none" }, undefined],
  ["refusal", { owner: "refused" }, "registration"],
  ["no start", { answer: "none" }, "delegate"],
] as const) {
  test(`releases the guard after ${label}`, async () => {
    // arrange
    const { run, state } = setup(options);

    // act
    const outcome = await run();

    // assert
    assert.strictEqual(outcome, expected);
    assert.strictEqual(state.releaseCount, 1);
  });
}

test("D-RG17-13: a loaded pi-subagents that does not answer the registration is a failure", async (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const { bus, ctx, runtime, check, state } = setup({ owner: "none" });
  const loaded = { ...check, companionLoaded: () => Promise.resolve(true) };

  // act
  const outcome = await delegateAgent(bus, ctx, runtime, loaded);

  // assert
  assert.strictEqual(outcome, "registration");
  assert.strictEqual(state.releaseCount, 1);
  assert.deepStrictEqual(lines, []);
});

test("an agent check without pi-subagents is skipped with one debug line", async (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const { run } = setup({ owner: "none" });

  // act
  const outcome = await run();

  // assert
  assert.strictEqual(outcome, undefined);
  assert.deepStrictEqual(lines, ["[hooks] agent: skipped check without pi-subagents"]);
});

test("never registers without an active guard factory", async () => {
  // arrange
  const { ctx, bus, check } = setup();

  // act
  const result = await delegateAgent(bus, ctx, createHooksRuntime(), check);

  // assert
  assert.strictEqual(result, "guard");
  assert.deepStrictEqual(bus.emitted, []);
});

for (const field of ["current", "ready"] as const) {
  test(`does not start without ${field} authority`, async () => {
    // arrange
    const { run, state, bus } = setup();
    state[field] = false;

    // act
    const result = await run();

    // assert
    assert.strictEqual(result, field === "ready" ? "guard" : undefined);
    assert.strictEqual(bus.disposals(), 1);
    assert.strictEqual(bus.emitted.length, 1);
  });
}

for (const field of ["current", "ready", "loaded"] as const) {
  test(`rejects a reply after losing ${field} authority`, async () => {
    // arrange
    const { run, state, bus, ids } = setup();
    const pending = run();

    // act
    state[field] = false;
    bus.emitRaw(RESPONSE, { ...ids(), ...END });

    // assert
    assert.strictEqual(await pending, field === "current" ? undefined : "guard");
    assert.strictEqual(bus.disposals(), 1);
  });
}

test("a peer silent after a timeout releases its resources synchronously", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { run, ids, bus, state } = setup();
  const pending = run();
  const expected = ids();

  // act
  t.mock.timers.tick(1250);

  // assert
  assert.strictEqual(bus.listenerCount(RESPONSE), 0);
  assert.strictEqual(bus.disposals(), 1);
  assert.strictEqual(state.releaseCount, 1);
  assert.deepStrictEqual(bus.emitted.at(-1), { channel: CANCEL, data: expected });
  assert.strictEqual(await pending, "timeout");
  assert.strictEqual(state.releaseCount, 1);
});

test("rejects a reply after elapsed time before the timer runs", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: 100 });
  const { run, ids, bus } = setup();
  const pending = run();

  // act
  t.mock.timers.setTime(1350);
  bus.emitRaw(RESPONSE, { ...ids(), ...END });

  // assert
  assert.strictEqual(await pending, "timeout");
});

test("a synchronous abort inside the request closes the child", async () => {
  // arrange
  const { run, bus, controller } = setup();
  bus.on(REQUEST, () => {
    controller.abort();
  });

  // act
  const outcome = await run();

  // assert
  assert.strictEqual(outcome, undefined);
  assert.strictEqual(bus.listenerCount(RESPONSE), 0);
  assert.strictEqual(bus.disposals(), 1);
});

test("a synchronous overrun wins over a reentrant terminal", async () => {
  // arrange
  const { run, bus, ids } = setup();
  bus.on(REQUEST, () => {
    bus.emitRaw(UPDATE, { ...ids(), toolCount: 51 });
  });
  bus.on(CANCEL, () => {
    bus.emitRaw(RESPONSE, { ...ids(), ...END });
  });

  // act
  const outcome = await run();

  // assert
  assert.strictEqual(outcome, "tool-budget");
  assert.deepStrictEqual(
    bus.emitted.filter(({ channel }) => channel === CANCEL),
    [{ channel: CANCEL, data: ids() }],
  );
});

test("empty progress waits for a mark but the first output requires one", async () => {
  // arrange
  const { run, bus, ids, state } = setup();
  state.loaded = false;
  const pending = run();

  // act
  bus.emitRaw(UPDATE, ids());
  const listeners = bus.listenerCount(RESPONSE);
  bus.emitRaw(UPDATE, { ...ids(), currentTool: "read" });

  // assert
  assert.strictEqual(listeners, 1);
  assert.strictEqual(await pending, "guard");
  assert.strictEqual(bus.listenerCount(RESPONSE), 0);
});

for (const channel of [UPDATE, RESPONSE]) {
  test(`rejects a regressing count on ${channel}`, async () => {
    // arrange
    const { run, bus, ids } = setup();
    const pending = run();

    // act
    bus.emitRaw(UPDATE, { ...ids(), toolCount: 4 });
    bus.emitRaw(UPDATE, { ...ids(), tokens: 2 });
    bus.emitRaw(channel, { ...ids(), ...END, toolCount: 1 });

    // assert
    assert.strictEqual(await pending, "missing-usage");
  });
}

test("the scheduler still tracks a silent peer after local cancellation", async () => {
  // arrange
  const { check, bus, controller, ctx, runtime } = setup();
  const tracked: Promise<unknown>[] = [];
  const pending = delegateAgent(bus, ctx, runtime, {
    ...check,
    track: (promise) => {
      tracked.push(promise);
    },
  });

  // act
  controller.abort();
  await pending;
  const settled = await Promise.race([...tracked, Promise.resolve("pending")]);

  // assert
  assert.strictEqual(tracked.length, 1);
  assert.strictEqual(settled, "pending");
  assert.strictEqual(bus.listenerCount(RESPONSE), 0);
});

test("a corrected submission can finish at call fifty", async () => {
  // arrange
  const { run, bus, ids } = setup();
  const pending = run();

  // act
  bus.emitRaw(UPDATE, { ...ids(), toolCount: 49, recentOutput: "malformed call" });
  bus.emitRaw(UPDATE, { ...ids(), toolCount: 50, currentTool: "structured_output" });
  bus.emitRaw(RESPONSE, { ...ids(), ...END, usage: { ...USAGE, turns: 50, toolCalls: 50 } });

  // assert
  assert.deepStrictEqual(await pending, { value: VALUE });
  assert.strictEqual(bus.emitted.filter(({ channel }) => channel === CANCEL).length, 0);
});
