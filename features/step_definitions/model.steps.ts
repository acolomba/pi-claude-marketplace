/**
 * @fileoverview Steps about the scripted model of a profile Pi: starting the
 * profile Pi with it, arming its script, and the calls it receives (D-CF1-17).
 *
 * A feature file writes the whole script as literals. The calls step and the
 * single-call step `the model call {int} receives these messages:` read the
 * call log, never the script, so they state what Pi sent the model. A
 * companion's tool result or task message reads as `features/lib/upstream/`
 * reduces it, so a row states only the facts this extension owns.
 *
 * A profile Pi can start with more scripted models than `faux-1`, and a
 * scenario can switch to one of them over RPC (HEVT-01). It can also add a
 * second provider, change the extra models that the scripted model's provider
 * offers, and read the models that Pi offers (D-CPL4-02, D-CPL4-03). A
 * scenario can give
 * an extra model a prompt cache, with a lifetime in seconds for each
 * retention, and prices in US dollars per million tokens, so a switch to it
 * has cost fields (D-RG3-03). Pi runs the
 * extension's model-switch handlers before it answers, but the hooks they
 * start finish later, so a switch step waits for the hook runs it names. A
 * switch keeps the records and log lines from the switch on as the last
 * model turn, so the runs steps state its runs. A scenario can also switch
 * the model in a terminal Pi that starts beside the profile Pi with the same
 * scripted models, by typing `/model` or by pressing the cycle key there
 * (D-RG3-04). A scenario that continues a saved session keeps the model Pi
 * restored for it, and names the default model in the user's settings before
 * Pi starts, so that a resumed session's PostModelSwitch run has a fresh
 * model to switch from (D-RG3-04). A scenario reads the thinking level Pi
 * holds over RPC, as the user sees it in Pi's footer (FMRUN-03). It can also
 * switch the model while the tool of a prompt runs: the step waits for a marker
 * file that the running tool creates, switches, and removes the marker, which
 * ends the tool's wait loop.
 */

import assert from "node:assert/strict";
import { access, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { isInPeerCache } from "../lib/companions.ts";
import { HOOK_RUNS_LOG, waitForHookLifecycle } from "../lib/hook-recorder.ts";
import { projectHookText } from "../lib/hook-session-tokens.ts";
import { INPUT_REWRITER_EXTENSION } from "../lib/input-rewriter.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../lib/pi-launch-environment.ts";
import { listedCommands, promptDisposition } from "../lib/pi-rpc.ts";
import { expandTokens, projectTokens } from "../lib/run-tokens.ts";
import { promptUntilToolMarker } from "../lib/running-tool-marker.ts";
import { extraModelsPath } from "../lib/scripted-model/extension.ts";
import { finishPromptTurn, readTurnStart, runPromptTurn } from "../lib/scripted-model/rpc-turn.ts";
import {
  callMessageRows,
  modelCallsOf,
  numberedModelCall,
  parseScriptTable,
  readModelScript,
  writeModelScript,
} from "../lib/scripted-model/script.ts";
import { readLogLengths, waitForLogLines } from "../lib/turn-records.ts";
import { UNQUEUED_SENDER_EXTENSION } from "../lib/unqueued-sender.ts";
import { UNQUEUED_MESSAGE_REFUSED } from "../lib/upstream/pi.ts";
import { PROFILE_PI_START_TIMEOUT_MS, SCRIPTED_TUI_READY_MS } from "../support/world.ts";

import type { RunTokens } from "../lib/run-tokens.ts";
import type { ScriptedExtraModel } from "../lib/scripted-model/extension.ts";
import type { TurnStart } from "../lib/scripted-model/rpc-turn.ts";
import type { ScenarioWorld } from "../support/world.ts";

// Some texts carry an id drawn for each run, such as the session id that a
// skill or a slash command puts in its text.
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gu;

// The extension prefixes a finished input that starts with `/` with U+200B,
// which a feature file cannot show, so a scenario states it as a token.
const ZERO_WIDTH_SPACE = /\u200B/gu;

// The em dash (U+2014) of a refusal, which a feature file cannot hold, so a
// scenario states it as a token.
const EM_DASH = /\u2014/gu;

// A text Pi sent the model, with the run tokens projected, each UUID read as
// `{uuid}`, so a scenario states a per-run id without knowing its value, and
// each zero-width space read as `{zero width space}`.
function projectCallText(text: string, tokens: RunTokens): string {
  return projectTokens("text", projectHookText(text), tokens)
    .replaceAll(UUID_PATTERN, "{uuid}")
    .replaceAll(ZERO_WIDTH_SPACE, "{zero width space}");
}

const EXTRA_MODEL_COLUMNS: readonly string[] = [
  "model",
  "short cache seconds",
  "long cache seconds",
  "input price per million",
  "cache write price per million",
];

function numberCell(text: string | undefined, column: string): number {
  const parsed = Number(text);
  assert.ok(text !== undefined && text !== "" && Number.isFinite(parsed), `${column}: ${text}`);
  return parsed;
}

// The extra models of a table with a prompt cache and prices; the output and
// cache read prices are 0.
function extraModelsOf(table: DataTable): ScriptedExtraModel[] {
  const [header, ...rows] = table.raw();
  assert.deepStrictEqual(header, EXTRA_MODEL_COLUMNS);
  return rows.map(([id = "", short, long, input, cacheWrite]) => ({
    id,
    promptCache: {
      short: numberCell(short, "short cache seconds"),
      long: numberCell(long, "long cache seconds"),
    },
    cost: {
      input: numberCell(input, "input price per million"),
      output: 0,
      cacheRead: 0,
      cacheWrite: numberCell(cacheWrite, "cache write price per million"),
    },
  }));
}

// HAR-01: a profile Pi started with no companion loads none, so no command
// comes from the optional peer cache.
Given(
  "pi runs with the scripted model",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [] });
    const { response } = await this.pi.request({ type: "get_commands" });
    const commands = listedCommands(response);
    assert.notDeepStrictEqual(commands, [], JSON.stringify(response));
    assert.deepStrictEqual(
      commands.filter(({ sourcePath }) => sourcePath !== undefined && isInPeerCache(sourcePath)),
      [],
    );
  },
);

// D-PG6-24: Pi holds a model that cannot reason at the thinking level `off`,
// so a scenario that sets a level starts with a model that reasons.
Given(
  "pi runs with a scripted model that reasons",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], reasoningModel: true });
  },
);

// FMRUN-03: the reasoning model's Pi saves its session, so a restart can
// continue it.
Given(
  "pi runs with a scripted model that reasons and saves its session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], reasoningModel: true, session: "saved" });
  },
);

Given(
  "pi runs with a scripted model that maps minimal thinking to low effort in a {word} session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, session: string) {
    assert.ok(session === "saved" || session === "memory-only");
    await this.usePiWithProfile({
      companions: [],
      ...(session === "saved" ? { session: "saved" as const } : {}),
      reasoningModel: true,
      models: [{ id: "mapped", thinkingLevelMap: { minimal: "low" } }],
    });
  },
);

// D-RG5-02: the extra model reasons too, and its thinking level map marks the
// named level as one it lacks.
Given(
  "pi runs with a scripted model that reasons and the extra model {string} that lacks the thinking level {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string, level: string) {
    await this.usePiWithProfile({
      companions: [],
      reasoningModel: true,
      models: [{ id: model, thinkingLevelMap: { [level]: null } }],
    });
  },
);

// HEVT-01: the scripted model also registers the named model, so a scenario
// can switch to it.
Given(
  "pi runs with the scripted model and the extra model {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({ companions: [], models: [model] });
  },
);

// D-RG7-03: the scripted model also registers a provider whose key names a
// variable that no scenario sets, so Pi lists its model and counts it as a
// provider without a key.
Given(
  "pi runs with the scripted model and a provider {string} without a key that offers the model {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, provider: string, model: string) {
    await this.usePiWithProfile({
      companions: [],
      secondProvider: { provider, hasKey: false, models: [model] },
    });
  },
);

// D-CPL4-02: both providers have a key, so the choice between them decides.
Given(
  "pi runs with the scripted model, the extra model {string}, and a provider {string} with a key that offers the model {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string, provider: string, other: string) {
    await this.usePiWithProfile({
      companions: [],
      models: [model],
      secondProvider: { provider, hasKey: true, models: [other] },
    });
  },
);

// D-RG5-01 / D-RG7-04: the rewriter loads after the extension under test, so
// its `input` handler rewrites the line that the extension finished, and no
// user message holds the text of a typed start.
Given(
  "pi runs with the scripted model, the extra model {string}, and an extension that rewrites each prompt",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({
      companions: [],
      models: [model],
      extraExtensions: [INPUT_REWRITER_EXTENSION],
    });
  },
);

// D-RG5-01: Pi runs the `input` handlers of this message and then refuses it,
// while a queued typed start waits for its message.
Given(
  "pi runs with the scripted model and an extension that sends a message with no delivery mode after each tool result, which pi refuses",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], extraExtensions: [UNQUEUED_SENDER_EXTENSION] });
    this.expectedTurnFaults = [UNQUEUED_MESSAGE_REFUSED];
  },
);

// D-RG3-03: each extra model has a prompt cache and prices, so a switch to it
// has cost fields.
Given(
  "pi saves its session and runs with the scripted model and these extra models:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    await this.usePiWithProfile({ companions: [], models: extraModelsOf(table), session: "saved" });
  },
);

Given(
  "pi runs with the scripted model and these extra models:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    await this.usePiWithProfile({ companions: [], models: extraModelsOf(table) });
  },
);

// D-RG3-03: Pi reads PI_CACHE_RETENTION from its environment, which a profile
// Pi gets only through the launch file.
Given(
  "pi inherits the variable {string} set to {string} and runs with the scripted model and these extra models:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, name: string, value: string, table: DataTable) {
    const variables = { [name]: value };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      models: extraModelsOf(table),
      extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

Given(
  "pi runs with the scripted model and the extra model {string} and saves its session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({ companions: [], models: [model], session: "saved" });
  },
);

// Pi reads its settings when it starts, so this precedes the profile Pi.
Given(
  "the user's pi settings name {string} as the default model",
  async function (this: ScenarioWorld, model: string) {
    await this.nameDefaultModelBeforeStart(model);
  },
);

// D-RG5-02: Pi reads its settings when it starts, so this precedes the
// profile Pi.
Given(
  "the user's pi settings give the model {string} the thinking level {string}",
  async function (this: ScenarioWorld, model: string, level: string) {
    await this.setModelThinkingLevelBeforeStart(model, level);
  },
);

Given(
  "pi runs with the scripted model and the extra models {string} and {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, first: string, second: string) {
    await this.usePiWithProfile({ companions: [], models: [first, second] });
  },
);

// D-CPL4-03: the provider reads its list when Pi loads its extensions, so a
// reload brings the new models, as a provider that adds one does for its users.
Given(
  "the provider of the scripted model now offers these extra models:",
  async function (this: ScenarioWorld, table: DataTable) {
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["model"]);
    const file = extraModelsPath(this.profileHarness());
    await access(file);
    await writeFile(file, JSON.stringify(rows.map(([model]) => model)));
  },
);

Given(
  "pi runs with a scripted model that reasons and the extra models {string} and {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, first: string, second: string) {
    await this.usePiWithProfile({ companions: [], reasoningModel: true, models: [first, second] });
  },
);

Given(
  "pi runs with the scripted model and the extra model {string} as a pi-subagents background child",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({ companions: [], subagentChild: true, models: [model] });
  },
);

// A profile Pi's environment is fixed when it starts, so a variable that Pi
// inherits from the user's shell, such as CLAUDE_EFFORT (HVAR-02) or
// CLAUDE_CODE_SESSION_ATTENDED (D-RG1-01), reaches it through the launch file.
// The variable is never set in this worker.
Given(
  "pi runs with a scripted model that reasons and inherits these variables:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["name", "value"]);
    const variables = Object.fromEntries(
      rows.map(([name = "", value = ""]) => [name, expandTokens(value, this.tokens)]),
    );
    assert.strictEqual(Object.keys(variables).length, rows.length, "a variable appears twice");
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      reasoningModel: true,
      extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

// A hook started by a switch runs in well under a second; the margin covers a
// loaded CI runner and stays below the 30-second step timeout.
const SWITCH_HOOK_RUNS_TIMEOUT_MS = 20_000;

// The terminal start waits for the scripted TUI; the margin keeps the step's
// timeout above that wait, so a slow start fails with its message.
const TERMINAL_START_TIMEOUT_MS = SCRIPTED_TUI_READY_MS + 10_000;

// The key that cycles Pi's terminal to its next model.
const CTRL_P = "\u0010";

// Waits until the hook runs log gained `count` lines since `lengths`, and
// returns every log line gained since then.
function waitForSwitchRuns(
  world: ScenarioWorld,
  lengths: ReadonlyMap<string, number>,
  count: number,
): Promise<ReadonlyMap<string, readonly unknown[]>> {
  return waitForLogLines(
    world.profileHarness(),
    lengths,
    (gained) => (gained.get(HOOK_RUNS_LOG) ?? []).length >= count,
    `${count} hook runs did not finish after the model switch`,
    SWITCH_HOOK_RUNS_TIMEOUT_MS,
  );
}

// Waits for `count` hook runs since `start`, then keeps the switch as the
// last model turn.
async function keepSwitchTurn(
  world: ScenarioWorld,
  request: string,
  start: TurnStart,
  count: number,
): Promise<void> {
  const logs = await waitForSwitchRuns(world, start.lengths, count);
  const records = world.pi.recordsSince(start.from);
  world.recordTurn({ prompt: request, disposition: "handled", records, logs });
}

// The terminal Pi prints no RPC record, so a switch typed there keeps only the
// stand-in log lines that its hook runs added.
async function keepTerminalSwitchTurn(
  world: ScenarioWorld,
  keys: string,
  count: number,
  question?: string,
): Promise<void> {
  const tui = world.requireTuiSession();
  const lengths = await readLogLengths(world.profileHarness());
  tui.typeText(keys);
  if (question !== undefined) {
    await tui.waitForText(question, SWITCH_HOOK_RUNS_TIMEOUT_MS);
    tui.typeText("\r");
  }

  const logs = await waitForSwitchRuns(world, lengths, count);
  world.recordTurn({ prompt: keys, disposition: "interactive", records: [], logs });
}

// A setup switch keeps no turn.
Given(
  "the user has switched the model to {string} and waited for {int} hook run(s)",
  async function (this: ScenarioWorld, model: string, count: number) {
    const lengths = await readLogLengths(this.profileHarness());
    await this.switchModel(model);
    await waitForSwitchRuns(this, lengths, count);
  },
);

// D-RG3-05: the named hook waits for its release, so the hook run of the
// switch has not finished when the step ends.
Given(
  "the user has switched the model to {string} and the hook {string} has started",
  async function (this: ScenarioWorld, model: string, hook: string) {
    const harness = this.profileHarness();
    const lengths = await readLogLengths(harness);
    await this.switchModel(model);
    await waitForHookLifecycle(harness, hook, "start", lengths, SWITCH_HOOK_RUNS_TIMEOUT_MS);
  },
);

// The terminal Pi starts beside the profile Pi in the same sandbox, with the
// same scripted models, so it loads the plugin's hooks and offers the models.
Given(
  "the user has started pi in the terminal with the scripted model",
  { timeout: TERMINAL_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.startTuiSession("scripted");
  },
);

// Pi lowers a level the model cannot take to one it can, so the step reads
// the level back and fails on one Pi changed.
Given(
  "the user has set the thinking level {string}",
  async function (this: ScenarioWorld, level: string) {
    const set = await this.pi.request({ type: "set_thinking_level", level });
    assert.strictEqual(set.response.success, true, JSON.stringify(set.response));
    const { response } = await this.pi.request({ type: "get_state" });
    assert.strictEqual(response.success, true, JSON.stringify(response));
    assert.strictEqual((response.data as { readonly thinkingLevel?: string }).thinkingLevel, level);
  },
);

// Pi loads every extension twice in a project that needs a trust decision,
// once to ask the extensions and once with the decision, so this start gets
// two trusted starts' budget.
const UNTRUSTED_START_TIMEOUT_MS = 2 * PROFILE_PI_START_TIMEOUT_MS;

// D-CF1-07: the profile Pi starts with no entry in Pi's trust store. With a pi
// settings file in the project, that alone makes Pi distrust the project.
Given(
  "pi runs with the scripted model in an untrusted project",
  { timeout: UNTRUSTED_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], trust: "untrusted" });
    await assert.rejects(access(path.join(this.tokens.agentDir, "trust.json")), {
      code: "ENOENT",
    });
  },
);

// D-SI-01: the profile Pi's agent folder is this project's .pi folder, so both
// scope roots are one folder, with no entry in Pi's trust store there.
Given(
  "pi runs with the scripted model and its agent folder at this project's .pi folder, in an untrusted project",
  { timeout: UNTRUSTED_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: [],
      trust: "untrusted",
      agentFolder: "this project's .pi folder",
    });
    const { agentDir, projectDir } = this.tokens;
    assert.strictEqual(agentDir, path.join(projectDir, ".pi"));
    await assert.rejects(access(path.join(agentDir, "trust.json")), { code: "ENOENT" });
  },
);

// D-SI-01: as above, with the project trusted in the trust store of that folder.
Given(
  "pi runs with the scripted model and its agent folder at this project's .pi folder, trusting the project",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], agentFolder: "this project's .pi folder" });
    const { agentDir, projectDir } = this.tokens;
    assert.strictEqual(agentDir, path.join(projectDir, ".pi"));
    assert.deepStrictEqual(JSON.parse(await readFile(path.join(agentDir, "trust.json"), "utf8")), {
      [await realpath(projectDir)]: true,
    });
  },
);

// D-PG10-17: the profile Pi starts with `false` saved for the project in Pi's
// trust store, which is what Pi's "Do not trust" option saves. A saved `false`
// wins even in a folder that holds none of Pi's trust-requiring resources.
Given(
  'pi runs with the scripted model in a project the user marked "do not trust"',
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], trust: "refused" });
    const { agentDir, projectDir } = this.tokens;
    assert.deepStrictEqual(JSON.parse(await readFile(path.join(agentDir, "trust.json"), "utf8")), {
      [await realpath(projectDir)]: false,
    });
  },
);

Given(
  "the scripted model plays these steps:",
  async function (this: ScenarioWorld, table: DataTable) {
    const rows = table.raw().map((cells) => cells.map((cell) => expandTokens(cell, this.tokens)));
    const steps = parseScriptTable(rows);
    const harness = this.profileHarness();
    await writeModelScript(harness, steps);
    assert.deepStrictEqual(await readModelScript(harness), steps);
  },
);

// One row per message of every call of the last turn, system messages aside,
// in call order: each call repeats the conversation so far.
When(
  "the user switches the model to {string} and waits for {int} hook run(s)",
  async function (this: ScenarioWorld, model: string, count: number) {
    const start = await readTurnStart(this.pi, this.profileHarness());
    await this.switchModel(model);
    await keepSwitchTurn(this, "set_model", start, count);
  },
);

When(
  "the user cycles the model and waits for {int} hook run(s)",
  async function (this: ScenarioWorld, count: number) {
    const start = await readTurnStart(this.pi, this.profileHarness());
    await this.cycleModel();
    await keepSwitchTurn(this, "cycle_model", start, count);
  },
);

// The new Pi keeps the model it restored for the session, and the step waits
// for the hook runs, because nothing in Pi waits for a resume's
// PostModelSwitch run (D-RG3-04).
When(
  "the user starts pi again, continues the last session on its model, and waits for {int} hook run(s)",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, count: number) {
    const lengths = await readLogLengths(this.profileHarness());
    const report = await this.restartPi("continue-session-keeping-model");
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
    const logs = await waitForSwitchRuns(this, lengths, count);
    const records = this.pi.recordsSince(0);
    assert.deepStrictEqual(
      records.filter((record) => record.type === "extension_error"),
      [],
    );
    this.recordTurn({ prompt: "restart", disposition: "handled", records, logs });
  },
);

When(
  "the user types {string} in pi's terminal and waits for {int} hook run(s)",
  async function (this: ScenarioWorld, line: string, count: number) {
    await keepTerminalSwitchTurn(this, `${line}\r`, count);
  },
);

When(
  "the user types {string} in pi's terminal, confirms {string} and waits for {int} hook run(s)",
  { timeout: SWITCH_HOOK_RUNS_TIMEOUT_MS * 2 + 5000 },
  async function (this: ScenarioWorld, line: string, question: string, count: number) {
    await keepTerminalSwitchTurn(this, `${line}\r`, count, question);
  },
);

When(
  "the user presses ctrl+p in pi's terminal and waits for {int} hook run(s)",
  async function (this: ScenarioWorld, count: number) {
    await keepTerminalSwitchTurn(this, CTRL_P, count);
  },
);

// The turn starts before the switch, so it holds any hook run the switch
// started beside the prompt's.
When(
  "the user switches the model to {string} and prompts {string}",
  async function (this: ScenarioWorld, model: string, text: string) {
    const harness = this.profileHarness();
    const start = await readTurnStart(this.pi, harness);
    await this.switchModel(model);
    const prompt = expandTokens(text, this.tokens);
    this.recordTurn(await runPromptTurn(this.pi, harness, prompt, start));
  },
);

// FMRUN-03: the turn starts before the prompt, so it holds every call of the
// run, before and after `act`. The marker's removal is registered before the
// prompt, so it ends the tool's wait loop whatever fails.
async function promptAndActWhileToolRuns(
  world: ScenarioWorld,
  text: string,
  marker: string,
  act: () => Promise<void>,
): Promise<void> {
  const markerFile = path.join(world.tokens.projectDir, marker);
  world.onRelease(() => rm(markerFile, { force: true }));
  const harness = world.profileHarness();
  const start = await readTurnStart(world.pi, harness);
  const prompt = expandTokens(text, world.tokens);
  await promptUntilToolMarker(world.pi, prompt, markerFile);
  await act();
  await rm(markerFile, { force: true });
  world.recordTurn(
    await finishPromptTurn(world.pi, harness, prompt, "started", start, world.expectedTurnFaults),
  );
}

When(
  "the user prompts {string} and switches the model to {string} once the running tool has created {string}",
  async function (this: ScenarioWorld, text: string, model: string, marker: string) {
    await promptAndActWhileToolRuns(this, text, marker, () => this.switchModel(model));
  },
);

// D-RG7-05: the switch's hook runs finish before the tool's marker goes, so
// the run's own switches cannot be taken for them.
When(
  "the user prompts {string}, switches the model to {string} once the running tool has created {string}, and waits for {int} hook run(s)",
  async function (this: ScenarioWorld, text: string, model: string, marker: string, count: number) {
    await promptAndActWhileToolRuns(this, text, marker, async () => {
      const lengths = await readLogLengths(this.profileHarness());
      await this.switchModel(model);
      await waitForSwitchRuns(this, lengths, count);
    });
  },
);

// D-RG7-04: two picks during the run, so the last one can be the model that
// the run already switched to, which Pi reports only as a switch from another
// model.
When(
  "the user prompts {string} and switches the model to {string}, then to {string}, once the running tool has created {string}",
  async function (
    this: ScenarioWorld,
    text: string,
    first: string,
    second: string,
    marker: string,
  ) {
    await promptAndActWhileToolRuns(this, text, marker, async () => {
      await this.switchModel(first);
      await this.switchModel(second);
    });
  },
);

When(
  "the user prompts {string} and sets the thinking level {string} once the running tool has created {string}",
  async function (this: ScenarioWorld, text: string, level: string, marker: string) {
    await promptAndActWhileToolRuns(this, text, marker, async () => {
      const set = await this.pi.request({ type: "set_thinking_level", level });
      assert.strictEqual(set.response.success, true, JSON.stringify(set.response));
    });
  },
);

async function promptAndSteerWhileToolRuns(
  world: ScenarioWorld,
  text: string,
  steerText: string,
  marker: string,
  disposition: string,
): Promise<void> {
  async function steer(): Promise<void> {
    const steered = await world.pi.request({
      type: "prompt",
      message: expandTokens(steerText, world.tokens),
      streamingBehavior: "steer",
    });
    assert.strictEqual(
      promptDisposition(steered.response),
      disposition,
      JSON.stringify(steered.response),
    );
  }

  await promptAndActWhileToolRuns(world, text, marker, steer);
}

// D-RG5-01: the steer is queued while the tool still runs, so it joins the
// run instead of starting one, however slow the machine is.
When(
  "the user prompts {string} and steers with {string} once the running tool has created {string}",
  async function (this: ScenarioWorld, text: string, steerText: string, marker: string) {
    await promptAndSteerWhileToolRuns(this, text, steerText, marker, "queued");
  },
);

// D-RG8-01: Pi runs the `input` handlers before it queues a line typed during
// a run, so a refused line is handled at once and joins nothing.
When(
  "the user prompts {string} and types {string} once the running tool has created {string}, which pi handles at once",
  async function (this: ScenarioWorld, text: string, typed: string, marker: string) {
    await promptAndSteerWhileToolRuns(this, text, typed, marker, "handled");
  },
);

Then("the model receives the user image before the plugin image", function (this: ScenarioWorld) {
  const call = numberedModelCall(this.requireTurn().logs, 1);
  assert.partialDeepStrictEqual(call.messages, [
    {
      role: "user",
      content: [
        {
          type: "image",
          mimeType: "image/png",
          data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/5ncLrgAAAABJRU5ErkJggg==",
        },
        {
          type: "image",
          mimeType: "image/png",
          data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQI12P4z8DwHwAFAAH/cpxSZwAAAABJRU5ErkJggg==",
        },
      ],
    },
  ]);
});

Then("the model receives these calls:", function (this: ScenarioWorld, table: DataTable) {
  const rows = callMessageRows(modelCallsOf(this.requireTurn().logs)).map(([call, role, text]) => [
    call,
    role,
    projectCallText(text, this.tokens),
  ]);
  assert.deepStrictEqual([["call", "role", "text"], ...rows], table.raw());
  this.markTurnCompared();
});

// No call of the last turn, a child's call included, holds a user message
// whose text contains `text`. A table cannot state an absence.
Then(
  "no model call holds a user message containing {string}",
  function (this: ScenarioWorld, text: string) {
    const holding = callMessageRows(modelCallsOf(this.requireTurn().logs)).filter(
      ([, role, shown]) => role === "user" && shown.includes(text),
    );
    assert.deepStrictEqual(holding, []);
  },
);

// One row per message of one call of the last turn, system messages aside,
// numbered from 1 as the calls step numbers them. A scenario about one call
// of a long turn, such as the call after a compaction, states that call
// whole, while the script bounds the turn's calls.
Then(
  "the model call {int} receives these messages:",
  function (this: ScenarioWorld, number: number, table: DataTable) {
    const call = numberedModelCall(this.requireTurn().logs, number);
    const rows = callMessageRows([call]).map(([, role, text]) => [
      role,
      projectCallText(text, this.tokens),
    ]);
    assert.deepStrictEqual([["role", "text"], ...rows], table.raw());
    this.markTurnCompared();
  },
);

// D-RG5-03: a tool that one call of the last turn offered. A scenario that
// uses it also states that call's messages, so this step leaves the turn for
// that step to mark compared.
Then(
  "the model call {int} is offered the tool {string}",
  function (this: ScenarioWorld, number: number, name: string) {
    const { tools } = numberedModelCall(this.requireTurn().logs, number);
    const offered = tools.map((tool) => tool.name);
    assert.deepStrictEqual(
      offered.filter((offeredName) => offeredName === name),
      [name],
    );
  },
);

// D-RG5-03: the failed tool result that ends the last call of the last turn,
// without the name of the called tool. The builtin profile adds a
// `tool_search` call, and pi-mcp-adapter's proxy is called `mcp`, so the
// number of that call and the tool's name differ by profile. The text is a
// doc string, so a refusal of two lines is stated as it is. The
// fix-unicode-dashes hook rewrites an em dash in a feature file, so the step
// reads each one as the token `{em dash}` (D-RG6-06).
Then(
  "the last model call receives this failed tool result:",
  function (this: ScenarioWorld, text: string) {
    const [, role = "", shown = ""] =
      callMessageRows(modelCallsOf(this.requireTurn().logs).slice(-1)).at(-1) ?? [];
    const result = shown.slice(shown.indexOf(" ") + 1);
    assert.deepStrictEqual(
      [role, projectCallText(result, this.tokens).replaceAll(EM_DASH, "{em dash}")],
      ["tool result", `failed: ${text}`],
    );
    this.markTurnCompared();
  },
);

// FMRUN-01: one row per call of the last turn, numbered as the calls step
// numbers them, with the thinking level Pi sent the model for that call.
Then(
  "the model calls run at these thinking levels:",
  function (this: ScenarioWorld, table: DataTable) {
    const rows = modelCallsOf(this.requireTurn().logs).map(({ index, thinkingLevel }) => [
      String(index + 1),
      thinkingLevel,
    ]);
    assert.deepStrictEqual([["call", "thinking level"], ...rows], table.raw());
    this.markTurnCompared();
  },
);

// FMRUN-05: one row per call of the last turn, numbered as the calls step
// numbers them, with the `provider/id` of the model that Pi called.
Then("the model calls run on these models:", function (this: ScenarioWorld, table: DataTable) {
  const rows = modelCallsOf(this.requireTurn().logs).map(({ index, model }) => [
    String(index + 1),
    model,
  ]);
  assert.deepStrictEqual([["call", "model"], ...rows], table.raw());
  this.markTurnCompared();
});

// FMRUN-05: the `provider/id` of the model Pi holds, as the user sees it in
// Pi's footer.
Then("pi's model is {string}", async function (this: ScenarioWorld, model: string) {
  const { response } = await this.pi.request({ type: "get_state" });
  const held = (
    response.data as { readonly model?: { readonly provider: string; readonly id: string } }
  ).model;
  assert.deepStrictEqual(
    {
      success: response.success,
      model: held === undefined ? undefined : `${held.provider}/${held.id}`,
    },
    { success: true, model },
  );
});

// Every model that Pi offers in `/model` and cycles through, in its order.
Then("pi offers these models:", async function (this: ScenarioWorld, table: DataTable) {
  const { response } = await this.pi.request({ type: "get_available_models" });
  assert.strictEqual(response.success, true, JSON.stringify(response));
  const { models } = response.data as {
    readonly models: readonly { readonly provider: string; readonly id: string }[];
  };
  assert.deepStrictEqual(
    [["model"], ...models.map(({ provider, id }) => [`${provider}/${id}`])],
    table.raw(),
  );
});

Then("pi's thinking level is {string}", async function (this: ScenarioWorld, level: string) {
  const { response } = await this.pi.request({ type: "get_state" });
  assert.deepStrictEqual(
    {
      success: response.success,
      thinkingLevel: (response.data as { readonly thinkingLevel?: string }).thinkingLevel,
    },
    { success: true, thinkingLevel: level },
  );
});
