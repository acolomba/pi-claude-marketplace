/**
 * @fileoverview Steps about the subagents that pi-subagents runs in Pi's own
 * process: the agents that a user wrote, a session whose ceiling denies
 * extensions to its subagents (D-FCH-01), a hooks file that such a subagent
 * cannot read (D-FCH-04), and a subagent that the user detaches, which goes on
 * after the main session's turn.
 */

import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, When } from "@cucumber/cucumber";

import { userAgentPath } from "../../lib/agent-files.ts";
import { EXTENSION_CEILING_EXTENSION } from "../../lib/extension-ceiling.ts";
import { EXTENSION_ENTRY, promptDisposition } from "../../lib/pi-rpc.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { promptUntilToolMarker } from "../../lib/running-tool-marker.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";
import { finishPromptTurn, readTurnStart } from "../../lib/scripted-model/rpc-turn.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// D-FCH-01: `{this extension}` in the text stands for the extension that Pi
// loads here, so an agent of the user's own can list it for its subagents. The
// doc string holds the text without the line feed that ends the file.
Given(
  "the user has the agent {string} of their own with this file:",
  async function (this: ScenarioWorld, agent: string, text: string) {
    await writeScenarioFile(
      this,
      await userAgentPath(this.tokens, agent),
      `${expandTokens(text.replaceAll("{this extension}", EXTENSION_ENTRY), this.tokens)}\n`,
    );
  },
);

Given(
  "pi runs with the scripted model and pi-subagents, and another extension denies extensions to its subagents",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      extraExtensions: [EXTENSION_CEILING_EXTENSION],
    });
  },
);

// D-CPL4-09: a subagent of such a session does not load the models of agents.
Given(
  "pi runs with the scripted model, the extra model {string}, and pi-subagents, and another extension denies extensions to its subagents",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      extraExtensions: [EXTENSION_CEILING_EXTENSION],
      models: [model],
    });
  },
);

// The loaded session keeps the hooks it read, so only a subagent that starts
// later meets the damage.
Given(
  "the installed hooks file of the plugin {string} in the {word} scope is cut short",
  async function (this: ScenarioWorld, plugin: string, scope: string) {
    const root = path.join(this.scopeRoot(scope), "pi-claude-marketplace");
    const file = path.join(root, "hooks", plugin, "hooks.json");
    assert.notStrictEqual(await readFile(file, "utf8"), "");
    await writeFile(file, "{");
  },
);

// The turn waits for two runs of the main session, one of which waits for the
// subagent, so it gets twice the time of a turn.
const DETACH_STEP_TIMEOUT_MS = 60_000;

// The subagent's tool runs until its marker goes, so the main session's run
// ends while the subagent still works. pi-subagents wakes the main session once
// the detached subagent ends, and the turn keeps everything up to the end of
// that second run.
When(
  "the user prompts {string}, detaches the subagent once its running tool has created {string}, and waits until the subagent's end wakes the model",
  { timeout: DETACH_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, text: string, marker: string) {
    const markerFile = path.join(this.tokens.projectDir, marker);
    this.onRelease(() => rm(markerFile, { force: true }));
    const harness = this.profileHarness();
    const start = await readTurnStart(this.pi, harness);
    const prompt = expandTokens(text, this.tokens);
    await promptUntilToolMarker(this.pi, prompt, markerFile);
    const detached = await this.pi.request({ type: "prompt", message: "/subagents-detach" });
    assert.strictEqual(promptDisposition(detached.response), "handled");
    const run = await finishPromptTurn(this.pi, harness, prompt, "started", start);
    await rm(markerFile);
    const woken = await finishPromptTurn(this.pi, harness, prompt, "started", {
      lengths: start.lengths,
      from: start.from + run.records.length,
    });
    this.recordTurn({ ...woken, records: [...run.records, ...woken.records] });
  },
);
