/** @fileoverview Steps for an HTTP hook's replies, declarations and request history. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
import { startHttpHookServer } from "../../lib/http-hook-server.ts";
import { projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the http hook server denies tool calls at {string} with {string}",
  async function (this: ScenarioWorld, path: string, reason: string) {
    if (this.httpHookServer === undefined) {
      const server = await startHttpHookServer();
      this.onRelease(() => server.close());
      this.httpHookServer = server;
    }

    this.httpHookServer.arm(path, {
      status: 200,
      body: JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: reason,
        },
      }),
    });
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has these http hooks:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    assert.ok(this.httpHookServer, "no step started the http hook server");
    const hooks = parseRecordingHooks(table.raw(), this.httpHookServer.origin);
    await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Then(
  "the http hook server has received these requests:",
  function (this: ScenarioWorld, table: DataTable) {
    const server = this.httpHookServer;
    assert.ok(server, "no step started the http hook server");
    const rows = server.requests.map(({ method, path, headers, bytes }) => [
      method,
      path,
      JSON.stringify(headers).replaceAll(new URL(server.origin).host, "{http hook host}"),
      projectTokens("text", bytes.toString("utf8"), this.tokens),
    ]);
    assert.deepStrictEqual([["method", "path and query", "headers", "body"], ...rows], table.raw());
  },
);
