import assert from "node:assert/strict";
import { test } from "node:test";

import { translatePreSkillShellCommand } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-skill-shell-command.ts";

test("a tool start identifies its embedded command and plugin", () => {
  // arrange
  const ctx = { sessionId: "session", transcriptPath: "/history", cwd: "/work" };

  // act
  const payload = translatePreSkillShellCommand(
    {
      toolName: "bash",
      input: { command: "echo deploy" },
      toolCallId: "call:preamble-1",
      commandName: "demo:ship",
      invokedBy: "claude",
    },
    ctx,
  );

  // assert
  assert.deepStrictEqual(payload, {
    hook_event_name: "PreSkillShellCommand",
    session_id: "session",
    transcript_path: "/history",
    cwd: "/work",
    command_source: "plugin",
    command_name: "demo:ship",
    invoked_by: "claude",
    tool_name: "Bash",
    tool_input: { command: "echo deploy" },
    tool_use_id: "call:preamble-1",
  });
});

test("a preload includes the child identity and keeps the parent session", () => {
  // arrange
  const ctx = {
    sessionId: "parent",
    transcriptPath: "/parent",
    cwd: "/child",
    childIdentity: { sessionId: "child", agentType: "review" },
  };

  // act
  const payload = translatePreSkillShellCommand(
    {
      toolName: "powershell",
      input: { command: "Write-Output ready" },
      toolCallId: "id:inner:preamble-2",
      commandName: "demo:check",
      invokedBy: "other",
    },
    ctx,
  );

  // assert
  assert.deepStrictEqual(payload, {
    hook_event_name: "PreSkillShellCommand",
    session_id: "parent",
    transcript_path: "/parent",
    cwd: "/child",
    agent_id: "child",
    agent_type: "review",
    command_source: "plugin",
    command_name: "demo:check",
    invoked_by: "other",
    tool_name: "PowerShell",
    tool_input: { command: "Write-Output ready" },
    tool_use_id: "id:inner:preamble-2",
  });
});
