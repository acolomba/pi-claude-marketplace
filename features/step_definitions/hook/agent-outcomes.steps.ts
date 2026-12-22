/** @fileoverview Checks the child's post-tool input and the parent's final Bash status. */

import assert from "node:assert/strict";

import { type DataTable, Then } from "@cucumber/cucumber";

import { projectTokens } from "../../lib/run-tokens.ts";
import { readAgentActivity } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then(
  "the agent hook checks these bash results in one child:",
  function (this: ScenarioWorld, table: DataTable) {
    const { bus, calls } = readAgentActivity(this.profileHarness());
    const [child] = calls;
    assert.ok(child);
    assert.strictEqual(calls.length, 1);
    assert.deepStrictEqual(
      bus.filter(({ event }) => event !== "update").map(({ event }) => event),
      ["register", "request", "started", "response"],
    );
    assert.strictEqual(bus.at(-1)?.status, "completed");
    assert.deepStrictEqual(
      [child.key, child.model, child.index, child.overflow, child.wrapped],
      ["check", "faux/faux-1", 0, false, true],
    );
    assert.deepStrictEqual([...child.tools].sort(), [
      "find",
      "grep",
      "ls",
      "read",
      "structured_output",
    ]);
    const rows = child.messages.map(([role, text]) => [
      role,
      projectTokens("text", text, this.tokens)
        .replace(/"session_id":"[0-9a-f-]{36}"/u, '"session_id":"{session id}"')
        .replace(/"tool_use_id":"tool:[^"]+"/u, '"tool_use_id":"{tool use 1}"')
        .replace(/"duration_ms":\d+(?=\}$)/u, '"duration_ms":{milliseconds}'),
    ]);
    assert.deepStrictEqual([["role", "text"], ...rows], table.raw());
  },
);

Then(
  "pi reports a bash {word} after the agent check and replies {string}",
  function (this: ScenarioWorld, outcome: string, text: string) {
    assert.ok(outcome === "success" || outcome === "failure");
    const messages = this.requireTurn().records.filter(({ type }) => type === "message_end");
    const results = messages.map(({ message }) => {
      assert.ok(message && typeof message === "object" && "role" in message);
      if (message.role === "toolResult") {
        assert.ok("toolName" in message && "isError" in message);
        return [message.toolName, message.isError];
      }

      if (message.role === "assistant") {
        assert.ok("stopReason" in message && "content" in message);
        return message.stopReason === "toolUse" ? "toolUse" : [message.stopReason, message.content];
      }

      return message.role;
    });

    assert.deepStrictEqual(
      results.filter((role) => role !== "user" && role !== "system"),
      ["toolUse", ["bash", outcome === "failure"], ["stop", [{ type: "text", text }]]],
    );
  },
);
