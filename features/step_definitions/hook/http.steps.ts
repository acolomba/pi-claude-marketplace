/** @fileoverview Steps for an HTTP hook's replies, declarations and request history. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
import { projectHookText } from "../../lib/hook-session-tokens.ts";
import { startHttpHookServer } from "../../lib/http-hook-server.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { projectSessionFile } from "../../lib/saved-sessions.ts";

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

function requestRows(world: ScenarioWorld): string[][] {
  const server = world.httpHookServer;
  assert.ok(server, "no step started the http hook server");
  const tools = new Map<string, string>();
  let session: string | undefined;
  const rows = server.requests.map(({ method, path, headers, bytes, json }) => {
    assert.deepStrictEqual(headers["content-length"], [String(bytes.length)]);
    const projectedHeaders = { ...headers, "content-length": ["{body bytes}"] };
    let text = projectHookText(bytes.toString("utf8"));
    if (
      typeof json === "object" &&
      json !== null &&
      "transcript_path" in json &&
      "session_id" in json
    ) {
      const file = projectSessionFile(json.transcript_path, json.session_id, world.tokens);
      if (file !== json.transcript_path) {
        text = text.replace(JSON.stringify(json.transcript_path), JSON.stringify(file));
      }
    }

    const body = projectTokens("text", text, world.tokens)
      .replace(/"duration_ms":\d+(?=\}$)/u, '"duration_ms":{milliseconds}')
      .replace(/"session_id":"([0-9a-f-]{36})"/u, (field: string, id: string) => {
        session ??= id;
        return id === session ? '"session_id":"{session id}"' : field;
      })
      .replace(/"tool_use_id":"(tool:[^"]+)"/u, (_field: string, id: string) => {
        if (!tools.has(id)) {
          tools.set(id, `{tool use ${tools.size + 1}}`);
        }

        return `"tool_use_id":"${tools.get(id)}"`;
      });
    return [
      method,
      path,
      JSON.stringify(projectedHeaders).replaceAll(new URL(server.origin).host, "{http hook host}"),
      body,
    ];
  });
  return [["method", "path and query", "headers", "body"], ...rows];
}

Then(
  "the http hook server has received these requests:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(requestRows(this), table.raw());
  },
);

Then(
  "the http hook server has received these requests in any order:",
  function (this: ScenarioWorld, table: DataTable) {
    const [header, ...requests] = requestRows(this);
    const [expectedHeader, ...expected] = table.raw();
    function compare(left: string[], right: string[]) {
      return JSON.stringify(left).localeCompare(JSON.stringify(right));
    }

    assert.deepStrictEqual(
      [header, ...requests.sort(compare)],
      [expectedHeader, ...expected.sort(compare)],
    );
  },
);
