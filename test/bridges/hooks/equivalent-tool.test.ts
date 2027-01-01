import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import {
  changesEquivalentTool,
  equivalentTool,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/equivalent-tool.ts";
import { createHookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import { adapterCommand, toolInfo } from "../../platform/pi-inventory-seed.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CWD = path.resolve("workspace");

function call(toolName: string, input: Record<string, unknown>): ToolCallEvent {
  return { type: "tool_call", toolCallId: "call", toolName, input };
}

describe("equivalentTool", () => {
  for (const [name, input, expected] of [
    ["subagent", { agent: "reviewer" }, "Agent"],
    ["subagent", { tasks: [] }, undefined],
    ["subagent_launch", {}, "Agent"],
    ["subagent_stop", { ids: ["child"] }, "TaskStop"],
    ["subagent_stop", { ids: ["child"], interrupt: true }, undefined],
    ["subagent_steer", { message: "go" }, "SendMessage"],
    ["subagent_resume", { message: "go" }, "SendMessage"],
    ["subagent_resume", { message: " " }, undefined],
    ["subagent_resume", {}, undefined],
    ["subagent_schedule", { op: "create" }, undefined],
    ["subagent_schedule", { op: "delete" }, undefined],
    ["subagent_schedule", { op: "list" }, undefined],
    ["subagent_schedule", { op: "run" }, undefined],
    ["subagent_status", {}, undefined],
    ["workflow", {}, "Workflow"],
    ["workflow_control", {}, undefined],
  ] as const) {
    test(`identifies ${name} with ${JSON.stringify(input)} when the package owns the tool`, async () => {
      // arrange
      const tools: HookToolView = {
        ...createHookToolView(undefined),
        agentTool: () => Promise.resolve(true),
        workflowToolProof: () => Promise.resolve("own"),
      };

      // act
      const result = await equivalentTool(call(name, input), tools, undefined, CWD);

      // assert
      assert.strictEqual(result?.name, expected);
    });
  }

  for (const name of [
    "workflow",
    "subagent_stop",
    "run_plugin_command",
    "read_mcp_resource",
    "list_mcp_resources",
    "tool_search",
  ]) {
    test(`rejects a foreign ${name} tool`, async () => {
      // arrange
      const pi = {
        getAllTools: () => [toolInfo(name)],
        getCommands: () => [adapterCommand("claude:plugin")],
      };
      const tools = createHookToolView(undefined);

      // act
      const result = await equivalentTool(call(name, {}), tools, pi, CWD);

      // assert
      assert.strictEqual(result, undefined);
    });
  }

  for (const [name, source, expected] of [
    ["tool_search", "builtin:tool-search", "ToolSearch"],
    ["list_mcp_resources", "builtin:mcp", "ListMcpResourcesTool"],
    ["read_mcp_resource", "builtin:mcp", "ReadMcpResourceTool"],
    ["run_plugin_command", "/test/extensions/claude:plugin.ts", "Skill"],
  ] as const) {
    test(`matches ${name} from its own extension`, async () => {
      // arrange
      const tool = toolInfo(name);
      const pi = {
        getAllTools: () => [{ ...tool, sourceInfo: { ...tool.sourceInfo, path: source } }],
        getCommands: () => [adapterCommand("claude:plugin")],
      };
      const tools = createHookToolView(undefined);

      // act
      const result = await equivalentTool(call(name, {}), tools, pi, CWD);

      // assert
      assert.strictEqual(result?.name, expected);
    });
  }

  for (const [name, input, expected] of [
    ["read", { path: "demo/SKILL.md" }, { name: "Skill", skillName: "demo" }],
    ["read", { path: "other/SKILL.md" }, undefined],
    ["read", { path: "demo/README.md" }, undefined],
    ["read", {}, undefined],
    ["run_plugin_command", {}, undefined],
    ["bash", {}, undefined],
  ] as const) {
    test(`checks the staged skill on ${name} with ${JSON.stringify(input)}`, async () => {
      // arrange
      const read = toolInfo("read");
      const pi = {
        getAllTools: () => [{ ...read, sourceInfo: { ...read.sourceInfo, path: "builtin:read" } }],
        getCommands: () => [],
      };
      const tools = createHookToolView(pi, {
        stagedSkillName: ({ file }) =>
          file === path.join(CWD, "demo", "SKILL.md") ? "demo" : undefined,
      });

      // act
      const result = await equivalentTool(call(name, input), tools, pi, CWD);

      // assert
      assert.deepStrictEqual(result, expected);
    });
  }

  test("keeps Read when the bridge has no staged skill reader", async () => {
    // arrange
    const pi = { getAllTools: () => [], getCommands: () => [] };
    const tools = createHookToolView(pi);

    // act
    const result = await equivalentTool(call("read", { path: "SKILL.md" }), tools, pi, CWD);

    // assert
    assert.strictEqual(result, undefined);
  });

  test("declines the alias when Pi cannot list its tools", async () => {
    // arrange
    const pi = {
      getAllTools: () => {
        throw new Error("closed");
      },
      getCommands: () => [],
    };
    const tools = createHookToolView(pi);

    // act
    const result = await equivalentTool(call("tool_search", {}), tools, pi, CWD);

    // assert
    assert.strictEqual(result, undefined);
  });

  test("ignores a staged skill path passed to a foreign read tool", async () => {
    // arrange
    const pi = { getAllTools: () => [toolInfo("read")], getCommands: () => [] };
    const tools = createHookToolView(pi, { stagedSkillName: () => "demo" });

    // act
    const result = await equivalentTool(call("read", { path: "demo/SKILL.md" }), tools, pi, CWD);

    // assert
    assert.strictEqual(result, undefined);
  });
});

describe("changesEquivalentTool", () => {
  for (const [piName, original, input, own, expected] of [
    ["subagent_stop", "TaskStop", { interrupt: true }, true, true],
    ["subagent_stop", "TaskStop", { ids: ["child"] }, true, false],
    ["subagent_schedule", undefined, { op: "create" }, true, false],
    ["subagent_stop", undefined, { ids: ["child"] }, true, true],
    ["subagent_stop", undefined, { ids: ["child"] }, false, false],
    ["workflow", "Workflow", {}, true, false],
    ["read", undefined, { path: "demo/SKILL.md" }, true, true],
    ["read", "Skill", { path: "notes.txt" }, true, true],
    ["read", "Skill", { path: "demo/SKILL.md" }, true, false],
  ] as const) {
    test(`checks ${piName} from ${original} to ${JSON.stringify(input)} with owner proof ${own}`, async () => {
      // arrange
      const read = toolInfo("read");
      const pi = {
        getCommands: () => [],
        getAllTools: () => [{ ...read, sourceInfo: { ...read.sourceInfo, path: "builtin:read" } }],
      };
      const tools = { agentTool: () => Promise.resolve(own), stagedSkillName: () => "demo" };
      const tool = { piName, ...(original === undefined ? {} : { equivalent: original }) };

      // act
      const changed = await changesEquivalentTool(tool, input, tools, pi, CWD);

      // assert
      assert.strictEqual(changed, expected);
    });
  }

  test("leaves an ordinary read alone without a Pi inventory", async () => {
    // arrange
    const tools = { agentTool: () => Promise.resolve(false) };

    // act
    const changed = await changesEquivalentTool(
      { piName: "read" },
      { path: "notes" },
      tools,
      undefined,
      CWD,
    );

    // assert
    assert.strictEqual(changed, false);
  });

  test("rejects a redirect to a potential skill when the inventory read fails", async () => {
    // arrange
    const tools = { agentTool: () => Promise.resolve(false), stagedSkillName: () => "demo" };
    const pi = {
      getAllTools: () => {
        throw new Error("closed");
      },
      getCommands: () => [],
    };

    // act
    const changed = await changesEquivalentTool(
      { piName: "read" },
      { path: "SKILL.md" },
      tools,
      pi,
      CWD,
    );

    // assert
    assert.strictEqual(changed, true);
  });
});
