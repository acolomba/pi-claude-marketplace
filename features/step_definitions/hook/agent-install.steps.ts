/** @fileoverview Steps that load pi-subagents on a reload and list what each installed agent check did. */

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Then, When } from "@cucumber/cucumber";

import { resolveCompanion } from "../../lib/companions.ts";
import { readAgentActivity } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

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

// A check offers its agent before it asks the child, so an offer with no
// request is a check that found no pi-subagents.
Then(
  "the installed agent checks have these outcomes:",
  function (this: ScenarioWorld, table: DataTable) {
    const { bus, calls } = readAgentActivity(this.profileHarness());
    const offered = bus.filter(({ event }) => event === "register").map(({ agent }) => agent);
    const requests = bus.filter(({ event }) => event === "request");
    const rows = offered.map((agent) => {
      const request = requests.find((entry) => entry.agent === agent);
      if (request === undefined) {
        return ["", "", "no pi-subagents", "0"];
      }

      const response = bus.find(
        ({ event, requestId }) => event === "response" && requestId === request.requestId,
      );
      return [
        request.key,
        request.model,
        response?.status,
        String(calls.filter(({ tag }) => tag === agent).length),
      ];
    });
    assert.deepStrictEqual([["check", "model", "outcome", "child calls"], ...rows], table.raw());
    assert.deepStrictEqual(
      calls.filter(({ tag, overflow }) => overflow || !offered.includes(tag)),
      [],
    );
    assert.strictEqual(requests.length, rows.filter(([key]) => key !== "").length);
  },
);
