/**
 * @fileoverview Steps about async hooks: the turn an async rewake hook wakes,
 * the release of a waiting hook whose exit wakes the model or shows nothing,
 * also as a setup that keeps no turn, and the absence of a rewake summary
 * (ASYNC-01, ASYNC-02).
 *
 * An async rewake hook that exits 2 shows the user its summary, then wakes
 * the model with a turn of its own (D-BG-201, D-BG-204). The extension shows
 * the summary before it starts that turn, so the summary record precedes the
 * woken run's records, and a step that waits for the woken turn waits for the
 * `agent_settled` record after the last summary record.
 *
 * A hook whose exit shows nothing leaves no record to wait for. Its release
 * step waits for the hook's end line, then for Pi to reap the hook's process,
 * then for two `get_state` round trips, which put Pi's handling of the
 * child's output ahead of the step's checks.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { Given, Then, When } from "@cucumber/cucumber";

import {
  HOOK_LIFECYCLE_LOG,
  HOOK_RUNS_LOG,
  waitForHookLifecycle,
} from "../../lib/hook-recorder.ts";
import { claudePluginPayloads } from "../../lib/pi-commands.ts";
import { promptDisposition } from "../../lib/pi-rpc.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import {
  callMessageRows,
  HOOK_SIGNALS,
  modelCallsOf,
  readModelScript,
  writeModelScript,
} from "../../lib/scripted-model/script.ts";
import {
  isRunning,
  readLogLengths,
  readLogLinesSince,
  waitForLogLines,
} from "../../lib/turn-records.ts";
import { hasWorkflowNotices } from "../../lib/upstream/subagents.ts";

import type { HookLifecycleEvent } from "../../lib/hook-recorder.ts";
import type { RpcRecord } from "../../lib/pi-process.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// A scripted turn settles, and a released script exits, in well under a
// second; the margin covers a loaded CI runner and stays below the 30-second
// step timeout.
const ASYNC_STEP_DEADLINE_MS = 20_000;

// How often a wait reads a marker or a process again.
const ASYNC_POLL_MS = 50;

const DIALOG_KINDS: ReadonlySet<string> = new Set(["select", "confirm", "input", "editor"]);

// An extension error or a dialog is never expected while async hooks run.
function faultOf(record: RpcRecord): boolean {
  if (record.type === "extension_error") {
    return true;
  }

  return record.type === "extension_ui_request" && DIALOG_KINDS.has(String(record.method));
}

// Whether `record` appended a rewake summary of the extension.
function isRewakeSummaryRecord(record: RpcRecord): boolean {
  if (record.type !== "entry_appended" || typeof record.entry !== "object") {
    return false;
  }

  const entry = record.entry as { readonly customType?: string; readonly data?: unknown };
  return claudePluginPayloads([entry]).some((payload) => payload.kind === "async-rewake-summary");
}

// Waits for the first `agent_settled` record at or after `index`, asserts
// that its turn was not aborted, and returns the index after it.
async function waitForSettleAt(world: ScenarioWorld, index: number): Promise<number> {
  const isSettle = (record: RpcRecord): boolean => record.type === "agent_settled";
  const record = await world.pi.waitForRecord(index, isSettle, ASYNC_STEP_DEADLINE_MS);
  assert.strictEqual(record.aborted, false, JSON.stringify(record));
  return index + world.pi.recordsSince(index).indexOf(record) + 1;
}

// Waits for the `agent_settled` record after the last rewake summary record
// at or after `from`: the end of the turn the hook woke.
async function waitForWokenTurn(world: ScenarioWorld, from: number): Promise<void> {
  const records = world.pi.recordsSince(from);
  const last = records.map(isRewakeSummaryRecord).lastIndexOf(true);
  assert.notStrictEqual(last, -1, "no rewake summary shows that a hook woke the model");
  await waitForSettleAt(world, from + last + 1);
}

// Asserts that the records since `from` hold no fault and that the model got
// no call past its script, then keeps them and the log lines since `lengths`
// as the last turn of `prompt`.
async function keepTurn(
  world: ScenarioWorld,
  prompt: string,
  lengths: ReadonlyMap<string, number>,
  from: number,
): Promise<void> {
  const records = world.pi.recordsSince(from);
  assert.deepStrictEqual(records.filter(faultOf), []);
  const logs = await readLogLinesSince(world.profileHarness(), lengths);
  const pastScript = modelCallsOf(logs).filter((call) => call.overflow);
  assert.deepStrictEqual(pastScript, [], "the model was called past its script");
  world.recordTurn({ prompt, disposition: "started", records, logs });
}

// A prompt that Pi started a turn for, with the log lengths and record count
// from before it, so a turn keeps only what the prompt added.
interface SentPrompt {
  readonly message: string;
  readonly lengths: ReadonlyMap<string, number>;
  readonly from: number;
}

// Sends the prompt `text` and asserts that Pi started a turn.
async function sendPrompt(world: ScenarioWorld, text: string): Promise<SentPrompt> {
  const lengths = await readLogLengths(world.profileHarness());
  const from = world.pi.recordCount();
  const message = expandTokens(text, world.tokens);
  const answer = await world.pi.request({ type: "prompt", message });
  assert.strictEqual(promptDisposition(answer.response), "started", JSON.stringify(answer));
  return { message, lengths, from };
}

// Sends the prompt `text`, asserts that Pi started a turn, and waits for its
// settle.
async function promptToSettle(world: ScenarioWorld, text: string): Promise<SentPrompt> {
  const sent = await sendPrompt(world, text);
  await waitForSettleAt(world, sent.from);
  return sent;
}

function receivedBothNotices(logs: ReadonlyMap<string, readonly unknown[]>): boolean {
  const messages = callMessageRows(modelCallsOf(logs));
  return hasWorkflowNotices(messages.flatMap(([, role, text]) => (role === "user" ? [text] : [])));
}

// Pause the first notification reply while we check whether Pi batched both
// notices. Only a separate wake needs another reply. The harness still checks
// every scripted step and rejects any extra model call.
async function sendWorkflowPrompt(world: ScenarioWorld, text: string): Promise<SentPrompt> {
  const harness = world.profileHarness();
  const script = await readModelScript(harness);
  const last = script.at(-1);
  assert.ok(last && "reply" in last);
  await writeModelScript(harness, [...script.slice(0, -1), { ...last, hold: true }]);

  const sent = await sendPrompt(world, text);
  const logs = await waitForLogLines(
    harness,
    sent.lengths,
    (lines) => modelCallsOf(lines).length >= script.length,
    "expected a background workflow notification",
    ASYNC_STEP_DEADLINE_MS,
  );
  if (!receivedBothNotices(logs)) {
    await writeModelScript(harness, [...script, { reply: "The workflow ended." }]);
  }

  await writeFile(path.join(harness, HOOK_SIGNALS), '"*"\n', { flag: "wx" });
  return sent;
}

/** Sends `text` and keeps the turn once the hooks and the model did the given work. */
async function promptUntil(
  world: ScenarioWorld,
  text: string,
  runs: number,
  calls: number | "workflow",
): Promise<void> {
  const send = calls === "workflow" ? sendWorkflowPrompt : sendPrompt;
  const { message, lengths, from } = await send(world, text);
  await waitForLogLines(
    world.profileHarness(),
    lengths,
    (logs) =>
      (logs.get(HOOK_RUNS_LOG) ?? []).length >= runs &&
      (calls === "workflow" ? receivedBothNotices(logs) : modelCallsOf(logs).length >= calls),
    calls === "workflow"
      ? `expected ${runs} hook runs and both background notices`
      : `the hooks did not record ${runs} runs while the model answered ${calls} calls`,
    ASYNC_STEP_DEADLINE_MS,
  );
  const starts = world.pi.recordsSince(from).map((record) => record.type === "agent_start");
  await waitForSettleAt(world, from + starts.lastIndexOf(true));
  await keepTurn(world, message, lengths, from);
}

// D-RG4-02: a child refusal and the workflow's end may wake Pi together.
When(
  "the user prompts {string}, and the hooks record {int} runs while the model receives the child and workflow notices",
  async function (this: ScenarioWorld, text: string, count: number) {
    await promptUntil(this, text, count, "workflow");
  },
);

When(
  "the user prompts {string}, and the hooks record {int} runs while the model answers {int} calls",
  async function (this: ScenarioWorld, text: string, count: number, calls: number) {
    await promptUntil(this, text, count, calls);
  },
);

// The end of a background run starts one more model call after the turn settles.
When(
  "the user prompts {string}, and the model answers {int} calls",
  async function (this: ScenarioWorld, text: string, calls: number) {
    await promptUntil(this, text, 0, calls);
  },
);

When(
  "the user prompts {string} and {int} background hook runs finish",
  async function (this: ScenarioWorld, text: string, count: number) {
    const { message, lengths, from } = await promptToSettle(this, text);
    await waitForLogLines(
      this.profileHarness(),
      lengths,
      (logs) => {
        const runs = logs.get(HOOK_RUNS_LOG) ?? [];
        const lifecycle = (logs.get(HOOK_LIFECYCLE_LOG) ?? []) as readonly HookLifecycleEvent[];
        return (
          runs.length >= count && lifecycle.filter((event) => event.phase === "end").length >= count
        );
      },
      `${count} background hook runs did not finish`,
      ASYNC_STEP_DEADLINE_MS,
    );
    await keepTurn(this, message, lengths, from);
  },
);

// Creates the release marker of `hook`, waits until a run of the hook takes
// it, then for the end line the hook logs since `lengths`, and returns the
// pid of that line.
async function releaseWaitingHook(
  world: ScenarioWorld,
  hook: string,
  lengths: ReadonlyMap<string, number>,
): Promise<number> {
  const deadline = Date.now() + ASYNC_STEP_DEADLINE_MS;
  const directory = path.join(world.tokens.home, "hook-releases");
  const marker = path.join(directory, hook);
  await mkdir(directory, { recursive: true });
  await writeFile(marker, "", { flag: "wx" });
  while (existsSync(marker)) {
    assert.ok(Date.now() < deadline, `no run of the hook ${hook} took its release`);
    await delay(ASYNC_POLL_MS);
  }

  const ended = await waitForHookLifecycle(
    world.profileHarness(),
    hook,
    "end",
    lengths,
    deadline - Date.now(),
  );
  return ended.pid;
}

// Releases the waiting hook `hook`, waits until Pi handled its exit, and
// asserts that the exit started no turn. Returns the log lengths and the
// record count from before the release.
async function releaseToHandledExit(
  world: ScenarioWorld,
  hook: string,
): Promise<{ readonly lengths: ReadonlyMap<string, number>; readonly from: number }> {
  const lengths = await readLogLengths(world.profileHarness());
  const from = world.pi.recordCount();
  const pid = await releaseWaitingHook(world, hook, lengths);
  await waitForHandledExit(world, pid);
  const started = world.pi.recordsSince(from).filter((record) => record.type === "agent_start");
  assert.deepStrictEqual(started, [], "the hook's exit started a turn");
  return { lengths, from };
}

Given("the model has answered the woken turn", async function (this: ScenarioWorld) {
  await waitForWokenTurn(this, 0);
});

// The setup twin of the release `When` below: it keeps no turn, and it
// fails on a fault that the release caused.
Given(
  "the user has released the hook {string} and pi has handled its exit",
  async function (this: ScenarioWorld, hook: string) {
    const { from } = await releaseToHandledExit(this, hook);
    assert.deepStrictEqual(this.pi.recordsSince(from).filter(faultOf), []);
  },
);

When(
  "the user prompts {string} after the woken turn ends",
  async function (this: ScenarioWorld, text: string) {
    await waitForWokenTurn(this, 0);
    const { message, lengths, from } = await promptToSettle(this, text);
    await keepTurn(this, message, lengths, from);
  },
);

When(
  "the user releases the hook {string} and it wakes the model",
  async function (this: ScenarioWorld, hook: string) {
    const lengths = await readLogLengths(this.profileHarness());
    const from = this.pi.recordCount();
    await releaseWaitingHook(this, hook, lengths);
    await this.pi.waitForRecord(from, isRewakeSummaryRecord, ASYNC_STEP_DEADLINE_MS);
    await waitForWokenTurn(this, from);
    await keepTurn(this, "release", lengths, from);
  },
);

When(
  "the user releases the hook {string} and pi handles its exit",
  async function (this: ScenarioWorld, hook: string) {
    const { lengths, from } = await releaseToHandledExit(this, hook);
    await keepTurn(this, "release", lengths, from);
  },
);

// A rewake while a tool runs reaches the model at the run's next turn
// boundary (D-BG-201). The scripted tool command waits for a marker that the
// step creates only after the summary record, by which time the bridge has
// queued the steer, so the order holds with no timed wait.
When(
  "the user prompts {string} and the hook {string} wakes the model while the tool runs",
  async function (this: ScenarioWorld, text: string, hook: string) {
    const lengths = await readLogLengths(this.profileHarness());
    const from = this.pi.recordCount();
    const message = expandTokens(text, this.tokens);
    const answer = await this.pi.request({ type: "prompt", message });
    assert.strictEqual(promptDisposition(answer.response), "started", JSON.stringify(answer));
    const isToolStart = (record: RpcRecord): boolean => record.type === "tool_execution_start";
    await this.pi.waitForRecord(from, isToolStart, ASYNC_STEP_DEADLINE_MS);
    await releaseWaitingHook(this, hook, lengths);
    await this.pi.waitForRecord(from, isRewakeSummaryRecord, ASYNC_STEP_DEADLINE_MS);
    await writeFile(path.join(this.tokens.home, "hook-releases", "tool"), "", { flag: "wx" });
    await waitForWokenTurn(this, from);
    await keepTurn(this, message, lengths, from);
  },
);

When(
  "the user prompts {string} and the hook {string} answers while the tool runs",
  async function (this: ScenarioWorld, text: string, hook: string) {
    const { message, lengths, from } = await sendPrompt(this, text);
    await this.pi.waitForRecord(
      from,
      (record) => record.type === "tool_execution_start",
      ASYNC_STEP_DEADLINE_MS,
    );
    const pid = await releaseWaitingHook(this, hook, lengths);
    await waitForHandledExit(this, pid, true);
    await writeFile(path.join(this.tokens.home, "hook-releases", "tool"), "", { flag: "wx" });
    await waitForSettleAt(this, from);
    await keepTurn(this, message, lengths, from);
  },
);

// Waits until Pi reaped the hook process `pid`, then for two `get_state`
// round trips, the second confirming the expected streaming state.
async function waitForHandledExit(
  world: ScenarioWorld,
  pid: number,
  streaming = false,
): Promise<void> {
  const deadline = Date.now() + ASYNC_STEP_DEADLINE_MS;
  while (isRunning(pid)) {
    assert.ok(Date.now() < deadline, `pi did not reap the hook process ${pid}`);
    await delay(ASYNC_POLL_MS);
  }

  await world.pi.request({ type: "get_state" });
  const { response } = await world.pi.request({ type: "get_state" });
  const state = response.data as { readonly isStreaming?: boolean } | undefined;
  assert.strictEqual(state?.isStreaming, streaming, JSON.stringify(response));
}

// The log lengths `lengths` with the lifecycle log moved just past the end
// line of `ended`, so a later wait finds only the lines after it.
async function lengthsPast(
  world: ScenarioWorld,
  lengths: ReadonlyMap<string, number>,
  ended: HookLifecycleEvent,
): Promise<ReadonlyMap<string, number>> {
  const logs = await readLogLinesSince(world.profileHarness(), lengths);
  const lines = (logs.get(HOOK_LIFECYCLE_LOG) ?? []) as readonly HookLifecycleEvent[];
  const index = lines.findIndex((line) => line.phase === "end" && line.pid === ended.pid);
  const moved = new Map(lengths);
  moved.set(HOOK_LIFECYCLE_LOG, (lengths.get(HOOK_LIFECYCLE_LOG) ?? 0) + index + 1);
  return moved;
}

// Waits for the end line `hook` logs since `past` and for Pi to handle that
// exit, asserts that no turn started at or after the record index
// `settledAt`, and keeps the turn of `sent`.
async function keepTurnWokenOnce(
  world: ScenarioWorld,
  hook: string,
  past: ReadonlyMap<string, number>,
  settledAt: number,
  sent: SentPrompt,
): Promise<void> {
  const harness = world.profileHarness();
  const second = await waitForHookLifecycle(harness, hook, "end", past, ASYNC_STEP_DEADLINE_MS);
  await waitForHandledExit(world, second.pid);
  const later = world.pi.recordsSince(settledAt).filter((record) => record.type === "agent_start");
  assert.deepStrictEqual(later, [], "the hook woke the model a second time");
  await keepTurn(world, sent.message, sent.lengths, sent.from);
}

// A Stop hook that exits 2 wakes the model, and its run after the woken turn
// sees `stop_hook_active` and ends quietly (D-BG-203, D-BG-206). The step
// waits for each in order and keeps the whole span as one turn.
When(
  "the user prompts {string} and the hook {string} wakes the model once",
  async function (this: ScenarioWorld, text: string, hook: string) {
    const harness = this.profileHarness();
    const { message, lengths, from } = await promptToSettle(this, text);
    const first = await waitForHookLifecycle(harness, hook, "end", lengths, ASYNC_STEP_DEADLINE_MS);
    const past = await lengthsPast(this, lengths, first);
    await this.pi.waitForRecord(from, isRewakeSummaryRecord, ASYNC_STEP_DEADLINE_MS);
    await waitForWokenTurn(this, from);
    await keepTurnWokenOnce(this, hook, past, this.pi.recordCount(), { message, lengths, from });
  },
);

// A rewake sent while another Stop hook of the same ending still runs marks
// the next Stop run with `stop_hook_active` (D-BG-210, D-PG5-06, D-PG5-07).
// The step releases the held hook only after the rewake hook's end line and
// its summary record, so the wake is sent while the Stop hooks run, with no
// timed wait. It counts no settlement and no run start: it waits for the
// settle that follows the held hook's second release.
When(
  "the user prompts {string} and the hook {string} wakes the model while the stop hook {string} runs",
  async function (this: ScenarioWorld, text: string, hook: string, held: string) {
    const harness = this.profileHarness();
    const sent = await sendPrompt(this, text);
    const { lengths, from } = sent;
    const woke = await waitForHookLifecycle(harness, hook, "end", lengths, ASYNC_STEP_DEADLINE_MS);
    await this.pi.waitForRecord(from, isRewakeSummaryRecord, ASYNC_STEP_DEADLINE_MS);
    await releaseWaitingHook(this, held, lengths);
    const released = await waitForHookLifecycle(harness, held, "end", lengths, 0);
    const pastHeld = await lengthsPast(this, lengths, released);
    await waitForHookLifecycle(harness, held, "start", pastHeld, ASYNC_STEP_DEADLINE_MS);
    const settledFrom = this.pi.recordCount();
    await releaseWaitingHook(this, held, pastHeld);
    const settledAt = await waitForSettleAt(this, settledFrom);
    const past = await lengthsPast(this, lengths, woke);
    await keepTurnWokenOnce(this, hook, past, settledAt, sent);
  },
);

// A table with only a header cannot be compared, so a turn that showed no
// rewake summary has a step of its own.
Then("the hooks show the user no rewake summaries", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.requireTurn().records.filter(isRewakeSummaryRecord), []);
  this.markTurnCompared();
});
