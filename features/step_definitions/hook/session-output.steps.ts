/** @fileoverview The first turn of a session and the instructions for a compaction. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { runOneShotPi } from "../../lib/pi-one-shot.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import {
  finishPromptTurn,
  readTurnStart,
  runPromptTurn,
} from "../../lib/scripted-model/rpc-turn.ts";
import { callMessageRows, modelCallsOf } from "../../lib/scripted-model/script.ts";
import { lastScriptReply, sendTerminalTurn } from "../../lib/scripted-model/terminal-turn.ts";
import { readLogLengths, readLogLinesSince } from "../../lib/turn-records.ts";

import type { ScenarioWorld } from "../../support/world.ts";

async function printTurn(world: ScenarioWorld, prompt?: string): Promise<void> {
  const harness = world.profileHarness();
  const lengths = await readLogLengths(harness);
  world.printModeRun = await runOneShotPi(
    await world.oneShotPiLaunch(),
    "print",
    prompt,
    (release) => {
      world.onRelease(release);
    },
    25_000,
  );
  const logs = await readLogLinesSince(harness, lengths);
  world.recordTurn({ prompt: prompt ?? "", disposition: "handled", records: [], logs });
}

When("the user starts pi in print mode without a prompt", async function (this: ScenarioWorld) {
  await printTurn(this);
});

When(
  "the user starts pi in print mode with the prompt {string}",
  async function (this: ScenarioWorld, text: string) {
    await printTurn(this, expandTokens(text, this.tokens));
  },
);

When(
  "the user opens pi in the terminal and prompts {string}",
  { timeout: 100_000 },
  async function (this: ScenarioWorld, text: string) {
    const harness = this.profileHarness();
    const lengths = await readLogLengths(harness);
    const tui = await this.startTuiSession("scripted");
    const prompt = expandTokens(text, this.tokens);
    const logs = await sendTerminalTurn(tui, prompt, {
      harness,
      lengths,
      reply: await lastScriptReply(harness),
      timeoutMs: 30_000,
    });
    this.recordTurn({ prompt, disposition: "interactive", records: [], logs });
  },
);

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
