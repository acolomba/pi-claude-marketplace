/** @fileoverview Delivers an unsolicited message from a plugin's channel server. */

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { When } from "@cucumber/cucumber";

import {
  finishPromptTurn,
  readTurnStart,
  runPromptTurn,
} from "../../lib/scripted-model/rpc-turn.ts";
import { waitForLogLines } from "../../lib/turn-records.ts";

import type { ScenarioWorld } from "../../support/world.ts";

async function sendChannelMessage(world: ScenarioWorld, text: string) {
  const harness = world.profileHarness();
  const start = await readTurnStart(world.pi, harness);
  await writeFile(path.join(harness, "send-channel"), "", { flag: "wx" });
  const logs = await waitForLogLines(
    harness,
    start.lengths,
    (lines) => lines.has("channel-sent.jsonl"),
    "the server did not send its channel notification",
    /* timeoutMs= */ 5000,
  );
  assert.deepStrictEqual(logs.get("channel-sent.jsonl"), [text]);
  return start;
}

When(
  "the stub mcp server sends the channel message {string} and the user waits for an answer",
  async function (this: ScenarioWorld, text: string) {
    const start = await sendChannelMessage(this, text);
    this.recordTurn(await finishPromptTurn(this.pi, this.profileHarness(), text, "started", start));
  },
);

When(
  "the stub mcp server sends the channel message {string} and the user then prompts {string}",
  async function (this: ScenarioWorld, text: string, prompt: string) {
    const start = await sendChannelMessage(this, text);
    // Let Pi handle the incoming message before asking for a turn. The log
    // window includes any extra calls the channel itself caused.
    await this.pi.request({ type: "get_state" });
    await this.pi.request({ type: "get_state" });
    this.recordTurn(await runPromptTurn(this.pi, this.profileHarness(), prompt, start));
  },
);
