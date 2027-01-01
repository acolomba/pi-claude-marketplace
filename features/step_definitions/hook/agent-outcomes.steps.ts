/** @fileoverview Checks the child's event input, private diagnostics and the parent's final Bash status. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { projectHookText } from "../../lib/hook-session-tokens.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { latestSessionFile, sessionsFolder } from "../../lib/saved-sessions.ts";
import {
  callMessageRows,
  modelCallsOf,
  readAgentActivity,
} from "../../lib/scripted-model/script.ts";
import { SUBAGENT_REGISTRATION_MUTE_EXTENSION } from "../../lib/subagent-registration-mute.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

Given(
  "pi saves the session with the scripted model and the agent hook companion",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: ["pi-subagents"], session: "saved" });
    const { response } = await this.pi.request({ type: "get_state" });
    assert.ok(
      response.success &&
        response.data &&
        typeof response.data === "object" &&
        "sessionFile" in response.data,
    );
    assert.strictEqual(typeof response.data.sessionFile, "string");
  },
);

Given(
  "pi runs the scripted agent hook companion with debug logging",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const variables = { PI_CLAUDE_MARKETPLACE_DEBUG: "1" };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

Given(
  "pi runs the agent hook companion whose registration answer never arrives",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      companions: ["pi-subagents"],
      leadingExtensions: [SUBAGENT_REGISTRATION_MUTE_EXTENSION],
    });
  },
);

function agentChild(world: ScenarioWorld) {
  const { bus, calls } = readAgentActivity(world.profileHarness());
  const [first] = calls;
  assert.ok(first);
  assert.deepStrictEqual(
    bus.filter(({ event }) => event !== "update").map(({ event }) => event),
    ["register", "request", "started", "response"],
  );
  assert.strictEqual(bus[1]?.agent, first.tag);
  for (const [index, call] of calls.entries()) {
    assert.deepStrictEqual(
      [call.tag, call.key, call.index, call.model, call.wrapped, call.overflow],
      [first.tag, "check", index, "faux/faux-1", true, false],
    );
    assert.deepStrictEqual([...call.tools].sort(), [
      "find",
      "grep",
      "ls",
      "read",
      "structured_output",
    ]);
  }

  return { first, calls, status: bus.at(-1)?.status };
}

function childMessages(world: ScenarioWorld) {
  const { first, calls, status } = agentChild(world);
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(status, "completed");
  return first.messages;
}

Then(
  "the agent hook checks these bash results in one child:",
  function (this: ScenarioWorld, table: DataTable) {
    const rows = childMessages(this).map(([role, text]) => [
      role,
      projectTokens("text", projectHookText(text), this.tokens)
        .replace(/"session_id":"[0-9a-f-]{36}"/u, '"session_id":"{session id}"')
        .replace(/"tool_use_id":"tool:[^"]+"/u, '"tool_use_id":"{tool use 1}"')
        .replace(/"duration_ms":\d+(?=\}$)/u, '"duration_ms":{milliseconds}'),
    ]);
    assert.deepStrictEqual([["role", "text"], ...rows], table.raw());
  },
);

Then(
  "the agent hook sends these messages to a fresh child with the saved transcript path:",
  async function (this: ScenarioWorld, table: DataTable) {
    const file = await latestSessionFile(sessionsFolder(this.tokens));
    const rows = childMessages(this).map(([role, text]) => [
      role,
      projectTokens(
        "text",
        projectHookText(text).replace(JSON.stringify(file), '"{session file}"'),
        this.tokens,
      ).replace(/"session_id":"[0-9a-f-]{36}"/u, '"session_id":"{session id}"'),
    ]);
    assert.deepStrictEqual([["role", "text"], ...rows], table.raw());
  },
);

Then(
  "pi reports a bash {word} after the agent check and replies {string}",
  function (this: ScenarioWorld, outcome: string, text: string) {
    assert.ok(outcome === "success" || outcome === "failure");
    const messages = this.requireTurn().records.filter(({ type }) => type === "message_end");
    const results = messages.map(({ message }) => {
      assert.ok(message && typeof message === "object" && "role" in message);
      if (message.role === "toolResult") {
        assert.ok("toolName" in message && "isError" in message);
        return [message.toolName, message.isError];
      }

      if (message.role === "assistant") {
        assert.ok("stopReason" in message && "content" in message);
        return message.stopReason === "toolUse" ? "toolUse" : [message.stopReason, message.content];
      }

      return message.role;
    });

    assert.deepStrictEqual(
      results.filter((role) => role !== "user" && role !== "system"),
      ["toolUse", ["bash", outcome === "failure"], ["stop", [{ type: "text", text }]]],
    );
  },
);

function agentDiagnostics(world: ScenarioWorld) {
  const log = world.pi.stderrText;
  const privateText = /private-(?:rule|peer|provider|file)/u;
  const turn = world.requireTurn();
  assert.doesNotMatch(log, privateText);
  assert.doesNotMatch(JSON.stringify(modelCallsOf(turn.logs)), privateText);
  assert.doesNotMatch(JSON.stringify(turn.records), privateText);
  return {
    ...agentChild(world),
    failures: log.split("\n").filter((line) => line.startsWith("[hooks] agent: ")),
  };
}

Then(
  "the agent check logs only {string} and keeps its private data out of the parent session",
  function (this: ScenarioWorld, cause: string) {
    const { failures, status } = agentDiagnostics(this);
    assert.deepStrictEqual(failures, ["[hooks] agent: " + cause]);
    assert.ok(status === "failed" || status === "structured_output_failed");
  },
);

/** Checks that the check's child asked its model twice, the second time with a tool result. */
function assertAskedAgain(calls: ReturnType<typeof readAgentActivity>["calls"]): void {
  assert.deepStrictEqual(
    calls.map(({ messages }) => messages.map(([role]) => role)),
    [["user"], ["user", "assistant", "tool result"]],
  );
}

Then(
  "the agent check corrects its invalid answer in the same child without a failure log",
  function (this: ScenarioWorld) {
    const { failures, status, calls } = agentDiagnostics(this);
    assert.deepStrictEqual(failures, []);
    assert.strictEqual(status, "completed");
    assertAskedAgain(calls);
  },
);

Then("the agent check asks the model again with the file result", function (this: ScenarioWorld) {
  const { calls } = readAgentActivity(this.profileHarness());
  assertAskedAgain(calls);
});

// Each stop asks one new child, whose only message is the rule with the event
// JSON. The next main call holds every earlier reply and its feedback.
Then(
  "the agent hook {string} checks these replies and returns this feedback:",
  function (this: ScenarioWorld, key: string, table: DataTable) {
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["reply", "stop hook active", "feedback"]);
    const turn = this.requireTurn();
    const { calls } = readAgentActivity(this.profileHarness());
    assert.strictEqual(new Set(calls.map(({ tag }) => tag)).size, rows.length);
    assert.deepStrictEqual(
      calls.map((call) => [
        call.key,
        call.messages.map(([role, text]) => [
          role,
          projectTokens("text", projectHookText(text), this.tokens).replace(
            /"session_id":"[0-9a-f-]{36}"/u,
            '"session_id":"{session id}"',
          ),
        ]),
      ]),
      rows.map(([reply, active]) => {
        const event = JSON.stringify({
          session_id: "{session id}",
          transcript_path: "",
          cwd: "{project dir}",
          hook_event_name: "Stop",
          last_assistant_message: reply,
          stop_hook_active: active === "true",
        });
        return [key, [["user", `task [[${key}]] ${event}`]]];
      }),
    );

    const conversation = [["user", turn.prompt]];
    const expected = rows.map(([reply = "", , feedback = ""], index) => {
      const call = conversation.map((message) => [String(index + 1), ...message]);
      conversation.push(["assistant", reply], ["user", feedback]);
      return call;
    });
    assert.deepStrictEqual(callMessageRows(modelCallsOf(turn.logs)), expected.flat());
    this.markTurnCompared();
  },
);
