/** @fileoverview Arming and checking a prompt hook's own scripted model. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { projectTokens } from "../../lib/run-tokens.ts";
import { sessionFileWithPrompt, sessionsFolder } from "../../lib/saved-sessions.ts";
import {
  callMessageRows,
  parseScriptTable,
  readHookModelCalls,
  readModelCalls,
  writeHookModelScript,
} from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the prompt hook model {string} plays these steps:",
  async function (this: ScenarioWorld, model: string, table: DataTable) {
    const harness = this.profileHarness();
    await writeHookModelScript(harness, model, parseScriptTable(table.raw()));
    assert.deepStrictEqual(await readHookModelCalls(harness), []);
  },
);

Then("the prompt hook models receive no calls", async function (this: ScenarioWorld) {
  assert.deepStrictEqual(await readHookModelCalls(this.profileHarness()), []);
});

// In the model-switch control Pi sends its ordinary session prompt and tools.
// Its model section names the selected model. The rest must match exactly.
Then(
  "the prompt hook models receive these calls:",
  async function (this: ScenarioWorld, table: DataTable) {
    const harness = this.profileHarness();
    const [session] = await readModelCalls(harness);
    const calls = await readHookModelCalls(harness);
    const ids = new Map<string, string>();
    const rows = calls.flatMap((call) => {
      const tools =
        call.tools.length > 0 && isDeepStrictEqual(call.tools, session?.tools)
          ? "{session tools}"
          : JSON.stringify(call.tools);
      const switched = session?.systemPrompt.replace(
        "model Faux Model (id: faux-1, provider: faux)",
        `model ${call.model.slice("faux/".length)} (provider: faux)`,
      );
      const system =
        call.systemPrompt !== "" && call.systemPrompt === switched
          ? "{session prompt}"
          : call.systemPrompt;
      const fields = [
        call.model,
        String(call.index),
        String(call.overflow),
        call.thinkingLevel,
        tools,
      ];
      return [
        [...fields, "system", system],
        ...callMessageRows([call]).map(([, role, text]) => {
          const projected = projectTokens("text", text, this.tokens)
            .replaceAll(/"session_id":"[0-9a-f-]{36}"/gu, '"session_id":"{session id}"')
            .replaceAll(/"tool_use_id":"(tool:[^"]+)"/gu, (_match: string, id: string) => {
              const token = ids.get(id) ?? `{tool use ${ids.size + 1}}`;
              ids.set(id, token);
              return `"tool_use_id":"${token}"`;
            });
          return [...fields, role, projected];
        }),
      ];
    });
    assert.deepStrictEqual(
      [["model", "index", "overflow", "thinking", "tools", "role", "text"], ...rows],
      table.raw(),
    );
  },
);

Then("pi returns these model replies:", function (this: ScenarioWorld, table: DataTable) {
  const replies = this.requireTurn().records.flatMap((record) => {
    const message = record.message;
    if (
      record.type !== "message_end" ||
      typeof message !== "object" ||
      message === null ||
      !("role" in message) ||
      message.role !== "assistant"
    ) {
      return [];
    }

    assert.ok("content" in message && Array.isArray(message.content));
    return message.content.map((part: unknown) => {
      assert.ok(
        typeof part === "object" &&
          part !== null &&
          "type" in part &&
          part.type === "text" &&
          "text" in part,
      );
      return [part.text];
    });
  });
  assert.deepStrictEqual([["reply"], ...replies], table.raw());
  this.markTurnCompared();
});

Then(
  "the saved session and evaluator calls have these fields:",
  async function (this: ScenarioWorld, table: DataTable) {
    const turn = this.requireTurn();
    const file = await sessionFileWithPrompt(sessionsFolder(this.tokens), turn.prompt);
    const session = await readFile(file, "utf8");
    assert.doesNotMatch(session, /private-policy|private-answer/u);
    const messages = [];
    const roles = [];
    const charges = [];
    for (const line of session.trimEnd().split("\n")) {
      const entry: unknown = JSON.parse(line);
      assert.ok(entry && typeof entry === "object" && "type" in entry);
      if (entry.type === "message") {
        assert.ok("message" in entry);
        const message = entry.message;
        assert.ok(message && typeof message === "object" && "role" in message);
        messages.push(message);
        roles.push(message.role);
      } else if (entry.type === "usage") {
        const fields = Object.entries(entry).filter(
          ([name]) => !["type", "id", "parentId", "timestamp"].includes(name),
        );
        charges.push(Object.fromEntries(fields));
      }
    }

    const ended = turn.records.filter((record) => record.type === "message_end");
    assert.deepStrictEqual(
      messages,
      ended.map((record) => record.message),
    );
    const calls = await readHookModelCalls(this.profileHarness());
    assert.deepStrictEqual(
      [
        ["message roles", JSON.stringify(roles)],
        [
          "evaluator calls",
          JSON.stringify(calls.map(({ model, index, overflow }) => [model, index, overflow])),
        ],
        ["usage entries", JSON.stringify(charges)],
      ],
      table.raw(),
    );
  },
);
