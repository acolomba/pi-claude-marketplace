import assert from "node:assert/strict";
import test from "node:test";

import { translatePostToolBatch } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-batch.ts";

const CONTEXT = { sessionId: "sid", transcriptPath: "/transcript", cwd: "/project" };

test("translates each call and preserves the model's text and mixed content", () => {
  // arrange
  const mixed = [
    { type: "text", text: "image" },
    { type: "image", data: "AQ==", mimeType: "image/png" },
  ] as const;

  // act
  const payload = translatePostToolBatch(
    {
      tool_calls: [
        {
          toolCallId: "a",
          toolName: "read",
          input: { path: "notes.md" },
          content: [{ type: "text", text: "contents" }],
        },
        {
          toolCallId: "b",
          toolName: "mcp__gallery__image",
          input: { index: 1 },
          content: [...mixed],
        },
      ],
    },
    CONTEXT,
  );

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "sid",
    transcript_path: "/transcript",
    cwd: "/project",
    hook_event_name: "PostToolBatch",
    tool_calls: [
      {
        tool_name: "Read",
        tool_input: { file_path: "/project/notes.md" },
        tool_use_id: "a",
        tool_response: "contents",
      },
      {
        tool_name: "mcp__gallery__image",
        tool_input: { index: 1 },
        tool_use_id: "b",
        tool_response: mixed,
      },
    ],
  });
});

test("includes child identity and effort when a child runs the batch", () => {
  // arrange
  const input = {
    tool_calls: [
      {
        toolCallId: "nested",
        toolName: "Agent",
        hookAgentCall: "single" as const,
        input: { agent: "audit", task: "verify" },
        content: [],
      },
    ],
  };

  // act
  const payload = translatePostToolBatch(input, {
    ...CONTEXT,
    childIdentity: { agentType: "review", sessionId: "child" },
    effort: { level: "high" },
  });

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "sid",
    transcript_path: "/transcript",
    cwd: "/project",
    hook_event_name: "PostToolBatch",
    agent_type: "review",
    agent_id: "child",
    effort: { level: "high" },
    tool_calls: [
      {
        tool_name: "Agent",
        tool_input: { prompt: "verify", subagent_type: "audit" },
        tool_use_id: "nested",
        tool_response: [],
      },
    ],
  });
});

test("keeps raw arguments for a malformed file URI and translates the next call", () => {
  // arrange
  const input = {
    tool_calls: [
      {
        toolCallId: "a",
        toolName: "read",
        input: { path: "file:///bad%" },
        content: [{ type: "text" as const, text: "URI malformed" }],
      },
      {
        toolCallId: "b",
        toolName: "bash",
        input: { command: "echo done", timeout: 2 },
        content: [{ type: "text" as const, text: "done" }],
      },
    ],
  };

  // act
  const payload = translatePostToolBatch(input, CONTEXT);

  // assert
  assert.deepStrictEqual(payload.tool_calls, [
    {
      tool_name: "Read",
      tool_input: { path: "file:///bad%" },
      tool_use_id: "a",
      tool_response: "URI malformed",
    },
    {
      tool_name: "Bash",
      tool_input: { command: "echo done", timeout: 2000 },
      tool_use_id: "b",
      tool_response: "done",
    },
  ]);
});
