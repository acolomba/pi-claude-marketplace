/** @fileoverview Observe the changes Bash reports to a hook in a local repository. */
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { initGitWorkTree } from "../../lib/git-marketplace.ts";
import { HOOK_RUNS_LOG, type HookRun } from "../../lib/hook-recorder.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the project has a git repository for the bash command",
  async function (this: ScenarioWorld) {
    const { projectDir, home } = this.tokens;
    this.onRelease(() => rm(path.join(projectDir, ".git"), { recursive: true, force: true }));
    await initGitWorkTree(projectDir, home);
  },
);
Then(
  "the bash hook reports the new file {string} with the line {string}",
  function (this: ScenarioWorld, file: string, line: string) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const filePath = path.join(this.tokens.projectDir, file);
    assert.deepStrictEqual(
      runs.map((run) => (run.stdin.tool_response as Record<string, unknown>).bashEditDiff),
      [
        {
          changedFiles: [filePath],
          createdFiles: [filePath],
          moreFiles: 0,
          files: [
            {
              filePath,
              created: true,
              hunks: [{ oldStart: 0, oldLines: 0, newStart: 1, newLines: 1, lines: ["+" + line] }],
            },
          ],
        },
      ],
    );
    this.markTurnCompared();
  },
);
