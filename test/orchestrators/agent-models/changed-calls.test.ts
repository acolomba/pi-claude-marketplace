import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createChangedCalls } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts";

import type { ChangedEntry } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts";

const HAIKU = "faux/claude-haiku-5-5";
const GENERATED = "pi-claude-marketplace-demo-reviewer";

/** The change of the entry at `index`, which named no model. */
function changed(index: number, members: Partial<ChangedEntry> = {}): ChangedEntry {
  return {
    index,
    agents: ["demo:reviewer", GENERATED],
    own: undefined,
    asked: undefined,
    task: undefined,
    model: HAIKU,
    ...members,
  };
}

/** The launch of a child of the call `parentToolCallId`. */
function launchOf(
  parentToolCallId: string | undefined,
  input: Record<string, unknown>,
  toolName = "subagent_launch",
): {
  readonly toolName: string;
  readonly parentToolCallId?: string;
  readonly input: Record<string, unknown>;
} {
  return { toolName, input, ...(parentToolCallId === undefined ? {} : { parentToolCallId }) };
}

describe("asWritten", () => {
  test("D-CPL4-04: each changed entry of a copy gets its own value back, and the input keeps the model", () => {
    // arrange
    const calls = createChangedCalls();
    calls.remember("one", [changed(1), changed(3, { own: "", asked: "" }), changed(5)]);
    const input = {
      tasks: [
        { agent: "demo:reviewer", model: HAIKU },
        { agent: "scout", model: "opus" },
      ],
      options: {
        chain: [
          { agent: "demo:reviewer", model: HAIKU },
          { parallel: [{ agent: "demo:reviewer", model: HAIKU }] },
        ],
      },
    };
    const before = structuredClone(input);

    // act
    const written = calls.asWritten("one", input);

    // assert
    assert.deepStrictEqual(written, {
      tasks: [{ agent: "demo:reviewer" }, { agent: "scout", model: "opus" }],
      options: {
        chain: [{ agent: "demo:reviewer", model: "" }, { parallel: [{ agent: "demo:reviewer" }] }],
      },
    });
    assert.deepStrictEqual(input, before);
  });

  test("D-CPL4-04: an entry that another extension changed later keeps that change", () => {
    // arrange
    const calls = createChangedCalls();
    calls.remember("one", [changed(0), changed(7)]);
    const input = { agent: "demo:reviewer", model: "faux/other" };

    // act
    const written = calls.asWritten("one", input);

    // assert
    assert.deepStrictEqual(written, input);
  });

  test("D-CPL4-04: a call that did not change gives nothing", () => {
    // arrange
    const calls = createChangedCalls();
    calls.remember("one", [changed(0)]);

    // act
    const written = calls.asWritten("two", { agent: "demo:reviewer", model: HAIKU });

    // assert
    assert.strictEqual(written, undefined);
  });

  test("D-CPL4-04: a session keeps 64 calls, and the oldest leaves first", () => {
    // arrange
    const calls = createChangedCalls();
    for (let index = 0; index < 65; index += 1) {
      calls.remember(`call-${index}`, [changed(0)]);
    }

    const input = { agent: "demo:reviewer", model: HAIKU };

    // act
    const written = ["call-0", "call-1", "call-64"].map((id) => calls.asWritten(id, input));

    // assert
    assert.deepStrictEqual(written, [
      undefined,
      { agent: "demo:reviewer" },
      { agent: "demo:reviewer" },
    ]);
  });

  test("D-CPL4-04: after forget no call is known", () => {
    // arrange
    const calls = createChangedCalls();
    calls.remember("one", [changed(0)]);

    // act
    calls.forget();

    // assert
    assert.strictEqual(calls.asWritten("one", { model: HAIKU }), undefined);
  });
});

describe("restoreLaunch", () => {
  for (const { words, entries, agent, expected } of [
    {
      words: "an entry without a model",
      entries: [changed(0)],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review." },
    },
    {
      words: "an entry under a call with a model, by the generated name",
      entries: [changed(0, { asked: "haiku" })],
      agent: GENERATED,
      expected: { agent: GENERATED, task: "Review.", model: "haiku" },
    },
    {
      words: "one of two entries that asked for the same",
      entries: [changed(0), changed(1)],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review." },
    },
    {
      words: "one of two entries that asked for different models",
      entries: [changed(0), changed(1, { asked: "haiku" })],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review.", model: HAIKU },
    },
    {
      words: "the entry with its task among two that asked for different models",
      entries: [
        changed(0, { asked: "haiku", task: "Review." }),
        changed(1, { task: "Review the changelog." }),
      ],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review.", model: "haiku" },
    },
    {
      words: "one of two entries with its task that asked for different models",
      entries: [
        changed(0, { asked: "haiku", task: "Review." }),
        changed(1, { task: "Review." }),
        changed(2, { task: "Review the changelog." }),
      ],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review.", model: HAIKU },
    },
    {
      words: "an entry whose task pi-subagents changed",
      entries: [changed(0, { asked: "haiku", task: "Review {previous}." })],
      agent: "demo:reviewer",
      expected: { agent: "demo:reviewer", task: "Review.", model: "haiku" },
    },
    {
      words: "another agent",
      entries: [changed(0)],
      agent: "scout",
      expected: { agent: "scout", task: "Review.", model: HAIKU },
    },
  ]) {
    test(`D-CPL4-04: the launch of ${words} has the model ${String(expected.model)}`, () => {
      // arrange
      const calls = createChangedCalls();
      calls.remember("one", entries);
      const input = { agent, task: "Review.", model: HAIKU };

      // act
      calls.restoreLaunch(launchOf("one", input));

      // assert
      assert.deepStrictEqual(input, expected);
    });
  }

  for (const { words, event } of [
    { words: "of a call that did not change", event: launchOf("two", launchInput()) },
    { words: "without a call around it", event: launchOf(undefined, launchInput()) },
    { words: "of another tool", event: launchOf("one", launchInput(), "bash") },
    { words: "without an agent", event: launchOf("one", { model: HAIKU }) },
    {
      words: "on another model",
      event: launchOf("one", { agent: "demo:reviewer", model: "faux/other" }),
    },
  ]) {
    test(`D-CPL4-04: a launch ${words} stays as it is`, () => {
      // arrange
      const calls = createChangedCalls();
      calls.remember("one", [changed(0)]);
      const before = structuredClone(event);

      // act
      calls.restoreLaunch(event);

      // assert
      assert.deepStrictEqual(event, before);
    });
  }
});

function launchInput(): Record<string, unknown> {
  return { agent: "demo:reviewer", model: HAIKU };
}
