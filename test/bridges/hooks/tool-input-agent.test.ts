import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { hookToolInputOf } from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts";
import { toHookToolInput } from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts";

describe("hookToolInputOf (D-RG4-03)", () => {
  for (const { label, input, expected } of [
    {
      label: "the task, agent, async, and model of a call",
      input: {
        agent: "demo:reviewer",
        task: "Review the README.",
        async: false,
        model: "anthropic/claude-sonnet-4",
      },
      expected: {
        prompt: "Review the README.",
        subagent_type: "demo:reviewer",
        run_in_background: false,
        model: "anthropic/claude-sonnet-4",
      },
    },
    {
      label: "a background call",
      input: { agent: "demo:reviewer", task: "Review.", async: true },
      expected: { prompt: "Review.", subagent_type: "demo:reviewer", run_in_background: true },
    },
    {
      label: "no key of pi-subagents' own",
      input: {
        agent: "demo:reviewer",
        task: "Review.",
        cwd: "/work",
        output: "out.md",
        context: "fork",
      },
      expected: { prompt: "Review.", subagent_type: "demo:reviewer" },
    },
    {
      label: "no value of another type",
      input: { agent: 5, task: ["Review."], async: "false", model: null },
      expected: {},
    },
    { label: "an empty input for an input that is not an object", input: "Review.", expected: {} },
    { label: "an empty input for a list", input: ["Review."], expected: {} },
  ]) {
    test(`gives an Agent call ${label}`, () => {
      // act
      const toolInput = hookToolInputOf(
        { toolName: "Agent", input, hookAgentCall: "single" },
        "/work",
        "/home/user",
      );

      // assert
      assert.deepStrictEqual(toolInput, expected);
    });
  }

  for (const toolName of ["read", "Agent", "subagent"]) {
    test(`gives the ${toolName} tool without the Agent call fact the input toHookToolInput gives`, () => {
      // arrange
      const input = { path: "notes.txt", agent: "demo:reviewer", task: "Review." };

      // act
      const toolInput = hookToolInputOf({ toolName, input }, "/work", "/home/user");

      // assert
      assert.deepStrictEqual(toolInput, toHookToolInput(toolName, input, "/work", "/home/user"));
    });
  }
});
