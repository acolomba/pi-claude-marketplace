/** @fileoverview Tool results from installed prompt hooks that end the turn. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

Then(
  "the prompt hook leaves this failed bash result {string}",
  function (this: ScenarioWorld, reason: string) {
    const results = [];
    for (const { type, message } of this.requireTurn().records) {
      if (type !== "message_end") {
        continue;
      }

      assert.ok(message && typeof message === "object" && "role" in message);
      if (message.role === "toolResult") {
        assert.ok("toolName" in message && "isError" in message && "content" in message);
        results.push([message.toolName, message.isError, message.content]);
      }
    }

    assert.deepStrictEqual(results, [["bash", true, [{ type: "text", text: reason }]]]);
  },
);
