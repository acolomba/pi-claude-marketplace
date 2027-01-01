/**
 * @fileoverview Steps that run `/claude:plugin` commands in a headless Pi and
 * check the JSON results of the last `When` step: a command, a new session, or
 * a reload.
 * A command can also run in a one-shot Pi in json mode, whose results the
 * same steps read, in a one-shot Pi in print mode, whose exit code and output
 * two steps read, or in Pi in a real terminal, whose notice a step reads from
 * the terminal's current screen (D-BG-09). A command can also run while the
 * tool of a prompt that a profile Pi runs is working (RELOADCMD-D1).
 *
 * A user can also type into the editor of Pi's terminal and press Enter, Tab, or Escape, or paste over the line,
 * and two steps read the line left in the editor and the menu under it.
 *
 * A `Given` command is setup and must succeed, unless its text says it
 * failed, warned, or did not fail.
 * A `When` command is the action under test, and its result is kept on the
 * world for the `Then` steps.
 *
 * The `Then` steps compare the whole result. A field becomes lower-case words
 * (`needsReload` is `needs reload`), a nested object adds its own words
 * (`tally.success.count` is `tally success count`), and a list joins with
 * commas. A field the result leaves out is a field the table leaves out.
 *
 * Two steps read the debug log that the last command wrote, of a Pi the
 * scenario started with it on, and one reads that log since Pi started.
 *
 * A typed command may carry the run tokens, and result cells carry them too:
 * `{home}` for the sandbox HOME (D-03) and `{scenario time}` for a
 * `last updated at` inside the scenario's window (D-05).
 */

import assert from "node:assert/strict";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { namesLike, recordTable } from "../lib/field-rows.ts";
import { runCommandPayloads } from "../lib/pi-commands.ts";
import { runJsonModeCommand } from "../lib/pi-json-mode.ts";
import { runOneShotPi } from "../lib/pi-one-shot.ts";
import { promptDisposition } from "../lib/pi-rpc.ts";
import {
  envelopeFields,
  marketplaceRowRecords,
  pluginRowRecords,
  resultsRowRecords,
  resultsTable,
} from "../lib/result-rows.ts";
import { expandTokens, projectTokens } from "../lib/run-tokens.ts";

import type { NotificationPayload } from "../lib/pi-commands.ts";
import type { ScenarioWorld } from "../support/world.ts";

// A command against the loopback git host finishes in about a second; the
// deadline stays below the 30-second step timeout.
const TERMINAL_COMMAND_MS = 20_000;

// Starting Pi takes a few seconds and a command a fraction of that; the
// deadline stays below the 30-second step timeout, so a hung Pi fails with
// its stderr, and not as a bare step timeout.
const PRINT_MODE_MS = 25_000;

// Pi redraws within milliseconds of a keystroke or a notice.
const TERMINAL_QUIET_MS = 1_000;

/**
 * Returns the notice whose first row is `anchor` on `lines`, the screen with
 * its run tokens projected: the rows from the last row that reads `anchor`
 * down to the border row of Pi's editor, without the blank rows at the end
 * and without the indent Pi gives them all. A blank row inside the notice,
 * such as one between its blocks, stays, so the comparison sees the whole
 * notice and any other text Pi drew above its editor. Fails, with the
 * screen, when no row reads `anchor`.
 */
function terminalNotice(lines: readonly string[], anchor: string): string {
  const start = lines.map((line) => line.trim()).lastIndexOf(anchor.trim());
  if (start === -1) {
    assert.fail(`no notice starting ${JSON.stringify(anchor)} on the screen:\n${lines.join("\n")}`);
  }

  const border = lines.findIndex((line, index) => index > start && /^─+$/u.test(line.trim()));
  const below = lines.slice(start, border === -1 ? undefined : border);
  const rows = below.slice(0, below.map((row) => row.trim() !== "").lastIndexOf(true) + 1);
  const indent = Math.min(
    ...rows.filter((row) => row.trim() !== "").map((row) => row.length - row.trimStart().length),
  );
  return rows.map((row) => row.slice(indent)).join("\n");
}

/**
 * Returns the number of setup results. The assertion shows each result
 * whose severity falls outside `severities`.
 */
async function runSetup(
  world: ScenarioWorld,
  command: string,
  severities: readonly NotificationPayload["severity"][],
): Promise<number> {
  const payloads = await runCommandPayloads(world.pi, expandTokens(command, world.tokens));
  assert.deepStrictEqual(
    payloads.filter((payload) => !severities.includes(payload.severity)),
    [],
  );
  return payloads.length;
}

// Setup may emit any number of results, such as the two cascades of a first
// bootstrap, and every one must be info.
Given("the user has run {string}", async function (this: ScenarioWorld, command: string) {
  await runSetup(this, command, ["info"]);
});

Given(
  "the user has run {string} and received a successful result",
  async function (this: ScenarioWorld, command: string) {
    const count = await runSetup(this, command, ["info"]);
    assert.ok(count > 0, "the command reported no result");
  },
);

// A retry's first attempt: every result must be an error, so a first attempt
// that succeeds fails here.
Given(
  "the user has run {string}, which failed",
  async function (this: ScenarioWorld, command: string) {
    await runSetup(this, command, ["error"]);
  },
);

// Setup whose every result is a warning, such as an apply that holds a plugin
// down for its dependency's version.
Given(
  "the user has run {string}, which warned",
  async function (this: ScenarioWorld, command: string) {
    await runSetup(this, command, ["warning"]);
  },
);

// DUAL-01: setup whose severity depends on the active MCP implementation,
// such as the install of a plugin with MCP servers, which can warn under one
// profile and not under the other. Every result must be info or a warning.
Given(
  "the user has run {string}, which did not fail",
  async function (this: ScenarioWorld, command: string) {
    await runSetup(this, command, ["info", "warning"]);
  },
);

When("the user runs {string}", async function (this: ScenarioWorld, command: string) {
  this.recordResults(
    await runCommandPayloads(this.pi, expandTokens(command, this.tokens)),
    "command",
  );
});

// A value that the feature file could not hold as text.
When(
  "the user configures the option {string} of the plugin {string} with {string}, {int} times in a row",
  async function (this: ScenarioWorld, key: string, plugin: string, text: string, times: number) {
    const command = `/claude:plugin configure ${plugin} ${key}=${text.repeat(times)}`;
    this.recordResults(await runCommandPayloads(this.pi, command), "command");
  },
);

// D-BG-09: the same command in a one-shot Pi in json mode, whose results the
// same `Then` steps read as an rpc command's.
When(
  "the user runs {string} in pi's json mode",
  async function (this: ScenarioWorld, command: string) {
    const payloads = await runJsonModeCommand(
      await this.oneShotPiLaunch(),
      expandTokens(command, this.tokens),
      (release) => {
        this.onRelease(release);
      },
    );
    this.recordResults(payloads, "command");
  },
);

// MODE-04: the same command in a one-shot Pi in print mode. Pi gives the
// extension a notify that does nothing there, so the user sees only an error
// the command throws, which Pi prints on stderr, and Pi exits 0 either way: a
// documented Pi limitation (JDOC-02).
When(
  "the user runs {string} in pi's print mode",
  async function (this: ScenarioWorld, command: string) {
    this.printModeRun = await runOneShotPi(
      await this.oneShotPiLaunch(),
      "print",
      expandTokens(command, this.tokens),
      (release) => {
        this.onRelease(release);
      },
      PRINT_MODE_MS,
    );
  },
);

// Pi shows no sign that an extension command is running, so the step waits
// for the terminal to stay quiet after the command; the terminal result step
// waits for the notice itself before it reads it.
When(
  "the user runs {string} in pi's terminal",
  async function (this: ScenarioWorld, command: string) {
    const tui = await this.startTuiSession();
    const mark = tui.markOutput();
    tui.sendLine(expandTokens(command, this.tokens));
    if (command === "/claude:plugin reload") {
      // Pi can be quiet for longer than the pause below before the reload is
      // done, and the screen then still shows the warnings of the start.
      await tui.waitForReload(mark);
    }

    await tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS);
  },
);

// The keys a scenario presses, as pi-tui reads them.
const TERMINAL_KEYS: ReadonlyMap<string, string> = new Map([
  ["Enter", "\r"],
  ["Tab", "\t"],
  ["Right", "\u001b[C"],
  ["Escape", "\u001b"],
]);

// Pi looks up a line's completions after each keystroke, so the step presses
// the key once the terminal is quiet, when a menu for the line would be open.
When(
  "the user types {string} in pi's terminal and presses {string}",
  async function (this: ScenarioWorld, typed: string, key: string) {
    const keystroke = TERMINAL_KEYS.get(key);
    assert.ok(keystroke !== undefined, `no terminal key is named ${key}`);
    const tui = this.startedTuiSession() ?? (await this.startTuiSession());
    tui.typeText(expandTokens(typed, this.tokens));
    await tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS);
    tui.typeText(keystroke);
    await tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS);
  },
);

// Ctrl+U clears the line, and the markers make the text arrive as a paste,
// after which Pi looks up no completions.
When(
  "the user replaces the line with {string} by pasting in pi's terminal",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    tui.typeText(`\u0015\u001b[200~${text}\u001b[201~`);
    await tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS);
  },
);

When(
  "the user resizes pi's terminal to {int} columns and {int} rows",
  async function (this: ScenarioWorld, columns: number, rows: number) {
    await this.requireTuiSession().resize(columns, rows, { waitForRedraw: true });
  },
);

// A scripted turn starts its tool within a second, and the tool's `sleep 3`
// keeps the run active past the command. The deadline stays below the
// 30-second step timeout, so a run that never starts its tool or never
// settles fails here.
const COMMAND_DURING_RUN_MS = 20_000;

// RELOADCMD-D1: Pi runs an extension command at once, even while a run is
// active, so the command meets the running prompt. The step starts the prompt
// on the profile Pi, waits for its tool to start, runs the command and keeps
// its results, then waits for the run to settle, so every step of the model
// script is used.
When(
  "the user runs {string} while the tool of the prompt {string} runs",
  async function (this: ScenarioWorld, command: string, prompt: string): Promise<void> {
    this.profileHarness();
    const deadline = Date.now() + COMMAND_DURING_RUN_MS;
    const from = this.pi.recordCount();
    const { response } = await this.pi.request({
      type: "prompt",
      message: expandTokens(prompt, this.tokens),
    });
    assert.strictEqual(promptDisposition(response), "started", JSON.stringify(response));
    await this.pi.waitForRecord(
      from,
      (record) => record.type === "tool_execution_start",
      deadline - Date.now(),
    );
    this.recordResults(
      await runCommandPayloads(this.pi, expandTokens(command, this.tokens)),
      "command",
    );
    const settled = await this.pi.waitForRecord(
      from,
      (record) => record.type === "agent_settled",
      deadline - Date.now(),
    );
    assert.strictEqual(settled.aborted, false, JSON.stringify(settled));
  },
);

// Everything a one-shot Pi in print mode left: its exit code and both of its
// streams, with the run tokens projected.
function printModeOutput(world: ScenarioWorld): {
  exitCode: number | null;
  stdout: string;
  stderr: string;
} {
  const run = world.printModeRun;
  if (run === undefined) {
    assert.fail("no command ran in pi's print mode in this scenario");
  }

  return {
    exitCode: run.exitCode,
    stdout: projectTokens("text", run.stdout, world.tokens),
    stderr: projectTokens("text", run.stderr, world.tokens),
  };
}

Then(
  "pi's print mode exits with code {int} and prints nothing",
  function (this: ScenarioWorld, exitCode: number) {
    assert.deepStrictEqual(printModeOutput(this), { exitCode, stdout: "", stderr: "" });
  },
);

// Pi's print mode writes the model's reply and one newline on stdout.
Then(
  "pi's print mode exits with code {int} and prints the reply {string}",
  function (this: ScenarioWorld, exitCode: number, reply: string) {
    assert.deepStrictEqual(printModeOutput(this), {
      exitCode,
      stdout: `${reply}\n`,
      stderr: "",
    });
  },
);

function compareFields(world: ScenarioWorld, table: DataTable, read = (value?: string) => value) {
  const stated = table.raw().map(([name]) => String(name));
  const fields = envelopeFields(world.lastResult(), world.tokens);
  const names = namesLike(stated, new Set(fields.keys()));
  assert.deepStrictEqual(
    names.map((name) => [name, read(fields.get(name))]),
    table.raw(),
  );
  world.markResultsCompared();
}

Then("the result has these fields:", function (this: ScenarioWorld, table: DataTable) {
  compareFields(this, table);
});

// Each MCP implementation registers a server under a name of its own.
Then(
  "the result has these fields, apart from the registered server names:",
  function (this: ScenarioWorld, table: DataTable) {
    compareFields(this, table, (value) => value?.replaceAll(/"registeredName":"[^"]*",?/gu, ""));
  },
);

Then("the result lists these plugins:", function (this: ScenarioWorld, table: DataTable) {
  const [stated = []] = table.raw();
  const records = pluginRowRecords(this.lastResult(), this.tokens);
  assert.deepStrictEqual(recordTable(stated, records), table.raw());
  this.markRowsCompared();
});

Then("the result lists these marketplaces:", function (this: ScenarioWorld, table: DataTable) {
  const [stated = []] = table.raw();
  const records = marketplaceRowRecords(this.lastResult(), this.tokens);
  assert.deepStrictEqual(recordTable(stated, records), table.raw());
  this.markRowsCompared();
});

// A table cannot state an empty result: its columns come from the records,
// and an empty result has none.
Then("the result lists no marketplaces", function (this: ScenarioWorld) {
  const result = this.lastResult();
  if (result.kind !== "cascade") {
    assert.fail(`expected a cascade result, got ${JSON.stringify(result)}`);
  }

  assert.deepStrictEqual(result.marketplaces, []);
});

// D-02: one row per result of a command that emits several, in emission
// order, so the table pins their count, order, and kinds. Nothing is merged,
// deduplicated, or sorted: two identical results are two rows. A field one
// result lacks is an empty cell. A multi-result command with no cascade, such
// as `info <name>` over two scopes when one manifest is broken, has no row
// arrays, so this table alone compares it whole. The results of a new session
// or a reload have a step of their own.
Then("the command reports these results:", function (this: ScenarioWorld, table: DataTable) {
  const [stated = []] = table.raw();
  assert.deepStrictEqual(resultsTable(stated, this.resultsOf("command"), this.tokens), table.raw());
  this.markNoticesCompared();
  this.markResultsCompared();
});

Then("the command result contains no absolute sandbox path", function (this: ScenarioWorld) {
  const rendered = JSON.stringify(this.resultsOf("command"));
  for (const root of [this.tokens.home, this.tokens.projectDir, this.tokens.agentDir]) {
    assert.strictEqual(rendered.includes(root), false, `command result contains ${root}`);
  }
});

// AUTH-09: a secret, such as a token, appears in no field of any result of
// the command, the fields no table states included.
Then("no result of the command contains {string}", function (this: ScenarioWorld, secret: string) {
  const rendered = JSON.stringify(this.resultsOf("command"));
  assert.strictEqual(rendered.includes(secret), false, `a command result contains ${secret}`);
});

// A command's debug lines can reach Pi's stderr after its answer reached
// stdout, so a debug-log step reads the log once nothing new arrived for this
// long. The extension writes each line while the command runs, so the window
// only covers the two pipes being read in either order.
const DEBUG_LOG_QUIET_MS = 300;

// D-SG-35, SG-ERR-02: the extension's debug log of the last command is the
// stderr that a Pi this scenario started with the debug log on wrote after
// the last `When` began, which also holds Pi's own lines. The run's shared Pi
// never has the debug log on, so reading it would prove nothing.
async function lastCommandDebugLog(world: ScenarioWorld): Promise<string> {
  const window = world.debugLogWindow;
  if (!world.ownPiStarted || window === undefined) {
    assert.fail("the debug log is read only from a Pi this scenario started, after a When");
  }

  return (await world.pi.settledStderr(DEBUG_LOG_QUIET_MS)).slice(window);
}

// D-SG-33, D-SG-35: the step states every `[git]` line that the last command
// wrote to the debug log, in the order Pi wrote them, and no line of another
// tag. It reads Pi's stderr, not a result, so it leaves the results uncompared.
Then(
  "pi's debug log holds these git lines:",
  async function (this: ScenarioWorld, table: DataTable) {
    const lines = (await lastCommandDebugLog(this))
      .split("\n")
      .filter((line) => line.startsWith("[git] "))
      .map((line) => [projectTokens("text", line, this.tokens)]);
    assert.deepStrictEqual([["line"], ...lines], table.raw());
  },
);

// D-SG-35, SG-ERR-02: no line that the last command wrote to the debug log
// names the sandbox HOME, project, or Pi agent directory. The step first
// requires one `[git]` line, so it cannot pass over an empty log (D-07-03).
Then("pi's debug log holds no absolute sandbox path", async function (this: ScenarioWorld) {
  const log = await lastCommandDebugLog(this);
  const gitLines = log.split("\n").filter((line) => line.startsWith("[git] "));
  assert.notDeepStrictEqual(gitLines, [], "the debug log holds no [git] line");
  for (const root of [this.tokens.home, this.tokens.projectDir, this.tokens.agentDir]) {
    assert.strictEqual(log.includes(root), false, `the debug log contains ${root}`);
  }
});

// D-PO1-09, D-PO4-05: a saved or typed secret reaches no line of the debug log,
// those of the setup commands included. The step first requires one whole line
// that the extension wrote, so it cannot pass over an empty log. A failure names
// no line, because the line would show the secret.
Then(
  "everything pi wrote to its debug log since it started holds the line {string} and not {string}",
  async function (this: ScenarioWorld, line: string, secret: string) {
    assert.ok(this.ownPiStarted, "the debug log is read only from a Pi this scenario started");
    const log = await this.pi.settledStderr(DEBUG_LOG_QUIET_MS);
    assert.ok(log.split("\n").includes(line), `the debug log lacks the line ${line}`);
    assert.ok(!log.includes(secret), "the debug log holds the text");
  },
);

// The notice of the command the terminal ran, read from the current screen
// from its own first row down to Pi's editor. A redraw that replaced the
// notice shows its last value.
Then(
  "pi's terminal shows this result of the command:",
  async function (this: ScenarioWorld, expected: string) {
    const tui = this.requireTuiSession();
    const [anchor = ""] = expected.split("\n");
    const screen = (): string[] =>
      tui.screenLines().map((line) => projectTokens("", line, this.tokens));
    await tui.waitForScreen(
      () => {
        const lines = screen();
        return (
          lines.some((line) => line.trim() === anchor.trim()) &&
          terminalNotice(lines, anchor) === expected
        );
      },
      TERMINAL_COMMAND_MS,
      `the notice ${expected}`,
    );
    await tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS);
    assert.strictEqual(terminalNotice(screen(), anchor), expected);
  },
);

// The text of Pi's editor and the menu rows under it. The editor is the last
// frame on the screen: a border row, its text, and a border row. Each menu row
// starts with a marker column, and the first row under the menu names the
// project folder.
function terminalPrompt(world: ScenarioWorld): { text: string; menu: readonly string[] } {
  const lines = world.requireTuiSession().screenLines();
  const borders = lines.flatMap((line, index) => (/^─+$/u.test(line) ? [index] : []));
  const [top, bottom] = borders.slice(-2);
  assert.ok(
    top !== undefined && bottom !== undefined,
    `pi's terminal shows no editor:\n${lines.join("\n")}`,
  );
  const below = lines.slice(bottom + 1);
  const menuEnd = below.findIndex((line) => !/^(?:→| ) \S/u.test(line));
  assert.ok(menuEnd !== -1, `pi's terminal shows no row under the menu:\n${lines.join("\n")}`);
  return {
    text: lines
      .slice(top + 1, bottom)
      .join("\n")
      .trim(),
    menu: below.slice(0, menuEnd).map((line) => line.slice(2)),
  };
}

Then(
  "pi's terminal waits with {string} typed and no menu",
  function (this: ScenarioWorld, typed: string) {
    assert.deepStrictEqual(terminalPrompt(this), { text: typed, menu: [] });
  },
);

Then(
  "pi's terminal waits with {string} typed and a menu of these arguments:",
  function (this: ScenarioWorld, typed: string, table: DataTable) {
    const { text, menu } = terminalPrompt(this);
    assert.deepStrictEqual(
      { text, menu: [["argument"], ...menu.map((row) => [row])] },
      { text: typed, menu: table.raw() },
    );
  },
);

// D-02: the marketplace and plugin rows of every result, in emission order.
// Every result must have marketplace blocks, so no row goes unseen, or carry
// no row array at all: an MCP config notice, whose notices are envelope
// fields, or a kind such as `internal-error`. `the command reports these
// results:` compares those whole. A scenario that leaves a notice to this
// step alone fails when it ends.
Then(
  "the results list these marketplaces and plugins:",
  function (this: ScenarioWorld, table: DataTable) {
    const [stated = []] = table.raw();
    const records = resultsRowRecords(this.allResults(), this.tokens);
    assert.deepStrictEqual(recordTable(stated, records), table.raw());
    this.markRowsCompared();
  },
);
