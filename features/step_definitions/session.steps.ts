/**
 * @fileoverview Steps that start a new Pi session or reload Pi, and check the
 * skills the session offers and the results it reports.
 *
 * A result can claim an install that never reached disk. These steps look where
 * the user looks: the `/skill:` commands of the next session. A new session
 * also reports its own payloads, such as its reconcile report. They become the
 * last results, so the row steps compare them and a scenario fails when their
 * rows go uncompared. A reload's payloads become the last results the same way.
 * Pi's own `/reload` runs only in the terminal, so an RPC scenario reloads
 * through `/claude:plugin reload`. A new session can also be set up, so a
 * scenario shows that what it set up survives the session, and a setup session
 * can be one that warns. A session in another project runs in a project
 * directory of its own, so it shows what the user scope alone offers. A plain
 * message is sent in the current session, and the results that follow it, such
 * as a background update's notice, become the last results the same way. A
 * prompt to a profile Pi runs a model turn, and every record and stand-in log
 * line the turn produced becomes the last model turn (HAR-03). A Pi in the
 * terminal with the scripted model can reload before its turn, which Pi offers
 * only in the terminal, and the stand-in log lines of that turn become the last
 * model turn the same way. The user can also type a shell line in the terminal
 * before that turn, and the turn then holds what the line caused (D-RG16-01).
 * A profile Pi also lists the slash commands it offers through its registry
 * probe, and the listing stays on the world for the step that compares it
 * (HAR-04). A profile Pi can also die while the tool of a
 * prompt runs, and start again on the session it left (FMRUN-03): the dying
 * step waits for a marker file that the running tool creates, kills Pi, and
 * removes the marker, which ends the tool's wait loop. A new session can start
 * the same way while the tool of a prompt runs.
 */

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { readCustomEntries, reloadSession, sendMessage, startSession } from "../lib/pi-commands.ts";
import { readRegistrySnapshot, REGISTRY_PROBE_COMMAND } from "../lib/pi-registry-probe/snapshot.ts";
import { resultsTable } from "../lib/result-rows.ts";
import { expandTokens, projectTokens } from "../lib/run-tokens.ts";
import { promptUntilToolMarker } from "../lib/running-tool-marker.ts";
import { latestSessionFile, sessionsFolder } from "../lib/saved-sessions.ts";
import { readTurnStart, runPromptTurn } from "../lib/scripted-model/rpc-turn.ts";
import { lastScriptReply, sendTerminalTurn } from "../lib/scripted-model/terminal-turn.ts";
import { readLogLengths } from "../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../support/world.ts";

import type { NotificationPayload, SessionReport } from "../lib/pi-commands.ts";
import type { PiTuiSession } from "../lib/pi-tui.ts";
import type { ScenarioWorld } from "../support/world.ts";

// A scripted turn in the terminal makes no request; it renders its last reply
// well within this.
const TERMINAL_TURN_TIMEOUT_MS = 30_000;

// The reload step starts a terminal Pi (its readiness wait is a minute),
// reloads it (up to 20 seconds), and waits for the turn.
const TERMINAL_RELOAD_STEP_TIMEOUT_MS = 120_000;

// A shell line runs one short command and shows its output well within this.
const SHELL_LINE_TIMEOUT_MS = 20_000;

// The shell line step waits for the line, then for the turn.
const SHELL_LINE_STEP_TIMEOUT_MS = SHELL_LINE_TIMEOUT_MS + TERMINAL_TURN_TIMEOUT_MS + 10_000;

// The part of Pi's RPC state that names the file of the current session.
interface SessionState {
  readonly sessionFile?: string;
}

// A session's payloads become the last results, as a command's do.
function keepSession(world: ScenarioWorld, report: SessionReport): void {
  world.recordResults(report.payloads, "session");
  world.skills = report.skills;
}

// A setup load, like a setup command, must report nothing but info.
function assertAllInfo(payloads: readonly NotificationPayload[]): void {
  assert.deepStrictEqual(
    payloads.filter((payload) => payload.severity !== "info"),
    [],
  );
}

// startSession asserts that the session started; the setup keeps nothing on
// the world.
Given("the user has started a new pi session", async function (this: ScenarioWorld) {
  assertAllInfo((await startSession(this.pi)).payloads);
});

// The reload steps send `/claude:plugin reload`. The command appends one
// `reload-started` payload first, and reloadSession checks it and drops it.
// So these steps keep only the payloads of the reloaded runtime's load. A
// `usage-error` refusal fails them.
Given("the user has reloaded pi", async function (this: ScenarioWorld) {
  assertAllInfo((await reloadSession(this.pi)).payloads);
});

// Prompts `text` and returns the marker file once the running tool has
// created `marker`. The marker's removal is registered before the prompt, so
// it ends the tool's wait loop whatever fails.
async function promptUntilRunningTool(
  world: ScenarioWorld,
  text: string,
  marker: string,
): Promise<string> {
  const markerFile = path.join(world.tokens.projectDir, marker);
  world.onRelease(() => rm(markerFile, { force: true }));
  await promptUntilToolMarker(world.pi, expandTokens(text, world.tokens), markerFile);
  return markerFile;
}

// FMRUN-03: Pi dies as a killed process does, with no end of the run.
Given(
  "pi's process has died during the run of the prompt {string}, once its tool created {string}",
  async function (this: ScenarioWorld, text: string, marker: string) {
    const markerFile = await promptUntilRunningTool(this, text, marker);
    await this.crashPi();
    await rm(markerFile, { force: true });
  },
);

// A new session is not a reload. It runs the SessionEnd hooks and then the
// SessionStart hooks with the source `clear`, empties the conversation, and
// gets a new session id. It creates a session runtime, for which Pi decides
// project trust, and loads with the reason `startup`. A scenario starts a new
// session only to test one of these, and reloads Pi otherwise.
When("the user starts a new pi session", async function (this: ScenarioWorld) {
  keepSession(this, await startSession(this.pi));
});

// FMRUN-03: Pi's new_session aborts the run and waits for it to settle before
// it replaces the session, so the step starts the new session while the tool
// still runs and needs no wait of its own.
When(
  "the user prompts {string} and starts a new pi session once the running tool has created {string}",
  async function (this: ScenarioWorld, text: string, marker: string) {
    const markerFile = await promptUntilRunningTool(this, text, marker);
    keepSession(this, await startSession(this.pi));
    await rm(markerFile, { force: true });
  },
);

When("the user reloads pi", async function (this: ScenarioWorld) {
  keepSession(this, await reloadSession(this.pi));
});

When("the user starts a new pi session in another project", async function (this: ScenarioWorld) {
  keepSession(this, await this.startSessionInAnotherProject());
});

// `--continue` opens the newest file of the sessions folder, so the step
// reads that file before the restart and checks that Pi is in it after. The
// restart's report holds the payloads of the dead Pi's session too, so the
// step keeps none of them.
async function continueAfterCrash(
  world: ScenarioWorld,
  restart: "continue-after-crash" | "continue-after-crash-keeping-model",
): Promise<void> {
  const continued = await latestSessionFile(sessionsFolder(world.tokens));
  await world.restartPi(restart);
  const { response } = await world.pi.request({ type: "get_state" });
  assert.deepStrictEqual(
    { success: response.success, sessionFile: (response.data as SessionState).sessionFile },
    { success: true, sessionFile: continued },
  );
}

When(
  "the user starts pi again after the crash and continues the last session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await continueAfterCrash(this, "continue-after-crash");
  },
);

// D-RG7-04: the harness selects no model after the start, so Pi keeps the
// model it restored for the session, as a user's Pi does.
When(
  "the user starts pi again after the crash and continues the last session on its model",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await continueAfterCrash(this, "continue-after-crash-keeping-model");
  },
);

// D-PL8-02 / D-PL8-10: the results that follow a plain message are session
// results, so the world fails a scenario whose fields or rows go uncompared.
When("the user sends the message {string}", async function (this: ScenarioWorld, message: string) {
  this.recordResults(await sendMessage(this.pi, message), "session");
});

// D-RG5-02: the session holds no custom entry of `customType`, such as the
// run settings entry of a start that changed no level. A table cannot state
// an absence.
Then(
  "the session holds no entry of the type {string}",
  async function (this: ScenarioWorld, customType: string) {
    const entries = await readCustomEntries(this.pi);
    assert.deepStrictEqual(
      entries.filter((entry) => entry.customType === customType),
      [],
    );
  },
);

// HAR-03: the turn keeps every record and log line from the prompt on.
async function promptTurn(
  world: ScenarioWorld,
  prompt: string,
  expectedAbort = false,
): Promise<void> {
  const harness = world.profileHarness();
  const start = await readTurnStart(world.pi, harness);
  world.recordTurn(await runPromptTurn(world.pi, harness, prompt, start, undefined, expectedAbort));
}

When(
  "the user prompts {string} with a png image",
  async function (this: ScenarioWorld, text: string) {
    const harness = this.profileHarness();
    const start = await readTurnStart(this.pi, harness);
    const data =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/5ncLrgAAAABJRU5ErkJggg==";
    this.recordTurn(
      await runPromptTurn(this.pi, harness, text, start, [
        { type: "image", data, mimeType: "image/png" },
      ]),
    );
  },
);

When("the user prompts {string}", async function (this: ScenarioWorld, text: string) {
  await promptTurn(this, expandTokens(text, this.tokens));
});

When(
  "the user prompts {string} and a hook stops the run",
  async function (this: ScenarioWorld, text: string) {
    await promptTurn(this, expandTokens(text, this.tokens), /* expectedAbort= */ true);
  },
);

// The text goes to pi as written, so it can hold a reference in braces, which
// `expandTokens` refuses as an unknown token.
When("the user prompts this text:", async function (this: ScenarioWorld, text: string) {
  await promptTurn(this, text);
});

// Runs `act` in the terminal Pi and then prompts `text`. The turn starts before
// `act`, so it keeps every stand-in log line that `act` caused.
async function actThenPromptInTerminal(
  world: ScenarioWorld,
  tui: PiTuiSession,
  act: () => Promise<void>,
  text: string,
): Promise<void> {
  const harness = world.profileHarness();
  const reply = await lastScriptReply(harness);
  const lengths = await readLogLengths(harness);
  await act();
  const prompt = expandTokens(text, world.tokens);
  const logs = await sendTerminalTurn(tui, prompt, {
    harness,
    lengths,
    reply,
    timeoutMs: TERMINAL_TURN_TIMEOUT_MS,
  });
  world.recordTurn({ prompt, disposition: "interactive", records: [], logs });
}

// Pi offers `/reload` only in the terminal, so the step reloads the terminal
// Pi the scenario started, which a step started with the scripted model, or
// else starts one with the scripted model beside the profile Pi, in the same
// sandbox, where it plays the profile Pi's script (D-CF2-05). Pi reports the
// reload done only after the new extensions' session handlers ran, and the
// turn keeps every stand-in log line from the reload on.
When(
  "the user reloads pi in the terminal and then prompts {string}",
  { timeout: TERMINAL_RELOAD_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, text: string): Promise<void> {
    const tui = this.startedTuiSession() ?? (await this.startTuiSession("scripted"));
    await actThenPromptInTerminal(this, tui, () => tui.reload(), text);
  },
);

// D-RG16-01: a hook run prints nothing to the terminal, so only a turn that
// starts before the shell line can show that none ran. The prompt therefore
// belongs to this step.
When(
  "the user types the shell line {string} in pi's terminal, which shows {string}, and then prompts {string}",
  { timeout: SHELL_LINE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, shown: string, text: string): Promise<void> {
    const tui = this.requireTuiSession();
    const typeShellLine = async (): Promise<void> => {
      tui.sendLine(expandTokens(line, this.tokens));
      // Pi shows `Running...` until the shell command ends.
      await tui.waitForScreen(
        (rows) =>
          rows.some((row) => row.trim() === shown) &&
          !rows.some((row) => row.includes("Running...")),
        SHELL_LINE_TIMEOUT_MS,
        `the shell line's output ${shown}`,
      );
    };

    await actThenPromptInTerminal(this, tui, typeShellLine, text);
  },
);

// HAR-04: the registry probe of the profile Pi reports every tool and slash
// command Pi offers. Pi runs the probe's command to completion before it
// answers, so its report is among the request's entries.
When("the user lists the slash commands pi offers", async function (this: ScenarioWorld) {
  this.profileHarness();
  const exchange = await this.pi.request({ type: "prompt", message: `/${REGISTRY_PROBE_COMMAND}` });
  assert.deepStrictEqual(
    {
      response: exchange.response.data,
      extensionErrors: exchange.extensionErrors,
      dialogs: exchange.dialogs,
    },
    { response: { disposition: "handled" }, extensionErrors: [], dialogs: [] },
  );
  this.registrySnapshot = readRegistrySnapshot(exchange.entries);
});

// D-PL8-02: an RPC session never arms the background update, so nothing
// follows its first message.
Then("the session reports no results", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.resultsOf("session"), []);
});

Then("the session offers these skills:", function (this: ScenarioWorld, table: DataTable) {
  const rows = this.sessionSkills().map((skill) => [skill.command, skill.description]);
  assert.deepStrictEqual([["command", "description"], ...rows], table.raw());
});

Then("the session offers no skills", function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.sessionSkills(), []);
});

// Every slash command of the listing that Pi built from a prompt template, in
// Pi's order. An empty description cell is a command with no description.
Then(
  "pi offers these slash commands from prompt templates:",
  function (this: ScenarioWorld, table: DataTable) {
    const snapshot = this.registrySnapshot;
    if (snapshot === undefined) {
      assert.fail("no step listed the slash commands pi offers");
    }

    const rows = snapshot.commands
      .filter((command) => command.source === "prompt")
      .map((command) => [
        projectTokens("command", `/${command.name}`, this.tokens),
        projectTokens("description", command.description ?? "", this.tokens),
      ]);
    assert.deepStrictEqual([["command", "description"], ...rows], table.raw());
  },
);

// D-02 for a new session or a reload: one row per payload, in session order.
// A new session, like a reload, reports one load, so it reports a lasting
// reconcile failure once.
Then("the session reports these results:", function (this: ScenarioWorld, table: DataTable) {
  const [stated = []] = table.raw();
  assert.deepStrictEqual(resultsTable(stated, this.resultsOf("session"), this.tokens), table.raw());
  this.markNoticesCompared();
  this.markResultsCompared();
});
