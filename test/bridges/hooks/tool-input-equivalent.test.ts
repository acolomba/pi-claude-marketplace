import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  decodeEquivalentToolInput,
  toEquivalentToolInput,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-input-equivalent.ts";

describe("toEquivalentToolInput", () => {
  for (const { label, call, input, expected } of [
    {
      label: "a plugin command with arguments",
      call: { piName: "run_plugin_command" },
      input: { command: " /demo:lint ", args: "file" },
      expected: { skill: "demo:lint", args: "file" },
    },
    {
      label: "an invalid command without converting it to a string",
      call: { piName: "run_plugin_command" },
      input: { command: 42 },
      expected: { skill: 42 },
    },
    {
      label: "a staged skill by its verified name",
      call: { piName: "read", skillName: "demo:lint" },
      input: { path: "demo-lint/SKILL.md", offset: 1, limit: 4 },
      expected: { skill: "demo:lint", offset: 1, limit: 4 },
    },
    {
      label: "one stop target",
      call: { piName: "subagent_stop" },
      input: { ids: ["run"], drain: true },
      expected: { task_id: "run", drain: true },
    },
    {
      label: "all stop targets when there are several",
      call: { piName: "subagent_stop" },
      input: { ids: ["a", "b"] },
      expected: { ids: ["a", "b"] },
    },
    {
      label: "a message to a running agent",
      call: { piName: "subagent_steer" },
      input: { id: "run", message: "wait", mode: "auto" },
      expected: { to: "run", message: "wait", mode: "auto" },
    },
    {
      label: "a message to a paused agent",
      call: { piName: "subagent_resume" },
      input: { id: "run", message: "go", index: 2 },
      expected: { to: "run", message: "go", index: 2 },
    },
    {
      label: "a search limit",
      call: { piName: "tool_search" },
      input: { query: "list", limit: 5 },
      expected: { query: "list", max_results: 5 },
    },
    {
      label: "a search without a limit",
      call: { piName: "tool_search" },
      input: { query: "list" },
      expected: { query: "list" },
    },
    {
      label: "a resource page",
      call: { piName: "list_mcp_resources" },
      input: { server: "wiki", cursor: "next" },
      expected: { server: "wiki", cursor: "next" },
    },
    {
      label: "a resource address",
      call: { piName: "read_mcp_resource" },
      input: { server: "wiki", uri: "doc:one" },
      expected: { server: "wiki", uri: "doc:one" },
    },
    {
      label: "a named workflow with its Pi limits",
      call: { piName: "workflow" },
      input: { name: "review", maxAgents: 3 },
      expected: { name: "review", maxAgents: 3 },
    },
    {
      label: "an unmapped tool with its own fields",
      call: { piName: "custom" },
      input: { id: "a" },
      expected: { id: "a" },
    },
  ]) {
    test(`shows ${label}`, () => {
      // arrange
      const native = { ...input };

      // act
      const shown = toEquivalentToolInput(native, call);

      // assert
      assert.deepStrictEqual(shown, expected);
      assert.deepStrictEqual(native, input);
    });
  }
});

describe("decodeEquivalentToolInput", () => {
  test("keeps the original object when a hook echoes the skill name", () => {
    // arrange
    const input = { command: "/demo:lint" };

    // act
    const decoded = decodeEquivalentToolInput(
      input,
      { skill: "demo:lint" },
      { piName: "run_plugin_command" },
    );

    // assert
    assert.strictEqual(decoded.kind === "accepted" && decoded.input, input);
  });

  for (const { label, call, input, candidate, expected } of [
    {
      label: "changes the command and its arguments",
      call: { piName: "run_plugin_command" },
      input: { command: "demo:lint" },
      candidate: { skill: "demo:test", args: "file" },
      expected: { command: "demo:test", args: "file" },
    },
    {
      label: "clears omitted command arguments",
      call: { piName: "run_plugin_command" },
      input: { command: "demo:lint", args: "file" },
      candidate: { skill: "demo:test" },
      expected: { command: "demo:test" },
    },
    {
      label: "keeps the verified path when the read range changes",
      call: { piName: "read", skillName: "demo:lint" },
      input: { path: "dir/SKILL.md" },
      candidate: { skill: "demo:lint", offset: 2, limit: 1 },
      expected: { path: "dir/SKILL.md", offset: 2, limit: 1 },
    },
    {
      label: "changes a single stop target and keeps the drain option",
      call: { piName: "subagent_stop" },
      input: { ids: ["a"], drain: true },
      candidate: { task_id: "b" },
      expected: { ids: ["b"], drain: true },
    },
    {
      label: "changes multiple stop targets together",
      call: { piName: "subagent_stop" },
      input: { ids: ["a", "b"] },
      candidate: { ids: ["c", "d"] },
      expected: { ids: ["c", "d"] },
    },
    {
      label: "keeps the steering mode when the recipient changes",
      call: { piName: "subagent_steer" },
      input: { id: "a", message: "go", mode: "auto" },
      candidate: { to: "b", message: "wait", mode: "auto" },
      expected: { id: "b", message: "wait", mode: "auto" },
    },
    {
      label: "keeps omitted resume options",
      call: { piName: "subagent_resume" },
      input: { id: "a", message: "go", options: { model: "local" } },
      candidate: { to: "a", message: "wait" },
      expected: { id: "a", message: "wait", options: { model: "local" } },
    },
    {
      label: "sets the search limit",
      call: { piName: "tool_search" },
      input: { query: "list" },
      candidate: { query: "read", max_results: 3 },
      expected: { query: "read", limit: 3 },
    },
    {
      label: "drops an omitted search limit",
      call: { piName: "tool_search" },
      input: { query: "list", limit: 3 },
      candidate: { query: "list" },
      expected: { query: "list" },
    },
    {
      label: "keeps a cursor on the same server",
      call: { piName: "list_mcp_resources" },
      input: { server: "wiki", cursor: "next" },
      candidate: { server: "wiki" },
      expected: { server: "wiki", cursor: "next" },
    },
    {
      label: "changes the server for the first page",
      call: { piName: "list_mcp_resources" },
      input: { server: "wiki" },
      candidate: { server: "docs" },
      expected: { server: "docs" },
    },
    {
      label: "allows a listing across all servers",
      call: { piName: "list_mcp_resources" },
      input: { server: "wiki" },
      candidate: {},
      expected: {},
    },
    {
      label: "changes the resource address",
      call: { piName: "read_mcp_resource" },
      input: { server: "wiki", uri: "doc:a" },
      candidate: { server: "docs", uri: "doc:b" },
      expected: { server: "docs", uri: "doc:b" },
    },
    {
      label: "keeps a workflow limit when its arguments change",
      call: { piName: "workflow" },
      input: { name: "review", maxAgents: 3 },
      candidate: { name: "review", args: { file: "a" } },
      expected: { name: "review", args: { file: "a" }, maxAgents: 3 },
    },
    {
      label: "accepts a workflow script",
      call: { piName: "workflow" },
      input: { name: "review" },
      candidate: { script: "review()" },
      expected: { script: "review()" },
    },
    {
      label: "keeps the resume mode with a new run ID",
      call: { piName: "workflow" },
      input: { script: "review()", resumeMode: "prefix", resumeFromRunId: "a" },
      candidate: { script: "review()", resumeFromRunId: "b" },
      expected: { script: "review()", resumeMode: "prefix", resumeFromRunId: "b" },
    },
  ]) {
    test(label, () => {
      // arrange
      const native = { ...input };

      // act
      const decoded = decodeEquivalentToolInput(native, candidate, call);

      // assert
      assert.deepStrictEqual(decoded, { kind: "accepted", input: expected });
      assert.deepStrictEqual(native, input);
    });
  }

  for (const { label, call, input, candidate, category } of [
    {
      label: "a null replacement",
      call: { piName: "workflow" },
      input: {},
      candidate: null,
      category: "shape",
    },
    {
      label: "a list as the replacement",
      call: { piName: "workflow" },
      input: {},
      candidate: [],
      category: "shape",
    },
    {
      label: "a prototype key even when echoed",
      call: { piName: "workflow" },
      input: { constructor: "a" },
      candidate: { constructor: "a" },
      category: "field",
    },
    {
      label: "a native alias beside the translated name",
      call: { piName: "run_plugin_command" },
      input: { command: "demo:lint" },
      candidate: { command: "demo:test", skill: "demo:lint" },
      category: "field",
    },
    {
      label: "non-text command arguments",
      call: { piName: "run_plugin_command" },
      input: { command: "demo:lint" },
      candidate: { skill: "demo:test", args: 4 },
      category: "value",
    },
    {
      label: "a new staged skill",
      call: { piName: "read", skillName: "demo:lint" },
      input: { path: "dir/SKILL.md" },
      candidate: { skill: "demo:test" },
      category: "value",
    },
    {
      label: "an injected path",
      call: { piName: "read", skillName: "demo:lint" },
      input: { path: "dir/SKILL.md" },
      candidate: { skill: "demo:lint", path: "other" },
      category: "field",
    },
    {
      label: "an empty stop target",
      call: { piName: "subagent_stop" },
      input: { ids: ["a"] },
      candidate: { task_id: " " },
      category: "value",
    },
    {
      label: "a change to the stop mode",
      call: { piName: "subagent_stop" },
      input: { ids: ["a"], interrupt: false },
      candidate: { task_id: "a", interrupt: true },
      category: "field",
    },
    {
      label: "an empty stop list",
      call: { piName: "subagent_stop" },
      input: { ids: ["a", "b"] },
      candidate: { ids: [] },
      category: "value",
    },
    {
      label: "a stop list with a number",
      call: { piName: "subagent_stop" },
      input: { ids: ["a", "b"] },
      candidate: { ids: ["a", 2] },
      category: "value",
    },
    {
      label: "a single string in place of a list",
      call: { piName: "subagent_stop" },
      input: { ids: ["a", "b"] },
      candidate: { ids: "a" },
      category: "value",
    },
    {
      label: "a resume without a message",
      call: { piName: "subagent_resume" },
      input: { id: "a", message: "go" },
      candidate: { to: "a" },
      category: "value",
    },
    {
      label: "a fractional search limit",
      call: { piName: "tool_search" },
      input: { query: "list" },
      candidate: { query: "list", max_results: 1.5 },
      category: "value",
    },
    {
      label: "a negative search limit",
      call: { piName: "tool_search" },
      input: { query: "list" },
      candidate: { query: "list", max_results: -1 },
      category: "value",
    },
    {
      label: "a string search limit",
      call: { piName: "tool_search" },
      input: { query: "list" },
      candidate: { query: "list", max_results: "2" },
      category: "value",
    },
    {
      label: "sending a cursor to another server",
      call: { piName: "list_mcp_resources" },
      input: { server: "wiki", cursor: "next" },
      candidate: { server: "docs" },
      category: "value",
    },
    {
      label: "a resource without a URI",
      call: { piName: "read_mcp_resource" },
      input: { server: "wiki", uri: "doc:a" },
      candidate: { server: "docs" },
      category: "value",
    },
    {
      label: "a workflow without a name or script",
      call: { piName: "workflow" },
      input: { name: "review" },
      candidate: { args: {} },
      category: "value",
    },
    {
      label: "a named workflow with a script",
      call: { piName: "workflow" },
      input: { name: "review" },
      candidate: { name: "review", script: "review()" },
      category: "value",
    },
    {
      label: "a named workflow with a resume ID",
      call: { piName: "workflow" },
      input: { name: "review" },
      candidate: { name: "review", resumeFromRunId: "a" },
      category: "value",
    },
    {
      label: "a resume mode without a run ID",
      call: { piName: "workflow" },
      input: { script: "review()", resumeMode: "prefix", resumeFromRunId: "a" },
      candidate: { script: "review()" },
      category: "value",
    },
    {
      label: "a workflow with a list of arguments",
      call: { piName: "workflow" },
      input: { name: "review" },
      candidate: { name: "review", args: [] },
      category: "value",
    },
  ]) {
    test(`ignores ${label}`, () => {
      // arrange
      const native = { ...input };

      // act
      const decoded = decodeEquivalentToolInput(native, candidate, call);

      // assert
      assert.deepStrictEqual(decoded, { kind: "ignored", category });
      assert.deepStrictEqual<Record<string, unknown>>(native, input);
    });
  }
});
