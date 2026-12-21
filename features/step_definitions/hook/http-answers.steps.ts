/** @fileoverview Scripted HTTP hook answers and the context they leave on disk. */

import assert from "node:assert/strict";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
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
  "the http hook server answers at {string} with status {int} and {string} containing {string}",
  function (
    this: ScenarioWorld,
    endpoint: string,
    status: number,
    contentType: string,
    body: string,
  ) {
    assert.ok(this.httpHookServer);
    this.httpHookServer.arm(endpoint, {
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

Given(
  "the published plugin {string} of the marketplace {string} has these http hooks with credentials in the url:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    assert.ok(this.httpHookServer);
    const url = new URL(this.httpHookServer.origin);
    url.username = "key";
    url.password = "p%40ss";
    const hooks = parseRecordingHooks(table.raw(), url.href.slice(0, -1));
    await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the http hook server redirects with status {int} to a denial at {string}",
  function (this: ScenarioWorld, status: number, target: string) {
    const server = this.httpHookServer;
    assert.ok(server);
    server.arm(target, { status: 200, body: '{"decision":"block","reason":"redirect followed"}' });
    server.arm("/guard", { status, body: "", location: server.origin + target });
  },
);

Given("a file blocks the project hook output directory", async function (this: ScenarioWorld) {
  const shared = path.join(this.tokens.projectDir, ".pi/pi-claude-marketplace/data/_shared");
  await mkdir(shared, { recursive: true });
  await writeFile(path.join(shared, "hook-output"), "existing", { flag: "wx" });
});

Given("the http hook server drops the connection", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  this.httpHookServer.arm("/guard", "destroy");
});

Given("the http hook server refuses connections", async function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  await this.httpHookServer.close();
});

Given("the http hook server keeps the request open", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  this.httpHookServer.arm("/guard", "hold");
});

Given(
  "the http hook server blocks once with {string} and then answers with an empty success",
  function (this: ScenarioWorld, reason: string) {
    assert.ok(this.httpHookServer);
    this.httpHookServer.arm(
      "/guard",
      { status: 200, body: JSON.stringify({ decision: "block", reason }) },
      { status: 200, body: "" },
    );
  },
);

Then("pi closes the unanswered http request", async function (this: ScenarioWorld) {
  const request = this.httpHookServer?.requests[0];
  assert.ok(request?.closed, "no pending request reached the listener");
  await request.closed;
});

Then("the http hook server receives no requests", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  assert.deepStrictEqual(this.httpHookServer.requests, []);
});

Then(
  "the model receives these calls with the first {int} characters of the http context:",
  function (this: ScenarioWorld, count: number, table: DataTable) {
    const head = largeContext().slice(0, count);
    const rows = callMessageRows(modelCallsOf(this.requireTurn().logs)).map(
      ([call, role, text]) => [
        call,
        role,
        text.replace(head, `{first ${count} characters}`).replace("\u2014", "{em dash}"),
      ],
    );
    assert.deepStrictEqual([["call", "role", "text"], ...rows], table.raw());
    this.markTurnCompared();
  },
);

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
