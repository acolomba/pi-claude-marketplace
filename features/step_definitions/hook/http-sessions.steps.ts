/** @fileoverview Steps for HTTP hooks at shutdown and in pi-subagents children. */

import assert from "node:assert/strict";
import { channel } from "node:diagnostics_channel";
import { once } from "node:events";
import { IncomingMessage } from "node:http";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { type HookRun, HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { startHttpHookServer } from "../../lib/http-hook-server.ts";
import { startSession } from "../../lib/pi-commands.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { modelCallsOf } from "../../lib/scripted-model/script.ts";
import { isRunning, readLogLinesSince } from "../../lib/turn-records.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the http hook server accepts session events at {string}",
  async function (this: ScenarioWorld, path: string) {
    const server = await startHttpHookServer();
    this.onRelease(() => server.close());
    this.httpHookServer = server;
    server.arm(path, { status: 200, body: '{"decision":"block","reason":"stay"}' });
  },
);

Given(
  "the http hook server returns an error at {string}",
  function (this: ScenarioWorld, path: string) {
    assert.ok(this.httpHookServer);
    this.httpHookServer.arm(path, { status: 500, body: "" });
  },
);

Given(
  "the http hook server leaves the session request at {string} unanswered",
  function (this: ScenarioWorld, path: string) {
    assert.ok(this.httpHookServer);
    this.httpHookServer.arm(path, "hold");
  },
);

When("the user closes pi without another turn", async function (this: ScenarioWorld) {
  const pid = this.pi.pid;
  assert.ok(pid);
  assert.ok(this.pi.idle);
  await this.pi.stop();
  assert.strictEqual(isRunning(pid), false);
});

When(
  "the user starts a new pi session and the session hook connection closes",
  async function (this: ScenarioWorld) {
    assert.ok(this.httpHookServer);
    const port = Number(new URL(this.httpHookServer.origin).port);
    const closed: Promise<number>[] = [];
    // Watch only this server so a connection to another fixture cannot satisfy the check.
    const requests = channel("http.server.request.start");
    function watch(message: unknown) {
      if (typeof message !== "object" || message === null || !("request" in message)) {
        return;
      }

      const request = message.request;
      if (request instanceof IncomingMessage && request.socket.localPort === port) {
        const opened = performance.now();
        closed.push(once(request.socket, "close").then(() => performance.now() - opened));
      }
    }

    requests.subscribe(watch);
    try {
      const report = await startSession(this.pi);
      this.recordResults(report.payloads, "session");
      this.skills = report.skills;
      assert.strictEqual(closed.length, 1);
      // Leave room for a busy worker around the shared 1.5 second SessionEnd budget.
      const [duration] = await Promise.all(closed);
      assert.ok(duration !== undefined && duration < 5_000, `connection held for ${duration} ms`);
    } finally {
      requests.unsubscribe(watch);
    }
  },
);

Then(
  "the command reports {string} as {string} before the session ends with these results:",
  function (this: ScenarioWorld, id: string, status: string, table: DataTable) {
    const result = this.lastResult();
    assert.strictEqual(result.severity, "info");
    assert.ok(result.kind === "cascade" || result.kind === "plugin-info");
    const blocks =
      result.kind === "cascade"
        ? result.marketplaces
        : [
            {
              name: result.marketplaceName,
              scope: result.marketplaceScope,
              plugins: [result.plugin],
            },
          ];
    const rows = blocks.map((block) => {
      assert.strictEqual(block.scope, "project");
      assert.strictEqual(block.name, "tools");
      assert.deepStrictEqual(
        block.plugins.map((plugin) => [plugin.id, plugin.status]),
        [[id, status]],
      );
      return [
        result.kind,
        String(result.needsReload),
        "status" in block ? (block.status ?? "") : "",
      ];
    });
    assert.deepStrictEqual([["kind", "needs reload", "marketplace status"], ...rows], table.raw());
    this.markRowsCompared();
  },
);

Then(
  "the session end command records only {string}",
  async function (this: ScenarioWorld, reason: string) {
    const logs = await readLogLinesSince(this.profileHarness(), new Map());
    // The command recorder owns this log and writes a HookRun per invocation.
    const runs = logs.get(HOOK_RUNS_LOG) as readonly HookRun[] | undefined;
    assert.ok(runs);
    const session = runs[0]?.stdin.session_id;
    assert.strictEqual(typeof session, "string");
    const payload = {
      session_id: session,
      transcript_path: "",
      cwd: this.tokens.projectDir,
      hook_event_name: "SessionEnd",
      reason,
    };
    assert.deepStrictEqual(
      runs.map((run) => [run.arguments, run.stdin]),
      [[["record"], payload]],
    );
    assert.ok(this.httpHookServer);
    for (const request of this.httpHookServer.requests) {
      assert.deepStrictEqual(request.json, payload);
    }
  },
);

Then("the http hook server receives no session requests", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  assert.deepStrictEqual(this.httpHookServer.requests, []);
});

Then(
  "the child's http hook server has received these requests:",
  async function (this: ScenarioWorld, table: DataTable) {
    const server = this.httpHookServer;
    assert.ok(server);
    const { response } = await this.pi.request({ type: "get_state" });
    assert.strictEqual(response.success, true);
    const state = response.data;
    assert.ok(typeof state === "object" && state !== null && "sessionId" in state);
    const session = state.sessionId;
    assert.ok(typeof session === "string" && session.length > 0);
    const tool = modelCallsOf(this.requireTurn().logs).at(-1)?.messages.at(-1);
    assert.ok(typeof tool === "object" && tool !== null && "toolCallId" in tool);
    const toolId = tool.toolCallId;
    assert.ok(typeof toolId === "string" && toolId.length > 0);

    const rows = server.requests.map(({ method, path, headers, bytes }) => {
      assert.deepStrictEqual(headers["content-length"], [String(bytes.length)]);
      const fields = { ...headers, "content-length": ["{body bytes}"] };
      const body = projectTokens("text", bytes.toString("utf8"), this.tokens)
        .replaceAll(session, "{session id}")
        .replaceAll(toolId, "{tool use 1}");
      return [
        method,
        path,
        JSON.stringify(fields).replaceAll(new URL(server.origin).host, "{http hook host}"),
        body,
      ];
    });
    assert.deepStrictEqual([["method", "path and query", "headers", "body"], ...rows], table.raw());
  },
);
