/** @fileoverview Scripts and observations for checks run by pi-subagents. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { projectHookText } from "../../lib/hook-session-tokens.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import {
  parseScriptTable,
  readAgentActivity,
  writeAgentScript,
} from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the agent hook {string} on {string} plays these steps:",
  async function (this: ScenarioWorld, key: string, model: string, table: DataTable) {
    const harness = this.profileHarness();
    await writeAgentScript(harness, model, key, parseScriptTable(table.raw()));
    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
  },
);

Then("the agent hooks have no child activity", function (this: ScenarioWorld) {
  assert.deepStrictEqual(readAgentActivity(this.profileHarness()), { bus: [], calls: [] });
});

Then(
  "the agent hook sends these messages to one structured child:",
  function (this: ScenarioWorld, table: DataTable) {
    const { bus, calls } = readAgentActivity(this.profileHarness());
    const [child] = calls;
    assert.ok(child);
    assert.match(child.tag, /^pcm-hook-[0-9a-f-]{36}$/u);
    assert.strictEqual(calls.length, 1);
    const [registration, request, ...events] = bus;
    assert.deepStrictEqual(registration, {
      event: "register",
      agent: child.tag,
      tools: ["read", "grep", "find", "ls"],
    });
    assert.ok(request?.requestId && request.ownerRunId && request.nodeId);
    const ids = {
      requestId: request.requestId,
      ownerRunId: request.ownerRunId,
      nodeId: request.nodeId,
    };
    assert.deepStrictEqual(request, {
      event: "request",
      agent: child.tag,
      key: child.key,
      model: child.model,
      structured: true,
      ...ids,
    });
    assert.deepStrictEqual(
      events.filter(({ event }) => event !== "update").map(({ event }) => event),
      ["started", "response"],
    );
    assert.strictEqual(events.at(-1)?.status, "completed");
    for (const { requestId, ownerRunId, nodeId } of events) {
      assert.deepStrictEqual({ requestId, ownerRunId, nodeId }, ids);
    }

    const rows = child.messages.map(([role, text]) => [
      child.key,
      child.model,
      String(child.index),
      String(child.overflow),
      String(child.wrapped),
      JSON.stringify([...child.tools].sort()),
      role,
      projectTokens("text", projectHookText(text), this.tokens)
        .replace(/"session_id":"[0-9a-f-]{36}"/u, '"session_id":"{session id}"')
        .replace(/"tool_use_id":"tool:[^"]+"/u, '"tool_use_id":"{tool use 1}"'),
    ]);
    assert.deepStrictEqual(
      [["key", "model", "index", "overflow", "wrapped", "tools", "role", "text"], ...rows],
      table.raw(),
    );
  },
);
