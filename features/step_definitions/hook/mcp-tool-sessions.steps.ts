/**
 * @fileoverview Steps about the sessions whose start or end calls a hook's MCP
 * tool: a Pi with an MCP implementation that saves its session, so a scenario
 * can resume, fork, or continue one.
 */

import { Given } from "@cucumber/cucumber";

import { resolveCompanion } from "../../lib/companions.ts";
import { mcpImplementationLaunch } from "../../lib/mcp-implementation.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "pi runs with the scripted model and the mcp implementation, and saves its session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ ...mcpImplementationLaunch(this.mcpProfile), session: "saved" });
  },
);

// Pi restores the model while its `session_start` handlers run, and
// pi-mcp-adapter opens its session in its own handler. Behind this extension,
// where the harness loads it, a call for the restored model would find no open
// session and never reach the server, so the scenario could not see it. Pi
// loads a path that is named twice once, at its first place.
Given(
  "pi runs with the scripted model and the extra model {string}, loads pi-mcp-adapter first, and saves its session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    const adapter = await resolveCompanion("pi-mcp-adapter");
    await this.usePiWithProfile({
      companions: ["pi-mcp-adapter"],
      leadingExtensions: [adapter.entry],
      models: [model],
      session: "saved",
    });
  },
);
