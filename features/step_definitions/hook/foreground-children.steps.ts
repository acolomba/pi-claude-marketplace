/**
 * @fileoverview Steps about the subagents that pi-subagents runs in Pi's own
 * process: the agents that a user wrote, and a session whose ceiling denies
 * extensions to its subagents (D-FCH-01).
 */

import { Given } from "@cucumber/cucumber";

import { userAgentPath } from "../../lib/agent-files.ts";
import { EXTENSION_CEILING_EXTENSION } from "../../lib/extension-ceiling.ts";
import { EXTENSION_ENTRY } from "../../lib/pi-rpc.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";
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
