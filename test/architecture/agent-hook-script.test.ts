/** @fileoverview Exercises the scripted provider with synthetic companion requests. */

import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { createFauxCore, normalizeContext } from "@earendil-works/pi-ai";
import { createEventBus, type ProviderConfig } from "@earendil-works/pi-coding-agent";

import scriptedModel from "../../features/lib/scripted-model/extension.ts";
import {
  HOOK_EVENTS,
  HOOK_SIGNALS,
  readAgentActivity,
  readHookModelCalls,
  readModelCalls,
  writeAgentScript,
  writeHookModelScript,
  writeModelScript,
} from "../../features/lib/scripted-model/script.ts";
import {
  harnessDirectory,
  readLogLinesSince,
  waitForLogLines,
} from "../../features/lib/turn-records.ts";

import type { AssistantMessage, Message, Tool } from "@earendil-works/pi-ai";

const MODEL = "faux/faux-1";

async function sandbox(t: TestContext) {
  const home = await mkdtemp(path.join(tmpdir(), "agent-hook-script-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const harness = harnessDirectory(home);
  await mkdir(harness);
  const events = createEventBus();
  let config: ProviderConfig | undefined;
  const original = process.env.HOME;
  assert.ok(original);
  process.env.HOME = home;
  try {
    scriptedModel({
      events,
      registerProvider(_provider, settings?: ProviderConfig) {
        config = settings;
      },
    });
  } finally {
    process.env.HOME = original;
  }

  const stream = config?.streamSimple;
  const [model] = createFauxCore({}).models;
  function play(messages: Message[]): Promise<AssistantMessage> {
    assert.ok(stream && model);
    return stream(model, normalizeContext({ messages })).result();
  }

  function child(key: string): Promise<AssistantMessage> {
    return play(request(`<active_agent name="judge-${key}"/>\n\nInspect.`));
  }

  function emit(event: string, payload: object): void {
    events.emit(`prompt-template:subagent:${event}`, payload);
  }

  function launch(key: string): void {
    const agent = `judge-${key}`;
    events.emit("pi-subagents:runtime-agent-register:v1", {
      name: agent,
      definition: { tools: ["read"] },
    });
    emit("request", {
      agent,
      requestId: `request-${key}`,
      ownerRunId: "owner",
      nodeId: key,
      model: MODEL,
      task: `[[${key}]] inspect`,
      result: { kind: "structured" },
    });
  }

  return { harness, launch, child, play, emit };
}

function outputTool(): Tool {
  return {
    name: "structured_output",
    description: "submit",
    parameters: {
      type: "object",
      required: ["value"],
      properties: {
        value: {
          type: "object",
          required: ["ok"],
          properties: { ok: { type: "boolean" } },
        },
      },
    },
  };
}

function request(tag: string, tools: Tool[] = [outputTool()]): Message[] {
  return [
    { role: "system", content: tag, toolsAdded: tools, timestamp: 0 },
    { role: "user", content: "inspect", timestamp: 1 },
  ];
}

function submitted(message: AssistantMessage): unknown {
  const [part] = message.content;
  assert.ok(part?.type === "toolCall");
  assert.strictEqual(part.name, "structured_output");
  return part.arguments;
}

test("keeps the main and prompt replies separate on the child's model", async (t) => {
  // arrange
  const { harness, launch, play, child } = await sandbox(t);
  await writeModelScript(harness, [{ reply: "first" }, { reply: "last" }]);
  await writeHookModelScript(harness, MODEL, [
    { reply: "review" },
    { reply: "crossed" },
    { reply: "crossed" },
  ]);
  await writeAgentScript(harness, MODEL, "a", [
    { tool: "structured_output", arguments: { value: { ok: true } } },
  ]);
  launch("a");
  const main = request("Main", [{ name: "bash", description: "run", parameters: {} }]);

  // act
  const first = await play(main);
  const review = await play(request("Judge the action by the supplied rule.", []));
  const answer = await child("a");
  const last = await play(main);

  // assert
  assert.deepStrictEqual(
    [first, review, last].map((message) => message.content),
    [
      [{ type: "text", text: "first" }],
      [{ type: "text", text: "review" }],
      [{ type: "text", text: "last" }],
    ],
  );
  assert.deepStrictEqual(submitted(answer), { value: { ok: true } });
  assert.deepStrictEqual(
    (await readModelCalls(harness)).map((call) => call.index),
    [0, 1],
  );
  assert.deepStrictEqual(
    (await readHookModelCalls(harness)).map((call) => call.index),
    [0],
  );
});

test("releases two held tool replies in reverse order and keeps the corrected answer on its child", async (t) => {
  // arrange
  const { harness, launch, child } = await sandbox(t);
  await writeAgentScript(harness, MODEL, "a", [
    { tool: "structured_output", arguments: { ok: false }, hold: true },
    { tool: "structured_output", arguments: { value: { ok: false, reason: "denied" } } },
  ]);
  await writeAgentScript(harness, MODEL, "b", [
    { tool: "structured_output", arguments: { value: { ok: true } }, hold: true },
  ]);
  launch("a");
  launch("b");
  const signals = path.join(harness, HOOK_SIGNALS);

  // act
  const first = child("a");
  const second = child("b");
  try {
    const started = await waitForLogLines(
      harness,
      new Map(),
      (logs) => (logs.get(HOOK_EVENTS)?.length ?? 0) >= 2,
      "no starts",
      3000,
    );
    assert.deepStrictEqual(started.get(HOOK_EVENTS), [
      ["start", "agent:judge-a"],
      ["start", "agent:judge-b"],
    ]);
    await appendFile(signals, '"check:agent:judge-a"\n');
    await waitForLogLines(
      harness,
      new Map(),
      (logs) => (logs.get(HOOK_EVENTS)?.length ?? 0) >= 3,
      "no checkpoint",
      3000,
    );
    await appendFile(signals, '"agent:judge-b"\n');
    await second;
  } finally {
    await appendFile(signals, '"*"\n');
    await Promise.allSettled([first, second]);
  }

  const correction = await child("a");
  const logs = await readLogLinesSince(harness, new Map());

  // assert
  assert.deepStrictEqual(submitted(await second), { value: { ok: true } });
  assert.deepStrictEqual(submitted(await first), { ok: false });
  assert.deepStrictEqual(submitted(correction), { value: { ok: false, reason: "denied" } });
  assert.deepStrictEqual(logs.get(HOOK_EVENTS), [
    ["start", "agent:judge-a"],
    ["start", "agent:judge-b"],
    ["check", "agent:judge-a"],
    ["return", "agent:judge-b"],
    ["return", "agent:judge-a"],
    ["start", "agent:judge-a"],
    ["return", "agent:judge-a"],
  ]);
  assert.deepStrictEqual(
    readAgentActivity(harness).calls.map((call) => [call.key, call.index, call.overflow]),
    [
      ["a", 0, false],
      ["b", 0, false],
      ["a", 1, false],
    ],
  );
});

test("retains only the launch tuple and measurements from a child exchange", async (t) => {
  // arrange
  const { harness, launch, emit } = await sandbox(t);
  await writeAgentScript(harness, MODEL, "a", [{ error: "private error" }]);
  const ids = { requestId: "request-a", ownerRunId: "owner", nodeId: "a" };
  const usage = {
    input: 5,
    output: 3,
    cost: 0.5,
    toolCalls: 1,
    turns: 2,
    cacheRead: 0,
    cacheWrite: 0,
    durationMs: 11,
  };

  // act
  launch("a");
  emit("started", ids);
  emit("update", {
    ...ids,
    toolCount: 1,
    recentOutput: "private",
    currentToolArgs: "/secret",
  });
  emit("cancel", ids);
  emit("response", {
    ...ids,
    status: "cancelled",
    runId: "run",
    model: MODEL,
    usage: { ...usage, extra: 7 },
    result: { kind: "structured", value: { reason: "private" } },
    error: "private",
    headers: { Authorization: "private" },
  });

  // assert
  assert.deepStrictEqual(readAgentActivity(harness), {
    bus: [
      { event: "register", agent: "judge-a", tools: ["read"] },
      { event: "request", agent: "judge-a", key: "a", ...ids, model: MODEL, structured: true },
      { event: "started", ...ids },
      { event: "update", ...ids, toolCount: 1 },
      { event: "cancel", ...ids },
      { event: "response", ...ids, status: "cancelled", runId: "run", model: MODEL, usage },
    ],
    calls: [],
  });
});

test("records the extra tool and every call past the last answer", async (t) => {
  // arrange
  const { harness, launch, play } = await sandbox(t);
  await writeAgentScript(harness, MODEL, "a", [{ error: "private" }]);
  launch("a");
  const tools = [outputTool(), { name: "bash", description: "private", parameters: {} }];
  const messages = request('<active_agent name="judge-a"/>\n\nInspect.', tools);

  // act
  const failure = await play(messages);
  const overflow = await play(messages);
  const history = readAgentActivity(harness).calls;

  // assert
  assert.strictEqual(failure.errorMessage, "private");
  assert.strictEqual(overflow.errorMessage, "scripted model: call has no step");
  const check = {
    model: MODEL,
    tag: "judge-a",
    key: "a",
    tools: ["structured_output", "bash"],
    wrapped: true,
    messages: [["user", "inspect"]],
  };
  assert.deepStrictEqual(history, [
    { ...check, index: 0, overflow: false },
    { ...check, index: 1, overflow: true },
  ]);
});

for (const { description, tag, observed } of [
  { description: "missing", tag: "Inspect.", observed: "missing" },
  { description: "malformed", tag: '<active_agent name="judge-a"/> trailing', observed: "invalid" },
  { description: "unknown", tag: '<active_agent name="judge-other"/>', observed: "judge-other" },
]) {
  test(`preserves the armed child's script when the tag is ${description}`, async (t) => {
    // arrange
    const { harness, launch, play, child } = await sandbox(t);
    await writeAgentScript(harness, MODEL, "a", [{ reply: "original" }]);
    launch("a");

    // act
    const refusal = await play(request(tag));
    const reply = await child("a");

    // assert
    assert.strictEqual(refusal.errorMessage, "scripted model: call has no step");
    assert.deepStrictEqual(reply.content, [{ type: "text", text: "original" }]);
    assert.deepStrictEqual(
      readAgentActivity(harness).calls.map((call) => [call.tag, call.key, call.overflow]),
      [
        [observed, "unarmed", true],
        ["judge-a", "a", false],
      ],
    );
    assert.deepStrictEqual(await readModelCalls(harness), []);
  });
}

test("refuses a tagged request without a registered agent", async (t) => {
  // arrange
  const { harness, emit, child } = await sandbox(t);
  await writeAgentScript(harness, MODEL, "a", [{ reply: "private" }]);
  emit("request", {
    agent: "judge-a",
    task: "[[a]]",
    model: MODEL,
    result: { kind: "structured" },
  });

  // act
  const refusal = await child("a");

  // assert
  assert.strictEqual(refusal.errorMessage, "scripted model: call has no step");
});

test("distinguishes an unarmed child from a tool with the wrong schema", async (t) => {
  // arrange
  const { harness, launch, play, child } = await sandbox(t);
  await writeAgentScript(harness, MODEL, "a", [{ reply: "private" }]);
  launch("a");
  launch("b");
  const wrong = request('<active_agent name="judge-a"/>', [
    { ...outputTool(), parameters: { type: "object", properties: { ok: { type: "boolean" } } } },
  ]);

  // act
  const unarmed = await child("b");
  const mismatched = await play(wrong);

  // assert
  assert.strictEqual(unarmed.errorMessage, "scripted model: call has no step");
  assert.strictEqual(mismatched.errorMessage, "scripted model: call has no step");
  assert.deepStrictEqual(
    readAgentActivity(harness).calls.map((call) => [call.key, call.wrapped, call.overflow]),
    [
      ["b", true, true],
      ["a", false, true],
    ],
  );
});

test("refuses paths as fixture keys", async (t) => {
  // arrange
  const { harness } = await sandbox(t);

  // act & assert
  await assert.rejects(
    writeAgentScript(harness, MODEL, "../outside", [{ reply: "ok" }]),
    /fixture key/u,
  );
});

test("polling reads agent activity only through the last newline", async (t) => {
  // arrange
  const { harness } = await sandbox(t);
  const bus = path.join(harness, "agent-hook-bus.jsonl");
  const calls = path.join(harness, "agent-hook-calls.jsonl");
  await appendFile(bus, "");

  // act
  const opened = readAgentActivity(harness, "poll");
  await appendFile(bus, '{"event":"request"}\n{"event":');
  await appendFile(calls, '{"model":');
  const pending = readAgentActivity(harness, "poll");
  assert.throws(() => readAgentActivity(harness), SyntaxError);
  await appendFile(bus, '"cancel"}');
  const beforeNewline = readAgentActivity(harness, "poll");
  await appendFile(bus, "\n");

  // assert
  assert.deepStrictEqual(opened, { bus: [], calls: [] });
  assert.deepStrictEqual(pending, { bus: [{ event: "request" }], calls: [] });
  assert.deepStrictEqual(beforeNewline, pending);
  assert.deepStrictEqual(readAgentActivity(harness, "poll"), {
    bus: [{ event: "request" }, { event: "cancel" }],
    calls: [],
  });
  assert.throws(() => readAgentActivity(harness), SyntaxError);
});

test("polling rejects corrupt completed agent activity records", async (t) => {
  // arrange
  const { harness } = await sandbox(t);
  await appendFile(path.join(harness, "agent-hook-calls.jsonl"), "{}\n");

  // act and assert
  assert.throws(() => readAgentActivity(harness, "poll"), /invalid record in agent-hook-calls/u);
  await appendFile(path.join(harness, "agent-hook-bus.jsonl"), "{\n");
  assert.throws(() => readAgentActivity(harness, "poll"), SyntaxError);
});
