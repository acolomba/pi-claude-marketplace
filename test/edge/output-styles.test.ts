import assert from "node:assert/strict";
import { test } from "node:test";

import { registerOutputStyles } from "../../extensions/pi-claude-marketplace/edge/output-styles.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { pluginRecord, seedState, stateFor } from "../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../platform/mock-pi.ts";

const ROLE =
  "You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.";
const CONTEXT = "\n\n<tools>\nRead\n</tools>\n\n<project_context>\nUse tabs.\n</project_context>";

test("replaces only Pi's coding role and keeps custom instructions intact", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "style-prompt-");
  const { pi, events } = makeMockPi([]);
  const { ctx } = makeCtx(cwd);
  registerOutputStyles(pi);
  const start = events.get("before_agent_start")?.[0];
  assert.ok(start);
  const style = {
    name: "demo:Short",
    description: "",
    prompt: "Be brief.",
    forceForPlugin: true,
    keepCodingInstructions: false,
  };
  const user = locationsFor("user", cwd);

  // act
  const unchanged = await start({ systemPrompt: ROLE }, ctx);
  await seedState(
    user.extensionRoot,
    stateFor("user", cwd, {
      demo: { ...pluginRecord("demo", true), outputStyles: [style] },
    }),
  );
  const replaced = await start({ systemPrompt: ROLE + CONTEXT, systemPromptOptions: {} }, ctx);
  const custom = { customPrompt: "Review the code.", appendSystemPrompt: "Keep examples." };
  const appended = await start(
    { systemPrompt: "Review the code." + CONTEXT, systemPromptOptions: custom },
    ctx,
  );
  const forced = await start(
    {
      systemPrompt: "Follow the plan.",
      systemPromptOptions: { forceSystemPrompt: "Follow the plan." },
    },
    ctx,
  );
  const unknown = { appendSystemPrompt: "" };
  await start({ systemPrompt: "A different preamble.", systemPromptOptions: unknown }, ctx);
  await seedState(
    user.extensionRoot,
    stateFor("user", cwd, {
      demo: {
        ...pluginRecord("demo", true),
        outputStyles: [{ ...style, keepCodingInstructions: true }],
      },
    }),
  );
  const options = { appendSystemPrompt: "" };
  const kept = await start({ systemPrompt: ROLE + CONTEXT, systemPromptOptions: options }, ctx);

  // assert
  assert.strictEqual(unchanged, undefined);
  assert.deepStrictEqual(replaced, { systemPrompt: "Be brief." + CONTEXT });
  assert.strictEqual(appended, undefined);
  assert.deepStrictEqual(custom, {
    customPrompt: "Review the code.",
    appendSystemPrompt: "Keep examples.\n\nBe brief.",
  });
  assert.deepStrictEqual(forced, { systemPrompt: "Follow the plan.\n\nBe brief." });
  assert.deepStrictEqual(unknown, { appendSystemPrompt: "Be brief." });
  assert.strictEqual(kept, undefined);
  assert.deepStrictEqual(options, { appendSystemPrompt: "Be brief." });
});
