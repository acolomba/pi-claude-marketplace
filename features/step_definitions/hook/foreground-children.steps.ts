/**
 * @fileoverview Steps about the subagents that pi-subagents runs in Pi's own
 * process: the agents that a user wrote (D-FCH-01).
 */

import { Given } from "@cucumber/cucumber";

import { userAgentPath } from "../../lib/agent-files.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// The doc string holds the text without the line feed that ends the file.
Given(
  "the user has the agent {string} of their own with this file:",
  async function (this: ScenarioWorld, agent: string, text: string) {
    await writeScenarioFile(
      this,
      await userAgentPath(this.tokens, agent),
      `${expandTokens(text, this.tokens)}\n`,
    );
  },
);
