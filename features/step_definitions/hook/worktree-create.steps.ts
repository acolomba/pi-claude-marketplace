/** @fileoverview A worktree hook that prints an existing folder even on failure. */

import assert from "node:assert/strict";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { publishRecordingHooks } from "../../lib/hook-files.ts";
import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";

import type { HookRun } from "../../lib/hook-recorder.ts";
import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} has a worktree hook that prints the project folder {string} last and exits with code {int} and stderr {string}",
  async function (
    this: ScenarioWorld,
    plugin: string,
    marketplace: string,
    folder: string,
    exitCode: number,
    stderr: string,
  ) {
    const directory = path.join(this.tokens.projectDir, folder);
    await mkdir(directory);
    this.onRelease(() => rm(directory, { recursive: true, force: true }));
    await publishRecordingHooks(this.requirePublished(marketplace), plugin, [
      {
        name: "create",
        event: "WorktreeCreate",
        matcher: "",
        form: "script",
        output: `Preparing the folder\n${directory}\n`,
        exitCode,
        stderr,
      },
    ]);
  },
);

Then(
  "the worktree hook receives one request with hook_event_name and a short name",
  function (this: ScenarioWorld) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    assert.deepStrictEqual(
      runs.map(({ stdin }) => stdin.hook_event_name),
      ["WorktreeCreate"],
    );
    const name = runs[0]?.stdin.name;
    assert.ok(typeof name === "string");
    assert.match(name, /^[\w-]+$/u);
  },
);
