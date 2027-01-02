/**
 * @fileoverview Steps about the runs of plugin hooks: the hooks a published
 * plugin declares, each recording its runs, and what each run received.
 *
 * Every hook the steps declare runs the hook recorder, which appends one line
 * per hook process to the harness log `hook-runs.jsonl` (HAR-04). The runs
 * step states the runs of the last turn whole, one row per run in the order
 * the processes appended them. Runs of one event may append in any order, so
 * the any-order step sorts the stated and the recorded rows on every column
 * before it compares them whole; sorting drops no row (D-CF5-09). A session
 * id differs on every run, so a cell that holds one names the session by the
 * order it first appears in, and a session id inside a cell, such as the one
 * `CLAUDE_ENV_FILE` names, reads as that ordinal too (D-CF5-26). A tool use
 * id reads as its `{tool use <n>}` token from `features/lib/hook-run-tokens.ts`
 * (D-PG6-12). The projected transcript of a saved session reads as
 * `{session file}` and the separate agent transcript as `{child session file}`.
 * A session Pi does not save gets an empty transcript path and no scratchpad.
 * An `error` reads with the
 * tokens of `projectHookError` (D-RG4-03). A turn that ran no hook is stated
 * by the no-runs step.
 *
 * A hook script that outlives its event also appends a start line and an end
 * line to the harness log `hook-lifecycle.jsonl` (D-BG-12). The lifecycle
 * step states the lines of the last turn whole, in append order, as the
 * hook, the phase, and the exit code of an end line; the pid differs on
 * every run, so no row states it. Such a script also keeps a pid file in the
 * harness directory, and the no-process step reads only those files, so a
 * stand-in of a Pi started later does not count (ASYNC-04).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { fieldRecord, recordTable } from "../../lib/field-rows.ts";
import {
  parseRecordingHooks,
  publishRecordingHooks,
  readHookScriptPids,
  recordingHooksText,
} from "../../lib/hook-files.ts";
import {
  HOOK_LIFECYCLE_LOG,
  HOOK_RUNS_LOG,
  waitForHookLifecycle,
} from "../../lib/hook-recorder.ts";
import {
  agentResponseSession,
  hookRunTokens,
  projectAgentTotals,
  projectHookError,
  projectPiPid,
} from "../../lib/hook-run-tokens.ts";
import { projectHookFields } from "../../lib/hook-session-tokens.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { projectChildSessionFile, projectSessionFile } from "../../lib/saved-sessions.ts";
import { awaitProcessExits } from "../../lib/turn-records.ts";

import type { HookLifecycleEvent, HookRun } from "../../lib/hook-recorder.ts";
import type { HookRunTokenOf } from "../../lib/hook-run-tokens.ts";
import type { RunTokens } from "../../lib/run-tokens.ts";
import type { ScenarioWorld } from "../../support/world.ts";

const SESSION_ORDINALS: readonly string[] = ["first", "second", "third", "fourth"];

const LIFECYCLE_COLUMNS: readonly string[] = ["hook", "phase", "exit code"];

// How long the no-process step waits for a stopped hook process to exit: the
// stand-in check's wait, which covers a loaded CI runner.
const HOOK_EXIT_TIMEOUT_MS = 10_000;

// The column of each stdin field: its words, with the two the table names
// differently. Any other field reads as its words, so it shows up as a
// column the table leaves out.
const STDIN_COLUMNS: Readonly<Record<string, string>> = {
  hook_event_name: "event",
  session_id: "session",
};

// Names each session id, the child id of an Agent response and the agent_id
// of a SubagentStart or SubagentStop run in the main session included, by
// the order it first appears in, across the runs (D-RG4-05).
function sessionOrdinals(runs: readonly HookRun[]): Map<string, string> {
  const ordinals = new Map<string, string>();
  const sessions = runs.flatMap(({ stdin }) => [
    stdin.session_id,
    agentResponseSession(stdin),
    stdin.agent_id,
  ]);
  for (const session of sessions) {
    if (typeof session === "string" && !ordinals.has(session)) {
      const ordinal = SESSION_ORDINALS[ordinals.size];
      assert.ok(ordinal !== undefined, `more sessions than ${SESSION_ORDINALS.length}`);
      ordinals.set(session, ordinal);
    }
  }

  return ordinals;
}

// A string is projected to the run tokens, and a cell that is a session id
// becomes its ordinal. A session id inside a string becomes its ordinal in
// place. Any other value is its JSON text.
function cell(value: unknown, tokens: RunTokens, ordinals: ReadonlyMap<string, string>): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const whole = ordinals.get(text);
  if (whole !== undefined) {
    return whole;
  }

  let embedded = text;
  for (const [session, ordinal] of ordinals) {
    embedded = embedded.replaceAll(session, ordinal);
  }

  return projectTokens("text", embedded, tokens);
}

// The value of the stdin member `key`, with a session file that the run
// names read as its token.
function statedPath(
  key: string,
  value: unknown,
  stdin: HookRun["stdin"],
  tokens: RunTokens,
): unknown {
  switch (key) {
    case "transcript_path":
      return projectSessionFile(value, stdin.session_id, tokens);
    case "agent_transcript_path":
      return projectChildSessionFile(value, stdin.agent_id);
    default:
      return value;
  }
}

function runRecord(
  run: HookRun,
  tokens: RunTokens,
  ordinals: ReadonlyMap<string, string>,
  tokenOf: HookRunTokenOf,
  piPids: ReadonlySet<number>,
): Map<string, string> {
  assert.strictEqual(run.event, run.stdin.hook_event_name, "the recorded event is the stdin's");
  return fieldRecord([
    ...Object.entries(run.stdin).map(([key, value]) => {
      const stated = statedPath(key, value, run.stdin, tokens);
      const shown = tokenOf(key, stated) ?? cell(stated, tokens, ordinals);
      const projected = key === "tool_response" ? projectAgentTotals(shown) : shown;
      return [
        STDIN_COLUMNS[key] ?? key.replaceAll("_", " "),
        key === "error" ? projectHookError(projected, process.getuid?.() ?? -1) : projected,
      ] as const;
    }),
    ["arguments", projectTokens("text", run.arguments.join(" "), tokens)],
    ...Object.entries(run.environment).map(
      ([name, value]) =>
        [
          name,
          name === "CLAUDE_PID" ? projectPiPid(value, piPids) : cell(value, tokens, ordinals),
        ] as const,
    ),
  ]);
}

Given(
  "the published plugin {string} of the marketplace {string} has these hooks, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    const file = await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
    assert.strictEqual(await readFile(file, "utf8"), recordingHooksText(hooks));
  },
);

// The runs of the last turn as the table states them: its columns first, in
// its order, then any column it leaves out.
function runsTable(world: ScenarioWorld, table: DataTable): string[][] {
  const runs = (world.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
  const ordinals = sessionOrdinals(runs);
  const tokenOf = hookRunTokens(runs);
  const piPids = world.startedPis();
  const [stated = []] = table.raw();
  const records = runs.map((run) =>
    runRecord(
      { ...run, stdin: projectHookFields(run.stdin, stated) },
      world.tokens,
      ordinals,
      tokenOf,
      piPids,
    ),
  );
  return recordTable(stated, records);
}

// Compares two rows cell by cell, left to right, by UTF-16 code units.
function compareRows(left: readonly string[], right: readonly string[]): number {
  for (const [index, text] of left.entries()) {
    const other = right[index] ?? "";
    if (text !== other) {
      return text < other ? -1 : 1;
    }
  }

  return left.length - right.length;
}

// Orders the body rows on every column, keeping the header first.
function sortedRows(rows: readonly (readonly string[])[]): (readonly string[])[] {
  const [header = [], ...body] = rows;
  return [header, ...[...body].sort(compareRows)];
}

Then("the hooks record these runs:", function (this: ScenarioWorld, table: DataTable) {
  assert.deepStrictEqual(runsTable(this, table), table.raw());
  this.markTurnCompared();
});

Then("the hooks record these runs in any order:", function (this: ScenarioWorld, table: DataTable) {
  assert.deepStrictEqual(sortedRows(runsTable(this, table)), sortedRows(table.raw()));
  this.markTurnCompared();
});

// A table with only a header cannot be compared, so a turn that ran no hook
// has a step of its own.
Then("the hooks record no runs", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? [], []);
  this.markTurnCompared();
});

Then(
  "the hook processes record these lifecycle events:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(lifecycleRows(this), table.raw());
    this.markTurnCompared();
  },
);

function lifecycleRows(world: ScenarioWorld): readonly (readonly string[])[] {
  const events = (world.requireTurn().logs.get(HOOK_LIFECYCLE_LOG) ??
    []) as readonly HookLifecycleEvent[];
  return [
    LIFECYCLE_COLUMNS,
    ...events.map((event) => [event.hook, event.phase, String(event.code ?? "")]),
  ];
}

Then(
  "the hook processes record these lifecycle events in any order:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(sortedRows(lifecycleRows(this)), sortedRows(table.raw()));
    this.markTurnCompared();
  },
);

// A step that finds no hook pid file would check nothing, so it fails. It
// reads the processes, not the turn, so it leaves the turn uncompared.
Then("no hook process is running", async function (this: ScenarioWorld) {
  const pids = await readHookScriptPids(this.profileHarness());
  assert.notDeepStrictEqual(pids, [], "no hook process started in this scenario");
  const running = await awaitProcessExits(pids, HOOK_EXIT_TIMEOUT_MS);
  assert.deepStrictEqual(running, [], "these hook processes are still running");
});

// Both events use a real 30-second deadline. Allow time for the recorder
// to start and for the process group to exit on a busy worker.
const DEADLINE_STEP_MS = 45_000;
const PROCESS_MARGIN_MS = 5_000;

Then(
  "the waiting hook {string} stops after {int} seconds",
  { timeout: DEADLINE_STEP_MS },
  async function (this: ScenarioWorld, name: string, seconds: number) {
    const started = await waitForHookLifecycle(
      this.profileHarness(),
      name,
      "start",
      new Map(),
      PROCESS_MARGIN_MS,
    );
    const since = performance.now();
    const expected = seconds * 1000;
    const running = await awaitProcessExits([started.pid], expected + PROCESS_MARGIN_MS);
    assert.deepStrictEqual(running, [], `hook ${name} exceeded its deadline`);
    assert.ok(
      performance.now() - since >= expected - PROCESS_MARGIN_MS,
      `hook ${name} stopped early`,
    );
  },
);
