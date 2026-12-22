/** @fileoverview Evidence and child requests for isolated agent checks. */

import assert from "node:assert/strict";
import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { readAgentActivity } from "../../lib/scripted-model/script.ts";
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
