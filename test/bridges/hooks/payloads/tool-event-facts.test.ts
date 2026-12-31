import assert from "node:assert/strict";
import test from "node:test";

import {
  fileResultEvent,
  toolFactFields,
  withToolFacts,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts";

import type { ToolResultEvent } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function resultEvent(): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "facts-call",
    toolName: "bash",
    input: { command: "printf facts" },
    content: [{ type: "text", text: "facts" }],
    isError: false,
    details: undefined,
  };
}

test("gives a duration fact as the duration_ms member (D-PG6-06)", () => {
  // act
  const fields = toolFactFields({ hookDurationMs: 12 });

  // assert
  assert.deepStrictEqual(fields, { duration_ms: 12 });
});

test("gives a server fact as the mcp_server member after duration_ms (D-PG6-07)", () => {
  // act
  const fields = toolFactFields({
    hookMcpServer: { name: "plugin:demo:stub", source: "plugin" },
    hookDurationMs: 12,
  });

  // assert
  assert.deepStrictEqual(Object.entries(fields), [
    ["duration_ms", 12],
    ["mcp_server", { name: "plugin:demo:stub", source: "plugin" }],
  ]);
});

test("gives no member for an event with no fact (D-PG6-04)", () => {
  // act
  const fields = toolFactFields({});

  // assert
  assert.deepStrictEqual(fields, {});
});

test("adds a fact to a copy that shares the event's input and content (D-PG6-06)", () => {
  // arrange
  const event = resultEvent();

  // act
  const withFacts = withToolFacts(event, { hookDurationMs: 12 });

  // assert
  assert.notStrictEqual(withFacts, event);
  assert.deepStrictEqual(withFacts, { ...resultEvent(), hookDurationMs: 12 });
  assert.strictEqual(withFacts.input, event.input);
  assert.strictEqual(withFacts.content, event.content);
  assert.deepStrictEqual(event, resultEvent());
});

test("returns the event itself when no fact is set", () => {
  // arrange
  const event = resultEvent();

  // act
  const withFacts = withToolFacts(event, {});

  // assert
  assert.strictEqual(withFacts, event);
});

for (const hookAgentCall of ["single", "launch"] as const) {
  test(`gives no stdin member for the ${hookAgentCall} Agent call fact (D-RG4-02)`, () => {
    // act
    const fields = toolFactFields({ hookAgentCall, hookDurationMs: 12 });

    // assert
    assert.deepStrictEqual(fields, { duration_ms: 12 });
  });

  test(`carries the ${hookAgentCall} Agent call fact on the copy (D-RG4-02)`, () => {
    // act
    const withFacts = withToolFacts(resultEvent(), { hookAgentCall });

    // assert
    assert.deepStrictEqual(withFacts, { ...resultEvent(), hookAgentCall });
  });
}

test("gives no stdin member for the facts of a foreground child (HMAT-01)", () => {
  // act
  const fields = toolFactFields({
    hookAgentId: "child-session",
    hookAgentDurationMs: 1200,
    hookAgentToolCount: 2,
  });

  // assert
  assert.deepStrictEqual(fields, {});
});

test("uses the original file result only for a proven staged skill read", () => {
  // arrange
  const event = { ...resultEvent(), toolName: "Skill" };
  const read = withToolFacts(event, {
    hookEquivalentCall: { piName: "read", skillName: "status" },
  });

  // act
  const file = fileResultEvent(read);
  const command = fileResultEvent(event);

  // assert
  assert.deepStrictEqual(file, { ...read, toolName: "read" });
  assert.strictEqual(command, event);
});
