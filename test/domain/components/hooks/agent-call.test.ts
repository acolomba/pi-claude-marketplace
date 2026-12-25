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
    { label: "an empty chain", input: { agent: "x", chain: [] } },
    { label: 'workflow "false"', input: { agent: "x", workflow: "false" } },
    { label: 'workflow "null"', input: { agent: "x", workflow: "null" } },
    { label: "an empty workflow", input: { agent: "x", workflow: "" } },
    { label: "an empty action", input: { agent: "x", action: "" } },
    { label: 'action "null"', input: { agent: "x", action: "null" } },
    { label: "a script of only spaces", input: { agent: "x", options: { script: "   " } } },
    { label: 'script "null"', input: { agent: "x", options: { script: "null" } } },
    { label: "options that are not an object", input: { agent: "x", options: "s" } },
    { label: "an agent that is a number", input: { agent: 5 } },
    { label: "tasks that are not a list", input: { agent: "x", tasks: "x" } },
    { label: "an action that is a number", input: { agent: "x", action: 1 } },
    { label: "an input that is not an object", input: "agent" },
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
    { label: 'agent "null"', input: { agent: "null", task: "t" } },
    { label: "a management action", input: { agent: "x", action: "list" } },
    { label: "a resume action", input: { agent: "x", action: "resume", id: "r", message: "m" } },
    { label: "a steer action", input: { agent: "x", action: "steer", id: "r", message: "m" } },
    { label: "a named workflow", input: { agent: "x", workflow: "parallel" } },
    { label: "the workflow of the reply", input: { agent: "x", workflow: true } },
    { label: 'workflow "False"', input: { agent: "x", workflow: "False" } },
    { label: "a tasks list with one task", input: { agent: "x", tasks: [{}] } },
    { label: "a chain with one step", input: { agent: "x", chain: [{}] } },
    { label: "a script with text", input: { agent: "x", options: { script: " s " } } },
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
    { label: "a named workflow", input: { workflow: "parallel" } },
    { label: "the workflow of the reply", input: { workflow: true } },
    { label: "a tasks list with one task", input: { tasks: [{ agent: "x", task: "t" }] } },
    { label: "a chain with one step", input: { chain: [{ agent: "x" }] } },
    { label: "a script with text", input: { options: { script: " s " } } },
    { label: 'action "null" and a workflow', input: { action: "null", workflow: "w" } },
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
    { label: "a management action and a workflow", input: { action: "list", workflow: "w" } },
    { label: 'workflow "false"', input: { workflow: "false" } },
    { label: "an empty tasks list", input: { tasks: [] } },
    { label: "an input that is not an object", input: "workflow" },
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
