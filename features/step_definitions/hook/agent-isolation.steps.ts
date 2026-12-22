/** @fileoverview Evidence and child requests for isolated agent checks. */

import assert from "node:assert/strict";
import { mkdir, realpath, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { envelopeFields, pluginRowRecords } from "../../lib/result-rows.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { projectSessionFile } from "../../lib/saved-sessions.ts";
import {
  writeAgentScript,
  writeHookModelScript,
  readAgentActivity,
  callMessageRows,
  readHookModelCalls,
} from "../../lib/scripted-model/script.ts";
import { harnessDirectory } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

Given(
  "the isolated check has separate evidence beside the project",
  async function (this: ScenarioWorld) {
    const sibling = path.join(this.tokens.projectDir, "..", "proof.txt");
    await writeFile(sibling, "sibling", { flag: "wx" });
    this.onRelease(() => unlink(sibling));
    assert.strictEqual(await readFile(sibling, "utf8"), "sibling");
  },
);

Given(
  "the isolated background child logs hook decisions",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const variables = { PI_CLAUDE_MARKETPLACE_DEBUG: "1" };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      subagentChild: true,
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

Given(
  "the isolated session arms both checks before a {string} load",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, trust: string) {
    assert.ok(trust === "trusted" || trust === "refused");
    const harness = harnessDirectory(this.tokens.home);
    await mkdir(harness, { recursive: true });
    await writeAgentScript(harness, "faux/faux-1", "offline", [
      { tool: "structured_output", arguments: { value: { ok: true } } },
    ]);
    await writeHookModelScript(harness, "faux/claude-haiku-5-5", [{ reply: '{"ok":true}' }]);
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      session: "saved",
      models: ["claude-opus-4-6", "claude-haiku-5-5"],
      ...(trust === "refused" ? { trust } : {}),
    });
    const { agentDir, projectDir } = this.tokens;
    const file = await readFile(path.join(agentDir, "trust.json"), "utf8");
    assert.deepStrictEqual(JSON.parse(file), { [await realpath(projectDir)]: trust === "trusted" });
    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
  },
);

Then(
  "the isolated check offers {string} with these inspection results:",
  function (this: ScenarioWorld, tools: string, table: DataTable) {
    const { bus, calls } = readAgentActivity(this.profileHarness());
    const [child] = calls;
    assert.ok(child);
    assert.match(child.tag, /^pcm-hook-[0-9a-f-]{36}$/u);
    const [registration, request, ...events] = bus;
    assert.deepStrictEqual(registration, {
      event: "register",
      agent: child.tag,
      tools: ["read", "grep", "find", "ls"].filter((tool) => tools.split(",").includes(tool)),
    });
    assert.ok(request);
    const { requestId, ownerRunId, nodeId, ...launch } = request;
    assert.ok(requestId && ownerRunId && nodeId);
    assert.deepStrictEqual(launch, {
      event: "request",
      agent: child.tag,
      key: "isolation",
      model: "faux/faux-1",
      structured: true,
    });
    assert.deepStrictEqual(
      events
        .filter((event) => event.event !== "update")
        .map((event) => [event.event, event.status]),
      [
        ["started", undefined],
        ["response", "completed"],
      ],
    );
    for (const event of events) {
      assert.deepStrictEqual(
        [event.requestId, event.ownerRunId, event.nodeId],
        [requestId, ownerRunId, nodeId],
      );
    }

    const rows = calls.map((call, index) => {
      assert.deepStrictEqual(
        [
          call.tag,
          call.key,
          call.model,
          call.index,
          call.overflow,
          call.wrapped,
          [...call.tools].sort().join(","),
        ],
        [child.tag, "isolation", "faux/faux-1", index, false, true, tools],
      );
      const [[role, text] = [], ...history] = call.messages;
      assert.strictEqual(role, "user");
      assert.ok(text);
      assert.strictEqual(
        projectTokens("text", text, this.tokens)
          .replace(/"session_id":"[0-9a-f-]{36}"/u, '"session_id":"{session id}"')
          .replace(/"tool_use_id":"tool:[^"]+"/u, '"tool_use_id":"{tool use 1}"'),
        'task [[isolation]] {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ok"},"tool_use_id":"{tool use 1}"}',
      );
      assert.deepStrictEqual(
        history.map(([speaker]) => speaker),
        index === 0 ? [] : ["assistant", "tool result"],
      );
      assert.strictEqual(call.fresh, true);
      return [String(index + 1), call.inspection?.at(-1) ?? ""];
    });
    assert.deepStrictEqual([["call", "result"], ...rows], table.raw());
  },
);

Then("the isolated background child reports one skipped check", function (this: ScenarioWorld) {
  assert.deepStrictEqual(
    this.pi.stderrText.split("\n").filter((line) => line.startsWith("[hooks] agent: ")),
    ["[hooks] agent: skipped check in a background child"],
  );
});

Then("the isolated observer sees only the original text fork", function (this: ScenarioWorld) {
  const { bus, calls } = readAgentActivity(this.profileHarness());
  const request = bus[1];
  assert.ok(request?.requestId && request.ownerRunId);
  const ids = {
    requestId: request.requestId,
    ownerRunId: request.ownerRunId,
    nodeId: `fork-${request.requestId}`,
  };
  const agent = `Explore-fork-${request.requestId.slice(0, 8)}`;
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(bus, [
    { event: "register", agent, tools: ["read", "grep", "find", "ls", "bash"] },
    { event: "request", agent, ...ids, structured: false },
    { event: "started", ...ids },
    { event: "response", ...ids, status: "completed" },
  ]);
});

Then("the isolated foreign tool receives no delegation", function (this: ScenarioWorld) {
  const { bus, calls } = readAgentActivity(this.profileHarness());
  assert.deepStrictEqual(calls, []);
  const [registration] = bus;
  assert.ok(registration?.agent);
  assert.match(registration.agent, /^pcm-hook-[0-9a-f-]{36}$/u);
  assert.deepStrictEqual(bus, [
    { event: "register", agent: registration.agent, tools: ["read", "grep", "find", "ls"] },
  ]);
});

Then(
  "the isolated operation reports {string} for {string} with reload {string}",
  function (this: ScenarioWorld, status: string, id: string, reload: string) {
    const result = this.lastResult();
    const fields = Object.fromEntries(envelopeFields(result, this.tokens));
    const shared = { severity: "info", "needs reload": reload };
    const marketplace = { "marketplace name": "tools", "marketplace scope": "project" };
    if (status === "details") {
      assert.deepStrictEqual(fields, {
        ...shared,
        ...marketplace,
        kind: "plugin-info",
        "marketplace details autoupdate": "false",
        "plugin components resolved": "true",
        "plugin components skills": "demo-skill",
        "plugin id": id,
        "plugin name": "demo",
        "plugin reasons": "",
        "plugin scope": "project",
        "plugin status": "installed",
        "plugin version": "1.0.0",
      });
    } else {
      const tally =
        status === "installed"
          ? {
              "tally label": "Plugin list",
              "tally failures": "0",
              "tally warnings": "0",
              "tally success count": "1",
            }
          : {};
      assert.deepStrictEqual(fields, { ...shared, ...tally, kind: "cascade" });
      assert.deepStrictEqual(
        pluginRowRecords(result, this.tokens).map((record) => Object.fromEntries(record)),
        [
          {
            ...marketplace,
            id,
            name: "demo",
            scope: "project",
            reasons: "",
            ...(status === "removed"
              ? { status: "uninstalled", "marketplace status": "removed" }
              : { status, version: "1.0.0" }),
          },
        ],
      );
      this.markRowsCompared();
    }

    this.markResultsCompared();
  },
);

Then(
  "the isolated check received one live prompt {string}",
  async function (this: ScenarioWorld, prompt: string) {
    const { bus, calls } = readAgentActivity(this.profileHarness());
    const [child] = calls;
    assert.ok(child);
    assert.match(child.tag, /^pcm-hook-[0-9a-f-]{36}$/u);
    const text = child.messages[0]?.[1];
    assert.ok(text);
    assert.ok(text.startsWith("task [[offline]] "));
    const event: unknown = JSON.parse(text.slice("task [[offline]] ".length));
    assert.ok(
      event && typeof event === "object" && "session_id" in event && "transcript_path" in event,
    );
    assert.strictEqual(typeof event.session_id, "string");
    assert.strictEqual(
      projectSessionFile(event.transcript_path, event.session_id, this.tokens),
      "{session file}",
    );
    assert.deepStrictEqual(event, {
      session_id: event.session_id,
      transcript_path: event.transcript_path,
      cwd: this.tokens.projectDir,
      hook_event_name: "UserPromptSubmit",
      prompt,
    });
    const checks = await readHookModelCalls(this.profileHarness());
    assert.deepStrictEqual(callMessageRows(checks), [
      ["1", "user", `Review ${JSON.stringify(event)}`],
    ]);
    assert.deepStrictEqual(calls, [
      {
        tag: child.tag,
        key: "offline",
        model: "faux/faux-1",
        wrapped: true,
        overflow: false,
        index: 0,
        tools: ["read", "grep", "find", "ls", "structured_output"],
        messages: [["user", text]],
      },
    ]);
    assert.deepStrictEqual(
      bus.filter((row) => row.event !== "update").map((row) => row.event),
      ["register", "request", "started", "response"],
    );
    assert.deepStrictEqual(
      bus.slice(0, 2).map((row) => row.agent),
      [child.tag, child.tag],
    );
    assert.strictEqual(bus.at(-1)?.status, "completed");
  },
);
