/** @fileoverview Scripted HTTP hook answers and the context they leave on disk. */

import assert from "node:assert/strict";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { startHttpHookServer } from "../../lib/http-hook-server.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { callMessageRows, modelCallsOf } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function largeContext(): string {
  return "0123456789abcdef".repeat((12 * 1024 * 1024) / 16);
}

Given("the http hook server listens for requests", async function (this: ScenarioWorld) {
  const server = await startHttpHookServer();
  this.onRelease(() => server.close());
  this.httpHookServer = server;
  this.recordErrorMessage("{http hook host}", new URL(server.origin).host);
});

Given(
  "the http hook server answers with status {int} and {string} containing {string}",
  function (this: ScenarioWorld, status: number, contentType: string, body: string) {
    assert.ok(this.httpHookServer);
    this.httpHookServer.arm("/guard", {
      status,
      contentType,
      body: body === "{blank}" ? " \t\n " : body,
    });
  },
);

Given("the http hook server answers with 12 mib of context", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  this.httpHookServer.arm("/guard", {
    status: 200,
    body: JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: largeContext() },
    }),
  });
});

Then(
  "the model receives these calls with the first 2000 characters of the complete saved http context:",
  async function (this: ScenarioWorld, table: DataTable) {
    const messages = callMessageRows(modelCallsOf(this.requireTurn().logs));
    const text = messages.at(-1)?.[2] ?? "";
    const file = /Full output saved to: ([^\n]+)/u.exec(text)?.[1];
    assert.ok(file, "missing saved context");
    const directory = path.join(
      this.tokens.projectDir,
      ".pi/pi-claude-marketplace/data/_shared/hook-output",
    );
    assert.strictEqual(path.dirname(await realpath(file)), directory);
    const context = largeContext();
    assert.ok((await readFile(file)).equals(Buffer.from(context)), "saved HTTP context differs");
    const rows = messages.map(([call, role, message]) => [
      call,
      role,
      projectTokens("text", message, this.tokens)
        .replace(/hook-[\da-f-]{36}-additionalContext/u, "hook-{uuid}-additionalContext")
        .replace(context.slice(0, 2000), "{preview}"),
    ]);
    assert.deepStrictEqual([["call", "role", "text"], ...rows], table.raw());
    this.markTurnCompared();
  },
);
