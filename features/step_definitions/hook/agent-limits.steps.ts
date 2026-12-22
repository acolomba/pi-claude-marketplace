/** @fileoverview Steps for a saved parent, overlapping checks and child budgets. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { sessionFileWithPrompt, sessionsFolder } from "../../lib/saved-sessions.ts";
import { readAgentActivity, readHookModelCalls } from "../../lib/scripted-model/script.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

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

function charge(kind: string, name: string, report: Counters) {
  const [provider, model] = name.split("/");
  return {
    kind: "claude_hook",
    provider,
    model,
    note: `${kind} hook demo/PreToolUse`,
    usage: usage(report),
  };
}

type Activity = ReturnType<typeof readAgentActivity>;

// Compare every charge to the peer response, including the cache counters
// the faux provider estimates for an error.
function agentCharges({ bus, calls }: Activity, rows: string[][]) {
  const replies = bus.filter(({ event }) => event === "response");
  if (replies.length === 0) {
    assert.deepStrictEqual({ bus, calls }, { bus: [], calls: [] });
    return [];
  }

  const [reply] = replies;
  assert.ok(reply?.model && reply.usage && reply.status && reply.agent);
  const { input, output, cacheRead, cacheWrite, cost, turns, toolCalls } = reply.usage;
  assert.ok(
    input !== undefined &&
      output !== undefined &&
      cacheRead !== undefined &&
      cacheWrite !== undefined &&
      cost !== undefined,
  );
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
  return [charge("agent", reply.model, { input, output, cacheRead, cacheWrite, cost })];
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
    .sort((a, b) => a.note.localeCompare(b.note));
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
      expected.push(charge("prompt", call.model, inputOnly(333)));
    }

    assert.deepStrictEqual(rows, table.raw());
    assert.strictEqual(entries.length, expected.length);
    assert.deepStrictEqual(
      entries.map((entry) =>
        Object.fromEntries(
          Object.entries(entry).filter(
            ([key]) => !["type", "id", "parentId", "timestamp"].includes(key),
          ),
        ),
      ),
      expected,
    );
  },
);
