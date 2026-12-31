import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { agentMetrics } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-metrics.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

const usage = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 };
const assistant = { role: "assistant", model: "a", provider: "faux", usage };

for (const [name, messages, expected] of [
  [
    "repeated models across switches",
    [{ role: "user" }, assistant, assistant, { ...assistant, model: "b" }, assistant],
    {
      hookAgentMetrics: {
        totalTokens: 10,
        usage: {
          input_tokens: 1,
          output_tokens: 2,
          cache_creation_input_tokens: 4,
          cache_read_input_tokens: 3,
        },
        modelsUsed: ["faux/a", "faux/b", "faux/a"],
      },
    },
  ],
  [
    "incomplete usage on the final request",
    [assistant, { role: "assistant", usage: { input: 1, output: 2, cacheWrite: 4 } }],
    {},
  ],
  ["missing output", [null, { ...assistant, usage: { input: 1 } }], {}],
  [
    "missing provider and cache data",
    [{ role: "assistant", model: "b", usage: { input: 1, output: 2 } }],
    {},
  ],
  ["no assistant messages", [], {}],
] as const) {
  test("reads final Agent metrics with " + name, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-metrics-");
    const file = path.join(cwd, "session.jsonl");
    const lines = [
      { type: "custom" },
      ...messages.map((message) => ({ type: "message", message })),
    ];
    await writeFile(
      file,
      lines
        .map((row, index) =>
          JSON.stringify({ ...row, id: String(index), parentId: String(index - 1) }),
        )
        .join("\n"),
    );

    // act
    const facts = await agentMetrics(file);

    // assert
    assert.deepStrictEqual(facts, expected);
  });
}
