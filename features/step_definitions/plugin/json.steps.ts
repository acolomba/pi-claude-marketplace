/** @fileoverview Steps for commands that return one JSON result. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { expandFolders, expandTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the user requests a json result with {string}",
  async function (this: ScenarioWorld, command: string) {
    const message = expandTokens(command, this.tokens);
    const exchange = await this.pi.request({ type: "prompt", message });
    assert.deepStrictEqual(exchange.extensionErrors, []);
    assert.deepStrictEqual(exchange.dialogs, []);
    assert.deepStrictEqual(exchange.response.data, { disposition: "handled" });
    assert.deepStrictEqual(
      exchange.entries.map((entry) => entry.customType),
      ["claude-plugin-result"],
    );
    this.commandJson = exchange.entries[0]?.data;
  },
);

Then("the command returns this json:", function (this: ScenarioWorld, expected: string) {
  assert.deepStrictEqual(this.commandJson, JSON.parse(expandFolders(expected, this.tokens)));
});
