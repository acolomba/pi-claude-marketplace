/** @fileoverview Steps for a saved parent, overlapping checks and child budgets. */

import assert from "node:assert/strict";
import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { sessionFileWithPrompt, sessionsFolder } from "../../lib/saved-sessions.ts";
import { readTurnStart, runPromptTurn } from "../../lib/scripted-model/rpc-turn.ts";
import {
  readAgentActivity,
  readHookModelCalls,
  HOOK_SIGNALS,
  HOOK_EVENTS,
  writeAgentScript,
  writeHookModelScript,
} from "../../lib/scripted-model/script.ts";
import { waitForLogLines } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

import type { ScriptStep } from "../../lib/scripted-model/script.ts";

Given(
  "pi saves the parent of an agent check with the model set {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, set: string) {
    assert.match(set, /^(?:family|session)$/u);
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      models: set === "family" ? ["claude-haiku-5-5", "claude-opus-5-5"] : [],
      session: "saved",
    });
  },
);

const BATCH = Array.from({ length: 16 }, (_, i) => ({ id: `rule${i + 1}`, agent: i % 4 === 1 }));

function release(harness: string, key: string) {
  return appendFile(path.join(harness, HOOK_SIGNALS), JSON.stringify(key) + "\n");
}

function holdAgent(harness: string, key: string, model: string, reason?: string) {
  const value = reason ? { ok: false, reason } : { ok: true };
  return writeAgentScript(harness, model, key, [
    { tool: "structured_output", arguments: { value }, hold: true },
  ]);
}

Given(
  "pi holds the replies for twelve prompt checks and four agent checks",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      models: BATCH.map(({ id }) => id),
    });
    const harness = this.profileHarness();
    this.onRelease(() => release(harness, "*"));
    for (const { id, agent } of BATCH) {
      const model = `faux/${id}`;
      if (agent) {
        await holdAgent(harness, id, model);
      } else {
        await writeHookModelScript(harness, model, [{ reply: '{"ok":true}', hold: true }]);
      }
    }

    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
    assert.deepStrictEqual(await readHookModelCalls(harness), []);
  },
);

Given(
  'pi holds two agent checks for each command and the first check refuses "touch blocked"',
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: ["pi-subagents"] });
    const harness = this.profileHarness();
    this.onRelease(() => release(harness, "*"));
    await holdAgent(harness, "first", "faux/faux-1", "First command refused.");
    for (const key of ["second", "third", "fourth"]) {
      await holdAgent(harness, key, "faux/faux-1");
    }

    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
  },
);

// Each model call asks for one tool. The refusal is the last call.
function refuseAfter(harness: string, key: string, calls: readonly ScriptStep[], reason: string) {
  const refusal = { tool: "structured_output", arguments: { value: { ok: false, reason } } };
  return writeAgentScript(harness, "faux/faux-1", key, [...calls, refusal]);
}

function readsOf(file: string, count: number): ScriptStep[] {
  return Array.from({ length: count }, () => ({ tool: "read", arguments: { path: file } }));
}

Given(
  "the agent hook {string} reads {string} {int} time(s) and then refuses because {string}",
  async function (this: ScenarioWorld, key: string, file: string, count: number, reason: string) {
    await refuseAfter(this.profileHarness(), key, readsOf(file, count), reason);
  },
);

// The companion refuses an answer without its wrapper before its guard counts it.
Given(
  "the agent hook {string} reads {string} {int} times, answers without the wrapper, and then refuses because {string}",
  async function (this: ScenarioWorld, key: string, file: string, count: number, reason: string) {
    const malformed = { tool: "structured_output", arguments: { ok: false, reason } };
    await refuseAfter(this.profileHarness(), key, [...readsOf(file, count), malformed], reason);
  },
);

Given(
  "pi holds a late refusal from the agent hook {string} and an approval from the agent hook {string}",
  async function (this: ScenarioWorld, late: string, next: string) {
    const harness = this.profileHarness();
    this.onRelease(() => release(harness, "*"));
    await holdAgent(harness, late, "faux/faux-1", "The late check disagrees.");
    await holdAgent(harness, next, "faux/faux-1");
    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
  },
);

// Stop waiting for a missing delegation before the held provider gives up.
async function observe(harness: string, ready: (activity: Activity) => boolean, what: string) {
  await waitForLogLines(
    harness,
    new Map(),
    () => ready(readAgentActivity(harness, "poll")),
    what,
    10_000,
  );
}

function requestsOf({ bus }: Activity) {
  return bus.filter(({ event }) => event === "request");
}

function replies({ bus }: Activity) {
  return bus.filter(({ event }) => event === "response");
}

// Pi awaits the preflight for each tool. Within each preflight the siblings
// overlap. Wait for a terminal response before releasing the earlier request.
async function reversePair(harness: string, offset: number) {
  await observe(harness, ({ calls }) => calls.length >= offset + 2, "missing pair");
  const activity = readAgentActivity(harness);
  const pair = activity.bus.filter(({ event }) => event === "request").slice(offset);
  assert.strictEqual(pair.length, 2);
  assert.strictEqual(replies(activity).length, offset);
  for (const request of pair.reverse()) {
    assert.ok(request.agent);
    await release(harness, `agent:${request.agent}`);
    await observe(
      harness,
      (active) => replies(active).some((r) => r.requestId === request.requestId),
      "missing response",
    );
  }
}

// The turn's own deadline bounds the held checks too.
async function heldTurn(
  world: ScenarioWorld,
  prompt: string,
  during: (harness: string) => Promise<void>,
) {
  const harness = world.profileHarness();
  const start = await readTurnStart(world.pi, harness);
  const [turn] = await Promise.all([
    runPromptTurn(world.pi, harness, prompt, start),
    during(harness).finally(() => release(harness, "*")),
  ]);
  world.recordTurn(turn);
}

When(
  "the user prompts {string} and releases each pair of agent checks in reverse order",
  async function (this: ScenarioWorld, prompt: string) {
    await heldTurn(this, prompt, async (harness) => {
      await reversePair(harness, 0);
      await reversePair(harness, 2);
    });
  },
);

// The late provider ignores its cancellation until this release, so the
// refusal reaches the companion after the deadline and before the next answer.
async function releaseLate(harness: string) {
  await observe(harness, ({ calls }) => calls.length >= 1, "missing late check");
  await observe(
    harness,
    ({ bus }) => bus.some(({ event }) => event === "cancel"),
    "missing cancellation",
  );
  await observe(harness, ({ calls }) => calls.length >= 2, "missing next check");
  const [late, next] = requestsOf(readAgentActivity(harness));
  assert.ok(late?.agent && next?.agent);
  const player = `agent:${late.agent}`;
  await release(harness, player);
  const logs = await waitForLogLines(
    harness,
    new Map(),
    (lines) =>
      lines.get(HOOK_EVENTS)?.some((line) => isDeepStrictEqual(line, ["return", player])) ?? false,
    "missing late refusal",
    10_000,
  );
  assert.deepStrictEqual(logs.get(HOOK_EVENTS), [
    ["start", player],
    ["start", `agent:${next.agent}`],
    ["return", player],
  ]);
  await observe(
    harness,
    (seen) => replies(seen).some((r) => r.requestId === late.requestId),
    "missing late response",
  );
}

When(
  "the user prompts {string} and the late refusal arrives while the next check waits",
  async function (this: ScenarioWorld, prompt: string) {
    await heldTurn(this, prompt, releaseLate);
  },
);

When(
  "the user types {string} in pi's terminal and the agent check starts",
  { timeout: 30_000 },
  async function (this: ScenarioWorld, line: string) {
    this.requireTuiSession().sendLine(line);
    await observe(
      this.profileHarness(),
      ({ calls }) => calls.length === 1,
      "missing terminal check",
    );
  },
);

interface Counters {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  readonly cost: number;
}

function usage({ input, output, cacheRead, cacheWrite, cost }: Counters) {
  return {
    input,
    output,
    cacheRead,
    cacheWrite,
    totalTokens: input + output + cacheRead + cacheWrite,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: cost },
  };
}

function inputOnly(input: number) {
  return { input, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
}

function charge(kind: string, name: string, note: string, report: Counters) {
  const [provider, model] = name.split("/");
  return { kind, provider, model, note, usage: usage(report) };
}

type Activity = ReturnType<typeof readAgentActivity>;

// The one charge that pi-subagents records for a check: the whole usage of its
// response, including the cache counters the faux provider estimates.
function childCharge({ agent, model, usage: report }: Activity["bus"][number]) {
  assert.ok(agent && model && report);
  const { input, output, cacheRead, cacheWrite, cost } = report;
  assert.ok(
    input !== undefined &&
      output !== undefined &&
      cacheRead !== undefined &&
      cacheWrite !== undefined &&
      cost !== undefined,
  );
  return charge("subagent", model, `${agent} {run}`, {
    input,
    output,
    cacheRead,
    cacheWrite,
    cost,
  });
}

function agentCharges({ bus, calls }: Activity, rows: string[][]) {
  const replies = bus.filter(({ event }) => event === "response");
  if (replies.length === 0) {
    assert.deepStrictEqual({ bus, calls }, { bus: [], calls: [] });
    return [];
  }

  const [reply] = replies;
  assert.ok(reply?.model && reply.usage && reply.status && reply.agent);
  const { input, turns, toolCalls } = reply.usage;
  assert.deepStrictEqual(replies, [reply]);
  assert.strictEqual(turns, calls.length);
  assert.strictEqual(toolCalls, turns - Number(reply.status === "failed"));
  assert.deepStrictEqual(
    calls.map(({ tag, model, key, index, overflow, wrapped, messages }) => [
      tag,
      model,
      key,
      index,
      overflow,
      wrapped,
      messages.map(([role]) => role),
    ]),
    calls.map((_, i) => [
      reply.agent,
      reply.model,
      "private",
      i,
      false,
      true,
      i === 0 ? ["user"] : ["user", "assistant", "tool result"],
    ]),
  );
  rows.push(["agent", reply.model, reply.status, String(turns), String(input)]);
  return [childCharge(reply)];
}

interface SavedEntry {
  readonly type: string;
  readonly message: { readonly role: string; readonly usage?: ReturnType<typeof usage> };
  readonly usage: ReturnType<typeof usage>;
  readonly note: string;
}

async function parentEntries(world: ScenarioWorld, tokens: number) {
  const turn = world.requireTurn();
  const file = await sessionFileWithPrompt(sessionsFolder(world.tokens), turn.prompt);
  const session = await readFile(file, "utf8");
  assert.doesNotMatch(
    session,
    /private-(?:policy|answer|file|failure)|\[\[private\]\]|structured_output/u,
  );
  const entries = session
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line) as SavedEntry);
  const messages = entries.filter(({ type }) => type === "message").map(({ message }) => message);
  assert.deepStrictEqual(
    messages.map(({ role }) => role),
    ["system", "user", "assistant", "toolResult", "assistant"],
  );
  assert.deepStrictEqual(
    messages,
    turn.records.flatMap((record) => (record.type === "message_end" ? [record.message] : [])),
  );
  const main = messages.flatMap(({ usage: record }) => (record ? [record] : []));
  assert.deepStrictEqual(main, [usage(inputOnly(201)), usage(inputOnly(302))]);
  assert.strictEqual(
    main.reduce((sum, row) => sum + row.totalTokens, 0),
    tokens,
  );
  return entries
    .filter(({ type }) => type === "usage")
    .sort((a, b) => a.note.localeCompare(b.note))
    .map((entry) =>
      Object.fromEntries(
        Object.entries({
          ...entry,
          note: entry.note.replace(/^(pcm-hook-\S+) [0-9a-f-]+$/u, "$1 {run}"),
        }).filter(([key]) => !["type", "id", "parentId", "timestamp"].includes(key)),
      ),
    );
}

Then(
  "the saved parent records {int} main tokens and these terminal charges:",
  async function (this: ScenarioWorld, tokens: number, table: DataTable) {
    const entries = await parentEntries(this, tokens);
    const harness = this.profileHarness();
    const rows = [["kind", "model", "status", "calls", "input"]];
    const expected = agentCharges(readAgentActivity(harness), rows);
    for (const call of await readHookModelCalls(harness)) {
      assert.deepStrictEqual([call.index, call.overflow, call.tools], [0, false, []]);
      rows.push(["prompt", call.model, "completed", "1", "333"]);
      expected.push(
        charge("claude_hook", call.model, "prompt hook demo/PreToolUse", inputOnly(333)),
      );
    }

    assert.deepStrictEqual(rows, table.raw());
    assert.deepStrictEqual(entries, expected);
  },
);

function checkCancellations(activity: Activity, expected: Activity["bus"]) {
  function ids({ requestId, ownerRunId, nodeId }: Activity["bus"][number]) {
    return JSON.stringify([requestId, ownerRunId, nodeId]);
  }

  const cancelled = activity.bus.filter(({ event }) => event === "cancel");
  assert.deepStrictEqual(cancelled.map(ids).sort(), expected.map(ids).sort());
}

// Every model call of a child asks for one tool. A cancellation does not stop
// a provider at once, so only the calls up to the expected count are compared.
function checkChild(
  activity: Activity,
  request: Activity["bus"][number],
  status: string,
  count: number,
) {
  const { requestId, ownerRunId, nodeId, agent, model, key } = request;
  assert.ok(requestId && ownerRunId && nodeId && agent && model && key);
  const [reply, ...others] = replies(activity).filter((r) => r.requestId === requestId);
  assert.ok(reply);
  assert.deepStrictEqual(
    [reply.ownerRunId, reply.nodeId, reply.agent, reply.status, others],
    [ownerRunId, nodeId, agent, status, []],
  );
  const calls = activity.calls.filter((call) => call.tag === agent).slice(0, count);
  assert.deepStrictEqual(
    calls.map((c) => [c.key, c.model, c.index, c.overflow, c.wrapped, c.messages.length]),
    Array.from({ length: count }, (_, i) => [key, model, i, false, true, 2 * i + 1]),
  );
  return reply;
}

function checkedChildren(activity: Activity, removed = false) {
  const requests = requestsOf(activity);
  checkCancellations(activity, removed ? requests : []);
  assert.strictEqual(replies(activity).length, requests.length);
  assert.strictEqual(activity.calls.length, requests.length);
  assert.strictEqual(new Set(requests.map((r) => r.agent)).size, requests.length);
  assert.strictEqual(new Set(requests.map((r) => r.requestId)).size, requests.length);
  for (const request of requests) {
    checkChild(activity, request, removed ? "cancelled" : "completed", 1);
  }

  return requests;
}

function peaks(history: readonly unknown[], keys: string[], count: number) {
  const active = new Set<string>();
  const started: string[] = [];
  const returned: string[] = [];
  let peak = 0;
  const checkpoints: number[] = [];
  for (const item of history) {
    assert.ok(Array.isArray(item) && item.length === 2);
    const [event, key] = item as unknown[];
    assert.ok(typeof key === "string");
    switch (event) {
      case "start":
        active.add(key);
        started.push(key);
        peak = Math.max(peak, active.size);
        break;
      case "return":
        assert.ok(active.delete(key));
        returned.push(key);
        break;
      default:
        assert.strictEqual(event, "check");
        assert.ok(active.has(key));
        checkpoints.push(active.size);
    }
  }

  assert.deepStrictEqual(started.sort(), keys.sort());
  assert.deepStrictEqual(returned.sort(), keys);
  assert.deepStrictEqual(
    { peak, checkpoints },
    { peak: 12, checkpoints: count === 16 ? [12] : [] },
  );
}

Then(
  "the first {int} mixed checks each finish once with a peak of 12",
  async function (this: ScenarioWorld, count: number) {
    const harness = this.profileHarness();
    const selected = BATCH.slice(0, count);
    const removed = count === 12;
    if (removed) {
      await observe(
        harness,
        (seen) => replies(seen).length >= 3,
        "missing responses after removal",
      );
    }

    const activity = readAgentActivity(harness);
    const requests = checkedChildren(activity, removed);
    assert.deepStrictEqual(
      requests.map((r) => [r.key, r.model]),
      selected.filter((r) => r.agent).map(({ id }) => [id, `faux/${id}`]),
    );
    const prompts = await readHookModelCalls(harness);
    assert.deepStrictEqual(
      prompts.map((r) => [r.model, r.index, r.overflow]).sort(),
      selected
        .filter((r) => !r.agent)
        .map(({ id }) => [`faux/${id}`, 0, false])
        .sort(),
    );
    const keys = [...requests.map((r) => `agent:${r.agent}`), ...prompts.map((r) => r.model)];
    peaks(this.requireTurn().logs.get(HOOK_EVENTS) ?? [], keys, count);
  },
);

Then(
  "the four agent replies arrive in this order:",
  function (this: ScenarioWorld, table: DataTable) {
    const activity = readAgentActivity(this.profileHarness());
    const requests = checkedChildren(activity);
    assert.deepStrictEqual(
      requests.map((r) => r.key),
      ["first", "second", "third", "fourth"],
    );
    const rows = replies(activity).map((reply) => {
      const call = activity.calls.find((c) => c.tag === reply.agent);
      const message = call?.messages[0]?.[1];
      assert.ok(call && message);
      const payload = JSON.parse(message.slice(message.indexOf("{"))) as {
        tool_input: { command: string };
      };
      return [call.key, payload.tool_input.command];
    });
    assert.deepStrictEqual([["rule", "command"], ...rows], table.raw());
  },
);

// The turn can settle before the companion answers a cancelled request.
async function finishedCheck(harness: string, key: string, status: string, count: number) {
  await observe(
    harness,
    (seen) => replies(seen).length === requestsOf(seen).length,
    `missing response for ${key}`,
  );
  const activity = readAgentActivity(harness);
  const [request, ...others] = requestsOf(activity).filter((r) => r.key === key);
  assert.ok(request);
  assert.deepStrictEqual(others, []);
  const reply = checkChild(activity, request, status, count);
  assert.strictEqual(reply.usage?.toolCalls, count);
  return { activity, request, reply };
}

Then(
  "the agent hook {string} completes with {int} tool calls",
  async function (this: ScenarioWorld, key: string, count: number) {
    const { activity, request } = await finishedCheck(
      this.profileHarness(),
      key,
      "completed",
      count,
    );
    const { requestId } = request;
    assert.ok(!activity.bus.some((r) => r.event === "cancel" && r.requestId === requestId));
    assert.strictEqual(activity.calls.filter((c) => c.tag === request.agent).length, count);
  },
);

Then(
  "the agent hook {string} is cancelled after {int} tool calls",
  async function (this: ScenarioWorld, key: string, count: number) {
    const { activity, request } = await finishedCheck(
      this.profileHarness(),
      key,
      "cancelled",
      count,
    );
    checkCancellations(activity, [request]);
  },
);

Then(
  "only the late check is cancelled and the next check completes",
  function (this: ScenarioWorld) {
    const activity = readAgentActivity(this.profileHarness());
    const [late, next, ...others] = requestsOf(activity);
    assert.ok(late && next);
    assert.deepStrictEqual([late.key, next.key, others], ["late", "next", []]);
    checkCancellations(activity, [late]);
    checkChild(activity, late, "cancelled", 1);
    checkChild(activity, next, "completed", 1);
    assert.deepStrictEqual(
      replies(activity).map((r) => r.requestId),
      [late.requestId, next.requestId],
    );
  },
);

Then(
  "the saved parent records {int} main tokens and one charge for the agent hook {string}, cancelled after {int} tool calls",
  async function (this: ScenarioWorld, tokens: number, key: string, count: number) {
    const { reply } = await finishedCheck(this.profileHarness(), key, "cancelled", count);
    const expected = childCharge(reply);
    assert.ok(expected.usage.totalTokens > 0);
    assert.deepStrictEqual(await parentEntries(this, tokens), [expected]);
  },
);
