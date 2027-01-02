import assert from "node:assert/strict";
import { test } from "node:test";

import { registerAgentNames } from "../../extensions/pi-claude-marketplace/edge/agent-names.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  agentBlock,
  agentPath,
  plainRow,
  writeAgent,
  writeIndex,
} from "../bridges/agents/agent-grant-seeds.ts";
import { pluginRecord, seedState, stateFor } from "../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../platform/mock-pi.ts";

import type { TestContext } from "node:test";

const FIRST = "f0fb5812-85f8-4009-b409-b03623450285";
const SECOND = "f07b5812-81a8-4009-b409-b03623450285";
const SAME_PREFIX = "f0fb5812-81a8-4009-b409-b03623450285";

async function session(t: TestContext, foreignTool?: string) {
  const { cwd } = await createHermeticEnvironment(t, "agent-names-");
  const locations = locationsFor("user", cwd);
  const target = agentPath(locations, "pi-claude-marketplace-demo-plain");
  const row = { ...plainRow(target), marketplace: "catalog" };
  await writeAgent(target, agentBlock("tools: read", [], "demo:plain"));
  await writeIndex(locations, [row]);
  const demo = pluginRecord("/demo", true);
  demo.resources.agents = [row.generatedName];
  await seedState(locations.extensionRoot, stateFor("user", cwd, { demo }));
  const { pi, events } = makeMockPi([]);
  const { ctx } = makeCtx(cwd);
  registerAgentNames(pi, (name) => Promise.resolve(name !== foreignTool));

  async function emit(type: string, fields: object): Promise<void> {
    const handler = events.get(type)?.[0];
    assert.ok(handler);
    await handler({ type, ...fields }, ctx);
  }

  async function start(
    input: object = {},
    details: unknown = { mode: "single", runId: FIRST },
    isError = false,
  ): Promise<void> {
    const call = {
      toolName: "subagent",
      toolCallId: "launch",
      input: { agent: "demo:plain", label: "review", task: "Review", ...input },
    };
    await emit("tool_call", call);
    await emit("tool_result", { ...call, isError, details });
  }

  async function send(toolName: string, fields: object = {}) {
    const input = { id: "review", message: "Continue", ...fields };
    await emit("tool_call", { toolName, toolCallId: "send", input });
    return input;
  }

  return { emit, start, send };
}

test("a label directs a message to the run that started in the background", async (t) => {
  // arrange
  const { start, send } = await session(t);
  await start({ options: { artifacts: true } }, { mode: "single", asyncId: FIRST });

  // act
  const input = await send("subagent_steer", { mode: "follow_up" });

  // assert
  assert.deepStrictEqual(input, { id: FIRST, message: "Continue", mode: "follow_up" });
});

for (const { id, target } of [
  { id: "review", target: FIRST },
  { id: FIRST, target: FIRST },
  { id: "f0fb5812", target: "f0fb5812" },
]) {
  test(`resuming a foreground run by ${id} moves its label to the new run`, async (t) => {
    // arrange
    const { emit, start, send } = await session(t);
    await start();

    // act
    const input = await send("subagent_resume", { id });
    await emit("tool_result", {
      toolCallId: "send",
      toolName: "subagent_resume",
      input,
      details: { mode: "single", asyncId: SECOND },
    });
    const followUp = await send("subagent_steer");

    // assert
    assert.deepStrictEqual(input, { id: target, message: "Continue" });
    assert.deepStrictEqual(followUp, { id: SECOND, message: "Continue" });
  });
}

for (const { title, isError, label, reviewId, analysisId } of [
  {
    title: "a failed resume keeps both labels that share a prefix",
    isError: true,
    label: "analysis",
    reviewId: FIRST,
    analysisId: SAME_PREFIX,
  },
  {
    title: "a successful resume retires only labels that share the ambiguous prefix",
    isError: false,
    label: "analysis",
    reviewId: "review",
    analysisId: "analysis",
  },
  {
    title: "an unlabeled run can make a resume prefix ambiguous",
    isError: false,
    label: undefined,
    reviewId: "review",
    analysisId: "analysis",
  },
]) {
  test(title, async (t) => {
    // arrange
    const { emit, start, send } = await session(t);
    await start();
    await start({ label }, { mode: "single", runId: SAME_PREFIX });
    await start({ label: "other" }, { mode: "single", runId: SECOND });

    // act
    const input = await send("subagent_resume", { id: "f0fb5812" });
    await emit("tool_result", {
      toolCallId: "send",
      toolName: "subagent_resume",
      input,
      isError,
      details: { mode: "single", asyncId: "revived" },
    });
    const review = await send("subagent_steer");
    const analysis = await send("subagent_steer", { id: "analysis" });
    const other = await send("subagent_steer", { id: "other" });

    // assert
    assert.deepStrictEqual(input, { id: "f0fb5812", message: "Continue" });
    assert.deepStrictEqual(review, { id: reviewId, message: "Continue" });
    assert.deepStrictEqual(analysis, { id: analysisId, message: "Continue" });
    assert.deepStrictEqual(other, { id: SECOND, message: "Continue" });
  });
}

test("a launch without a tool-call ID cannot claim a label", async (t) => {
  // arrange
  const { emit, send } = await session(t);
  const call = { toolName: "subagent", input: { agent: "demo:plain", label: "review" } };

  // act
  await emit("tool_call", call);
  await emit("tool_result", { ...call, details: { mode: "single", runId: FIRST } });
  const message = await send("subagent_steer");

  // assert
  assert.deepStrictEqual(message, { id: "review", message: "Continue" });
});

test("the tool-call ID of an unlabeled run takes priority over a label", async (t) => {
  // arrange
  const { emit, start, send } = await session(t);
  await start();
  const call = { toolCallId: "review", toolName: "subagent", input: { agent: "worker" } };
  await emit("tool_call", call);
  await emit("tool_result", { ...call, details: { mode: "single", asyncId: SECOND } });

  // act
  const message = await send("subagent_resume");

  // assert
  assert.deepStrictEqual(message, { id: "review", message: "Continue" });
});

test("a label survives whitespace changes before launch and on lookup", async (t) => {
  // arrange
  const { emit, send } = await session(t);
  const call = {
    toolCallId: "call",
    toolName: "subagent",
    input: { agent: "demo:plain", label: " review " },
  };
  await emit("tool_call", call);
  await emit("tool_result", {
    ...call,
    input: { ...call.input, label: "review" },
    details: { mode: "single", runId: FIRST },
  });

  // act
  const message = await send("subagent_steer", { id: "review " });

  // assert
  assert.deepStrictEqual(message, { id: FIRST, message: "Continue" });
});

test("whitespace cannot disambiguate duplicate labels", async (t) => {
  // arrange
  const { start, send } = await session(t);
  await start();
  await start({ label: " review " }, { mode: "single", runId: SECOND });

  // act
  const message = await send("subagent_steer");

  // assert
  assert.deepStrictEqual(message, { id: "review", message: "Continue" });
});

for (const { reason, input } of [
  { reason: "an unknown agent", input: { agent: "demo:other" } },
  { reason: "a missing agent", input: { agent: undefined } },
  { reason: "a batch", input: { tasks: [{ agent: "demo:plain", task: "Read" }] } },
  { reason: "a different project", input: { cwd: "/other" } },
  { reason: "a specific scope", input: { options: { agentScope: "project" } } },
  { reason: "a remote run", input: { options: { machine: "away" } } },
]) {
  test(`ignores the label of ${reason}`, async (t) => {
    // arrange
    const { start, send } = await session(t);
    await start(input);

    // act
    const message = await send("subagent_resume");

    // assert
    assert.deepStrictEqual(message, { id: "review", message: "Continue" });
  });
}

for (const label of ["f0fb5812", SECOND, "  ", "r".repeat(81)]) {
  test(`leaves the native target ${JSON.stringify(label)} alone`, async (t) => {
    // arrange
    const { start, send } = await session(t);
    await start({ label });

    // act
    const message = await send("subagent_resume", { id: label });

    // assert
    assert.deepStrictEqual(message, { id: label, message: "Continue" });
  });
}

for (const { reason, details, isError } of [
  { reason: "a failed call", details: { mode: "single", runId: FIRST }, isError: true },
  { reason: "a failed start", details: { mode: "single", startFailed: true, runId: FIRST } },
  { reason: "a workflow", details: { mode: "workflow", runId: FIRST } },
  { reason: "a missing ID", details: { mode: "single" } },
  { reason: "a blank ID", details: { mode: "single", runId: " " } },
  { reason: "missing details", details: null },
]) {
  test(`ignores a label on a reply with ${reason}`, async (t) => {
    // arrange
    const { start, send } = await session(t);
    await start({}, details, isError);

    // act
    const message = await send("subagent_resume");

    // assert
    assert.deepStrictEqual(message, { id: "review", message: "Continue" });
  });
}

for (const foreign of ["subagent", "subagent_resume"]) {
  test(`leaves a message alone when another extension owns ${foreign}`, async (t) => {
    // arrange
    const { start, send } = await session(t, foreign);
    await start();

    // act
    const message = await send("subagent_resume");

    // assert
    assert.deepStrictEqual(message, { id: "review", message: "Continue" });
  });
}

for (const { tool, reason, fields } of [
  { tool: "subagent_status", reason: "a known label", fields: { id: "review" } },
  { tool: "subagent_steer", reason: "an unknown label", fields: { id: "other" } },
  { tool: "subagent_resume", reason: "no message", fields: { message: undefined } },
  { tool: "subagent_resume", reason: "a blank message", fields: { message: " " } },
  { tool: "subagent_resume", reason: "no target", fields: { id: undefined } },
]) {
  test(`leaves ${tool} with ${reason} alone`, async (t) => {
    // arrange
    const { start, send } = await session(t);
    await start();

    // act
    const message = await send(tool, fields);

    // assert
    assert.deepStrictEqual(message, { id: "review", message: "Continue", ...fields });
  });
}

for (const fields of [{ agent: "worker" }, { label: "other" }, { cwd: "/other" }]) {
  test(`a later change to ${JSON.stringify(fields)} keeps the run from claiming a label`, async (t) => {
    // arrange
    const { send, emit } = await session(t);
    const call = {
      toolName: "subagent",
      toolCallId: "call",
      input: { agent: "demo:plain", label: "review" },
    };
    await emit("tool_call", call);

    // act
    await emit("tool_result", {
      ...call,
      input: { ...call.input, ...fields },
      details: { mode: "single", runId: FIRST },
    });
    const message = await send("subagent_steer");

    // assert
    assert.deepStrictEqual(message, { id: "review", message: "Continue" });
  });
}

test("a resume that changes target keeps the label on the first run", async (t) => {
  // arrange
  const { start, send, emit } = await session(t);
  await start();
  const input = await send("subagent_resume");

  // act
  await emit("tool_result", {
    toolName: "subagent_resume",
    toolCallId: "send",
    input: { ...input, id: "other" },
    details: { mode: "single", asyncId: SECOND },
  });
  const message = await send("subagent_steer");

  // assert
  assert.deepStrictEqual(message, { id: FIRST, message: "Continue" });
});

for (const boundary of ["session_start", "session_shutdown"]) {
  test(`${boundary} clears old labels and ignores late replies`, async (t) => {
    // arrange
    const { start, send, emit } = await session(t);
    await start();
    const late = {
      toolName: "subagent",
      toolCallId: "late",
      input: { agent: "demo:plain", label: "late" },
    };
    await emit("tool_call", late);

    // act
    await emit(boundary, {});
    await emit("tool_result", { ...late, details: { mode: "single", runId: SECOND } });
    const old = await send("subagent_steer");
    const delayed = await send("subagent_resume", { id: "late" });

    // assert
    assert.deepStrictEqual(old, { id: "review", message: "Continue" });
    assert.deepStrictEqual(delayed, { id: "late", message: "Continue" });
  });
}

test("a delayed resume cannot reclaim a label shared by two runs", async (t) => {
  // arrange
  const { start, send, emit } = await session(t);
  await start();
  const input = await send("subagent_resume");
  await start({}, { mode: "single", runId: SECOND });

  // act
  await emit("tool_result", {
    toolName: "subagent_resume",
    toolCallId: "send",
    input,
    details: { mode: "single", asyncId: "third" },
  });
  const message = await send("subagent_steer");

  // assert
  assert.deepStrictEqual(input, { id: FIRST, message: "Continue" });
  assert.deepStrictEqual(message, { id: "review", message: "Continue" });
});
