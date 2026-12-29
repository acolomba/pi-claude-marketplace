/**
 * @fileoverview Steps about the saved option values of plugin MCP servers: a
 * Pi that loads pi-mcp-adapter before this extension.
 */

import { Given } from "@cucumber/cucumber";

import { resolveCompanion } from "../../lib/companions.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// The harness loads this extension before the companions. Pi loads a path that
// is named twice once, at its first place, so the leading path puts the
// adapter's handlers in front of this extension's.
Given(
  "pi runs with the scripted model and loads pi-mcp-adapter first",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const adapter = await resolveCompanion("pi-mcp-adapter");
    await this.usePiWithProfile({
      companions: ["pi-mcp-adapter"],
      leadingExtensions: [adapter.entry],
    });
  },
);
