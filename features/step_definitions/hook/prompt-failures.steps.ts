/** @fileoverview Prompt hook diagnostics on stderr and in a real terminal. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { tuiNoticeTexts } from "../../lib/pi-tui.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

Given(
  "the user starts a wide terminal for prompt errors",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    // Keep the error on one row so that the notice reader can compare it in full.
    await this.startTuiSession("scripted", 240);
    this.expectTuiNotices();
  },
);

Then(
  "the prompt hook debug log reports only these failures:",
  function (this: ScenarioWorld, table: DataTable) {
    const [header, ...failures] = table.raw();
    assert.deepStrictEqual(header, ["event", "cause"]);
    const log = this.pi.stderrText;
    assert.doesNotMatch(log, /private-/u);
    assert.deepStrictEqual(
      log.split("\n").filter((line) => line.startsWith("[hooks] prompt: ")),
      failures.map(([event, cause]) => `[hooks] prompt: demo/${event} ${cause}`),
    );
  },
);

Then(
  "the terminal shows only the prompt error {string}",
  function (this: ScenarioWorld, message: string) {
    const { text } = this.requireTuiSession();
    assert.doesNotMatch(text, /private-/u);
    assert.deepStrictEqual(tuiNoticeTexts(text), [message]);
    assert.deepStrictEqual(
      this.requireTuiSession()
        .screenLines()
        .filter((line) => line.includes("hook error:"))
        .map((line) => line.trim()),
      [message],
    );
    this.markTuiNoticesCompared();
  },
);

Then("pi charges for exactly two submitted prompt checks", function (this: ScenarioWorld) {
  const notes = this.pi.recordsSince(0).flatMap(({ type, entry }) => {
    if (
      type !== "entry_appended" ||
      !entry ||
      typeof entry !== "object" ||
      !("type" in entry) ||
      entry.type !== "usage"
    ) {
      return [];
    }

    assert.ok("kind" in entry && "note" in entry);
    return [[entry.kind, entry.note]];
  });
  assert.deepStrictEqual(notes, [
    ["claude_hook", "prompt hook demo/UserPromptSubmit"],
    ["claude_hook", "prompt hook demo/UserPromptSubmit"],
  ]);
});
