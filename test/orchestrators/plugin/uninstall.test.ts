import assert from "node:assert/strict";
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  readlink,
  realpath,
  rm,
  stat,
  symlink,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import lockfile from "proper-lockfile";
import { mock, verify } from "strong-mock";

import { GENERATED_AGENT_MARKER } from "../../../extensions/pi-claude-marketplace/bridges/agents/marker.ts";
import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  AgentsUnstageFailureError,
  cascadeUnstagePlugin,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { createUninstallOperation } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import {
  createUninstallPlugin,
  REAL_UNINSTALL_TRANSACTION,
  UninstallRefusedError,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import { planReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts";
import { loadAgentsIndex } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import {
  loadConfig,
  saveConfig,
} from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import { loadMergedScopeConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-merge.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { atomicWriteJson } from "../../../extensions/pi-claude-marketplace/shared/atomic-json.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  MarketplaceNotFoundError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { pathExists } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import { retryTree } from "./scope-tree-inventory.ts";
import {
  createStateFifo,
  FIFO_SKIP,
  OVER_READ_SENTINEL,
  serializedStateBytes,
  startFifoStateServer,
} from "./state-fifo.ts";

import type { HooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  RemovalExpectation,
  UninstallTransaction,
  UninstallPluginOperation,
  UninstallPluginOptions,
  UninstallPluginOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import type { AgentsIndex } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { CompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { FifoStateServer } from "./state-fifo.ts";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { TestContext } from "node:test";

// PU-1..8 + AS-6 (post-commit cleanup leaks).
//
// Every notification assertion is byte-exact against the catalog forms
// at docs/output-catalog.md:336-378. Per D-19-01 the post-state-commit
// `notifyWarning` sites in uninstall.ts (cache-refresh failure and
// data-dir cleanup-leak) are DROPPED entirely -- the surrounding
// try/catch retains the side-effecting rm() / dropMarketplaceCache
// calls; only the user-facing warning surface is gone. Test
// consequences:
//   - PU-2+PU-4 still asserts state-record removal under a cleanup leak,
//     but there is no second-notification warning assertion; the only
//     notification is the success row.
//   - PU-8 (b): reload-hint is per-variant (uninstalled is
//     state-changing per D-16-12), not gated on cascade-resource
//     drop count.
//
// Test taxonomy (PRD §5.2.2 PU-1..8):
//   PU-1: order skills -> commands -> agents -> mcp (covered by end-state assertion;
//         the order is encoded inside cascadeUnstagePlugin per the D-03 corollary)
//   PU-2: state commit before cleanup, with a warning if data survives
//   PU-3: failures earlier than data-dir cleanup abort the state commit
//   PU-5: silent converge -- record already absent -> no notification
//   PU-7: foreign-content propagation; agents-index row retained
//   PU-8: reload hint per D-16-12 (always emitted on uninstalled variant)

interface NotifyRecord {
  message: string;
  severity?: string;
}

/** Populate one lifecycle runtime with a distinct hook route. */
async function populateRuntimeRoute(
  cwd: string,
  runtime: HooksRuntime,
  opts: { readonly command: string; readonly marketplace: string; readonly plugin: string },
): Promise<HooksRouting> {
  const pluginRoot = path.join(cwd, "runtime-routes", `${opts.marketplace}-${opts.plugin}`);
  const hooksJsonPath = path.join(pluginRoot, "hooks.json");
  await mkdir(pluginRoot, { recursive: true });
  await writeFile(
    hooksJsonPath,
    JSON.stringify({
      PreToolUse: [{ hooks: [{ command: opts.command, type: "command" }], matcher: "" }],
    }),
    "utf8",
  );
  const hooksRouting = createHooksRouting(runtime, { readHooksJson });
  await hooksRouting.readAndCachePluginHooks({
    cwd,
    hooksJsonPath,
    logPrefix: "uninstall-owner-test",
    marketplace: opts.marketplace,
    plugin: opts.plugin,
    prefix: opts.plugin,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(pluginRoot),
    scope: "project",
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  return hooksRouting;
}

test("uninstall exposes its required transaction factory", () => {
  // act
  const factoryType = typeof createUninstallPlugin;

  // assert
  assert.strictEqual(factoryType, "function");
});

/** Construct one production uninstall operation with fresh lifecycle owners. */
function createUninstallOwner(): UninstallPluginOperation {
  return createUninstallOperation(
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
  );
}

function uninstallWithFreshOwner(
  opts: UninstallPluginOptions & { notifications: { mode: "orchestrated" } },
): Promise<UninstallPluginOutcome>;
function uninstallWithFreshOwner(
  opts: UninstallPluginOptions,
): Promise<UninstallPluginOutcome | undefined>;
function uninstallWithFreshOwner(
  opts: UninstallPluginOptions,
): Promise<UninstallPluginOutcome | undefined> {
  return createUninstallOwner()(opts);
}

function makeCtx(): {
  ctx: ExtensionContext;
  run: NotificationRun;
  notifications: NotifyRecord[];
} {
  const notifications: NotifyRecord[] = [];
  const ctx = {
    mode: "tui",
    ui: {
      notify: (m: string, s?: string): void => {
        notifications.push(s === undefined ? { message: m } : { message: m, severity: s });
      },
    },
  } as ExtensionContext;
  return { ctx, run: runWithNothingLoaded(), notifications };
}

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];

function makePluginRecord(
  resources: Partial<PluginRecord["resources"]> = {},
  provenance: PluginRecord["provenance"] = "explicit",
): PluginRecord {
  return {
    version: "0.0.1",
    resolvedSource: "/tmp",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: {
      skills: resources.skills ?? [],
      prompts: resources.prompts ?? [],
      agents: resources.agents ?? [],
      mcpServers: resources.mcpServers ?? [],
      hooks: resources.hooks ?? [],
      workflows: resources.workflows ?? [],
    },
    enabled: true,
    provenance,
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

function cascadeFailure(cause: Error): typeof cascadeUnstagePlugin {
  return () =>
    Promise.resolve({
      ok: false,
      dropped: { skills: [], commands: [], agents: [], hooks: [], mcpServers: [], workflows: [] },
      cause,
    });
}

async function seedState(extensionRoot: string, state: ExtensionState): Promise<void> {
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, state);
}

async function withHermeticHome<T>(fn: () => Promise<T>): Promise<T> {
  return withHermeticEnvironment("uninstall-", fn);
}

/**
 * Write one saved workflow envelope at its recorded name. The path is composed
 * with `path.join` rather than the asynchronous `locations.workflowArtifactPath`
 * so a forgotten `await` cannot yield a leaf named after a promise.
 */
async function seedWorkflowEnvelope(
  locations: ReturnType<typeof locationsFor>,
  generatedName: string,
): Promise<string> {
  const target = path.join(locations.workflowsSavedDir, `${generatedName}.json`);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await writeFile(
    target,
    JSON.stringify({
      name: generatedName,
      description: "greets",
      script: 'export const meta = { name: "greet", description: "greets" };\n',
    }),
  );
  return target;
}

/** Build a minimum-viable owned agent file (basename prefix + body marker). */
function makeOwnedAgentFile(name: string): string {
  return `---\nname: ${name}\ntools: read\n---\n\n<!--\n${GENERATED_AGENT_MARKER}\n-->\n\nBody.\n`;
}

/** Seed a marketplace + plugin record AND pre-stage one of each bridge's
 *  on-disk resource so the cascade actually has something to drop. */
async function seedFullPlugin(
  locations: ReturnType<typeof locationsFor>,
  marketplace: string,
  plugin: string,
  cwd: string,
): Promise<{
  skillDir: string;
  commandFile: string;
  agentFile: string;
  hooksFile: string;
  mcpJson: string;
  workflowName: string;
  workflowEnvelope: string;
}> {
  await mkdir(locations.extensionRoot, { recursive: true });

  // skill: <skillsTargetDir>/<name>/SKILL.md
  const skillDir = path.join(locations.skillsTargetDir, "uni-skill");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: uni-skill\n---\nbody\n");

  // command: <promptsTargetDir>/<name>.md
  await mkdir(locations.promptsTargetDir, { recursive: true });
  const commandFile = path.join(locations.promptsTargetDir, "uni-cmd.md");
  await writeFile(commandFile, "# uni-cmd\n\nbody\n");

  // agent: write owned file + index row
  await mkdir(locations.agentsDir, { recursive: true });
  const agentName = `pi-claude-marketplace-${plugin}-uni-agent`;
  const agentFile = path.join(locations.agentsDir, `${agentName}.md`);
  await writeFile(agentFile, makeOwnedAgentFile(agentName));
  const agentsIndex: AgentsIndex = {
    schemaVersion: 1,
    agents: [
      {
        plugin,
        marketplace,
        sourceAgent: "uni-agent",
        generatedName: agentName,
        sourcePath: "/orig/uni-agent.md",
        targetPath: agentFile,
        sourceHash: "abc",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...sameGrantForms(PLAIN_BLOCK),
      },
    ],
  };
  await atomicWriteJson(locations.agentsIndexPath, agentsIndex);

  // hooks: <hooksDir>/<plugin>/hooks.json -- the path shape hookConfigPathFor
  // composes, which is what removeHookConfig removes on the cascade's 5th arm.
  const hooksFile = path.join(locations.hooksDir, plugin, "hooks.json");
  await mkdir(path.dirname(hooksFile), { recursive: true });
  await writeFile(hooksFile, JSON.stringify({ hooks: {} }));

  // mcp: <scopeRoot>/mcp-adapter.json with one owned server
  const mcpServerName = "uni-server";
  const mcpJson = locations.mcpAdapterJsonPath;
  await mkdir(path.dirname(mcpJson), { recursive: true });
  await writeFile(
    mcpJson,
    JSON.stringify({
      mcpServers: {
        [mcpServerName]: {
          command: "node",
          args: ["server.js"],
          _piClaudeMarketplace: { plugin, marketplace },
        },
      },
    }),
  );

  // workflow: <workflowsSavedDir>/<plugin>:<name>.json -- outside every scope
  // root, so only the cascade's recorded-name removal will ever find it.
  const workflowName = `${plugin}:greet`;
  const workflowEnvelope = await seedWorkflowEnvelope(locations, workflowName);

  // Seed state record referencing each resource.
  await seedState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplace]: {
        name: marketplace,
        scope: locations.scope,
        source: pathSource("./src"),
        addedFromCwd: cwd,
        // LIFE-04: nothing writes a marketplace.json under this cwd, so the
        // recorded manifest path never exists. A single record has no sibling
        // whose declarations the dependents guard would read (D-05-14), so the
        // installation record alone drives the cascade.
        manifestPath: path.join(cwd, "marketplace.json"),
        lastSuccessfulManifest: JSON.stringify({
          name: marketplace,
          owner: { name: "fixtures" },
          plugins: [],
        }),
        marketplaceRoot: cwd,
        plugins: {
          [plugin]: makePluginRecord({
            skills: ["uni-skill"],
            prompts: ["uni-cmd"],
            agents: [agentName],
            mcpServers: [mcpServerName],
            hooks: [plugin],
            workflows: [workflowName],
          }),
        },
      },
    },
  });

  return { skillDir, commandFile, agentFile, hooksFile, mcpJson, workflowName, workflowEnvelope };
}

// PU-1 + PU-8 (success path, hint emitted) ---------------------------

test("PU-1: cascade order observable end-state -- all four bridges' resources removed", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu1-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // PU-1: end-state assertion -- all four on-disk resources removed.
      assert.equal(await pathExists(seeded.skillDir), false, "skill dir removed");
      assert.equal(await pathExists(seeded.commandFile), false, "command file removed");
      assert.equal(await pathExists(seeded.agentFile), false, "agent file removed");

      // State record removed.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);

      // V2 byte form per docs/output-catalog.md:344-348
      // (catalog-state `success`). The marketplace header is a bare label
      // row (status omitted -- plugin-uninstall surface uses SUB-BRANCH A
      // of renderMpHeader). Plugin row uses ICON_AVAILABLE (`○`) per
      // D-16-11 effective-state rule. Reload-hint is emitted by notify()
      // per D-16-12 (uninstalled is in the state-changing variant set).
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning"); // success
      assert.equal(
        notifications[0]?.message,
        "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
      );
      assert.doesNotMatch(notifications[0]?.message ?? "", /Plugin uninstall:/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-01: uninstall removes only the plugin's marked entries from mcp-adapter.json", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile01-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      await writeFile(
        adapterPath,
        JSON.stringify({
          settings: { toolPrefix: "short" },
          "mcp-servers": {
            "uni-server": {
              command: "node",
              _piClaudeMarketplace: { plugin: "hello", marketplace: "mp" },
            },
          },
          mcpServers: {
            mine: { command: "my-server" },
            "uni-server": { disabled: true },
            "other-server": {
              command: "other",
              _piClaudeMarketplace: { plugin: "other", marketplace: "mp" },
            },
          },
        }),
      );
      const { ctx, run } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(
        await readFile(adapterPath, "utf8"),
        `{
  "settings": {
    "toolPrefix": "short"
  },
  "mcp-servers": {},
  "mcpServers": {
    "mine": {
      "command": "my-server"
    },
    "uni-server": {
      "disabled": true
    },
    "other-server": {
      "command": "other",
      "_piClaudeMarketplace": {
        "plugin": "other",
        "marketplace": "mp"
      }
    }
  }
}
`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RMV-03: uninstall leaves the plugin's marked entries in the scope's mcp.json", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile01-legacy-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const legacyBytes = JSON.stringify({
        mcpServers: {
          "uni-server": {
            command: "node",
            _piClaudeMarketplace: { plugin: "hello", marketplace: "mp" },
          },
          mine: { command: "my-server" },
        },
      });
      await writeFile(locations.mcpJsonPath, legacyBytes);
      const { ctx, run } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(await readFile(locations.mcpJsonPath, "utf8"), legacyBytes);
      assert.equal(
        await readFile(locations.mcpAdapterJsonPath, "utf8"),
        `{
  "mcpServers": {}
}
`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** A surviving plugin data tree: its inventory plus the seeded session bytes. */
interface DataTree {
  readonly tree: readonly string[];
  readonly sessionBytes: Buffer | null;
}

/**
 * The plugin data tree under `dataDir`, or `null` once the directory itself is
 * gone: the deleting disposition removes the directory, not only its contents,
 * so the two dispositions differ in exactly this value.
 */
async function readDataTree(dataDir: string): Promise<DataTree | null> {
  if (!(await pathExists(dataDir))) {
    return null;
  }

  const sessionFile = path.join(dataDir, "nested", "session.bin");
  return {
    tree: await retryTree(dataDir),
    sessionBytes: (await pathExists(sessionFile)) ? await readFile(sessionFile) : null,
  };
}

// WR-06: the preserving disposition stamps `{data kept}`; the two deleting
// cases (false and omitted) keep the byte-frozen bare row, so the brace is
// exactly as discriminating as the data tree beside it.
for (const scope of ["user", "project"] as const) {
  for (const { keepData, expectedDataTree, expectedReasonBrace } of [
    {
      keepData: true,
      expectedDataTree: {
        tree: ["nested/", "nested/session.bin"],
        sessionBytes: Buffer.from([0, 7, 255, 10]),
      },
      // WLIF-06: `seedFullPlugin` ships a workflow, so every arm's removal
      // retires a command that stays registered until a reload.
      expectedReasonBrace: " {data kept, stale workflow command}",
    },
    {
      keepData: false,
      expectedDataTree: null,
      expectedReasonBrace: " {stale workflow command}",
    },
    {
      keepData: undefined,
      expectedDataTree: null,
      expectedReasonBrace: " {stale workflow command}",
    },
  ] satisfies readonly {
    keepData: boolean | undefined;
    expectedDataTree: DataTree | null;
    expectedReasonBrace: string;
  }[]) {
    test(`uninstall preserves nested data only when keepData is true (${String(keepData)}, ${scope})`, async () => {
      // arrange
      await withHermeticHome(async () => {
        const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-data-policy-"));
        try {
          const locations = locationsFor(scope, cwd);
          const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
          const dataDir = await locations.pluginDataDir("mp", "hello");
          await mkdir(path.join(dataDir, "nested"), { recursive: true });
          await writeFile(
            path.join(dataDir, "nested", "session.bin"),
            Buffer.from([0, 7, 255, 10]),
          );
          await writeFile(locations.baseConfigJsonPath, '{"plugins":{"hello@mp":{}}}\n');
          const otherLocations = locationsFor(scope === "user" ? "project" : "user", cwd);
          const otherDataDir = await otherLocations.pluginDataDir("mp", "hello");
          await mkdir(path.join(otherDataDir, "nested"), { recursive: true });
          await writeFile(path.join(otherDataDir, "nested", "sentinel"), Buffer.from([31, 65, 0]));
          const { ctx, run, notifications } = makeCtx();

          // act
          const outcome = await uninstallWithFreshOwner({
            ctx,
            run,
            scope,
            cwd,
            marketplace: "mp",
            plugin: "hello",
            ...(keepData !== undefined && { keepData }),
          });

          // assert
          assert.strictEqual(outcome, undefined);
          assert.deepStrictEqual(
            await readFile(path.join(otherDataDir, "nested", "sentinel")),
            Buffer.from([31, 65, 0]),
          );
          assert.deepStrictEqual(await loadState(locations.extensionRoot), {
            schemaVersion: STATE_SCHEMA_VERSION,
            marketplaces: {
              mp: {
                name: "mp",
                scope,
                source: { kind: "path", logical: "./src", raw: "./src" },
                addedFromCwd: cwd,
                manifestPath: path.join(cwd, "marketplace.json"),
                lastSuccessfulManifest: JSON.stringify({
                  name: "mp",
                  owner: { name: "fixtures" },
                  plugins: [],
                }),
                marketplaceRoot: cwd,
                plugins: {},
              },
            },
          });
          assert.strictEqual(
            await readFile(locations.baseConfigJsonPath, "utf8"),
            '{\n  "plugins": {},\n  "schemaVersion": 1\n}\n',
          );
          assert.deepStrictEqual(
            await Promise.all(
              [seeded.skillDir, seeded.commandFile, seeded.agentFile, seeded.hooksFile].map(
                (file) => pathExists(file),
              ),
            ),
            [false, false, false, false],
          );
          assert.deepStrictEqual(JSON.parse(await readFile(seeded.mcpJson, "utf8")), {
            mcpServers: {},
          });
          assert.deepStrictEqual(await loadAgentsIndex(locations), {
            schemaVersion: 1,
            agents: [],
            corruptions: [],
          });
          assert.deepStrictEqual(await readDataTree(dataDir), expectedDataTree);
          assert.deepStrictEqual(notifications, [
            {
              message:
                "A plugin operation needs attention.\n" +
                `\n● mp [${scope}]\n  ○ hello v0.0.1 (uninstalled)${expectedReasonBrace}\n` +
                "\n/reload to pick up changes",
              severity: "warning",
            },
          ]);
        } finally {
          await rm(cwd, { recursive: true, force: true });
        }
      });
    });
  }
}

test("WLIF-03: a successful uninstall takes the plugin's workflow envelope off disk", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-workflows-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      // Precondition: without it a fixture that stages nothing makes the
      // absence assertion below pass having removed nothing.
      assert.equal(await pathExists(seeded.workflowEnvelope), true, "envelope present before");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(notifications[0]?.severity, "warning");
      await assert.rejects(() => stat(seeded.workflowEnvelope), { code: "ENOENT" });
      assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-06: an uninstall that took an envelope off disk names the reload remedy", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wlif06-"));
    try {
      // arrange -- `seedFullPlugin` records one workflow and puts its envelope
      // on disk, so the cascade really reports a removal.
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- the envelope is gone and the command it registered is not,
      // because the host exposes no unregister call. The token and the reload
      // trailer state different facts and both are on the screen.
      assert.equal(await pathExists(seeded.workflowEnvelope), false);
      assert.equal(notifications.length, 1);
      assert.deepStrictEqual(notifications[0], {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-06: an uninstall that retired nothing renders the row it always rendered", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wlif06-empty-"));
    try {
      // arrange -- the same verb over a record naming no workflow. The gate is
      // what the cascade REPORTED dropping, so an empty inventory drops
      // nothing and there is nothing to report.
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      record.resources.workflows = [];
      await seedState(locations.extensionRoot, state);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- brace-less and info: the absent `reasons` key is what
      // preserves these bytes, and the severity is what a present-and-empty
      // key would not change but a wrongly-gated token would.
      assert.equal(notifications.length, 1);
      assert.deepStrictEqual(notifications[0], {
        message: "● mp [project]\n  ○ hello v0.0.1 (uninstalled)\n\n/reload to pick up changes",
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-03: uninstalling a plugin with an empty workflow inventory touches no saved file", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-workflows-empty-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      // Overwrite the seeded record with one naming no workflows, while a
      // foreign envelope stays in the shared directory.
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces["mp"]?.plugins["solo"];
      assert.ok(record);
      record.resources.workflows = [];
      await seedState(locations.extensionRoot, state);
      const foreign = await seedWorkflowEnvelope(locations, "someone-else:greet");
      const before = await readdir(locations.workflowsSavedDir);
      assert.deepStrictEqual(before.sort(), ["solo:greet.json", "someone-else:greet.json"]);

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "solo",
      });

      // assert
      assert.equal(notifications[0]?.severity, undefined);
      assert.deepStrictEqual((await readdir(locations.workflowsSavedDir)).sort(), before.sort());
      await stat(foreign);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Prune receives a safe error for a removed member whose data survived", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "prune-data-"));
  const locations = locationsFor("project", cwd);
  const directory = await locations.pluginDataDir("mp", "lib");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "notes"), "saved");
  t.after(async () => {
    await chmod(directory, 0o755);
    await rm(cwd, { recursive: true, force: true });
  });
  await chmod(directory, 0o555);

  // act
  const result = REAL_UNINSTALL_TRANSACTION.runPostCommitCleanup({
    locations,
    completionCache: createCompletionCache(),
    marketplace: "mp",
    plugin: "lib",
    pluginRoot: undefined,
    keepData: false,
  });

  // assert
  await assert.rejects(result, { message: "Saved data may remain." });
});

test("Uninstall warns of saved data after committing the removal", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu2-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      const dataDir = await locations.pluginDataDir("mp", "hello");
      await mkdir(dataDir, { recursive: true });
      const file = path.join(dataDir, "guard.txt");
      await writeFile(file, "guard");
      await chmod(dataDir, 0o555);

      const { ctx, run, notifications } = makeCtx();

      // act
      try {
        await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });
      } finally {
        // Restore perms so the tmpdir cleanup works.
        await chmod(dataDir, 0o755);
      }

      // assert
      // PU-2: state record IS removed (state save committed before cleanup attempt).
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);

      assert.equal(await readFile(file, "utf8"), "guard");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      assert.equal(
        notifications[0]?.message,
        "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\nSaved data may remain for hello@mp [project].\n\n/reload to pick up changes",
      );
    } finally {
      // Tmpdir teardown handles the rest.
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// NFR-10 (a containment assertion must never be absorbed by a D-19-01
// hygiene `catch {}`) ---

test("NFR-10: pluginDataDir containment failure PROPAGATES; it is not swallowed as a cleanup leak", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-nfr10-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      // Mount the plugin data dir as a SYMLINK pointing outside dataRoot.
      // assertPathInside lstat's every segment from dataRoot down and throws
      // SymlinkRefusedError on the first symlink, so pluginDataDir("mp",
      // "hello") -- and ONLY that getter -- fails. uninstall.ts calls it
      // exactly once, in runPostUninstallCleanup, which isolates this to the
      // call under test. pluginCacheFile resolves under cacheDir and is
      // unaffected, so the cleanup step before it still runs normally.
      const escape = await mkdtemp(path.join(tmpdir(), "uninstall-nfr10-escape-"));
      const parent = await locations.marketplaceDataDir("mp");
      await mkdir(parent, { recursive: true });
      const dataDir = path.join(parent, "hello");
      await rm(dataDir, { recursive: true, force: true });
      await symlink(escape, dataDir);

      const { ctx, run } = makeCtx();

      // act & assert
      // The getter sits outside the D-19-01 try, so a refused symlink is
      // distinguishable from an rm leak. D-19-01 sanctions swallowing the
      // cleanup, not the assertion guarding it.
      await assert.rejects(
        uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        }),
        (err: unknown) =>
          err instanceof Error && /symlink|contain/i.test(`${err.name} ${err.message}`),
        "a refused symlink under dataRoot must reach the caller, not be absorbed by the hygiene catch",
      );

      await rm(escape, { recursive: true, force: true });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// PU-3 + PU-7 (foreign content -> cascade fails -> state retained, index retained) ---

test("PU-3 + PU-7: foreign agent content -> V2 PluginFailedMessage + state record retained + agents-index row retained", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu7-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      // Pre-stage a FOREIGN agent file at the target -- right basename prefix
      // but body LACKS the marker, so the agents bridge soft-fails the rm
      // and preserves the index row.
      await mkdir(locations.agentsDir, { recursive: true });
      const agentName = "pi-claude-marketplace-hello-foreign";
      const agentFile = path.join(locations.agentsDir, `${agentName}.md`);
      await writeFile(agentFile, "---\nname: foreign\n---\n\nNo marker here.\n");

      // Seed the agents-index pointing at the foreign file.
      const agentsIndex: AgentsIndex = {
        schemaVersion: 1,
        agents: [
          {
            plugin: "hello",
            marketplace: "mp",
            sourceAgent: "foreign",
            generatedName: agentName,
            sourcePath: "/orig/foreign.md",
            targetPath: agentFile,
            sourceHash: "deadbeef",
            droppedFields: [],
            droppedTools: [],
            warnings: [],
            ...sameGrantForms(PLAIN_BLOCK),
          },
        ],
      };
      await atomicWriteJson(locations.agentsIndexPath, agentsIndex);

      // Seed state record listing the agent.
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord({ agents: [agentName] }) },
          },
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // PU-3: state record still present -- cascade failure aborted the save.
      const after = await loadState(locations.extensionRoot);
      assert.ok("mp" in after.marketplaces, "marketplace retained");
      assert.ok("hello" in (after.marketplaces["mp"]?.plugins ?? {}), "plugin record retained");

      // PU-7: foreign agent file STILL on disk (was not rm'd).
      assert.ok(await pathExists(agentFile), "foreign agent file retained");

      // PU-7: agents-index row STILL present.
      const loadedIdx = await loadAgentsIndex(locations);
      assert.equal(loadedIdx.agents.length, 1, "agents-index row retained");
      assert.equal(loadedIdx.agents[0]?.generatedName, agentName);

      // V2 byte form per docs/output-catalog.md `failure-permission-denied`
      // shape. ATTR-09 / D-47-B: the cause is an AgentsUnstageFailureError
      // (foreign content owned by another process), which narrowCascadeFailure
      // maps to the truthful `"source mismatch"` member rather than claiming
      // the plugin is gone from the manifest.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      // UXG-07 (D-29-02/03): the "A plugin operation has failed."
      // summary line is prepended before the cascade body (1 failed plugin,
      // mp glyph `●` so the marketplace did not fail).
      assert.equal(
        (notifications[0]?.message ?? "").startsWith(
          "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello v0.0.1 (failed) {source mismatch}\n",
        ),
        true,
        `V2 failure row prefix mismatch: got "${notifications[0]?.message ?? ""}"`,
      );
      // The 4-space-indent `cause:` trailer surfaces the AgentsUnstageFailureError
      // message verbatim per D-16-08; the regex below confirms the underlying
      // bridge text is present.
      assert.match(notifications[0]?.message ?? "", /Failed to remove .* agent/i);
      // No reload-hint on failure -- a failed uninstall did not remove
      // anything per docs/output-catalog.md:376.
      assert.equal(
        (notifications[0]?.message ?? "").includes("/reload to pick up changes"),
        false,
        "failed uninstall must not emit reload-hint trailer",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// PU-5 silent converge -- record absent -----------------------------

test("PU-5 / D-01: standalone uninstall of an already-gone plugin -> error row (not installed)", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu5-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {}, // empty -- the plugin we ask for is absent
          },
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "absent-plugin",
      });

      // assert
      // D-01: the standalone command names an absent target it cannot operate
      // on -> error row. The orchestrated reconcile
      // converge stays silent (covered separately).
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.ok(
        (notifications[0]?.message ?? "").startsWith("A plugin operation has failed.\n\n"),
        `PU-5 error summary mismatch: got "${notifications[0]?.message ?? ""}"`,
      );
      assert.match(notifications[0]?.message ?? "", /⊘ absent-plugin \(failed\) \{not installed\}/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ATTR-04 / M4: marketplace record itself absent -> LOUD {marketplace not added} (explicit scope)", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu5b-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // Do NOT seed state -- entire state.json missing in BOTH scopes. The
      // marketplace was never added; ATTR-04 makes this LOUD (distinct from
      // the silent already-gone-plugin converge above). The standalone
      // `marketplace-not-added` variant carries the requested-scope bracket.
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "missing-mp",
        plugin: "missing-plugin",
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.equal(
        notifications[0]?.message,
        "A marketplace operation has failed.\n\n⊘ missing-mp [project] (failed) {marketplace not added}",
      );
      // No state mutation -- the resolver short-circuits before the guard.
      const after = await loadState(locations.extensionRoot);
      assert.deepEqual(after.marketplaces, {});
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-08-07: uninstall of a plugin named constructor reports it as not installed and changes no file", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-own-key-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {},
          },
        },
      });
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "constructor",
      });

      // assert
      assert.deepEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ constructor (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), stateBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SCOPE-01: explicit-scope uninstall of an other-scope-only target names the scope the container sits in", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-scope01-"));
    try {
      // arrange
      // The plugin is installed in USER scope; the operator asks PROJECT.
      const userLocations = locationsFor("user", cwd);
      await seedState(userLocations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "user",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord({}) },
          },
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // SCOPE-01: not silent, not {not in manifest}. Nothing of the
      // marketplace is installed at the requested scope, so the PLUGIN is the
      // row's subject and the brace names where the container really is
      // beside `not installed`. The user record is untouched.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.equal(
        notifications[0]?.message,
        "A plugin operation has failed.\n\n" +
          "● mp [project]\n" +
          "  ⊘ hello (failed) {not installed, marketplace in user scope}",
      );
      const userAfter = await loadState(userLocations.extensionRoot);
      assert.ok("hello" in (userAfter.marketplaces["mp"]?.plugins ?? {}), "user record retained");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// PU-8 reload-hint gating (per-variant trigger ladder per D-16-12) ----------

test("PU-8 (a): uninstalled variant -> reload-hint always emitted by notify() per D-16-12", async () => {
  // Already covered by PU-1 test above; this assertion is the explicit gate.
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu8a-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      // Pre-stage one skill so the cascade reports >=1 dropped.
      const skillDir = path.join(locations.skillsTargetDir, "lonely-skill");
      await mkdir(skillDir, { recursive: true });
      await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: lonely-skill\n---\nbody\n");

      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { lonely: makePluginRecord({ skills: ["lonely-skill"] }) },
          },
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "lonely",
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(
        notifications[0]?.message,
        "● mp [project]\n  ○ lonely v0.0.1 (uninstalled)\n\n/reload to pick up changes",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PU-8 (b): V2 per-variant reload-hint -- emitted on uninstalled even with zero dropped (cascade stub)", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-pu8b-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { empty: makePluginRecord() }, // record exists, no resources
          },
        },
      });

      // Inject a cascade stub that reports zero dropped across every bridge.
      // (The non-stubbed path would also do this since the plugin has no
      // resources, but the stub makes the intent unambiguous.)
      const cascade: typeof cascadeUnstagePlugin = () =>
        Promise.resolve({
          ok: true,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
        });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "empty",
        cascade,
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, undefined);
      // Contract per D-16-12: reload-hint trigger is per-variant
      // (uninstalled is state-changing) NOT per-cascade-resource-count.
      // There is no "zero dropped suppresses hint" gate -- the hint is
      // emitted structurally from the PluginUninstalledMessage status.
      assert.equal(
        notifications[0]?.message,
        "● mp [project]\n  ○ empty v0.0.1 (uninstalled)\n\n/reload to pick up changes",
      );
      // Plugin record still removed.
      const after = await loadState(locations.extensionRoot);
      assert.equal("empty" in (after.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// MSG-SD-3 -- soft-dep markers structurally absent from (uninstalled) rows

test("MSG-SD-3: uninstall NEVER emits soft-dep markers (structural via V2 PluginUninstalledMessage)", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-sd3-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      // A run whose snapshot has neither companion loaded -> companion deps
      // both unloaded. In the install / reinstall / update path this would
      // trigger per-row `{requires pi-subagents}` + `{requires pi-mcp-adapter}`
      // markers; on the uninstall path the marker is structurally
      // impossible because PluginUninstalledMessage has no `dependencies`
      // field (D-15-02 / MSG-SD-3), so resolveRows has no dependency to
      // compose a marker from.
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(notifications.length, 1);
      const message = notifications[0]?.message ?? "";
      assert.equal(
        message.includes("{requires pi-subagents"),
        false,
        "MSG-SD-3: per-row {requires pi-subagents} marker must NOT appear on (uninstalled) rows",
      );
      assert.equal(
        message.includes("requires pi-mcp-adapter"),
        false,
        "MSG-SD-3: per-row {requires pi-mcp-adapter} marker must NOT appear on (uninstalled) rows",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-03-INV :: uninstall invalidates plugin cache for the target marketplace", async () => {
  // The uninstall changes the plugin's row from installed to available, so the
  // cache drop follows the state save.
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-d03inv-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const completionCache = createCompletionCache();
      const uninstallPlugin = createUninstallOperation(
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        completionCache,
      );

      const pluginCachePath = await locations.pluginCacheFile("mp");
      await mkdir(path.dirname(pluginCachePath), { recursive: true });
      await writeFile(pluginCachePath, "stale\n", "utf8");

      const { ctx, run } = makeCtx();

      // act
      await uninstallPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(await pathExists(pluginCachePath), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// Silent catch after dropMarketplaceCache: exercises the swallowed EISDIR
// when the plugin cache path is a directory. The underlying unlink() throws
// (EISDIR != ENOENT so dropMarketplaceCache re-throws), the catch in
// uninstall.ts swallows it, and the success notification is still emitted.

test("cache-drop EISDIR swallowed: success notification still emitted, plugin record removed", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-cache-eisdir-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord() },
          },
        },
      });

      // Pre-create the cache file path as a DIRECTORY so unlink() throws
      // EISDIR (not ENOENT), causing dropMarketplaceCache to re-throw and
      // hit the catch in uninstall.ts which swallows it silently.
      const pluginCachePath = await locations.pluginCacheFile("mp");
      await mkdir(pluginCachePath, { recursive: true });

      const cascade: typeof cascadeUnstagePlugin = () =>
        Promise.resolve({
          ok: true,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
        });

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert
      // (1) Exactly one notification with undefined severity (success row).
      assert.equal(notifications.length, 1, "exactly one notification on cache-drop failure");
      assert.equal(notifications[0]?.severity, undefined, "notification must be success severity");
      // (2) Plugin record removed from state.
      const after = await loadState(locations.extensionRoot);
      assert.equal(
        "hello" in (after.marketplaces["mp"]?.plugins ?? {}),
        false,
        "plugin record must be removed even when cache drop threw",
      );
      // (3) No error notification surfaced.
      const errNotifications = notifications.filter((n) => n.severity === "error");
      assert.equal(
        errNotifications.length,
        0,
        "cache-drop EISDIR must be swallowed silently -- no error notification",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// TR-03: cascade ghost-record correctness ---------------------
//
// Two regression tests cover the partial-cascade-failure surface:
//
//   (a) non-AG-5 partial failure: cascade dropped {skill1, cmd1} before
//       throwing; the persisted state row MUST have resources.skills/
//       prompts shrunken so they reference only artifacts still on disk
//       (no ghost record). The remaining axes (agents, mcpServers) stay
//       intact because the cascade did not advance past commands.
//   (b) AG-5 cause (AgentsUnstageFailureError): the persisted state row
//       MUST be preserved INTACT -- foreign content owned by another
//       process must not cause data loss. The cascade primitive itself
//       reports dropped.skills/.commands, but the orchestrator MUST
//       discard the filter on the AG-5 path so a retry has the complete
//       resources.* history.
//
// Both tests stub the cascade (no real filesystem race needed) and
// re-load state from disk after the orchestrator call to verify the
// mutation persisted (in-memory-only mutations are silent
// regressions if not checked against disk).

test("TR-03 (non-AG-5 partial): resources.* filtered by outcome.dropped.*; sRecord shrunk on disk", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-tr03-partial-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // Seed a record with TWO of each resource so the filter is visible.
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {
              hello: makePluginRecord({
                skills: ["skill1", "skill2"],
                prompts: ["cmd1", "cmd2"],
                agents: ["agent1", "agent2"],
                hooks: ["hello"],
                mcpServers: ["mcp1", "mcp2"],
              }),
            },
          },
        },
      });

      // Stub: cascade dropped {skill1} + {cmd1} then threw a non-AG-5 cause
      // (an EACCES on the agents axis). The orchestrator must filter
      // resources.skills (remove skill1), resources.prompts (remove cmd1
      // -- CRITICAL field-name mapping dropped.commands -> resources.prompts),
      // and leave resources.agents + resources.mcpServers untouched (the
      // cascade did not advance to them).
      const cascade: typeof cascadeUnstagePlugin = () => {
        const err = Object.assign(new Error("EACCES on agent unlink"), { code: "EACCES" });
        return Promise.resolve({
          ok: false,
          dropped: {
            skills: ["skill1"],
            commands: ["cmd1"],
            agents: [],
            hooks: ["hello"],
            mcpServers: [],
            workflows: [],
          },
          cause: err,
        });
      };

      const { ctx, run, notifications } = makeCtx();
      const ownerRuntime = createHooksRuntime();
      // D-LOC-01: the session hydrate found the project trusted.
      ownerRuntime.recordProjectTrust(cwd, true);
      const peerRuntime = createHooksRuntime();
      peerRuntime.recordProjectTrust(cwd, true);
      const hooksRouting = await populateRuntimeRoute(cwd, ownerRuntime, {
        command: "echo partial-owner",
        marketplace: "mp",
        plugin: "hello",
      });
      await populateRuntimeRoute(cwd, peerRuntime, {
        command: "echo partial-peer",
        marketplace: "mp",
        plugin: "hello",
      });

      // act
      await createUninstallOperation(
        hooksRouting,
        createCompletionCache(),
      )({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert
      // (1) Re-load state from disk. The shrunken-row contract requires
      // saveState to have committed; the disk re-load catches in-memory-only
      // mutations that never reach state.json.
      const after = await loadState(locations.extensionRoot);
      const sRecord = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(sRecord !== undefined, "plugin record retained (partial failure -> shrunken row)");
      // (2) Filtered axes -- dropped artifact names removed.
      assert.deepEqual(
        sRecord.resources.skills,
        ["skill2"],
        "resources.skills filtered: skill1 dropped, skill2 retained",
      );
      assert.deepEqual(
        sRecord.resources.prompts,
        ["cmd2"],
        "resources.prompts filtered via dropped.commands -> resources.prompts mapping",
      );
      // (3) Un-advanced axes -- nothing in outcome.dropped, nothing filtered.
      assert.deepEqual(
        sRecord.resources.agents,
        ["agent1", "agent2"],
        "resources.agents untouched (cascade did not advance past commands)",
      );
      assert.deepEqual(
        sRecord.resources.mcpServers,
        ["mcp1", "mcp2"],
        "resources.mcpServers untouched (cascade did not advance past commands)",
      );

      // (4) Exactly one notification, severity=error, V2 failure surface.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.ok(
        (notifications[0]?.message ?? "").startsWith(
          "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello v0.0.1 (failed) {permission denied}\n",
        ),
        `TR-03 partial: expected failure row; got "${notifications[0]?.message ?? ""}"`,
      );
      // (5) No reload-hint trailer on failure (cleanup branch skipped; the
      // (uninstalled) variant never reached the notify call).
      assert.equal(
        (notifications[0]?.message ?? "").includes("/reload to pick up changes"),
        false,
        "TR-03 partial: failed uninstall must not emit reload-hint trailer",
      );
      assert.deepEqual(ownerRuntime.getRoutingBucket("PreToolUse"), []);
      assert.deepEqual(
        peerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["hello"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-06: a partial uninstall cascade that took an envelope off disk names the reload remedy", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wlif06-failed-"));
    try {
      // arrange -- the partial-cascade shape above with one workflow among the
      // artifacts the cascade REPORTED dropping before it threw. A command is
      // then registered over a removed envelope AND the uninstall did not
      // finish, so the row owes both facts; the case above, whose cascade drops
      // no workflow, is the negative control that keeps the token gated.
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord({ skills: ["skill1"], workflows: ["mp:greet"] }) },
          },
        },
      });

      const cascade: typeof cascadeUnstagePlugin = () => {
        const err = Object.assign(new Error("EACCES on agent unlink"), { code: "EACCES" });
        return Promise.resolve({
          ok: false,
          dropped: {
            skills: ["skill1"],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: ["mp:greet"],
          },
          cause: err,
        });
      };

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert -- the token joins the failure reason at the tail rather than
      // replacing it, in the same last position every other stamping verb gives
      // it. Severity stays `error`: the uninstall was not carried out, which
      // outranks the warning band the token carries alone.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.ok(
        (notifications[0]?.message ?? "").startsWith(
          "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {permission denied, stale workflow command}\n",
        ),
        `WLIF-06: expected the tail token on the failure row; got "${notifications[0]?.message ?? ""}"`,
      );
      // The reload trailer is still structurally absent: the token is about a
      // command that is already registered, not about something to pick up.
      assert.equal(
        (notifications[0]?.message ?? "").includes("/reload to pick up changes"),
        false,
        "WLIF-06: a failed uninstall must not emit the reload-hint trailer",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("TR-03 (AG-5 cause): full row preserved intact when cause instanceof AgentsUnstageFailureError", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-tr03-ag5-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // Seed a record with TWO of each resource so the AG-5 preservation
      // is unambiguously visible (any filter would shrink the row).
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {
              hello: makePluginRecord({
                skills: ["skill1", "skill2"],
                prompts: ["cmd1", "cmd2"],
                agents: ["agent1", "agent2"],
                mcpServers: ["mcp1", "mcp2"],
              }),
            },
          },
        },
      });

      // Stub: cascade dropped {skill1} + {cmd1} then threw an
      // AgentsUnstageFailureError (AG-5 foreign content). The orchestrator
      // MUST throw out of the guard (ST-7 abort-save) so the row stays
      // intact -- foreign content owned by another process must not cause
      // data loss.
      const cascade: typeof cascadeUnstagePlugin = () => {
        const err = new AgentsUnstageFailureError("foreign content at agent1", [
          { generatedName: "agent1", targetPath: "/agents/agent1.md", reason: "missing marker" },
        ]);
        return Promise.resolve({
          ok: false,
          dropped: {
            skills: ["skill1"],
            commands: ["cmd1"],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
          cause: err,
        });
      };

      const { ctx, run, notifications } = makeCtx();
      const ownerRuntime = createHooksRuntime();
      // D-LOC-01: the session hydrate found the project trusted.
      ownerRuntime.recordProjectTrust(cwd, true);
      const hooksRouting = await populateRuntimeRoute(cwd, ownerRuntime, {
        command: "echo ag5-owner",
        marketplace: "mp",
        plugin: "hello",
      });

      // act
      await createUninstallOperation(
        hooksRouting,
        createCompletionCache(),
      )({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert
      // (1) Re-load state from disk. AG-5 must preserve the FULL row.
      const after = await loadState(locations.extensionRoot);
      const sRecord = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(sRecord !== undefined, "plugin record retained (AG-5 preserves row)");
      // (2) Every axis untouched -- the cascade reported dropped.skills
      // + dropped.commands, but the orchestrator MUST discard the filter
      // on the AG-5 path (the row must be a faithful pre-cascade snapshot
      // so a retry has the complete resources.* history).
      assert.deepEqual(
        sRecord.resources.skills,
        ["skill1", "skill2"],
        "AG-5: resources.skills UNCHANGED (filter discarded on AG-5 cause)",
      );
      assert.deepEqual(
        sRecord.resources.prompts,
        ["cmd1", "cmd2"],
        "AG-5: resources.prompts UNCHANGED (filter discarded on AG-5 cause)",
      );
      assert.deepEqual(
        sRecord.resources.agents,
        ["agent1", "agent2"],
        "AG-5: resources.agents UNCHANGED",
      );
      assert.deepEqual(
        sRecord.resources.mcpServers,
        ["mcp1", "mcp2"],
        "AG-5: resources.mcpServers UNCHANGED",
      );

      // (3) AG-5 still emits the V2 PluginFailedMessage via the outer catch
      // block (PU-3 + PU-7 invariant preserved). ATTR-09 / D-47-B: the
      // foreign-content cause now narrows to the truthful `{source mismatch}`.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.ok(
        (notifications[0]?.message ?? "").startsWith(
          "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello v0.0.1 (failed) {source mismatch}\n",
        ),
        `TR-03 AG-5: expected failure row; got "${notifications[0]?.message ?? ""}"`,
      );
      assert.deepEqual(
        ownerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["hello"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { code, reason } of [
  { code: "EIO", reason: "unreadable" },
  { code: "ENOENT", reason: "source missing" },
] as const) {
  test(`cascade failure maps ${code} to ${reason}`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), `uninstall-cascade-${code.toLowerCase()}-`));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedFullPlugin(locations, "mp", "hello", cwd);
        const cause = Object.assign(new Error(`${code} during cascade`), { code });
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          cascade: cascadeFailure(cause),
        });

        // assert
        assert.equal(outcome, undefined);
        assert.deepEqual(notifications, [
          {
            message:
              `A plugin operation has failed.\n\n● mp [project]\n` +
              `  ⊘ hello v0.0.1 (failed) {${reason}}\n` +
              `    cause: ${code} during cascade`,
            severity: "error",
          },
        ]);
        const state = await loadState(locations.extensionRoot);
        assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("cascade failure maps StateLockHeldError to lock held independently of its message", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-cascade-lock-held-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const cause = new StateLockHeldError("project", locations.stateLockFile);
      cause.message = "wording deliberately unrelated to contention";
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade: cascadeFailure(cause),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {lock held}\n" +
            "    cause: wording deliberately unrelated to contention",
          severity: "error",
        },
      ]);
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("cascade failure maps an unclassified error to unreadable", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-cascade-unclassified-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const cause = new Error("unexpected cascade failure");
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade: cascadeFailure(cause),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {unreadable}\n" +
            "    cause: unexpected cascade failure",
          severity: "error",
        },
      ]);
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("cascade failure without a cause uses the exported fallback error", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-cascade-no-cause-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const noCauseCascade: typeof cascadeUnstagePlugin = () =>
        Promise.resolve({
          ok: false,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
        });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade: noCauseCascade,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {unreadable}\n" +
            '    cause: Cascade unstage failed for plugin "hello".',
          severity: "error",
        },
      ]);
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("cascade string rejection is normalized before rendering", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-cascade-string-rejection-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const rejectNonError = Promise.reject.bind(Promise);
      const stringRejectingCascade: typeof cascadeUnstagePlugin = () =>
        rejectNonError("string cascade rejection");
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade: stringRejectingCascade,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {unreadable}\n" +
            "    cause: string cascade rejection",
          severity: "error",
        },
      ]);
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// RECON-03: orchestrated-mode coverage
// ───────────────────────────────────────────────────────────────────────────

test("RECON-03 uninstall orchestrated mode -- cascade failure returns a typed result with ZERO notify calls", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-cascade-failure-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const cause = Object.assign(new Error("cascade denied"), { code: "EACCES" });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade: cascadeFailure(cause),
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepEqual(outcome, {
        status: "failed",
        reason: "permission denied",
        error: cause,
        cause: "cascade denied",
      });
      assert.deepEqual(notifications, []);
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RECON-03 uninstall orchestrated mode -- success returns { status: 'uninstalled', name, version } with ZERO notify calls", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-ok-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const dataDir = await locations.pluginDataDir("mp", "hello");
      await mkdir(path.join(dataDir, "nested"), { recursive: true });
      await writeFile(path.join(dataDir, "nested", "history"), "orchestrated history\n");
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
        keepData: true,
        pendingReplacement: "next",
      });

      // assert
      assert.deepStrictEqual(outcome, { status: "uninstalled", name: "hello", version: "0.0.1" });
      if (outcome.status === "uninstalled") {
        assert.equal(outcome.name, "hello");
      }

      assert.strictEqual(
        await readFile(path.join(dataDir, "nested", "history"), "utf8"),
        "orchestrated history\n",
      );
      assert.deepStrictEqual(notifications, []);

      // State record removed via orchestrated path -- same cascade ran.
      const after = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(after.marketplaces.mp?.pendingReplacements, ["next"]);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-06 uninstall orchestrated mode -- PU-5 silent converge (record already absent) returns { status: 'converged' }, never 'uninstalled', with ZERO notify calls", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-converge-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // Marketplace container present, plugin record ABSENT -- the PU-5
      // converge arm (another process completed first, or there was never
      // an install). The orchestrated outcome must be the explicit
      // `converged` variant so applyReconcile can drop the row instead of
      // reporting an uninstall this process did not perform.
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {},
          },
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "absent-plugin",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
      assert.ok(outcome);
      assert.equal(
        outcome.status,
        "converged",
        "PU-5 converge must surface as the explicit converged arm (WR-06)",
      );
      if (outcome.status === "converged") {
        assert.equal(outcome.name, "absent-plugin");
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test(
  "WR-06 uninstall orchestrated mode -- marketplace removed after resolution converges without mutation",
  { skip: FIFO_SKIP, timeout: 60_000 },
  async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-concurrent-marketplace-removal-"));
      let stateServer: FifoStateServer | undefined;
      try {
        // arrange: state.json is a FIFO. Its FIRST read -- the unlocked
        // cross-scope resolution -- sees the marketplace; its SECOND read --
        // the locked re-load inside the transaction -- sees it gone, removed
        // by the other process. The pipe pairs each read with one payload, so
        // the removal provably lands between them.
        const locations = locationsFor("project", cwd);
        await mkdir(locations.extensionRoot, { recursive: true });
        const userLocations = locationsFor("user", cwd);
        await seedState(userLocations.extensionRoot, {
          schemaVersion: STATE_SCHEMA_VERSION,
          marketplaces: {},
        });

        const presentState = await serializedStateBytes({
          schemaVersion: STATE_SCHEMA_VERSION,
          marketplaces: {
            mp: {
              name: "mp",
              scope: "project",
              source: pathSource("./mp-src"),
              addedFromCwd: cwd,
              manifestPath: path.join(cwd, "marketplace.json"),
              lastSuccessfulManifest: JSON.stringify({
                name: "mp",
                owner: { name: "fixtures" },
                plugins: [],
              }),
              marketplaceRoot: cwd,
              plugins: { hello: makePluginRecord() },
            },
          },
        });
        const removedState = await serializedStateBytes({
          schemaVersion: STATE_SCHEMA_VERSION,
          marketplaces: {},
        });

        createStateFifo(locations.stateJsonPath);
        stateServer = startFifoStateServer({
          statePath: locations.stateJsonPath,
          payloads: [presentState, removedState],
        });
        await stateServer.ready;
        const { ctx, run, notifications } = makeCtx();
        let cascadeCalls = 0;

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          cwd,
          marketplace: "mp",
          plugin: "hello",
          cascade: (...args) => {
            cascadeCalls += 1;
            return cascadeUnstagePlugin(...args);
          },
          notifications: { mode: "orchestrated" },
        });
        const serverResult = await stateServer.complete;

        // assert
        assert.deepEqual(
          stateServer.messages,
          ["ready", "served:1", "served:2"],
          "uninstall must read state.json exactly twice: once to resolve, once under the lock",
        );
        assert.deepEqual(serverResult, { code: 0, signal: null });
        assert.equal(stateServer.stderr(), "");
        assert.deepEqual(outcome, { status: "converged", name: "hello" });
        assert.equal(cascadeCalls, 0);
        assert.deepEqual(notifications, []);
        // A save renames the orchestrator's own file over the state path, so
        // the harness sentinel surviving IS the no-mutation proof (WR-04:
        // converge never saves).
        assert.equal(
          await readFile(locations.stateJsonPath, "utf8"),
          OVER_READ_SENTINEL,
          "PU-5 converge must leave state.json untouched",
        );
      } finally {
        stateServer?.kill();
        await rm(cwd, { recursive: true, force: true });
      }
    });
  },
);

test("RECON-03 uninstall orchestrated mode -- missing marketplace returns { status: 'failed', reason: 'marketplace not added' } no notifications", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-na-"));
    try {
      // arrange
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "absent-mp",
        plugin: "anything",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
      assert.ok(outcome);
      assert.equal(outcome.status, "failed");
      if (outcome.status === "failed") {
        assert.equal(outcome.reason, "marketplace not added");
        assert.ok(outcome.error instanceof MarketplaceNotFoundError);
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RECON-03 uninstall standalone-default mode -- omitted notifications option remains byte-identical to today", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-default-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "byte-hello", cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "byte-hello",
      });

      // assert
      assert.equal(outcome, undefined, "standalone (omitted) returns undefined");
      assert.equal(notifications.length, 1);
      assert.equal(
        notifications[0]?.message,
        "A plugin operation needs attention.\n\n● mp [project]\n  ○ byte-hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WB-01/WB-02 write-back, --local, WR-09, CFG-03
// ──────────────────────────────────────────────────────────────────────────

test("WB-01: standalone uninstall deletes the plugin entry from claude-plugins.json", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wb01-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      // Pre-seed claude-plugins.json with the plugin entry so we can verify
      // the delete actually removes it.
      await saveConfig(
        locations.baseConfigJsonPath,
        {
          schemaVersion: 1,
          plugins: { "hello@mp": {}, "keep@mp": {} },
        },
        locations.scopeRoot,
      );

      const { ctx, run } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const cfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(cfg.status, "valid");
      if (cfg.status === "valid") {
        assert.equal(cfg.config.plugins?.["hello@mp"], undefined);
        // Other plugin entry preserved.
        assert.deepEqual(cfg.config.plugins?.["keep@mp"], {});
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09: orchestrated-mode uninstall SKIPS write-back; config untouched", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wb01-orch-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      await saveConfig(
        locations.baseConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": {} } },
        locations.scopeRoot,
      );
      const bytesBefore = await readFile(locations.baseConfigJsonPath);

      const { ctx, run } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      // Config file byte-identical -- orchestrated mode skipped the write-back.
      const bytesAfter = await readFile(locations.baseConfigJsonPath);
      assert.deepEqual(bytesAfter, bytesBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WB-01: ALREADY-GONE uninstall leaves config byte-unchanged", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wb01-gone-"));
    try {
      const locations = locationsFor("project", cwd);
      // Seed marketplace but NOT the plugin record -- triggers PU-5 silent converge.
      await mkdir(locations.extensionRoot, { recursive: true });
      await saveState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {},
          },
        },
      });

      await saveConfig(
        locations.baseConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": {} } },
        locations.scopeRoot,
      );
      const bytesBefore = await readFile(locations.baseConfigJsonPath);

      const { ctx, run } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Config bytes UNCHANGED -- alreadyGone arm short-circuits before write-back.
      const bytesAfter = await readFile(locations.baseConfigJsonPath);
      assert.deepEqual(bytesAfter, bytesBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CFG-03: invalid config aborts uninstall; basename-only cause; state untouched", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wb01-cfg03-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);

      // Seed invalid base config.
      await mkdir(path.dirname(locations.baseConfigJsonPath), { recursive: true });
      await writeFile(locations.baseConfigJsonPath, "{ not valid json", "utf8");

      // WR-04: the abort must not rewrite state.json at
      // all -- bytes AND mtime stable (no-save abort discipline).
      const statePath = path.join(locations.extensionRoot, "state.json");
      const stateBytesPre = await readFile(statePath, "utf8");
      const stateMtimePre = (await stat(statePath)).mtimeMs;

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      assert.match(note.message, /\{invalid manifest\}/);
      assert.ok(
        !note.message.includes(locations.baseConfigJsonPath),
        `MUST NOT leak absolute baseConfigJsonPath, got: ${note.message}`,
      );

      // State record was NOT removed.
      const after = await loadState(locations.extensionRoot);
      assert.ok("hello" in (after.marketplaces["mp"]?.plugins ?? {}));

      // WR-04: state.json bytes + mtime unchanged on the CFG-03 abort.
      assert.equal(await readFile(statePath, "utf8"), stateBytesPre);
      assert.equal((await stat(statePath)).mtimeMs, stateMtimePre);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CFG-03 orchestrated invalid config returns a typed result without notification or mutation", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orch-invalid-config-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await mkdir(path.dirname(locations.baseConfigJsonPath), { recursive: true });
      await writeFile(locations.baseConfigJsonPath, "{ not valid json", "utf8");
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const cause = 'Config file "claude-plugins.json" failed schema validation.';
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepEqual(outcome, {
        status: "failed",
        reason: "invalid manifest",
        error: new Error(cause),
        cause,
      });
      assert.deepEqual(notifications, []);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), stateBytes);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// LAYER-04 / D-MF-03: a named uninstall acts on its target layer only
// ──────────────────────────────────────────────────────────────────────────

const BASE_LAYER_WITH_MARKETPLACE =
  '{"schemaVersion":1,"marketplaces":{"mp":{"source":"./src"}}}\n';
const LAYER_DECLARING_HELLO = '{"schemaVersion":1,"plugins":{"hello@mp":{}}}\n';

/** Write the base and local layer configs of the scope as the exact bytes given. */
async function writeLayerConfigs(
  locations: ReturnType<typeof locationsFor>,
  layers: { readonly base: string; readonly local: string },
): Promise<void> {
  await mkdir(locations.scopeRoot, { recursive: true });
  await writeFile(locations.baseConfigJsonPath, layers.base, "utf8");
  await writeFile(locations.localConfigJsonPath, layers.local, "utf8");
}

/** The bytes of both layer configs and of `state.json`, with the state file's mtime. */
async function readScopeFiles(locations: ReturnType<typeof locationsFor>): Promise<{
  readonly base: string;
  readonly local: string;
  readonly state: string;
  readonly stateMtime: number;
}> {
  return {
    base: await readFile(locations.baseConfigJsonPath, "utf8"),
    local: await readFile(locations.localConfigJsonPath, "utf8"),
    state: await readFile(locations.stateJsonPath, "utf8"),
    stateMtime: (await stat(locations.stateJsonPath)).mtimeMs,
  };
}

for (const { title, local, layers, expectedMessage } of [
  {
    title: "a flagless uninstall of a plugin only the local layer declares",
    local: false,
    layers: { base: BASE_LAYER_WITH_MARKETPLACE, local: LAYER_DECLARING_HELLO },
    expectedMessage:
      "A plugin operation has failed.\n\n● mp [project]\n" +
      "  ⊘ hello v0.0.1 (failed) {plugin in local layer only}\n" +
      "    cause: The plugin hello@mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
  },
  {
    title: "a --local uninstall of a plugin only the base layer declares",
    local: true,
    layers: { base: LAYER_DECLARING_HELLO, local: '{"schemaVersion":1}\n' },
    expectedMessage:
      "A plugin operation has failed.\n\n● mp [project]\n" +
      "  ⊘ hello v0.0.1 (failed) {plugin in base layer only}\n" +
      "    cause: The plugin hello@mp is declared only in the base config (claude-plugins.json). Run the command again without --local.",
  },
]) {
  test(`LAYER-04: ${title} is refused and changes nothing`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-refusal-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedFullPlugin(locations, "mp", "hello", cwd);
        await writeLayerConfigs(locations, layers);
        const filesBefore = await readScopeFiles(locations);
        const cascade = mock<typeof cascadeUnstagePlugin>({ exactParams: true, name: "cascade" });
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          local,
          cascade,
        });

        // assert
        assert.strictEqual(outcome, undefined);
        assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
        assert.deepStrictEqual(await readScopeFiles(locations), filesBefore);
        verify(cascade);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("CFG-03: a standalone uninstall whose other layer is invalid names that file and changes nothing", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-other-invalid-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeLayerConfigs(locations, {
        base: LAYER_DECLARING_HELLO,
        local: "{ not valid json",
      });
      const filesBefore = await readScopeFiles(locations);
      const cascade = mock<typeof cascadeUnstagePlugin>({ exactParams: true, name: "cascade" });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert
      assert.strictEqual(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello (failed) {invalid manifest}\n" +
            '    cause: Config file "claude-plugins.local.json" failed schema validation.',
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await readScopeFiles(locations), filesBefore);
      verify(cascade);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09: an orchestrated uninstall of a plugin only the local layer declares is not refused", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeLayerConfigs(locations, {
        base: BASE_LAYER_WITH_MARKETPLACE,
        local: LAYER_DECLARING_HELLO,
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, { status: "uninstalled", name: "hello", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(
        await readFile(locations.localConfigJsonPath, "utf8"),
        LAYER_DECLARING_HELLO,
      );
      assert.strictEqual(
        (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["hello"],
        undefined,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-04: a plugin that is not installed reports not installed whatever the other layer declares", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-not-installed-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "other", cwd);
      await writeLayerConfigs(locations, {
        base: BASE_LAYER_WITH_MARKETPLACE,
        local: LAYER_DECLARING_HELLO,
      });
      const filesBefore = await readScopeFiles(locations);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await readScopeFiles(locations), filesBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// LAYER-05 / D-MF-03: the plugin stays installed while either layer declares it
// ──────────────────────────────────────────────────────────────────────────

const LAYER_DECLARING_MP_AND_HELLO =
  '{"schemaVersion":1,"marketplaces":{"mp":{"source":"./src"}},"plugins":{"hello@mp":{}}}\n';
const LAYER_DECLARING_MP_ONLY =
  '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./src"\n    }\n  },\n  "plugins": {}\n}\n';

const baseRemoval = {
  plugin: "hello",
  marketplace: "mp",
  scope: "project",
  local: false,
  declared: true,
  retainedBy: null,
  keepData: false,
  prune: false,
  pruned: [],
} as const;

const previewChanged =
  "hello v0.0.1 (failed) {concurrently updated}\n    cause: Uninstall preview changed. Review it again.";

for (const { title, expectedRemoval, local, base, other, prune, message } of [
  {
    title: "the retaining Local declaration disappears",
    expectedRemoval: { ...baseRemoval, retainedBy: "local", keepData: true },
    other: LAYER_DECLARING_MP_ONLY,
  },
  {
    title: "Local starts retaining the installation",
    expectedRemoval: baseRemoval,
    other: LAYER_DECLARING_MP_AND_HELLO,
  },
  {
    title: "the retaining Base declaration disappears",
    expectedRemoval: { ...baseRemoval, local: true, retainedBy: "base", keepData: true },
    local: true,
    base: LAYER_DECLARING_MP_ONLY,
    other: LAYER_DECLARING_MP_AND_HELLO,
  },
  {
    title: "Base starts retaining a Local installation",
    expectedRemoval: { ...baseRemoval, local: true },
    local: true,
    other: LAYER_DECLARING_MP_AND_HELLO,
  },
  {
    title: "the selected declaration disappears",
    expectedRemoval: baseRemoval,
    base: LAYER_DECLARING_MP_ONLY,
  },
  {
    title: "only the opposite layer declares the plugin",
    expectedRemoval: baseRemoval,
    base: LAYER_DECLARING_MP_ONLY,
    other: LAYER_DECLARING_MP_AND_HELLO,
    message:
      "hello v0.0.1 (failed) {plugin in local layer only}\n    cause: The plugin hello@mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
  },
  {
    title: "Local cannot be read",
    expectedRemoval: baseRemoval,
    other: "{",
    message:
      'hello (failed) {invalid manifest}\n    cause: Config file "claude-plugins.local.json" failed schema validation.',
  },
  { title: "the plugin differs", expectedRemoval: { ...baseRemoval, plugin: "another" } },
  { title: "the marketplace differs", expectedRemoval: { ...baseRemoval, marketplace: "another" } },
  { title: "the scope differs", expectedRemoval: { ...baseRemoval, scope: "user" } },
  { title: "the selected layer differs", expectedRemoval: { ...baseRemoval, local: true } },
  {
    title: "the command would delete preserved data",
    expectedRemoval: { ...baseRemoval, keepData: true },
  },
  { title: "the command adds pruning", expectedRemoval: baseRemoval, prune: true },
  {
    title: "the retaining layer differs even though the data would stay",
    expectedRemoval: { ...baseRemoval, retainedBy: "base", keepData: true },
    other: LAYER_DECLARING_MP_AND_HELLO,
  },
] satisfies readonly {
  title: string;
  expectedRemoval: RemovalExpectation;
  local?: boolean;
  base?: string;
  other?: string;
  prune?: boolean;
  message?: string;
}[]) {
  test(`refuses the uninstall preview when ${title}`, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-preview-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeLayerConfigs(locations, {
        base:
          expectedRemoval.local && expectedRemoval.retainedBy === null
            ? LAYER_DECLARING_MP_ONLY
            : LAYER_DECLARING_MP_AND_HELLO,
        local:
          expectedRemoval.local || expectedRemoval.retainedBy === "local"
            ? LAYER_DECLARING_MP_AND_HELLO
            : LAYER_DECLARING_MP_ONLY,
      });
      const before = await readScopeFiles(locations);
      // Only the transaction reads the competing session's version.
      const locked = {
        base: base ?? LAYER_DECLARING_MP_AND_HELLO,
        local: other ?? LAYER_DECLARING_MP_ONLY,
      };
      await writeFile(path.join(cwd, "base"), locked.base);
      await writeFile(path.join(cwd, "local"), locked.local);
      const io = { saveState };
      const saveSpy = t.mock.method(io, "saveState");
      const transaction: UninstallTransaction = {
        ...REAL_UNINSTALL_TRANSACTION,
        withLockedStateTransaction: (target, run) => withLockedStateTransaction(target, run, io),
        loadLayerConfig: (file) =>
          loadConfig(path.join(cwd, file === locations.baseConfigJsonPath ? "base" : "local")),
      };
      const lockSpy = t.mock.method(transaction, "withLockedStateTransaction");
      const removeSpy = t.mock.method(transaction, "deleteLayerDeclaration");
      const unstageSpy = t.mock.method(transaction, "cascadeUnstagePlugin");
      const commitSpy = t.mock.method(transaction, "commitPluginRemoval");
      const cleanupSpy = t.mock.method(transaction, "runPostCommitCleanup");
      const uninstall = createUninstallPlugin(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstall({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "hello",
        local: local ?? false,
        expectedRemoval,
        prune: prune ?? false,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ " + (message ?? previewChanged),
        },
      ]);
      assert.deepStrictEqual(await readScopeFiles(locations), before);
      assert.equal(lockSpy.mock.callCount(), 1);
      assert.equal(removeSpy.mock.callCount(), 0);
      assert.equal(unstageSpy.mock.callCount(), 0);
      assert.equal(commitSpy.mock.callCount(), 0);
      assert.equal(saveSpy.mock.callCount(), 0);
      assert.equal(cleanupSpy.mock.callCount(), 0);
    });
  });
}

for (const { local, base, localConfig, retainedBy, dropped } of [
  {
    local: false,
    base: LAYER_DECLARING_MP_AND_HELLO,
    localConfig: LAYER_DECLARING_MP_ONLY,
    retainedBy: null,
    dropped: "base",
  },
  {
    local: true,
    base: LAYER_DECLARING_MP_ONLY,
    localConfig: LAYER_DECLARING_MP_AND_HELLO,
    retainedBy: null,
    dropped: "local",
  },
  {
    local: false,
    base: LAYER_DECLARING_MP_AND_HELLO,
    localConfig: LAYER_DECLARING_MP_AND_HELLO,
    retainedBy: "local",
    dropped: "base",
  },
  {
    local: true,
    base: LAYER_DECLARING_MP_AND_HELLO,
    localConfig: LAYER_DECLARING_MP_AND_HELLO,
    retainedBy: "base",
    dropped: "local",
  },
] as const) {
  test(`a matching ${dropped} uninstall preview drops one declaration with ${retainedBy ?? "no"} retaining layer`, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "confirmed-removal-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeLayerConfigs(locations, { base, local: localConfig });
      const transaction = { ...REAL_UNINSTALL_TRANSACTION };
      const deleteSpy = t.mock.method(transaction, "deleteLayerDeclaration");
      const unstageSpy = t.mock.method(transaction, "cascadeUnstagePlugin");
      const cleanupSpy = t.mock.method(transaction, "runPostCommitCleanup");
      const uninstall = createUninstallPlugin(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
      );
      const { ctx, run, notifications } = makeCtx();
      const removals = retainedBy === null ? 1 : 0;

      // act
      await uninstall({
        ctx,
        run,
        cwd,
        marketplace: "mp",
        plugin: "hello",
        scope: "project",
        local,
        expectedRemoval: { ...baseRemoval, local, retainedBy, keepData: retainedBy !== null },
      });

      // assert
      const after = await readScopeFiles(locations);
      assert.deepStrictEqual(
        { base: after.base, local: after.local },
        { base, local: localConfig, [dropped]: LAYER_DECLARING_MP_ONLY },
      );
      assert.equal(notifications.length, 1);
      assert.equal(deleteSpy.mock.callCount(), 1);
      assert.equal(unstageSpy.mock.callCount(), removals);
      assert.equal(cleanupSpy.mock.callCount(), removals);
    });
  });
}

test("an uninstall preview cannot fall back to User after the Project record disappears", async (t) => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "missing-removal-"));
    t.after(() => rm(cwd, { recursive: true, force: true }));
    const user = locationsFor("user", cwd);
    await seedFullPlugin(user, "mp", "hello", cwd);
    await writeLayerConfigs(user, {
      base: LAYER_DECLARING_MP_AND_HELLO,
      local: LAYER_DECLARING_MP_ONLY,
    });
    const before = await readScopeFiles(user);
    const { ctx, run, notifications } = makeCtx();

    // act
    await uninstallWithFreshOwner({
      ctx,
      run,
      cwd,
      marketplace: "mp",
      plugin: "hello",
      expectedRemoval: baseRemoval,
    });

    // assert
    assert.deepStrictEqual(await readScopeFiles(user), before);
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message:
          "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello (failed) {not installed, marketplace in user scope}",
      },
    ]);
  });
});

for (const { title, local, flags, otherLayer, cause, dropFrom } of [
  {
    title: "a --local uninstall of a plugin both layers declare drops only the local declaration",
    local: true,
    flags: {},
    otherLayer: "base",
    cause: "Run the command again without --local to uninstall it.",
    dropFrom: "local",
  },
  {
    title: "a flagless uninstall of a plugin both layers declare drops only the base declaration",
    local: false,
    flags: {},
    otherLayer: "local",
    cause: "Run the command again with --local to uninstall it.",
    dropFrom: "base",
  },
  {
    title: "--prune and --keep-data change nothing when the other layer still declares the plugin",
    local: true,
    flags: { prune: true, keepData: true },
    otherLayer: "base",
    cause: "Run the command again without --local to uninstall it.",
    dropFrom: "local",
  },
] as const) {
  test(`LAYER-05: ${title} and keeps it installed`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-both-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedFullPlugin(locations, "mp", "hello", cwd);
        await writeLayerConfigs(locations, {
          base: LAYER_DECLARING_MP_AND_HELLO,
          local: LAYER_DECLARING_MP_AND_HELLO,
        });
        const filesBefore = await readScopeFiles(locations);
        const cascade = mock<typeof cascadeUnstagePlugin>({ exactParams: true, name: "cascade" });
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          local,
          cascade,
          ...flags,
        });

        // assert: the target layer loses the key, the other layer and the
        // state document keep their bytes, and no cascade ran.
        assert.strictEqual(outcome, undefined);
        assert.deepStrictEqual(notifications, [
          {
            message:
              "A plugin operation needs attention.\n\n● mp [project]\n" +
              `  ⊘ hello v0.0.1 (skipped) {still installed in ${otherLayer} layer}\n` +
              `    cause: ${cause}`,
            severity: "warning",
          },
        ]);
        assert.deepStrictEqual(await readScopeFiles(locations), {
          ...filesBefore,
          [dropFrom]: LAYER_DECLARING_MP_ONLY,
        });
        verify(cascade);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("WR-02: an uninstall deletes the key from its target layer and never writes the other layer", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-layer-target-only-"));
    try {
      // arrange: the local layer declares the marketplace but not the plugin.
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeLayerConfigs(locations, {
        base: LAYER_DECLARING_MP_AND_HELLO,
        local: BASE_LAYER_WITH_MARKETPLACE,
      });
      const localMtime = (await stat(locations.localConfigJsonPath)).mtimeMs;
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(
        {
          notifications,
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
          localMtime: (await stat(locations.localConfigJsonPath)).mtimeMs,
        },
        {
          notifications: [
            {
              message:
                "A plugin operation needs attention.\n\n● mp [project]\n" +
                "  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n" +
                "/reload to pick up changes",
              severity: "warning",
            },
          ],
          base: LAYER_DECLARING_MP_ONLY,
          local: BASE_LAYER_WITH_MARKETPLACE,
          localMtime,
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// WR-03 / D-60-05: after a successful uninstallPlugin, the hooks-bridge
// routing table no longer contains entries for the uninstalled plugin.
// Without the rebuildRoutingTables call inside the per-plugin lock,
// dispatch would continue to fire stale handlers (which the never-throws
// contract would convert to noop + hookDebugLog spawn-ENOENT entries --
// correct but wasteful and a /reload-blocked NFR-2 regression).
// ─────────────────────────────────────────────────────────────────────────────

test("WR-03: uninstallPlugin clears the plugin's routing-table entries without /reload", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-wr03-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);

      // Pre-seed state with a hooks-bearing plugin so the rebuild walk sees
      // a hooks resource. The slug `"p1"` mirrors the install-arm convention
      // (pluginId as the per-plugin hooks-container-dir slug).
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: {
              p1: makePluginRecord({ hooks: ["p1"] }),
            },
          },
        },
      });

      const ownerRuntime = createHooksRuntime();
      // D-LOC-01: the session hydrate found the project trusted.
      ownerRuntime.recordProjectTrust(cwd, true);
      const peerRuntime = createHooksRuntime();
      peerRuntime.recordProjectTrust(cwd, true);
      const hooksRouting = await populateRuntimeRoute(cwd, ownerRuntime, {
        command: "echo target",
        marketplace: "mp",
        plugin: "p1",
      });
      await populateRuntimeRoute(cwd, ownerRuntime, {
        command: "echo unrelated",
        marketplace: "mp",
        plugin: "p2",
      });
      await populateRuntimeRoute(cwd, peerRuntime, {
        command: "echo peer",
        marketplace: "mp",
        plugin: "p1",
      });

      // Pre-condition: routing table holds the entry.
      assert.deepEqual(
        ownerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["p1", "p2"],
      );
      assert.deepEqual(
        peerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["p1"],
      );

      const { ctx, run, notifications } = makeCtx();

      // act
      await createUninstallOperation(
        hooksRouting,
        createCompletionCache(),
      )({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
      });

      // assert
      // Confirm uninstall succeeded (notification reports `uninstalled`,
      // not a failure marker).
      const summary = notifications.map((n) => n.message).join("\n");
      assert.ok(
        !summary.includes("(failed)"),
        `expected clean uninstall notification; got: ${summary}`,
      );

      // Post-condition: the plugin is removed from state.
      const after = await loadState(locations.extensionRoot);
      assert.equal("p1" in (after.marketplaces["mp"]?.plugins ?? {}), false);

      // Post-condition: the routing-table entry for the uninstalled plugin
      // is gone. This proves WR-03's `rebuildRoutingTables(state, locations)`
      // ran inside `withLockedStateTransaction` right after
      // `removePluginConfigFromCache`.
      assert.deepEqual(
        ownerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["p2"],
      );
      assert.deepEqual(
        peerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
        ["p1"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-03: a post-save routing failure cannot roll back committed uninstall", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-routing-failure-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord() },
          },
        },
      });
      const routingError = new Error("forced post-save routing failure");
      const { ctx, run, notifications } = makeCtx();

      // act
      await createUninstallOperation(
        {
          rebuildRoutingTables(): void {
            throw new Error("rebuild must not run after cache removal throws");
          },
          removePluginConfigFromCache(): void {
            throw routingError;
          },
        },
        createCompletionCache(),
      )({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepEqual(
        Object.keys((await loadState(locations.extensionRoot)).marketplaces.mp?.plugins ?? {}),
        [],
      );
      assert.equal(notifications.length, 1);
      assert.match(notifications[0]?.message ?? "", /hello v0\.0\.1 \(uninstalled\)/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PURL-05 / D-78-01: post-state-commit clone garbage-collection.
//
// After the uninstall transaction commits and releases its lock, uninstall
// calls collectPluginClonesLocked(locations), which takes a fresh scope lock
// (D-PL7-05), beside the existing rm(pluginDataDir) cleanup (D-19-01 swallow
// discipline). A held lock skips the GC and leaves the clone. A git-source
// clone is reclaimed once no surviving record references it; a shared
// clone survives while another installed plugin still references it. The
// GC runs strictly AFTER the state save and a GC leak never fails the
// user-visible uninstall.
// ─────────────────────────────────────────────────────────────────────────────

const GIT_SHA_A = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

/**
 * Seed one git-source plugin record whose resolvedSource points at
 * `<pluginClonesDir>/<key>` and whose resolvedSha marks it as a live
 * referencer of that clone key, plus create the on-disk clone dir.
 */
async function seedGitPlugin(
  locations: ReturnType<typeof locationsFor>,
  marketplace: string,
  plugins: Record<string, string>, // pluginName -> cloneKey
  cwd: string,
): Promise<Record<string, string>> {
  await mkdir(locations.extensionRoot, { recursive: true });

  const pluginRecords: Record<string, PluginRecord> = {};
  const envelopes: Record<string, string> = {};
  for (const [pluginName, cloneKey] of Object.entries(plugins)) {
    const workflowName = `${pluginName}:greet`;
    envelopes[pluginName] = await seedWorkflowEnvelope(locations, workflowName);
    const record = makePluginRecord({ workflows: [workflowName] });
    record.resolvedSource = path.join(locations.pluginClonesDir, cloneKey);
    record.resolvedSha = GIT_SHA_A;
    pluginRecords[pluginName] = record;
    await mkdir(path.join(locations.pluginClonesDir, cloneKey), { recursive: true });
  }

  // D-05-14: with two records under one marketplace, uninstalling either one
  // reads the OTHER's declarations, so the recorded manifest must exist and
  // list both. Neither entry declares a dependency, so neither holds the other.
  const manifestPath = path.join(cwd, "marketplace.json");
  const catalog = JSON.stringify({
    name: marketplace,
    owner: { name: "fixtures" },
    plugins: Object.keys(plugins).map((name) => ({ name, source: `./plugins/${name}` })),
  });
  await writeFile(manifestPath, catalog);

  await seedState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplace]: {
        name: marketplace,
        scope: locations.scope,
        source: pathSource("./src"),
        addedFromCwd: cwd,
        manifestPath,
        lastSuccessfulManifest: catalog,
        marketplaceRoot: cwd,
        plugins: pluginRecords,
      },
    },
  });

  return envelopes;
}

test("preservation bypasses the data path while retiring routes, caches and the last clone", async () => {
  // arrange
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-preserve-hygiene-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      const dataDir = await locations.pluginDataDir("mp", "solo");
      const retainedDir = path.join(cwd, "retained");
      await mkdir(path.join(retainedDir, "nested"), { recursive: true });
      await writeFile(path.join(retainedDir, "nested", "session"), "retained session\n");
      await mkdir(path.dirname(dataDir), { recursive: true });
      await symlink(retainedDir, dataDir);
      const runtime = createHooksRuntime();
      const hooksRouting = await populateRuntimeRoute(cwd, runtime, {
        command: "echo retained",
        marketplace: "mp",
        plugin: "solo",
      });
      const completionCache = createCompletionCache();
      const pluginCachePath = await locations.pluginCacheFile("mp");
      await mkdir(path.dirname(pluginCachePath), { recursive: true });
      await writeFile(pluginCachePath, "stale\n", "utf8");
      const uninstallPlugin = createUninstallOperation(hooksRouting, completionCache);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallPlugin({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "solo",
        keepData: true,
      });
      const cacheFilePresent = await pathExists(pluginCachePath);
      const repeatedOutcome = await uninstallPlugin({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "solo",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.strictEqual(outcome, undefined);
      assert.deepStrictEqual(repeatedOutcome, { status: "converged", name: "solo" });
      assert.deepStrictEqual(await loadState(locations.extensionRoot), {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: { kind: "path", logical: "./src", raw: "./src" },
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [{ name: "solo", source: "./plugins/solo" }],
            }),
            marketplaceRoot: cwd,
            plugins: {},
          },
        },
      });
      assert.strictEqual(await readlink(dataDir), retainedDir);
      assert.deepStrictEqual(await readdir(dataDir), ["nested"]);
      assert.deepStrictEqual(await readdir(path.join(dataDir, "nested")), ["session"]);
      assert.strictEqual(
        await readFile(path.join(dataDir, "nested", "session"), "utf8"),
        "retained session\n",
      );
      assert.strictEqual(await pathExists(path.join(locations.pluginClonesDir, "keySolo")), false);
      assert.strictEqual(cacheFilePresent, false);
      assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
      assert.deepStrictEqual(notifications, [
        {
          // WLIF-06: the seeded plugin ships a workflow, so the removal retires
          // a command that stays registered until a reload.
          message:
            "A plugin operation needs attention.\n" +
            "\n● mp [project]\n  ○ solo v0.0.1 (uninstalled) {data kept, stale workflow command}\n" +
            "\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("uninstalling the last referencer of a git clone deletes its plugin-clones dir", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-last-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      const cloneDir = path.join(locations.pluginClonesDir, "keySolo");
      assert.equal(await pathExists(cloneDir), true, "clone dir present before uninstall");

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "solo",
      });

      // assert
      // Success row emitted, no error.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      // Last referencer removed -> clone dir garbage-collected.
      assert.equal(
        await pathExists(cloneDir),
        false,
        "clone dir removed after last referencer gone",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("GLK-03 / D-PL7-05: a held scope lock leaves the last referencer's clone and the uninstall still succeeds", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-held-"));
    try {
      // arrange -- the completion-cache drop runs after the uninstall's lock is
      // released and before the GC, so a second holder taken there holds the
      // lock while the GC tries to take it.
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      const releases: Array<() => Promise<void>> = [];
      const completionCache: CompletionCache = {
        ...createCompletionCache(),
        dropMarketplaceCache: async () => {
          releases.push(
            await lockfile.lock(locations.extensionRoot, {
              lockfilePath: locations.stateLockFile,
              realpath: false,
            }),
          );
        },
      };
      const uninstallPlugin = createUninstallOperation(
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        completionCache,
      );
      const { ctx, run, notifications } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      try {
        await uninstallPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "solo",
        });
      } finally {
        await Promise.all(releases.map((release) => release()));
      }

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n" +
            "\n● mp [project]\n  ○ solo v0.0.1 (uninstalled) {stale workflow command}\n" +
            "\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.deepStrictEqual(await readdir(locations.pluginClonesDir), ["keySolo"]);
      assert.deepStrictEqual(logged, [
        `[hooks] uninstall: package removal failed for solo@mp: Another pi-claude-marketplace operation is in progress for project scope (${path.basename(locations.stateLockFile)}). Retry after it completes.`,
        `[hooks] uninstall: clone GC failed for solo@mp: Another pi-claude-marketplace operation is in progress for project scope (${path.basename(locations.stateLockFile)}). Retry after it completes.`,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("uninstalling one of two plugins sharing a git clone leaves the clone until the last referencer is gone", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-shared-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // Both plugins resolve to the SAME clone key.
      await seedGitPlugin(locations, "mp", { alpha: "keyShared", beta: "keyShared" }, cwd);
      const cloneDir = path.join(locations.pluginClonesDir, "keyShared");
      assert.equal(await pathExists(cloneDir), true, "shared clone present before any uninstall");
      const first = makeCtx();
      const second = makeCtx();

      // act
      // Uninstall the FIRST sharer -> the clone survives (beta still references it).
      await uninstallWithFreshOwner({
        ctx: first.ctx,
        run: first.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "alpha",
      });
      const cloneAfterFirst = await pathExists(cloneDir);

      // Uninstall the SECOND sharer -> now the last referencer is gone, GC sweeps it.
      await uninstallWithFreshOwner({
        ctx: second.ctx,
        run: second.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "beta",
      });
      const cloneAfterSecond = await pathExists(cloneDir);

      // assert
      assert.equal(cloneAfterFirst, true, "shared clone survives while beta still references it");
      assert.equal(
        cloneAfterSecond,
        false,
        "shared clone removed once its last referencer is gone",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("a GC rm leak does not fail the uninstall (leak swallowed per D-19-01)", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-leak-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keyLocked" }, cwd);

      // Make the pluginClonesDir read-only so GC's rm of the orphaned clone
      // fails with EACCES; the helper records a leak string and never throws,
      // and uninstall's belt-and-braces try/catch absorbs any throw. The
      // user-visible uninstall must still report success.
      await chmod(locations.pluginClonesDir, 0o500);

      const { ctx, run, notifications } = makeCtx();

      // act
      try {
        await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "solo",
        });
      } finally {
        await chmod(locations.pluginClonesDir, 0o700);
      }

      // assert
      // Uninstall still reports success (leak is not user-facing).
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      const errors = notifications.filter((n) => n.severity === "error");
      assert.equal(errors.length, 0, "GC leak must not surface as an error notification");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("GC never rolls back the committed uninstall: the state record is deleted even when GC leaks", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-postcommit-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keyLocked" }, cwd);

      // Force the GC rm to leak (read-only clones dir). The state commit runs
      // BEFORE GC, so the record must be gone from state.json regardless.
      await chmod(locations.pluginClonesDir, 0o500);

      const { ctx, run } = makeCtx();

      // act
      try {
        await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "solo",
        });
      } finally {
        await chmod(locations.pluginClonesDir, 0o700);
      }

      // assert
      // Post-commit ordering: the record is deleted on disk even though GC leaked.
      const after = await loadState(locations.extensionRoot);
      assert.equal(
        "solo" in (after.marketplaces["mp"]?.plugins ?? {}),
        false,
        "committed uninstall must persist even when the post-commit GC leaks",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("cross-layer cascade: a --local uninstall clears the key only the local layer declares", async () => {
  await withHermeticHome(async () => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-xlayer-"));
    try {
      const locations = locationsFor("project", cwd);
      // State records marketplace `m` with one installable plugin `p`.
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          m: {
            name: "m",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            lastSuccessfulManifest: JSON.stringify({
              name: "m",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { p: makePluginRecord() },
          },
        },
      });

      // Base declares the marketplace but NOT the plugin key.
      await saveConfig(
        locations.baseConfigJsonPath,
        { schemaVersion: 1, marketplaces: { m: { source: "./src" } } },
        locations.scopeRoot,
      );
      // Local declares ONLY the plugin key `p@m`.
      await saveConfig(
        locations.localConfigJsonPath,
        { schemaVersion: 1, plugins: { "p@m": {} } },
        locations.scopeRoot,
      );

      const { ctx, run } = makeCtx();

      // act
      // STANDALONE mode (notifications omitted), targeting the local layer: a
      // flagless uninstall of a key only the local layer declares is refused
      // (LAYER-04).
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "m",
        plugin: "p",
        local: true,
      });

      // assert

      // Neither physical file declares `p@m` afterward.
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(baseCfg.status, "valid");
      if (baseCfg.status === "valid") {
        assert.equal(baseCfg.config.plugins?.["p@m"], undefined);
      }

      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status === "valid") {
        assert.equal(localCfg.config.plugins?.["p@m"], undefined);
      }

      // Self-heal proof: merged planReconcile is clean.
      const { merged } = await loadMergedScopeConfig(locations);
      const stateAfter = await loadState(locations.extensionRoot);
      const plan = planReconcile(merged, stateAfter, "project");
      assert.equal(
        plan.sourceMismatches.length,
        0,
        `expected zero sourceMismatches; got ${JSON.stringify(plan.sourceMismatches)}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-19-01: a clone-GC throw (plugin-clones path is a FILE) is swallowed -- the uninstall still succeeds", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-gc-throw-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      // A regular FILE at the plugin-clones path makes the GC's readdir throw
      // ENOTDIR (not the benign ENOENT no-op). The uninstall's belt-and-braces
      // catch must swallow it -- hygienic cleanup never becomes the primary
      // user-facing path.
      await writeFile(locations.pluginClonesDir, "not a directory");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // The success notification is byte-identical to the clean PU-1 path:
      // the GC throw leaves no trace on the user surface.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      assert.equal(
        notifications[0]?.message,
        "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// LIFE-04: manifest-absent uninstall, one resource kind per case -------
//
// The installation record -- not the marketplace manifest -- drives
// uninstall: uninstall.ts imports no manifest module and no resolver, so a
// plugin whose marketplace entry is gone stays fully uninstallable. Each
// case below asserts the recorded manifest path does NOT exist before the
// call (the fact that makes this LIFE-04 coverage rather than ordinary
// uninstall coverage), then asserts exactly ONE resource kind's artifact is
// gone. D-98-12 chose per-kind isolation over fixture economy: a regression
// in one bridge arm turns exactly one case red and names the arm.

/** The `(uninstalled)` row bytes for a `seedFullPlugin` fixture. The
 *  resource-kind mix does not change the row -- but the fixture seeds a
 *  workflow, so every one of these removals retires a command the host cannot
 *  unregister and the row carries the WLIF-06 token at `warning`. */
const LIFE_04_UNINSTALLED_ROW_STALE =
  "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes";

/** The same row for a record naming NO workflow: nothing was retired, so the
 *  brace and the severity raise are both absent and the bytes are the legacy
 *  form. The pair is what shows the token is gated, not unconditional. */
const LIFE_04_UNINSTALLED_ROW =
  "● mp [project]\n  ○ hello v0.0.1 (uninstalled)\n\n/reload to pick up changes";

/** The seeded manifest path, which no fixture ever writes. */
function manifestPathFor(cwd: string): string {
  return path.join(cwd, "marketplace.json");
}

test("LIFE-04: manifest-absent uninstall removes the skill directory", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-skills-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(await pathExists(seeded.skillDir), false, "skill dir removed");
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW_STALE);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LIFE-04: manifest-absent uninstall removes the command file", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-commands-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(await pathExists(seeded.commandFile), false, "command file removed");
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW_STALE);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LIFE-04: manifest-absent uninstall removes the agent file and its index row", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-agents-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // The agents bridge owns two artifacts per agent -- the file and the
      // index row -- so this case asserts both halves of its cleanup.
      assert.equal(await pathExists(seeded.agentFile), false, "agent file removed");
      const loadedIdx = await loadAgentsIndex(locations);
      assert.equal(loadedIdx.agents.length, 0, "agents-index row removed");

      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW_STALE);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LIFE-04: manifest-absent uninstall removes the staged hooks config", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-hooks-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(await pathExists(seeded.hooksFile), false, "staged hooks config removed");
      // Removal is confined to the plugin's own hooks directory; the sibling
      // locations bundle is untouched.
      assert.ok(await pathExists(locations.extensionRoot), "extension root retained");

      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW_STALE);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LIFE-04: manifest-absent uninstall removes only the owned mcp.json server", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-mcp-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      // A second server carrying a DIFFERENT owning-plugin marker. Uninstall
      // removes only the keys the record owns; a document-clobbering rewrite
      // would pass the "owned key gone" assertion and fail this one.
      const seededDoc = JSON.parse(await readFile(seeded.mcpJson, "utf8")) as {
        mcpServers: Record<string, unknown>;
      };
      seededDoc.mcpServers["foreign-server"] = {
        command: "node",
        args: ["foreign.js"],
        _piClaudeMarketplace: { plugin: "other-plugin", marketplace: "mp" },
      };
      await writeFile(seeded.mcpJson, JSON.stringify(seededDoc));

      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const afterDoc = JSON.parse(await readFile(seeded.mcpJson, "utf8")) as {
        mcpServers: Record<string, unknown>;
      };
      assert.equal("uni-server" in afterDoc.mcpServers, false, "owned server key removed");
      assert.ok("foreign-server" in afterDoc.mcpServers, "differently-owned server key retained");

      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW_STALE);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LIFE-04: manifest-absent uninstall of a record with no resources still converges", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-life04-empty-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // An inventory record with nothing on disk -- the shape a disabled
      // record persists -- is the input most likely to be mishandled by an
      // unguarded loop. Seeded directly because seedFullPlugin pre-stages
      // artifacts; every real cascade arm therefore runs against empty input.
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            name: "mp",
            scope: "project",
            source: pathSource("./src"),
            addedFromCwd: cwd,
            manifestPath: manifestPathFor(cwd),
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            marketplaceRoot: cwd,
            plugins: { hello: makePluginRecord() },
          },
        },
      });
      assert.equal(await pathExists(manifestPathFor(cwd)), false, "manifest absent before call");

      const { ctx, run, notifications } = makeCtx();

      // act
      const uninstalling = uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      await assert.doesNotReject(uninstalling);
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false, "record removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.message, LIFE_04_UNINSTALLED_ROW);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// NFR-3 retry proof: every operation is safe to retry -- idempotent or
// fail-clean. NFR-2 bounds the recovery model: nothing below may need more
// than a reload.
//
// Every material uninstall failure or post-commit cleanup residue is consumed
// by a SECOND `uninstallPlugin` call over the same case-owned root, the same
// notification mode, and the same target. Between the two calls each case
// repairs only its injected failing collaborator or its case-owned fault
// fixture; no persistent byte, tree entry, or residue is reseeded.
//
// Schedule observation: uninstall's cascade and cleanup removals are
// `node:fs/promises` primitives with unambiguous target paths, so the forward
// ledger below is read straight off them. The state, config, agents-index, and
// mcp-adapter.json commits all route through `write-file-atomic`, which uses the
// callback `node:fs` surface and therefore leaves NO `node:fs/promises`
// signature; those commits are proved by authoritative bytes and complete tree
// inventory rather than by a schedule entry.
//
//   unstage:skill:<name>    rm of `<skillsTargetDir>/<name>`
//   unstage:command:<name>  unlink of `<promptsTargetDir>/<name>.md`
//   unstage:agent:<name>    rm of `<agentsDir>/<name>.md`
//   unstage:hooks           rm of `<hooksDir>/<plugin>`
//   drop:cache              unlink of `<cacheDir>/plugins/<marketplace>.json`
//   remove:data             rm of `<dataRoot>/<marketplace>/<plugin>`
//   gc:scan                 readdir of `<pluginClonesDir>`
//   gc:remove:<key>         rm of `<pluginClonesDir>/<key>`
//   refuse:<kind>           the case-owned fault refused the preceding call
// ─────────────────────────────────────────────────────────────────────────────

const retryRequire = createRequire(import.meta.url);
const retryFs = retryRequire("node:fs/promises") as typeof import("node:fs/promises");

/** Case-local projection of the paths the schedule observer recognizes. */
interface RetryTargets {
  readonly agentsDir: string;
  readonly cacheFile: string;
  readonly dataDir: string;
  readonly extensionRoot: string;
  readonly hooksPluginDir: string;
  readonly pluginClonesDir: string;
  readonly promptsTargetDir: string;
  readonly scopeRoot: string;
  readonly skillsTargetDir: string;
}

async function retryTargets(
  cwd: string,
  marketplace: string,
  plugin: string,
): Promise<RetryTargets> {
  const locations = locationsFor("project", cwd);
  return {
    agentsDir: locations.agentsDir,
    cacheFile: await locations.pluginCacheFile(marketplace),
    dataDir: await locations.pluginDataDir(marketplace, plugin),
    extensionRoot: locations.extensionRoot,
    hooksPluginDir: path.join(locations.hooksDir, plugin),
    pluginClonesDir: locations.pluginClonesDir,
    promptsTargetDir: locations.promptsTargetDir,
    scopeRoot: locations.scopeRoot,
    skillsTargetDir: locations.skillsTargetDir,
  };
}

/**
 * The six deterministic refusal points a retry case can arm. `config-write`
 * and `state-write` refuse the `mkdir` that `atomicWriteJson` issues for the
 * config layer and for `state.json`; the other four refuse the removal
 * primitive named by the kind.
 */
type RetryFaultKind =
  "cache-unlink" | "clone-rm" | "config-write" | "data-rm" | "hooks-rm" | "state-write";

/** One toggleable refusal. Repairing a case means flipping `enabled` to false. */
interface RetryFault {
  readonly code: string;
  enabled: boolean;
  readonly kind: RetryFaultKind;
}

/**
 * Record uninstall's forward cascade and cleanup ledger from the filesystem
 * primitives it issues, and optionally refuse exactly one of them so a partial
 * or cleanup-leak state becomes deterministic.
 */
function observeUninstallSchedule(
  t: TestContext,
  targets: RetryTargets,
  schedule: { current: string[] },
  fault?: RetryFault,
): () => void {
  const originalMkdir = retryFs.mkdir.bind(retryFs);
  const originalReaddir = retryFs.readdir.bind(retryFs);
  const originalRm = retryFs.rm.bind(retryFs);
  const originalUnlink = retryFs.unlink.bind(retryFs);
  const record = (event: string): void => {
    schedule.current.push(event);
  };

  const refuse = (kind: RetryFaultKind): void => {
    if (fault === undefined || !fault.enabled || fault.kind !== kind) {
      return;
    }

    record(`refuse:${kind}`);
    throw Object.assign(new Error(`${fault.code}: injected ${kind} refusal`), {
      code: fault.code,
    });
  };

  const mkdirMock = t.mock.method(
    retryFs,
    "mkdir",
    async (...args: Parameters<typeof retryFs.mkdir>) => {
      const target = String(args[0]);
      if (target === targets.scopeRoot) {
        refuse("config-write");
      }

      // The lock preamble mkdirs the extension root before any cascade
      // primitive runs, so an empty ledger identifies it unambiguously and
      // only the post-cascade `state.json` commit can be refused here.
      if (target === targets.extensionRoot && schedule.current.length > 0) {
        refuse("state-write");
      }

      return originalMkdir(...args);
    },
  );
  const readdirMock = t.mock.method(
    retryFs,
    "readdir",
    async (...args: Parameters<typeof retryFs.readdir>) => {
      if (String(args[0]) === targets.pluginClonesDir) {
        record("gc:scan");
      }

      return originalReaddir(...args);
    },
  );
  const rmMock = t.mock.method(retryFs, "rm", async (...args: Parameters<typeof retryFs.rm>) => {
    const target = String(args[0]);
    const parent = path.dirname(target);
    const base = path.basename(target);
    if (parent === targets.skillsTargetDir) {
      record(`unstage:skill:${base}`);
    }

    if (parent === targets.agentsDir) {
      record(`unstage:agent:${base}`);
    }

    if (parent === targets.pluginClonesDir) {
      record(`gc:remove:${base}`);
      refuse("clone-rm");
    }

    if (target === targets.hooksPluginDir) {
      record("unstage:hooks");
      refuse("hooks-rm");
    }

    if (target === targets.dataDir) {
      record("remove:data");
      refuse("data-rm");
    }

    return originalRm(...args);
  });
  const unlinkMock = t.mock.method(
    retryFs,
    "unlink",
    async (...args: Parameters<typeof retryFs.unlink>) => {
      const target = String(args[0]);
      if (path.dirname(target) === targets.promptsTargetDir) {
        record(`unstage:command:${path.basename(target)}`);
      }

      if (target === targets.cacheFile) {
        record("drop:cache");
        refuse("cache-unlink");
      }

      return originalUnlink(...args);
    },
  );
  syncBuiltinESMExports();

  return () => {
    unlinkMock.mock.restore();
    rmMock.mock.restore();
    readdirMock.mock.restore();
    mkdirMock.mock.restore();
    syncBuiltinESMExports();
  };
}

/**
 * Complete, Error-free projection of one exported outcome. The `failed` arm
 * carries a live `Error`, so the projection flattens its name, message, and
 * errno code and records the exact key set the arm exposes.
 */
function retryOutcomeShape(outcome: UninstallPluginOutcome | undefined): unknown {
  if (outcome?.status !== "failed") {
    return outcome;
  }

  return {
    cause: outcome.cause,
    code: (outcome.error as NodeJS.ErrnoException).code,
    keys: Object.keys(outcome).sort(),
    message: outcome.error.message,
    name: outcome.error.name,
    reason: outcome.reason,
    status: outcome.status,
  };
}

/** Capture the rejection of one exported call without ending the case. */
async function captureRejection(pending: Promise<unknown>): Promise<unknown> {
  try {
    await pending;
  } catch (err) {
    return err;
  }

  return undefined;
}

test("retry proof: uninstall: a hooks cascade refusal persists the shrunken record and the retry converges", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-hooks-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      const agentName = path.basename(seeded.agentFile, ".md");
      const dataDir = await locations.pluginDataDir("mp", "hello");
      await mkdir(path.join(dataDir, "nested"), { recursive: true });
      await writeFile(path.join(dataDir, "nested", "history"), "hooks history\n");
      const configBytes = JSON.stringify({ schemaVersion: 1, plugins: { "hello@mp": {} } });
      await writeFile(locations.baseConfigJsonPath, configBytes, "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "hooks-rm" };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
        fault,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstDataBytes = await readFile(path.join(dataDir, "nested", "history"), "utf8");
      const firstRecord = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "hello"
      ];
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(retryOutcomeShape(first), {
        cause: "EACCES: injected hooks-rm refusal",
        code: "EACCES",
        keys: ["cause", "error", "reason", "status"],
        message: "EACCES: injected hooks-rm refusal",
        name: "Error",
        reason: "permission denied",
        status: "failed",
      });
      assert.deepStrictEqual(second, { name: "hello", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstDataBytes, "hooks history\n");
      assert.strictEqual(await pathExists(dataDir), false);
      assert.deepStrictEqual(firstRecord?.resources, {
        agents: [],
        hooks: ["hello"],
        mcpServers: ["uni-server"],
        prompts: [],
        skills: [],
        // The refusal lands on the hooks arm, which the cascade reaches BEFORE
        // the workflows arm, so the envelope is untouched and the record still
        // names it. The retry below is what removes both.
        workflows: [seeded.workflowName],
      });
      assert.deepStrictEqual(firstSchedule, [
        `unstage:skill:uni-skill`,
        `unstage:command:uni-cmd.md`,
        `unstage:agent:${agentName}.md`,
        "unstage:hooks",
        "refuse:hooks-rm",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello/",
        "pi-claude-marketplace/data/mp/hello/nested/",
        "pi-claude-marketplace/data/mp/hello/nested/history",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hello/",
        "pi-claude-marketplace/hooks/hello/hooks.json",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
        "workflows/saved/hello:greet.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.equal(await readFile(locations.baseConfigJsonPath, "utf8"), configBytes);
      assert.deepStrictEqual(JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")), {
        mcpServers: {},
      });
      assert.deepStrictEqual((await loadAgentsIndex(locations)).agents, []);
      assert.equal(
        "hello" in ((await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {}),
        false,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: foreign agent content preserves the whole record and the retry converges", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-agent-foreign-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      const agentName = path.basename(seeded.agentFile, ".md");
      await writeFile(seeded.agentFile, "---\nname: foreign\n---\n\nOwned by another process.\n");
      await writeFile(
        locations.baseConfigJsonPath,
        JSON.stringify({ schemaVersion: 1, plugins: { "hello@mp": {} } }),
        "utf8",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const configBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      const foreignBytes = await readFile(seeded.agentFile, "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstIndex = await loadAgentsIndex(locations);
      const firstConfigBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      const firstForeignBytes = await readFile(seeded.agentFile, "utf8");
      await unlink(seeded.agentFile);
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {source mismatch}\n" +
            `    cause: Failed to remove 1 agent(s): ${agentName}: target ${seeded.agentFile} is missing the generated marker`,
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message:
            "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.equal(firstStateBytes, stateBytes);
      assert.equal(firstConfigBytes, configBytes);
      assert.equal(firstForeignBytes, foreignBytes);
      assert.deepStrictEqual(
        firstIndex.agents.map((entry) => entry.generatedName),
        [agentName],
      );
      assert.equal(await pathExists(seeded.agentFile), false);
      assert.deepStrictEqual(JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")), {
        plugins: {},
        schemaVersion: 1,
      });
      assert.deepStrictEqual((await loadAgentsIndex(locations)).agents, []);
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "agents/pi-claude-marketplace-hello-uni-agent.md",
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hello/",
        "pi-claude-marketplace/hooks/hello/hooks.json",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
        "workflows/saved/hello:greet.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.equal(
        "hello" in ((await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {}),
        false,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a normalized cascade rejection mutates nothing and the retry uninstalls once", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-cascade-reject-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const mcpBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
      const rejectNonError = Promise.reject.bind(Promise);
      const cascadeReject = { enabled: true };
      const cascade: typeof cascadeUnstagePlugin = (
        plugin,
        marketplace,
        cascadeLocations,
        record,
        commandCwd,
      ) =>
        cascadeReject.enabled
          ? rejectNonError("cascade rejected without an Error")
          : cascadeUnstagePlugin(plugin, marketplace, cascadeLocations, record, commandCwd);
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        cascade,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstMcpBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
      cascadeReject.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        cascade,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(retryOutcomeShape(first), {
        cause: "cascade rejected without an Error",
        code: undefined,
        keys: ["cause", "error", "reason", "status"],
        message: "cascade rejected without an Error",
        name: "Error",
        reason: "unreadable",
        status: "failed",
      });
      assert.deepStrictEqual(second, { name: "hello", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(firstStateBytes, stateBytes);
      assert.equal(firstMcpBytes, mcpBytes);
      assert.deepStrictEqual(firstSchedule, []);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "agents/pi-claude-marketplace-hello-uni-agent.md",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hello/",
        "pi-claude-marketplace/hooks/hello/hooks.json",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/prompts/uni-cmd.md",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/uni-skill/",
        "pi-claude-marketplace/resources/skills/uni-skill/SKILL.md",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
        "workflows/saved/hello:greet.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")), {
        mcpServers: {},
      });
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: an invalid config aborts before any mutation and the retry uninstalls", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-config-invalid-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeFile(locations.baseConfigJsonPath, "{ not valid json", "utf8");
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const stateMtime = (await stat(locations.stateJsonPath)).mtimeMs;
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstStateMtime = (await stat(locations.stateJsonPath)).mtimeMs;
      await unlink(locations.baseConfigJsonPath);
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello (failed) {invalid manifest}\n" +
            '    cause: Config file "claude-plugins.json" failed schema validation.',
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message:
            "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.equal(firstStateBytes, stateBytes);
      assert.equal(firstStateMtime, stateMtime);
      assert.deepStrictEqual(firstSchedule, []);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "agents/pi-claude-marketplace-hello-uni-agent.md",
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hello/",
        "pi-claude-marketplace/hooks/hello/hooks.json",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/prompts/uni-cmd.md",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/uni-skill/",
        "pi-claude-marketplace/resources/skills/uni-skill/SKILL.md",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
        "workflows/saved/hello:greet.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused config write-back keeps the record and the retry deletes the entry", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-config-writeback-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(path.join(locations.skillsTargetDir, "uni-skill"), { recursive: true });
      await writeFile(
        path.join(locations.skillsTargetDir, "uni-skill", "SKILL.md"),
        "---\nname: uni-skill\n---\nbody\n",
      );
      await mkdir(locations.promptsTargetDir, { recursive: true });
      await writeFile(path.join(locations.promptsTargetDir, "uni-cmd.md"), "# uni-cmd\n\nbody\n");
      await mkdir(path.join(locations.hooksDir, "hello"), { recursive: true });
      await writeFile(
        path.join(locations.hooksDir, "hello", "hooks.json"),
        JSON.stringify({ hooks: {} }),
      );
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            marketplaceRoot: cwd,
            name: "mp",
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            plugins: {
              hello: makePluginRecord({
                hooks: ["hello"],
                prompts: ["uni-cmd"],
                skills: ["uni-skill"],
              }),
            },
            scope: "project",
            source: pathSource("./src"),
          },
        },
      });
      await writeFile(
        locations.baseConfigJsonPath,
        JSON.stringify({ plugins: { "hello@mp": {}, "keep@mp": {} }, schemaVersion: 1 }),
        "utf8",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const configBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "config-write" };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
        fault,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstConfigBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {permission denied}\n" +
            "    cause: EACCES: injected config-write refusal",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message: "● mp [project]\n  ○ hello v0.0.1 (uninstalled)\n\n/reload to pick up changes",
        },
      ]);
      assert.equal(firstStateBytes, stateBytes);
      assert.equal(firstConfigBytes, configBytes);
      assert.deepStrictEqual(JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")), {
        plugins: { "keep@mp": {} },
        schemaVersion: 1,
      });
      assert.equal(
        "hello" in ((await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {}),
        false,
      );
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:hooks",
        "refuse:config-write",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:command:uni-cmd.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "claude-plugins.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "claude-plugins.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused state save leaves the swept config diverged and the retry converges it", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-state-save-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(path.join(locations.skillsTargetDir, "uni-skill"), { recursive: true });
      await writeFile(
        path.join(locations.skillsTargetDir, "uni-skill", "SKILL.md"),
        "---\nname: uni-skill\n---\nbody\n",
      );
      await mkdir(locations.promptsTargetDir, { recursive: true });
      await writeFile(path.join(locations.promptsTargetDir, "uni-cmd.md"), "# uni-cmd\n\nbody\n");
      await mkdir(path.join(locations.hooksDir, "hello"), { recursive: true });
      await writeFile(
        path.join(locations.hooksDir, "hello", "hooks.json"),
        JSON.stringify({ hooks: {} }),
      );
      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            marketplaceRoot: cwd,
            name: "mp",
            lastSuccessfulManifest: JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [],
            }),
            plugins: {
              hello: makePluginRecord({
                hooks: ["hello"],
                prompts: ["uni-cmd"],
                skills: ["uni-skill"],
              }),
            },
            scope: "project",
            source: pathSource("./src"),
          },
        },
      });
      await writeFile(
        locations.baseConfigJsonPath,
        JSON.stringify({ plugins: { "hello@mp": {}, "keep@mp": {} }, schemaVersion: 1 }),
        "utf8",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const dataDir = await locations.pluginDataDir("mp", "hello");
      await mkdir(path.join(dataDir, "nested"), { recursive: true });
      await writeFile(path.join(dataDir, "nested", "history"), "save history\n");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "state-write" };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "hello"),
        activeSchedule,
        fault,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstDataBytes = await readFile(path.join(dataDir, "nested", "history"), "utf8");
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstConfigBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      const firstConfigMtime = (await stat(locations.baseConfigJsonPath)).mtimeMs;
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed) {permission denied}\n" +
            "    cause: EACCES: injected state-write refusal",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message: "● mp [project]\n  ○ hello v0.0.1 (uninstalled)\n\n/reload to pick up changes",
        },
      ]);
      assert.equal(firstStateBytes, stateBytes);
      assert.strictEqual(firstDataBytes, "save history\n");
      assert.strictEqual(await pathExists(dataDir), false);
      assert.deepStrictEqual(JSON.parse(firstConfigBytes), {
        plugins: { "keep@mp": {} },
        schemaVersion: 1,
      });
      assert.equal(await readFile(locations.baseConfigJsonPath, "utf8"), firstConfigBytes);
      assert.equal((await stat(locations.baseConfigJsonPath)).mtimeMs, firstConfigMtime);
      assert.equal(
        "hello" in ((await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {}),
        false,
      );
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:hooks",
        "refuse:state-write",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:command:uni-cmd.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "claude-plugins.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello/",
        "pi-claude-marketplace/data/mp/hello/nested/",
        "pi-claude-marketplace/data/mp/hello/nested/history",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "claude-plugins.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused cache drop leaves the cache file and the retry reports not installed", async (t) => {
  await withHermeticHome(async () => {
    const completionCache = createCompletionCache();
    const uninstallPlugin = createUninstallOperation(
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      completionCache,
    );
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-cache-drop-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const targets = await retryTargets(cwd, "mp", "hello");
      await mkdir(path.dirname(targets.cacheFile), { recursive: true });
      await writeFile(targets.cacheFile, "kept\n", "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "cache-unlink" };
      restoreSchedule = observeUninstallSchedule(t, targets, activeSchedule, fault);
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(await readFile(targets.cacheFile, "utf8"), "kept\n");
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
        "refuse:cache-unlink",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/cache/",
        "pi-claude-marketplace/cache/plugins/",
        "pi-claude-marketplace/cache/plugins/mp.json",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused data-dir removal keeps the directory and the retry converges", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-data-dir-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const targets = await retryTargets(cwd, "mp", "hello");
      await mkdir(targets.dataDir, { recursive: true });
      await writeFile(path.join(targets.dataDir, "guard.txt"), "guard");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "data-rm" };
      restoreSchedule = observeUninstallSchedule(t, targets, activeSchedule, fault);
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(first, { name: "hello", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(second, { name: "hello", status: "converged" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(await readFile(path.join(targets.dataDir, "guard.txt"), "utf8"), "guard");
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "refuse:data-rm",
        "gc:scan",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello/",
        "pi-claude-marketplace/data/mp/hello/guard.txt",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused clone reclaim orphans the last-referenced clone across the retry", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-clone-rm-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      await writeFile(path.join(locations.pluginClonesDir, "keySolo", "pin.txt"), "clone body");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "clone-rm" };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "solo"),
        activeSchedule,
        fault,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "solo",
        scope: "project",
      });
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "solo",
        scope: "project",
      });

      // assert
      assert.equal(first, undefined);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, [
        {
          message:
            "A plugin operation needs attention.\n\n● mp [project]\n  ○ solo v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.deepStrictEqual(notifications.slice(1), [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ solo (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(
        await readFile(path.join(locations.pluginClonesDir, "keySolo", "pin.txt"), "utf8"),
        "clone body",
      );
      assert.deepStrictEqual(firstSchedule, [
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
        "gc:remove:keySolo",
        "refuse:clone-rm",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/plugin-clones/",
        "pi-claude-marketplace/plugin-clones/keySolo/",
        "pi-claude-marketplace/plugin-clones/keySolo/pin.txt",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a hooks refusal on a shared clone retries without reclaiming the surviving clone", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-clone-shared-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(path.join(locations.pluginClonesDir, "keyShared"), { recursive: true });
      await writeFile(path.join(locations.pluginClonesDir, "keyShared", "pin.txt"), "clone body");
      await mkdir(path.join(locations.hooksDir, "alpha"), { recursive: true });
      await writeFile(
        path.join(locations.hooksDir, "alpha", "hooks.json"),
        JSON.stringify({ hooks: {} }),
      );
      const sharedRecord = (hooks: readonly string[]): PluginRecord => {
        const record = makePluginRecord({ hooks: [...hooks] });
        record.resolvedSha = GIT_SHA_A;
        record.resolvedSource = path.join(locations.pluginClonesDir, "keyShared");
        return record;
      };

      // D-05-14: uninstalling `alpha` reads `beta`'s declarations, so the
      // recorded manifest must exist and list both; neither declares the other.
      const catalog = JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { name: "alpha", source: "./plugins/alpha" },
          { name: "beta", source: "./plugins/beta" },
        ],
      });
      await writeFile(path.join(cwd, "marketplace.json"), catalog);

      await seedState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          mp: {
            addedFromCwd: cwd,
            manifestPath: path.join(cwd, "marketplace.json"),
            marketplaceRoot: cwd,
            name: "mp",
            lastSuccessfulManifest: catalog,
            plugins: { alpha: sharedRecord(["alpha"]), beta: sharedRecord([]) },
            scope: "project",
            source: pathSource("./src"),
          },
        },
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const fault: RetryFault = { code: "EACCES", enabled: true, kind: "hooks-rm" };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "alpha"),
        activeSchedule,
        fault,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "alpha",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      fault.enabled = false;
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "alpha",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(retryOutcomeShape(first), {
        cause: "EACCES: injected hooks-rm refusal",
        code: "EACCES",
        keys: ["cause", "error", "reason", "status"],
        message: "EACCES: injected hooks-rm refusal",
        name: "Error",
        reason: "permission denied",
        status: "failed",
      });
      assert.deepStrictEqual(second, { name: "alpha", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(firstStateBytes, stateBytes);
      assert.deepStrictEqual(
        Object.keys(
          (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {},
        ).sort(),
        ["beta"],
      );
      assert.equal(
        await readFile(path.join(locations.pluginClonesDir, "keyShared", "pin.txt"), "utf8"),
        "clone body",
      );
      assert.deepStrictEqual(firstSchedule, ["unstage:hooks", "refuse:hooks-rm"]);
      assert.deepStrictEqual(secondSchedule, [
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/alpha/",
        "pi-claude-marketplace/hooks/alpha/hooks.json",
        "pi-claude-marketplace/plugin-clones/",
        "pi-claude-marketplace/plugin-clones/keyShared/",
        "pi-claude-marketplace/plugin-clones/keyShared/pin.txt",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/plugin-clones/",
        "pi-claude-marketplace/plugin-clones/keyShared/",
        "pi-claude-marketplace/plugin-clones/keyShared/pin.txt",
        "pi-claude-marketplace/state.json",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a clone-scan failure is swallowed and the retry converges without a scan", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-clone-scan-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedGitPlugin(locations, "mp", { solo: "keySolo" }, cwd);
      await rm(locations.pluginClonesDir, { force: true, recursive: true });
      await writeFile(locations.pluginClonesDir, "fault: plugin-clones is not a directory");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(
        t,
        await retryTargets(cwd, "mp", "solo"),
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "solo",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await unlink(locations.pluginClonesDir);
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "solo",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(first, { name: "solo", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(second, { name: "solo", status: "converged" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(await pathExists(locations.pluginClonesDir), false);
      assert.deepStrictEqual(firstSchedule, [
        "unstage:hooks",
        "drop:cache",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/plugin-clones",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused data-dir path escape propagates after the commit and the retry reports not installed", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-data-escape-"));
    const escape = await mkdtemp(path.join(tmpdir(), "uninstall-retry-data-escape-target-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const targets = await retryTargets(cwd, "mp", "hello");
      await writeFile(path.join(escape, "outside.txt"), "outside");
      await mkdir(path.dirname(targets.dataDir), { recursive: true });
      await symlink(escape, targets.dataDir);
      const expectedRefusal =
        `pluginDataDir(mp, hello) contains symlink ${targets.dataDir} -> ${escape} ` +
        `(parent: ${locations.dataRoot}, target: ${targets.dataDir}).`;
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(t, targets, activeSchedule);
      const { ctx, notifications, run } = makeCtx();

      // act
      const firstError = await captureRejection(
        uninstallPlugin({
          ctx,
          cwd,
          marketplace: "mp",
          run,
          plugin: "hello",
          scope: "project",
        }),
      );
      const firstNotifications = [...notifications];
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await unlink(targets.dataDir);
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.ok(firstError instanceof SymlinkRefusedError);
      assert.strictEqual(firstError.name, "SymlinkRefusedError");
      assert.strictEqual(firstError.parent, locations.dataRoot);
      assert.strictEqual(firstError.child, targets.dataDir);
      assert.strictEqual(firstError.linkPath, targets.dataDir);
      assert.strictEqual(firstError.linkTarget, escape);
      assert.strictEqual(firstError.message, expectedRefusal);
      assert.equal(second, undefined);
      assert.deepStrictEqual(firstNotifications, []);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ hello (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(
        "hello" in ((await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins ?? {}),
        false,
      );
      assert.equal(await readFile(path.join(escape, "outside.txt"), "utf8"), "outside");
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "drop:cache",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(escape, { force: true, recursive: true });
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: uninstall: a refused cache path escape is swallowed and later cleanup still runs", async (t) => {
  await withHermeticHome(async () => {
    const uninstallPlugin = createUninstallOwner();
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-retry-cache-escape-"));
    const escape = await mkdtemp(path.join(tmpdir(), "uninstall-retry-cache-escape-target-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const targets = await retryTargets(cwd, "mp", "hello");
      await writeFile(path.join(escape, "outside.txt"), "outside");
      await mkdir(targets.dataDir, { recursive: true });
      await writeFile(path.join(targets.dataDir, "guard.txt"), "guard");
      await mkdir(locations.cacheDir, { recursive: true });
      await symlink(escape, path.join(locations.cacheDir, "plugins"));
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeUninstallSchedule(t, targets, activeSchedule);
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await unlink(path.join(locations.cacheDir, "plugins"));
      activeSchedule.current = secondSchedule;
      const second = await uninstallPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(first, { name: "hello", status: "uninstalled", version: "0.0.1" });
      assert.deepStrictEqual(second, { name: "hello", status: "converged" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(await readFile(locations.stateJsonPath, "utf8"), firstStateBytes);
      assert.equal(await readFile(path.join(escape, "outside.txt"), "utf8"), "outside");
      assert.equal(await pathExists(targets.dataDir), false);
      assert.deepStrictEqual(firstSchedule, [
        "unstage:skill:uni-skill",
        "unstage:command:uni-cmd.md",
        "unstage:agent:pi-claude-marketplace-hello-uni-agent.md",
        "unstage:hooks",
        "remove:data",
        "gc:scan",
      ]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/cache/",
        "pi-claude-marketplace/cache/plugins",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "agents/",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/cache/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/state.json",
        "workflows/",
        "workflows/saved/",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(escape, { force: true, recursive: true });
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LOAD-03 / D-06-06 / D-06-07: the declarer snapshot.
//
// `uninstall X` in a scope where other installed records declare X PROCEEDS.
// The record and its artifacts go, and the success row names the dependents
// the next load will report unsatisfied: an `(uninstalled)` row at info
// severity with its reload stamp -- the command was carried out in full -- and
// the dependent keys ride the cause line as sorted `name@marketplace` keys.
//
// Who counts as a declarer: a disabled declarer
// still holds (D-05-04), only the target scope's own state is consulted
// (D-05-05), and every declaration is read offline (D-05-06). The
// fail-closed refusal applies (D-05-07): a declarer whose declarations
// cannot be established REFUSES and removes nothing. Found dependents
// proceed.
// ─────────────────────────────────────────────────────────────────────────────

interface DeclaringSeed {
  /** Bare `name` / `name@marketplace` tokens, written to the entry AND the plugin's own manifest. */
  readonly dependencies?: readonly string[];
  readonly enabled?: boolean;
  /** Marks a disabled record as held down by the load-time check. */
  readonly dependencyDisabled?: boolean;
  readonly provenance?: PluginRecord["provenance"];
  /** `false` records the plugin in state while its marketplace manifest omits it (D-05-07). */
  readonly listed?: boolean;
  /**
   * Raw bytes written as the plugin's own manifest in place of the JSON the
   * seed derives, so a case can plant a present-but-unusable file (D-05-07).
   */
  readonly ownManifest?: string;
}

/** The one skill each seeded plugin owns, so every cascade has something to drop. */
function seededSkillName(marketplace: string, plugin: string): string {
  return `${marketplace}-${plugin}-skill`;
}

/**
 * Seed one scope: for every marketplace, an on-disk `marketplace.json` and
 * per-plugin `plugin.json` carrying the declared dependencies, one staged
 * skill per plugin, and the state records, with each marketplace record's
 * `manifestPath` / `marketplaceRoot` pointing at its tree so the guard can
 * read every declaration offline (D-05-06).
 */
async function seedDeclaringScope(
  locations: ReturnType<typeof locationsFor>,
  marketplaces: Readonly<Record<string, Readonly<Record<string, DeclaringSeed>>>>,
  cwd: string,
): Promise<void> {
  const state: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };
  for (const [marketplace, plugins] of Object.entries(marketplaces)) {
    const marketplaceRoot = path.join(cwd, marketplace);
    const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    const entries: object[] = [];
    const pluginRecords: Record<string, PluginRecord> = {};
    for (const [plugin, seed] of Object.entries(plugins)) {
      const declared = seed.dependencies === undefined ? {} : { dependencies: seed.dependencies };
      if (seed.listed !== false) {
        entries.push({
          name: plugin,
          version: "1.0.0",
          source: `./plugins/${plugin}`,
          ...declared,
        });
      }

      const ownManifest = path.join(
        marketplaceRoot,
        "plugins",
        plugin,
        ".claude-plugin",
        "plugin.json",
      );
      await mkdir(path.dirname(ownManifest), { recursive: true });
      await writeFile(
        ownManifest,
        seed.ownManifest ?? JSON.stringify({ name: plugin, version: "1.0.0", ...declared }),
      );
      const skillName = seededSkillName(marketplace, plugin);
      const skillDir = path.join(locations.skillsTargetDir, skillName);
      await mkdir(skillDir, { recursive: true });
      await writeFile(path.join(skillDir, "SKILL.md"), `---\nname: ${skillName}\n---\nbody\n`);
      const record = makePluginRecord({ skills: [skillName] }, seed.provenance ?? "explicit");
      // D-PL2-12: a path record's installed copy sits in its marketplace tree;
      // this one is gone, so a delisted record's copy reads as absent.
      record.resolvedSource = path.join(marketplaceRoot, "installed", plugin);
      record.enabled = seed.enabled ?? true;
      if (seed.dependencyDisabled !== undefined) {
        record.dependencyDisabled = seed.dependencyDisabled;
      }

      pluginRecords[plugin] = record;
    }

    const catalog = JSON.stringify({
      name: marketplace,
      owner: { name: "fixtures" },
      plugins: entries,
    });
    await writeFile(manifestPath, catalog);
    state.marketplaces[marketplace] = {
      name: marketplace,
      scope: locations.scope,
      source: pathSource(`./${marketplace}`),
      addedFromCwd: cwd,
      manifestPath,
      lastSuccessfulManifest: catalog,
      marketplaceRoot,
      plugins: pluginRecords,
    };
  }

  await seedState(locations.extensionRoot, state);
}

/** `seedDeclaringScope` for the one-marketplace scope most cases need. */
async function seedDeclaringMarketplace(
  locations: ReturnType<typeof locationsFor>,
  marketplace: string,
  plugins: Readonly<Record<string, DeclaringSeed>>,
  cwd: string,
): Promise<void> {
  await seedDeclaringScope(locations, { [marketplace]: plugins }, cwd);
}

interface DependentsCase {
  readonly title: string;
  readonly plugins: Readonly<Record<string, DeclaringSeed>>;
  /** The rendered target row, with its cause line when it has one. */
  readonly expectedRow: string;
  /** The `plugin@marketplace` keys still recorded after the target is removed. */
  readonly remaining: readonly string[];
}

const DEPENDENTS_CASES: readonly DependentsCase[] = [
  {
    title: "LOAD-03: the uninstall proceeds while one installed plugin declares the target",
    plugins: { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
    expectedRow:
      "  ○ helper v0.0.1 (uninstalled) {dependents unsatisfied}\n" +
      "    cause: required by app@mp\n",
    remaining: ["app@mp"],
  },
  {
    title: "LOAD-03: two dependents are named on the cause line in sorted key order",
    plugins: {
      helper: {},
      zeta: { dependencies: ["helper@mp"] },
      alpha: { dependencies: ["helper"] },
    },
    expectedRow:
      "  ○ helper v0.0.1 (uninstalled) {dependents unsatisfied}\n" +
      "    cause: required by alpha@mp, zeta@mp\n",
    remaining: ["alpha@mp", "zeta@mp"],
  },
  {
    title: "UNI-01: a DISABLED installed plugin is not named as a dependent",
    plugins: { helper: {}, app: { dependencies: ["helper"], enabled: false } },
    expectedRow: "  ○ helper v0.0.1 (uninstalled)\n",
    remaining: ["app@mp"],
  },
];

for (const { title, plugins, expectedRow, remaining } of DEPENDENTS_CASES) {
  test(title, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-dependents-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        const dataDir = await locations.pluginDataDir("mp", "helper");
        await mkdir(dataDir, { recursive: true });
        await writeFile(path.join(dataDir, "session"), "gone\n");
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "helper",
        });

        // assert
        assert.equal(outcome, undefined);
        assert.deepStrictEqual(notifications, [
          {
            message: `● mp [project]\n${expectedRow}\n/reload to pick up changes`,
          },
        ]);
        assert.deepStrictEqual(Object.keys(await recordedInventory(locations)).sort(), [
          ...remaining,
        ]);
        assert.deepStrictEqual(await stagedSkills(locations, ["mp-helper-skill"]), {
          "mp-helper-skill": false,
        });
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

interface RefusalCase {
  readonly title: string;
  readonly plugins: Readonly<Record<string, DeclaringSeed>>;
  readonly expectedRow: string;
  readonly expectedCause: string;
}

const REFUSAL_CASES: readonly RefusalCase[] = [
  {
    title: "D-05-07: a record its marketplace manifest does not list refuses the uninstall",
    plugins: { helper: {}, other: { listed: false } },
    expectedRow: "⊘ helper v0.0.1 (failed) {unreadable}",
    expectedCause:
      "cannot read the dependencies of other@mp: not declared by its marketplace, and its installed copy cannot be read",
  },
  {
    title: "D-05-07: a record whose own manifest is present but unreadable refuses the uninstall",
    plugins: { helper: {}, other: { ownManifest: "{ truncated" } },
    expectedRow: "⊘ helper v0.0.1 (failed) {unreadable}",
    expectedCause:
      "cannot read the dependencies of other@mp: its own manifest is present but cannot be read",
  },
];

for (const { title, plugins, expectedRow, expectedCause } of REFUSAL_CASES) {
  test(title, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-dependents-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        const dataDir = await locations.pluginDataDir("mp", "helper");
        await mkdir(dataDir, { recursive: true });
        await writeFile(path.join(dataDir, "session"), "kept\n");
        const stateBefore = await readFile(locations.stateJsonPath);
        const mtimeBefore = (await stat(locations.stateJsonPath)).mtimeMs;
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "helper",
        });

        // assert
        assert.equal(outcome, undefined);
        assert.deepStrictEqual(notifications, [
          {
            message:
              `A plugin operation has failed.\n\n● mp [project]\n` +
              `  ${expectedRow}\n` +
              `    cause: ${expectedCause}`,
            severity: "error",
          },
        ]);
        assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
        assert.equal((await stat(locations.stateJsonPath)).mtimeMs, mtimeBefore);
        assert.equal(await readFile(path.join(dataDir, "session"), "utf8"), "kept\n");
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("LOAD-03: an installed sibling that declares nothing leaves the bare uninstalled row", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-no-declarer-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { helper: {}, app: {} }, cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ○ helper v0.0.1 (uninstalled)\n\n/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), { "app@mp": ["mp-app-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-05: a declarer installed only in the OTHER scope is not consulted", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-dependents-other-scope-"));
    try {
      // arrange
      const userLocations = locationsFor("user", cwd);
      await seedDeclaringMarketplace(
        userLocations,
        "mp",
        { app: { dependencies: ["helper"] } },
        cwd,
      );
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { helper: {} }, cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ○ helper v0.0.1 (uninstalled)\n\n/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.deepStrictEqual(await recordedInventory(userLocations), {
        "app@mp": ["mp-app-skill"],
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-06-06: the orchestrated uninstall of a still-declared plugin succeeds and names no dependents", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-dependents-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { helper: {}, app: { dependencies: ["helper"] } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "uninstalled",
        name: "helper",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(await recordedInventory(locations), { "app@mp": ["mp-app-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-07: the orchestrated unreadable-declarer refusal still returns the typed failed outcome", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-unreadable-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { helper: {}, other: { listed: false } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();
      const cause =
        "cannot read the dependencies of other@mp: not declared by its marketplace, and its installed copy cannot be read";

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "failed",
        reason: "unreadable",
        error: new UninstallRefusedError("unreadable", cause),
        cause,
      });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(await recordedInventory(locations), {
        "helper@mp": ["mp-helper-skill"],
        "other@mp": ["mp-other-skill"],
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LAYER-08 / D-MF-03: a plugin no layer declares is a dependency. A named
// uninstall of it is refused while a plugin the target layer declares needs
// it, and uninstalls nothing while only plugins the other layer declares need
// it. Both arms leave before the cascade and the save.
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_LAYER = '{"schemaVersion":1}\n';
const LAYER_DECLARING_APP = '{"schemaVersion":1,"plugins":{"app@mp":{}}}\n';

for (const { title, plugins, layers, local, expected } of [
  {
    title: "a dependency a plugin of the target layer needs is refused",
    plugins: { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
    layers: { base: LAYER_DECLARING_APP, local: EMPTY_LAYER },
    local: false,
    expected: {
      message:
        "A plugin operation has failed.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (failed) {dependents remain}\n" +
        "    cause: Uninstall app@mp first, then helper@mp.",
      severity: "error",
    },
  },
  {
    title: "a dependency a plugin of both layers needs is refused",
    plugins: { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
    layers: { base: LAYER_DECLARING_APP, local: LAYER_DECLARING_APP },
    local: true,
    expected: {
      message:
        "A plugin operation has failed.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (failed) {dependents remain}\n" +
        "    cause: Uninstall app@mp first, then helper@mp.",
      severity: "error",
    },
  },
  {
    title: "a dependency a plugin the load-time check held down needs is refused (UNI-01)",
    plugins: {
      helper: { provenance: "dependency" },
      app: { dependencies: ["helper"], enabled: false, dependencyDisabled: true },
    },
    layers: { base: LAYER_DECLARING_APP, local: EMPTY_LAYER },
    local: false,
    expected: {
      message:
        "A plugin operation has failed.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (failed) {dependents remain}\n" +
        "    cause: Uninstall app@mp first, then helper@mp.",
      severity: "error",
    },
  },
  {
    title: "a dependency an enabled plugin needs beside a disabled one is refused (UNI-01)",
    plugins: {
      helper: { provenance: "dependency" },
      app: { dependencies: ["helper"] },
      off: { dependencies: ["helper"], enabled: false },
    },
    layers: {
      base: '{"schemaVersion":1,"plugins":{"app@mp":{},"off@mp":{"enabled":false}}}\n',
      local: EMPTY_LAYER,
    },
    local: false,
    expected: {
      message:
        "A plugin operation has failed.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (failed) {dependents remain}\n" +
        "    cause: Uninstall app@mp first, then helper@mp.",
      severity: "error",
    },
  },
  {
    title: "a dependency held through an undeclared dependency is refused",
    plugins: {
      helper: { provenance: "dependency" },
      mid: { provenance: "dependency", dependencies: ["helper"] },
      app: { dependencies: ["mid"] },
    },
    layers: { base: EMPTY_LAYER, local: LAYER_DECLARING_APP },
    local: true,
    expected: {
      message:
        "A plugin operation has failed.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (failed) {dependents remain}\n" +
        "    cause: Uninstall app@mp first, then helper@mp.",
      severity: "error",
    },
  },
  {
    title: "a --local uninstall of a dependency only the base layer needs is skipped",
    plugins: { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
    layers: { base: LAYER_DECLARING_APP, local: EMPTY_LAYER },
    local: true,
    expected: {
      message:
        "A plugin operation needs attention.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (skipped) {dependents remain}\n" +
        "    cause: The base config (claude-plugins.json) declares app@mp, which needs helper@mp.",
      severity: "warning",
    },
  },
  {
    title: "a flagless uninstall of a dependency only the local layer needs is skipped",
    plugins: { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
    layers: { base: EMPTY_LAYER, local: LAYER_DECLARING_APP },
    local: false,
    expected: {
      message:
        "A plugin operation needs attention.\n\n● mp [project]\n" +
        "  ⊘ helper v0.0.1 (skipped) {dependents remain}\n" +
        "    cause: The local config (claude-plugins.local.json) declares app@mp, which needs helper@mp.",
      severity: "warning",
    },
  },
] as const) {
  test(`LAYER-08: ${title} and changes nothing`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-needed-dependency-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        await writeLayerConfigs(locations, layers);
        const filesBefore = await readScopeFiles(locations);
        const cascade = mock<typeof cascadeUnstagePlugin>({ exactParams: true, name: "cascade" });
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "helper",
          local,
          cascade,
        });

        // assert
        assert.strictEqual(outcome, undefined);
        assert.deepStrictEqual(notifications, [expected]);
        assert.deepStrictEqual(await readScopeFiles(locations), filesBefore);
        assert.deepStrictEqual(await stagedSkills(locations, ["mp-helper-skill"]), {
          "mp-helper-skill": true,
        });
        verify(cascade);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

// UNI-01: Claude Code counts only enabled plugins as reverse dependents, so a
// plugin that only DISABLED plugins need is uninstalled with a plain row,
// whichever layer declares them and through an undeclared disabled holder.
const LAYER_DECLARING_DISABLED_APP = '{"schemaVersion":1,"plugins":{"app@mp":{"enabled":false}}}\n';

for (const { title, plugins, layers, local } of [
  {
    title: "a dependency only a disabled plugin of the target layer needs",
    plugins: {
      helper: { provenance: "dependency" },
      app: { dependencies: ["helper"], enabled: false },
    },
    layers: { base: LAYER_DECLARING_DISABLED_APP, local: EMPTY_LAYER },
    local: false,
  },
  {
    title: "a --local uninstall of a dependency only a disabled base-layer plugin needs",
    plugins: {
      helper: { provenance: "dependency" },
      app: { dependencies: ["helper"], enabled: false },
    },
    layers: { base: LAYER_DECLARING_DISABLED_APP, local: EMPTY_LAYER },
    local: true,
  },
  {
    title: "a dependency held only through a disabled undeclared dependency",
    plugins: {
      helper: { provenance: "dependency" },
      mid: { provenance: "dependency", dependencies: ["helper"], enabled: false },
      app: { dependencies: ["mid"] },
    },
    layers: { base: LAYER_DECLARING_APP, local: EMPTY_LAYER },
    local: false,
  },
] as const) {
  test(`UNI-01: ${title} is uninstalled`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-disabled-dependent-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        await writeLayerConfigs(locations, layers);
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "helper",
          local,
        });

        // assert
        assert.strictEqual(outcome, undefined);
        assert.deepStrictEqual(notifications, [
          {
            message:
              "● mp [project]\n" +
              "  ○ helper v0.0.1 (uninstalled)\n\n" +
              "/reload to pick up changes",
          },
        ]);
        assert.ok(!Object.hasOwn(await recordedInventory(locations), "helper@mp"));
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("LOAD-03: a plugin a layer declares is uninstalled and names the plugins that still need it", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-declared-with-dependents-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { helper: {}, app: { dependencies: ["helper"] } },
        cwd,
      );
      await writeLayerConfigs(locations, {
        base: '{"schemaVersion":1,"plugins":{"app@mp":{},"helper@mp":{}}}\n',
        local: EMPTY_LAYER,
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
      });

      // assert
      assert.strictEqual(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ helper v0.0.1 (uninstalled) {dependents unsatisfied}\n" +
            "    cause: required by app@mp\n\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), { "app@mp": ["mp-app-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09: an orchestrated uninstall of a dependency a layer needs is not refused", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-needed-dependency-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { helper: { provenance: "dependency" }, app: { dependencies: ["helper"] } },
        cwd,
      );
      await writeLayerConfigs(locations, { base: LAYER_DECLARING_APP, local: EMPTY_LAYER });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "helper",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, { status: "uninstalled", name: "helper", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(await recordedInventory(locations), { "app@mp": ["mp-app-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D-05-01 / D-05-02 / D-05-03 / D-05-09 / D-05-12 / D-05-13 / PRUNE-01..04:
// the `--prune` sweep.
//
// After the named plugin is removed, every dependency-provenance record in the
// scope that no remaining installed record declares is removed too, iterated
// to a fixpoint, inside the same locked transaction, with one save. Each
// pruned plugin renders its own `{dependency pruned}` row under its own
// marketplace; a member that fails to remove renders a warning row and rolls
// nothing back; nothing is pruned unless the named plugin actually went.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The scope the sweep cases share: `x` (explicit) declares `d1`; `d1`
 * (dependency) declares `d2` in the second marketplace; `o` (dependency) is
 * declared by nothing -- an orphan an earlier removal left behind.
 */
const PRUNE_SCOPE = {
  mp: {
    x: { dependencies: ["d1"] },
    d1: { provenance: "dependency", dependencies: ["d2@mp2"] },
  },
  mp2: {
    d2: { provenance: "dependency" },
    o: { provenance: "dependency" },
  },
} as const satisfies Readonly<Record<string, Readonly<Record<string, DeclaringSeed>>>>;

/** `plugin@marketplace -> [skill names]` for every record left in the scope. */
async function recordedInventory(
  locations: ReturnType<typeof locationsFor>,
): Promise<Record<string, readonly string[]>> {
  const state = await loadState(locations.extensionRoot);
  const inventory: Record<string, readonly string[]> = {};
  for (const marketplace of Object.values(state.marketplaces)) {
    for (const [plugin, record] of Object.entries(marketplace.plugins)) {
      inventory[`${plugin}@${marketplace.name}`] = record.resources.skills;
    }
  }

  return inventory;
}

/** Whether each named skill directory is still staged. */
async function stagedSkills(
  locations: ReturnType<typeof locationsFor>,
  names: readonly string[],
): Promise<Record<string, boolean>> {
  const staged: Record<string, boolean> = {};
  for (const name of names) {
    staged[name] = await pathExists(path.join(locations.skillsTargetDir, name));
  }

  return staged;
}

/** Seed a data directory per key and return a reader of which ones survived. */
async function seedDataDirs(
  locations: ReturnType<typeof locationsFor>,
  keys: readonly string[],
): Promise<() => Promise<Record<string, boolean>>> {
  const dirs: Record<string, string> = {};
  for (const key of keys) {
    const separator = key.indexOf("@");
    const plugin = key.slice(0, separator);
    const marketplace = key.slice(separator + 1);
    const dir = await locations.pluginDataDir(marketplace, plugin);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "session"), "kept\n");
    dirs[key] = dir;
  }

  return async () => {
    const survived: Record<string, boolean> = {};
    for (const [key, dir] of Object.entries(dirs)) {
      survived[key] = await pathExists(path.join(dir, "session"));
    }

    return survived;
  };
}

const PRUNE_SCOPE_SKILLS = ["mp-x-skill", "mp-d1-skill", "mp2-d2-skill", "mp2-o-skill"];
const PRUNE_SCOPE_KEYS = ["x@mp", "d1@mp", "d2@mp2", "o@mp2"];

test("D-05-01 / D-05-02: uninstall --prune removes the named plugin, its orphaned chain and a pre-existing orphan in one save", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const readDataDirs = await seedDataDirs(locations, PRUNE_SCOPE_KEYS);
      const { ctx, run, notifications } = makeCtx();

      // act
      // `LockedStateTransaction.save()` throws on a second call, so a sweep
      // that saved per member would surface here as a failure row, not as the
      // success report asserted below: one save is what the assertion proves.
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ○ d1 v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "● mp2 [project]\n" +
            "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n" +
            "  ○ d2 v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.deepStrictEqual(await stagedSkills(locations, PRUNE_SCOPE_SKILLS), {
        "mp-x-skill": false,
        "mp-d1-skill": false,
        "mp2-d2-skill": false,
        "mp2-o-skill": false,
      });
      assert.deepStrictEqual(await readDataDirs(), {
        "x@mp": false,
        "d1@mp": false,
        "d2@mp2": false,
        "o@mp2": false,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { title, pruned, goes } of [
  { title: "every plugin that goes", pruned: ["d1@mp", "d2@mp2", "o@mp2"], goes: true },
  {
    title: "one that is not unused any more",
    pruned: ["another@mp", "d1@mp", "d2@mp2", "o@mp2"],
    goes: true,
  },
  { title: "one plugin too few", pruned: ["d1@mp", "d2@mp2"], goes: false },
  { title: "none of them", pruned: [], goes: false },
] as const) {
  test(`PBL-08: a removal whose question named ${title} ${goes ? "goes on" : "changes nothing"}`, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-named-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const readDataDirs = await seedDataDirs(locations, PRUNE_SCOPE_KEYS);
      const before = await readFile(locations.stateJsonPath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        expectedRemoval: {
          ...baseRemoval,
          plugin: "x",
          declared: false,
          prune: true,
          pruned,
        },
      });

      // assert
      const messages = notifications.map(({ message }) => message).join("\n");
      assert.equal(messages.includes("Uninstall preview changed. Review it again."), !goes);
      assert.equal((await readFile(locations.stateJsonPath, "utf8")) === before, !goes);
      assert.deepStrictEqual(
        await stagedSkills(locations, PRUNE_SCOPE_SKILLS),
        Object.fromEntries(PRUNE_SCOPE_SKILLS.map((skill) => [skill, !goes])),
      );
      assert.deepStrictEqual(
        await readDataDirs(),
        Object.fromEntries(PRUNE_SCOPE_KEYS.map((key) => [key, !goes])),
      );
    });
  });
}

for (const { title, enabled, confirmed } of [
  { title: "a new dependent", enabled: true, confirmed: [] },
  { title: "a new disabled dependent", enabled: false, confirmed: [] },
  {
    title: "a dependent that is enabled again",
    enabled: true,
    confirmed: [{ key: "top@mp", enabled: false }],
  },
  {
    title: "the same plugin name in another marketplace",
    enabled: true,
    confirmed: [{ key: "top@other", enabled: true }],
  },
]) {
  test("uninstall asks again for " + title, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-held-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(
        locations,
        { mp: { x: {}, top: { dependencies: ["x"], enabled } } },
        cwd,
      );
      await writeLayerConfigs(locations, {
        base: LAYER_DECLARING_MP_ONLY,
        local: LAYER_DECLARING_MP_ONLY,
      });
      const before = await readScopeFiles(locations);
      const { ctx, run, notifications } = makeCtx();
      const expectedRemoval = {
        ...baseRemoval,
        plugin: "x",
        declared: false,
        ...(confirmed.length && { dependents: confirmed }),
      };

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        expectedRemoval,
      });

      // assert
      assert.match(notifications[0]?.message ?? "", /Uninstall preview changed/u);
      assert.deepStrictEqual(await readScopeFiles(locations), before);
      assert.deepStrictEqual(await stagedSkills(locations, ["mp-x-skill"]), { "mp-x-skill": true });
    });
  });
}

for (const { title, plugins, prune, expected, dependents } of [
  {
    title: "without Prune, whatever is unused",
    dependents: [],
    plugins: { x: {}, d1: { provenance: "dependency" } },
    prune: false,
    expected: "  ○ x v0.0.1 (uninstalled)\n",
  },
  {
    title: "when a plugin that needs it was named in the question",
    dependents: [{ key: "top@mp", enabled: true }],
    plugins: { x: {}, top: { dependencies: ["x"] } },
    prune: true,
    expected:
      "  ○ x v0.0.1 (uninstalled) {dependents unsatisfied}\n    cause: required by top@mp\n",
  },
] as const) {
  test(`PBL-08: a removal goes on ${title}`, async (t) => {
    await withHermeticHome(async () => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-named-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, { mp: plugins }, cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune,
        expectedRemoval: { ...baseRemoval, plugin: "x", declared: false, prune, dependents },
      });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n" + expected + "\n/reload to pick up changes" },
      ]);
    });
  });
}

test("D-05-09: --keep-data covers every plugin --prune removes, and each pruned row says so after the prune reason", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-keep-data-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const readDataDirs = await seedDataDirs(locations, PRUNE_SCOPE_KEYS);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        keepData: true,
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled) {data kept}\n" +
            "  ○ d1 v0.0.1 (uninstalled) {dependency pruned, data kept}\n" +
            "\n" +
            "● mp2 [project]\n" +
            "  ○ o v0.0.1 (uninstalled) {dependency pruned, data kept}\n" +
            "  ○ d2 v0.0.1 (uninstalled) {dependency pruned, data kept}\n" +
            "\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.deepStrictEqual(await stagedSkills(locations, PRUNE_SCOPE_SKILLS), {
        "mp-x-skill": false,
        "mp-d1-skill": false,
        "mp2-d2-skill": false,
        "mp2-o-skill": false,
      });
      assert.deepStrictEqual(await readDataDirs(), {
        "x@mp": true,
        "d1@mp": true,
        "d2@mp2": true,
        "o@mp2": true,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { keepData, expectedDataTree, expectedMessage } of [
  {
    keepData: true,
    expectedDataTree: {
      tree: ["nested/", "nested/session.bin"],
      sessionBytes: Buffer.from([0, 7, 255, 10]),
    },
    expectedMessage:
      "● mp [project]\n" +
      "  ○ x v0.0.1 (uninstalled) {data kept}\n" +
      "  ○ d1 v0.0.1 (uninstalled) {dependency pruned, data kept}\n" +
      "\n" +
      "/reload to pick up changes",
  },
  {
    keepData: false,
    expectedDataTree: null,
    expectedMessage:
      "● mp [project]\n" +
      "  ○ x v0.0.1 (uninstalled)\n" +
      "  ○ d1 v0.0.1 (uninstalled) {dependency pruned}\n" +
      "\n" +
      "/reload to pick up changes",
  },
] satisfies readonly {
  keepData: boolean;
  expectedDataTree: DataTree | null;
  expectedMessage: string;
}[]) {
  test(`D-05-09: --prune with keepData ${String(keepData)} applies one disposition to the root and its pruned dependency`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-data-bytes-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(
          locations,
          "mp",
          { x: { dependencies: ["d1"] }, d1: { provenance: "dependency" } },
          cwd,
        );
        const rootDataDir = await locations.pluginDataDir("mp", "x");
        const depDataDir = await locations.pluginDataDir("mp", "d1");
        for (const dataDir of [rootDataDir, depDataDir]) {
          await mkdir(path.join(dataDir, "nested"), { recursive: true });
          await writeFile(
            path.join(dataDir, "nested", "session.bin"),
            Buffer.from([0, 7, 255, 10]),
          );
        }

        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "x",
          keepData,
          prune: true,
        });

        // assert
        assert.equal(outcome, undefined);
        assert.deepStrictEqual(notifications, [{ message: expectedMessage }]);
        assert.deepStrictEqual(await recordedInventory(locations), {});
        assert.deepStrictEqual(await readDataTree(rootDataDir), expectedDataTree);
        assert.deepStrictEqual(await readDataTree(depDataDir), expectedDataTree);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

for (const { title, holder } of [
  {
    title:
      "PRUNE-03 / D-05-12: a dependency another installed plugin still declares survives, and the report is the plain uninstall's",
    holder: { dependencies: ["d1"] },
  },
  {
    title:
      "PRUNE-03 / D-05-04: a DISABLED installed plugin still holds the dependency against the sweep",
    holder: { dependencies: ["d1"], enabled: false },
  },
] satisfies readonly { title: string; holder: DeclaringSeed }[]) {
  test(title, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-held-"));
      try {
        // arrange
        const plugins = {
          x: { dependencies: ["d1"] },
          y: holder,
          d1: { provenance: "dependency" },
        } as const satisfies Readonly<Record<string, DeclaringSeed>>;
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        const plain = makeCtx();
        await uninstallWithFreshOwner({
          ctx: plain.ctx,
          run: plain.run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "x",
        });
        await seedDeclaringMarketplace(locations, "mp", plugins, cwd);
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "x",
          prune: true,
        });

        // assert
        assert.equal(outcome, undefined);
        assert.deepStrictEqual(notifications, plain.notifications);
        assert.deepStrictEqual(notifications, [
          {
            message: "● mp [project]\n  ○ x v0.0.1 (uninstalled)\n\n/reload to pick up changes",
          },
        ]);
        assert.deepStrictEqual(await recordedInventory(locations), {
          "y@mp": ["mp-y-skill"],
          "d1@mp": ["mp-d1-skill"],
        });
        assert.deepStrictEqual(
          await stagedSkills(locations, ["mp-x-skill", "mp-y-skill", "mp-d1-skill"]),
          {
            "mp-x-skill": false,
            "mp-y-skill": true,
            "mp-d1-skill": true,
          },
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("PRUNE-02: an explicit record declared only by the named plugin is never pruned", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-explicit-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { x: { dependencies: ["e"] }, e: {} }, cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ○ x v0.0.1 (uninstalled)\n\n/reload to pick up changes" },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), { "e@mp": ["mp-e-skill"] });
      assert.deepStrictEqual(await stagedSkills(locations, ["mp-x-skill", "mp-e-skill"]), {
        "mp-x-skill": false,
        "mp-e-skill": true,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-03: --prune on a plugin that is not installed prunes nothing, even with an orphan in the scope", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-not-installed-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { o: { provenance: "dependency" } }, cwd);
      const stateBefore = await readFile(locations.stateJsonPath);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "ghost",
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ ghost (failed) {not installed}",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
      assert.deepStrictEqual(await stagedSkills(locations, ["mp-o-skill"]), { "mp-o-skill": true });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LOAD-03: --prune sweeps the orphan while the surviving declarer is named on the primary row", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-dependents-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: {}, keeper: { dependencies: ["x"] }, o: { provenance: "dependency" } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled) {dependents unsatisfied}\n" +
            "    cause: required by keeper@mp\n" +
            "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(Object.keys(await recordedInventory(locations)), ["keeper@mp"]);
      assert.deepStrictEqual(await stagedSkills(locations, ["mp-x-skill", "mp-o-skill"]), {
        "mp-x-skill": false,
        "mp-o-skill": false,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("allowed named uninstall prunes only after the depended-on primary leaves", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-allowed-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        {
          keeper: { dependencies: ["x"] },
          x: { dependencies: ["d"] },
          d: { provenance: "dependency" },
          orphan: { provenance: "dependency" },
        },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.deepStrictEqual(await recordedInventory(locations), {
        "keeper@mp": ["mp-keeper-skill"],
      });
      assert.deepStrictEqual(
        await stagedSkills(locations, [
          "mp-keeper-skill",
          "mp-x-skill",
          "mp-d-skill",
          "mp-orphan-skill",
        ]),
        {
          "mp-keeper-skill": true,
          "mp-x-skill": false,
          "mp-d-skill": false,
          "mp-orphan-skill": false,
        },
      );
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled) {dependents unsatisfied}\n" +
            "    cause: required by keeper@mp\n" +
            "  ○ d v0.0.1 (uninstalled) {dependency pruned}\n" +
            "  ○ orphan v0.0.1 (uninstalled) {dependency pruned}\n\n" +
            "/reload to pick up changes",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("a failed named uninstall does not sweep a pre-existing orphan", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-primary-failed-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: {}, orphan: { provenance: "dependency" } },
        cwd,
      );
      const before = await readFile(locations.stateJsonPath);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        cascade: cascadeFailure(new Error("primary refused")),
      });

      // assert
      assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
      assert.deepStrictEqual(await recordedInventory(locations), {
        "x@mp": ["mp-x-skill"],
        "orphan@mp": ["mp-orphan-skill"],
      });
      assert.deepStrictEqual(await stagedSkills(locations, ["mp-x-skill", "mp-orphan-skill"]), {
        "mp-x-skill": true,
        "mp-orphan-skill": true,
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n  ⊘ x v0.0.1 (failed) {unreadable}\n" +
            "    cause: primary refused",
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LOAD-03: a declarer the same --prune run sweeps is not named as a surviving dependent", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-adjacent-"));
    try {
      // arrange: `dep` declares the target AND is a dependency record nothing
      // else declares, so the sweep removes it in the same locked snapshot the
      // declarer set was read from.
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: {}, dep: { provenance: "dependency", dependencies: ["x"] } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ○ dep v0.0.1 (uninstalled) {dependency pruned}\n\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-08: without the option an orphan survives the uninstall of an unrelated plugin", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-no-prune-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: {}, o: { provenance: "dependency" } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, { status: "uninstalled", name: "x", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(await recordedInventory(locations), { "o@mp": ["mp-o-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-08: an orchestrated call carrying the prune option removes only the named plugin", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-orchestrated-prune-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: {}, o: { provenance: "dependency" } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, { status: "uninstalled", name: "x", version: "0.0.1" });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(await recordedInventory(locations), { "o@mp": ["mp-o-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * A cascade that fails for ONE plugin by name and runs the real cascade for
 * every other, so the member-failure cases exercise real removals around the
 * injected fault.
 */
function cascadeFailingFor(
  plugin: string,
  cause: Error | undefined,
  dropped: Partial<Awaited<ReturnType<typeof cascadeUnstagePlugin>>["dropped"]> = {},
): typeof cascadeUnstagePlugin {
  return (name, marketplace, locations, installed, cwd) => {
    if (name !== plugin) {
      return cascadeUnstagePlugin(name, marketplace, locations, installed, cwd);
    }

    return Promise.resolve({
      ok: false,
      dropped: {
        workflows: [],
        skills: dropped.skills ?? [],
        commands: dropped.commands ?? [],
        agents: dropped.agents ?? [],
        hooks: dropped.hooks ?? [],
        mcpServers: dropped.mcpServers ?? [],
      },
      ...(cause !== undefined && { cause }),
    });
  };
}

/** The sweep report when `d2` alone fails to unstage, by the reason its row carries. */
function prunePartialFailureNotification(reason: string): NotifyRecord {
  return {
    message:
      "A plugin operation needs attention.\n" +
      "\n" +
      "● mp [project]\n" +
      "  ○ x v0.0.1 (uninstalled)\n" +
      "  ○ d1 v0.0.1 (uninstalled) {dependency pruned}\n" +
      "\n" +
      "● mp2 [project]\n" +
      "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n" +
      `  ⊘ d2 v0.0.1 (failed) {${reason}}\n` +
      "    cause: Agents unstage refused: foreign content\n" +
      "\n" +
      "/reload to pick up changes",
    severity: "warning",
  };
}

test("D-05-13: a pruned member whose agents refuse to unstage renders a warning row, keeps its whole record, and rolls nothing back", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-member-ag5-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const { ctx, run, notifications } = makeCtx();
      const cause = new AgentsUnstageFailureError("Agents unstage refused: foreign content", [
        { generatedName: "d2-agent", targetPath: "/agents/d2-agent.md", reason: "missing marker" },
      ]);

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        cascade: cascadeFailingFor("d2", cause, { skills: ["mp2-d2-skill"] }),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [prunePartialFailureNotification("source mismatch")]);
      assert.deepStrictEqual(await recordedInventory(locations), { "d2@mp2": ["mp2-d2-skill"] });
      assert.deepStrictEqual(await stagedSkills(locations, PRUNE_SCOPE_SKILLS), {
        "mp-x-skill": false,
        "mp-d1-skill": false,
        "mp2-d2-skill": true,
        "mp2-o-skill": false,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNE-03 / D-05-13: a failed member is still a declarer, so the dependency only it holds is kept while the unrelated orphan is still pruned", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-member-holds-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const { ctx, run, notifications } = makeCtx();
      const cause = new AgentsUnstageFailureError("Agents unstage refused: foreign content", [
        { generatedName: "d1-agent", targetPath: "/agents/d1-agent.md", reason: "missing marker" },
      ]);

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        cascade: cascadeFailingFor("d1", cause, { skills: ["mp-d1-skill"] }),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n" +
            "\n" +
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ⊘ d1 v0.0.1 (failed) {source mismatch}\n" +
            "    cause: Agents unstage refused: foreign content\n" +
            "\n" +
            "● mp2 [project]\n" +
            "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {
        "d1@mp": ["mp-d1-skill"],
        "d2@mp2": ["mp2-d2-skill"],
      });
      assert.deepStrictEqual(await stagedSkills(locations, PRUNE_SCOPE_SKILLS), {
        "mp-x-skill": false,
        "mp-d1-skill": true,
        "mp2-d2-skill": true,
        "mp2-o-skill": false,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-13: a pruned member that partially unstaged keeps a record shrunk to what is still on disk", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-member-partial-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
      const { ctx, run, notifications } = makeCtx();
      const cause = new Error("Agents unstage refused: foreign content");

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        cascade: cascadeFailingFor("d2", cause, { skills: ["mp2-d2-skill"], hooks: ["d2"] }),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [prunePartialFailureNotification("unreadable")]);
      assert.deepStrictEqual(await recordedInventory(locations), { "d2@mp2": [] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-05-13: a pruned member whose cascade reports no cause renders the fallback cause", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-member-no-cause-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: { dependencies: ["d1"] }, d1: { provenance: "dependency" } },
        cwd,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
        cascade: cascadeFailingFor("d1", undefined),
      });

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ⊘ d1 v0.0.1 (failed) {unreadable}\n" +
            '    cause: Cascade unstage failed for plugin "d1".\n' +
            "\n/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), { "d1@mp": ["mp-d1-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// PRUNECFG-01 / D-BG-1310: the sweep deletes each removed dependency's
// `enabled: false` declaration from both config files of the scope, and fails
// closed on a config file it cannot read or write.

/** The success report of `uninstall x --prune` over `PRUNE_SCOPE`. */
const PRUNE_SCOPE_REPORT: NotifyRecord = {
  message:
    "● mp [project]\n" +
    "  ○ x v0.0.1 (uninstalled)\n" +
    "  ○ d1 v0.0.1 (uninstalled) {dependency pruned}\n" +
    "\n" +
    "● mp2 [project]\n" +
    "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n" +
    "  ○ d2 v0.0.1 (uninstalled) {dependency pruned}\n" +
    "\n" +
    "/reload to pick up changes",
};

/** The exact text `saveConfig` writes for `config`. */
function configText(config: object): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

/** Seed `PRUNE_SCOPE` and write each given layer config as the exact text given. */
async function seedPruneLayers(
  locations: ReturnType<typeof locationsFor>,
  cwd: string,
  layers: { readonly base?: string; readonly local?: string },
): Promise<void> {
  await seedDeclaringScope(locations, PRUNE_SCOPE, cwd);
  if (layers.base !== undefined) {
    await writeFile(locations.baseConfigJsonPath, layers.base, "utf8");
  }

  if (layers.local !== undefined) {
    await writeFile(locations.localConfigJsonPath, layers.local, "utf8");
  }
}

/** `uninstall x@mp --scope project --prune` through a fresh owner. */
function uninstallXWithPrune(
  ctx: ExtensionContext,
  run: NotificationRun,
  cwd: string,
  cascade?: typeof cascadeUnstagePlugin,
): Promise<UninstallPluginOutcome | undefined> {
  return uninstallWithFreshOwner({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "x",
    prune: true,
    ...(cascade !== undefined && { cascade }),
  });
}

/**
 * The real cascade, which first writes invalid text to the local config when
 * it unstages `plugin`.
 */
function corruptingLocalOn(
  plugin: string,
  locations: ReturnType<typeof locationsFor>,
): typeof cascadeUnstagePlugin {
  return async (name, marketplace, scopeLocations, installed, cwd) => {
    if (name === plugin) {
      await writeFile(locations.localConfigJsonPath, "{ not json", "utf8");
    }

    return cascadeUnstagePlugin(name, marketplace, scopeLocations, installed, cwd);
  };
}

test("PRUNECFG-01: uninstall --prune deletes each removed dependency's enabled: false entry from both layers and keeps every other entry", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPruneLayers(locations, cwd, {
        base: '{"schemaVersion":1,"plugins":{"x@mp":{},"d1@mp":{"enabled":false},"o@mp2":{}}}\n',
        local:
          '{"schemaVersion":1,"plugins":{"d2@mp2":{"enabled":false},"keep@mp":{"enabled":false}}}\n',
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallXWithPrune(ctx, run, cwd);

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [PRUNE_SCOPE_REPORT]);
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
        },
        {
          base: configText({ schemaVersion: 1, plugins: { "o@mp2": {} } }),
          local: configText({ schemaVersion: 1, plugins: { "keep@mp": { enabled: false } } }),
        },
      );
      assert.deepStrictEqual(await recordedInventory(locations), {});
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WISO-04: uninstall --prune hands its working folder to the removal of the plugin and of each dependency", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-folder-"));
    try {
      // arrange
      await seedPruneLayers(locationsFor("project", cwd), cwd, {});
      const { ctx, run } = makeCtx();
      const folders: [plugin: string, cwd: string][] = [];

      // act
      await uninstallXWithPrune(ctx, run, cwd, (name, marketplace, locations, record, folder) => {
        folders.push([name, folder]);
        return cascadeUnstagePlugin(name, marketplace, locations, record, folder);
      });

      // assert
      assert.deepStrictEqual(
        folders.sort(([left], [right]) => left.localeCompare(right)),
        [
          ["d1", cwd],
          ["d2", cwd],
          ["o", cwd],
          ["x", cwd],
        ],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** The real cascade, which also reports a kept workflow when it removes `plugin`. */
function keepingWorkflowOf(plugin: string): typeof cascadeUnstagePlugin {
  return async (name, marketplace, locations, installed, cwd) => {
    const outcome = await cascadeUnstagePlugin(name, marketplace, locations, installed, cwd);
    return name === plugin ? { ...outcome, keptWorkflows: [`${plugin}:greet`] } : outcome;
  };
}

/**
 * Seeds the plugin "hello" with one workflow in the project scope of the home
 * folder, where the user scope saves its workflows too once
 * PI_CODING_AGENT_DIR is unset (D-SI-02).
 */
async function seedHomeProjectPlugin(home: string): Promise<{
  readonly userStatePath: string;
  readonly workflowEnvelope: string;
}> {
  delete process.env.PI_CODING_AGENT_DIR;
  const user = locationsFor("user", home);
  await mkdir(user.extensionRoot, { recursive: true });
  const { workflowEnvelope } = await seedFullPlugin(
    locationsFor("project", home),
    "mp",
    "hello",
    home,
  );
  return { userStatePath: user.stateJsonPath, workflowEnvelope };
}

const WORKFLOW_KEPT_REPORT: NotifyRecord = {
  message:
    "● mp [project]\n  ○ hello v0.0.1 (uninstalled) {workflow kept}\n\n/reload to pick up changes",
};

test("WISO-04: an uninstall names the workflow it kept because the user scope claims it", async () => {
  await withHermeticEnvironment("uninstall-kept-claimed-", async ({ home }) => {
    // arrange
    const { workflowEnvelope } = await seedHomeProjectPlugin(home);
    const projectState = await loadState(locationsFor("project", home).extensionRoot);
    await seedState(locationsFor("user", home).extensionRoot, projectState);
    const { ctx, run, notifications } = makeCtx();

    // act
    await uninstallWithFreshOwner({
      ctx,
      run,
      scope: "project",
      cwd: home,
      marketplace: "mp",
      plugin: "hello",
    });

    // assert
    assert.deepStrictEqual(notifications, [WORKFLOW_KEPT_REPORT]);
    assert.equal(await pathExists(workflowEnvelope), true);
  });
});

test("D-SI-02: an uninstall is refused, and saves nothing, while the user scope's records cannot be read", async () => {
  await withHermeticEnvironment("uninstall-claims-unreadable-", async ({ home }) => {
    // arrange
    const { userStatePath, workflowEnvelope } = await seedHomeProjectPlugin(home);
    await writeFile(userStatePath, "{ not json", "utf8");
    const { stateJsonPath } = locationsFor("project", home);
    const record = await readFile(stateJsonPath);
    const { mtimeNs } = await stat(stateJsonPath, { bigint: true });
    const { ctx, run, notifications } = makeCtx();

    // act
    await uninstallWithFreshOwner({
      ctx,
      run,
      scope: "project",
      cwd: home,
      marketplace: "mp",
      plugin: "hello",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n● mp [project]\n" +
          "  ⊘ hello v0.0.1 (failed) {unreadable}\n" +
          "    cause: the state.json of the user scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it.",
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await readFile(stateJsonPath), record);
    assert.equal((await stat(stateJsonPath, { bigint: true })).mtimeNs, mtimeNs);
    assert.equal(await pathExists(workflowEnvelope), true);
  });
});

test("WISO-04: an orchestrated uninstall returns workflowKept and sends nothing", async () => {
  await withHermeticEnvironment("uninstall-kept-orchestrated-", async ({ cwd }) => {
    // arrange
    await seedFullPlugin(locationsFor("project", cwd), "mp", "hello", cwd);
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await uninstallWithFreshOwner({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "hello",
      cascade: keepingWorkflowOf("hello"),
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "uninstalled",
      name: "hello",
      version: "0.0.1",
      workflowKept: true,
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("WISO-04: an uninstall that fails after its cascade kept a workflow does not name it", async () => {
  await withHermeticEnvironment("uninstall-kept-unsaved-", async ({ cwd }) => {
    // arrange
    await seedFullPlugin(locationsFor("project", cwd), "mp", "hello", cwd);
    const uninstall = createUninstallPlugin(
      {
        ...REAL_UNINSTALL_TRANSACTION,
        commitPluginRemoval: () => {
          throw new Error("the record is busy");
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      createCompletionCache(),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await uninstall({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "hello",
      cascade: () =>
        Promise.resolve({
          ok: true,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
          keptWorkflows: ["hello:greet"],
        }),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n● mp [project]\n" +
          "  ⊘ hello v0.0.1 (failed) {unreadable}\n    cause: the record is busy",
        severity: "error",
      },
    ]);
  });
});

for (const { keeper, primaryReasons, prunedReasons } of [
  { keeper: "x", primaryReasons: " {workflow kept}", prunedReasons: "{dependency pruned}" },
  { keeper: "d1", primaryReasons: "", prunedReasons: "{dependency pruned, workflow kept}" },
]) {
  test(`WISO-04: uninstall --prune names the kept workflow only on the row of ${keeper}, which kept it`, async () => {
    await withHermeticEnvironment("uninstall-kept-prune-", async ({ cwd }) => {
      // arrange
      await seedPruneLayers(locationsFor("project", cwd), cwd, {});
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallXWithPrune(ctx, run, cwd, keepingWorkflowOf(keeper));

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            `  ○ x v0.0.1 (uninstalled)${primaryReasons}\n` +
            `  ○ d1 v0.0.1 (uninstalled) ${prunedReasons}\n` +
            "\n" +
            "● mp2 [project]\n" +
            "  ○ o v0.0.1 (uninstalled) {dependency pruned}\n" +
            "  ○ d2 v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "/reload to pick up changes",
        },
      ]);
    });
  });
}

test("PRUNECFG-01: a dependency that fails to unstage keeps its enabled: false entry", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-failed-member-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const local = '{"schemaVersion":1,"plugins":{"d2@mp2":{"enabled":false}}}\n';
      await seedPruneLayers(locations, cwd, {
        base: '{"schemaVersion":1,"plugins":{"x@mp":{}}}\n',
        local,
      });
      const { ctx, run, notifications } = makeCtx();
      const cause = new AgentsUnstageFailureError("Agents unstage refused: foreign content", [
        { generatedName: "d2-agent", targetPath: "/agents/d2-agent.md", reason: "missing marker" },
      ]);

      // act
      const outcome = await uninstallXWithPrune(
        ctx,
        run,
        cwd,
        cascadeFailingFor("d2", cause, { skills: ["mp2-d2-skill"] }),
      );

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [prunePartialFailureNotification("source mismatch")]);
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
        },
        { base: configText({ schemaVersion: 1, plugins: {} }), local },
      );
      assert.deepStrictEqual(await recordedInventory(locations), { "d2@mp2": ["mp2-d2-skill"] });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01: a sweep with no disabled entry to delete rewrites no layer and creates none", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-no-op-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const local = '{"schemaVersion":1,"plugins":{"o@mp2":{}}}\n';
      await seedPruneLayers(locations, cwd, { local });
      const seededAt = new Date("2020-01-01T00:00:00.000Z");
      await utimes(locations.localConfigJsonPath, seededAt, seededAt);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallXWithPrune(ctx, run, cwd);

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [PRUNE_SCOPE_REPORT]);
      assert.deepStrictEqual(
        {
          base: await pathExists(locations.baseConfigJsonPath),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
          localMtime: (await stat(locations.localConfigJsonPath)).mtimeMs,
        },
        { base: false, local, localMtime: seededAt.getTime() },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01: a layer that turns invalid during the sweep fails the uninstall unsaved and keeps its text", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-invalid-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPruneLayers(locations, cwd, {
        base: '{"schemaVersion":1,"plugins":{"x@mp":{},"d1@mp":{"enabled":false}}}\n',
        local: '{"schemaVersion":1,"plugins":{"d2@mp2":{"enabled":false}}}\n',
      });
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallXWithPrune(ctx, run, cwd, corruptingLocalOn("o", locations));

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ x v0.0.1 (failed) {unreadable}\n" +
            '    cause: Config file "claude-plugins.local.json" failed schema validation.',
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
          state: await readFile(locations.stateJsonPath, "utf8"),
        },
        {
          base: configText({ schemaVersion: 1, plugins: { "d1@mp": { enabled: false } } }),
          local: "{ not json",
          state: stateBefore,
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01: a layer that turns invalid before the member loop refuses before any member leaves disk", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-invalid-early-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPruneLayers(locations, cwd, {
        local: '{"schemaVersion":1,"plugins":{"d2@mp2":{"enabled":false}}}\n',
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallXWithPrune(ctx, run, cwd, corruptingLocalOn("x", locations));

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ x v0.0.1 (failed) {unreadable}\n" +
            '    cause: Config file "claude-plugins.local.json" failed schema validation.',
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await stagedSkills(locations, PRUNE_SCOPE_SKILLS), {
        "mp-x-skill": false,
        "mp-d1-skill": true,
        "mp2-d2-skill": true,
        "mp2-o-skill": true,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01: a layer write that fails fails the uninstall unsaved and keeps the entry", async () => {
  if (!(await chmodDeniesThisProcess())) {
    throw new Error(`A 0o555 scope root does not deny this process. ${CHMOD_DENIAL_HINT}`);
  }

  await withHermeticHome(async () => {
    // The failed write names the real path of its file, and the macOS
    // temporary folder is a symlink.
    const cwd = await realpath(
      await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-write-failed-")),
    );
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const base = '{"schemaVersion":1,"plugins":{"d1@mp":{"enabled":false}}}\n';
      await seedPruneLayers(locations, cwd, { base });
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      await chmod(locations.scopeRoot, 0o555);
      let outcome: UninstallPluginOutcome | undefined;
      try {
        outcome = await uninstallXWithPrune(ctx, run, cwd);
      } finally {
        await chmod(locations.scopeRoot, 0o755);
      }

      // assert
      assert.equal(outcome, undefined);
      // write-file-atomic names its temporary file with a random suffix.
      assert.deepStrictEqual(
        notifications.map((notification) => ({
          ...notification,
          message: notification.message.replace(/\.json\.\d+'$/u, ".json.<suffix>'"),
        })),
        [
          {
            message:
              "A plugin operation has failed.\n\n● mp [project]\n" +
              "  ⊘ x v0.0.1 (failed) {permission denied}\n" +
              `    cause: EACCES: permission denied, open '${locations.baseConfigJsonPath}.<suffix>'`,
            severity: "error",
          },
        ],
      );
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          state: await readFile(locations.stateJsonPath, "utf8"),
        },
        { base, state: stateBefore },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01 / NFR-10: a symlinked layer refuses the delete, and the uninstall fails unsaved", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-symlink-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPruneLayers(locations, cwd, {});
      const linked = path.join(cwd, "linked-claude-plugins.json");
      const linkedText = '{"schemaVersion":1,"plugins":{"d1@mp":{"enabled":false}}}\n';
      await writeFile(linked, linkedText, "utf8");
      await symlink(linked, locations.baseConfigJsonPath);
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallXWithPrune(ctx, run, cwd);

      // assert
      assert.equal(outcome, undefined);
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ x v0.0.1 (failed) {unreadable}\n" +
            `    cause: saveConfig contains symlink ${locations.baseConfigJsonPath} -> ${linked} ` +
            `(parent: ${locations.scopeRoot}, target: ${locations.baseConfigJsonPath}).`,
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(
        {
          linked: await readFile(linked, "utf8"),
          link: await readlink(locations.baseConfigJsonPath),
          state: await readFile(locations.stateJsonPath, "utf8"),
        },
        { linked: linkedText, link: linked, state: stateBefore },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PRUNECFG-01 / NFR-3: a refused save of uninstall --prune leaves the deleted entries deleted, and the same command run again converges", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-prune-config-retry-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPruneLayers(locations, cwd, {
        base: '{"schemaVersion":1,"plugins":{"x@mp":{},"d1@mp":{"enabled":false}}}\n',
        local: EMPTY_LAYER,
      });
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const refusingSave = createUninstallPlugin(
        {
          ...REAL_UNINSTALL_TRANSACTION,
          withLockedStateTransaction: (target, run) =>
            withLockedStateTransaction(target, run, {
              saveState: () => Promise.reject(new Error("state save failed")),
            }),
        },
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
      );
      const first = makeCtx();
      const second = makeCtx();
      const prunedBase = configText({ schemaVersion: 1, plugins: {} });

      // act
      const firstOutcome = await refusingSave({
        ctx: first.ctx,
        run: first.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });
      const afterFirst = {
        base: await readFile(locations.baseConfigJsonPath, "utf8"),
        state: await readFile(locations.stateJsonPath, "utf8"),
      };
      const secondOutcome = await uninstallXWithPrune(second.ctx, second.run, cwd);

      // assert
      assert.deepStrictEqual(
        { firstOutcome, secondOutcome },
        {
          firstOutcome: undefined,
          secondOutcome: undefined,
        },
      );
      assert.deepStrictEqual(first.notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n" +
            "  ⊘ x v0.0.1 (failed) {unreadable}\n" +
            "    cause: state save failed",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(afterFirst, { base: prunedBase, state: stateBefore });
      assert.deepStrictEqual(second.notifications, [PRUNE_SCOPE_REPORT]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.strictEqual(await readFile(locations.baseConfigJsonPath, "utf8"), prunedBase);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// WLIF-01: the removal-side staging sweep, beside the clone collector.
//
// Workflow staging trees live under the home directory rather than under any
// scope root, so nothing else in the post-uninstall cleanup reaches them. The
// sweep is never user-facing: a failure or a leak is only debug-logged, so
// cases assert on disk state, on the notification staying exactly what it
// would have been, and on what `hookDebugLog` recorded.

test("WLIF-01: uninstalling removes an abandoned staging tree and spares a live one", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-staging-sweep-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const abandoned = path.join(locations.workflowsStagingDir, "abandoned");
      await mkdir(abandoned, { recursive: true });
      await writeFile(path.join(abandoned, "hello_greet.json"), "{}\n");
      // Two days back: comfortably past the sweeper's one-day abandonment bound.
      const backdated = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      await utimes(abandoned, backdated, backdated);
      await mkdir(path.join(locations.workflowsStagingDir, "in-flight"), { recursive: true });
      const { ctx, run } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual((await readdir(locations.workflowsStagingDir)).sort(), ["in-flight"]);
      assert.deepStrictEqual(logged, [], "a clean sweep with no leaks logs nothing");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-01: an uninstall succeeds unchanged when the staging sweep throws", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-staging-sweep-throws-"));
    try {
      // arrange -- a regular file where the staging directory belongs makes the
      // sweeper's enumeration fail with an errno that is not ENOENT, which it
      // rethrows into the cleanup block's swallow.
      const locations = locationsFor("project", cwd);
      const seeded = await seedFullPlugin(locations, "mp", "hello", cwd);
      await rm(locations.workflowsStagingDir, { recursive: true, force: true });
      await mkdir(locations.workflowsHomeDir, { recursive: true });
      await writeFile(locations.workflowsStagingDir, "not a directory");
      const { ctx, run, notifications } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- the swallow is the point: the sweep failure is invisible to
      // the user, though it is debug-logged.
      assert.equal(await pathExists(seeded.workflowEnvelope), false, "envelope removed");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      assert.equal(
        notifications[0]?.message,
        "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
      );
      assert.equal(await readFile(locations.workflowsStagingDir, "utf8"), "not a directory");
      assert.deepStrictEqual(logged, [
        "[hooks] uninstall: workflows staging GC failed for hello@mp: ENOTDIR: not a directory, scandir 'workflows-staging'",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WLIF-01: uninstall debug-logs a leak when the staging sweep cannot remove an abandoned tree", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-staging-sweep-leak-"));
    try {
      // arrange -- the abandoned tree itself is otherwise perfectly sweepable;
      // making its PARENT read-only denies the `rm()` the write permission it
      // needs to unlink the entry, so the sweep records a leak instead of
      // throwing (mirrors the clone-GC rm-leak case).
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const abandoned = path.join(locations.workflowsStagingDir, "abandoned");
      await mkdir(abandoned, { recursive: true });
      await writeFile(path.join(abandoned, "hello_greet.json"), "{}\n");
      const backdated = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      await utimes(abandoned, backdated, backdated);
      await chmod(locations.workflowsStagingDir, 0o500);
      const { ctx, run, notifications } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      try {
        await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });
      } finally {
        await chmod(locations.workflowsStagingDir, 0o700);
      }

      // assert -- the leak never reaches the user-facing notification.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "warning");
      assert.deepStrictEqual(logged, [
        "[hooks] uninstall: workflows staging GC left 1 tree(s) for hello@mp: abandoned: EACCES: permission denied, rmdir 'abandoned'",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// AFILE-04: an uninstall that rewrites a commented MCP config file shows the
// comments-removed notice after its rows in standalone mode and returns it on
// the outcome in orchestrated mode.

const COMMENTS_REMOVED_NOTICE: NotifyRecord = {
  message:
    "MCP config comments removed.\n\n" +
    "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
  severity: "warning",
};

/**
 * AFILE-04: uninstalls a full `hello@mp` at project scope over an
 * mcp-adapter.json holding `adapterBytes`, and returns the standalone outcome,
 * the notifications and the file as uninstall left it.
 */
async function uninstallOverAdapterFile(adapterBytes: string): Promise<{
  readonly outcome: unknown;
  readonly notifications: NotifyRecord[];
  readonly adapter: string;
}> {
  return withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile04-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeFile(locations.mcpAdapterJsonPath, adapterBytes);
      const { ctx, run, notifications } = makeCtx();
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });
      const adapter = await readFile(locations.mcpAdapterJsonPath, "utf8");
      return { outcome, notifications, adapter };
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
}

/** AFILE-04: the uninstalled row a full `hello@mp` shows at project scope. */
const HELLO_UNINSTALLED_ROW: NotifyRecord = {
  message:
    "A plugin operation needs attention.\n\n● mp [project]\n  ○ hello v0.0.1 (uninstalled) {stale workflow command}\n\n/reload to pick up changes",
  severity: "warning",
};

test("AFILE-04: uninstall over a commented mcp-adapter.json shows the comments-removed notice", async () => {
  // arrange
  const adapterBytes =
    '// user note\n{"mcpServers":{"uni-server":{"command":"node","_piClaudeMarketplace":{"plugin":"hello","marketplace":"mp"}}}}\n';

  // act
  const observed = await uninstallOverAdapterFile(adapterBytes);

  // assert
  assert.deepStrictEqual(observed, {
    outcome: undefined,
    notifications: [HELLO_UNINSTALLED_ROW, COMMENTS_REMOVED_NOTICE],
    adapter: '{\n  "mcpServers": {}\n}\n',
  });
});

test("AFILE-04: uninstall over a commented mcp-adapter.json writes the kept override back and shows only the comments notice", async () => {
  // arrange
  const adapterBytes =
    '// user note\n{"mcpServers":{"uni-server":{"command":"node","disabled":true,"_piClaudeMarketplace":{"plugin":"hello","marketplace":"mp","keptOverride":{"disabled":true}}}}}\n';

  // act
  const observed = await uninstallOverAdapterFile(adapterBytes);

  // assert
  assert.deepStrictEqual(observed, {
    outcome: undefined,
    notifications: [HELLO_UNINSTALLED_ROW, COMMENTS_REMOVED_NOTICE],
    adapter: `{
  "mcpServers": {
    "uni-server": {
      "disabled": true
    }
  }
}
`,
  });
});

test("AFILE-04: uninstall --prune reports the notice once for the primary and its pruned dependencies", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile04-prune-"));
    try {
      // arrange -- the primary's and the pruned dependency's entries sit in
      // one commented mcp-adapter.json, which each cascade rewrites. A
      // commented mcp.json holds the primary's entry too, and stays (RMV-03).
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: { dependencies: ["d1"] }, d1: { provenance: "dependency" } },
        cwd,
      );
      const legacyBytes =
        '// legacy note\n{"mcpServers":{"x-server":{"command":"x","_piClaudeMarketplace":{"plugin":"x","marketplace":"mp"}}}}\n';
      await writeFile(locations.mcpJsonPath, legacyBytes);
      await writeFile(
        locations.mcpAdapterJsonPath,
        '// adapter note\n{"mcpServers":{"x-server":{"command":"x","_piClaudeMarketplace":{"plugin":"x","marketplace":"mp"}},"d1-server":{"command":"d1","_piClaudeMarketplace":{"plugin":"d1","marketplace":"mp"}}}}\n',
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ○ d1 v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "/reload to pick up changes",
        },
        {
          message:
            "MCP config comments removed.\n\n" +
            "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
          severity: "warning",
        },
      ]);
      assert.equal(await readFile(locations.mcpJsonPath, "utf8"), legacyBytes);
      assert.equal(
        await readFile(locations.mcpAdapterJsonPath, "utf8"),
        `{
  "mcpServers": {}
}
`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: orchestrated uninstall returns the notice on its outcome and sends nothing", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile04-orch-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      await writeFile(
        locations.mcpAdapterJsonPath,
        '/* user note */ {"mcpServers":{"uni-server":{"command":"node","_piClaudeMarketplace":{"plugin":"hello","marketplace":"mp"}}}}\n',
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "uninstalled",
        name: "hello",
        version: "0.0.1",
        mcpConfigNotices: [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ],
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a partial uninstall shows the cascade's notice after the failed row", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile04-partial-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const cause = Object.assign(new Error("EACCES on workflow unlink"), { code: "EACCES" });
      const cascade: typeof cascadeUnstagePlugin = () =>
        Promise.resolve({
          ok: false,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: ["uni-server"],
            workflows: [],
          },
          cause,
          mcpConfigNotices: [
            { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
          ],
        });
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello v0.0.1 (failed) {permission denied}\n    cause: EACCES on workflow unlink",
          severity: "error",
        },
        COMMENTS_REMOVED_NOTICE,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: an orchestrated partial uninstall returns the notice on its failed outcome", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-afile04-orch-partial-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedFullPlugin(locations, "mp", "hello", cwd);
      const cause = Object.assign(new Error("EACCES on workflow unlink"), { code: "EACCES" });
      const cascade: typeof cascadeUnstagePlugin = () =>
        Promise.resolve({
          ok: false,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: ["uni-server"],
            workflows: [],
          },
          cause,
          mcpConfigNotices: [
            { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
          ],
        });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        cascade,
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "failed",
        reason: "permission denied",
        error: cause,
        cause: "EACCES on workflow unlink",
        mcpConfigNotices: [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ],
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// D-PL9-22: the marker's name is the on-disk contract the package step writes.
const PACKAGE_STEP_MARKER = ".pi-claude-marketplace";

/**
 * Points each named record of the marketplace at one plugin root inside the
 * extension root, whose node_modules the package step marked.
 */
async function placeStepPackages(
  locations: ReturnType<typeof locationsFor>,
  marketplace: string,
  plugins: readonly string[],
  folder: string,
): Promise<string> {
  const pluginRoot = path.join(locations.extensionRoot, "sources", marketplace, "plugins", folder);
  await mkdir(path.join(pluginRoot, "node_modules", "pkd-dep"), { recursive: true });
  await writeFile(path.join(pluginRoot, "plugin.json"), "{}");
  await writeFile(path.join(pluginRoot, "node_modules", PACKAGE_STEP_MARKER), "");
  await writeFile(path.join(pluginRoot, "node_modules", "pkd-dep", "index.js"), "");
  const state = await loadState(locations.extensionRoot);
  const owner = state.marketplaces[marketplace];
  assert.ok(owner !== undefined);
  owner.marketplaceRoot = path.join(locations.extensionRoot, "sources", marketplace);
  for (const plugin of plugins) {
    const record = owner.plugins[plugin];
    assert.ok(record !== undefined);
    record.resolvedSource = pluginRoot;
  }

  await saveState(locations.extensionRoot, state);
  return pluginRoot;
}

async function sortedEntries(directory: string): Promise<string[]> {
  return (await readdir(directory)).sort();
}

const UNINSTALLED_X_ROW =
  "● mp [project]\n  ○ x v0.0.1 (uninstalled)\n\n/reload to pick up changes";

for (const { mode, outcome, notifications } of [
  { mode: "standalone", outcome: undefined, notifications: [{ message: UNINSTALLED_X_ROW }] },
  {
    mode: "orchestrated",
    outcome: { status: "uninstalled", name: "x", version: "0.0.1" },
    notifications: [],
  },
] as const) {
  test(`D-PL9-22: uninstall in ${mode} mode removes the node_modules the package step wrote and reports what a plain uninstall reports`, async () => {
    await withHermeticHome(async () => {
      const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-packages-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedDeclaringMarketplace(locations, "mp", { x: {} }, cwd);
        const pluginRoot = await placeStepPackages(locations, "mp", ["x"], "x");
        const captured = makeCtx();

        // act
        const uninstallOutcome = await uninstallWithFreshOwner({
          ctx: captured.ctx,
          run: captured.run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "x",
          notifications: { mode },
        });

        // assert
        assert.deepStrictEqual(uninstallOutcome, outcome);
        assert.deepStrictEqual(captured.notifications, notifications);
        assert.deepStrictEqual(await sortedEntries(pluginRoot), ["plugin.json"]);
        assert.deepStrictEqual(
          await sortedEntries(path.join(locations.extensionRoot, "sources-staging")),
          [],
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("D-PL9-22: uninstall keeps the step's node_modules while another installed plugin runs from the same folder", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-packages-shared-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { x: {}, y: {} }, cwd);
      const pluginRoot = await placeStepPackages(locations, "mp", ["x", "y"], "shared");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
      });

      // assert
      assert.deepStrictEqual(notifications, [{ message: UNINSTALLED_X_ROW }]);
      assert.deepStrictEqual(await sortedEntries(path.join(pluginRoot, "node_modules")), [
        PACKAGE_STEP_MARKER,
        "pkd-dep",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("keeps packages a concurrent install reads under the scope lock before saving its new record", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-packages-concurrent-"));
    let release: (() => Promise<void>) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { x: {} }, cwd);
      const pluginRoot = await placeStepPackages(locations, "mp", ["x"], "x");
      const installedState = await loadState(locations.extensionRoot);
      const installed = installedState.marketplaces.mp?.plugins.x;
      assert.ok(installed !== undefined);
      const { ctx, run, notifications } = makeCtx();
      const uninstall = createUninstallOperation(
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        {
          ...createCompletionCache(),
          dropMarketplaceCache: async () => {
            // The install sees existing modules and will skip its package step.
            release = await lockfile.lock(locations.extensionRoot, {
              lockfilePath: locations.stateLockFile,
              realpath: false,
              retries: 0,
            });
            assert.deepStrictEqual(await sortedEntries(path.join(pluginRoot, "node_modules")), [
              PACKAGE_STEP_MARKER,
              "pkd-dep",
            ]);
          },
        },
      );

      // act
      await uninstall({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "x" });
      const state = await loadState(locations.extensionRoot);
      assert.ok(state.marketplaces.mp !== undefined);
      state.marketplaces.mp.plugins.x = installed;
      await saveState(locations.extensionRoot, state);

      // assert
      assert.deepStrictEqual(notifications, [{ message: UNINSTALLED_X_ROW }]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.x,
        installed,
      );
      assert.deepStrictEqual(await sortedEntries(path.join(pluginRoot, "node_modules")), [
        PACKAGE_STEP_MARKER,
        "pkd-dep",
      ]);
    } finally {
      await release?.();
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL9-22 / D-19-01: a node_modules that cannot be moved out stays whole and the uninstall still succeeds", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-packages-locked-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(locations, "mp", { x: {} }, cwd);
      const pluginRoot = await placeStepPackages(locations, "mp", ["x"], "x");
      const { ctx, run, notifications } = makeCtx();
      await chmod(pluginRoot, 0o555);

      // act
      try {
        await uninstallWithFreshOwner({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "x",
        });
      } finally {
        await chmod(pluginRoot, 0o755);
      }

      // assert
      assert.deepStrictEqual(notifications, [{ message: UNINSTALLED_X_ROW }]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.deepStrictEqual(await sortedEntries(path.join(pluginRoot, "node_modules")), [
        PACKAGE_STEP_MARKER,
        "pkd-dep",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL9-22 / D-05-09: uninstall --prune removes the step's node_modules of a dependency it sweeps", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "uninstall-packages-prune-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { x: { dependencies: ["d"] }, d: { provenance: "dependency" } },
        cwd,
      );
      const pluginRoot = await placeStepPackages(locations, "mp", ["d"], "d");
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "x",
        prune: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ○ x v0.0.1 (uninstalled)\n" +
            "  ○ d v0.0.1 (uninstalled) {dependency pruned}\n" +
            "\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(await recordedInventory(locations), {});
      assert.deepStrictEqual(await sortedEntries(pluginRoot), ["plugin.json"]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const mode of ["keep", "refuse", "plain"] as const) {
  test("optional holders during uninstall " + mode, async () => {
    await withHermeticEnvironment("uninstall-optional-", async ({ cwd }) => {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedDeclaringMarketplace(
        locations,
        "mp",
        { app: {}, x: {}, d: { provenance: "dependency" } },
        cwd,
      );
      const copy = path.join(cwd, "mp", "installed", "app");
      await mkdir(copy, { recursive: true });
      await writeFile(
        path.join(copy, "plugin.json"),
        mode === "keep" ? '{"optionalDependencies":["d","x"]}' : "{",
      );
      const before = await readFile(locations.stateJsonPath);
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "x",
        prune: mode !== "plain",
      });

      // assert
      if (mode === "refuse") {
        assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
        assert.match(notifications[0]?.message ?? "", /unreadable/u);
      } else {
        assert.deepStrictEqual(Object.keys(await recordedInventory(locations)).sort(), [
          "app@mp",
          "d@mp",
        ]);
        assert.doesNotMatch(notifications[0]?.message ?? "", /dependents unsatisfied/u);
      }
    });
  });
}

const optionalMarket = { mp: { source: "./mp" } };
const emptyLayer = configText({ schemaVersion: 1 });
const marketLayer = configText({ schemaVersion: 1, marketplaces: optionalMarket });
const declaresX = configText({
  schemaVersion: 1,
  marketplaces: optionalMarket,
  plugins: { "x@mp": {} },
});
const droppedX = configText({ schemaVersion: 1, marketplaces: optionalMarket, plugins: {} });
const declaresWeb = configText({
  schemaVersion: 1,
  marketplaces: optionalMarket,
  plugins: { "web@mp": {} },
});

for (const [mode, base, local, expectedBase, kept] of [
  ["both", declaresX, declaresX, droppedX, true],
  ["other", emptyLayer, declaresX, emptyLayer, true],
  ["needed", declaresWeb, emptyLayer, declaresWeb, true],
  ["apply", emptyLayer, emptyLayer, emptyLayer, false],
  ["sweep", emptyLayer, marketLayer, emptyLayer, false],
  ["local-only", emptyLayer, marketLayer, emptyLayer, false],
  ["explicit", declaresX, emptyLayer, droppedX, false],
  ["other scope", emptyLayer, emptyLayer, emptyLayer, false],
  ["unreadable", emptyLayer, emptyLayer, emptyLayer, false],
  ["refused sweep", emptyLayer, emptyLayer, emptyLayer, true],
  ["required", declaresX, emptyLayer, droppedX, false],
] as const) {
  test(`an optional listing respects the uninstall layer and scope (${mode})`, async () => {
    await withHermeticEnvironment("optional-layers-", async ({ cwd }) => {
      // arrange
      const locations = locationsFor("project", cwd);
      const required = mode === "needed" || mode === "required";
      const sweep = mode === "sweep";
      await seedDeclaringMarketplace(
        locations,
        "mp",
        {
          x: {},
          ...(mode !== "other scope" && { app: { provenance: sweep ? "dependency" : "explicit" } }),
          ...(required && { web: { dependencies: ["x"] } }),
        },
        cwd,
      );
      if (mode === "other scope") {
        await seedDeclaringMarketplace(locationsFor("user", cwd), "mp", { app: {} }, cwd);
      }

      const copy = path.join(cwd, "mp", "installed", "app");
      await mkdir(copy, { recursive: true });
      await writeFile(
        path.join(copy, "plugin.json"),
        mode === "unreadable" || mode === "refused sweep"
          ? "{"
          : JSON.stringify({ optionalDependencies: ["x"] }),
      );

      await writeLayerConfigs(locations, { base, local });
      const { ctx, run, notifications } = makeCtx();

      // act
      await uninstallWithFreshOwner({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "x",
        prune: sweep || mode === "refused sweep",
        ...(mode === "apply" && { notifications: { mode: "orchestrated" as const } }),
      });
      const files = await readScopeFiles(locations);

      // assert
      assert.equal(files.local, local);
      assert.equal(files.base, expectedBase);
      const inventory = await recordedInventory(locations);
      assert.equal(Object.hasOwn(inventory, "x@mp"), kept);
      if (sweep) {
        assert.deepEqual(inventory, {});
        assert.doesNotMatch(notifications[0]?.message ?? "", /bring it back/u);
      }

      const state = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(
        state.declinedOptionalDependencies,
        mode === "local-only" || mode === "explicit" || mode === "unreadable" || sweep
          ? ["x@mp"]
          : undefined,
      );
    });
  });
}
