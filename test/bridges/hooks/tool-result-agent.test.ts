import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { agentToolResponse } from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts";

import type { HookToolFacts } from "../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts";
import type { ToolResultEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function agentResult(input: unknown, details: unknown): ToolResultEvent & HookToolFacts {
  return {
    type: "tool_result",
    toolCallId: "agent-call",
    toolName: "Agent",
    input: input as Record<string, unknown>,
    content: [{ type: "text", text: "The README has no problems." }],
    isError: false,
    details,
    hookAgentCall: "single",
  };
}

const CALL = { agent: "demo:reviewer", task: "Review the README.", async: false };

describe("agentToolResponse (D-RG4-03)", () => {
  test("gives a completed child's prompt, agent type, text, and model", () => {
    // act
    const response = agentToolResponse(
      agentResult(CALL, {
        mode: "single",
        results: [
          {
            agent: "demo:reviewer",
            task: "[prompt redacted]",
            finalOutput: "The README has no problems.",
            model: "faux/scripted",
          },
        ],
      }),
    );

    // assert
    assert.deepStrictEqual(response, {
      status: "completed",
      prompt: "Review the README.",
      agentType: "demo:reviewer",
      content: [{ type: "text", text: "The README has no problems." }],
      resolvedModel: "faux/scripted",
    });
  });

  const STATUS_ONLY = { status: "completed", prompt: "Review the README." };

  for (const { label, input, details, expected } of [
    {
      label: "details that are not an object",
      input: CALL,
      details: undefined,
      expected: STATUS_ONLY,
    },
    { label: "no results", input: CALL, details: { mode: "single" }, expected: STATUS_ONLY },
    {
      label: "an empty results list",
      input: CALL,
      details: { results: [] },
      expected: STATUS_ONLY,
    },
    {
      label: "a first result that is not an object",
      input: CALL,
      details: { results: ["x"] },
      expected: STATUS_ONLY,
    },
    {
      label: "fields of another type",
      input: { ...CALL, task: 5 },
      details: { results: [{ agent: 1, finalOutput: null, model: ["m"] }] },
      expected: { status: "completed" },
    },
    {
      label: "an input that is not an object",
      input: "Review.",
      details: { results: [{}] },
      expected: { status: "completed" },
    },
  ]) {
    test(`leaves out each field whose source is missing, for ${label}`, () => {
      // act
      const response = agentToolResponse(agentResult(input, details));

      // assert
      assert.deepStrictEqual(response, expected);
    });
  }

  test("gives a background launch for details that hold an async id", () => {
    // act
    const response = agentToolResponse(
      agentResult({ ...CALL, async: true }, { asyncId: "run-1", results: [{ agent: "x" }] }),
    );

    // assert
    assert.deepStrictEqual(response, {
      isAsync: true,
      status: "async_launched",
      prompt: "Review the README.",
    });
  });

  test("gives a completed child for an async id that is not a string", () => {
    // act
    const response = agentToolResponse(agentResult(CALL, { asyncId: 1 }));

    // assert
    assert.deepStrictEqual(response, { status: "completed", prompt: "Review the README." });
  });

  test("gives nothing for an event without the Agent call fact", () => {
    // arrange
    const { hookAgentCall: _fact, ...event } = agentResult(CALL, {
      results: [{ agent: "demo:reviewer" }],
    });

    // act
    const response = agentToolResponse(event);

    // assert
    assert.strictEqual(response, undefined);
  });
});
