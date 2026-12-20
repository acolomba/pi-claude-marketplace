/**
 * @fileoverview Steps about the idle notification: the idle witness that
 * gives each scenario its end, the stand-in for a background run of
 * pi-subagents, and the turns, in Pi's terminal or over RPC, that wait for
 * the witness (D-RG9-01).
 *
 * A turn that proves the `idle_prompt` hook ran once, or not at all, waits
 * for the hook's runs and for the witness line, which the witness writes four
 * delays after the last chance to run, so a run that was due, or a second
 * run, would have shown by then. No step waits a fixed time.
 *
 * Each proof reads the hook log only after the line that ends its window,
 * and fails, naming the load, when the machine was too slow for it: a hook
 * that was due needs `HOOK_RUN_SHOW_MS` to show in the log, and the witness
 * line, or a background run's end, must come at least that long after the
 * point at which the hook was due.
 */

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { IDLE_WITNESS_EXTENSION, IDLE_WITNESS_LOG } from "../../lib/idle-witness.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { promptDisposition } from "../../lib/pi-rpc.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { awaitMarker } from "../../lib/running-tool-marker.ts";
import { finishPromptTurn, readTurnStart } from "../../lib/scripted-model/rpc-turn.ts";
import { modelCallsOf } from "../../lib/scripted-model/script.ts";
import {
  BACKGROUND_RUN_LOG,
  SUBAGENT_BACKGROUND_RUN_STAND_IN_EXTENSION,
} from "../../lib/subagent-background-run-stand-in.ts";
import { readLogLengths, readLogLinesSince, waitForLogLines } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { PiTuiSession } from "../../lib/pi-tui.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// The starting log lengths of the last line typed, for a later step that
// waits from the same start.
interface IdleScenarioWorld extends ScenarioWorld {
  idleLogLengths?: ReadonlyMap<string, number>;
}

// The witness writes its line four delays after the run's end, at most eight
// seconds with the scenarios' delays of 1000 and 2000 ms; the margin covers a
// loaded CI runner and stays below the step timeout.
const IDLE_WITNESS_TIMEOUT_MS = 20_000;
const IDLE_STEP_TIMEOUT_MS = IDLE_WITNESS_TIMEOUT_MS + 10_000;

// A hook run starts a Node process that appends one line to the hook log,
// about 200 ms on an idle machine. A proof needs ten times that between the
// point at which a hook was due and the line that ends its window.
const HOOK_RUN_SHOW_MS = 2_000;

const ESCAPE_KEY = "\u001b";

// A printable key with no carriage return, so the line is not submitted.
const PRINTABLE_KEY = "x";

type Logs = ReadonlyMap<string, readonly unknown[]>;

interface WitnessLine {
  readonly kind?: unknown;
  readonly aborted?: unknown;
  readonly at?: unknown;
}

function witnessLines(logs: Logs, kind: "settled" | "due" | "witness"): WitnessLine[] {
  return (logs.get(IDLE_WITNESS_LOG) ?? []).filter(
    (line) => (line as WitnessLine).kind === kind,
  ) as WitnessLine[];
}

function witnessed(logs: Logs): boolean {
  return witnessLines(logs, "witness").length > 0;
}

function settled(logs: Logs): boolean {
  return witnessLines(logs, "settled").length > 0;
}

// The time from the last point at which a hook was due to the witness line,
// both as the witness wrote them, or nothing before the witness line.
function hookShowTime(logs: Logs): number | undefined {
  let dueAt: number | undefined;
  for (const line of (logs.get(IDLE_WITNESS_LOG) ?? []) as WitnessLine[]) {
    if (line.kind === "witness") {
      return dueAt !== undefined && typeof line.at === "number" ? line.at - dueAt : undefined;
    }

    if (line.kind === "due" && typeof line.at === "number") {
      dueAt = line.at;
    }
  }

  return undefined;
}

function assertHookRunWouldShow(logs: Logs, line: string): void {
  const showMs = hookShowTime(logs);
  assert.ok(
    showMs !== undefined,
    `the idle witness wrote no due line before its line after "${line}"`,
  );
  assert.ok(
    showMs >= HOOK_RUN_SHOW_MS,
    `the machine was too loaded to tell whether an idle hook ran after "${line}": the idle witness wrote its line ${showMs} ms after a hook was due, less than the ${HOOK_RUN_SHOW_MS} ms a hook run needs to show`,
  );
}

function hookRuns(count: number): string {
  return count === 1 ? "1 hook run" : `${count} hook runs`;
}

// Waits until the witness logged the end of the one run of `line` and asserts
// whether the user stopped it.
async function awaitSettle(
  harness: string,
  lengths: ReadonlyMap<string, number>,
  line: string,
  aborted: boolean,
): Promise<void> {
  const logs = await waitForLogLines(
    harness,
    lengths,
    settled,
    `the run of "${line}" did not end`,
    IDLE_WITNESS_TIMEOUT_MS,
  );
  assert.deepStrictEqual(witnessLines(logs, "settled"), [{ kind: "settled", aborted }]);
}

// Waits until `finished` accepts the logs, which needs the witness line,
// checks that a hook that was due had the time to show before it, and reads
// the logs again, so the hook log is read after the witness line.
async function awaitWitnessed(
  harness: string,
  lengths: ReadonlyMap<string, number>,
  finished: (logs: Logs) => boolean,
  what: string,
  line: string,
): Promise<Logs> {
  assertHookRunWouldShow(
    await waitForLogLines(harness, lengths, finished, what, IDLE_WITNESS_TIMEOUT_MS),
    line,
  );
  return readLogLinesSince(harness, lengths);
}

function awaitWitness(
  harness: string,
  lengths: ReadonlyMap<string, number>,
  line: string,
): Promise<Logs> {
  return awaitWitnessed(
    harness,
    lengths,
    witnessed,
    `the idle witness line did not come after "${line}"`,
    line,
  );
}

function hookRunsAndWitness(count: number): (logs: Logs) => boolean {
  return (gained) => (gained.get(HOOK_RUNS_LOG) ?? []).length >= count && witnessed(gained);
}

function recordInteractiveTurn(world: ScenarioWorld, line: string, logs: Logs): void {
  world.recordTurn({ prompt: line, disposition: "interactive", records: [], logs });
}

async function typeLine(
  world: ScenarioWorld,
  line: string,
): Promise<{ tui: PiTuiSession; harness: string; lengths: ReadonlyMap<string, number> }> {
  const tui = world.requireTuiSession();
  const harness = world.profileHarness();
  const lengths = await readLogLengths(harness);
  tui.sendLine(line);
  return { tui, harness, lengths };
}

interface BackgroundRunLine {
  readonly kind?: unknown;
  readonly at?: unknown;
}

function completedAt(logs: Logs): number | undefined {
  const end = (logs.get(BACKGROUND_RUN_LOG) ?? []).find(
    (line) => (line as BackgroundRunLine).kind === "completed",
  ) as BackgroundRunLine | undefined;
  return typeof end?.at === "number" ? end.at : undefined;
}

function completed(logs: Logs): boolean {
  return completedAt(logs) !== undefined;
}

// Fails unless the logs read after the background run's end prove that no
// hook ran before it: a hook was due once before the end, at least
// `HOOK_RUN_SHOW_MS` before it, and not again after it, so the hook log, read
// before `after`, holds every hook run before the end and none after it.
function assertReadBeforeNextDue(after: Logs, endAt: number, line: string): void {
  const dues = witnessLines(after, "due").map((due) => Number(due.at));
  const before = dues.filter((at) => at < endAt);
  const tooLoaded = `the machine was too loaded to tell whether an idle hook ran before the background run of "${line}" ended`;
  assert.strictEqual(
    before.length,
    1,
    `${tooLoaded}: ${before.length} due lines came before its end`,
  );
  assert.ok(
    endAt - Number(before[0]) >= HOOK_RUN_SHOW_MS,
    `${tooLoaded}: it ended ${endAt - Number(before[0])} ms after a hook was due, less than the ${HOOK_RUN_SHOW_MS} ms a hook run needs to show`,
  );
  assert.strictEqual(
    dues.length,
    before.length,
    `${tooLoaded}: a hook was due again before the hook log was read`,
  );
}

Given("the idle witness watches pi's terminal", function (this: ScenarioWorld): void {
  this.addTuiExtension(IDLE_WITNESS_EXTENSION);
});

Given(
  "a stand-in for pi-subagents runs background runs in pi's terminal",
  function (this: ScenarioWorld): void {
    this.addTuiExtension(SUBAGENT_BACKGROUND_RUN_STAND_IN_EXTENSION);
  },
);

// The extension reads the delay when Pi loads it, so the launch environment
// loads ahead of it and sets the variable first.
Given(
  "pi runs with the scripted model, the idle witness, and the environment variable {string} set to {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, name: string, value: string): Promise<void> {
    const variables = { [name]: value };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
      extraExtensions: [IDLE_WITNESS_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

When(
  "the user types {string} in pi's terminal and waits for {int} hook run(s) and the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, count: number): Promise<void> {
    const { harness, lengths } = await typeLine(this, line);
    const logs = await awaitWitnessed(
      harness,
      lengths,
      hookRunsAndWitness(count),
      `${hookRuns(count)} and the idle witness line did not come after "${line}"`,
      line,
    );
    recordInteractiveTurn(this, line, logs);
  },
);

// The marker's removal is a release first, so a failed step leaves no marker
// for the next scenario. Escape stops the run while its tool still runs.
When(
  "the user types {string} in pi's terminal, presses escape once the running tool has created {string}, and waits for the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, marker: string): Promise<void> {
    const markerFile = path.join(this.tokens.projectDir, marker);
    this.onRelease(() => rm(markerFile, { force: true }));
    const { tui, harness, lengths } = await typeLine(this, line);
    await awaitMarker(markerFile);
    tui.typeText(ESCAPE_KEY);
    await awaitSettle(harness, lengths, line, true);
    recordInteractiveTurn(this, line, await awaitWitness(harness, lengths, line));
  },
);

// The witness logs the run's end after the idle clock armed, so the key
// lands inside the wait.
When(
  "the user types {string} in pi's terminal, presses a key once the run has ended, and waits for the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string): Promise<void> {
    const { tui, harness, lengths } = await typeLine(this, line);
    await awaitSettle(harness, lengths, line, false);
    tui.typeText(PRINTABLE_KEY);
    recordInteractiveTurn(this, line, await awaitWitness(harness, lengths, line));
  },
);

// The run must end before the background run does, or the scenario proves
// no wait. The stand-in logs the background run's end before it reports it on
// Pi's bus, so the turn, whose hook log is read after that end, ends before
// the idle clock hears of it.
When(
  "the user types {string} in pi's terminal and waits until the background run completes",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: IdleScenarioWorld, line: string): Promise<void> {
    const { harness, lengths } = await typeLine(this, line);
    this.idleLogLengths = lengths;
    await awaitSettle(harness, lengths, line, false);
    assert.ok(
      !completed(await readLogLinesSince(harness, lengths)),
      `the background run of "${line}" ended before the run did, so the scenario cannot prove that the idle hook waits for it`,
    );
    const endAt = completedAt(
      await waitForLogLines(
        harness,
        lengths,
        completed,
        `the background run did not complete after "${line}"`,
        IDLE_WITNESS_TIMEOUT_MS,
      ),
    );
    assert.ok(endAt !== undefined, `the background run of "${line}" logged no end time`);
    const logs = await readLogLinesSince(harness, lengths);
    assertReadBeforeNextDue(await readLogLinesSince(harness, lengths), endAt, line);
    recordInteractiveTurn(this, line, logs);
  },
);

// The turn reads every line since the last typed line, so it holds what the
// turn before it held, and the hook runs that came after.
When(
  "the idle witness writes its line after {int} hook run(s)",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: IdleScenarioWorld, count: number): Promise<void> {
    const lengths = this.idleLogLengths;
    if (lengths === undefined) {
      assert.fail("no step typed a line in pi's terminal before the idle witness step");
    }

    const { prompt } = this.requireTurn();
    const logs = await awaitWitnessed(
      this.profileHarness(),
      lengths,
      hookRunsAndWitness(count),
      `${hookRuns(count)} and the idle witness line did not come`,
      prompt,
    );
    recordInteractiveTurn(this, prompt, logs);
  },
);

When(
  "the user prompts {string} and waits for the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, text: string): Promise<void> {
    const prompt = expandTokens(text, this.tokens);
    const harness = this.profileHarness();
    const start = await readTurnStart(this.pi, harness);
    const { response } = await this.pi.request({ type: "prompt", message: prompt });
    const disposition = promptDisposition(response);
    assert.strictEqual(disposition, "started", JSON.stringify(response));
    await awaitWitness(harness, start.lengths, prompt);
    this.recordTurn(await finishPromptTurn(this.pi, harness, prompt, disposition, start));
  },
);

// A hook that wakes the model would add a call after the one the typed line
// made, so the count shows that the idle hook's answer started no run.
Then(
  "the scripted model was called {int} time(s)",
  function (this: ScenarioWorld, count: number): void {
    assert.strictEqual(modelCallsOf(this.requireTurn().logs).length, count);
  },
);

// The idle witness line ends the wait, so the screen shows what the hook's
// answer left on it by then. The terminal is read as it stands.
Then(
  "pi's terminal shows none of these texts:",
  function (this: ScenarioWorld, table: DataTable): void {
    const [header = [], ...rows] = table.raw();
    assert.deepStrictEqual(header, ["text"]);
    const screen = this.requireTuiSession().screenLines().join("\n");
    for (const [text = ""] of rows) {
      assert.ok(text !== "", "a stated text is empty");
      assert.ok(!screen.includes(text), `pi's terminal shows "${text}"`);
    }
  },
);
