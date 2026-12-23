/**
 * @fileoverview Steps about the sessions whose start or end calls a hook's MCP
 * tool: a Pi with the MCP implementation of the profile that saves its session.
 */

import { Given } from "@cucumber/cucumber";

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
