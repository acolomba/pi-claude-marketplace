import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  decodeAgentToolInput,
  hookToolInputOf,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts";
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

describe("decodeAgentToolInput (D-RG4-03)", () => {
  const ORIGINAL = {
    agent: "demo:reviewer",
    task: "Review the README.",
    async: false,
    model: "faux/one",
    cwd: "/work",
    worktree: true,
    output: "review.md",
    options: { script: "" },
    skill: "lint",
  };

  test("gives back the original object for a rewrite equal to the encoded input", () => {
    // arrange
    const original = { ...ORIGINAL };

    // act
    const decoded = decodeAgentToolInput(original, {
      prompt: "Review the README.",
      subagent_type: "demo:reviewer",
      run_in_background: false,
      model: "faux/one",
    });

    // assert
    assert.deepStrictEqual(decoded, { kind: "accepted", input: original });
    assert.strictEqual(decoded.kind === "accepted" && decoded.input, original);
  });

  for (const { label, candidate, expected } of [
    {
      label: "replaces the task, agent, async, and model and keeps every other key",
      candidate: {
        prompt: "Review the LICENSE.",
        subagent_type: "demo:linter",
        run_in_background: true,
        model: "faux/two",
      },
      expected: {
        ...ORIGINAL,
        agent: "demo:linter",
        task: "Review the LICENSE.",
        async: true,
        model: "faux/two",
      },
    },
    {
      label: "removes async and model when the rewrite leaves them out",
      candidate: { prompt: "Review the LICENSE.", subagent_type: "demo:reviewer" },
      expected: {
        agent: "demo:reviewer",
        task: "Review the LICENSE.",
        cwd: "/work",
        worktree: true,
        output: "review.md",
        options: { script: "" },
        skill: "lint",
      },
    },
    {
      label: "drops a description",
      candidate: {
        prompt: "Review the LICENSE.",
        subagent_type: "demo:reviewer",
        run_in_background: false,
        model: "faux/one",
        description: "License review",
      },
      expected: { ...ORIGINAL, task: "Review the LICENSE." },
    },
  ]) {
    test(label, () => {
      // arrange
      const original = { ...ORIGINAL };

      // act
      const decoded = decodeAgentToolInput(original, candidate);

      // assert
      assert.deepStrictEqual(decoded, { kind: "accepted", input: expected });
      assert.deepStrictEqual(original, ORIGINAL);
    });
  }

  for (const { label, candidate, category } of [
    { label: "a string", candidate: "Review.", category: "shape" },
    { label: "null", candidate: null, category: "shape" },
    { label: "a list", candidate: [], category: "shape" },
    {
      label: "a key of pi-subagents' own",
      candidate: { prompt: "p", subagent_type: "a", cwd: "/elsewhere" },
      category: "field",
    },
    {
      label: "an unsafe key",
      candidate: JSON.parse('{"prompt":"p","subagent_type":"a","__proto__":{}}') as unknown,
      category: "field",
    },
    { label: "no prompt", candidate: { subagent_type: "a" }, category: "value" },
    {
      label: "a prompt that is not text",
      candidate: { prompt: 1, subagent_type: "a" },
      category: "value",
    },
    { label: "no subagent_type", candidate: { prompt: "p" }, category: "value" },
    {
      label: "a subagent_type that is not text",
      candidate: { prompt: "p", subagent_type: null },
      category: "value",
    },
    {
      label: "a run_in_background that is not a boolean",
      candidate: { prompt: "p", subagent_type: "a", run_in_background: "true" },
      category: "value",
    },
    {
      label: "a model that is not text",
      candidate: { prompt: "p", subagent_type: "a", model: 2 },
      category: "value",
    },
  ]) {
    test(`ignores a rewrite with ${label} as ${category}`, () => {
      // act
      const decoded = decodeAgentToolInput({ ...ORIGINAL }, candidate);

      // assert
      assert.deepStrictEqual(decoded, { kind: "ignored", category });
    });
  }
});
