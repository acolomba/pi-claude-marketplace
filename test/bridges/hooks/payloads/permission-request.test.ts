import assert from "node:assert/strict";
import test from "node:test";

import { translatePermissionRequest } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/permission-request.ts";

test("identifies the MCP server and requested arguments without a tool use id", () => {
  // arrange
  const context = { sessionId: "session", transcriptPath: "/session.jsonl", cwd: "/work" };

  // act
  const payload = translatePermissionRequest(
    {
      type: "tool_call",
      toolName: "mcp__notes__write",
      toolCallId: "call-1",
      input: { text: "memo" },
      hookMcpServer: { name: "notes", source: "user" },
    },
    context,
  );

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "session",
    transcript_path: "/session.jsonl",
    cwd: "/work",
    hook_event_name: "PermissionRequest",
    tool_name: "mcp__notes__write",
    tool_input: { text: "memo" },
    mcp_server: { name: "notes", source: "user" },
  });
});
