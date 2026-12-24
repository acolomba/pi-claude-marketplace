/** @fileoverview The Messages tab of the plugin browser and what its strip says about it. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import { stripMessages } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the tab strip names {string}", function (this: ScenarioWorld, label: string) {
  assert.equal(stripMessages(this.requireTuiSession().screenLines()), label);
});
