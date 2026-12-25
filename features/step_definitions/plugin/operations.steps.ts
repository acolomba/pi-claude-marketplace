/** @fileoverview Input while an operation of the plugin browser runs, and the row that names the operation. */

import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

import { Then, When } from "@cucumber/cucumber";

import {
  holdPickerRead,
  pickerKeys,
  pickerText,
  pointerCell,
  pointerCodes,
  pointerReport,
  sendWhileWorking,
} from "../../lib/plugin-picker.ts";

import type { GitHostRequest } from "../../lib/https-git-host/server.ts";
import type { ScenarioWorld } from "../../support/world.ts";

/** A canceled git command can take two seconds to end, and a source before it needs a clone. */
const HOST_MS = 15_000;

/** Waits until the requests for one repository, since the scenario began, are as described. */
async function waitForRequests(
  world: ScenarioWorld,
  repository: string,
  isReached: (requests: readonly GitHostRequest[]) => boolean,
): Promise<void> {
  const { gitHost } = world;
  const read = () =>
    gitHost
      .requestsSince({ requests: 0, connections: 0 })
      .requests.filter(({ path }) => path.includes("/" + repository + ".git/"));
  const until = Date.now() + HOST_MS;
  while (!isReached(read())) {
    assert.ok(Date.now() < until, repository + ": " + JSON.stringify(read()));
    await delay(20);
  }
}

/** The step "the pending browser read finishes" of picker.steps.ts ends the read. */
interface HeldWorld extends ScenarioWorld {
  releaseRead?: () => Promise<void>;
}

function inputOf(key: string): string {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  return pickerKeys[key as keyof typeof pickerKeys];
}

When(
  "the user presses {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, key: string, row: string) {
    await sendWhileWorking(this.requireTuiSession(), inputOf(key), pickerText(row));
  },
);

When(
  "the user types {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, text: string, row: string) {
    await sendWhileWorking(this.requireTuiSession(), pickerText(text), pickerText(row));
  },
);

When(
  "the user clicks {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, text: string, row: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    const click = pointerReport(pointerCodes.left, cell);
    const release = pointerReport(pointerCodes.left, cell, "release");
    await sendWhileWorking(tui, click + release, pickerText(row));
  },
);

When(
  "the user presses {string} while the read of the plugin is pending",
  async function (this: HeldWorld, key: string) {
    const { manifestPath } = this.requirePublished("tools");
    this.releaseRead = await holdPickerRead(this.requireTuiSession(), manifestPath, inputOf(key));
    this.onRelease(async () => this.releaseRead?.());
  },
);

Then("the browser says {string} above its hints", function (this: ScenarioWorld, row: string) {
  assert.equal(this.requireTuiSession().screenLines().at(-4)?.trim(), row);
});

Then(
  "the plugin browser waits until it says {string}",
  async function (this: ScenarioWorld, row: string) {
    const says = (lines: readonly string[]) => lines.at(-4)?.trim() === row;
    await this.requireTuiSession().waitForScreen(says, HOST_MS, "row " + row);
  },
);

Then(
  "the git host is holding a request for {string}",
  async function (this: ScenarioWorld, repository: string) {
    await waitForRequests(this, repository, (all) => all.at(-1)?.status === "pending");
  },
);

Then(
  "the git host sees the request for {string} end early",
  async function (this: ScenarioWorld, repository: string) {
    await waitForRequests(this, repository, (all) => all.at(-1)?.status === "dropped");
  },
);

When(
  "the user presses {string}, which reads the lists and then says {string}",
  async function (this: ScenarioWorld, key: string, row: string) {
    const tui = this.requireTuiSession();
    tui.typeText(inputOf(key));
    const says = (lines: readonly string[]) => lines.at(-4)?.trim() === row;
    await tui.waitForScreen(says, HOST_MS, "row " + row);
  },
);

When(
  "the user opens the plugin picker with {string} while an operation runs and sees {string}",
  async function (this: ScenarioWorld, command: string, row: string) {
    const tui = this.requireTuiSession();
    tui.typeText(command + "\r");
    const says = (lines: readonly string[]) => lines.at(-4)?.trim() === row;
    await tui.waitForScreen(says, HOST_MS, "row " + row);
  },
);
