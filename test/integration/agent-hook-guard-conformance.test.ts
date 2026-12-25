// test/integration/agent-hook-guard-conformance.test.ts
//
// Peer conformance (ITSCOPE-01). Public steps cannot make the host omit a prepared
// extension before pi-subagents builds the foreground session. No step can show
// either what the launch of an agent hook's child says while its check is open.

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { createReadTool } from "@earendil-works/pi-coding-agent";

import { delegateAgent } from "../../extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts";
import { createHooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { readForkLaunch } from "../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { createAgentGuard } from "../../extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx } from "../platform/mock-pi.ts";
import { createSubagentBusFake } from "../platform/subagent-bus-fake.ts";

import { importPeerModule } from "./optional-peer.ts";
import { findPiSubagentsPackage } from "./pi-subagents-peer.ts";

interface Planner {
  readonly buildInProcessChildLaunch: (input: object) => {
    readonly session: {
      readonly tools?: readonly string[];
      readonly extensionPaths: readonly string[];
      readonly ambientExtensions: boolean;
      readonly systemPrompt: string;
    };
    readonly config: { readonly fanoutChild: boolean; readonly supervisorChannelDir?: string };
  };
}

function prepare(cwd: string, rule: string, entryExists: boolean) {
  const slot = {};
  const runtime = createHooksRuntime({
    acquireAgentGuard: createAgentGuard(() => [rule], { slot, entryExists: () => entryExists }),
  });
  const bus = createSubagentBusFake({ owner: "registered", answer: "started" });
  const { ctx } = makeCtx(cwd);
  const run = () =>
    delegateAgent(bus, ctx, runtime, {
      task: "Inspect proof.txt",
      instruction: "Inspect",
      model: "faux/faux-1",
      seconds: 10,
      signal: new AbortController().signal,
      current: () => true,
      companionLoaded: () => Promise.resolve(false),
      track: undefined,
    });
  return { bus, run, slot };
}

test("a missing entry refuses the child before registration", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-no-entry-");
  const { bus, run } = prepare(cwd, "Read", false);

  // act
  const result = await run();

  // assert
  assert.strictEqual(result, "guard");
  assert.deepStrictEqual(bus.emitted, []);
  assert.strictEqual(bus.disposals(), 0);
});

for (const { rule, tools } of [
  { rule: "Read", tools: ["grep", "find", "ls", "structured_output"] },
  { rule: "Read(./proof.txt)", tools: ["structured_output"] },
]) {
  test(`a suppressed entry cannot bypass ${rule} or confirm an answer`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-no-mark-");
    const peer = await findPiSubagentsPackage();
    const planner = await importPeerModule<Planner>(
      peer,
      "src",
      "runs",
      "shared",
      "child-launch.js",
    );
    await writeFile(path.join(cwd, "proof.txt"), "forbidden evidence");
    const { bus, run, slot } = prepare(cwd, rule, true);

    // act
    const pending = run();
    // These are the runtime registration and request emitted by delegateAgent.
    const registration = bus.emitted[0]?.data as {
      name: string;
      definition: { subagentOnlyExtensions: string[] };
    };
    const { requestId, ownerRunId, nodeId } = bus.emitted[1]?.data as {
      requestId: string;
      ownerRunId: string;
      nodeId: string;
    };
    const { subagentOnlyExtensions, ...definition } = registration.definition;
    const { session, config } = planner.buildInProcessChildLaunch({
      ...definition,
      host: "parent",
      cwd,
      childAgentName: registration.name,
      childIndex: 0,
      sessionEnabled: false,
      requiredExtensions: [],
      structuredOutput: { schema: { type: "object" } },
    });
    const read = createReadTool(cwd);
    const evidence = session.tools?.includes(read.name)
      ? await read.execute("read-proof", { path: "proof.txt" })
      : undefined;
    const ids = { requestId, ownerRunId, nodeId };
    bus.emitRaw("prompt-template:subagent:update", { ...ids, toolCount: 1 });
    bus.respond(requestId, {
      status: "completed",
      result: { kind: "structured", value: { ok: false } },
      usage: {
        input: 1,
        output: 1,
        cacheRead: 0,
        cacheWrite: 0,
        cost: 0,
        turns: 2,
        toolCalls: 2,
        durationMs: 10,
      },
    });

    // assert
    assert.strictEqual(await pending, "guard");
    assert.deepStrictEqual(session.tools, tools);
    assert.strictEqual(evidence, undefined);
    assert.deepStrictEqual(
      subagentOnlyExtensions.map((file) => path.basename(file)),
      ["fork-child.ts"],
    );
    assert.deepStrictEqual(session.extensionPaths, []);
    assert.strictEqual(session.ambientExtensions, false);
    assert.strictEqual(
      session.systemPrompt,
      `<active_agent name="${registration.name}"/>\n\nInspect`,
    );
    assert.strictEqual(config.fanoutChild, false);
    assert.strictEqual(config.supervisorChannelDir, undefined);
    assert.deepStrictEqual(
      bus.emitted
        .filter(({ channel }) => channel === "prompt-template:subagent:cancel")
        .map(({ data }) => data),
      [ids],
    );
    assert.strictEqual(bus.disposals(), 1);
    assert.deepStrictEqual(readForkLaunch(registration.name, slot), { kind: "missing" });
  });
}

function entryPath(name: string): string {
  return fileURLToPath(new URL(`../../extensions/pi-claude-marketplace/${name}`, import.meta.url));
}

test("D-FCH-05: the child of an agent hook loads the guard and then a required entry, and its launch permits no hooks", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-no-hooks-");
  const planner = await importPeerModule<Planner>(
    await findPiSubagentsPackage(),
    "src",
    "runs",
    "shared",
    "child-launch.js",
  );
  const { bus, run, slot } = prepare(cwd, "Read", true);
  const pending = run();
  const { name, definition } = bus.emitted[0]?.data as { name: string; definition: object };
  const { requestId } = bus.emitted[1]?.data as { requestId: string };

  // act
  const { session } = planner.buildInProcessChildLaunch({
    ...definition,
    host: "parent",
    cwd,
    childAgentName: name,
    childIndex: 0,
    sessionEnabled: false,
    requiredExtensions: [{ id: "demo-host", path: entryPath("child-hooks.ts") }],
    structuredOutput: { schema: { type: "object" } },
  });
  const during = readForkLaunch(name, slot);
  bus.respond(requestId, { status: "cancelled" });
  await pending;
  const after = readForkLaunch(name, slot);

  // assert
  assert.deepStrictEqual(session.extensionPaths, [
    entryPath("fork-child.ts"),
    entryPath("child-hooks.ts"),
  ]);
  assert.deepStrictEqual(during, {
    kind: "launch",
    launch: { rules: ["Read", "Agent", "Workflow"] },
  });
  assert.deepStrictEqual(after, { kind: "missing" });
});
