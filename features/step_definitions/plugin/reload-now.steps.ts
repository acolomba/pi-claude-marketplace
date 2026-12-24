/** @fileoverview Reload now in the plugin browser, and what the reloaded Pi can use. */

import { Given, When } from "@cucumber/cucumber";

import { checkRegistry } from "../../lib/browser-install.ts";
import { reloadFromPicker } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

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
