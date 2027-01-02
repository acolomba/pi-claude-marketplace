/** @fileoverview External edits and the runs that a session's file hooks record. */

import assert from "node:assert/strict";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { fieldRecord, recordTable } from "../../lib/field-rows.ts";
import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { projectHookFields } from "../../lib/hook-session-tokens.ts";
import { expandFolders, projectTokens } from "../../lib/run-tokens.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";
import { readLogLengths, readLogLinesSince, waitForLogLines } from "../../lib/turn-records.ts";

import type { HookRun } from "../../lib/hook-recorder.ts";
import type { RpcRecord } from "../../lib/pi-process.ts";
import type { ScenarioWorld } from "../../support/world.ts";

const FILE_HOOK_TIMEOUT_MS = 15_000;

function projectFile(world: ScenarioWorld, name: string): string {
  assert.strictEqual(path.basename(name), name);
  const file = path.join(world.tokens.projectDir, name);
  assert.strictEqual(path.dirname(file), world.tokens.projectDir);
  return file;
}

async function edit(world: ScenarioWorld, text: string, name: string): Promise<void> {
  const file = projectFile(world, name);
  world.onRelease(() => rm(file, { force: true }));
  await writeFile(file, text);
}

function hookNotice(record: RpcRecord): boolean {
  const { entry } = record;
  return (
    record.type === "entry_appended" &&
    typeof entry === "object" &&
    entry !== null &&
    "customType" in entry &&
    entry.customType === "claude-plugin" &&
    "data" in entry &&
    typeof entry.data === "object" &&
    entry.data !== null &&
    "kind" in entry.data &&
    entry.data.kind === "hook-notice"
  );
}

// A file can change between turns, and instruction hooks run in the background.
// Read the session log until the expected rows arrive and the next read agrees.
async function sessionRuns(world: ScenarioWorld, expected: number): Promise<readonly HookRun[]> {
  let previous = 0;
  const logs = await waitForLogLines(
    world.profileHarness(),
    new Map(),
    (snapshot) => {
      const count = snapshot.get(HOOK_RUNS_LOG)?.length ?? 0;
      const complete = count > expected || (count === expected && previous === count);
      previous = count;
      return complete;
    },
    "the file hooks did not record all expected runs",
    FILE_HOOK_TIMEOUT_MS,
  );
  return (logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
}

function fileRecord(
  world: ScenarioWorld,
  run: HookRun,
  session: string,
  owner: "plugin" | "skill",
): Map<string, string> {
  const { projectDir, home } = world.tokens;
  const pluginData = path.join(projectDir, ".pi/pi-claude-marketplace/data/fixtures/demo");
  const { CLAUDE_ENV_FILE, ...environment } = run.environment;
  const { session_id, transcript_path, cwd, hook_event_name, ...fields } = projectHookFields(
    run.stdin,
  );
  assert.deepStrictEqual(
    [session_id, transcript_path, cwd, hook_event_name],
    [session, "", projectDir, run.event],
  );
  assert.deepStrictEqual(environment, {
    CLAUDECODE: "1",
    CLAUDE_CODE_CHILD_SESSION: "1",
    CLAUDE_CODE_SESSION_ID: session,
    CLAUDE_SESSION_ID: session,
    CLAUDE_PID: String(world.pi.pid),
    CLAUDE_PLUGIN_ROOT: path.join(home, "marketplaces", "fixtures", "plugins", "demo"),
    ...(owner === "plugin" ? { CLAUDE_PLUGIN_DATA: pluginData } : {}),
    CLAUDE_PROJECT_DIR: projectDir,
  });

  const row = fieldRecord([
    ["hook", run.arguments.join(" ")],
    ["hook event name", String(hook_event_name)],
    ...Object.entries(fields).map(([key, value]) => {
      assert.strictEqual(typeof value, "string");
      return [
        key === "event" ? "change" : key.replaceAll("_", " "),
        projectTokens("text", String(value), world.tokens),
      ] as const;
    }),
  ]);
  if (CLAUDE_ENV_FILE !== undefined) {
    assert.strictEqual(path.basename(CLAUDE_ENV_FILE), `claude-env-${session}.env`);
    row.set(
      "CLAUDE_ENV_FILE",
      projectTokens("text", CLAUDE_ENV_FILE, world.tokens).replace(session, "first"),
    );
  }

  return row;
}

Given(
  "the project file {string} starts with {string}",
  async function (this: ScenarioWorld, name: string, text: string) {
    await writeScenarioFile(this, projectFile(this, name), text);
  },
);

Given(
  "the user and project instruction files contain {string} and {string}",
  async function (this: ScenarioWorld, user: string, project: string) {
    await mkdir(this.tokens.agentDir, { recursive: true });
    await writeScenarioFile(this, path.join(this.tokens.agentDir, "AGENTS.md"), user);
    await writeScenarioFile(this, projectFile(this, "AGENTS.md"), project);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has these file hooks with absolute watch paths:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const rows = table.raw().map((row) => row.map((cell) => expandFolders(cell, this.tokens)));
    await publishRecordingHooks(this.requirePublished(name), plugin, parseRecordingHooks(rows));
  },
);

Given(
  "the file hooks have recorded no runs before the first prompt",
  async function (this: ScenarioWorld) {
    const logs = await readLogLinesSince(this.profileHarness(), new Map());
    assert.deepStrictEqual(logs.get(HOOK_RUNS_LOG) ?? [], []);
  },
);

When(
  "an external editor writes {string} to {string}",
  async function (this: ScenarioWorld, text: string, name: string) {
    await edit(this, text, name);
  },
);

When(
  "an external editor atomically replaces {string} with {string}",
  async function (this: ScenarioWorld, name: string, text: string) {
    const replacement = projectFile(this, name + ".replacement");
    await writeScenarioFile(this, replacement, text);
    await rename(replacement, projectFile(this, name));
  },
);

When("an external editor removes {string}", async function (this: ScenarioWorld, name: string) {
  await rm(projectFile(this, name));
});

When(
  "an external editor writes {string} to {string} and the user waits for a hook notice",
  async function (this: ScenarioWorld, text: string, name: string) {
    const harness = this.profileHarness();
    const lengths = await readLogLengths(harness);
    const from = this.pi.recordCount();
    await edit(this, text, name);
    await this.pi.waitForRecord(from, hookNotice, FILE_HOOK_TIMEOUT_MS);
    const logs = await readLogLinesSince(harness, lengths);
    const records = this.pi.recordsSince(from);
    this.recordTurn({ prompt: name, disposition: "handled", records, logs });
  },
);

async function compareSessionRuns(
  world: ScenarioWorld,
  table: DataTable,
  owner: "plugin" | "skill",
): Promise<void> {
  const [header, ...expected] = table.raw();
  assert.ok(header);
  const runs = await sessionRuns(world, expected.length);
  const session = runs[0]?.stdin.session_id;
  assert.ok(typeof session === "string" && session.length > 0);
  const [columns, ...rows] = recordTable(
    header,
    runs.map((run) => fileRecord(world, run, session, owner)),
  );
  assert.deepStrictEqual([columns, ...rows.sort()], [header, ...expected.sort()]);
  assert.deepStrictEqual(
    world.pi.recordsSince(0).filter((record) => record.type === "extension_error"),
    [],
  );
}

Then(
  "the file hooks record these runs in the session:",
  async function (this: ScenarioWorld, table: DataTable) {
    await compareSessionRuns(this, table, "plugin");
  },
);

Then(
  "the skill's file hooks record these runs in the session:",
  async function (this: ScenarioWorld, table: DataTable) {
    await compareSessionRuns(this, table, "skill");
  },
);

Then("no file hook notice reached the user in the session", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.pi.recordsSince(0).filter(hookNotice), []);
});
