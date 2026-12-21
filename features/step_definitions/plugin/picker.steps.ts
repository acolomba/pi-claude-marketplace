/** @fileoverview Browser commands, keyboard input and visible rows in a real Pi terminal. */

import assert from "node:assert/strict";
import { rename } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import {
  pressPickerKey,
  checkPickerClosed,
  confirmPickerTwice,
  projectLockAttempts,
  currentPickerScreen,
  openPicker,
} from "../../lib/plugin-picker.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

interface PickerWorld extends ScenarioWorld {
  previousInvocationId?: string;
  confirmation?: Awaited<ReturnType<typeof confirmPickerTwice>>;
}

function browseInvocation(world: ScenarioWorld): string {
  const { origin, schemaVersion } = world.lastResult();
  assert.equal(schemaVersion, 1);
  assert.equal(origin.kind, "command");
  const { invocationId } = origin;
  assert.match(invocationId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/u);
  assert.deepStrictEqual(origin, { kind: "command", commandId: "plugin browse", invocationId });
  return invocationId;
}

async function openPickerInTerminal(
  world: ScenarioWorld,
  command: string,
  columns?: number,
): Promise<void> {
  const existing = world.startedTuiSession();
  const tui = existing ?? (await world.startTuiSession("none", columns));
  if (existing !== undefined && columns !== undefined) {
    const snapshot = await tui.snapshot();
    await tui.resize(columns, snapshot.rows);
  }

  await openPicker(tui, expandTokens(command, world.tokens));
}

Given(
  "the marketplace {string} gives its app skill a distinct directory",
  async function (this: ScenarioWorld, name: string) {
    const root = path.join(this.requirePublished(name).root, "plugins", "app", "skills");
    await rename(path.join(root, "app-skill"), path.join(root, "extras-skill"));
  },
);

Given("pi traces plugin picker file operations", function (this: ScenarioWorld) {
  this.setTuiVariable(
    "NODE_OPTIONS",
    "--trace-event-categories=node.fs.async --trace-event-file-pattern=picker-trace.json",
  );
});

When(
  "the user opens the plugin picker with {string} in pi's terminal",
  async function (this: ScenarioWorld, command: string): Promise<void> {
    await openPickerInTerminal(this, command);
  },
);

When(
  "the user opens the plugin picker with {string} in pi's terminal, {int} columns wide",
  async function (this: ScenarioWorld, command: string, columns: number): Promise<void> {
    await openPickerInTerminal(this, command, columns);
  },
);

When(
  "the user presses {string} in the plugin browser",
  async function (this: ScenarioWorld, keys: string) {
    for (const key of keys.split(" ")) {
      // Each key acts on the frame left by its predecessor.

      await pressPickerKey(this.requireTuiSession(), key);
    }
  },
);

When(
  "the user confirms {string} twice in one burst in the plugin picker",
  async function (this: PickerWorld, label: string) {
    this.confirmation = await confirmPickerTwice(this.requireTuiSession(), label);
  },
);

When(
  "the user runs {string} in the same terminal after closing the plugin picker",
  async function (this: ScenarioWorld, command: string) {
    const tui = this.requireTuiSession();
    checkPickerClosed(tui);
    const mark = tui.markOutput();
    tui.sendLine(expandTokens(command, this.tokens));
    await tui.waitForTextAfter("Plugin list", mark, 20_000);
  },
);

When("the user notes the browse invocation id", function (this: PickerWorld) {
  this.previousInvocationId = browseInvocation(this);
});

When("the user quits pi after browsing", async function (this: ScenarioWorld) {
  await this.requireTuiSession().stop();
});

Then(
  "the plugin picker attempts to lock the project scope {int} time(s) during confirmation",
  async function (this: PickerWorld, expected: number) {
    assert.ok(this.confirmation);
    assert.equal(await projectLockAttempts(this.tokens.projectDir, this.confirmation), expected);
  },
);

Then(
  "the plugin picker terminal is {int} columns by {int} rows",
  async function (this: ScenarioWorld, columns: number, rows: number): Promise<void> {
    const snapshot = await this.requireTuiSession().snapshot();
    assert.deepStrictEqual({ columns: snapshot.columns, rows: snapshot.rows }, { columns, rows });
  },
);

Then(
  "the plugin browser shows these rows:",
  async function (this: ScenarioWorld, expected: string) {
    const tui = this.requireTuiSession();
    await tui.waitForQuiet(250, 20000);
    assert.deepStrictEqual(
      currentPickerScreen(tui).map((line) => projectTokens("", line, this.tokens)),
      expected.replaceAll("\\u2013", "\u2013").split("\n"),
    );
  },
);

Then("the result identifies the browse invocation", function (this: ScenarioWorld) {
  browseInvocation(this);
});

Then("the result identifies a new browse invocation", function (this: PickerWorld) {
  assert.ok(this.previousInvocationId);
  assert.notEqual(browseInvocation(this), this.previousInvocationId);
});

Then(
  "pi's {word} mode reports this browse argument rejection:",
  function (this: ScenarioWorld, mode: string, message: string) {
    if (mode === "print") {
      assert.equal(message, "");
      assert.deepStrictEqual(this.printModeRun, { exitCode: 0, stdout: "", stderr: "" });
      return;
    }

    assert.equal(mode, "json");
    const invocationId = browseInvocation(this);
    assert.deepStrictEqual(this.lastResult(), {
      schemaVersion: 1,
      origin: { kind: "command", commandId: "plugin browse", invocationId },
      kind: "usage-error",
      severity: "error",
      needsReload: false,
      message,
      usage: "Usage: /claude:plugin browse",
    });
    this.markResultsCompared();
  },
);

Then("the plugin picker is closed without a duplicate notice", function (this: ScenarioWorld) {
  checkPickerClosed(this.requireTuiSession());
});
