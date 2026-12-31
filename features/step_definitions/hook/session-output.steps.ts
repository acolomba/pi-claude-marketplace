/** @fileoverview The first turn of a session and the instructions for a compaction. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import {
  finishPromptTurn,
  readTurnStart,
  runPromptTurn,
} from "../../lib/scripted-model/rpc-turn.ts";
import { callMessageRows, modelCallsOf } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the user prompts {string} after the session hook supplies a first prompt",
  async function (this: ScenarioWorld, prompt: string) {
    const harness = this.profileHarness();
    const start = await readTurnStart(this.pi, harness);
    const first = await runPromptTurn(this.pi, harness, prompt, start);
    // Wait for the user's turn too, keeping the model log from both turns.
    const from =
      start.from + first.records.findIndex((record) => record.type === "agent_settled") + 1;
    this.recordTurn(
      await finishPromptTurn(this.pi, harness, prompt, first.disposition, { ...start, from }),
    );
  },
);

Then(
  "the model receives these compaction instructions:",
  function (this: ScenarioWorld, instructions: string): void {
    const prompts = callMessageRows(modelCallsOf(this.requireTurn().logs));
    const focus = prompts.map(([, role, text]) => [
      role,
      text.split("\n\nAdditional focus: ").slice(1),
    ]);
    assert.deepStrictEqual(focus, [["user", [instructions]]]);
    this.markTurnCompared();
  },
);
