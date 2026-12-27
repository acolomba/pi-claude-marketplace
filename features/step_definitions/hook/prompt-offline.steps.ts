/** @fileoverview Model availability and requests across whole Pi processes. */

import assert from "node:assert/strict";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { readHookModelCalls, readModelCalls } from "../../lib/scripted-model/script.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

const EVALUATOR = "claude-haiku-5-5";

Given(
  "pi saves its session with separate scripted models for restoration and prompt checks",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: [],
      session: "saved",
      models: ["claude-opus-4-6", EVALUATOR],
    });
  },
);

Given(
  "pi offers a prompt hook model in a project the user refused to trust",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], trust: "refused", models: [EVALUATOR] });
    const { agentDir, projectDir } = this.tokens;
    const trust = await readFile(path.join(agentDir, "trust.json"), "utf8");
    assert.deepStrictEqual(JSON.parse(trust), { [await realpath(projectDir)]: false });
  },
);

Given("pi offers the session and prompt hook models", async function (this: ScenarioWorld) {
  const { response } = await this.pi.request({ type: "get_available_models" });
  const { data } = response;
  assert.ok(
    response.success &&
      data &&
      typeof data === "object" &&
      "models" in data &&
      Array.isArray(data.models),
  );
  const ids = data.models.map((model: unknown) => {
    assert.ok(model && typeof model === "object" && "provider" in model && "id" in model);
    return [model.provider, model.id];
  });
  // With pi-subagents, pi also offers the models of agents (D-CPL4-09).
  const real = ids.filter(([provider]) => provider !== "claude-plugins");
  assert.deepStrictEqual(real, [
    ["faux", "faux-1"],
    ["faux", "claude-opus-4-6"],
    ["faux", EVALUATOR],
  ]);
});

When(
  "the user continues the saved session on its restored model",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const report = await this.restartPi("continue-session-keeping-model");
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

async function modelRequests(world: ScenarioWorld) {
  const harness = world.profileHarness();
  const session = await readModelCalls(harness);
  const hook = await readHookModelCalls(harness);
  return [
    ...session.map((call) => ["session", call.model, String(call.index), String(call.overflow)]),
    ...hook.map((call) => ["hook", call.model, String(call.index), String(call.overflow)]),
  ];
}

Then("both model ledgers are empty", async function (this: ScenarioWorld) {
  assert.deepStrictEqual(await modelRequests(this), []);
});

Then(
  "the complete model ledgers contain these requests:",
  async function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      [["ledger", "model", "index", "overflow"], ...(await modelRequests(this))],
      table.raw(),
    );
  },
);
