/** @fileoverview Reload now in the plugin browser, and what the reloaded Pi can use. */

import { Given, Then, When } from "@cucumber/cucumber";

import { checkRegistry } from "../../lib/browser-install.ts";
import { reloadFromPicker } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the running pi has no skill {string}",
  { timeout: 60000 },
  async function (this: ScenarioWorld, skill: string) {
    if (!this.startedTuiSession()) {
      // The browser that opens later in this terminal needs inverse video for focus.
      this.setTuiVariable("TERM", "xterm-256color");
      await this.startTuiSession();
    }

    await checkRegistry(this.requireTuiSession(), this.mcpProfile, skill, false);
  },
);

Then(
  "the running pi has the skill {string}",
  { timeout: 60000 },
  async function (this: ScenarioWorld, skill: string) {
    await checkRegistry(this.requireTuiSession(), this.mcpProfile, skill, true);
  },
);

When(
  "the user presses {string} in the plugin browser, which reloads pi",
  { timeout: 30000 },
  async function (this: ScenarioWorld, key: string) {
    await reloadFromPicker(this.requireTuiSession(), { key });
  },
);
