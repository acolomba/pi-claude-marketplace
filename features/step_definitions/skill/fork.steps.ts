/**
 * @fileoverview Steps about a typed skill that forks: typing it in a one-shot
 * Pi in json mode that loads pi-subagents, the fork result message that
 * output holds, the diagnostic a turn reports when the fork runs in the
 * session instead, and a file that a fork's child did not write (FMRUN-04,
 * D-RG6-02, D-RG6-04).
 *
 * The one-shot Pi shares the sandbox HOME with the profile Pi, so its model
 * calls land in the profile Pi's harness directory, and the step keeps them
 * with every record Pi printed as the last turn.
 *
 * A real fork runs through `features/lib/real-subagent-child.ts`, in a
 * fixture of the driver's own, with the installed pi-subagents, which
 * launches a real background child of the fork. The step keeps the hook
 * runs, the project's files, the fork result messages, and pi-subagents'
 * completion notices as the last turn. The launch message names the async id
 * of the run that the notice names, which reads as `{async id}`.
 *
 * A stand-in for pi-subagents' launches answers a fork with no child, so a
 * scenario can hold a background run open; its log records the extension
 * bindings and the task of each background launch.
 *
 * The task of a fork is compared as the child gets it, with no run token
 * expanded, because `{previous}` in a task is text (D-PO2-02).
 *
 * In Pi's terminal, a typed fork waits while its child's tool runs. The steps
 * press Escape in each form that a terminal can send for the key.
 */

import assert from "node:assert/strict";
import { realpath, rm } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";
import { Type } from "typebox";
import { Compile } from "typebox/compile";

import { resolveCompanion } from "../../lib/companions.ts";
import { claudePluginPayloads } from "../../lib/pi-commands.ts";
import { runOneShotPi } from "../../lib/pi-one-shot.ts";
import { FIXTURE_TIMEOUT_MS, runRealFork } from "../../lib/real-subagent-child.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";
import { awaitMarker } from "../../lib/running-tool-marker.ts";
import { modelCallsOf } from "../../lib/scripted-model/script.ts";
import {
  SUBAGENT_LAUNCH_STAND_IN_EXTENSION,
  SUBAGENT_LAUNCH_STAND_IN_LOG,
} from "../../lib/subagent-launch-stand-in.ts";
import { SUBAGENT_UNREADABLE_ANSWER_EXTENSION } from "../../lib/subagent-unreadable-answer-stand-in.ts";
import { readLogLengths, readLogLinesSince } from "../../lib/turn-records.ts";
import { projectSubagentNotice } from "../../lib/upstream/subagents.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { HookRun } from "../../lib/hook-recorder.ts";
import type { RpcRecord } from "../../lib/pi-process.ts";
import type { RealForkObservation } from "../../lib/real-subagent-child.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// Starting Pi takes a few seconds and the child's turn a fraction of that.
const JSON_MODE_STEP_TIMEOUT_MS = 30_000;
const JSON_MODE_RUN_MS = 25_000;

// A terminal turn reaches its tool, or shows the end of a stopped run, in a
// few seconds. The running tool lasts 60 seconds, so a text that shows within
// this time never comes from a tool that ended on its own.
const TERMINAL_TEXT_MS = 15_000;
const TERMINAL_STEP_TIMEOUT_MS = 30_000;

const FORK_RESULT_RECORD = Compile(
  Type.Object({
    type: Type.Literal("message_end"),
    message: Type.Object({
      role: Type.Literal("custom"),
      customType: Type.Literal("claude-fork-result"),
      content: Type.String(),
    }),
  }),
);

const CUSTOM_ENTRY_RECORD = Compile(
  Type.Object({
    type: Type.Literal("entry_appended"),
    entry: Type.Object({
      type: Type.Literal("custom"),
      customType: Type.Optional(Type.String()),
      data: Type.Optional(Type.Unknown()),
    }),
  }),
);

// The turn log of a real fork's observation.
const REAL_FORK_LOG = "real-fork";

function parsedRecords(stdout: string): RpcRecord[] {
  return stdout
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as RpcRecord);
}

When(
  "the user types {string} in pi's json mode with pi-subagents",
  { timeout: JSON_MODE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string) {
    const launch = await this.oneShotPiLaunch();
    const subagents = await resolveCompanion("pi-subagents");
    const harness = this.profileHarness();
    const before = await readLogLengths(harness);
    const output = await runOneShotPi(
      { ...launch, extensions: [...launch.extensions, subagents.entry] },
      "json",
      expandTokens(line, this.tokens),
      (release) => {
        this.onRelease(release);
      },
      JSON_MODE_RUN_MS,
    );
    assert.strictEqual(output.exitCode, 0, output.stderr);
    const logs = await readLogLinesSince(harness, before);
    const records = parsedRecords(output.stdout);
    this.recordTurn({ prompt: line, disposition: "handled", records, logs });
  },
);

// D-PO2-02: the plugin of a run of a real fork declares this option, and the
// user saved this value for it, letter for letter.
Given(
  "the plugin of the real children has the option {string} with this saved value:",
  function (this: ScenarioWorld, key: string, value: string) {
    this.realChildSavedOption = { key, value };
  },
);

// D-RG6-02: the fixture's plugin holds the skill `name` with the skill file
// `text`, and the user types `line` in its main Pi; the fork's child calls
// bash with `command`, then answers `Done.`.
When(
  "the user types {string} in a real main pi session whose plugin, with a stub mcp server, holds the skill {string} that forks to a child calling bash with {string}:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, name: string, command: string, text: string) {
    const { git, environment } = await this.oneShotPiLaunch();
    const observed = await runRealFork({
      mcpProfile: this.mcpProfile,
      piPath: git.PATH,
      compileCache: await realpath(path.join(environment.TMPDIR, "jiti")),
      extraHooks: this.realChildExtraHooks,
      ...(this.realChildSavedOption === undefined
        ? {}
        : { savedOption: this.realChildSavedOption }),
      register: (release) => {
        this.onRelease(release);
      },
      forkSkills: [{ name, text, calls: [{ tool: "bash", arguments: { command } }] }],
      typed: line,
    });
    this.recordTurn({
      prompt: line,
      disposition: "handled",
      records: [],
      logs: new Map([[REAL_FORK_LOG, [observed]]]),
    });
  },
);

// D-RG6-02: no companion loads, and the stand-in answers each registration,
// background launch, and delegation in pi-subagents' place.
Given(
  "pi runs with the scripted model and a stand-in for pi-subagents' launches",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [SUBAGENT_LAUNCH_STAND_IN_EXTENSION],
    });
  },
);

// FMRUN-04: no companion loads, and the stand-in answers a delegation with a
// status that no release of this extension knows.
Given(
  "pi runs with the scripted model and a stand-in for pi-subagents that answers a delegation unreadably",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [SUBAGENT_UNREADABLE_ANSWER_EXTENSION],
    });
  },
);

// D-RG7-06: as above, with one model of the scripted model's own that a
// fork's definition can name.
Given(
  "pi runs with the scripted model, the extra model {string}, and a stand-in for pi-subagents' launches",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string) {
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [SUBAGENT_LAUNCH_STAND_IN_EXTENSION],
      models: [model],
    });
  },
);

Given("pi's terminal loads pi-subagents", async function (this: ScenarioWorld) {
  const { entry } = await resolveCompanion("pi-subagents");
  this.addTuiExtension(entry);
});

// The marker's removal is a release first, so a failed step leaves no marker
// for the next scenario.
When(
  "the user types {string} in pi's terminal and its running tool creates {string}",
  { timeout: TERMINAL_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, marker: string) {
    const file = path.join(this.tokens.projectDir, marker);
    this.onRelease(() => rm(file, { force: true }));
    this.requireTuiSession().sendLine(line);
    await awaitMarker(file);
  },
);

When(
  "the user presses escape, which pi's terminal sends as {string}",
  function (this: ScenarioWorld, sequence: string) {
    this.requireTuiSession().typeText(sequence.replace("ESC", "\u001b"));
  },
);

Then(
  "pi's terminal comes to show {string}",
  { timeout: TERMINAL_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, text: string) {
    await this.requireTuiSession().waitForScreen(
      (lines) => lines.join("\n").includes(text),
      TERMINAL_TEXT_MS,
      `pi's terminal to show ${text}`,
    );
  },
);

// D-RG6-02: the turn of a typed fork calls no model and posts one message.
Then(
  "the turn calls no model and posts one fork result message with this content:",
  function (this: ScenarioWorld, content: string) {
    const turn = this.requireTurn();
    const contents = turn.records.flatMap((record) =>
      FORK_RESULT_RECORD.Check(record) ? [record.message.content] : [],
    );
    assert.deepStrictEqual(
      { calls: modelCallsOf(turn.logs).length, contents },
      { calls: 0, contents: [content] },
    );
    this.markTurnCompared();
  },
);

// D-RG6-04: the extension bindings of each background launch of the turn,
// in launch order, as the stand-in received them.
Then(
  "the stand-in received one background launch with these extension bindings:",
  function (this: ScenarioWorld, bindings: string) {
    const launches = (this.requireTurn().logs.get(SUBAGENT_LAUNCH_STAND_IN_LOG) ?? []) as readonly {
      readonly extensionBindings: unknown;
    }[];
    assert.deepStrictEqual(
      launches.map(({ extensionBindings }) => extensionBindings),
      [JSON.parse(bindings) as unknown],
    );
  },
);

// D-PO2-02: the whole task of the one background launch of the turn, as the
// stand-in received it.
Then(
  "the stand-in received one background launch with this task:",
  function (this: ScenarioWorld, task: string) {
    const launches = (this.requireTurn().logs.get(SUBAGENT_LAUNCH_STAND_IN_LOG) ?? []) as readonly {
      readonly task: unknown;
    }[];
    assert.deepStrictEqual(
      launches.map((launch) => launch.task),
      [task],
    );
  },
);

// D-RG7-06: the model that the registered definition of each background
// launch of the turn names, as the stand-in received it.
Then(
  "the stand-in received one background launch on the model {string}",
  function (this: ScenarioWorld, model: string) {
    const launches = (this.requireTurn().logs.get(SUBAGENT_LAUNCH_STAND_IN_LOG) ?? []) as readonly {
      readonly model?: unknown;
    }[];
    assert.deepStrictEqual(
      launches.map((launch) => launch.model),
      [model],
    );
  },
);

Then(
  "the json output holds one fork result message with this content:",
  function (this: ScenarioWorld, content: string) {
    const contents = this.requireTurn().records.flatMap((record) =>
      FORK_RESULT_RECORD.Check(record) ? [record.message.content] : [],
    );
    assert.deepStrictEqual(contents, [content]);
  },
);

// The turn's payloads are the claude-plugin entries Pi appended during it,
// each valid against the payload schema, so a turn that reported anything
// beside the one diagnostic fails here.
Then("the turn reports this warning diagnostic:", function (this: ScenarioWorld, table: DataTable) {
  const entries = this.requireTurn().records.flatMap((record) =>
    CUSTOM_ENTRY_RECORD.Check(record) ? [record.entry] : [],
  );
  const reported = claudePluginPayloads(entries).map((payload) =>
    payload.kind === "diagnostic"
      ? {
          kind: payload.kind,
          severity: payload.severity,
          header: projectTokens("header", payload.header, this.tokens),
          lines: payload.lines.map((text) => projectTokens("line", text, this.tokens)),
        }
      : { kind: payload.kind, severity: payload.severity },
  );
  const rows = table.raw();
  assert.deepStrictEqual(reported, [
    {
      kind: "diagnostic",
      severity: "warning",
      header: rows.find(([key]) => key === "header")?.[1],
      lines: rows.filter(([key]) => key === "line").map(([, text]) => text),
    },
  ]);
  assert.deepStrictEqual(
    rows.map(([key]) => key).filter((key) => key !== "header" && key !== "line"),
    [],
  );
  this.markTurnCompared();
});

// Every payload of the turn fails this step, whatever its kind, so a warning
// about the model of a start cannot pass unseen.
Then("the turn reports no diagnostic", function (this: ScenarioWorld) {
  const entries = this.requireTurn().records.flatMap((record) =>
    CUSTOM_ENTRY_RECORD.Check(record) ? [record.entry] : [],
  );
  assert.deepStrictEqual(claudePluginPayloads(entries), []);
  this.markTurnCompared();
});

function realFork(world: ScenarioWorld): RealForkObservation {
  const [observed] = (world.requireTurn().logs.get(REAL_FORK_LOG) ?? []) as RealForkObservation[];
  assert.ok(observed !== undefined, "no real fork ran in this scenario");
  return observed;
}

// HEVT-05 / HEVT-06: every hook run of the fork's child, those that name an
// agent, in the order the hooks appended them; no run of the main session
// names one.
Then(
  "the hooks of the real fork's child record these runs:",
  function (this: ScenarioWorld, table: DataTable) {
    const runs = realFork(this).hookRuns.filter((run: HookRun) =>
      Object.hasOwn(run.stdin, "agent_id"),
    );
    const cell = (value: unknown): string => (typeof value === "string" ? value : "");
    assert.deepStrictEqual(
      [
        ["event", "tool name", "agent type"],
        ...runs.map((run) => [run.event, cell(run.stdin.tool_name), cell(run.stdin.agent_type)]),
      ],
      table.raw(),
    );
    this.markTurnCompared();
  },
);

// D-RG6-04: a tool call that the fork's limits refuse in its child writes
// nothing, which the real fork's project shows.
Then(
  "the project of the real fork holds these files:",
  function (this: ScenarioWorld, table: DataTable) {
    const files = realFork(this).projectFiles;
    assert.deepStrictEqual([["name"], ...files.map((file) => [file])], table.raw());
  },
);

// D-PO2-02: each of these lines is a line of the task that the one fork's
// child sent the provider first, letter for letter.
Then(
  "the task of the real fork's child holds these lines:",
  function (this: ScenarioWorld, text: string) {
    const { forkTasks } = realFork(this);
    assert.strictEqual(forkTasks.length, 1, JSON.stringify(forkTasks));
    const taken = new Set(forkTasks[0]?.split("\n"));
    const lines = text.split("\n");
    assert.deepStrictEqual(
      lines.filter((line) => taken.has(line)),
      lines,
      `the task: ${JSON.stringify(forkTasks[0])}`,
    );
    this.markTurnCompared();
  },
);

// D-RG6-02: pi-subagents' completion notices that reached the main Pi,
// each reduced to the child's final text.
Then(
  "the main session receives one completion notice of pi-subagents with the child's text {string}",
  function (this: ScenarioWorld, text: string) {
    assert.deepStrictEqual(realFork(this).notices.map(projectSubagentNotice), [text]);
  },
);

// D-RG6-02: the messages the typed line posted, with the async id of the run
// that the one notice names read as `{async id}`.
Then(
  "the typed line of the real fork posts this message:",
  function (this: ScenarioWorld, content: string) {
    const { forkMessages, noticeRunIds } = realFork(this);
    assert.strictEqual(noticeRunIds.length, 1, JSON.stringify(noticeRunIds));
    const [runId = ""] = noticeRunIds;
    assert.deepStrictEqual(
      forkMessages.map((message) => message.replaceAll(runId, "{async id}")),
      [content],
    );
  },
);

// D-RG7-06: one row per distinct requester and model of the real fork's
// provider requests, sorted by requester, then by model.
Then(
  "the provider requests of the real fork name these models:",
  function (this: ScenarioWorld, table: DataTable) {
    const pairs = realFork(this).providerRequests.map(({ requester, model }) =>
      JSON.stringify([requester, String(model)]),
    );
    const rows = [...new Set(pairs)]
      .map((pair) => JSON.parse(pair) as [string, string])
      .sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y));
    assert.deepStrictEqual([["requester", "model"], ...rows], table.raw());
    this.markTurnCompared();
  },
);
