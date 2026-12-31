/** @fileoverview Arming and checking a prompt hook's own scripted model. */

import assert from "node:assert/strict";
import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { projectHookText } from "../../lib/hook-session-tokens.ts";
import { runCommand } from "../../lib/pi-commands.ts";
import { promptDisposition } from "../../lib/pi-rpc.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { sessionFileWithPrompt, sessionsFolder } from "../../lib/saved-sessions.ts";
import { finishPromptTurn, readTurnStart } from "../../lib/scripted-model/rpc-turn.ts";
import {
  callMessageRows,
  HOOK_EVENTS,
  HOOK_SIGNALS,
  parseScriptTable,
  readHookModelCalls,
  readModelCalls,
  writeHookModelScript,
} from "../../lib/scripted-model/script.ts";
import { waitForLogLines } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the prompt hook model {string} plays these steps:",
  async function (this: ScenarioWorld, model: string, table: DataTable) {
    const harness = this.profileHarness();
    await writeHookModelScript(harness, model, parseScriptTable(table.raw()));
    assert.deepStrictEqual(await readHookModelCalls(harness), []);
  },
);

const CHECKS = Array.from({ length: 16 }, (_, i) => `check-${String(i + 1).padStart(2, "0")}`);

function sendSignal(harness: string, key: string): Promise<void> {
  return appendFile(path.join(harness, HOOK_SIGNALS), `${JSON.stringify(key)}\n`);
}

Given(
  "pi runs with sixteen prompt hook models that hold their approvals until released",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], models: CHECKS });
    const harness = this.profileHarness();
    this.onRelease(() => sendSignal(harness, "*"));
    for (const id of CHECKS) {
      await writeHookModelScript(harness, `faux/${id}`, [{ reply: '{"ok":true}', hold: true }]);
    }

    assert.deepStrictEqual(await readHookModelCalls(harness), []);
  },
);

function events(logs: ReadonlyMap<string, readonly unknown[]>): [string, string][] {
  return (logs.get(HOOK_EVENTS) ?? []).map((line) => {
    assert.ok(
      Array.isArray(line) &&
        line.length === 2 &&
        typeof line[0] === "string" &&
        typeof line[1] === "string",
    );
    return [line[0], line[1]];
  });
}

// The provider acknowledges a checkpoint on its next turn, before any reply
// is released. The first twelve can arrive in any order.
async function releaseOne(harness: string, lengths: ReadonlyMap<string, number>): Promise<void> {
  const deadline = Date.now() + 10_000;
  async function until(event: string, count: number): Promise<[string, string][]> {
    return events(
      await waitForLogLines(
        harness,
        lengths,
        (logs) => events(logs).filter(([kind]) => kind === event).length >= count,
        `waiting for ${count} ${event} events`,
        deadline - Date.now(),
      ),
    );
  }

  const starts = await until("start", 12);
  const first = starts[0];
  assert.ok(first);
  const model = first[1];
  await sendSignal(harness, `check:${model}`);
  const barrier = await until("check", 1);
  assert.deepStrictEqual(
    barrier.map(([kind]) => kind),
    [...Array<string>(12).fill("start"), "check"],
  );
  assert.strictEqual(new Set(barrier.map(([, id]) => id)).size, 12);
  assert.deepStrictEqual(barrier.at(-1), ["check", model]);
  await sendSignal(harness, model);
  const replacement = await until("start", 13);
  assert.deepStrictEqual(replacement.slice(0, -1), [...barrier, ["return", model]]);
  assert.strictEqual(replacement.at(-1)?.[0], "start");
}

// The admission check and turn settlement each have a separate deadline.
const HELD_TURN_TIMEOUT_MS = 40_000;

async function heldTurn(
  world: ScenarioWorld,
  prompt: string,
  during: (harness: string, lengths: ReadonlyMap<string, number>) => Promise<void>,
): Promise<void> {
  const harness = world.profileHarness();
  const start = await readTurnStart(world.pi, harness);
  const { response } = await world.pi.request({ type: "prompt", message: prompt });
  const disposition = promptDisposition(response);
  try {
    assert.strictEqual(disposition, "started", JSON.stringify(response));
    await during(harness, start.lengths);
  } finally {
    await sendSignal(harness, "*");
  }

  world.recordTurn(await finishPromptTurn(world.pi, harness, prompt, disposition, start));
}

When(
  "the user prompts {string} and releases one of twelve checks before releasing the rest",
  { timeout: HELD_TURN_TIMEOUT_MS },
  async function (this: ScenarioWorld, prompt: string) {
    await heldTurn(this, prompt, releaseOne);
  },
);

When(
  "the user prompts {string} and runs {string} while the first twelve checks wait",
  { timeout: HELD_TURN_TIMEOUT_MS },
  async function (this: ScenarioWorld, prompt: string, command: string) {
    await heldTurn(this, prompt, async (harness, lengths) => {
      await waitForLogLines(
        harness,
        lengths,
        (logs) => events(logs).length >= 12,
        "waiting for twelve checks",
        10_000,
      );
      const result = await runCommand(this.pi, command);
      assert.strictEqual(result.severity, "info");
      assert.deepStrictEqual(
        result.marketplaces.flatMap(({ plugins }) => plugins.map(({ status }) => status)),
        ["uninstalled"],
      );
    });
  },
);

Then("only the first twelve prompt checks receive a request", async function (this: ScenarioWorld) {
  const calls = await readHookModelCalls(this.profileHarness());
  assert.deepStrictEqual(
    calls.map(({ model }) => model).sort(),
    CHECKS.slice(0, 12).map((id) => `faux/${id}`),
  );
});

Then(
  "all sixteen checks finish once with at most twelve outstanding",
  function (this: ScenarioWorld) {
    const started = new Set<string>();
    const active = new Set<string>();
    let peak = 0;
    let checks = 0;
    for (const [event, model] of events(this.requireTurn().logs)) {
      if (event === "start") {
        assert.ok(!started.has(model), model);
        started.add(model);
        active.add(model);
        peak = Math.max(peak, active.size);
      } else if (event === "return") {
        assert.ok(active.delete(model), model);
      } else {
        assert.strictEqual(event, "check");
        assert.ok(active.has(model));
        checks++;
      }
    }

    assert.deepStrictEqual(started, new Set(CHECKS.map((id) => `faux/${id}`)));
    assert.deepStrictEqual(
      { peak, checks, remaining: active.size },
      { peak: 12, checks: 1, remaining: 0 },
    );
  },
);

Then("the prompt hook models receive no calls", async function (this: ScenarioWorld) {
  assert.deepStrictEqual(await readHookModelCalls(this.profileHarness()), []);
});

// In the model-switch control Pi sends its ordinary session prompt and tools.
// Its model section names the selected model. The rest must match exactly.
async function compareCalls(
  world: ScenarioWorld,
  table: DataTable,
  byModel: boolean,
): Promise<void> {
  const harness = world.profileHarness();
  const [session] = await readModelCalls(harness);
  const calls = await readHookModelCalls(harness);
  if (byModel) {
    calls.sort((a, b) => a.model.localeCompare(b.model));
  }

  const ids = new Map<string, string>();
  const rows = calls.flatMap((call) => {
    const tools =
      call.tools.length > 0 && isDeepStrictEqual(call.tools, session?.tools)
        ? "{session tools}"
        : JSON.stringify(call.tools);
    const switched = session?.systemPrompt.replace(
      "model Faux Model (id: faux-1, provider: faux)",
      `model ${call.model.slice("faux/".length)} (provider: faux)`,
    );
    const system =
      call.systemPrompt !== "" && call.systemPrompt === switched
        ? "{session prompt}"
        : call.systemPrompt;
    const fields = [
      call.model,
      String(call.index),
      String(call.overflow),
      call.thinkingLevel,
      tools,
    ];
    return [
      [...fields, "system", system],
      ...callMessageRows([call]).map(([, role, text]) => {
        const projected = projectTokens("text", projectHookText(text), world.tokens)
          .replace(/"duration_ms":\d+(?=\}$)/u, '"duration_ms":{milliseconds}')
          .replaceAll(/"session_id":"[0-9a-f-]{36}"/gu, '"session_id":"{session id}"')
          .replaceAll(/"tool_use_id":"(tool:[^"]+)"/gu, (_match: string, id: string) => {
            const token = ids.get(id) ?? `{tool use ${ids.size + 1}}`;
            ids.set(id, token);
            return `"tool_use_id":"${token}"`;
          });
        return [...fields, role, projected];
      }),
    ];
  });
  assert.deepStrictEqual(
    [["model", "index", "overflow", "thinking", "tools", "role", "text"], ...rows],
    table.raw(),
  );
}

Then(
  "the prompt hook models receive these calls:",
  async function (this: ScenarioWorld, table: DataTable) {
    await compareCalls(this, table, false);
  },
);

Then(
  "the prompt hook models receive these calls in model order:",
  async function (this: ScenarioWorld, table: DataTable) {
    await compareCalls(this, table, true);
  },
);

Then("pi returns these model replies:", function (this: ScenarioWorld, table: DataTable) {
  const replies = this.requireTurn().records.flatMap((record) => {
    const message = record.message;
    if (
      record.type !== "message_end" ||
      typeof message !== "object" ||
      message === null ||
      !("role" in message) ||
      message.role !== "assistant"
    ) {
      return [];
    }

    assert.ok("content" in message && Array.isArray(message.content));
    return message.content.map((part: unknown) => {
      assert.ok(
        typeof part === "object" &&
          part !== null &&
          "type" in part &&
          part.type === "text" &&
          "text" in part,
      );
      return [part.text];
    });
  });
  assert.deepStrictEqual([["reply"], ...replies], table.raw());
  this.markTurnCompared();
});

Then(
  "the saved session and evaluator calls have these fields:",
  async function (this: ScenarioWorld, table: DataTable) {
    const turn = this.requireTurn();
    const file = await sessionFileWithPrompt(sessionsFolder(this.tokens), turn.prompt);
    const session = await readFile(file, "utf8");
    assert.doesNotMatch(session, /private-policy|private-answer/u);
    const messages = [];
    const roles = [];
    const charges = [];
    for (const line of session.trimEnd().split("\n")) {
      const entry: unknown = JSON.parse(line);
      assert.ok(entry && typeof entry === "object" && "type" in entry);
      if (entry.type === "message") {
        assert.ok("message" in entry);
        const message = entry.message;
        assert.ok(message && typeof message === "object" && "role" in message);
        messages.push(message);
        roles.push(message.role);
      } else if (entry.type === "usage") {
        const fields = Object.entries(entry).filter(
          ([name]) => !["type", "id", "parentId", "timestamp"].includes(name),
        );
        charges.push(Object.fromEntries(fields));
      }
    }

    const ended = turn.records.filter((record) => record.type === "message_end");
    assert.deepStrictEqual(
      messages,
      ended.map((record) => record.message),
    );
    const calls = await readHookModelCalls(this.profileHarness());
    assert.deepStrictEqual(
      [
        ["message roles", JSON.stringify(roles)],
        [
          "evaluator calls",
          JSON.stringify(calls.map(({ model, index, overflow }) => [model, index, overflow])),
        ],
        ["usage entries", JSON.stringify(charges)],
      ],
      table.raw(),
    );
  },
);
