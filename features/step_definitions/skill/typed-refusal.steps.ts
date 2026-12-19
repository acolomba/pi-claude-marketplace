/**
 * @fileoverview Steps about the refusal of a typed skill or command that the
 * user may not type: the turn that calls no model and posts the refusal
 * message under the typed line (FMRUN-07, D-RG8-01).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { Then } from "@cucumber/cucumber";
import { Type } from "typebox";
import { Compile } from "typebox/compile";

import { modelCallsOf } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// Every custom message that a turn ends, whatever its custom type.
const CUSTOM_MESSAGE_RECORD = Compile(
  Type.Object({
    type: Type.Literal("message_end"),
    message: Type.Object({
      role: Type.Literal("custom"),
      customType: Type.String(),
      content: Type.Optional(Type.Unknown()),
      details: Type.Optional(Type.Unknown()),
    }),
  }),
);

// Every entry of this extension's notices that a turn appends.
const PLUGIN_NOTICE_RECORD = Compile(
  Type.Object({
    type: Type.Literal("entry_appended"),
    entry: Type.Object({
      type: Type.Literal("custom"),
      customType: Type.Literal("claude-plugin"),
      data: Type.Unknown(),
    }),
  }),
);

// D-RG8-01: the turn of a refused line calls no model, posts one message, the
// refusal, and appends no notice; a fork result, a hook's message, a model
// warning, or a usage error in the turn fails the step.
Then(
  "the turn calls no model and posts one refusal message with this content:",
  function (this: ScenarioWorld, content: string) {
    const turn = this.requireTurn();
    const messages = turn.records.flatMap((record) =>
      CUSTOM_MESSAGE_RECORD.Check(record)
        ? [
            {
              customType: record.message.customType,
              content: record.message.content,
              details: record.message.details,
            },
          ]
        : [],
    );
    const notices = turn.records.flatMap((record) =>
      PLUGIN_NOTICE_RECORD.Check(record) ? [record.entry.data] : [],
    );
    assert.deepStrictEqual(
      { calls: modelCallsOf(turn.logs).length, messages, notices },
      {
        calls: 0,
        messages: [{ customType: "claude-typed-refusal", content, details: { status: "refused" } }],
        notices: [],
      },
    );
    this.markTurnCompared();
  },
);

// D-RG8-01: a refused line runs no `!` command of the body, which the project
// directory shows.
Then(
  "the project has no file {string} after the refusal",
  async function (this: ScenarioWorld, name: string) {
    await assert.rejects(readFile(path.join(this.tokens.projectDir, name)), { code: "ENOENT" });
  },
);
