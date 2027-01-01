import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  backgroundAgentId,
  bindBackgroundAgent,
  launchAgentId,
  requestAgentBinding,
  takeAgentBinding,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

test("the child and the launching call share one id, preserving other bindings", async (t) => {
  // arrange
  await createHermeticEnvironment(t, "agent-id-");
  const input = { options: { extensionBindings: { "other/1": "kept" } } };

  // act
  await bindBackgroundAgent(input);
  const env = {
    PI_SUBAGENT_CHILD: "1",
    PI_SUBAGENT_EXTENSION_BINDINGS: JSON.stringify(input.options.extensionBindings),
  };
  const id = backgroundAgentId(env, "session", "session");

  // assert
  assert.ok(id);
  assert.strictEqual(id, launchAgentId(input));
  assert.strictEqual(input.options.extensionBindings["other/1"], "kept");
  assert.strictEqual(backgroundAgentId(env, "session", "nested"), undefined);
  assert.strictEqual(backgroundAgentId(env, undefined, "session"), undefined);
  assert.strictEqual(backgroundAgentId({}, "session", "session"), undefined);
});

for (const [name, config, options] of [
  ["disabled", '{"disabledFeatures":["extension-bindings"]}', undefined],
  ["an unreadable config", "?", undefined],
  ["invalid options", "{}", false],
  ["invalid bindings", "{}", { extensionBindings: false }],
  ["oversized bindings", "{}", { extensionBindings: { "other/1": "x".repeat(16384) } }],
  [
    "all namespaces occupied",
    "{}",
    {
      extensionBindings: Object.fromEntries(
        Array.from({ length: 16 }, (_, index) => ["namespace" + String(index) + "/1", null]),
      ),
    },
  ],
  [
    "the maximum property count",
    "{}",
    {
      extensionBindings: {
        "other/1": Object.fromEntries(Array.from({ length: 255 }, (_, index) => [index, null])),
      },
    },
  ],
] as const) {
  test("leaves a call alone with " + name, async (t) => {
    // arrange
    const { agentDir } = await createHermeticEnvironment(t, "agent-id-");
    const dir = path.join(agentDir, "extensions", "subagent");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "config.json"), config);
    const input = { options };

    // act
    await bindBackgroundAgent(input);

    // assert
    assert.deepStrictEqual(input, { options });
    assert.strictEqual(launchAgentId(input), undefined);
  });
}

test("ignores missing or invalid ids", () => {
  // act
  const ids = [undefined, "?", '{"pi-claude-marketplace-agent/1":"arbitrary"}'].map((text) =>
    backgroundAgentId({ PI_SUBAGENT_CHILD: "1", PI_SUBAGENT_EXTENSION_BINDINGS: text }, "s", "s"),
  );

  // assert
  assert.deepStrictEqual(ids, [undefined, undefined, undefined]);
  assert.strictEqual(launchAgentId(null), undefined);
});

test("adds options to a plain background call", async (t) => {
  // arrange
  await createHermeticEnvironment(t, "agent-id-");
  const input = { agent: "reviewer", async: true };

  // act
  await bindBackgroundAgent(input);

  // assert
  assert.ok(launchAgentId(input));
});

test("a binding request follows only the original input until the last tool handler", () => {
  // arrange
  const input = { agent: "reviewer" };

  // act
  requestAgentBinding(input);
  const found = [takeAgentBinding({ ...input }), takeAgentBinding(input), takeAgentBinding(input)];

  // assert
  assert.deepStrictEqual(found, [false, true, false]);
});
