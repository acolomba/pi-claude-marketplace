/** @fileoverview Issues a batch and checks its hook against the individual calls. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG, type HookRun } from "../../lib/hook-recorder.ts";
import {
  parseScriptTable,
  readModelScript,
  writeModelScript,
} from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

async function scriptBatch(world: ScenarioWorld, table: DataTable, reply?: string): Promise<void> {
  const [header, ...rows] = table.raw();
  assert.deepStrictEqual(header, ["tool", "arguments"]);
  const calls = parseScriptTable([[...header, "reply"], ...rows.map((row) => [...row, ""])]).map(
    (step) => {
      assert.ok("tool" in step);
      return step;
    },
  );
  const [first, ...parallel] = calls;
  assert.ok(first && parallel.length > 0);
  const steps = [{ ...first, parallel }, ...(reply === undefined ? [] : [{ reply }])];
  const harness = world.profileHarness();
  await writeModelScript(harness, steps);
  assert.deepStrictEqual(await readModelScript(harness), steps);
}

Given(
  "the scripted model requests these tools in one message and then replies {string}:",
  async function (this: ScenarioWorld, reply: string, table: DataTable) {
    await scriptBatch(this, table, reply);
  },
);

Given(
  "the scripted model requests these tools in one message:",
  async function (this: ScenarioWorld, table: DataTable) {
    await scriptBatch(this, table);
  },
);

Then(
  "one hook with hook event name {string} records these tool calls with each original tool use id:",
  function (this: ScenarioWorld, event: string, table: DataTable) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    assert.deepStrictEqual(table.raw()[0], ["tool name", "tool input", "tool response"]);
    const expected = table.hashes();
    const ids = expected.map(
      (row) =>
        runs.find(
          (run) =>
            run.event === "PostToolUse" &&
            JSON.stringify(run.stdin.tool_input) === row["tool input"],
        )?.stdin.tool_use_id,
    );
    assert.ok(ids.every((id) => typeof id === "string" && id !== ""));
    assert.equal(new Set(ids).size, expected.length);
    assert.deepStrictEqual(
      runs.map((run) => run.stdin.hook_event_name),
      [...ids.map(() => "PostToolUse"), event],
    );
    assert.deepStrictEqual(
      runs.at(-1)?.stdin.tool_calls,
      expected.map((row, index) => ({
        tool_name: row["tool name"],
        tool_input: JSON.parse(row["tool input"] ?? "") as unknown,
        tool_response: row["tool response"],
        tool_use_id: ids[index],
      })),
    );
  },
);
