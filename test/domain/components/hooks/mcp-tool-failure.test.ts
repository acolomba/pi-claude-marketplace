import assert from "node:assert/strict";
import { test } from "node:test";

import { mcpFailureText } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts";

for (const { cause, text } of [
  { cause: "tool-error", text: "The MCP tool returned an error." },
  { cause: "not-connected", text: "MCP server 'plugin:demo:guard' not connected" },
  { cause: "call-failed", text: "The call to the MCP server failed." },
  {
    cause: "invalid-json",
    text: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
  },
  {
    cause: "no-text",
    text: 'MCP tool "check" on server "plugin:demo:guard" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.',
  },
  { cause: "timeout", text: "Hook cancelled" },
] as const) {
  test(`D-RG14-03: words the cause ${cause} without the server's text`, () => {
    // arrange
    const server = "plugin:demo:guard";
    const tool = "check";

    // act
    const line = mcpFailureText(cause, server, tool);

    // assert
    assert.strictEqual(line, text);
  });
}
