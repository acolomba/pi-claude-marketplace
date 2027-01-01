/** @fileoverview Reload now in the plugin browser, and what the reloaded Pi can use. */

import { writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, When } from "@cucumber/cucumber";

import { checkRegistry } from "../../lib/browser-install.ts";
import { refuseReloadFromPicker, reloadFromPicker } from "../../lib/plugin-picker.ts";
import { lastScriptReply } from "../../lib/scripted-model/terminal-turn.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const TURN_MS = 30_000;

async function checkSkill(world: ScenarioWorld, skill: string, active: boolean): Promise<void> {
  if (!world.startedTuiSession()) {
    // The browser that opens later in this terminal needs inverse video for focus.
    world.setTuiVariable("TERM", "xterm-256color");
    await world.startTuiSession();
  }

  await checkRegistry(world.requireTuiSession(), world.mcpProfile, skill, active);
}

Given(
  "the running pi has no skill {string}",
  { timeout: 60000 },
  async function (this: ScenarioWorld, skill: string) {
    await checkSkill(this, skill, false);
  },
);

Given(
  "the running pi has the skill {string}",
  { timeout: 60000 },
  async function (this: ScenarioWorld, skill: string) {
    await checkSkill(this, skill, true);
  },
);

When(
  "the user presses {string} in the plugin browser, which reloads pi",
  { timeout: 30000 },
  async function (this: ScenarioWorld, key: string) {
    await reloadFromPicker(this.requireTuiSession(), { key });
  },
);

When(
  "the user clicks {string} in the plugin browser, which reloads pi",
  { timeout: 30000 },
  async function (this: ScenarioWorld, click: string) {
    await reloadFromPicker(this.requireTuiSession(), { click });
  },
);

When(
  "the user presses {string} in the plugin browser, which pi refuses with this message:",
  { timeout: 30000 },
  async function (this: ScenarioWorld, key: string, message: string) {
    await refuseReloadFromPicker(this.requireTuiSession(), key, message);
  },
);

// The script of the scenario starts a tool that waits for the file `tool-may-end`.
Given(
  "the user starts the prompt {string} in pi's terminal, whose tool keeps running",
  { timeout: 60000 },
  async function (this: ScenarioWorld, prompt: string) {
    this.setTuiVariable("TERM", "xterm-256color");
    const tui = await this.startTuiSession("scripted");
    const mark = tui.markOutput();
    tui.sendLine(prompt);
    await tui.waitForTextAfter("tool-may-end", mark, TURN_MS);
  },
);

When(
  "the tool of the running prompt ends",
  { timeout: 60000 },
  async function (this: ScenarioWorld) {
    const tui = this.requireTuiSession();
    const reply = await lastScriptReply(this.profileHarness());
    const mark = tui.markOutput();
    await writeFile(path.join(this.tokens.projectDir, "tool-may-end"), "");
    await tui.waitForTextAfter(reply, mark, TURN_MS);
  },
);
