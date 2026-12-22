/** @fileoverview The Bash result and final reply that Pi reports after a prompt hook. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

Then(
  "pi reports a bash {word} after the prompt hook and replies {string}",
  function (this: ScenarioWorld, outcome: string, text: string) {
    assert.ok(outcome === "success" || outcome === "failure");
    const messages = this.requireTurn().records.filter((record) => record.type === "message_end");
    const result = messages.at(-2)?.message;
    const reply = messages.at(-1)?.message;
    assert.ok(
      result &&
        typeof result === "object" &&
        "role" in result &&
        "toolName" in result &&
        "isError" in result,
    );
    assert.deepStrictEqual(
      [result.role, result.toolName, result.isError],
      ["toolResult", "bash", outcome === "failure"],
    );
    assert.ok(
      reply &&
        typeof reply === "object" &&
        "role" in reply &&
        "stopReason" in reply &&
        "content" in reply,
    );
    assert.deepStrictEqual(
      [reply.role, reply.stopReason, reply.content],
      ["assistant", "stop", [{ type: "text", text }]],
    );
    this.markTurnCompared();
  },
);
