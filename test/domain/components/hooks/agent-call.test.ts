import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AGENT_TOOL_NAME,
  isAgentSubagentCall,
  startsWorkflowChildren,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/agent-call.ts";

describe("isAgentSubagentCall", () => {
  for (const { label, input } of [
    { label: "an agent and a task", input: { agent: "demo:reviewer", task: "t" } },
    { label: "an empty tasks list", input: { agent: "x", tasks: [] } },
    { label: "an empty chain", input: { agent: "x", options: { chain: [] } } },
    { label: "options that are not an object", input: { agent: "x", options: "s" } },
    { label: "an agent that is a number", input: { agent: 5 } },
    { label: 'the agent name "null"', input: { agent: "null", task: "t" } },
    { label: "tasks that are not a list", input: { agent: "x", tasks: "x" } },
    { label: "a chain that is not a list", input: { agent: "x", options: { chain: "x" } } },
    { label: "a field that is not known", input: { agent: "x", action: "list" } },
    { label: "an input that is not an object", input: "agent" },
    { label: "an input that is null", input: null },
    { label: "an input that is a list", input: [{ agent: "x" }] },
  ]) {
    test(`D-RG4-02: counts a call with ${label} as an Agent call`, () => {
      // act
      const agentCall = isAgentSubagentCall(input);

      // assert
      assert.strictEqual(agentCall, true);
    });
  }

  for (const { label, input } of [
    { label: "no agent", input: { task: "t" } },
    { label: "a JSON null agent", input: { agent: null, task: "t" } },
    { label: "an empty agent", input: { agent: "", task: "t" } },
    { label: "a tasks list with one task", input: { agent: "x", tasks: [{}] } },
    { label: "a chain with one step", input: { agent: "x", options: { chain: [{}] } } },
  ]) {
    test(`D-RG4-02: does not count a call with ${label} as an Agent call`, () => {
      // act
      const agentCall = isAgentSubagentCall(input);

      // assert
      assert.strictEqual(agentCall, false);
    });
  }
});

describe("startsWorkflowChildren", () => {
  for (const { label, input } of [
    { label: "a tasks list with one task", input: { tasks: [{ agent: "x", task: "t" }] } },
    { label: "a chain with one step", input: { options: { chain: [{ agent: "x" }] } } },
  ]) {
    test(`D-RG5-04: counts a call with ${label} as one that starts workflow children`, () => {
      // act
      const starts = startsWorkflowChildren(input);

      // assert
      assert.strictEqual(starts, true);
    });
  }

  for (const { label, input } of [
    { label: "an agent and a task", input: { agent: "x", task: "t" } },
    { label: "an empty tasks list", input: { tasks: [] } },
    { label: "an empty chain", input: { options: { chain: [] } } },
    { label: "options that are not an object", input: { options: [{ chain: [{}] }] } },
    { label: "an input that is not an object", input: "tasks" },
  ]) {
    test(`D-RG5-04: does not count a call with ${label} as one that starts workflow children`, () => {
      // act
      const starts = startsWorkflowChildren(input);

      // assert
      assert.strictEqual(starts, false);
    });
  }
});

describe("AGENT_TOOL_NAME", () => {
  test("is the name Claude Code gives its subagent tool", () => {
    // assert
    assert.strictEqual(AGENT_TOOL_NAME, "Agent");
  });
});
