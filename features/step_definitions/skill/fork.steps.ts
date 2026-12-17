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
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Then, When } from "@cucumber/cucumber";
import { Type } from "typebox";
import { Compile } from "typebox/compile";

import { resolveCompanion } from "../../lib/companions.ts";
import { claudePluginPayloads } from "../../lib/pi-commands.ts";
import { runOneShotPi } from "../../lib/pi-one-shot.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";
import { readLogLengths, readLogLinesSince } from "../../lib/turn-records.ts";

import type { RpcRecord } from "../../lib/pi-process.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// Starting Pi takes a few seconds and the child's turn a fraction of that.
const JSON_MODE_STEP_TIMEOUT_MS = 30_000;
const JSON_MODE_RUN_MS = 25_000;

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

// D-RG6-04: a tool call that a fork's limits refuse in its child writes
// nothing, which the project directory shows.
Then(
  "the project has no file {string} after the fork",
  async function (this: ScenarioWorld, name: string) {
    await assert.rejects(readFile(path.join(this.tokens.projectDir, name)), { code: "ENOENT" });
  },
);
