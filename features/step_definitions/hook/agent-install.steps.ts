/** @fileoverview Steps that load pi-subagents on a reload and state what each installed agent check did. */

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Then, When } from "@cucumber/cucumber";

import { resolveCompanion } from "../../lib/companions.ts";
import { readPluginRecord, splitPluginId } from "../../lib/installation-record.ts";
import { envelopeFields } from "../../lib/result-rows.ts";
import { readAgentActivity } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// A check offers its agent before it asks the child, so an offer with no
// request is a check that found no pi-subagents.
function checkOutcomes(world: ScenarioWorld): string[][] {
  const { bus, calls } = readAgentActivity(world.profileHarness());
  const offered = bus.filter(({ event }) => event === "register").map(({ agent }) => agent);
  const requests = bus.filter(({ event }) => event === "request");
  assert.deepStrictEqual(
    calls.filter(({ tag, overflow }) => overflow || !offered.includes(tag)),
    [],
  );
  const rows = offered.map((agent) => {
    const request = requests.find((entry) => entry.agent === agent);
    if (request === undefined) {
      return ["", "", "no pi-subagents", "0"];
    }

    const response = bus.find(
      ({ event, requestId }) => event === "response" && requestId === request.requestId,
    );
    return [
      request.key ?? "",
      request.model ?? "",
      response?.status ?? "",
      String(calls.filter(({ tag }) => tag === agent).length),
    ];
  });
  assert.strictEqual(requests.length, rows.filter(([key]) => key !== "").length);
  return rows;
}

// Pi reads its settings again on a reload, as after `pi install`.
When("the user adds pi-subagents to pi's settings", async function (this: ScenarioWorld) {
  const file = path.join(this.tokens.agentDir, "settings.json");
  const before = await readFile(file, "utf8");
  const settings: unknown = JSON.parse(before);
  assert.ok(typeof settings === "object" && settings !== null && !("extensions" in settings));
  const { entry } = await resolveCompanion("pi-subagents");
  this.onRelease(() => writeFile(file, before));
  await writeFile(file, JSON.stringify({ ...settings, extensions: [entry] }));
});

Then(
  "the installed agent checks have these outcomes:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      [["check", "model", "outcome", "child calls"], ...checkOutcomes(this)],
      table.raw(),
    );
  },
);

// The names of the checks whose child finished, for a scenario that compares
// which declarations run. Pi starts the checks of one call together, so the
// order of their children says nothing.
Then(
  "the installed agent checks that asked a child are {string}",
  function (this: ScenarioWorld, expected: string) {
    const rows = checkOutcomes(this);
    assert.deepStrictEqual(
      rows.filter(([, , outcome]) => outcome !== "completed"),
      [],
    );
    assert.strictEqual(
      rows
        .map(([check]) => check)
        .sort()
        .join(", "),
      expected,
    );
  },
);

// The kind and the severity tell an info result with no companion from a command
// that found no plugin to describe.
Then(
  "the plugin info names the companion {string}",
  function (this: ScenarioWorld, expected: string) {
    const fields = envelopeFields(this.lastResult(), this.tokens);
    const missing = expected.endsWith(", missing");
    const companion = expected.replace(/, missing$/u, "");
    assert.deepStrictEqual(
      [fields.get("kind"), fields.get("severity"), fields.get("plugin requires")],
      [
        "plugin-info",
        "info",
        expected === "" ? undefined : JSON.stringify([{ companion, missing }]),
      ],
    );
  },
);

// What an earlier release left for a check it did not run: a record without
// the two marks of an agent check, and a staged copy without the check.
Then(
  "the project installation of {string} holds no agent check",
  async function (this: ScenarioWorld, pluginId: string) {
    await readPluginRecord(this.scopeRoot("project"), pluginId);
    const { plugin } = splitPluginId(pluginId);
    const root = path.join(this.scopeRoot("project"), "pi-claude-marketplace");
    const record = await readFile(path.join(root, "state.json"), "utf8");
    assert.doesNotMatch(record, /agentHook/iu);
    const staged = await readFile(path.join(root, "hooks", plugin, "hooks.json"), "utf8");
    assert.doesNotMatch(staged, /"agent"/u);
  },
);
