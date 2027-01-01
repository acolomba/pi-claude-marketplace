import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { registerAgentRuntime } from "../../extensions/pi-claude-marketplace/edge/agent-runtime.ts";
import {
  claimForkChild,
  forkLimit,
  setForkLaunch,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  plainRow,
  sameGrantForms,
  writeAgent,
  writeIndex,
} from "../bridges/agents/agent-grant-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { ChildSource } from "../../extensions/pi-claude-marketplace/edge/agent-runtime.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

type Listener = (event: unknown, ctx: ExtensionContext) => unknown;

const TOOL_TURN = { message: { role: "assistant", stopReason: "toolUse" }, toolResults: [{}] };
const GENERATED = "pi-claude-marketplace-demo-plain";

async function install(cwd: string, scope: "user" | "project", lines: string, builtin = false) {
  const locations = locationsFor(scope, cwd);
  const file = path.join(locations.agentsDir, GENERATED + ".md");
  await writeAgent(
    file,
    `---\nname: demo:plain\ndescription: Review\naliases: ${GENERATED}\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n\n<!-- pi-claude-marketplace:${scope}:${GENERATED} -->\nReview.`,
  );
  const frontmatter = `---\n${lines}\n---\n`;
  const grant = { frontmatter, warnings: [], droppedTools: [] };
  await writeIndex(locations, [
    {
      ...plainRow(file),
      declaredName: "demo:plain",
      ...(builtin
        ? { mcpImplementation: "builtin" as const, mcpForms: { builtin: grant } }
        : sameGrantForms(frontmatter)),
    },
  ]);
}

async function child(t: TestContext, source: ChildSource, lines: string, builtin = false) {
  const { cwd } = await createHermeticEnvironment(t, "runtime-");
  await install(cwd, "user", lines, builtin);
  const listeners = new Map<string, Listener>();
  const windows: number[] = [];
  const aborted: string[] = [];
  const pi = {
    on: (name: string, listener: Listener) => {
      listeners.set(name, listener);
    },
    setModel: ({ contextWindow }: { contextWindow: number }) => {
      windows.push(contextWindow);
      return Promise.resolve(true);
    },
  } as unknown as ExtensionAPI;
  const ctx = {
    cwd,
    isProjectTrusted: () => false,
    sessionManager: {},
    model: { contextWindow: 200000, api: "anthropic-messages" },
    abort: () => {
      aborted.push("abort");
    },
  } as unknown as ExtensionContext;
  registerAgentRuntime(pi, source);
  function fire(name: string, event: unknown, context = ctx) {
    const call = listeners.get(name);
    assert.ok(call);
    return call(event, context);
  }

  return {
    fire,
    ctx,
    aborted,
    windows,
    start(name: string, scope = "user", folder = cwd) {
      const prompt =
        scope === "" ? "Review." : `<!-- pi-claude-marketplace:${scope}:${GENERATED} -->\nReview.`;
      return fire(
        "before_agent_start",
        {
          systemPrompt: prompt,
          systemPromptOptions: { customPrompt: `<active_agent name="${name}"/>\n\n${prompt}` },
        },
        { ...ctx, cwd: folder },
      );
    },
  };
}

test("only a still-running tool loop stops on the last allowed turn", async (t) => {
  // arrange
  const agent = await child(
    t,
    { lane: "child", projectTrusted: true },
    "name: demo:plain\nmaxTurns: 2\nautoCompactWindow: 100000\ncacheTtl: 1h",
  );
  const payload = { system: [{ cache_control: { type: "ephemeral" } }] };

  // act
  const answer = await agent.start("demo:plain");
  agent.fire("before_provider_request", { payload });
  agent.fire("turn_end", TOOL_TURN);
  agent.fire("turn_end", {
    message: { role: "assistant", stopReason: "stop" },
    toolResults: [],
  });
  const first = [...agent.aborted];
  await agent.start("demo:plain");
  agent.fire("turn_end", TOOL_TURN);
  agent.fire("turn_end", TOOL_TURN);
  const grant = agent.fire("tool_call", { toolName: "read", input: {} });

  // assert
  assert.deepStrictEqual(
    [answer, agent.windows, first, agent.aborted, grant],
    [{ systemPrompt: "Review." }, [100000, 100000], [], ["abort"], undefined],
  );
  assert.deepStrictEqual(payload, {
    system: [{ cache_control: { type: "ephemeral", ttl: "1h" } }],
  });
});

test("a waiting fork keeps the reason when the companion reports a generic abort", async (t) => {
  // arrange
  const slot = {};
  setForkLaunch("waiting", { rules: [], hooks: { claudeAgent: "demo:plain" } }, slot);
  const agent = await child(t, { lane: "fork", slot }, "maxTurns: 1", true);

  // act
  await agent.start("waiting");
  agent.fire("turn_end", { message: { role: "assistant", stopReason: "error" }, toolResults: [] });
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual([agent.aborted, forkLimit("waiting", slot)], [["abort"], 1]);
});

test("a background fork uses its binding without widening a model or changing another API", async (t) => {
  // arrange
  const agent = await child(
    t,
    { lane: "background", backgroundAgent: "demo:plain" },
    "maxTurns: 1\nautoCompactWindow: 300000\nnumericEffort: true",
  );
  const payload = { output_config: { effort: "medium" } };

  // act
  await agent.start("detached");
  agent.fire("before_provider_request", { payload }, { ...agent.ctx, model: undefined });
  agent.fire("turn_end", TOOL_TURN);
  const first = [...agent.aborted];
  await agent.fire("before_agent_start", { systemPromptOptions: {} });
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual(
    [agent.windows, first, agent.aborted, payload],
    [[], ["abort"], ["abort"], { output_config: { effort: "medium" } }],
  );
});

test("an unknown agent and a child claimed by a fork get no ordinary handlers for their runs", async (t) => {
  // arrange
  const slot = {};
  const agent = await child(t, { lane: "child", slot }, "maxTurns: 1");

  // act
  const unknown = await agent.start("own");
  claimForkChild(agent.ctx.sessionManager, slot);
  const claimed = await agent.start("demo:plain");
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual([unknown, claimed, agent.aborted], [undefined, undefined, []]);
});

test("an absent launch and a hook guard do not select an agent, and Explore uses no files", async (t) => {
  // arrange
  const slot = {};
  const agent = await child(t, { lane: "fork", slot }, "maxTurns: 1");
  setForkLaunch("guard", { rules: [] }, slot);
  setForkLaunch("search", { rules: [], hooks: { claudeAgent: "Explore" } }, slot);

  // act
  const answers = await Promise.all(
    ["missing", "guard", "search"].map((name) => agent.start(name, "")),
  );

  // assert
  assert.deepStrictEqual(answers, [undefined, undefined, undefined]);
});

test("an unreadable generated block leaves the next request alone", async (t) => {
  // arrange
  const agent = await child(t, { lane: "background" }, "name: [missing");

  // act
  const result = await agent.start("demo:plain");

  // assert
  assert.strictEqual(result, undefined);
});

test("a fork appends the matching agent's notes after its own instructions", async (t) => {
  const agent = await child(
    t,
    { lane: "background", backgroundAgent: "demo:plain" },
    "memory: {scope: project, path: demo-plain}",
  );
  const file = path.join(agent.ctx.cwd, ".pi", "agent-memory", "demo-plain", "MEMORY.md");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "Earlier review.");
  const answer = await agent.start("detached", "");
  assert.deepStrictEqual(answer, {
    systemPrompt: `Review.\n\nAgent memory (${file}):\nEarlier review.`,
  });
});

test("a retry consumes no turn and a continuing tool loop stays stopped past the limit", async (t) => {
  // arrange
  const agent = await child(t, { lane: "child" }, "maxTurns: 2");
  await agent.start("demo:plain");

  // act
  agent.fire("turn_end", {
    message: { role: "assistant", stopReason: "aborted" },
    toolResults: [],
  });
  agent.fire("turn_end", TOOL_TURN);
  agent.fire("turn_end", { message: { role: "assistant", stopReason: "error" }, toolResults: [] });
  const before = [...agent.aborted];
  agent.fire("turn_end", TOOL_TURN);
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual([before, agent.aborted], [[], ["abort", "abort"]]);
});

for (const lane of ["child", "background"] as const) {
  test(`a ${lane} start below a project uses the selected file even with identical agent names`, async (t) => {
    // arrange
    const agent = await child(t, { lane, projectTrusted: true }, "maxTurns: 2");
    const root = agent.ctx.cwd;
    await install(root, "project", "maxTurns: 1");
    const sub = path.join(root, "sub");
    await mkdir(sub);

    // act
    await agent.start("demo:plain", "project", sub);
    agent.fire("turn_end", TOOL_TURN);
    const project = [...agent.aborted];
    await agent.start("demo:plain", "user", root);
    agent.fire("turn_end", TOOL_TURN);
    const user = [...agent.aborted];
    agent.fire("turn_end", TOOL_TURN);

    // assert
    assert.deepStrictEqual(
      [project, user, agent.aborted],
      [["abort"], ["abort"], ["abort", "abort"]],
    );
  });
}

test("a shadowing file cannot inherit an installed agent's settings", async (t) => {
  // arrange
  const agent = await child(t, { lane: "child" }, "maxTurns: 1");
  const locations = locationsFor("user", agent.ctx.cwd);
  const folder = locations.agentsDir;
  await writeIndex(locations, [
    {
      ...plainRow(path.join(folder, GENERATED + ".md")),
      ...sameGrantForms("---\nmaxTurns: 1\n---\n"),
    },
  ]);
  await writeAgent(
    path.join(folder, "zzz.md"),
    `---\nname: demo:plain\ndescription: Mine\n---\n<!-- pi-claude-marketplace:user:${GENERATED} -->\nReview.`,
  );

  // act
  const result = await agent.start("demo:plain");
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual([result, agent.aborted], [undefined, []]);
});

test("only a matching file binding activates settings through a generated alias", async (t) => {
  // arrange
  const agent = await child(t, { lane: "child" }, "maxTurns: 1");
  const tagged = `<active_agent name="${GENERATED}"/>\n\n`;
  const marker = "<!-- pi-claude-marketplace:user:pi-claude-marketplace-other-file -->\n";

  // act
  const wrong = await agent.fire("before_agent_start", {
    systemPrompt: marker + "Review.",
    systemPromptOptions: { appendSystemPrompt: tagged + marker + "Review." },
  });
  agent.fire("turn_end", TOOL_TURN);
  const unbound = await agent.start("demo:plain", "");
  agent.fire("turn_end", TOOL_TURN);
  const before = [...agent.aborted];
  const matching = await agent.start(GENERATED);
  agent.fire("turn_end", TOOL_TURN);

  // assert
  assert.deepStrictEqual(
    [wrong, unbound, before, matching, agent.aborted],
    [undefined, undefined, [], { systemPrompt: "Review." }, ["abort"]],
  );
});
