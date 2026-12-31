import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  needsAgentRewrite,
  rewriteAgents,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { preparePluginUpdate } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import {
  assertUpdateNamesFree,
  swapPluginUpdate,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts";
import { loadAgentsIndex } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  AgentTargetOccupiedError,
  WorkflowTargetOccupiedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  PluginUpdateConcurrencyError,
  PluginUpdatePhase3Error,
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  createRemovalOps,
  pathExists,
} from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";
import { savedKey } from "../scope-state-seeds.ts";

// The flow suite supplies the real bridge, filesystem, rollback, and
// state-ledger fixtures while this mirrored owner pair proves they execute
// through the extracted swap module.
import { seedCollidingSkills, seedPathMarketplace, withHermeticHome } from "./update-flow.test.ts";

import type { AgentHookFlags } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts";
import type { McpToolHookFlags } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { MaterializationPolicy } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type {
  DirectThreePhaseArgs,
  ThreePhaseArgs,
  ThreePhaseArgsBase,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts";
import type { AgentsIndexRow } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

/** `update`'s knobs on the shared runner (D-18-04). */
const UPDATE_POLICY = {
  refreshSource: true,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

// D-18-04: a caller names its verb's policy; omitting it does not compile.
void (true satisfies undefined extends Parameters<typeof swapPluginUpdate>[2] ? false : true);
// D-P3-11: every builder names the run's MCP implementation; omitting it does not compile.
void (true satisfies undefined extends ThreePhaseArgsBase["mcpImplementation"] ? false : true);

/**
 * Seed a legacy pre-migration agent target, its index row, an unrelated
 * owned agent that must survive untouched, and the installed record the
 * migration reads. Shared by every AGENT-01 update case below so each one
 * states only the behavior it drives, not this fixture.
 */
async function seedLegacyAgentUpdate(t: TestContext, coexist: boolean) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const cwd = await mkdtemp(path.join(tmpdir(), "update-agent-migration-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: {
      hello: {
        version: "2.0.0",
        hasSkill: false,
        agents: [
          {
            sourceName: "hello-reviewer",
            description: "Prefixed reviewer",
            body: "Prefixed body.\n",
          },
          ...(coexist
            ? [{ sourceName: "reviewer", description: "Reviewer", body: "Short body.\n" }]
            : []),
        ],
      },
    },
    installedVersions: { hello: "1.0.0" },
  });
  const locations = locationsFor("project", cwd);
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  const sourcePath = path.join(pluginRoot, "agents", "hello-reviewer.md");
  const oldTarget = path.join(locations.agentsDir, "pi-claude-marketplace-hello-reviewer.md");
  const newTarget = path.join(locations.agentsDir, "pi-claude-marketplace-hello-hello-reviewer.md");
  const otherTarget = path.join(locations.agentsDir, "pi-claude-marketplace-world-sentinel.md");
  const oldBytes = `---\nname: pi-claude-marketplace-hello-reviewer\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: hello-reviewer\n  sourcePath: ${sourcePath}\n---\n\nLegacy body.\n`;
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(oldTarget, oldBytes);
  await writeFile(otherTarget, "Other owner's sentinel.\n");
  const otherEntry = {
    plugin: "world",
    marketplace: "other",
    sourceAgent: "sentinel",
    generatedName: "pi-claude-marketplace-world-sentinel",
    sourcePath: otherTarget,
    targetPath: otherTarget,
    sourceHash: "b".repeat(64),
    droppedFields: [],
    droppedTools: [],
    warnings: [],
    ...sameGrantForms(PLAIN_BLOCK),
  };
  const oldIndex = {
    schemaVersion: 1,
    agents: [
      otherEntry,
      {
        plugin: "hello",
        marketplace: "mp",
        sourceAgent: "hello-reviewer",
        generatedName: "pi-claude-marketplace-hello-reviewer",
        sourcePath,
        targetPath: oldTarget,
        sourceHash: "a".repeat(64),
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...sameGrantForms(PLAIN_BLOCK),
      },
    ],
  };
  const oldIndexBytes = JSON.stringify(oldIndex);
  await writeFile(locations.agentsIndexPath, oldIndexBytes);
  const beforeState = await loadState(locations.extensionRoot);
  const oldRecord = beforeState.marketplaces.mp?.plugins.hello;
  assert.ok(oldRecord);
  oldRecord.resources = {
    skills: [],
    prompts: [],
    agents: ["pi-claude-marketplace-hello-reviewer"],
    workflows: [],
    mcpServers: [],
    hooks: [],
  };
  await saveState(locations.extensionRoot, beforeState);
  const options = {
    plugin: "hello",
    marketplace: "mp",
    scope: "project",
    cwd,
    locations,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    env: {},
    cascade: true,
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  } as const;
  return {
    locations,
    pluginRoot,
    oldTarget,
    newTarget,
    otherTarget,
    oldBytes,
    oldIndexBytes,
    otherEntry,
    oldRecord,
    options,
  };
}

/**
 * Assert a successful AGENT-01 migration: the staged names, the regenerated
 * agent bytes, the rebuilt index, the untouched foreign entry, and the
 * updated install record. Shared by every case that reaches a successful
 * swap, whether on the first attempt or after a retry.
 */
async function assertAgentsMigrated(params: {
  readonly outcome: Awaited<ReturnType<typeof swapPluginUpdate>>;
  readonly coexist: boolean;
  readonly fixture: Awaited<ReturnType<typeof seedLegacyAgentUpdate>>;
}): Promise<void> {
  const { outcome, coexist, fixture } = params;
  const { locations, pluginRoot, oldTarget, otherTarget, otherEntry, oldRecord } = fixture;
  const expectedNames = coexist
    ? ["pi-claude-marketplace-hello-hello-reviewer", "pi-claude-marketplace-hello-reviewer"]
    : ["pi-claude-marketplace-hello-hello-reviewer"];
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    stagedAgentNames: expectedNames,
    stagedMcpServerNames: [],
    declaresAgents: true,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  const expectedAgents = [
    {
      sourceName: "hello-reviewer",
      generatedName: "pi-claude-marketplace-hello-hello-reviewer",
      description: "Prefixed reviewer",
      body: "Prefixed body.\n",
    },
    ...(coexist
      ? [
          {
            sourceName: "reviewer",
            generatedName: "pi-claude-marketplace-hello-reviewer",
            description: "Reviewer",
            body: "Short body.\n",
          },
        ]
      : []),
  ];
  const expectedEntries: AgentsIndexRow[] = [otherEntry];
  for (const agent of expectedAgents) {
    const agentSourcePath = path.join(pluginRoot, "agents", agent.sourceName + ".md");
    const targetPath = path.join(locations.agentsDir, agent.generatedName + ".md");
    const sourceBytes = `---\nname: ${agent.sourceName}\ndescription: ${agent.description}\ntools: Read,Grep\n---\n\n${agent.body}`;
    const frontmatter = `---\nname: hello:${agent.sourceName}\ndescription: ${agent.description}\naliases: ${agent.generatedName}\ntools: read,grep\nsystemPromptMode: replace\ninheritProjectContext: true\ninheritGlobalContext: true\ninheritSkills: false\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: ${agent.sourceName}\n  sourcePath: ${agentSourcePath}\n  droppedFields: []\n  droppedTools: []\n  warnings: []\n---\n`;
    expectedEntries.push({
      plugin: "hello",
      marketplace: "mp",
      sourceAgent: agent.sourceName,
      generatedName: agent.generatedName,
      declaredName: `hello:${agent.sourceName}`,
      sourcePath: agentSourcePath,
      targetPath,
      sourceHash: createHash("sha256").update(sourceBytes).digest("hex"),
      droppedFields: [],
      droppedTools: [],
      warnings: [],
      ...sameGrantForms(frontmatter),
    });
    assert.strictEqual(await readFile(targetPath, "utf8"), `${frontmatter}\n${agent.body}`);
  }

  assert.deepStrictEqual(JSON.parse(await readFile(locations.agentsIndexPath, "utf8")), {
    schemaVersion: 1,
    agents: expectedEntries,
  });
  assert.strictEqual(await readFile(otherTarget, "utf8"), "Other owner's sentinel.\n");
  const state = await loadState(locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, {
    ...oldRecord,
    version: "2.0.0",
    resolvedSource: pluginRoot,
    compatibility: { installable: true, notes: [], supported: ["agents"], unsupported: [] },
    compatibilityBasis: "neutral",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    resources: {
      skills: [],
      prompts: [],
      agents: expectedNames,
      mcpServers: [],
      hooks: [],
      workflows: [],
    },
    updatedAt: "2026-01-02T00:00:00.001Z",
  });
  if (!coexist) {
    await assert.rejects(readFile(oldTarget), { code: "ENOENT" });
  }
}

for (const scenario of ["prefixed", "coexistence"] as const) {
  test(`AGENT-01: update migrates legacy agents for ${scenario}`, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const coexist = scenario === "coexistence";
      const fixture = await seedLegacyAgentUpdate(t, coexist);
      const preflight = await preparePluginUpdate({ ...fixture.options, policy: UPDATE_POLICY });
      assert.ok(!("partition" in preflight));

      // act
      const outcome = await swapPluginUpdate(fixture.options, preflight, UPDATE_POLICY);

      // assert
      await assertAgentsMigrated({ outcome, coexist, fixture });
    });
  });
}

test("AGENT-01 / NFR-3: update refuses an occupied agent target before its intent mark and the retry migrates once it is freed", async (t) => {
  await withHermeticHome(async () => {
    // arrange
    const fixture = await seedLegacyAgentUpdate(t, false);
    const { locations, newTarget, oldTarget, oldBytes, oldIndexBytes, options } = fixture;
    const preflight = await preparePluginUpdate({ ...options, policy: UPDATE_POLICY });
    assert.ok(!("partition" in preflight));
    await writeFile(newTarget, "Foreign new target.\n");
    const stateBefore = await readFile(locations.stateJsonPath, "utf8");

    // act & assert
    await assert.rejects(swapPluginUpdate(options, preflight, UPDATE_POLICY), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, message: error.message, cause: error.cause },
        {
          name: "AgentTargetOccupiedError",
          message: `Cannot replace agent target with non-previous content at ${path.basename(newTarget)}`,
          cause: undefined,
        },
      );
      return true;
    });
    assert.strictEqual(await readFile(oldTarget, "utf8"), oldBytes);
    assert.strictEqual(await readFile(newTarget, "utf8"), "Foreign new target.\n");
    assert.strictEqual(await readFile(locations.agentsIndexPath, "utf8"), oldIndexBytes);
    assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBefore);

    // arrange: the occupying file is gone, so the retry can replace it
    await rm(newTarget);
    const retryPreflight = await preparePluginUpdate({ ...options, policy: UPDATE_POLICY });
    assert.ok(!("partition" in retryPreflight));

    // act
    const outcome = await swapPluginUpdate(options, retryPreflight, UPDATE_POLICY);

    // assert
    await assertAgentsMigrated({ outcome, coexist: false, fixture });
  });
});

test("D-PL4-04: assertUpdateNamesFree admits a candidate whose agent targets are free and writes nothing", async (t) => {
  await withHermeticHome(async () => {
    // arrange
    const fixture = await seedLegacyAgentUpdate(t, false);
    const { locations, newTarget, oldTarget, oldBytes, oldIndexBytes, options } = fixture;
    const preflight = await preparePluginUpdate({ ...options, policy: UPDATE_POLICY });
    assert.ok(!("partition" in preflight));
    const stateBefore = await readFile(locations.stateJsonPath, "utf8");

    // act & assert
    await assert.doesNotReject(assertUpdateNamesFree(options, preflight));
    assert.strictEqual(await readFile(oldTarget, "utf8"), oldBytes);
    assert.strictEqual(await readFile(locations.agentsIndexPath, "utf8"), oldIndexBytes);
    assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBefore);
    await assert.rejects(readFile(newTarget), { code: "ENOENT" });
  });
});

test("D-PL4-04: assertUpdateNamesFree refuses a candidate whose new agent target holds a user's file, before anything changes", async (t) => {
  await withHermeticHome(async () => {
    // arrange
    const fixture = await seedLegacyAgentUpdate(t, false);
    const { locations, newTarget, oldTarget, oldBytes, oldIndexBytes, options } = fixture;
    await writeFile(newTarget, "User's own agent.\n");
    const preflight = await preparePluginUpdate({ ...options, policy: UPDATE_POLICY });
    assert.ok(!("partition" in preflight));
    const stateBefore = await readFile(locations.stateJsonPath, "utf8");

    // act & assert
    await assert.rejects(assertUpdateNamesFree(options, preflight), (error: unknown) => {
      assert.ok(error instanceof AgentTargetOccupiedError);
      assert.strictEqual(error.targetPath, newTarget);
      return true;
    });
    assert.strictEqual(await readFile(oldTarget, "utf8"), oldBytes);
    assert.strictEqual(await readFile(newTarget, "utf8"), "User's own agent.\n");
    assert.strictEqual(await readFile(locations.agentsIndexPath, "utf8"), oldIndexBytes);
    assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBefore);
  });
});

/** Cascade-mode swap arguments for `hello@mp` in the project scope of `cwd`. */
function cascadeSwapArgs(cwd: string): ThreePhaseArgsBase & { readonly cascade: true } {
  return {
    plugin: "hello",
    marketplace: "mp",
    scope: "project",
    cwd,
    locations: locationsFor("project", cwd),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    env: {},
    cascade: true,
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  };
}

test("D-18-06: a partially available candidate's swap records the plugin as not installable with its dropped kinds", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-partial-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  await mkdir(path.join(marketplaceRoot, "plugins", "hello", "themes"), { recursive: true });
  const args = cascadeSwapArgs(cwd);
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  const state = await loadState(args.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello?.compatibility, {
    installable: false,
    notes: ["contains themes"],
    supported: ["skills"],
    unsupported: ["themes"],
  });
});

const PREVIOUS_MCP_SERVER_CONFIGS = [{ name: "old", config: { command: "old-server" } }];

/**
 * MREC-01: seeds `hello` 1.0.0 -> 2.0.0, gives the 1.0.0 record the given
 * MCP fields, and writes the 2.0.0 declaration's `.mcp.json` and manifest
 * servers.
 */
async function seedMcpRecordUpdate(
  cwd: string,
  previous: { readonly mcpBundle?: true },
  declaration: { readonly mcpJson: object; readonly manifestServers?: unknown },
): Promise<ThreePhaseArgsBase & { readonly cascade: true }> {
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    JSON.stringify({ mcpServers: declaration.mcpJson }),
  );
  if (declaration.manifestServers !== undefined) {
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "hello", version: "2.0.0", mcpServers: declaration.manifestServers }),
    );
  }

  const args = cascadeSwapArgs(cwd);
  const state = await loadState(args.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.mcpServerConfigs = PREVIOUS_MCP_SERVER_CONFIGS;
  if (previous.mcpBundle === true) {
    record.mcpBundle = true;
  }

  await saveState(args.locations.extensionRoot, state);
  return args;
}

test("MREC-01 / D-MB-04: an all-success swap records the new version's declared MCP servers and its bundle flag", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-records-");
  const args = await seedMcpRecordUpdate(
    cwd,
    {},
    {
      mcpJson: { srv: { command: "${CLAUDE_PLUGIN_ROOT}/bin/server" } },
      manifestServers: ["./server.mcpb", { live: { type: "ws", url: "wss://mcp.example.com/ws" } }],
    },
  );
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      mcpServerConfigs: record?.mcpServerConfigs,
      mcpBundle: record?.mcpBundle,
      hasCompatibilityBasis: record !== undefined && Object.hasOwn(record, "compatibilityBasis"),
    },
    {
      partition: "updated",
      mcpServerConfigs: [
        { name: "srv", config: { command: "${CLAUDE_PLUGIN_ROOT}/bin/server" } },
        { name: "live", config: { type: "ws", url: "wss://mcp.example.com/ws" } },
      ],
      mcpBundle: true,
      hasCompatibilityBasis: true,
    },
  );
});

test("D-P3-10 / D-MB-07: an update to a candidate whose only server the adapter blocks carries Pi's built-in MCP", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-dependency-");
  const args = await seedMcpRecordUpdate(
    cwd,
    {},
    { mcpJson: { asker: { command: "node", bareElicitationCapability: true } } },
  );
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      stagedMcpServerNames: outcome.partition === "updated" && outcome.stagedMcpServerNames,
      declaresMcp: outcome.declaresMcp,
    },
    {
      partition: "updated",
      stagedMcpServerNames: [],
      declaresMcp: { kind: "mcp", runEvery: "builtin" },
    },
  );
});

const SSE_SERVER = { type: "sse", url: "http://127.0.0.1:9/sse" };

for (const { mcpImplementation, partialDegrade } of [
  { mcpImplementation: "builtin", partialDegrade: { kinds: ["mcpServers"], newlyDegraded: true } },
  { mcpImplementation: "adapter", partialDegrade: undefined },
  { mcpImplementation: "none", partialDegrade: undefined },
] as const) {
  test(`D-P3-11 / D-P3-12: a --partial update that adds an sse server reports ${partialDegrade === undefined ? "no degrade" : "a new degrade"} under ${mcpImplementation} and records the neutral verdict`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "update-swap-view-degrade-");
    const args = {
      ...(await seedMcpRecordUpdate(cwd, {}, { mcpJson: { events: SSE_SERVER } })),
      mcpImplementation,
    };
    const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
    assert.ok(!("partition" in preflight));

    // act
    const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

    // assert
    const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
    assert.deepStrictEqual(
      {
        partition: outcome.partition,
        partialDegrade: "partialDegrade" in outcome ? outcome.partialDegrade : undefined,
        compatibility: record?.compatibility,
      },
      {
        partition: "updated",
        partialDegrade,
        compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
      },
    );
  });
}

test("D-P3-12: a --partial update of a record that already drops its sse server under Pi's built-in MCP reports the degrade as not new", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-view-already-degraded-");
  const args = {
    ...(await seedMcpRecordUpdate(cwd, {}, { mcpJson: { events: SSE_SERVER } })),
    mcpImplementation: "builtin" as const,
  };
  const state = await loadState(args.locations.extensionRoot);
  const installed = state.marketplaces.mp?.plugins.hello;
  assert.ok(installed !== undefined);
  installed.mcpServerConfigs = [{ name: "events", config: SSE_SERVER }];
  await saveState(args.locations.extensionRoot, state);
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      partialDegrade: "partialDegrade" in outcome ? outcome.partialDegrade : undefined,
    },
    { partition: "updated", partialDegrade: { kinds: ["mcpServers"], newlyDegraded: false } },
  );
});

test("D-RG14-04: a --partial update that keeps the MCP tool hook of the record under Pi's built-in MCP reports the degrade as not new", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-view-mcp-tool-hook-");
  const args = {
    ...(await seedMcpRecordUpdate(cwd, {}, { mcpJson: {} })),
    mcpImplementation: "builtin" as const,
  };
  const hooksDir = path.join(cwd, "mp-src", "plugins", "hello", "hooks");
  await mkdir(hooksDir, { recursive: true });
  await writeFile(
    path.join(hooksDir, "hooks.json"),
    JSON.stringify({
      hooks: { Stop: [{ hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] }] },
    }),
  );
  const state = await loadState(args.locations.extensionRoot);
  const installed = state.marketplaces.mp?.plugins.hello;
  assert.ok(installed !== undefined);
  installed.mcpToolHook = true;
  await saveState(args.locations.extensionRoot, state);
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      partialDegrade: "partialDegrade" in outcome ? outcome.partialDegrade : undefined,
    },
    { partition: "updated", partialDegrade: { kinds: ["hooks"], newlyDegraded: false } },
  );
});

test("D-P3-12: a degrading swap whose prepared state no longer records the marketplace fails as removed and writes nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-view-marketplace-gone-");
  const args = {
    ...(await seedMcpRecordUpdate(cwd, {}, { mcpJson: { events: SSE_SERVER } })),
    mcpImplementation: "builtin" as const,
  };
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args, partial: true });
  assert.ok(!("partition" in preflight));
  const before = await readFile(args.locations.stateJsonPath, "utf8");

  // act & assert
  await assert.rejects(
    swapPluginUpdate(
      args,
      { ...preflight, state: { ...preflight.state, marketplaces: {} } },
      UPDATE_POLICY,
    ),
    (error: unknown) => {
      assert.ok(error instanceof PluginUpdateConcurrencyError);
      assert.deepStrictEqual(
        { kind: error.kind, plugin: error.plugin, marketplace: error.marketplace },
        { kind: "marketplace-removed", plugin: "hello", marketplace: "mp" },
      );
      return true;
    },
  );
  assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), before);
});

test("MREC-01: a swap to a version without a bundle records no bundle", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-bundle-drop-");
  const args = await seedMcpRecordUpdate(
    cwd,
    { mcpBundle: true },
    { mcpJson: { server1: { command: "node", args: ["s.js"] } } },
  );
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      mcpServerConfigs: record?.mcpServerConfigs,
      mcpBundle: record?.mcpBundle,
    },
    {
      partition: "updated",
      mcpServerConfigs: [{ name: "server1", config: { command: "node", args: ["s.js"] } }],
      mcpBundle: false,
    },
  );
});

test("MREC-01: a failed swap keeps the previous MCP servers beside the intent mark", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-records-failure-");
  const args = await seedMcpRecordUpdate(
    cwd,
    { mcpBundle: true },
    { mcpJson: { server1: { command: "node", args: ["s.js"] } } },
  );
  await mkdir(args.locations.skillsTargetDir, { recursive: true });
  await writeFile(path.join(args.locations.skillsTargetDir, "hello-tool"), "old-resource-tree");
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      notes: record?.compatibility.notes,
      mcpServerConfigs: record?.mcpServerConfigs,
      mcpBundle: record?.mcpBundle,
    },
    {
      partition: "failed",
      notes: ["update-in-progress"],
      mcpServerConfigs: PREVIOUS_MCP_SERVER_CONFIGS,
      mcpBundle: true,
    },
  );
});

const MODE_OPTION = { type: "string", title: "Mode", description: "The mode." } as const;

/** The user's config file with `options` saved for `hello@mp`. */
function savedHello(cwd: string, options: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({
    pluginConfigs: { [savedKey("hello@mp", path.join(cwd, "mp-src"))]: { options } },
  });
}

/**
 * D-PG10-15: seeds `hello` 1.0.0 -> 2.0.0, gives the 1.0.0 record the
 * `previous` options, and writes the 2.0.0 manifest with the `declared` ones.
 */
async function seedOptionsUpdate(
  cwd: string,
  previous: Record<string, unknown>,
  declared: Record<string, unknown> | undefined,
): Promise<ThreePhaseArgsBase & { readonly cascade: true }> {
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  await writeFile(
    path.join(marketplaceRoot, "plugins", "hello", ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: "hello",
      version: "2.0.0",
      ...(declared !== undefined && { userConfig: declared }),
    }),
  );
  const args = cascadeSwapArgs(cwd);
  const state = await loadState(args.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.userConfig = previous;
  await saveState(args.locations.extensionRoot, state);
  return args;
}

async function swapOptionsUpdate(
  args: ThreePhaseArgsBase & { readonly cascade: true },
): Promise<{ readonly partition: string; readonly record: PluginInstallRecord | undefined }> {
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  return { partition: outcome.partition, record };
}

test("D-PG10-15: an all-success swap records the options the new version declares", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-options-");
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    { mode: { ...MODE_OPTION, default: "slow" } },
  );

  // act
  const { partition, record } = await swapOptionsUpdate(args);

  // assert
  assert.deepStrictEqual(
    { partition, userConfig: record?.userConfig },
    { partition: "updated", userConfig: { mode: { ...MODE_OPTION, default: "slow" } } },
  );
});

test("D-PG10-15: a swap to a version that declares no options records null options", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-options-drop-");
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    undefined,
  );

  // act
  const { partition, record } = await swapOptionsUpdate(args);

  // assert
  assert.deepStrictEqual(
    { partition, userConfig: record?.userConfig },
    { partition: "updated", userConfig: null },
  );
});

/** Whether `file` is a regular file. A missing path or a parent that is a file reads as false. */
async function isRegularFile(file: string): Promise<boolean> {
  try {
    return (await stat(file)).isFile();
  } catch (error) {
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) {
      return false;
    }

    throw error;
  }
}

/**
 * D-RG6-07: swaps `hello` to 2.0.0, whose skill `tool` and command `scan` hold
 * the given texts, over a 1.0.0 record that holds the `previous` fields, and
 * returns the fork count it records, the outcome's agents dependency and
 * failed phases, and whether the new skill and command files are in place.
 * Each bridge named in `blocked` finds its commit target taken, so its commit
 * fails.
 */
async function swapForkUpdate(
  cwd: string,
  previous: Partial<PluginInstallRecord>,
  sources: { readonly skill: string; readonly command: string },
  blocked: readonly ("skills" | "commands")[] = [],
): Promise<{
  readonly hasForkCount: boolean;
  readonly forkCount: number | undefined;
  readonly declaresAgents: boolean | undefined;
  readonly failedPhases: readonly string[];
  readonly live: { readonly skill: boolean; readonly command: boolean };
}> {
  const args = await seedOptionsUpdate(cwd, {}, undefined);
  const state = await loadState(args.locations.extensionRoot);
  const stored = state.marketplaces.mp?.plugins.hello;
  assert.ok(stored !== undefined);
  Object.assign(stored, previous);
  await saveState(args.locations.extensionRoot, state);
  const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
  await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), sources.skill);
  await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
  await writeFile(path.join(pluginRoot, "commands", "scan.md"), sources.command);
  if (blocked.includes("skills")) {
    await mkdir(args.locations.skillsTargetDir, { recursive: true });
    await writeFile(path.join(args.locations.skillsTargetDir, "hello-tool"), "old-resource-tree");
  }

  if (blocked.includes("commands")) {
    await mkdir(path.join(args.locations.promptsTargetDir, "hello:scan.md", "old"), {
      recursive: true,
    });
  }

  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  return {
    hasForkCount: Object.hasOwn(record, "forkCount"),
    forkCount: record.forkCount,
    declaresAgents: "declaresAgents" in outcome ? outcome.declaresAgents : undefined,
    failedPhases:
      "phaseFailures" in outcome ? outcome.phaseFailures.map((failure) => failure.phase) : [],
    live: {
      skill: await isRegularFile(
        path.join(args.locations.skillsTargetDir, "hello-tool", "SKILL.md"),
      ),
      command: await isRegularFile(path.join(args.locations.promptsTargetDir, "hello:scan.md")),
    },
  };
}

test("D-RG6-07: a swap records the fork count of the new skills and commands and declares agents", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-count-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    {},
    {
      skill: "---\nname: tool\ncontext: fork\n---\nScan.\n",
      command: "---\ndescription: Scans.\ncontext: fork\n---\nScan.\n",
    },
  );

  // assert
  assert.deepStrictEqual(swapped, {
    hasForkCount: true,
    forkCount: 2,
    declaresAgents: true,
    failedPhases: [],
    live: { skill: true, command: true },
  });
});

test("D-RG6-07 / GEN-01: a swap whose new staging forks nothing removes the record's fork count", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-count-drop-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 1 },
    {
      skill: "---\nname: tool\ncontext: inline\n---\nScan.\n",
      command: "---\ndescription: Scans.\n---\nScan.\n",
    },
  );

  // assert
  assert.deepStrictEqual(swapped, {
    hasForkCount: false,
    forkCount: undefined,
    declaresAgents: false,
    failedPhases: [],
    live: { skill: true, command: true },
  });
});

const INLINE_SKILL = "---\nname: tool\n---\nScan.\n";
const FORKED_SKILL = "---\nname: tool\ncontext: fork\n---\nScan.\n";
const INLINE_COMMAND = "---\ndescription: Scans.\n---\nScan.\n";
const FORKED_COMMAND = "---\ndescription: Scans.\ncontext: fork\n---\nScan.\n";

test("D-RG6-07: a swap whose skills commit fails counts the new forking command on a record with no count", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-skills-failed-");

  // act
  const swapped = await swapForkUpdate(cwd, {}, { skill: INLINE_SKILL, command: FORKED_COMMAND }, [
    "skills",
  ]);

  // assert
  assert.deepStrictEqual(
    {
      hasForkCount: swapped.hasForkCount,
      forkCount: swapped.forkCount,
      failedPhases: swapped.failedPhases,
      live: swapped.live,
    },
    {
      hasForkCount: true,
      forkCount: 1,
      failedPhases: ["skills"],
      live: { skill: false, command: true },
    },
  );
});

test("D-RG6-07: a swap whose commands commit fails counts the new forking skill on a record with no count", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-commands-failed-");

  // act
  const swapped = await swapForkUpdate(cwd, {}, { skill: FORKED_SKILL, command: INLINE_COMMAND }, [
    "commands",
  ]);

  // assert
  assert.deepStrictEqual(
    {
      hasForkCount: swapped.hasForkCount,
      forkCount: swapped.forkCount,
      failedPhases: swapped.failedPhases,
      live: swapped.live,
    },
    {
      hasForkCount: true,
      forkCount: 1,
      failedPhases: ["commands"],
      live: { skill: true, command: false },
    },
  );
});

test("D-RG6-07: a swap whose skills commit alone fails keeps the old count when the new staging forks nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-skills-failed-old-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 1 },
    { skill: INLINE_SKILL, command: INLINE_COMMAND },
    ["skills"],
  );

  // assert
  assert.deepStrictEqual(
    {
      hasForkCount: swapped.hasForkCount,
      forkCount: swapped.forkCount,
      failedPhases: swapped.failedPhases,
      live: swapped.live,
    },
    {
      hasForkCount: true,
      forkCount: 1,
      failedPhases: ["skills"],
      live: { skill: false, command: true },
    },
  );
});

test("D-RG6-07: a swap whose commands commit alone fails keeps the old count when the new staging forks nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-commands-failed-old-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 1 },
    { skill: INLINE_SKILL, command: INLINE_COMMAND },
    ["commands"],
  );

  // assert
  assert.deepStrictEqual(
    {
      hasForkCount: swapped.hasForkCount,
      forkCount: swapped.forkCount,
      failedPhases: swapped.failedPhases,
      live: swapped.live,
    },
    {
      hasForkCount: true,
      forkCount: 1,
      failedPhases: ["commands"],
      live: { skill: true, command: false },
    },
  );
});

test("D-RG6-07: a swap whose skills and commands commits both fail keeps the old count when the new staging forks nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-both-failed-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 2 },
    { skill: INLINE_SKILL, command: INLINE_COMMAND },
    ["skills", "commands"],
  );

  // assert
  assert.deepStrictEqual(
    { hasForkCount: swapped.hasForkCount, forkCount: swapped.forkCount },
    { hasForkCount: true, forkCount: 2 },
  );
});

test("D-RG6-07: a swap whose skills and commands commits both fail adds the new forks to the old count", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-both-failed-new-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 1 },
    { skill: FORKED_SKILL, command: FORKED_COMMAND },
    ["skills", "commands"],
  );

  // assert
  assert.deepStrictEqual(
    { hasForkCount: swapped.hasForkCount, forkCount: swapped.forkCount },
    { hasForkCount: true, forkCount: 3 },
  );
});

test("GEN-05: an all-success swap to a version that declares nothing saves a record that loads back complete", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-complete-record-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: false } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const state = await loadState(args.locations.extensionRoot);
  const seeded = state.marketplaces.mp?.plugins.hello;
  assert.ok(seeded !== undefined);
  Object.assign(seeded, {
    hookEntries: [{ event: "Stop" }],
    agentHook: true,
    skillAgentHook: true,
    mcpToolHook: true,
    skillMcpToolHook: true,
    mcpServerConfigs: PREVIOUS_MCP_SERVER_CONFIGS,
    mcpBundle: true,
    userConfig: { mode: MODE_OPTION },
    dependencyDisabled: false,
  });
  await saveState(args.locations.extensionRoot, state);
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(outcome.partition, "updated");
  assert.strictEqual(outcome.declaresAgents, false);
  assert.deepStrictEqual(record, {
    version: "2.0.0",
    resolvedSource: path.join(marketplaceRoot, "plugins", "hello"),
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    dependencyDisabled: false,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    compatibilityBasis: "neutral",
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.001Z",
  });
});

/** Swaps `hello` to 2.0.0, which ships a hook, and returns the options of its routing entries. */
async function swapOptionHooks(
  cwd: string,
  declared: Record<string, unknown> | undefined,
): Promise<readonly unknown[]> {
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    declared,
  );
  const hooksDir = path.join(cwd, "mp-src", "plugins", "hello", "hooks");
  await mkdir(hooksDir, { recursive: true });
  await writeFile(
    path.join(hooksDir, "hooks.json"),
    JSON.stringify({
      PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hook" }] }],
    }),
  );
  const runtime = createHooksRuntime();
  runtime.recordProjectTrust(cwd, true);
  await swapOptionsUpdate({
    ...args,
    hooksRouting: createHooksRouting(runtime, { readHooksJson }),
  });
  return runtime.getRoutingBucket("PreToolUse").map((entry) => entry.options);
}

test("D-PG10-15: a swap gives the plugin's routing entries the options the new version declares", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-hook-options-");
  const declared = { mode: { ...MODE_OPTION, default: "slow" } };

  // act
  const options = await swapOptionHooks(cwd, declared);

  // assert
  assert.deepStrictEqual(options, [resolveOptions(declared)]);
});

test("D-PO1-03: a swap gives the plugin's routing entries the saved values, and refuses one that does not fit the new version", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-hook-options-saved-");
  await writeFile(
    locationsFor("user", cwd).baseConfigJsonPath,
    savedHello(cwd, { mode: "slow", count: "many" }),
  );
  const declared = {
    mode: { ...MODE_OPTION, default: "fast" },
    count: { type: "number", title: "Count", description: "The count.", default: 3 },
  } as const;

  // act
  const options = await swapOptionHooks(cwd, declared);

  // assert
  assert.deepStrictEqual(options, [
    resolveOptions(declared, {
      kind: "values",
      values: new Map([
        ["mode", "slow"],
        ["count", "many"],
      ]),
    }),
  ]);
});

test("D-PG10-15: a swap to a version that declares no options gives its routing entries none", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-hook-options-drop-");

  // act
  const options = await swapOptionHooks(cwd, undefined);

  // assert
  assert.deepStrictEqual(options, [resolveOptions(undefined)]);
});

/**
 * Swaps `hello` to 2.0.0, whose skill `tool`, command `opts`, and agent
 * `opts` name `${user_config.mode}`, and returns their staged bodies. The
 * installed skill and command hold the 1.0.0 default as text, as release 0.24
 * staged them.
 */
async function swapOptionContent(
  cwd: string,
  declared: Record<string, unknown> | undefined,
): Promise<{
  readonly skill: string | undefined;
  readonly command: string | undefined;
  readonly agent: string | undefined;
}> {
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    declared,
  );
  await writeFile(
    path.join(cwd, "mp-src", "plugins", "hello", "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\nMode ${user_config.mode}.\n",
  );
  const commandsDir = path.join(cwd, "mp-src", "plugins", "hello", "commands");
  await mkdir(commandsDir, { recursive: true });
  await writeFile(path.join(commandsDir, "opts.md"), "Mode ${user_config.mode}.\n");
  const agentsDir = path.join(cwd, "mp-src", "plugins", "hello", "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    path.join(agentsDir, "opts.md"),
    "---\nname: opts\ndescription: Opts\n---\nMode ${user_config.mode}.\n",
  );
  const { locations } = args;
  const installedSkill = path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md");
  const installedCommand = path.join(locations.promptsTargetDir, "hello:opts.md");
  await mkdir(path.dirname(installedSkill), { recursive: true });
  await writeFile(installedSkill, "---\nname: hello-tool\n---\nMode fast.\n");
  await mkdir(path.dirname(installedCommand), { recursive: true });
  await writeFile(installedCommand, "Mode fast.\n");
  const state = await loadState(locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.resources = { ...record.resources, skills: ["hello-tool"], prompts: ["hello:opts"] };
  await saveState(locations.extensionRoot, state);
  await swapOptionsUpdate(args);
  const bodyOf = async (file: string): Promise<string | undefined> =>
    (await readFile(file, "utf8")).split("---\n").at(-1);
  return {
    skill: await bodyOf(installedSkill),
    command: await bodyOf(installedCommand),
    agent: await bodyOf(path.join(locations.agentsDir, "pi-claude-marketplace-hello-opts.md")),
  };
}

test("D-PO2-01 / D-PO2-08: a swap replaces a skill that holds a default as text by one with the reference", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-skill-options-");

  // act
  const { skill } = await swapOptionContent(cwd, { mode: { ...MODE_OPTION, default: "slow" } });

  // assert
  assert.strictEqual(skill, "Mode ${user_config.mode}.\n");
});

test("D-PO1-03 / D-PO1-05: a swap keeps the option reference in its skill and judges its servers by the saved value", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-server-options-");
  await writeFile(
    locationsFor("user", cwd).baseConfigJsonPath,
    savedHello(cwd, { mode: "~/tool" }),
  );
  const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
  await mkdir(pluginRoot, { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    JSON.stringify({ homed: { command: "${user_config.mode}" }, plain: { command: "node" } }),
  );

  // act
  const { skill } = await swapOptionContent(cwd, { mode: { ...MODE_OPTION, default: "slow" } });

  // assert
  const locations = locationsFor("project", cwd);
  const state = await loadState(locations.extensionRoot);
  const { mcpServers } = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")) as {
    mcpServers: Record<string, { disabled?: boolean }>;
  };
  assert.deepStrictEqual(
    {
      skill,
      servers: state.marketplaces.mp?.plugins.hello?.resources.mcpServers,
      disabled: Object.entries(mcpServers).map(([key, { disabled }]) => [key, disabled]),
    },
    {
      skill: "Mode ${user_config.mode}.\n",
      servers: ["homed", "plain"],
      disabled: [
        ["plugin_hello_homed_", true],
        ["plugin_hello_plain_", undefined],
      ],
    },
  );
});

test("D-PO5-01: a swap to a version whose server names a saved secret in its env stages it, with no notice", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-secret-env-");
  await writeFile(
    locationsFor("user", cwd).secretsJsonPath,
    JSON.stringify({
      pluginSecrets: {
        [savedKey("hello@mp", path.join(cwd, "mp-src"))]: { options: { region: "dummy-value-7" } },
      },
    }),
    { mode: 0o600 },
  );

  // act
  const swapped = await swapOptionServers(
    cwd,
    { region: { ...MODE_OPTION, sensitive: true } },
    { command: "srv", env: { REGION: "${user_config.region}" } },
  );

  // assert
  assert.deepStrictEqual(swapped, {
    staged: ["keyed", "plain"],
    notices: undefined,
    entries: ["plugin_hello_keyed_", "plugin_hello_plain_"],
  });
});

test("D-PG10-21: a swap to a version that declares no options keeps its skill's references", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-skill-no-options-");

  // act
  const { skill } = await swapOptionContent(cwd, undefined);

  // assert
  assert.strictEqual(skill, "Mode ${user_config.mode}.\n");
});

test("D-PO2-01 / D-PO2-08: a swap replaces a command that holds a default as text by one with the reference", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-command-options-");

  // act
  const { command } = await swapOptionContent(cwd, { mode: { ...MODE_OPTION, default: "slow" } });

  // assert
  assert.strictEqual(command, "Mode ${user_config.mode}.\n");
});

test("D-PG10-21: a swap to a version that declares no options keeps its command's references", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-command-no-options-");

  // act
  const { command } = await swapOptionContent(cwd, undefined);

  // assert
  assert.strictEqual(command, "Mode ${user_config.mode}.\n");
});

test("D-PG10-13: a swap writes the options the new version declares into its agent", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-agent-options-");

  // act
  const { agent } = await swapOptionContent(cwd, { mode: { ...MODE_OPTION, default: "slow" } });

  // assert
  assert.strictEqual(agent, "\nMode slow.\n");
});

for (const { label, option, expected } of [
  { label: "the saved value", option: MODE_OPTION, expected: "\nMode slow.\n" },
  {
    label: "the reference, because the new version refuses the saved value,",
    option: { ...MODE_OPTION, type: "number", default: 3 },
    expected: "\nMode ${user_config.mode}.\n",
  },
]) {
  test(`D-PO2-01 / D-PO2-07: a swap writes ${label} into its agent`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "update-swap-agent-saved-");
    await writeFile(
      locationsFor("user", cwd).baseConfigJsonPath,
      savedHello(cwd, { mode: "slow" }),
    );

    // act
    const { agent } = await swapOptionContent(cwd, { mode: option });

    // assert
    assert.strictEqual(agent, expected);
  });
}

test("D-PG10-21: a swap to a version that declares no options keeps its agent's references, and its row stores no option body", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-agent-no-options-");

  // act
  const { agent } = await swapOptionContent(cwd, undefined);

  // assert
  assert.strictEqual(agent, "\nMode ${user_config.mode}.\n");
  const { agents } = await loadAgentsIndex(locationsFor("project", cwd));
  assert.deepStrictEqual(
    agents.map((row) => [row.sourceAgent, Object.hasOwn(row, "optionBody")]),
    [["opts", false]],
  );
});

/**
 * Swaps `hello` to 2.0.0, whose `keyed` server names `${user_config.region}`
 * beside a `plain` one, and returns what the swap staged, reported, and wrote.
 */
async function swapOptionServers(
  cwd: string,
  declared: Record<string, unknown> | undefined,
  keyed: Record<string, unknown> = { command: "srv", args: ["--region", "${user_config.region}"] },
): Promise<{
  readonly staged: readonly string[] | undefined;
  readonly notices: unknown;
  readonly entries: readonly string[];
}> {
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    declared,
  );
  await writeFile(
    path.join(cwd, "mp-src", "plugins", "hello", ".mcp.json"),
    JSON.stringify({
      mcpServers: {
        keyed,
        plain: { command: "srv" },
      },
    }),
  );
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);
  assert.strictEqual(outcome.partition, "updated");
  const file = JSON.parse(await readFile(args.locations.mcpAdapterJsonPath, "utf8")) as {
    readonly mcpServers: Record<string, unknown>;
  };
  return {
    staged: outcome.stagedMcpServerNames,
    notices: outcome.mcpConfigNotices,
    entries: Object.keys(file.mcpServers),
  };
}

test("D-PG10-21: a swap holds back a server that names an option the new version does not set, and reports it", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-options-");

  // act
  const swapped = await swapOptionServers(cwd, { mode: { ...MODE_OPTION, default: "slow" } });

  // assert
  assert.deepStrictEqual(swapped, {
    staged: ["keyed", "plain"],
    notices: [
      {
        kind: "option-blocked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "keyed",
        marketplace: "mp",
        names: ["region"],
        reason: "unset",
        undeclared: ["region"],
      },
    ],
    entries: ["plugin_hello_keyed_", "plugin_hello_plain_"],
  });
});

test("D-PO4-02 / D-PO5-03: a swap writes no entry for a server whose argument names an option that is a secret only through the secrets file", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-file-secret-");
  await writeFile(
    locationsFor("user", cwd).secretsJsonPath,
    JSON.stringify({
      pluginSecrets: {
        [savedKey("hello@mp", path.join(cwd, "mp-src"))]: { options: { region: "dummy-value-7" } },
      },
    }),
    { mode: 0o600 },
  );

  // act
  const swapped = await swapOptionServers(cwd, { region: MODE_OPTION });

  // assert
  assert.deepStrictEqual(swapped, {
    staged: ["keyed", "plain"],
    notices: undefined,
    entries: ["plugin_hello_plain_"],
  });
});

test("D-PG10-21: a swap to a version that declares no options stages a server that names an option", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-no-options-");

  // act
  const swapped = await swapOptionServers(cwd, undefined);

  // assert
  assert.deepStrictEqual(swapped, {
    staged: ["keyed", "plain"],
    notices: undefined,
    entries: ["plugin_hello_keyed_", "plugin_hello_plain_"],
  });
});

test("D-PG10-23: a failed swap keeps the previous options beside the intent mark", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-options-failure-");
  const args = await seedOptionsUpdate(
    cwd,
    { mode: { ...MODE_OPTION, default: "fast" } },
    { mode: { ...MODE_OPTION, default: "slow" } },
  );
  await mkdir(args.locations.skillsTargetDir, { recursive: true });
  await writeFile(path.join(args.locations.skillsTargetDir, "hello-tool"), "old-resource-tree");

  // act
  const { partition, record } = await swapOptionsUpdate(args);

  // assert
  assert.deepStrictEqual(
    { partition, notes: record?.compatibility.notes, userConfig: record?.userConfig },
    {
      partition: "failed",
      notes: ["update-in-progress"],
      userConfig: { mode: { ...MODE_OPTION, default: "fast" } },
    },
  );
});

test("D-P3-02: a failed swap keeps the neutral basis beside the intent mark", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-mcp-basis-failure-");
  const args = await seedMcpRecordUpdate(
    cwd,
    {},
    { mcpJson: { server1: { command: "node", args: ["s.js"] } } },
  );
  await mkdir(args.locations.skillsTargetDir, { recursive: true });
  await writeFile(path.join(args.locations.skillsTargetDir, "hello-tool"), "old-resource-tree");
  const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      notes: record?.compatibility.notes,
      compatibilityBasis: record?.compatibilityBasis,
    },
    { partition: "failed", notes: ["update-in-progress"], compatibilityBasis: "neutral" },
  );
});

/** Same-revision knobs (a reinstall's): neither the version nor the sha moves. */
const SAME_REVISION_POLICY = {
  refreshSource: false,
  skipSameRevision: false,
  overwrite: true,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

/** A `saveState` that lets the intent mark through to `save` and refuses the finalize save. */
function refuseFinalizeSave(save: typeof saveState = saveState): typeof saveState {
  let saves = 0;
  return async (extensionRoot, state) => {
    saves += 1;
    if (saves === 2) {
      throw new Error("finalize refused");
    }

    await save(extensionRoot, state);
  };
}

/** Seeds `hello` 1.0.0 installed at 1.0.0, recorded with `updatedAt`. */
async function seedSameRevisionUpdate(t: TestContext, prefix: string, updatedAt: string) {
  const { cwd } = await createHermeticEnvironment(t, prefix);
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "1.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const state = await loadState(args.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record);
  record.updatedAt = updatedAt;
  await saveState(args.locations.extensionRoot, state);
  return args;
}

test("ST-9: a same-revision swap prepared before another swap's intent mark fails concurrently updated and a fresh run converges", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-overlap-");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "1.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const policy = SAME_REVISION_POLICY;
  const first = await preparePluginUpdate({ ...args, policy });
  const second = await preparePluginUpdate({ ...args, policy });
  assert.ok(!("partition" in first));
  assert.ok(!("partition" in second));
  const firstOutcome = await swapPluginUpdate(
    { ...args, stateTransaction: { saveState: refuseFinalizeSave() } },
    first,
    policy,
  );
  assert.strictEqual(firstOutcome.partition, "failed");
  const markedState = await readFile(args.locations.stateJsonPath, "utf8");

  // act & assert
  await assert.rejects(swapPluginUpdate(args, second, policy), (error: unknown) => {
    assert.ok(error instanceof PluginUpdateConcurrencyError);
    assert.deepStrictEqual(
      {
        kind: error.kind,
        plugin: error.plugin,
        marketplace: error.marketplace,
        lifecycle: error.lifecycle,
      },
      { kind: "plugin-updated", plugin: "hello", marketplace: "mp", lifecycle: "intent" },
    );
    return true;
  });
  assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), markedState);

  // arrange: a run that reads the marked record afterwards
  const retry = await preparePluginUpdate({ ...args, policy });
  assert.ok(!("partition" in retry));

  // act
  const retryOutcome = await swapPluginUpdate(args, retry, policy);

  // assert
  assert.strictEqual(retryOutcome.partition, "updated");
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(record?.compatibility, {
    installable: true,
    notes: [],
    supported: ["skills"],
    unsupported: [],
  });
});

test("GLK-06: a swap prepared in the millisecond of another swap's intent mark fails concurrently updated", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-01T00:00:00.000Z") });
  const args = await seedSameRevisionUpdate(t, "update-swap-same-ms-", "2026-01-01T00:00:00.000Z");
  const first = await preparePluginUpdate({ ...args, policy: SAME_REVISION_POLICY });
  const second = await preparePluginUpdate({ ...args, policy: SAME_REVISION_POLICY });
  assert.ok(!("partition" in first));
  assert.ok(!("partition" in second));
  const firstOutcome = await swapPluginUpdate(
    { ...args, stateTransaction: { saveState: refuseFinalizeSave() } },
    first,
    SAME_REVISION_POLICY,
  );
  assert.strictEqual(firstOutcome.partition, "failed");
  const markedState = await readFile(args.locations.stateJsonPath, "utf8");
  const marked = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(marked?.updatedAt, "2026-01-01T00:00:00.001Z");

  // act & assert
  await assert.rejects(swapPluginUpdate(args, second, SAME_REVISION_POLICY), (error: unknown) => {
    assert.ok(error instanceof PluginUpdateConcurrencyError);
    assert.deepStrictEqual(
      {
        kind: error.kind,
        plugin: error.plugin,
        marketplace: error.marketplace,
        lifecycle: error.lifecycle,
      },
      { kind: "plugin-updated", plugin: "hello", marketplace: "mp", lifecycle: "intent" },
    );
    return true;
  });
  assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), markedState);
});

test("GLK-06: an intent mark replaces an unparseable updatedAt with the current time", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-03T00:00:00.000Z") });
  const args = await seedSameRevisionUpdate(t, "update-swap-bad-stamp-", "not a date");
  const preflight = await preparePluginUpdate({ ...args, policy: SAME_REVISION_POLICY });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(
    { ...args, stateTransaction: { saveState: refuseFinalizeSave() } },
    preflight,
    SAME_REVISION_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "failed");
  const marked = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(marked?.updatedAt, "2026-01-03T00:00:00.000Z");
});

test("GLK-06: an intent mark replaces an updatedAt at the largest date with the current time", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-04T00:00:00.000Z") });
  const args = await seedSameRevisionUpdate(
    t,
    "update-swap-max-stamp-",
    "+275760-09-13T00:00:00.000Z",
  );
  const preflight = await preparePluginUpdate({ ...args, policy: SAME_REVISION_POLICY });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(
    { ...args, stateTransaction: { saveState: refuseFinalizeSave() } },
    preflight,
    SAME_REVISION_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "failed");
  const marked = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(marked?.updatedAt, "2026-01-04T00:00:00.000Z");
});

test("GLK-06: a finalize stamps the record one millisecond after the intent mark of the same instant", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const args = await seedSameRevisionUpdate(
    t,
    "update-swap-finalize-stamp-",
    "2026-01-01T00:00:00.000Z",
  );
  const preflight = await preparePluginUpdate({ ...args, policy: SAME_REVISION_POLICY });
  assert.ok(!("partition" in preflight));

  // act
  const outcome = await swapPluginUpdate(args, preflight, SAME_REVISION_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(record?.updatedAt, "2026-01-02T00:00:00.001Z");
});

/**
 * Seeds `hello` 2.0.0 shipping agent `bot`, and an install of 1.0.0 whose own
 * agent file at the same target a user edited (an AG-5 preserved row).
 */
async function seedUserEditedAgentUpdate(t: TestContext) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-overwrite-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: false, hasAgent: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const { locations } = args;
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  const target = path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
  const editedBytes = "---\nname: bot\n---\nEdited by hand.\n";
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(target, editedBytes);
  const indexBytes = JSON.stringify({
    schemaVersion: 1,
    agents: [
      {
        plugin: "hello",
        marketplace: "mp",
        sourceAgent: "bot",
        generatedName: "pi-claude-marketplace-hello-bot",
        sourcePath: path.join(pluginRoot, "agents", "bot.md"),
        targetPath: target,
        sourceHash: "a".repeat(64),
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...sameGrantForms(PLAIN_BLOCK),
      },
    ],
  });
  await writeFile(locations.agentsIndexPath, indexBytes);
  const state = await loadState(locations.extensionRoot);
  const oldRecord = state.marketplaces.mp?.plugins.hello;
  assert.ok(oldRecord !== undefined);
  oldRecord.resources = {
    skills: [],
    prompts: [],
    agents: ["pi-claude-marketplace-hello-bot"],
    mcpServers: [],
    hooks: [],
    workflows: [],
  };
  await saveState(locations.extensionRoot, state);
  const preflight = await preparePluginUpdate({ ...args, policy: UPDATE_POLICY });
  assert.ok(!("partition" in preflight));
  return { args, preflight, pluginRoot, target, editedBytes, indexBytes, oldRecord };
}

test("D-18-15: an overwrite policy commits over a previous agent file a user edited", async (t) => {
  // arrange
  const { args, preflight, pluginRoot, target, oldRecord } = await seedUserEditedAgentUpdate(t);
  const sourcePath = path.join(pluginRoot, "agents", "bot.md");

  // act
  const outcome = await swapPluginUpdate(args, preflight, {
    refreshSource: false,
    skipSameRevision: false,
    overwrite: true,
    searchReleaseTags: true,
  });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    stagedAgentNames: ["pi-claude-marketplace-hello-bot"],
    stagedMcpServerNames: [],
    declaresAgents: true,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    stagingWarnings: [
      {
        kind: "hygiene",
        message: "[bot] source description was missing or empty -- using fallback",
      },
    ],
  });
  const frontmatter = `---\nname: hello:bot\ndescription: Agent from hello plugin\naliases: pi-claude-marketplace-hello-bot\ntools: read,grep\nsystemPromptMode: replace\ninheritProjectContext: true\ninheritGlobalContext: true\ninheritSkills: false\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: bot\n  sourcePath: ${sourcePath}\n  droppedFields: []\n  droppedTools: []\n  warnings:\n    - source description was missing or empty -- using fallback\n---\n`;
  assert.strictEqual(await readFile(target, "utf8"), `${frontmatter}\nBody.\n`);
  assert.deepStrictEqual(JSON.parse(await readFile(args.locations.agentsIndexPath, "utf8")), {
    schemaVersion: 1,
    agents: [
      {
        plugin: "hello",
        marketplace: "mp",
        sourceAgent: "bot",
        generatedName: "pi-claude-marketplace-hello-bot",
        declaredName: "hello:bot",
        sourcePath,
        targetPath: target,
        sourceHash: createHash("sha256")
          .update("---\nname: bot\ntools: Read,Grep\n---\n\nBody.\n")
          .digest("hex"),
        droppedFields: [],
        droppedTools: [],
        warnings: ["source description was missing or empty -- using fallback"],
        ...sameGrantForms(frontmatter, [
          "source description was missing or empty -- using fallback",
        ]),
      },
    ],
  });
  const state = await loadState(args.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, {
    ...oldRecord,
    version: "2.0.0",
    resolvedSource: pluginRoot,
    compatibility: { installable: true, notes: [], supported: ["agents"], unsupported: [] },
    compatibilityBasis: "neutral",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    updatedAt: "2026-01-02T00:00:00.001Z",
  });
});

test("D-PL1-10: a direct swap puts an agents duplicate on the updated outcome's stagingWarnings", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-direct-duplicate-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: {
      hello: {
        version: "2.0.0",
        hasSkill: false,
        agents: [
          { sourceName: "first", frontmatterName: "helper", description: "First" },
          { sourceName: "second", frontmatterName: "helper", description: "Second" },
        ],
      },
    },
    installedVersions: { hello: "1.0.0" },
  });
  const agentsDir = path.join(marketplaceRoot, "plugins", "hello", "agents");
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    stagedAgentNames: ["pi-claude-marketplace-hello-helper"],
    stagedMcpServerNames: [],
    declaresAgents: true,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    stagingWarnings: [
      {
        kind: "discovery",
        message: `agent source "helper" at "${path.join(agentsDir, "second.md")}" duplicates generated name "pi-claude-marketplace-hello-helper" already produced by agent source "helper" at "${path.join(agentsDir, "first.md")}"; keeping first discovered source.`,
      },
    ],
  });
});

/**
 * Seed an update to `hello@2.0.0` whose skills collide (a discovery warning)
 * and whose agent has no description (a hygiene warning).
 */
async function seedBothHalvesUpdate(t: TestContext, prefix: string) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, prefix);
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true, hasAgent: true } },
    installedVersions: { hello: "1.0.0" },
  });
  await seedCollidingSkills(marketplaceRoot);
  return { cwd, skillsDir: path.join(marketplaceRoot, "plugins", "hello", "skills") };
}

/** Direct-mode swap arguments for `hello@mp` in the project scope of `cwd`. */
function directSwapArgs(cwd: string): DirectThreePhaseArgs {
  return {
    ...cascadeSwapArgs(cwd),
    cascade: false,
    ctx: { mode: "tui", hasUI: true, ui: { notify: () => undefined } },
    run: runWithNothingLoaded(),
    cardinality: "single",
    notifyPhaseFailure: () => undefined,
  };
}

for (const [mode, swapArgs] of [
  ["direct", directSwapArgs],
  ["cascade", cascadeSwapArgs],
] as const) {
  test(`D-PL1-10: a ${mode} swap carries both halves on stagingWarnings in bridge order and no notes`, async (t) => {
    // arrange
    const { cwd, skillsDir } = await seedBothHalvesUpdate(t, "update-swap-both-halves-");
    const args = swapArgs(cwd);
    const preflight = await preflightOf(args);

    // act
    const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

    // assert
    assert.deepStrictEqual(outcome, {
      partition: "updated",
      resourcesChanged: true,
      name: "hello",
      fromVersion: "1.0.0",
      toVersion: "2.0.0",
      stagedAgentNames: ["pi-claude-marketplace-hello-bot"],
      stagedMcpServerNames: [],
      declaresAgents: true,
      declaresMcp: false,
      constraint: undefined,
      declaresWorkflows: false,
      stagingWarnings: bothHalvesWarnings(skillsDir),
    });
  });
}

/** D-PL1-14: the collided skill and the description-less agent `seedBothHalvesUpdate` yields. */
function bothHalvesWarnings(skillsDir: string) {
  return [
    {
      kind: "discovery",
      message: `skill source "hello-foo" in "${skillsDir}" elides to generated name "hello-foo", already produced by skill source "foo"; ignoring duplicate.`,
    },
    {
      kind: "hygiene",
      message: "[bot] source description was missing or empty -- using fallback",
    },
  ];
}

test("D-PL1-14: a prepare that throws in its mcp step reports the warnings of the handles it prepared", async (t) => {
  // arrange
  const { cwd, skillsDir } = await seedBothHalvesUpdate(t, "update-swap-prepare-throw-");
  const reports: unknown[] = [];
  const args = {
    ...cascadeSwapArgs(cwd),
    onStagingWarnings: (warnings: readonly unknown[]) => {
      reports.push(warnings);
    },
  };
  const preflight = await preflightOf(args);
  await mkdir(args.locations.mcpAdapterJsonPath, { recursive: true });

  // act
  const swap = swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  await assert.rejects(swap, { code: "EISDIR" });
  assert.deepStrictEqual(reports, [bothHalvesWarnings(skillsDir)]);
});

test("D-PL1-14: an agent-target refusal after a full prepare reports every handle's warnings once", async (t) => {
  // arrange
  const { cwd, skillsDir } = await seedBothHalvesUpdate(t, "update-swap-intent-throw-");
  const reports: unknown[] = [];
  const args = {
    ...cascadeSwapArgs(cwd),
    onStagingWarnings: (warnings: readonly unknown[]) => {
      reports.push(warnings);
    },
  };
  const preflight = await preflightOf(args);
  const agentTarget = path.join(args.locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
  await mkdir(args.locations.agentsDir, { recursive: true });
  await writeFile(agentTarget, "Foreign agent.\n");

  // act
  const swap = swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  await assert.rejects(swap, {
    message: `Cannot replace agent target with non-previous content at ${path.basename(agentTarget)}`,
  });
  assert.deepStrictEqual(reports, [bothHalvesWarnings(skillsDir)]);
});

test("D-PL1-14: a phase-3 failure puts every handle's warnings on its failed outcome", async (t) => {
  // arrange
  const { cwd, skillsDir } = await seedBothHalvesUpdate(t, "update-swap-phase3-warnings-");
  const args = cascadeSwapArgs(cwd);
  const { stateTransaction } = await seedRefusedWorkflowTarget(
    args.locations,
    path.join(cwd, "mp-src", "plugins", "hello"),
  );
  const preflight = await preflightOf(args);
  const refusal =
    'workflow "hello:greet" already exists, and no installation record this command could read claims it';

  // act
  const outcome = await swapPluginUpdate({ ...args, stateTransaction }, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    notes: [
      'Plugin "hello" failed during physical replace. Run /claude:plugin reinstall hello@mp --keep-data to repair it.',
      `workflows: ${refusal}`,
    ],
    reasons: ["workflow name taken"],
    cause: takenWorkflowAggregate("hello:greet", "unknown"),
    phaseFailures: [{ phase: "workflows", msg: refusal }],
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    stagingWarnings: bothHalvesWarnings(skillsDir),
  });
});

test("D-CF1-06: a swap to a version whose declared commands path leaves commands/ unread warns before the bridges", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-shadowed-folder-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: {
      hello: {
        version: "2.0.0",
        hasSkill: false,
        hasCommand: true,
        agents: [
          { sourceName: "first", frontmatterName: "helper", description: "First" },
          { sourceName: "second", frontmatterName: "helper", description: "Second" },
        ],
      },
    },
    installedVersions: { hello: "1.0.0" },
  });
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "2.0.0", commands: "./custom" }),
  );
  await mkdir(path.join(pluginRoot, "custom"), { recursive: true });
  const agentsDir = path.join(pluginRoot, "agents");
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    stagedAgentNames: ["pi-claude-marketplace-hello-helper"],
    stagedMcpServerNames: [],
    declaresAgents: true,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    stagingWarnings: [
      {
        kind: "discovery",
        message: 'Default commands/ folder is ignored because the manifest sets "commands"',
      },
      {
        kind: "discovery",
        message: `agent source "helper" at "${path.join(agentsDir, "second.md")}" duplicates generated name "pi-claude-marketplace-hello-helper" already produced by agent source "helper" at "${path.join(agentsDir, "first.md")}"; keeping first discovered source.`,
      },
    ],
  });
});

test("D-PG4-01: a swap to a root-source version that lists an escaping skills path warns about it and updates", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-refused-listed-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: false } },
    installedVersions: { hello: "1.0.0" },
  });
  await writeFile(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [
        { name: "hello", source: "./", version: "2.0.0", skills: ["./skills/a", "./../outside"] },
      ],
    }),
  );
  await mkdir(path.join(marketplaceRoot, "skills", "a"), { recursive: true });
  await writeFile(
    path.join(marketplaceRoot, "skills", "a", "SKILL.md"),
    "---\nname: a\ndescription: Skill a.\n---\n\nSkill a body.\n",
  );
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.ok(outcome.partition === "updated");
  assert.deepStrictEqual(outcome.stagingWarnings, [
    { kind: "discovery", message: "skills path escapes plugin directory: ./../outside" },
  ]);
});

/**
 * PG-SEC-01: seeds an update to a version that leaves commands/ unread, ships
 * two agents that share a name, an agent `reader` with the given frontmatter
 * fields, and a workflow script that runs the agent type `tools:reader`.
 */
async function seedWorkflowAgentUpdate(cwd: string, readerFields: string) {
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: {
      hello: {
        version: "2.0.0",
        hasSkill: false,
        hasCommand: true,
        agents: [
          { sourceName: "first", frontmatterName: "helper", description: "First" },
          { sourceName: "second", frontmatterName: "helper", description: "Second" },
        ],
      },
    },
    installedVersions: { hello: "1.0.0" },
  });
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "tools", version: "2.0.0", commands: "./custom" }),
  );
  await mkdir(path.join(pluginRoot, "custom"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "agents", "reader.md"),
    `---\nname: reader\ndescription: Reads.\n${readerFields}---\n\nRead.\n`,
  );
  await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "workflows", "scan.js"),
    'export const meta = { name: "scan", description: "d" };\nawait agent("run", { agentType: "tools:reader" });\n',
  );
  return { agentsDir: path.join(pluginRoot, "agents") };
}

function helperDuplicateWarning(agentsDir: string) {
  return {
    kind: "discovery",
    message: `agent source "helper" at "${path.join(agentsDir, "second.md")}" duplicates generated name "pi-claude-marketplace-tools-helper" already produced by agent source "helper" at "${path.join(agentsDir, "first.md")}"; keeping first discovered source.`,
  } as const;
}

const SHADOWED_COMMANDS_WARNING = {
  kind: "discovery",
  message: 'Default commands/ folder is ignored because the manifest sets "commands"',
} as const;

test("PG-SEC-01: a swap to a version whose workflow runs a tool-restricted agent adds one note between the folder and bridge warnings", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-restriction-note-");
  const { agentsDir } = await seedWorkflowAgentUpdate(cwd, "tools: Read\n");
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      stagingWarnings: "stagingWarnings" in outcome ? outcome.stagingWarnings : undefined,
    },
    {
      partition: "updated",
      stagingWarnings: [
        SHADOWED_COMMANDS_WARNING,
        {
          kind: "discovery",
          message: `workflow script "scan.js" in "workflows" runs agent type "tools:reader", which restricts its tools; the workflow engine may not keep that restriction, so the agent may use bash, edit, and write`,
        },
        helperDuplicateWarning(agentsDir),
      ],
    },
  );
});

test("PG-SEC-01: a swap to a version whose workflow runs an unrestricted agent adds no note", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-no-restriction-");
  const { agentsDir } = await seedWorkflowAgentUpdate(cwd, "");
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      stagingWarnings: "stagingWarnings" in outcome ? outcome.stagingWarnings : undefined,
    },
    {
      partition: "updated",
      stagingWarnings: [SHADOWED_COMMANDS_WARNING, helperDuplicateWarning(agentsDir)],
    },
  );
});

test("a swap to a version whose workflow takes a command's name warns and stages no prompt for it", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-workflow-command-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasCommand: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "workflows", "deploy.js"),
    'export const meta = { name: "deploy", description: "Deploys." };\n',
  );
  const args = directSwapArgs(cwd);
  const preflight = await preflightOf(args);
  const locations = locationsFor("project", cwd);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);
  const prompts = await readdir(locations.promptsTargetDir).catch(() => []);

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      stagingWarnings: "stagingWarnings" in outcome ? outcome.stagingWarnings : undefined,
      prompts,
    },
    {
      partition: "updated",
      stagingWarnings: [
        {
          kind: "discovery",
          message:
            'command source "deploy" has the same name "hello:deploy" as a workflow of the plugin; ignoring the command.',
        },
      ],
      prompts: [],
    },
  );
});

test("NREG-01: a clean swap's updated outcome has neither stagingWarnings nor notes", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-clean-warnings-");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.equal(outcome.partition, "updated");
  assert.deepStrictEqual(
    { stagingWarnings: "stagingWarnings" in outcome, notes: "notes" in outcome },
    { stagingWarnings: false, notes: false },
  );
});

const PROMPT_HOOK_LINE =
  '[hooks] hello: hook on SessionStart of type "prompt" will not run: ' +
  "Claude Code does not run prompt hooks on SessionStart";

for (const { label, hooks, hookTypeMismatch, hookMatcherMismatch, lines } of [
  {
    label: "a prompt hook on SessionStart beside a command hook",
    hooks: {
      SessionStart: [
        {
          hooks: [
            { type: "command", command: "echo start" },
            { type: "prompt", prompt: "Check the session." },
          ],
        },
      ],
    },
    hookTypeMismatch: true,
    hookMatcherMismatch: undefined,
    lines: [PROMPT_HOOK_LINE],
  },
  {
    label: "a prompt hook on SessionStart as its only hook, so the version stages no hooks file",
    hooks: { SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }] },
    hookTypeMismatch: true,
    hookMatcherMismatch: undefined,
    lines: [PROMPT_HOOK_LINE],
  },
  {
    label: "a PostModelSwitch matcher that matches no Claude Code model name",
    hooks: {
      PostModelSwitch: [{ matcher: "opus", hooks: [{ type: "command", command: "echo switch" }] }],
    },
    hookTypeMismatch: undefined,
    hookMatcherMismatch: true,
    lines: [
      '[hooks] hello: hook on PostModelSwitch (matcher "opus") matches no Claude Code model ' +
        "name: it runs only for a model that Claude Code has no name for",
    ],
  },
]) {
  test(`HTYP-01 / HEVT-02: a swap to a version with ${label} carries the signal and logs each hook once`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "update-swap-hook-type-");
    await seedPathMarketplace({
      cwd,
      marketplaceRoot: path.join(cwd, "mp-src"),
      marketplaceName: "mp",
      manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
      installedVersions: { hello: "1.0.0" },
    });
    const hooksDir = path.join(cwd, "mp-src", "plugins", "hello", "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(path.join(hooksDir, "hooks.json"), JSON.stringify({ hooks }));
    const args = cascadeSwapArgs(cwd);
    const preflight = await preflightOf(args);
    const logged = captureDebugLog(t);

    // act
    const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

    // assert
    assert.deepStrictEqual(
      {
        partition: outcome.partition,
        hookTypeMismatch: outcome.partition === "updated" ? outcome.hookTypeMismatch : false,
        hookMatcherMismatch: outcome.partition === "updated" ? outcome.hookMatcherMismatch : false,
        lines: logged.filter((line) => line.startsWith("[hooks] hello: hook on")),
      },
      { partition: "updated", hookTypeMismatch, hookMatcherMismatch, lines },
    );
  });
}

test("HTYP-01 / HEVT-02: a swap to a version with no mismatched hook leaves both signals out", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-hook-type-clean-");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.equal(outcome.partition, "updated");
  assert.deepStrictEqual(
    [Object.hasOwn(outcome, "hookTypeMismatch"), Object.hasOwn(outcome, "hookMatcherMismatch")],
    [false, false],
  );
});

test("D-18-15 / NFR-3: without an overwrite policy a user-edited previous agent file refuses the swap before it changes anything", async (t) => {
  // arrange
  const { args, preflight, target, editedBytes, indexBytes } = await seedUserEditedAgentUpdate(t);
  const stateBefore = await readFile(args.locations.stateJsonPath, "utf8");

  // act & assert
  await assert.rejects(swapPluginUpdate(args, preflight, UPDATE_POLICY), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      {
        name: "AgentTargetOccupiedError",
        message: `Cannot replace agent target with non-previous content at ${path.basename(target)}`,
        cause: undefined,
      },
    );
    return true;
  });
  assert.strictEqual(await readFile(target, "utf8"), editedBytes);
  assert.strictEqual(await readFile(args.locations.agentsIndexPath, "utf8"), indexBytes);
  assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), stateBefore);
});

test("atomically replaces staged resources and finalizes the update ledger", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-success-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in preflight));

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.strictEqual(outcome.partition, "updated");
      assert.strictEqual(outcome.fromVersion, "1.0.0");
      assert.strictEqual(outcome.toVersion, "2.0.0");
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.strictEqual(record?.version, "2.0.0");
      assert.strictEqual(record?.compatibility.installable, true);
      assert.deepStrictEqual(record?.resources.skills, ["hello-tool"]);
      assert.match(
        await readFile(path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md"), "utf8"),
        /Body for hello 2\.0\.0\./,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-10-17a: the updated outcome forwards the preflight's own constraint, key always present", async () => {
  await withHermeticHome(async () => {
    // arrange -- a constrained update (no pin, in-range) so the preflight's
    // `constraint` slot carries a real disclosure.
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-constraint-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
        constraintGate: () =>
          Promise.resolve({
            kind: "admits",
            range: "<=2.0.0",
            holders: [{ key: "alpha@mp", range: "<=2.0.0", disabled: false }],
            fellBackToCurrentCopy: false,
            disclosure: "already the highest version the combined range admits",
          }),
      });
      assert.ok(!("partition" in preflight));
      assert.ok(preflight.constraint !== undefined);

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert -- the SAME value the preflight computed.
      assert.ok(outcome.partition === "updated");
      assert.strictEqual(Object.hasOwn(outcome, "constraint"), true);
      assert.deepStrictEqual(outcome.constraint, preflight.constraint);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-10-17a: an unconstrained update forwards constraint: undefined, key still present", async () => {
  await withHermeticHome(async () => {
    // arrange -- no `constraintGate` injected: the real gate walks a state
    // that declares no dependent for "hello", so the verdict is
    // unconstrained and `preflight.constraint` is `undefined`.
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-unconstrained-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in preflight));
      assert.strictEqual(preflight.constraint, undefined);

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert -- the key is present (a plain assignment, not a conditional
      // spread) even though its value is `undefined`.
      assert.ok(outcome.partition === "updated");
      assert.strictEqual(Object.hasOwn(outcome, "constraint"), true);
      assert.strictEqual(outcome.constraint, undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-01: a successful path-source swap drops a stale resolvedSha the fresh resolve did not reproduce", async () => {
  await withHermeticHome(async () => {
    // arrange: a STALE `resolvedSha` on the record, as a `path`-source record
    // could carry from a prior tag-pinned install/update. This plugin's
    // marketplace entry is a plain path source with no tag constraint, so its
    // fresh resolve produces no sha at all -- the old one must not survive.
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-stale-sha-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.ok(record !== undefined);
      record.resolvedSha = "stale-sha-from-a-prior-tag-pin";
      await saveState(locations.extensionRoot, state);
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in preflight));
      let cleanupCalls = 0;

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          mcpImplementation: "none",
          cleanupClones: () => {
            cleanupCalls += 1;
            return Promise.reject(new Error("post-commit cleanup failed"));
          },
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.strictEqual(outcome.partition, "updated");
      // UPR-02: the record side had a sha and the candidate none, so only the
      // record's commit is stamped.
      assert.strictEqual(outcome.fromCommit, "stale-sha-from-a-prior-tag-pin");
      assert.strictEqual(Object.hasOwn(outcome, "toCommit"), false);
      const after = await loadState(locations.extensionRoot);
      const afterRecord = after.marketplaces.mp?.plugins.hello;
      assert.ok(afterRecord !== undefined);
      assert.strictEqual(afterRecord.resolvedSha, undefined);
      assert.strictEqual(Object.hasOwn(afterRecord, "resolvedSha"), false);
      // WR-05: the sha moved TO nothing from a prior clone-pinning value, so
      // the old clone is now orphaned -- the post-swap sweep must not skip
      // this case the way "resolvedSha !== undefined" alone would have.
      assert.strictEqual(cleanupCalls, 1);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("UPR-02: the updated outcome stamps the record's and the candidate's commits", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-commits-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const fromCommit = "a".repeat(40);
      const toCommit = "b".repeat(40);
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.ok(record !== undefined);
      record.resolvedSha = fromCommit;
      await saveState(locations.extensionRoot, state);
      const prepared = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in prepared));
      // The candidate's sha, as a git source's clone would report it.
      const preflight = { ...prepared, resolvedSha: toCommit };

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.ok(outcome.partition === "updated");
      assert.deepStrictEqual(
        { fromCommit: outcome.fromCommit, toCommit: outcome.toCommit },
        { fromCommit, toCommit },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("finalizes the update ledger even when the post-finalize hooks-cache refresh fails", async (t) => {
  await withHermeticHome(async () => {
    // arrange
    const lines = captureDebugLog(t);
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-hooks-cache-fault-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in preflight));
      const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
      t.mock.method(hooksRouting, "rebuildRoutingTables", () => {
        throw new Error("routing rebuild denied");
      });

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting,
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.strictEqual(outcome.partition, "updated");
      assert.strictEqual(outcome.fromVersion, "1.0.0");
      assert.strictEqual(outcome.toVersion, "2.0.0");
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.strictEqual(record?.version, "2.0.0");
      assert.deepStrictEqual(
        lines.filter((line) => line.includes("post-finalize")),
        [
          "[hooks] update: post-finalize cache/routing mutation failed for hello@mp: routing rebuild denied -- hooks for this plugin may not run until /reload rebuilds routing from state.json",
        ],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("retains the intent ledger and old resource tree after a replacement failure", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-failure-"));
    try {
      await seedPathMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
        installedVersions: { hello: "1.0.0" },
      });
      const locations = locationsFor("project", cwd);
      await mkdir(locations.skillsTargetDir, { recursive: true });
      const skillObstacle = path.join(locations.skillsTargetDir, "hello-tool");
      await writeFile(skillObstacle, "old-resource-tree");
      const preflight = await preparePluginUpdate({
        policy: UPDATE_POLICY,
        plugin: "hello",
        marketplace: "mp",
        scope: "project",
        locations,
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!("partition" in preflight));

      // act
      const outcome = await swapPluginUpdate(
        {
          plugin: "hello",
          marketplace: "mp",
          scope: "project",
          cwd,
          locations,
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
          completionCache: createCompletionCache(),
          env: {},
          cascade: true,
          cleanupClones: () => Promise.resolve(),
          mcpImplementation: "none",
        },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.strictEqual(outcome.partition, "failed");
      assert.ok("phaseFailures" in outcome);
      assert.deepStrictEqual(
        outcome.phaseFailures.map((failure) => failure.phase),
        ["skills"],
      );
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.strictEqual(record?.version, "1.0.0");
      assert.strictEqual(record?.compatibility.installable, false);
      assert.deepStrictEqual(record?.compatibility.notes, ["update-in-progress"]);
      assert.deepStrictEqual(record?.resources.skills, ["seeded-skill"]);
      assert.strictEqual(await readFile(skillObstacle, "utf8"), "old-resource-tree");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** AFILE-04: seed `hello` 1.0.0 -> 2.0.0 with one MCP server over the given adapter file. */
async function prepareMcpUpdate(cwd: string, adapterText: string) {
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasMcp: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const locations = locationsFor("project", cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, adapterText);
  const args = {
    plugin: "hello",
    marketplace: "mp",
    scope: "project",
    cwd,
    locations,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    env: {},
    cascade: true,
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  } as const;
  return { locations, pluginRoot: path.join(marketplaceRoot, "plugins", "hello"), args };
}

async function preflightOf(
  args: Pick<
    ThreePhaseArgsBase,
    "plugin" | "marketplace" | "scope" | "locations" | "cleanupClones"
  >,
) {
  const preflight = await preparePluginUpdate({
    policy: UPDATE_POLICY,
    plugin: args.plugin,
    marketplace: args.marketplace,
    scope: args.scope,
    locations: args.locations,
    cleanupClones: args.cleanupClones,
    mcpImplementation: "none",
  });
  assert.ok(!("partition" in preflight));
  return preflight;
}

const COMMENTED_ADAPTER_TEXT =
  '{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } }\n}\n';

const PROJECT_COMMENTS_DROPPED = {
  kind: "comments-dropped",
  scope: "project",
  file: "mcp-adapter.json",
} as const;

test("AFILE-04: a swap over a commented mcp-adapter.json carries the comments-removed notice", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-afile04-"));
    try {
      const { args } = await prepareMcpUpdate(cwd, COMMENTED_ADAPTER_TEXT);
      const preflight = await preflightOf(args);

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.deepStrictEqual(outcome, {
        partition: "updated",
        resourcesChanged: true,
        name: "hello",
        fromVersion: "1.0.0",
        toVersion: "2.0.0",
        stagedAgentNames: [],
        stagedMcpServerNames: ["server1"],
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        constraint: undefined,
        declaresWorkflows: false,
        mcpConfigNotices: [PROJECT_COMMENTS_DROPPED],
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a swap over a comment-free mcp-adapter.json carries no notice", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-afile04-clean-"));
    try {
      const { args } = await prepareMcpUpdate(
        cwd,
        '{ "mcpServers": { "mine": { "command": "my-server" } } }\n',
      );
      const preflight = await preflightOf(args);

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.deepStrictEqual(outcome, {
        partition: "updated",
        resourcesChanged: true,
        name: "hello",
        fromVersion: "1.0.0",
        toVersion: "2.0.0",
        stagedAgentNames: [],
        stagedMcpServerNames: ["server1"],
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        constraint: undefined,
        declaresWorkflows: false,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** The aggregate error of a swap of `hello@mp` that met only the taken `workflow`. */
function takenWorkflowAggregate(
  workflow: string,
  holder: ConstructorParameters<typeof WorkflowTargetOccupiedError>[1],
): PluginUpdatePhase3Error {
  const refusal = new WorkflowTargetOccupiedError(workflow, holder);
  const failure = { phase: "workflows", msg: refusal.message, cause: refusal } as const;
  return new PluginUpdatePhase3Error(
    'Plugin "hello" failed during physical replace. Run /claude:plugin reinstall hello@mp --keep-data to repair it.',
    [failure],
    { cause: refusal },
  );
}

/**
 * D-SI-02: state I/O that puts `content` at `target` just after the swap saves
 * its intent mark, so the workflows commit finds the name taken.
 */
function takeNameAfterIntentMark(
  target: string,
  content: string,
): { readonly saveState: typeof saveState } {
  let saves = 0;
  return {
    saveState: async (extensionRoot, state) => {
      saves += 1;
      await saveState(extensionRoot, state);
      if (saves === 1) {
        await writeFile(target, content);
      }
    },
  };
}

/**
 * Gives `hello` a workflow whose saved target gets foreign content after the
 * intent mark, so the swap's workflows commit refuses it after the MCP commit.
 * Returns that path and the state I/O to swap with.
 */
async function seedRefusedWorkflowTarget(
  locations: ReturnType<typeof locationsFor>,
  pluginRoot: string,
) {
  await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "workflows", "greet.js"),
    'export const meta = { name: "greet", description: "does greet" };\n',
  );
  const foreignPath = path.join(locations.workflowsSavedDir, "hello:greet.json");
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  return { foreignPath, stateTransaction: takeNameAfterIntentMark(foreignPath, "{}") };
}

test("UPR-03: a phase-3 failure outcome carries the commits of the move it attempted", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-phase3-commits-"));
    try {
      const { locations, pluginRoot, args } = await prepareMcpUpdate(cwd, COMMENTED_ADAPTER_TEXT);
      const { stateTransaction } = await seedRefusedWorkflowTarget(locations, pluginRoot);
      const fromCommit = "a".repeat(40);
      const toCommit = "b".repeat(40);
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.ok(record !== undefined);
      record.resolvedSha = fromCommit;
      await saveState(locations.extensionRoot, state);
      const preflight = { ...(await preflightOf(args)), resolvedSha: toCommit };

      // act
      const outcome = await swapPluginUpdate(
        { ...args, stateTransaction },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.ok(outcome.partition === "failed");
      assert.deepStrictEqual(
        {
          fromVersion: outcome.fromVersion,
          toVersion: outcome.toVersion,
          fromCommit: outcome.fromCommit,
          toCommit: outcome.toCommit,
          reasons: outcome.reasons,
        },
        {
          fromVersion: "1.0.0",
          toVersion: "2.0.0",
          fromCommit,
          toCommit,
          reasons: ["workflow name taken"],
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a swap whose workflows commit fails after the MCP commit carries the notice", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-afile04-failed-"));
    try {
      const { locations, pluginRoot, args } = await prepareMcpUpdate(cwd, COMMENTED_ADAPTER_TEXT);
      const { stateTransaction } = await seedRefusedWorkflowTarget(locations, pluginRoot);
      const preflight = await preflightOf(args);
      const refusal =
        'workflow "hello:greet" already exists, and no installation record this command could read claims it';

      // act
      const outcome = await swapPluginUpdate(
        { ...args, stateTransaction },
        preflight,
        UPDATE_POLICY,
      );

      // assert
      assert.deepStrictEqual(outcome, {
        partition: "failed",
        name: "hello",
        fromVersion: "1.0.0",
        toVersion: "2.0.0",
        notes: [
          'Plugin "hello" failed during physical replace. Run /claude:plugin reinstall hello@mp --keep-data to repair it.',
          `workflows: ${refusal}`,
        ],
        reasons: ["workflow name taken"],
        cause: takenWorkflowAggregate("hello:greet", "unknown"),
        phaseFailures: [{ phase: "workflows", msg: refusal }],
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        mcpConfigNotices: [PROJECT_COMMENTS_DROPPED],
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

const LEGACY_MCP_JSON_TEXT = `{
  // released build
  "mcpServers": {
    "server1": {
      "command": "old",
      "_piClaudeMarketplace": { "plugin": "hello", "marketplace": "mp" }
    },
    "other": { "command": "y" }
  }
}
`;

test("RMV-03: a swap leaves the plugin's marked mcp.json entries unchanged and reports the stage notices alone", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-amig02-"));
    try {
      const { locations, args } = await prepareMcpUpdate(cwd, COMMENTED_ADAPTER_TEXT);
      await writeFile(locations.mcpJsonPath, LEGACY_MCP_JSON_TEXT);
      const preflight = await preflightOf(args);

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.deepStrictEqual(outcome, {
        partition: "updated",
        resourcesChanged: true,
        name: "hello",
        fromVersion: "1.0.0",
        toVersion: "2.0.0",
        stagedAgentNames: [],
        stagedMcpServerNames: ["server1"],
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        constraint: undefined,
        declaresWorkflows: false,
        mcpConfigNotices: [PROJECT_COMMENTS_DROPPED],
      });
      assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), LEGACY_MCP_JSON_TEXT);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * Seed `hello` 1.0.0 with 2.0.0 offered and build the direct swap arguments,
 * whose context records every message the swap emits.
 */
async function prepareDirectUpdate(cwd: string) {
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const locations = locationsFor("project", cwd);
  const messages: string[] = [];
  const args = {
    plugin: "hello",
    marketplace: "mp",
    scope: "project",
    cwd,
    locations,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    env: {},
    cascade: false,
    ctx: {
      mode: "tui",
      hasUI: true,
      ui: {
        notify: (message: string): void => {
          messages.push(message);
        },
      },
    },
    run: runWithNothingLoaded(),
    cardinality: "single",
    notifyPhaseFailure: (error: Error): void => {
      messages.push(error.message);
    },
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  } satisfies DirectThreePhaseArgs;
  return { locations, args, messages };
}

const DIRECT_UPDATED_OUTCOME = {
  partition: "updated",
  resourcesChanged: true,
  name: "hello",
  fromVersion: "1.0.0",
  toVersion: "2.0.0",
  stagedAgentNames: [],
  stagedMcpServerNames: [],
  declaresAgents: false,
  declaresMcp: false,
  constraint: undefined,
  declaresWorkflows: false,
} as const;

test("LAYER-04: a direct swap writes no layer config", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-no-layer-"));
    try {
      const { locations, args, messages } = await prepareDirectUpdate(cwd);
      const preflight = await preflightOf(args);

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.deepStrictEqual(outcome, DIRECT_UPDATED_OUTCOME);
      assert.deepStrictEqual(messages, []);
      await assert.rejects(readFile(locations.baseConfigJsonPath), { code: "ENOENT" });
      await assert.rejects(readFile(locations.localConfigJsonPath), { code: "ENOENT" });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-04: a direct swap with an unreadable local layer updates, renders nothing, and leaves the layer unchanged", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "update-swap-invalid-layer-"));
    try {
      const { locations, args, messages } = await prepareDirectUpdate(cwd);
      await writeFile(locations.localConfigJsonPath, "{ not json");
      const mtimeBefore = (await stat(locations.localConfigJsonPath)).mtimeMs;
      const preflight = await preflightOf(args);

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.deepStrictEqual(outcome, DIRECT_UPDATED_OUTCOME);
      assert.deepStrictEqual(messages, []);
      assert.strictEqual(await readFile(locations.localConfigJsonPath, "utf8"), "{ not json");
      assert.strictEqual((await stat(locations.localConfigJsonPath)).mtimeMs, mtimeBefore);
      await assert.rejects(readFile(locations.baseConfigJsonPath), { code: "ENOENT" });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

type SeededPluginSpec = Parameters<typeof seedPathMarketplace>[0]["manifestPlugins"][string];
type RecordedResources = NonNullable<
  Awaited<ReturnType<typeof loadState>>["marketplaces"][string]
>["plugins"][string]["resources"];

/**
 * Seed `hello@1.0.0` with `resources` on its record, and the `2.0.0`
 * candidate `spec` the update stages.
 */
async function seedResourcesUpdate(
  t: TestContext,
  resources: RecordedResources,
  spec: SeededPluginSpec,
): Promise<string> {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, "update-swap-resources-changed-");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    manifestPlugins: { hello: spec },
    installedVersions: { hello: "1.0.0" },
  });
  const locations = locationsFor("project", cwd);
  const state = await loadState(locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record);
  record.resources = resources;
  await saveState(locations.extensionRoot, state);
  return cwd;
}

const NO_RESOURCES = {
  skills: [],
  prompts: [],
  agents: [],
  mcpServers: [],
  hooks: [],
  workflows: [],
} satisfies RecordedResources;

for (const { situation, resources, spec, expectedOutcome } of [
  {
    situation: "the record held a skill and the candidate stages one",
    resources: { ...NO_RESOURCES, skills: ["hello:tool"] },
    spec: { version: "2.0.0" },
    expectedOutcome: { ...DIRECT_UPDATED_OUTCOME, resourcesChanged: true },
  },
  {
    situation: "the record held a prompt and the candidate stages nothing",
    resources: { ...NO_RESOURCES, prompts: ["hello:deploy"] },
    spec: { version: "2.0.0", hasSkill: false },
    expectedOutcome: { ...DIRECT_UPDATED_OUTCOME, resourcesChanged: true },
  },
  {
    situation: "the record held nothing and the candidate stages an MCP server",
    resources: NO_RESOURCES,
    spec: { version: "2.0.0", hasSkill: false, hasMcp: true },
    expectedOutcome: {
      ...DIRECT_UPDATED_OUTCOME,
      resourcesChanged: true,
      stagedMcpServerNames: ["server1"],
      declaresMcp: { kind: "mcp", runEvery: "both" },
    },
  },
  {
    situation: "the record and the candidate hold only hooks",
    resources: { ...NO_RESOURCES, hooks: ["hello"] },
    spec: {
      version: "2.0.0",
      hasSkill: false,
      hooksJson: {
        PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hi" }] }],
      },
    },
    expectedOutcome: { ...DIRECT_UPDATED_OUTCOME, resourcesChanged: false },
  },
] satisfies readonly {
  situation: string;
  resources: RecordedResources;
  spec: SeededPluginSpec;
  expectedOutcome: Awaited<ReturnType<typeof swapPluginUpdate>>;
}[]) {
  test(`D-PL1-18: resourcesChanged is ${expectedOutcome.resourcesChanged} when ${situation}`, async (t) => {
    // arrange
    const cwd = await seedResourcesUpdate(t, resources, spec);
    const args = cascadeSwapArgs(cwd);
    const preflight = await preflightOf(args);

    // act
    const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

    // assert
    assert.deepStrictEqual(outcome, expectedOutcome);
  });
}

const HOOK_FACTS = ["agentHook", "skillAgentHook", "mcpToolHook", "skillMcpToolHook"] as const;
const ADAPTER_DEPENDENCY = { kind: "mcp", runEvery: "adapter" } as const;

function pluginHandlerFor(facts: AgentHookFlags & McpToolHookFlags) {
  if (facts.agentHook === true) {
    return { type: "agent", prompt: "Check the call." };
  }

  return facts.mcpToolHook === true
    ? { type: "mcp_tool", server: "guard", tool: "check" }
    : { type: "command", command: "echo guard" };
}

for (const { name, previous, candidate, blocked, expected, declaresMcp } of [
  {
    name: "adds a plugin check without changing the event or matcher",
    previous: {},
    candidate: { agentHook: true },
    blocked: undefined,
    expected: ["agentHook"],
    declaresMcp: false,
  },
  {
    name: "moves the check from the plugin to a skill",
    previous: { agentHook: true },
    candidate: { skillAgentHook: true },
    blocked: undefined,
    expected: ["skillAgentHook"],
    declaresMcp: false,
  },
  {
    name: "removes the final skill check",
    previous: { skillAgentHook: true },
    candidate: {},
    blocked: undefined,
    expected: [],
    declaresMcp: false,
  },
  {
    name: "keeps the previous skill check when only the hooks commit succeeds",
    previous: { skillAgentHook: true },
    candidate: { agentHook: true },
    blocked: "skills",
    expected: ["agentHook", "skillAgentHook"],
    declaresMcp: false,
  },
  {
    name: "keeps the previous plugin check when only the skills commit succeeds",
    previous: { agentHook: true },
    candidate: { skillAgentHook: true },
    blocked: "hooks",
    expected: ["agentHook", "skillAgentHook"],
    declaresMcp: false,
  },
  {
    name: "clears the old plugin check and counts the new skill check when the skills commit fails",
    previous: { agentHook: true },
    candidate: { skillAgentHook: true },
    blocked: "skills",
    expected: ["skillAgentHook"],
    declaresMcp: false,
  },
  {
    name: "clears the old skill check without claiming the failed hooks",
    previous: { skillAgentHook: true },
    candidate: { agentHook: true },
    blocked: "hooks",
    expected: [],
    declaresMcp: false,
  },
  {
    name: "reports the preflight check when the final save fails",
    previous: { agentHook: true },
    candidate: {},
    blocked: "state",
    expected: ["agentHook"],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: adds an MCP tool hook of the plugin",
    previous: {},
    candidate: { mcpToolHook: true },
    blocked: undefined,
    expected: ["mcpToolHook"],
    declaresMcp: ADAPTER_DEPENDENCY,
  },
  {
    name: "D-RG14-04: removes the MCP tool hook of the plugin and keeps its agent hook",
    previous: { agentHook: true, mcpToolHook: true },
    candidate: { agentHook: true },
    blocked: undefined,
    expected: ["agentHook"],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: removes the MCP tool hook of a skill",
    previous: { skillMcpToolHook: true },
    candidate: {},
    blocked: undefined,
    expected: [],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: moves the MCP tool hook from the plugin to a skill",
    previous: { mcpToolHook: true },
    candidate: { skillMcpToolHook: true },
    blocked: undefined,
    expected: ["skillMcpToolHook"],
    declaresMcp: ADAPTER_DEPENDENCY,
  },
  {
    name: "D-RG14-04: keeps the MCP tool hook of the plugin when only the skills commit succeeds",
    previous: { mcpToolHook: true },
    candidate: { skillMcpToolHook: true },
    blocked: "hooks",
    expected: ["mcpToolHook", "skillMcpToolHook"],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: clears the MCP tool hook of a skill without claiming the failed hooks",
    previous: { skillMcpToolHook: true },
    candidate: { mcpToolHook: true },
    blocked: "hooks",
    expected: [],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: keeps the MCP tool hook of a skill when only the hooks commit succeeds",
    previous: { skillMcpToolHook: true },
    candidate: { mcpToolHook: true },
    blocked: "skills",
    expected: ["mcpToolHook", "skillMcpToolHook"],
    declaresMcp: false,
  },
  {
    name: "D-RG14-04: counts the new MCP tool hook of a skill when the skills commit fails",
    previous: { mcpToolHook: true },
    candidate: { skillMcpToolHook: true },
    blocked: "skills",
    expected: ["skillMcpToolHook"],
    declaresMcp: false,
  },
] as const) {
  test(`a swap ${name}`, async (t) => {
    // arrange
    const cwd = await seedResourcesUpdate(
      t,
      { ...NO_RESOURCES, hooks: ["hello"] },
      { version: "2.0.0", hasSkill: true },
    );
    const args = cascadeSwapArgs(cwd);
    const { locations } = args;
    const state = await loadState(locations.extensionRoot);
    const record = state.marketplaces.mp?.plugins.hello;
    assert.ok(record);
    const hookEntries = [{ event: "PreToolUse", matcher: "Bash" }];
    Object.assign(record, previous, { hookEntries });
    await saveState(locations.extensionRoot, state);
    const preflight = await preflightOf(args);
    const installable = {
      ...preflight.installable,
      ...candidate,
      hooksValue: { PreToolUse: [{ matcher: "Bash", hooks: [pluginHandlerFor(candidate)] }] },
    };
    if (blocked === "skills") {
      await mkdir(locations.skillsTargetDir, { recursive: true });
      await writeFile(path.join(locations.skillsTargetDir, "hello-tool"), "occupied");
    } else if (blocked === "hooks") {
      await mkdir(locations.hooksDir, { recursive: true });
      await writeFile(path.join(locations.hooksDir, "hello"), "occupied");
    }

    const transaction =
      blocked === "state" ? { stateTransaction: { saveState: refuseFinalizeSave() } } : {};

    // act
    const outcome = await swapPluginUpdate(
      { ...args, ...transaction },
      { ...preflight, installable },
      UPDATE_POLICY,
    );

    // assert
    assert.strictEqual(outcome.partition, blocked === undefined ? "updated" : "failed");
    if (blocked === "hooks" || blocked === "skills") {
      assert.ok("phaseFailures" in outcome);
      assert.deepStrictEqual(
        outcome.phaseFailures.map((failure) => failure.phase),
        [blocked],
      );
    }

    const saved = (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hello;
    assert.ok(saved);
    assert.deepStrictEqual(saved.hookEntries, hookEntries);
    assert.strictEqual(Object.hasOwn(saved, "forkCount"), false);
    assert.deepStrictEqual(
      HOOK_FACTS.filter((key) => Object.hasOwn(saved, key)),
      expected,
    );
    assert.strictEqual(
      outcome.declaresAgents,
      expected.some((fact) => fact === "agentHook" || fact === "skillAgentHook"),
    );
    assert.deepStrictEqual(outcome.declaresMcp, declaresMcp);
  });
}

test("D-RG14-04: a swap to a version that keeps its MCP tool hook needs the adapter", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(
    t,
    { ...NO_RESOURCES, hooks: ["hello"] },
    { version: "2.0.0", hasSkill: false },
  );
  const args = cascadeSwapArgs(cwd);
  const state = await loadState(args.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record);
  record.mcpToolHook = true;
  await saveState(args.locations.extensionRoot, state);
  const preflight = await preflightOf(args);
  const installable: typeof preflight.installable = {
    ...preflight.installable,
    mcpToolHook: true,
    hooksValue: {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
      ],
    },
  };

  // act
  const outcome = await swapPluginUpdate(args, { ...preflight, installable }, UPDATE_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  assert.deepStrictEqual(outcome.declaresMcp, { kind: "mcp", runEvery: "adapter" });
});

for (const { label, previousEntries, hooks, declaresAgents } of [
  {
    label:
      "from a version without hooks to one whose only hook listens to SubagentStart declares agents",
    previousEntries: [],
    hooks: { SubagentStart: [{ hooks: [{ type: "command", command: "echo start" }] }] },
    declaresAgents: true,
  },
  {
    label:
      "from a version whose only hook listens to SubagentStart to one whose tool hook also names Bash declares no agents",
    previousEntries: [{ event: "SubagentStart" }],
    hooks: {
      PreToolUse: [{ matcher: "Agent|Bash", hooks: [{ type: "command", command: "echo guard" }] }],
    },
    declaresAgents: false,
  },
  {
    label:
      "from a version whose only hook listens to SubagentStop to one without hooks declares no agents",
    previousEntries: [{ event: "SubagentStop" }],
    hooks: undefined,
    declaresAgents: false,
  },
]) {
  test(`HMAT-01 / HMAT-02: a swap ${label}`, async (t) => {
    // arrange
    const cwd = await seedResourcesUpdate(
      t,
      { ...NO_RESOURCES, hooks: previousEntries.length > 0 ? ["hello"] : [] },
      { version: "2.0.0", hasSkill: true },
    );
    const locations = locationsFor("project", cwd);
    const state = await loadState(locations.extensionRoot);
    const record = state.marketplaces.mp?.plugins.hello;
    assert.ok(record);
    record.hookEntries = previousEntries;
    await saveState(locations.extensionRoot, state);
    if (hooks !== undefined) {
      const hooksDir = path.join(cwd, "mp-src", "plugins", "hello", "hooks");
      await mkdir(hooksDir, { recursive: true });
      await writeFile(path.join(hooksDir, "hooks.json"), JSON.stringify({ hooks }));
    }

    const args = cascadeSwapArgs(cwd);
    const preflight = await preflightOf(args);

    // act
    const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

    // assert
    assert.deepStrictEqual(
      {
        partition: outcome.partition,
        declaresAgents: outcome.partition === "updated" ? outcome.declaresAgents : undefined,
      },
      { partition: "updated", declaresAgents },
    );
  });
}

const INLINE_PRE_TOOL_USE = {
  PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo inline" }] }],
};

test("HSRC-05: a swap stages the hooks the new plugin.json declares inline", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(t, NO_RESOURCES, { version: "2.0.0", hasSkill: false });
  const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "2.0.0", hooks: INLINE_PRE_TOOL_USE }),
  );
  const args = cascadeSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  await assert.rejects(stat(path.join(pluginRoot, "hooks")), { code: "ENOENT" });
  const staged: unknown = JSON.parse(
    await readFile(path.join(args.locations.hooksDir, "hello", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(staged, INLINE_PRE_TOOL_USE);
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(record?.resources.hooks, ["hello"]);
  assert.deepStrictEqual(record?.hookEntries, [{ event: "PreToolUse", matcher: "" }]);
});

test("HSRC-02: a swap stages the hooks of a file that the new plugin.json names", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(t, NO_RESOURCES, { version: "2.0.0", hasSkill: false });
  const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "2.0.0", hooks: "./extra.json" }),
  );
  await writeFile(
    path.join(pluginRoot, "extra.json"),
    JSON.stringify({ hooks: INLINE_PRE_TOOL_USE }),
  );
  const args = cascadeSwapArgs(cwd);
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  const staged: unknown = JSON.parse(
    await readFile(path.join(args.locations.hooksDir, "hello", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(staged, INLINE_PRE_TOOL_USE);
});

test("HSRC-05: a swap to a version that declares no hooks removes the staged copy", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(
    t,
    { ...NO_RESOURCES, hooks: ["hello"] },
    { version: "2.0.0", hasSkill: false },
  );
  const args = cascadeSwapArgs(cwd);
  const stagedPath = path.join(args.locations.hooksDir, "hello", "hooks.json");
  await mkdir(path.dirname(stagedPath), { recursive: true });
  await writeFile(stagedPath, JSON.stringify(INLINE_PRE_TOOL_USE));
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.strictEqual(outcome.partition, "updated");
  await assert.rejects(stat(stagedPath), { code: "ENOENT" });
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(record?.resources.hooks, []);
  assert.deepStrictEqual(record?.hookEntries, []);
});

test("HSRC-05: a swap fills the routing cache from the staged copy of the hooks the new plugin.json declares inline", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(t, NO_RESOURCES, { version: "2.0.0", hasSkill: false });
  await writeFile(
    path.join(cwd, "mp-src", "plugins", "hello", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "tools", version: "2.0.0", hooks: INLINE_PRE_TOOL_USE }),
  );
  const runtime = createHooksRuntime();
  runtime.recordProjectTrust(cwd, true);
  const duringRead: string[][] = [];
  const hooksRouting = createHooksRouting(runtime, {
    readHooksJson: (file) => {
      if (file === "old") {
        return Promise.resolve(
          JSON.stringify({
            hooks: { PreToolUse: [{ hooks: [{ type: "prompt", prompt: "old" }] }] },
          }),
        );
      }

      duringRead.push(runtime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId));
      return readHooksJson(file);
    },
  });
  await hooksRouting.readAndCachePluginHooks({
    scope: "project",
    marketplace: "mp",
    plugin: "hello",
    prefix: "hello",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(path.join(cwd, "mp-src", "plugins", "hello")),
    hooksJsonPath: "old",
    cwd,
    logPrefix: "seed",
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  const before = runtime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId);
  const args = {
    ...cascadeSwapArgs(cwd),
    hooksRouting,
  };
  const preflight = await preflightOf(args);

  // act
  await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(
    Array.from(runtime.parsedConfigEntries().values(), ({ prefix, installedAt }) => ({
      prefix,
      installedAt,
    })),
    [{ prefix: "tools", installedAt: "2026-01-01T00:00:00.000Z" }],
  );
  assert.deepStrictEqual(before, ["hello"]);
  assert.deepStrictEqual(duringRead, [[]]);
  assert.deepStrictEqual(
    runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
    ["echo inline"],
  );
});

test("HSRC-05: a swap to a version that declares no hooks drops the plugin's routing entries", async (t) => {
  // arrange
  const cwd = await seedResourcesUpdate(
    t,
    { ...NO_RESOURCES, hooks: ["hello"] },
    { version: "2.0.0", hasSkill: false },
  );
  const runtime = createHooksRuntime();
  runtime.recordProjectTrust(cwd, true);
  const hooksRouting = createHooksRouting(runtime, { readHooksJson });
  const args = { ...cascadeSwapArgs(cwd), hooksRouting };
  const stagedPath = path.join(args.locations.hooksDir, "hello", "hooks.json");
  await mkdir(path.dirname(stagedPath), { recursive: true });
  await writeFile(stagedPath, JSON.stringify(INLINE_PRE_TOOL_USE));
  await hooksRouting.readAndCachePluginHooks({
    scope: "project",
    marketplace: "mp",
    plugin: "hello",
    prefix: "hello",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(path.join(cwd, "mp-src", "plugins", "hello")),
    hooksJsonPath: stagedPath,
    cwd,
    logPrefix: "seed",
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  const preflight = await preflightOf(args);

  // act
  await swapPluginUpdate(args, preflight, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
});

// MGRT-01: a run snapshot whose active MCP implementation is Pi's built-in MCP.
function builtinRun(): NotificationRun {
  return runWithSoftDeps({
    piSubagentsLoaded: true,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });
}

/**
 * MGRT-01: updates `hello` 1.0.0 -> 2.0.0, whose agent `bot` is granted the
 * tool `query` of its server `server1`, with the swap arguments `swapArgs`
 * builds, and returns the agent's `tools:` lines and what its index row
 * records.
 */
async function swapGrantedAgent(
  t: TestContext,
  prefix: string,
  swapArgs: (cwd: string) => ThreePhaseArgs,
) {
  const { cwd } = await createHermeticEnvironment(t, prefix);
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: false, hasMcp: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const agentsDir = path.join(marketplaceRoot, "plugins", "hello", "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    path.join(agentsDir, "bot.md"),
    "---\nname: bot\ndescription: Queries.\ntools: Read, mcp__plugin_hello_server1__query\n---\n\nBody.\n",
  );
  const args = swapArgs(cwd);
  const outcome = await swapPluginUpdate(args, await preflightOf(args), UPDATE_POLICY);
  assert.strictEqual(outcome.partition, "updated");
  const text = await readFile(
    path.join(args.locations.agentsDir, "pi-claude-marketplace-hello-bot.md"),
    "utf8",
  );
  const index = await loadAgentsIndex(args.locations);
  return {
    toolLines: text.split("\n").filter((line) => line.startsWith("tools:")),
    rows: index.agents.map((row) => ({
      generatedName: row.generatedName,
      mcpImplementation: row.mcpImplementation,
      storedForms: Object.keys(row.mcpForms ?? {}).sort(),
    })),
  };
}

const BUILTIN_GRANT = {
  toolLines: ["tools: read,mcp:plugin_hello_server1/query"],
  rows: [
    {
      generatedName: "pi-claude-marketplace-hello-bot",
      mcpImplementation: "builtin",
      storedForms: ["adapter", "builtin"],
    },
  ],
};

test("MGRT-01 / D-MB-03: a direct swap whose arguments name Pi's built-in MCP restages the agent with the built-in grant", async (t) => {
  // act
  const swapped = await swapGrantedAgent(t, "update-swap-grant-direct-", (cwd) => ({
    ...directSwapArgs(cwd),
    run: builtinRun(),
    mcpImplementation: "builtin",
  }));

  // assert
  assert.deepStrictEqual(swapped, BUILTIN_GRANT);
});

test("MGRT-01 / D-MB-03: a cascade swap whose arguments name Pi's built-in MCP restages the agent with the built-in grant", async (t) => {
  // act
  const swapped = await swapGrantedAgent(t, "update-swap-grant-cascade-builtin-", (cwd) => ({
    ...cascadeSwapArgs(cwd),
    mcpImplementation: "builtin",
  }));

  // assert
  assert.deepStrictEqual(swapped, BUILTIN_GRANT);
});

test("MGRT-01 / D-MB-03: a swap whose arguments name no MCP implementation restages pi-mcp-adapter's grant", async (t) => {
  // act
  const swapped = await swapGrantedAgent(t, "update-swap-grant-cascade-", cascadeSwapArgs);

  // assert
  assert.deepStrictEqual(swapped, {
    toolLines: ["tools: read,mcp:plugin_hello_server1_/query"],
    rows: [
      {
        generatedName: "pi-claude-marketplace-hello-bot",
        mcpImplementation: "adapter",
        storedForms: ["adapter", "builtin"],
      },
    ],
  });
});

for (const { label, server, grant } of [
  {
    label: "an argument, so the agent gets the server's own tool",
    server: { command: "srv", args: ["${user_config.token}"] },
    grant: "mcp__plugin_hello_db_",
  },
  {
    label: "the environment, so the agent keeps the server's selector",
    server: { command: "srv", env: { TOKEN: "${user_config.token}" } },
    grant: "mcp:plugin_hello_db_",
  },
]) {
  test(`D-PO5-04: a swap tells the agents of a server with a secret in ${label}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "update-swap-memory-grant-");
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("hello@mp", path.join(cwd, "mp-src"))]: { options: { token: "core-7" } },
        },
      }),
      { mode: 0o600 },
    );
    const args = await seedOptionsUpdate(
      cwd,
      { mode: { ...MODE_OPTION, default: "fast" } },
      { token: { ...MODE_OPTION, sensitive: true } },
    );
    const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { db: server } }),
    );
    await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "agents", "bot.md"),
      "---\nname: bot\ndescription: Queries.\ntools: Read, mcp__plugin_hello_db\n---\n\nBody.\n",
    );

    // act
    const outcome = await swapPluginUpdate(args, await preflightOf(args), UPDATE_POLICY);

    // assert
    assert.strictEqual(outcome.partition, "updated");
    const text = await readFile(
      path.join(args.locations.agentsDir, "pi-claude-marketplace-hello-bot.md"),
      "utf8",
    );
    assert.deepStrictEqual(
      text.split("\n").filter((line) => line.startsWith("tools:")),
      [`tools: read,${grant}`],
    );
  });
}

const LEFT_OUT_QUERY = {
  kind: "agent-grant-left-out",
  scope: "project",
  plugin: "hello",
  agent: "hello:bot",
  server: "plugin_hello_db_",
  serverTool: "mcp__plugin_hello_db_",
  tools: ["query"],
  starts: true,
} as const;

for (const { label, isTargetTaken, partition, notices } of [
  {
    label: "carries the notice of the left-out grant before those of the MCP servers",
    isTargetTaken: false,
    partition: "updated",
    notices: [LEFT_OUT_QUERY, PROJECT_COMMENTS_DROPPED],
  },
  {
    label: "whose agents commit fails carries only the notices of the MCP servers",
    isTargetTaken: true,
    partition: "failed",
    notices: [PROJECT_COMMENTS_DROPPED],
  },
] as const) {
  test(`D-PO5-04: a swap ${label}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "update-swap-left-out-");
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("hello@mp", path.join(cwd, "mp-src"))]: { options: { token: "core-7" } },
        },
      }),
      { mode: 0o600 },
    );
    const args = await seedOptionsUpdate(
      cwd,
      { mode: { ...MODE_OPTION, default: "fast" } },
      { token: { ...MODE_OPTION, sensitive: true } },
    );
    const pluginRoot = path.join(cwd, "mp-src", "plugins", "hello");
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({
        mcpServers: {
          db: { command: "srv", args: ["${user_config.token}"] },
          plain: { command: "srv" },
        },
      }),
    );
    await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "agents", "bot.md"),
      "---\nname: bot\ndescription: Queries.\ntools: Read, mcp__plugin_hello_db__query\n---\n\nBody.\n",
    );
    await writeFile(args.locations.mcpAdapterJsonPath, COMMENTED_ADAPTER_TEXT);
    await mkdir(args.locations.agentsDir, { recursive: true });
    const agentPath = path.join(args.locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
    const preflight = await preflightOf(args);

    // act
    const outcome = await swapPluginUpdate(
      isTargetTaken
        ? { ...args, stateTransaction: takeNameAfterIntentMark(agentPath, "Mine.\n") }
        : args,
      preflight,
      UPDATE_POLICY,
    );

    // assert
    assert.strictEqual(outcome.partition, partition);
    assert.deepStrictEqual(outcome.mcpConfigNotices, notices);
  });
}

/**
 * D-PG3-03: seeds `hello` 2.0.0 shipping the ordinary agent `bot`, and an
 * install of 1.0.0 whose generated file and index row hold the bytes an
 * earlier release wrote, with the generated `async: false` line.
 */
async function seedEarlierOrdinaryAgentUpdate(t: TestContext, prefix: string) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { cwd } = await createHermeticEnvironment(t, prefix);
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    manifestPlugins: {
      hello: {
        version: "2.0.0",
        hasSkill: false,
        agents: [{ sourceName: "bot", description: "Bot", body: "Body.\n" }],
      },
    },
    installedVersions: { hello: "1.0.0" },
  });
  const args = cascadeSwapArgs(cwd);
  const { locations } = args;
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  const sourcePath = path.join(pluginRoot, "agents", "bot.md");
  const target = path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
  const earlierFrontmatter = `---\nname: hello:bot\ndescription: Bot\naliases: pi-claude-marketplace-hello-bot\ntools: read,grep\nsystemPromptMode: replace\ninheritProjectContext: true\ninheritSkills: false\nadvertise: true\nasync: false\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: bot\n  sourcePath: ${sourcePath}\n  droppedFields: []\n  droppedTools: []\n  warnings: []\n---\n`;
  const earlierBytes = `${earlierFrontmatter}\nBody.\n`;
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(target, earlierBytes);
  const earlierRow = {
    plugin: "hello",
    marketplace: "mp",
    sourceAgent: "bot",
    generatedName: "pi-claude-marketplace-hello-bot",
    sourcePath,
    targetPath: target,
    sourceHash: "a".repeat(64),
    droppedFields: [],
    droppedTools: [],
    warnings: [],
    ...sameGrantForms(earlierFrontmatter),
  };
  const indexBytes = JSON.stringify({ schemaVersion: 1, agents: [earlierRow] });
  await writeFile(locations.agentsIndexPath, indexBytes);
  const state = await loadState(locations.extensionRoot);
  const oldRecord = state.marketplaces.mp?.plugins.hello;
  assert.ok(oldRecord !== undefined);
  oldRecord.resources = {
    skills: [],
    prompts: [],
    agents: ["pi-claude-marketplace-hello-bot"],
    mcpServers: [],
    hooks: [],
    workflows: [],
  };
  await saveState(locations.extensionRoot, state);
  return { args, pluginRoot, sourcePath, target, earlierBytes, indexBytes, oldRecord };
}

/**
 * D-PG3-01 / D-PG3-03: the file and index row an update writes for the
 * ordinary agent `bot`: no launch preference, so pi-subagents chooses.
 */
async function assertOrdinaryAgentRegenerated(
  fixture: Awaited<ReturnType<typeof seedEarlierOrdinaryAgentUpdate>>,
): Promise<void> {
  const { args, sourcePath, target } = fixture;
  const frontmatter = `---\nname: hello:bot\ndescription: Bot\naliases: pi-claude-marketplace-hello-bot\ntools: read,grep\nsystemPromptMode: replace\ninheritProjectContext: true\ninheritGlobalContext: true\ninheritSkills: false\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: bot\n  sourcePath: ${sourcePath}\n  droppedFields: []\n  droppedTools: []\n  warnings: []\n---\n`;
  assert.strictEqual(await readFile(target, "utf8"), `${frontmatter}\nBody.\n`);
  assert.deepStrictEqual(JSON.parse(await readFile(args.locations.agentsIndexPath, "utf8")), {
    schemaVersion: 1,
    agents: [
      {
        plugin: "hello",
        marketplace: "mp",
        sourceAgent: "bot",
        generatedName: "pi-claude-marketplace-hello-bot",
        declaredName: "hello:bot",
        sourcePath,
        targetPath: target,
        sourceHash: createHash("sha256")
          .update("---\nname: bot\ndescription: Bot\ntools: Read,Grep\n---\n\nBody.\n")
          .digest("hex"),
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...sameGrantForms(frontmatter),
      },
    ],
  });
}

/** The record of `hello` 2.0.0 after an update finalized at `updatedAt`. */
function ordinaryAgentRecord(
  fixture: Awaited<ReturnType<typeof seedEarlierOrdinaryAgentUpdate>>,
  updatedAt: string,
) {
  return {
    ...fixture.oldRecord,
    version: "2.0.0",
    resolvedSource: fixture.pluginRoot,
    compatibility: { installable: true, notes: [], supported: ["agents"], unsupported: [] },
    compatibilityBasis: "neutral",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    updatedAt,
  };
}

const ORDINARY_AGENT_UPDATED = {
  partition: "updated",
  resourcesChanged: true,
  name: "hello",
  fromVersion: "1.0.0",
  toVersion: "2.0.0",
  stagedAgentNames: ["pi-claude-marketplace-hello-bot"],
  stagedMcpServerNames: [],
  declaresAgents: true,
  declaresMcp: false,
  constraint: undefined,
  declaresWorkflows: false,
} as const;

test("D-PG3-03: a load keeps an earlier ordinary agent's async false bytes and an update regenerates the agent without a launch preference", async (t) => {
  // arrange
  const fixture = await seedEarlierOrdinaryAgentUpdate(t, "update-swap-delegated-");
  const { args, target, earlierBytes, indexBytes } = fixture;

  // act: the agents pass is the only step of a load that rewrites an agent file
  const facts = {
    loadOptions: () => Promise.reject(new Error("no row stores an option body")),
    memoryServersOf: () => new Set<string>(),
  };
  const rewriteNeeded = [
    await needsAgentRewrite(args.locations, { active: "adapter", ...facts }),
    await needsAgentRewrite(args.locations, { active: "builtin", ...facts }),
  ];
  await rewriteAgents(
    args.locations,
    { active: "builtin", ...facts },
    createRemovalOps(),
    () => undefined,
  );

  // assert
  assert.deepStrictEqual(rewriteNeeded, [false, false]);
  assert.strictEqual(await readFile(target, "utf8"), earlierBytes);
  assert.strictEqual(await readFile(args.locations.agentsIndexPath, "utf8"), indexBytes);

  // act
  const outcome = await swapPluginUpdate(args, await preflightOf(args), UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, ORDINARY_AGENT_UPDATED);
  await assertOrdinaryAgentRegenerated(fixture);
  assert.deepStrictEqual(
    (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello,
    ordinaryAgentRecord(fixture, "2026-01-02T00:00:00.001Z"),
  );
});

test("D-PG3-03 / NFR-3: an update whose workflows commit fails keeps its intent mark, and its retry finalizes the agent without a launch preference", async (t) => {
  // arrange
  const fixture = await seedEarlierOrdinaryAgentUpdate(t, "update-swap-delegated-retry-");
  const { args, pluginRoot, oldRecord } = fixture;
  const { foreignPath, stateTransaction } = await seedRefusedWorkflowTarget(
    args.locations,
    pluginRoot,
  );
  const refusal =
    'workflow "hello:greet" already exists, and no installation record this command could read claims it';

  // act
  const failed = await swapPluginUpdate(
    { ...args, stateTransaction },
    await preflightOf(args),
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(failed, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    notes: [
      'Plugin "hello" failed during physical replace. Run /claude:plugin reinstall hello@mp --keep-data to repair it.',
      `workflows: ${refusal}`,
    ],
    reasons: ["workflow name taken"],
    cause: takenWorkflowAggregate("hello:greet", "unknown"),
    phaseFailures: [{ phase: "workflows", msg: refusal }],
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
  });
  await assertOrdinaryAgentRegenerated(fixture);
  assert.deepStrictEqual(
    (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello,
    {
      ...oldRecord,
      compatibility: {
        installable: false,
        notes: ["update-in-progress"],
        supported: [],
        unsupported: [],
      },
      hookEntries: [],
      updatedAt: "2026-01-02T00:00:00.001Z",
    },
  );

  // arrange: the foreign workflow and the source's workflow are gone
  await rm(foreignPath);
  await rm(path.join(pluginRoot, "workflows"), { recursive: true });

  // act
  const retried = await swapPluginUpdate(args, await preflightOf(args), UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(retried, ORDINARY_AGENT_UPDATED);
  await assertOrdinaryAgentRegenerated(fixture);
  assert.deepStrictEqual(
    (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello,
    ordinaryAgentRecord(fixture, "2026-01-02T00:00:00.003Z"),
  );
});

type RelateWorkflowDirs = NonNullable<ThreePhaseArgsBase["relateWorkflowDirs"]>;

/**
 * WISO-01: seeds `hello` 1.0.0 in `scope`, recorded with the saved workflow
 * `hello:greet`, and a version 2.0.0 that has a skill and `scripts`, the names
 * of its workflow scripts.
 */
async function seedWorkflowUpdate(
  t: TestContext,
  { scope, scripts }: { readonly scope: Scope; readonly scripts: readonly string[] },
) {
  const { cwd, root } = await createHermeticEnvironment(t, "update-swap-workflow-folder-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await seedPathMarketplace({
    cwd,
    marketplaceRoot,
    marketplaceName: "mp",
    scope,
    manifestPlugins: { hello: { version: "2.0.0", hasSkill: true } },
    installedVersions: { hello: "1.0.0" },
  });
  const workflowsDir = path.join(marketplaceRoot, "plugins", "hello", "workflows");
  await mkdir(workflowsDir, { recursive: true });
  for (const name of scripts) {
    await writeFile(
      path.join(workflowsDir, `${name}.js`),
      `export const meta = { name: "${name}", description: "does ${name}" };\n`,
    );
  }

  const args = { ...cascadeSwapArgs(cwd), scope, locations: locationsFor(scope, cwd) };
  const { extensionRoot, workflowsSavedDir } = args.locations;
  const greetPath = path.join(workflowsSavedDir, "hello:greet.json");
  await mkdir(workflowsSavedDir, { recursive: true });
  await writeFile(greetPath, "installed by 1.0.0");
  const state = await loadState(extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record);
  record.resources.workflows = ["hello:greet"];
  await saveState(extensionRoot, state);
  return { args, greetPath, root };
}

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project workflow folder: ELOOP" },
] as const) {
  for (const { check, run } of [
    {
      check: "swap",
      run: (args: ThreePhaseArgs, preflight: Awaited<ReturnType<typeof preflightOf>>) =>
        swapPluginUpdate(args, preflight, UPDATE_POLICY),
    },
    { check: "name check", run: assertUpdateNamesFree },
  ]) {
    test(`WISO-01: the ${check} of a project update whose new version has a workflow is refused while the workflow folders are ${relation.kind}, and writes nothing`, async (t) => {
      // arrange
      const { args, greetPath, root } = await seedWorkflowUpdate(t, {
        scope: "project",
        scripts: ["greet"],
      });
      const preflight = await preflightOf(args);
      const relateWorkflowDirs = mock<RelateWorkflowDirs>({ exactParams: true, name: "relate" });
      when(() => relateWorkflowDirs(args.cwd)).thenResolve(relation);
      const stateBefore = await readFile(args.locations.stateJsonPath, "utf8");
      const filesBefore = await readdir(root, { recursive: true });

      // act
      const operation = run({ ...args, relateWorkflowDirs }, preflight);

      // assert
      await assert.rejects(operation, (error: unknown) => {
        assert.ok(error instanceof WorkflowFolderSharedError);
        assert.strictEqual(error.plugin, "hello@mp");
        assert.strictEqual(error.relation, relation.kind);
        return true;
      });
      assert.deepStrictEqual(await readdir(root, { recursive: true }), filesBefore);
      assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), stateBefore);
      assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");
      verify(relateWorkflowDirs);
    });
  }
}

test("WISO-01: a project update to a version without workflows lands while the workflow folders are shared", async (t) => {
  // arrange
  const { args } = await seedWorkflowUpdate(t, { scope: "project", scripts: [] });
  const preflight = await preflightOf(args);

  // act
  const outcome = await swapPluginUpdate(
    { ...args, relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }) },
    preflight,
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "updated");
  const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(record?.version, "2.0.0");
  assert.deepStrictEqual(record.resources.workflows, []);
});

/** Leaves the project scope of `cwd` with an installation record that does not parse. */
async function breakProjectRecord(cwd: string): Promise<void> {
  const { extensionRoot, stateJsonPath } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(stateJsonPath, "{");
}

for (const { relation, projectRecords, seedProject } of [
  {
    relation: "shared",
    projectRecords: "can be read",
    seedProject: (cwd: string) =>
      saveState(locationsFor("project", cwd).extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {},
      }),
  },
  { relation: "distinct", projectRecords: "cannot be read", seedProject: breakProjectRecord },
] as const) {
  test(`WISO-02: a user update to a version with a workflow lands while the workflow folders are ${relation} and the project's records ${projectRecords}`, async (t) => {
    // arrange
    const { args } = await seedWorkflowUpdate(t, { scope: "user", scripts: ["greet"] });
    await seedProject(args.cwd);
    const preflight = await preflightOf(args);

    // act
    const outcome = await swapPluginUpdate(
      { ...args, relateWorkflowDirs: () => Promise.resolve({ kind: relation }) },
      preflight,
      UPDATE_POLICY,
    );

    // assert
    assert.strictEqual(outcome.partition, "updated");
    const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
    assert.strictEqual(record?.version, "2.0.0");
    assert.deepStrictEqual(record.resources.workflows, ["hello:greet"]);
  });
}

test("WISO-02: a user update to a version with a workflow is refused while the workflow folders are shared and the project's records cannot be read, and writes nothing", async (t) => {
  // arrange
  const { args, greetPath, root } = await seedWorkflowUpdate(t, {
    scope: "user",
    scripts: ["greet"],
  });
  await breakProjectRecord(args.cwd);
  const preflight = await preflightOf(args);
  const stateBefore = await readFile(args.locations.stateJsonPath, "utf8");
  const filesBefore = await readdir(root, { recursive: true });

  // act
  const operation = swapPluginUpdate(
    { ...args, relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }) },
    preflight,
    UPDATE_POLICY,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof WorkflowClaimsUnreadableError);
    assert.strictEqual(error.claimant, "project");
    return true;
  });
  assert.deepStrictEqual(await readdir(root, { recursive: true }), filesBefore);
  assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), stateBefore);
  assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");
});

test("WISO-01: a project update refuses when the workflow folders become shared after its first check, before its intent mark, and its retry lands", async (t) => {
  // arrange
  const { args, greetPath } = await seedWorkflowUpdate(t, {
    scope: "project",
    scripts: ["greet", "wave"],
  });
  const { stateJsonPath, stateLockFile, workflowsSavedDir, workflowsStagingDir } = args.locations;
  const preflight = await preflightOf(args);
  const stateBefore = await readFile(stateJsonPath, "utf8");
  const lockHeldAtCheck: boolean[] = [];
  const relateWorkflowDirs: RelateWorkflowDirs = async () => {
    const lockHeld = await pathExists(stateLockFile);
    lockHeldAtCheck.push(lockHeld);
    return { kind: lockHeld ? "shared" : "distinct" };
  };

  // act
  const operation = swapPluginUpdate({ ...args, relateWorkflowDirs }, preflight, UPDATE_POLICY);

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof WorkflowFolderSharedError);
    assert.strictEqual(error.plugin, "hello@mp");
    return true;
  });
  assert.deepStrictEqual(lockHeldAtCheck, [false, false, true]);
  assert.strictEqual(await pathExists(stateLockFile), false);
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), stateBefore);
  assert.deepStrictEqual(await readdir(workflowsSavedDir), ["hello:greet.json"]);
  assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");
  assert.deepStrictEqual(await readdir(workflowsStagingDir), []);

  // arrange: the folders are distinct again
  const retryPreflight = await preflightOf(args);

  // act
  const retried = await swapPluginUpdate(args, retryPreflight, UPDATE_POLICY);

  // assert
  assert.strictEqual(retried.partition, "updated");
  assert.deepStrictEqual((await readdir(workflowsSavedDir)).sort(), [
    "hello:greet.json",
    "hello:wave.json",
  ]);
});

type ReadWorkflowClaims = NonNullable<ThreePhaseArgsBase["readWorkflowClaims"]>;

/** Workflow claims of the other scope that hold exactly `names`. */
function claimsOf(...names: readonly string[]) {
  return { kind: "read", names: new Set(names) } as const;
}

for (const { check, run } of [
  {
    check: "swap",
    run: (args: ThreePhaseArgs, preflight: Awaited<ReturnType<typeof preflightOf>>) =>
      swapPluginUpdate(args, preflight, UPDATE_POLICY),
  },
  { check: "name check", run: assertUpdateNamesFree },
]) {
  test(`WISO-04: the ${check} of a user update refuses while the project claims its recorded workflow too, and writes nothing`, async (t) => {
    // arrange: the new version drops the workflow, so only the record names it
    const { args, greetPath, root } = await seedWorkflowUpdate(t, { scope: "user", scripts: [] });
    const preflight = await preflightOf(args);
    const readWorkflowClaims = mock<ReadWorkflowClaims>({ exactParams: true, name: "claims" });
    when(() => readWorkflowClaims(args.cwd, "user")).thenResolve(claimsOf("hello:greet"));
    const stateBefore = await readFile(args.locations.stateJsonPath, "utf8");
    const filesBefore = await readdir(root, { recursive: true });

    // act
    const operation = run(
      {
        ...args,
        relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
        readWorkflowClaims,
      },
      preflight,
    );

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.strictEqual(error.workflow, "hello:greet");
      assert.strictEqual(error.holder, "project");
      return true;
    });
    assert.deepStrictEqual(await readdir(root, { recursive: true }), filesBefore);
    assert.strictEqual(await readFile(args.locations.stateJsonPath, "utf8"), stateBefore);
    assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");
    verify(readWorkflowClaims);
  });
}

test("WISO-04: the name check does not ask about the workflows a disabled record keeps", async (t) => {
  // arrange
  const { args } = await seedWorkflowUpdate(t, { scope: "user", scripts: [] });
  const preflight = await preflightOf(args);
  const relateWorkflowDirs = mock<RelateWorkflowDirs>({ exactParams: true, name: "relate" });
  const readWorkflowClaims = mock<ReadWorkflowClaims>({ exactParams: true, name: "claims" });

  // act & assert
  await assert.doesNotReject(
    assertUpdateNamesFree(
      { ...args, relateWorkflowDirs, readWorkflowClaims },
      { ...preflight, record: { ...preflight.record, enabled: false } },
    ),
  );
  verify(relateWorkflowDirs);
  verify(readWorkflowClaims);
});

test("WISO-04: the folder check of a user update reads the injected claims and refuses when they are unreadable", async (t) => {
  // arrange: a disabled record claims no name, so only the folder check reads
  const { args } = await seedWorkflowUpdate(t, { scope: "user", scripts: ["greet"] });
  const preflight = await preflightOf(args);
  const readWorkflowClaims = mock<ReadWorkflowClaims>({ exactParams: true, name: "claims" });
  when(() => readWorkflowClaims(args.cwd, "user")).thenResolve({ kind: "unreadable" });

  // act
  const operation = assertUpdateNamesFree(
    {
      ...args,
      relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
      readWorkflowClaims,
    },
    { ...preflight, record: { ...preflight.record, enabled: false } },
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof WorkflowClaimsUnreadableError);
    assert.strictEqual(error.claimant, "project");
    return true;
  });
  verify(readWorkflowClaims);
});

test("WISO-04: a user update refuses when the project claims its workflow after the first check, before its intent mark, and its retry lands", async (t) => {
  // arrange: the new version has no workflow, so only the record's check reads
  const { args, greetPath } = await seedWorkflowUpdate(t, { scope: "user", scripts: [] });
  const { stateJsonPath, stateLockFile, workflowsSavedDir } = args.locations;
  const preflight = await preflightOf(args);
  const stateBefore = await readFile(stateJsonPath, "utf8");
  const lockHeldAtCheck: boolean[] = [];
  const readWorkflowClaims: ReadWorkflowClaims = async () => {
    lockHeldAtCheck.push(await pathExists(stateLockFile));
    return lockHeldAtCheck.length === 1 ? claimsOf() : claimsOf("hello:greet");
  };

  const relateWorkflowDirs: RelateWorkflowDirs = () => Promise.resolve({ kind: "shared" });

  // act
  const operation = swapPluginUpdate(
    { ...args, relateWorkflowDirs, readWorkflowClaims },
    preflight,
    UPDATE_POLICY,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof WorkflowTargetOccupiedError);
    assert.strictEqual(error.workflow, "hello:greet");
    assert.strictEqual(error.holder, "project");
    return true;
  });
  assert.deepStrictEqual(lockHeldAtCheck, [false, true]);
  assert.strictEqual(await pathExists(stateLockFile), false);
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), stateBefore);
  assert.deepStrictEqual(await readdir(workflowsSavedDir), ["hello:greet.json"]);
  assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");

  // arrange: the project gave the name up
  const retryPreflight = await preflightOf(args);

  // act
  const retried = await swapPluginUpdate(
    { ...args, relateWorkflowDirs, readWorkflowClaims: () => Promise.resolve(claimsOf()) },
    retryPreflight,
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(retried.partition, "updated");
  assert.deepStrictEqual(await readdir(workflowsSavedDir), []);
});

/**
 * D-SI-02: a user update to a version whose new workflow `hello:wave` is taken
 * in the folder both scopes share, with the claims of the project read through
 * `readWorkflowClaims`. `stateTransaction` takes the name after the intent mark.
 * `reports` collects what the swap tells a direct caller about its failure.
 */
async function seedTakenWorkflowUpdate(
  t: TestContext,
  readWorkflowClaims: ReadWorkflowClaims,
  scripts: readonly string[] = ["wave"],
) {
  const { args, greetPath, root } = await seedWorkflowUpdate(t, { scope: "user", scripts });
  const wavePath = path.join(args.locations.workflowsSavedDir, "hello:wave.json");
  const reports: { error: Error; reason: string; phases: readonly string[] }[] = [];
  const swapArgs: DirectThreePhaseArgs = {
    ...directSwapArgs(args.cwd),
    scope: "user",
    locations: args.locations,
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    readWorkflowClaims,
    stateTransaction: takeNameAfterIntentMark(wavePath, "placed by the project"),
    notifyPhaseFailure: (error, reason, failures) => {
      reports.push({ error, reason, phases: failures.map(({ phase }) => phase) });
    },
  };
  return { swapArgs, greetPath, wavePath, reports, root };
}

/** The text of every file under `root`, by its path. */
async function fileTextsOf(root: string): Promise<ReadonlyMap<string, string>> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort((a, b) => a.localeCompare(b));
  return new Map(
    await Promise.all(files.map(async (file) => [file, await readFile(file, "utf8")] as const)),
  );
}

const TAKEN_NAME_HOLDERS = [
  { claims: claimsOf("hello:wave"), holder: "project" },
  { claims: claimsOf(), holder: "unknown" },
] as const;

for (const { claims, holder } of TAKEN_NAME_HOLDERS) {
  test(`D-SI-02: the name check refuses an update whose new workflow name is taken by the holder ${holder}, and writes nothing`, async (t) => {
    // arrange: the version keeps the workflow of the record, whose file is no one else's
    const { swapArgs, wavePath, root } = await seedTakenWorkflowUpdate(
      t,
      () => Promise.resolve(claims),
      ["greet", "wave"],
    );
    await writeFile(wavePath, "placed by the project");
    const preflight = await preflightOf(swapArgs);
    const filesBefore = await fileTextsOf(root);

    // act
    const operation = assertUpdateNamesFree(swapArgs, preflight);

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.strictEqual(error.workflow, "hello:wave");
      assert.strictEqual(error.holder, holder);
      return true;
    });
    assert.deepStrictEqual(await fileTextsOf(root), filesBefore);
  });

  test(`D-SI-02: an update whose new workflow name is taken already refuses with the holder ${holder}, and changes nothing`, async (t) => {
    // arrange
    const { swapArgs, wavePath, reports, root } = await seedTakenWorkflowUpdate(t, () =>
      Promise.resolve(claims),
    );
    await writeFile(wavePath, "placed by the project");
    const preflight = await preflightOf(swapArgs);
    const filesBefore = await fileTextsOf(root);

    // act
    const operation = swapPluginUpdate(swapArgs, preflight, UPDATE_POLICY);

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.strictEqual(error.workflow, "hello:wave");
      assert.strictEqual(error.holder, holder);
      return true;
    });
    assert.deepStrictEqual(reports, []);
    assert.deepStrictEqual(await fileTextsOf(root), filesBefore);
    assert.deepStrictEqual(await readdir(swapArgs.locations.workflowsStagingDir), []);
  });

  test(`D-SI-02: an update whose new workflow name is taken after its intent mark names the holder ${holder}, and its restored commit reads workflow name taken`, async (t) => {
    // arrange
    const { swapArgs, greetPath, wavePath, reports } = await seedTakenWorkflowUpdate(t, () =>
      Promise.resolve(claims),
    );
    const preflight = await preflightOf(swapArgs);
    const aggregate = takenWorkflowAggregate("hello:wave", holder);

    // act
    const outcome = await swapPluginUpdate(swapArgs, preflight, UPDATE_POLICY);

    // assert
    assert.ok(outcome.partition === "failed");
    assert.deepStrictEqual(outcome.reasons, ["workflow name taken"]);
    assert.deepStrictEqual(outcome.cause, aggregate);
    assert.deepStrictEqual(reports, [
      { error: aggregate, reason: "workflow name taken", phases: [] },
    ]);
    assert.strictEqual(await readFile(greetPath, "utf8"), "installed by 1.0.0");
    assert.strictEqual(await readFile(wavePath, "utf8"), "placed by the project");
    const record = (await loadState(swapArgs.locations.extensionRoot)).marketplaces.mp?.plugins
      .hello;
    assert.strictEqual(record?.version, "1.0.0");
    assert.deepStrictEqual(record.resources.workflows, ["hello:greet"]);
  });
}

test("D-SI-02: an update whose new workflow name is taken after its intent mark reads rollback partial when its commit cannot restore the old workflow", async (t) => {
  // arrange: the holder is asked while the old workflow is moved aside, and
  // then another file takes its place
  const { swapArgs, greetPath, reports } = await seedTakenWorkflowUpdate(t, async () => {
    if (!(await pathExists(greetPath))) {
      await writeFile(greetPath, "saved meanwhile");
    }

    return claimsOf("hello:wave");
  });
  const preflight = await preflightOf(swapArgs);

  // act
  const outcome = await swapPluginUpdate(swapArgs, preflight, UPDATE_POLICY);

  // assert
  assert.ok(outcome.partition === "failed");
  assert.deepStrictEqual(outcome.reasons, ["rollback partial"]);
  assert.strictEqual(outcome.cause, undefined);
  assert.match(
    outcome.phaseFailures?.[0]?.msg ?? "",
    /^workflow "hello:wave" is already installed by the project scope \(additionally: /,
  );
  assert.deepStrictEqual(
    reports.map(({ reason, phases }) => ({ reason, phases })),
    [{ reason: "rollback partial", phases: ["workflows"] }],
  );
  assert.strictEqual(await readFile(greetPath, "utf8"), "saved meanwhile");
});

test("D-SI-02: an update whose new workflow name is taken after its intent mark reads rollback partial when its record cannot be saved either", async (t) => {
  // arrange: the second save, which the finalize step asks for, is refused
  const { swapArgs, wavePath, reports } = await seedTakenWorkflowUpdate(t, () =>
    Promise.resolve(claimsOf("hello:wave")),
  );
  const { saveState: takeName } = takeNameAfterIntentMark(wavePath, "placed by the project");
  const refuseFinalize = refuseFinalizeSave(takeName);
  const preflight = await preflightOf(swapArgs);

  // act
  const outcome = await swapPluginUpdate(
    { ...swapArgs, stateTransaction: { saveState: refuseFinalize } },
    preflight,
    UPDATE_POLICY,
  );

  // assert
  assert.ok(outcome.partition === "failed");
  assert.deepStrictEqual(outcome.reasons, ["rollback partial"]);
  assert.strictEqual(outcome.cause, undefined);
  assert.deepStrictEqual(
    reports.map(({ reason, phases }) => ({ reason, phases })),
    [{ reason: "rollback partial", phases: ["workflows", "mcp"] }],
  );
});

test("an agent name held by a disabled plugin stops a prefix change before the intent mark", async (t) => {
  // arrange
  const { options, pluginRoot, locations } = await seedLegacyAgentUpdate(t, false);
  const state = await loadState(locations.extensionRoot);
  const plugins = state.marketplaces.mp?.plugins;
  assert.ok(plugins?.hello);
  plugins.owner = {
    ...plugins.hello,
    enabled: false,
    resources: {
      ...plugins.hello.resources,
      agents: ["pi-claude-marketplace-tools-hello-reviewer"],
    },
  };
  await saveState(locations.extensionRoot, state);
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "tools", version: "2.0.0" }),
  );
  const before = await readFile(locations.stateJsonPath);
  const prepared = await preparePluginUpdate({ ...options, policy: UPDATE_POLICY });
  assert.ok(!("partition" in prepared));

  // act
  const swap = swapPluginUpdate(options, prepared, UPDATE_POLICY);

  // assert
  await assert.rejects(
    swap,
    /agent "pi-claude-marketplace-tools-hello-reviewer" already owned by disabled plugin "owner"/,
  );
  assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
});

test("a server name held by another plugin stops a prefix change before the intent mark", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "swap-name-conflict-");
  const args = await seedMcpRecordUpdate(cwd, {}, { mcpJson: { srv: { command: "node" } } });
  await writeFile(
    path.join(cwd, "mp-src", "plugins", "hello", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "tools", version: "2.0.0" }),
  );
  const adapter = JSON.stringify({
    mcpServers: {
      plugin_tools_srv_: {
        command: "node",
        _piClaudeMarketplace: { plugin: "owner", marketplace: "mp" },
      },
    },
  });
  await mkdir(path.dirname(args.locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(args.locations.mcpAdapterJsonPath, adapter);
  const before = await readFile(args.locations.stateJsonPath);
  const prepared = await preparePluginUpdate({ ...args, policy: UPDATE_POLICY, partial: true });
  assert.ok(!("partition" in prepared));

  // act
  const swap = swapPluginUpdate(args, prepared, UPDATE_POLICY);

  // assert
  await assert.rejects(swap, /Refusing to stage MCP server "plugin_tools_srv_"/);
  assert.deepStrictEqual(await readFile(args.locations.stateJsonPath), before);
  assert.strictEqual(await readFile(args.locations.mcpAdapterJsonPath, "utf8"), adapter);
});

for (const [previous, name, blocked, expected] of [
  [undefined, "tools", false, "tools"],
  ["old", "tools", false, "tools"],
  ["old", "hello", false, undefined],
  ["old", "hello", true, "old"],
] as const) {
  test(
    "updates the stored prefix from " +
      (previous ?? "the entry name") +
      " to " +
      name +
      " with the skill commit " +
      (blocked ? "blocked" : "allowed"),
    async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "update-name-");
      const args = await seedOptionsUpdate(cwd, {}, undefined);
      const state = await loadState(args.locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.hello;
      assert.ok(record);
      record.heldSha = "a".repeat(40);
      if (previous !== undefined) {
        record.manifestName = previous;
      }

      await saveState(args.locations.extensionRoot, state);
      await writeFile(
        path.join(cwd, "mp-src", "plugins", "hello", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name, version: "2.0.0" }),
      );
      if (blocked) {
        await mkdir(args.locations.skillsTargetDir, { recursive: true });
        await writeFile(
          path.join(args.locations.skillsTargetDir, "hello-tool"),
          "old-resource-tree",
        );
      }

      const preflight = await preparePluginUpdate({ policy: UPDATE_POLICY, ...args });
      assert.ok(!("partition" in preflight));

      // act
      const outcome = await swapPluginUpdate(args, preflight, UPDATE_POLICY);

      // assert
      assert.strictEqual(outcome.partition, blocked ? "failed" : "updated");
      if (outcome.partition === "updated") {
        assert.deepStrictEqual(outcome.componentNames, { from: previous ?? "hello", to: name });
      }

      const updated = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins
        .hello;
      assert.ok(updated);
      assert.strictEqual(updated.heldSha, blocked ? "a".repeat(40) : undefined);
      assert.strictEqual(updated.manifestName, expected);
      assert.strictEqual(Object.hasOwn(updated, "manifestName"), expected !== undefined);
    },
  );
}

for (const [command, policy] of [
  ["update", UPDATE_POLICY],
  ["reinstall", SAME_REVISION_POLICY],
] as const) {
  test(`${command} keeps a legacy server disabled under the new manifest key`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "swap-mcp-prefix-");
    const args = await seedMcpRecordUpdate(cwd, {}, { mcpJson: { srv: { command: "node" } } });
    await writeFile(
      path.join(cwd, "mp-src", "plugins", "hello", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "tools", version: "2.0.0" }),
    );
    await mkdir(path.dirname(args.locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      args.locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_hello_srv_: {
            command: "node",
            disabled: true,
            _piClaudeMarketplace: { plugin: "hello", marketplace: "mp" },
          },
        },
      }),
    );
    const preflight = await preparePluginUpdate({ policy, ...args, partial: true });
    assert.ok(!("partition" in preflight));

    // act
    const outcome = await swapPluginUpdate(args, preflight, policy);

    // assert
    assert.strictEqual(outcome.partition, "updated");
    const record = (await loadState(args.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
    assert.deepStrictEqual(record?.resources.mcpServers, ["srv"]);
    const doc = JSON.parse(await readFile(args.locations.mcpAdapterJsonPath, "utf8")) as {
      mcpServers: object;
    };
    assert.partialDeepStrictEqual(doc.mcpServers, { plugin_tools_srv_: { disabled: true } });
    assert.deepStrictEqual(Object.keys(doc.mcpServers), ["plugin_tools_srv_"]);
  });
}

test("a swap records the new snapshot and retires only the previous copy", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "swap-snapshot-");
  const args = await seedMcpRecordUpdate(cwd, {}, { mcpJson: {} });
  const root = args.locations.extensionRoot;
  const state = await loadState(root);
  const previous = state.marketplaces.mp?.plugins.hello;
  assert.ok(previous);
  const snapshot = {
    key: "snapshot-" + "a".repeat(20) + "0123456789ab",
    revision: "hash-0123456789ab",
    identity: "b".repeat(64),
  };
  previous.snapshot = snapshot;
  previous.resolvedSource = path.join(args.locations.pluginClonesDir, snapshot.key);
  await mkdir(previous.resolvedSource, { recursive: true });
  const other = path.join(args.locations.pluginClonesDir, "snapshot-" + "d".repeat(32));
  await mkdir(other);
  await saveState(root, state);
  const prepared = await preparePluginUpdate({ ...args, policy: UPDATE_POLICY, partial: true });
  assert.ok(!("partition" in prepared));
  const next = { ...snapshot, key: "snapshot-" + "c".repeat(20) + "0123456789ab" };

  const pluginRoot = path.join(args.locations.pluginClonesDir, next.key);
  await cp(prepared.installable.pluginRoot, pluginRoot, { recursive: true });

  // act
  const outcome = await swapPluginUpdate(
    args,
    {
      ...prepared,
      snapshot: next,
      installable: { ...prepared.installable, pluginRoot: asAbsolutePluginRoot(pluginRoot) },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "updated");
  assert.deepStrictEqual((await loadState(root)).marketplaces.mp?.plugins.hello?.snapshot, next);
  assert.strictEqual(await pathExists(previous.resolvedSource), false);
  assert.strictEqual(await pathExists(pluginRoot), true);
  assert.strictEqual(await pathExists(other), true);
});

test("an update takes the new style and ignores the agent setting", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "swap-prompt-");
  const args = await seedOptionsUpdate(cwd, {}, undefined);
  const root = path.join(cwd, "mp-src", "plugins", "hello");
  await mkdir(path.join(root, "output-styles"));
  await writeFile(path.join(root, "output-styles", "short.md"), "Be brief.");
  await writeFile(path.join(root, "settings.json"), '{"agent":"hello:writer"}');

  // act
  const { partition, record } = await swapOptionsUpdate(args);

  // assert
  assert.strictEqual(partition, "updated");
  assert.strictEqual(Object.hasOwn(record ?? {}, "mainAgent"), false);
  assert.deepStrictEqual(record?.outputStyles, [
    {
      name: "hello:short",
      description: "",
      prompt: "Be brief.",
      keepCodingInstructions: false,
      forceForPlugin: false,
    },
  ]);
});
