import assert from "node:assert/strict";
import { test } from "node:test";

import { recordMcpToolHook } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-need.ts";

const mcpTool = { type: "mcp_tool", server: "guard", tool: "echo" };
const agent = { type: "agent", prompt: "Check the call." };
const command = { type: "command", command: "true" };

for (const { label, config, expected } of [
  { label: "no hooks", config: undefined, expected: {} },
  {
    label: "an agent and a command hook",
    config: { PreToolUse: [{ matcher: "Bash", hooks: [agent, command] }] },
    expected: {},
  },
  {
    label: "an MCP tool hook alone",
    config: { PreToolUse: [{ matcher: "Bash", hooks: [mcpTool] }] },
    expected: { mcpToolHookFlags: { mcpToolHook: true } },
  },
  {
    label: "an MCP tool hook after a command in a later group of a later event",
    config: {
      Stop: [{ hooks: [command] }],
      PreToolUse: [
        { matcher: "Edit", hooks: [agent] },
        { matcher: "Bash", hooks: [command, mcpTool] },
      ],
    },
    expected: { mcpToolHookFlags: { mcpToolHook: true } },
  },
]) {
  test(`D-RG14-04: records the plugin's fact for ${label}`, () => {
    // arrange
    const resolution = {};

    // act
    recordMcpToolHook(resolution, config, "mcpToolHook");

    // assert
    assert.deepStrictEqual(resolution, expected);
  });
}

test("D-RG14-04: a skill keeps its fact when a later skill has no MCP tool hook", () => {
  // arrange
  const resolution = {};

  // act
  recordMcpToolHook(resolution, { Stop: [{ hooks: [mcpTool] }] }, "skillMcpToolHook");
  recordMcpToolHook(resolution, { Stop: [{ hooks: [command] }] }, "skillMcpToolHook");

  // assert
  assert.deepStrictEqual(resolution, { mcpToolHookFlags: { skillMcpToolHook: true } });
});

test("D-RG14-04: recording the fact of a skill keeps the fact of the plugin", () => {
  // arrange
  const resolution = { mcpToolHookFlags: { mcpToolHook: true } } as const;

  // act
  recordMcpToolHook(resolution, { Stop: [{ hooks: [mcpTool] }] }, "skillMcpToolHook");

  // assert
  assert.deepStrictEqual(resolution, {
    mcpToolHookFlags: { mcpToolHook: true, skillMcpToolHook: true },
  });
});
