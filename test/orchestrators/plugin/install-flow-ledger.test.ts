import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import {
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { GENERATED_AGENT_MARKER } from "../../../extensions/pi-claude-marketplace/bridges/agents/marker.ts";
import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import {
  pluginCloneKey,
  pluginMirrorKey,
  pluginSubmoduleCopyKey,
} from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { WORKFLOW_SCRIPT_MAX_BYTES } from "../../../extensions/pi-claude-marketplace/domain/workflow-script.ts";
import { defaultPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { hydrateInstalledHooks } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts";
import { runInstallLedger } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import { createInstallOperation } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { McpServerCollisionError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  DependencyCascadeError,
  GitCommandError,
  InvalidGitHubBaseUrlError,
  InvalidMarketplaceManifestError,
  MarketplaceInLocalLayerOnlyError,
  MarketplaceSourceUndeclarableError,
  PluginShapeError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  createRemovalOps,
  pathExists,
} from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { redactAbsolutePaths } from "../../../extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts";
import {
  runPhases,
  type Phase,
} from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { setGitHubBaseUrl } from "../../shared/github-base-url-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { marketplaceRecord, pluginRecord, savedKey } from "../scope-state-seeds.ts";

import {
  createGitOps,
  createInstallMissingDependency,
  createInstallPlugin,
  makeCtx,
  publishCatalog,
  seedCatalogScope,
  seamWith,
  withHermeticHome,
} from "./install-flow-fixture.ts";
import { seedMarketplaceRecord } from "./marketplace-seed.ts";
import { retryTree } from "./scope-tree-inventory.ts";

import type { ParsedSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { GitAuthBundle } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type { InstallCloneCacheSeam } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-clone-probe.ts";
import type { InstallHooksRouting } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-disable-cascade.ts";
import type { InstallTransaction } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts";
import type {
  InstallFailureCapture,
  InstallLedgerOptions,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import type { MarketplaceTagProbeOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { CompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { CASCADE_PAYLOAD_SCHEMA } from "../../../extensions/pi-claude-marketplace/shared/notification-wire.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { CapturedEntry } from "../../edge/json-capture.ts";
import type {
  InstallOperation,
  InstallTestOwner,
  InstallTransactionControl,
  NotifyRecord,
} from "./install-flow-fixture.ts";
import type { TestContext } from "node:test";
import type { Static } from "typebox";

for (const orchestrated of [false, true]) {
  test(`keeps dependency MCP notices when the final config is invalid in ${orchestrated ? "an orchestrated" : "a standalone"} install`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        aaa: { version: "1.0.0" },
      });
      try {
        const initial = makeCtx();
        const installed = await owner.installPlugin({
          ctx: initial.ctx,
          run: initial.run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "aaa",
        });
        assert.strictEqual(installed.status, "installed");
        await publishCatalog(marketplaceRoot, {
          app: { version: "1.0.0", dependencies: ["aaa@^2.0.0"] },
          aaa: { version: "2.0.0", dependencies: ["zzz"] },
          zzz: { version: "1.0.0", mcp: true },
        });
        const locations = locationsFor("project", cwd);
        await writeFile(locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');
        const installPlugin = createInstallPlugin(
          {
            ...owner.transaction,
            async withLockedStateTransaction(target, fn) {
              const state = await loadState(target.extensionRoot);
              if (state.marketplaces.mp?.plugins.aaa?.version === "2.0.0") {
                await writeFile(locations.baseConfigJsonPath, "{invalid");
              }

              return owner.transaction.withLockedStateTransaction(target, fn);
            },
          },
          owner.hooksRouting,
          owner.completionCache,
        );
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "app",
          ...(orchestrated && { notifications: { mode: "orchestrated" } }),
        });

        // assert
        assert.strictEqual(outcome.status, "failed");
        assert.deepStrictEqual(outcome.mcpConfigNotices, [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ]);
        assert.deepStrictEqual(
          notifications,
          orchestrated
            ? []
            : [
                {
                  message:
                    'A plugin operation has failed.\n\n● mp [project]\n  ⊘ app (failed) {invalid manifest}\n    cause: Config file "claude-plugins.json" failed schema validation.\n  ● zzz@mp v1.0.0 (installed) {requires mcp}\n  ● aaa@mp v1.0.0 → v2.0.0 (updated) {dependency current copy}\n    cause: constrained to the combined range (^2.0.0) -- required by "app@mp"\n\n/reload to pick up changes',
                  severity: "error",
                },
                {
                  message:
                    "MCP config comments removed.\n\nThe project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
                  severity: "warning",
                },
              ],
        );
        const state = await loadState(locations.extensionRoot);
        assert.deepStrictEqual(
          Object.entries(state.marketplaces.mp?.plugins ?? {}).map(([name, record]) => [
            name,
            record.version,
          ]),
          [
            ["aaa", "2.0.0"],
            ["zzz", "1.0.0"],
          ],
        );
        assert.deepStrictEqual(JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")), {
          mcpServers: {
            "plugin_zzz_zzz-server_": {
              command: "node",
              directTools: "search",
              toolPrefix: "mcp",
              env: {
                CLAUDE_PLUGIN_DATA: path.join(locations.extensionRoot, "data", "mp", "zzz"),
                CLAUDE_PLUGIN_ROOT: path.join(marketplaceRoot, "plugins", "zzz"),
              },
              requestTimeoutMs: 1800000,
              lifecycle: "lazy-keep-alive",
              openUi: false,
              _piClaudeMarketplace: {
                marketplace: "mp",
                plugin: "zzz",
                defaultFields: {
                  requestTimeoutMs: 1800000,
                  lifecycle: "lazy-keep-alive",
                  openUi: false,
                },
              },
            },
          },
        });
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

// D-SG-33: the HTTPS auth remedy of a failure whose error names no remote.
const HTTPS_AUTH_REMEDY =
  "HTTPS authentication with this host failed. Make sure that your git credential helper has a valid credential for this host, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds.";

const filesystemPromises = createRequire(import.meta.url)(
  "node:fs/promises",
) as typeof import("node:fs/promises");

interface ObservedCompletionDrop {
  readonly cacheFilePath: string;
}

function observeRetryBridgeSchedule(
  transactionControl: InstallTransactionControl,
  targets: {
    readonly agentsStagingDir: string;
    readonly agentTarget?: string;
    readonly commandsStagingDir: string;
    readonly commandTarget?: string;
    readonly skillsStagingDir: string;
    readonly skillTarget?: string;
    readonly undoFault?: { enabled: boolean; readonly message: string; readonly target: string };
    readonly beforePhase?: (phase: string) => void | Promise<void>;
  },
  schedule: { current: string[] },
): () => void {
  const recordOnce = (event: string): void => {
    if (schedule.current.at(-1) !== event) {
      schedule.current.push(event);
    }
  };

  const observed = new Set<string>();
  if (targets.skillTarget !== undefined) {
    observed.add("skills");
  }

  if (targets.commandTarget !== undefined) {
    observed.add("commands");
  }

  if (targets.agentTarget !== undefined) {
    observed.add("agents");
  }

  const originalRunPhases = transactionControl.runPhases;
  transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) => {
    const completed = new Set<string>();
    return runPhases(
      phases.map((phase): Phase<C> => ({
        ...phase,
        do: async (phaseCtx: C) => {
          await targets.beforePhase?.(phase.name);
          if (observed.has(phase.name)) {
            recordOnce(`prepare:${phase.name}`);
          }

          await phase.do(phaseCtx);
          if (observed.has(phase.name)) {
            completed.add(phase.name);
            schedule.current.push(`commit:${phase.name}`);
          }
        },
        ...(phase.undo !== undefined && {
          undo: async (phaseCtx: C) => {
            if (observed.has(phase.name) && completed.has(phase.name)) {
              schedule.current.push(`undo:${phase.name}`);
              if (targets.undoFault?.enabled === true && phase.name === "skills") {
                throw new Error(targets.undoFault.message);
              }
            }

            await phase.undo?.(phaseCtx);
          },
        }),
      })),
      ctx,
    );
  };

  return () => {
    transactionControl.runPhases = originalRunPhases;
  };
}

/** The doubled form `installPlugin` renders into a failed outcome's `cause`. */
function retryCauseChain(message: string): string {
  return `${message}\n\ncause: ${message}`;
}

function assertRetryFailure(
  outcome: Awaited<ReturnType<InstallOperation>>,
  expectedMessage: string,
): void {
  const redactedMessage = redactAbsolutePaths(expectedMessage);
  assert.deepStrictEqual(Object.keys(outcome).sort(), ["cause", "error", "status"]);
  assert.strictEqual(outcome.status, "failed");
  assert.ok(outcome.error instanceof Error);
  assert.strictEqual(outcome.error.message, expectedMessage);
  assert.strictEqual(outcome.cause, retryCauseChain(redactedMessage));
}

/**
 * Variant for a failure message this suite cannot author end to end: one
 * that holds the staging root UUID a bridge generates per call.
 * `expectedPrefix` is a case-authored literal covering every byte the
 * module under test is responsible for, and `expectedTail` pins the shape of
 * the remainder. Returns the raw halves rejoined so a caller can inspect the
 * typed cause or redact it before comparing a notification.
 */
function assertRetryPartialFailure(
  outcome: Awaited<ReturnType<InstallOperation>>,
  expectedPrefix: string,
  expectedTail: RegExp,
  wrapped = false,
): string {
  assert.deepStrictEqual(Object.keys(outcome).sort(), ["cause", "error", "status"]);
  assert.strictEqual(outcome.status, "failed");
  assert.ok(outcome.error instanceof Error);
  assert.strictEqual(outcome.error.message.slice(0, expectedPrefix.length), expectedPrefix);
  const tail = outcome.error.message.slice(expectedPrefix.length);
  assert.match(tail, expectedTail);
  const expectedMessage = `${expectedPrefix}${tail}`;
  const redactedMessage = redactAbsolutePaths(expectedMessage);
  const expectedCause = wrapped
    ? `${redactedMessage}\n\ncause: ${redactedMessage} -> ${redactedMessage}`
    : retryCauseChain(redactedMessage);
  assert.strictEqual(outcome.cause, expectedCause);
  return expectedMessage;
}

/** The `randomUUID()` staging-root suffix each bridge appends to its dir. */
const RETRY_STAGING_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'$/;

/** `ENOTDIR` prefix for a staging root whose parent was replaced by a file. */
function retryStagingMkdirPrefix(stagingDir: string): string {
  return `ENOTDIR: not a directory, mkdir '${stagingDir}${path.sep}`;
}

// PI-1..15 + AS-6 + AS-7 + COMP-01 + NFR-5.
//
// Test taxonomy (PRD §5.2.1 PI-1..15 + AS-6 + AS-7):
//   PI-1: orchestrator takes already-parsed `(plugin, marketplace)` -- covered
//         by every test that calls installPlugin with concrete strings.
//   PI-2: no network -- covered architecturally by BLOCK F in
//         `eslint.config.js`. End-to-end: installPlugin has no
//         gitOps seam so by construction never calls the network.
//   PI-3: plugin not found in manifest -> notifyError "not found in marketplace".
//   PI-4: not installable (non-path source) -> notifyError "is not installable".
//   PI-5: already installed -> notifyError "is already installed".
//   PI-6: cross-plugin name conflict -> CrossPluginConflictError.
//   PI-7: version precedence -- entry.version then hash-<12hex> fallback.
//   PI-8: atomic staging + cleanup warnings (skills bridge cleanup-leak fold).
//   PI-9: phase ordering + rollback on phase-N failure (end-state assertion).
//   PI-10: ${CLAUDE_PLUGIN_ROOT} substitution observable in staged skill body.
//   PI-11: subagents warning -- the run reports pi-subagents unloaded -> warning.
//   PI-12: MCP warning -- the run reports no MCP implementation -> warning (D-MB-07).
//   PI-13: dependencies declaration -> manual-install note appended to body.
//   PI-14: PathContainmentError bypass -- verbatim message, NO rollback partial.
//   PI-15: concurrent install (state pre-seeded) -> ConcurrentInstallError path
//          (the early-sanity check collapses with PI-5 on the same surface text;
//          the in-closure ConcurrentInstallError is a defensive layer covered
//          by code review).
//   AS-6: post-state-commit pluginDataDir mkdir failure -> warning severity.
//   AS-7: AG-5 foreign-content rows surface as warning, state record persisted.

/** Observe exact lifecycle-cache invalidations while preserving production behavior. */
function observeCompletionDrops(
  t: TestContext,
  completionCache: CompletionCache,
  beforeDrop?: (drop: ObservedCompletionDrop) => void | Promise<void>,
): ObservedCompletionDrop[] {
  const calls: ObservedCompletionDrop[] = [];
  const originalDrop = completionCache.dropMarketplaceCache.bind(completionCache);
  t.mock.method(
    completionCache,
    "dropMarketplaceCache",
    async (cacheFilePath: string): Promise<void> => {
      const drop = { cacheFilePath };
      await beforeDrop?.(drop);
      calls.push(drop);
      await originalDrop(cacheFilePath);
    },
  );
  return calls;
}

interface SeededPlugin {
  pluginRoot: string;
  marketplaceRoot: string;
  manifestPath: string;
}

interface SeededAgentSource {
  readonly sourceName: string;
  readonly directory?: string;
  readonly description?: string;
  readonly frontmatterName?: string;
  readonly tools?: string;
  readonly body?: string;
}

async function writeAgentComponent(pluginRoot: string, agent: SeededAgentSource): Promise<void> {
  const agentsDir = path.join(pluginRoot, agent.directory ?? "agents");
  await mkdir(agentsDir, { recursive: true });
  const name = agent.frontmatterName ?? agent.sourceName;
  const description = agent.description === undefined ? "" : `description: ${agent.description}\n`;
  const tools = agent.tools ?? "Read,Grep";
  await writeFile(
    path.join(agentsDir, `${agent.sourceName}.md`),
    `---\nname: ${name}\n${description}tools: ${tools}\n---\n\n${agent.body ?? "Body.\n"}`,
  );
}

/**
 * Write the plugin's component sources. Skills are directories carrying a
 * `SKILL.md`; commands and agents are single `.md` files; mcp is a
 * `.mcp.json` at the plugin root.
 *
 * WR-03: the hooks fixture seeds `<pluginRoot>/hooks/hooks.json` so the
 * resolver populates `installable.hooksValue` and the install ledger's
 * cache-plus-rebuild path actually executes.
 */
async function writePluginComponents(
  pluginRoot: string,
  opts: {
    skills?: { sourceName: string; frontmatterName?: string; body?: string }[];
    commands?: { sourceName: string; body?: string }[];
    agents?: readonly SeededAgentSource[];
    mcpServers?: Record<string, unknown>;
    hooksJson?: object;
    workflows?: { sourceName: string; body?: string }[];
  },
): Promise<void> {
  for (const skill of opts.skills ?? []) {
    const skillDir = path.join(pluginRoot, "skills", skill.sourceName);
    await mkdir(skillDir, { recursive: true });
    const name = skill.frontmatterName ?? skill.sourceName;
    await writeFile(
      path.join(skillDir, "SKILL.md"),
      `---\nname: ${name}\n---\n\n${skill.body ?? "Body.\n"}`,
    );
  }

  for (const command of opts.commands ?? []) {
    const commandsDir = path.join(pluginRoot, "commands");
    await mkdir(commandsDir, { recursive: true });
    await writeFile(
      path.join(commandsDir, `${command.sourceName}.md`),
      command.body ?? `# ${command.sourceName}\nBody.\n`,
    );
  }

  for (const agent of opts.agents ?? []) {
    await writeAgentComponent(pluginRoot, agent);
  }

  if (opts.mcpServers !== undefined) {
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: opts.mcpServers }),
    );
  }

  if (opts.hooksJson !== undefined) {
    const hooksDir = path.join(pluginRoot, "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(path.join(hooksDir, "hooks.json"), JSON.stringify(opts.hooksJson));
  }

  await writeWorkflowScripts(pluginRoot, opts.workflows ?? []);
}

/**
 * WLIF-01: write `<pluginRoot>/workflows/<sourceName>.js` per entry.
 *
 * Its own function rather than a sixth loop inside `writePluginComponents`,
 * which sits at the cognitive-complexity ceiling with five.
 */
async function writeWorkflowScripts(
  pluginRoot: string,
  workflows: readonly { sourceName: string; body?: string }[],
): Promise<void> {
  if (workflows.length === 0) {
    return;
  }

  const workflowsDir = path.join(pluginRoot, "workflows");
  await mkdir(workflowsDir, { recursive: true });
  for (const workflow of workflows) {
    // The default body carries a NAMED `meta` export on purpose. A
    // default-export body classifies as SKIPPED and writes zero envelopes, so
    // a case relying on the default would pass for the wrong reason.
    await writeFile(
      path.join(workflowsDir, `${workflow.sourceName}.js`),
      workflow.body ??
        `export const meta = { name: "${workflow.sourceName}", description: "does ${workflow.sourceName}" };\n`,
    );
  }
}

/**
 * The one dependency element every declaring fixture carries, on both the
 * plugin's own manifest and its marketplace entry. It names `some-other-plugin`
 * in the declaring marketplace unless the case addresses another one -- the
 * cross-marketplace shape a dependency reaches through the CMP-3 fallback.
 */
function seededDependencyElement(opts: {
  dependencyVersion?: string;
  dependencyMarketplace?: string;
}): Record<string, unknown> {
  return {
    name: "some-other-plugin",
    ...(opts.dependencyMarketplace !== undefined && { marketplace: opts.dependencyMarketplace }),
    version: opts.dependencyVersion ?? "*",
  };
}

/**
 * The plugin's OWN `.claude-plugin/plugin.json`. SNM-34 fixture knob: its
 * `version` is distinct from the marketplace `entry.version` (`pluginVersion`)
 * -- `undefined` preserves the legacy `0.0.1` shape, a string sets that
 * version, and `null` omits the field so the tier-1 read finds none.
 */
function buildSeededPluginManifest(
  pluginName: string,
  opts: {
    pluginJsonVersion?: string | null;
    experimental?: object;
    pluginJsonDefaultEnabled?: boolean;
    pluginJsonDescription?: string;
    declareDependencies?: boolean;
    dependencyVersion?: string;
    dependencyMarketplace?: string;
  },
): Record<string, unknown> {
  return {
    name: pluginName,
    ...(opts.pluginJsonDescription !== undefined && { description: opts.pluginJsonDescription }),
    ...(opts.pluginJsonVersion === undefined
      ? { version: "0.0.1" }
      : opts.pluginJsonVersion !== null && { version: opts.pluginJsonVersion }),
    // D-01-32: the cascade reads the plugin's OWN manifest first and treats it
    // as authoritative, so a fixture that declared the dependency on the entry
    // alone would have this manifest suppress it. Both sides carry the same
    // declaration, the shape a real plugin ships, which keeps these fixtures
    // about the CASCADE rather than about the read order -- the read order has
    // its own cases, where the two sides deliberately disagree.
    ...(opts.declareDependencies === true && {
      dependencies: [seededDependencyElement(opts)],
    }),
    // D-64-06: declaring experimental kinds drives `resolveStrict` to the
    // `partially-available` arm without a structural defect.
    ...(opts.experimental !== undefined && { experimental: opts.experimental }),
    ...(opts.pluginJsonDefaultEnabled !== undefined && {
      defaultEnabled: opts.pluginJsonDefaultEnabled,
    }),
  };
}

/** The plugin's entry in the seeded marketplace manifest. */
function buildSeededMarketplaceEntry(
  pluginName: string,
  opts: {
    agentPaths?: readonly string[];
    rawSourceOverride?: unknown;
    pluginVersion?: string;
    declareDependencies?: boolean;
    dependencyVersion?: string;
    dependencyMarketplace?: string;
    entryDefaultEnabled?: boolean;
    entryDescription?: string;
  },
): Record<string, unknown> {
  return {
    name: pluginName,
    ...(opts.entryDescription !== undefined && { description: opts.entryDescription }),
    source: opts.rawSourceOverride ?? `./plugins/${pluginName}`,
    ...(opts.agentPaths !== undefined && { agents: [...opts.agentPaths] }),
    ...(opts.pluginVersion !== undefined && { version: opts.pluginVersion }),
    // RESV-01: a declaration the cascade can actually satisfy, so the case
    // exercises the successful-install surface. The named plugin must be seeded
    // as a sibling; an unresolvable declaration fails the whole install.
    ...(opts.declareDependencies === true && {
      dependencies: [seededDependencyElement(opts)],
    }),
    ...(opts.entryDefaultEnabled !== undefined && { defaultEnabled: opts.entryDefaultEnabled }),
  };
}

/**
 * DFEN-08: seed each sibling's plugin tree and return its manifest entry.
 * Siblings share the manifest, the marketplace record and the scope, so the
 * only thing that can differ between their installs is the declaration under
 * test.
 */
async function seedSiblingPlugins(
  marketplaceRoot: string,
  opts: {
    pluginVersion?: string;
    siblingPlugins?: readonly {
      name: string;
      entryDefaultEnabled?: boolean;
      /** RESV-01: hooks on a DEPENDENCY, whose routing is the cascade's to hydrate. */
      hooksJson?: object;
      /** D-64-06: unsupported kinds on a DEPENDENCY, so its record is partially installed. */
      experimental?: object;
      /** AFILE-04: MCP servers on a DEPENDENCY, written to its `.mcp.json`. */
      mcpServers?: Record<string, unknown>;
    }[];
  },
): Promise<Record<string, unknown>[]> {
  const entries: Record<string, unknown>[] = [];
  for (const sibling of opts.siblingPlugins ?? []) {
    const siblingRoot = path.join(marketplaceRoot, "plugins", sibling.name);
    await mkdir(path.join(siblingRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(siblingRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: sibling.name,
        version: "0.0.1",
        ...(sibling.experimental !== undefined && { experimental: sibling.experimental }),
      }),
    );
    const siblingSkillDir = path.join(siblingRoot, "skills", "tool");
    await mkdir(siblingSkillDir, { recursive: true });
    await writeFile(path.join(siblingSkillDir, "SKILL.md"), `---\nname: tool\n---\n\nBody.\n`);
    if (sibling.hooksJson !== undefined) {
      const siblingHooksDir = path.join(siblingRoot, "hooks");
      await mkdir(siblingHooksDir, { recursive: true });
      await writeFile(path.join(siblingHooksDir, "hooks.json"), JSON.stringify(sibling.hooksJson));
    }

    if (sibling.mcpServers !== undefined) {
      await writeFile(
        path.join(siblingRoot, ".mcp.json"),
        JSON.stringify({ mcpServers: sibling.mcpServers }),
      );
    }

    entries.push({
      name: sibling.name,
      source: `./plugins/${sibling.name}`,
      ...(opts.pluginVersion !== undefined && { version: opts.pluginVersion }),
      ...(sibling.entryDefaultEnabled !== undefined && {
        defaultEnabled: sibling.entryDefaultEnabled,
      }),
    });
  }

  return entries;
}

/**
 * Build a plugin source tree on disk and seed a path-source marketplace
 * pointing at it. Returns the absolute paths for downstream assertions.
 *
 * The marketplace manifest is written under `<marketplaceRoot>/.claude-plugin/marketplace.json`.
 * The plugin tree lives at `<marketplaceRoot>/plugins/<plugin>/`.
 */
async function seedPathMarketplaceWithPlugin(opts: {
  cwd: string;
  marketplaceRoot: string;
  marketplaceName: string;
  pluginName: string;
  scope?: "user" | "project";
  /** Optional version stamp on the entry; absent -> hash-version fallback. */
  pluginVersion?: string;
  /**
   * The plugin's OWN `.claude-plugin/plugin.json` `version` field (distinct
   * from `pluginVersion`, which is the MARKETPLACE `entry.version`).
   *  - `undefined` (default): preserve the legacy seeded shape
   *    `{ name, version: "0.0.1" }` so existing fixtures are unaffected.
   *  - non-empty string: write that string as the plugin.json `version`.
   *  - `null`: write plugin.json WITHOUT a `version` field so the SNM-34
   *    tier-1 read finds no version and falls through.
   */
  pluginJsonVersion?: string | null;
  /**
   * DFEN-01: stamp `defaultEnabled` on the MARKETPLACE entry -- the side that
   * WINS the precedence rule. Both sides are named, unlike the version pair
   * above, because picking the wrong one yields a fixture that resolves through
   * the fallback instead of the winner and passes for the wrong reason.
   * Absent -> the entry is written exactly as it is without this knob.
   */
  entryDefaultEnabled?: boolean;
  /**
   * DFEN-01: stamp `defaultEnabled` on the plugin's own
   * `.claude-plugin/plugin.json` -- the precedence FALLBACK, consulted only
   * when `entryDefaultEnabled` is absent.
   * Absent -> plugin.json is written exactly as it is without this knob.
   */
  pluginJsonDefaultEnabled?: boolean;
  /** ANAME-06: the plugin.json `description`, which wins over `entryDescription`. */
  pluginJsonDescription?: string;
  /** ANAME-06: the marketplace entry's `description`, the fallback. */
  entryDescription?: string;
  /**
   * D-64-06: declare unsupported component kinds in the plugin's own
   * plugin.json so `resolveStrict` returns `state: "partially-available"` with NO
   * structural defect. E.g.
   * `{ themes: "./themes", monitors: "./monitors.json" }`. The referenced paths
   * need not exist -- the declaration alone drives the `partially-available` arm.
   */
  experimental?: object;
  /** Skills to seed -- each `{ sourceName, body? }` becomes <pluginRoot>/skills/<sourceName>/SKILL.md. */
  skills?: { sourceName: string; frontmatterName?: string; body?: string }[];
  /** Commands -- each becomes <pluginRoot>/commands/<sourceName>.md. */
  commands?: { sourceName: string; body?: string }[];
  /** Agent files in declaration order. */
  agentPaths?: readonly string[];
  /** Agents -- each defaults to <pluginRoot>/agents/<sourceName>.md. */
  agents?: readonly SeededAgentSource[];
  /** mcp.json contents at <pluginRoot>/.mcp.json (raw object). */
  mcpServers?: Record<string, unknown>;
  /** WLIF-01: workflow scripts -- each becomes <pluginRoot>/workflows/<sourceName>.js. */
  workflows?: { sourceName: string; body?: string }[];
  /** PI-13: declares a valid dependency on another plugin. */
  declareDependencies?: boolean;
  /**
   * RESV-03: the version range that declaration carries. Defaults to the
   * wildcard, which is no constraint at all and keeps every other fixture
   * offline; a real range routes the cascade into constraint resolution.
   */
  dependencyVersion?: string;
  /**
   * D-04-05: the marketplace that declaration addresses. Absent, the element
   * names no marketplace and resolves in the declaring one; set, it names a
   * marketplace another `seedPathMarketplaceWithPlugin` call recorded, at
   * whichever scope that call chose.
   */
  dependencyMarketplace?: string;
  /** Foreign marketplaces the root marketplace explicitly permits. */
  allowedDependencyMarketplaces?: readonly string[];
  /** Pre-seed a state.json with this plugin already installed (PI-5/PI-15). */
  preInstall?: boolean;
  /** Seed an additional plugin in state that already owns one of the generated names (PI-6). */
  conflictingPriorPlugin?: {
    marketplace: string;
    plugin: string;
    skillName?: string;
    commandName?: string;
    agentName?: string;
  };
  /** Override the entry's `source` field with a non-path source (PI-4). */
  rawSourceOverride?: unknown;
  /**
   * WR-03: seed a `<pluginRoot>/hooks/hooks.json` payload so the resolver
   * advertises `hooksValue` and the install/reinstall/update
   * orchestrators run their parsed-config-cache mutation path.
   */
  hooksJson?: object;
  /**
   * DFEN-08: additional entries seeded into the SAME marketplace manifest
   * beside `pluginName`, each with its own plugin tree carrying one skill.
   * Only the enablement declaration varies between them, which is what lets a
   * parity fixture install several plugins whose sole difference is the
   * declaration and compare the resulting rows inside one run. Absent -> the
   * manifest carries `pluginName` alone, exactly as before.
   */
  siblingPlugins?: readonly {
    name: string;
    entryDefaultEnabled?: boolean;
    /** RESV-01: hooks on a DEPENDENCY, whose routing is the cascade's to hydrate. */
    hooksJson?: object;
    /** D-64-06: unsupported kinds on a DEPENDENCY, so its record is partially installed. */
    experimental?: object;
    /** AFILE-04: MCP servers on a DEPENDENCY, written to its `.mcp.json`. */
    mcpServers?: Record<string, unknown>;
  }[];
}): Promise<SeededPlugin> {
  const { cwd, marketplaceRoot, marketplaceName, pluginName } = opts;
  const scope = opts.scope ?? "project";

  await mkdir(marketplaceRoot, { recursive: true });
  await mkdir(path.join(marketplaceRoot, ".claude-plugin"), { recursive: true });
  const pluginRoot = path.join(marketplaceRoot, "plugins", pluginName);
  await mkdir(pluginRoot, { recursive: true });
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify(buildSeededPluginManifest(pluginName, opts)),
  );

  await writePluginComponents(pluginRoot, opts);

  const manifest = {
    name: marketplaceName,
    owner: { name: "fixtures" },
    ...(opts.allowedDependencyMarketplaces !== undefined && {
      allowCrossMarketplaceDependenciesOn: [...opts.allowedDependencyMarketplaces],
    }),
    plugins: [
      buildSeededMarketplaceEntry(pluginName, opts),
      ...(await seedSiblingPlugins(marketplaceRoot, opts)),
    ],
  };
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.stringify(manifest);
  await writeFile(manifestPath, catalog);

  // Seed state with the marketplace record.
  const locations = locationsFor(scope, cwd);
  await mkdir(locations.extensionRoot, { recursive: true });

  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplaceName]: {
        name: marketplaceName,
        scope,
        // A user-scope source is absolute: a project install adds it to the
        // project from its raw source, which resolves from the process
        // directory, as `marketplace add` resolves it.
        source: pathSource(
          scope === "user" ? marketplaceRoot : `./${path.basename(marketplaceRoot)}`,
        ),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins:
          opts.preInstall === true
            ? {
                [pluginName]: {
                  version: opts.pluginVersion ?? "0.0.0",
                  resolvedSource: pluginRoot,
                  compatibility: {
                    installable: true,
                    notes: [],
                    supported: [],
                    unsupported: [],
                  },
                  resources: {
                    skills: [],
                    prompts: [],
                    agents: [],
                    mcpServers: [],
                    hooks: [],
                    workflows: [],
                  },
                  enabled: true,
                  provenance: "explicit",
                  installedAt: "2026-01-01T00:00:00.000Z",
                  updatedAt: "2026-01-01T00:00:00.000Z",
                  hookEntries: [],
                  mcpServerConfigs: [],
                  mcpBundle: false,
                  dependencyDisabled: false,
                  userConfig: null,
                  compatibilityBasis: "neutral",
                },
              }
            : {},
      },
    },
  };

  if (opts.conflictingPriorPlugin !== undefined) {
    const conflict = opts.conflictingPriorPlugin;
    state.marketplaces[conflict.marketplace] = await seedMarketplaceRecord({
      cwd,
      marketplace: conflict.marketplace,
      scope,
      plugins: {
        [conflict.plugin]: {
          version: "0.0.1",
          resolvedSource: "/dev/null",
          compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
          resources: {
            skills: conflict.skillName === undefined ? [] : [conflict.skillName],
            prompts: conflict.commandName === undefined ? [] : [conflict.commandName],
            agents: conflict.agentName === undefined ? [] : [conflict.agentName],
            mcpServers: [],
            hooks: [],
            workflows: [],
          },
          enabled: true,
          provenance: "explicit",
          installedAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          hookEntries: [],
          mcpServerConfigs: [],
          mcpBundle: false,
          dependencyDisabled: false,
          userConfig: null,
          compatibilityBasis: "neutral",
        },
      },
    });
  }

  await saveState(locations.extensionRoot, state);
  return { pluginRoot, marketplaceRoot, manifestPath };
}

test("the marketplace record seeder refuses a symlinked marketplace root", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "marketplace-seed-root-"));
  const outside = await mkdtemp(path.join(tmpdir(), "marketplace-seed-outside-"));
  t.after(async () => {
    await Promise.all([
      rm(cwd, { recursive: true, force: true }),
      rm(outside, { recursive: true, force: true }),
    ]);
  });
  await symlink(outside, path.join(cwd, "escape"));

  // act & assert
  await assert.rejects(
    () =>
      seedMarketplaceRecord({
        cwd,
        marketplace: "escape",
        plugins: {},
        scope: "project",
      }),
    SymlinkRefusedError,
  );
  assert.deepStrictEqual(await readdir(outside), []);
});

// ───────────────────────────────────────────────────────────────────────────
// PI-3 -- plugin not in marketplace manifest
// ───────────────────────────────────────────────────────────────────────────

test("PI-3: plugin name not in marketplace plugins[] -> V2 failed/{not in manifest}", async (t) => {
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi3-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });
      // Seed marketplace WITHOUT the plugin we ask for.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "real-plugin",
      });
      const { ctx, run, notifications } = makeCtx();
      const cacheDrops = observeCompletionDrops(t, completionCache);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "ghost-plugin",
      });

      // assert
      // V2 byte form matches `docs/output-catalog.md` lines 308-314
      // (`failure-runtime-with-cause`) with the entity-shape `{not in
      // manifest}` reason. Severity `"error"` per D-16-11. UXG-07
      // (D-29-02/03): 1 failed plugin, 0 failed marketplace -> the
      // "A plugin operation has failed." summary line is prepended.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ ghost-plugin (failed) {not in manifest}\n" +
            '    cause: Plugin "ghost-plugin" not found in marketplace "mp".',
          severity: "error",
        },
      ]);
      // State unchanged.
      const after = await loadState(locations.extensionRoot);
      const mp = after.marketplaces["mp"];
      assert.ok(mp !== undefined);
      assert.equal("ghost-plugin" in mp.plugins, false);
      assert.deepStrictEqual(cacheDrops, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ATTR-01 / M1: marketplace itself absent -> standalone {marketplace not added} on the marketplace subject", async (t) => {
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi3b-"));
    try {
      // arrange
      // No state seeded -- the marketplace record is absent. After the CMP-3
      // project->user fallback also misses, install re-attributes the failure
      // to the MARKETPLACE subject via the canonical `MarketplaceNotAddedMessage` variant
      // (ATTR-01 / ATTR-08 split), NOT `{not in manifest}` on a plugin row.
      const { ctx, run, notifications } = makeCtx();
      const cacheDrops = observeCompletionDrops(t, completionCache);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "ghost-mp",
        plugin: "anything",
      });

      // assert
      // Standalone `marketplace-not-added` emission (D-47-A): a bare
      // column-0 row carrying the requested-scope bracket, NO summary line,
      // NO cause-chain trailer. Byte-identical to `info`'s scope-mismatch
      // not-added state.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A marketplace operation has failed.\n\n⊘ ghost-mp [project] (failed) {marketplace not added}",
          severity: "error",
        },
      ]);
      assert.equal(outcome.status, "failed");
      // State unchanged -- no marketplace container was synthesized.
      const after = await loadState(locationsFor("project", cwd).extensionRoot);
      assert.equal(after.marketplaces["ghost-mp"], undefined);
      assert.deepStrictEqual(cacheDrops, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Orchestrated ATTR-01 / M1: marketplace absent in orchestrated mode -> failed outcome, no notification", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-m1-"));
    try {
      // arrange
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "ghost-mp",
        plugin: "anything",
        notifications: { mode: "orchestrated" },
      });

      // assert
      // Orchestrated mode (import cascade) returns the failed outcome WITHOUT
      // emitting the standalone variant (the cascade caller renders its own
      // rows). Mirrors the entity-error orchestrated gate.
      assert.deepStrictEqual(notifications, []);
      assert.equal(outcome.status, "failed");
      assert.ok("cause" in outcome && typeof outcome.cause === "string");
      assert.match((outcome as { cause: string }).cause, /not added in the project scope/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-4 -- non-installable plugin (e.g. github source is not installable)
// ───────────────────────────────────────────────────────────────────────────

test("PI-4: unsupported source (unknown kind) -> V2 unavailable/{unsupported source}", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi4-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        rawSourceOverride: { source: "future" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // V2 byte form matches `docs/output-catalog.md:295-302` (catalog
      // `failure-unsupported-features`): `(unavailable)` with no
      // `[scope]` bracket on the plugin row (MSG-PL-6 / SNM-11 carve-out)
      // and reasons narrowed to the closed `unsupported source` Reason.
      // No `v<version>` slot because PI-4 throws BEFORE
      // `resolvePluginVersion` runs (`failureVersion` is undefined at
      // throw time). An unsupported source has no refusal text, so the row has
      // no cause-chain trailer (D-CPL5-08). D-70-02 / SEV-02: the structural `unavailable`
      // install failure stamps `severity: "error"` (so the leading summary
      // line fires), but carries NO `--partial` hint trailer -- `--partial`
      // cannot degrade-install a structural defect.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello (unavailable) {unsupported source}",
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-5 -- already installed (early-sanity check at top of guard closure)
// ───────────────────────────────────────────────────────────────────────────

test("a first and repeated install capture the source under the project lock", async () => {
  await withHermeticHome(async ({ installPlugin, root }) => {
    // arrange
    const cwd = path.join(root, "project");
    const marketplaceRoot = path.join(cwd, "mp-src");
    await seedPathMarketplaceWithPlugin({
      cwd,
      marketplaceRoot,
      marketplaceName: "mp",
      pluginName: "hello",
      skills: [{ sourceName: "tool" }],
    });
    const { ctx, run } = makeCtx();
    const owners: boolean[] = [];
    const request: Parameters<typeof installPlugin>[0] = {
      ctx,
      run,
      cwd,
      scope: "project",
      marketplace: "mp",
      plugin: "hello",
      expectedSource: "./mp-src",
      onOptionSource(ownsOptions) {
        assert.ok(existsSync(locationsFor("project", cwd).stateLockFile));
        owners.push(ownsOptions("hello", savedKey("hello@mp", marketplaceRoot)));
      },
    };

    // act
    await installPlugin(request);
    await installPlugin(request);

    // assert
    assert.deepStrictEqual(owners, [true, true]);
  });
});

test("PI-5: state already has plugin record -> V2 failed/{already installed}", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi5-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        preInstall: true,
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // V2 byte form matches `docs/output-catalog.md:306-314`
      // (`failure-runtime-with-cause`) with the entity-shape `{already
      // installed}` reason. No `v<version>` slot because the PI-5
      // early-sanity check throws BEFORE `resolvePluginVersion` runs
      // (`failureVersion` is undefined at throw time even though the
      // preInstall state record holds version "0.0.0").
      // UXG-07 (D-29-02/03): the already-installed case stays
      // classified as `(failed)` (D-29-05, UXG-09 out of scope); the summary
      // line "A plugin operation has failed." is prepended.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed) {already installed}\n" +
            '    cause: Plugin "hello" is already installed in marketplace "mp".',
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-6 -- cross-plugin name conflict
// ───────────────────────────────────────────────────────────────────────────

test("PI-6: generated skill name collides with another plugin's existing skill -> CrossPluginConflictError", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi6-"));
    try {
      // arrange
      // The plugin we're installing is "hello"; its skill is "shared-tool"
      // which the generator maps to "hello-shared-tool".
      // We seed a prior plugin "world" that already owns the same name
      // "hello-shared-tool" -> conflict.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "shared-tool", frontmatterName: "shared-tool" }],
        conflictingPriorPlugin: {
          marketplace: "other-mp",
          plugin: "world",
          skillName: "hello-shared-tool",
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.match(notifications[0]?.message ?? "", /Cross-plugin name conflict/);
      assert.match(
        notifications[0]?.message ?? "",
        /hello-shared-tool/,
        "must name the colliding skill",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AGENT-01: fresh install preserves prefixed and unprefixed agent identities", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-agent-identities-"));
    try {
      const locations = locationsFor("project", cwd);
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [
          {
            sourceName: "hello-reviewer",
            description: "Prefixed reviewer",
            body: "Prefixed body.\n",
          },
          { sourceName: "reviewer", description: "Reviewer", body: "Short body.\n" },
        ],
      });
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });
      const expectedAgents = [
        {
          sourceName: "hello-reviewer",
          generatedName: "pi-claude-marketplace-hello-hello-reviewer",
          description: "Prefixed reviewer",
          body: "Prefixed body.\n",
        },
        {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-hello-reviewer",
          description: "Reviewer",
          body: "Short body.\n",
        },
      ];

      // act
      const outcome = await installPlugin({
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
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: false,
      });
      assert.deepStrictEqual(notifications, []);
      const state = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello?.resources, {
        skills: [],
        prompts: [],
        agents: [
          "pi-claude-marketplace-hello-hello-reviewer",
          "pi-claude-marketplace-hello-reviewer",
        ],
        mcpServers: [],
        hooks: [],
        workflows: [],
      });
      const expectedEntries = [];
      for (const agent of expectedAgents) {
        const sourcePath = path.join(pluginRoot, "agents", agent.sourceName + ".md");
        const targetPath = path.join(locations.agentsDir, agent.generatedName + ".md");
        const sourceBytes = `---\nname: ${agent.sourceName}\ndescription: ${agent.description}\ntools: Read,Grep\n---\n\n${agent.body}`;
        const frontmatter = `---\nname: hello:${agent.sourceName}\ndescription: ${agent.description}\naliases: ${agent.generatedName}\ntools: read,grep\nsystemPromptMode: replace\ninheritProjectContext: true\ninheritGlobalContext: true\ninheritSkills: false\nprovenance:\n  generatedBy: pi-claude-marketplace\n  sourcePlugin: hello\n  sourceAgent: ${agent.sourceName}\n  sourcePath: ${sourcePath}\n  droppedFields: []\n  droppedTools: []\n  warnings: []\n---\n`;
        expectedEntries.push({
          plugin: "hello",
          marketplace: "mp",
          sourceAgent: agent.sourceName,
          generatedName: agent.generatedName,
          declaredName: `hello:${agent.sourceName}`,
          sourcePath,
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
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PDEF-01: install preview detects an agent conflict from a later declared path", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-agent-dir-preview-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agentPaths: ["./declared-agents/first.md", "./agents/later.md"],
        agents: [
          { directory: "declared-agents", sourceName: "first", description: "First agent" },
          { sourceName: "later", description: "Later agent" },
        ],
        conflictingPriorPlugin: {
          marketplace: "other-mp",
          plugin: "world",
          agentName: "pi-claude-marketplace-hello-later",
        },
      });

      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.strictEqual(notifications.length, 1);
      assert.strictEqual(notifications[0]?.severity, "error");
      assert.match(notifications[0]?.message ?? "", /Cross-plugin name conflict/);
      assert.match(notifications[0]?.message ?? "", /pi-claude-marketplace-hello-later/);
      const state = await loadState(locations.extensionRoot);
      assert.strictEqual(state.marketplaces.mp?.plugins.hello, undefined);
      await assert.rejects(
        () => readFile(path.join(locations.agentsDir, "pi-claude-marketplace-hello-first.md")),
        { code: "ENOENT" },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PDEF-01: install stages every declared agent file and warns on a later duplicate", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-agent-dirs-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agentPaths: [
          "./declared-agents/shared-first.md",
          "./agents/later.md",
          "./agents/shared-later.md",
        ],
        agents: [
          {
            directory: "declared-agents",
            sourceName: "shared-first",
            frontmatterName: "shared",
            description: "First shared agent",
            body: "First shared agent.\n",
          },
          { sourceName: "later", description: "Later agent", body: "Later agent.\n" },
          {
            sourceName: "shared-later",
            frontmatterName: "shared",
            description: "Later shared agent",
            body: "Later shared agent.\n",
          },
        ],
      });
      const conventionalAgentsDir = path.join(pluginRoot, "agents");
      const expectedWarning =
        `agent source "shared" at "${path.join(conventionalAgentsDir, "shared-later.md")}" duplicates generated name ` +
        '"pi-claude-marketplace-hello-shared" already produced by agent source "shared" at ' +
        `"${path.join(conventionalAgentsDir, "..", "declared-agents", "shared-first.md")}"; keeping first discovered source.`;
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(
        (outcome as { postCommitWarnings?: readonly string[] }).postCommitWarnings,
        [expectedWarning],
      );
      const state = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello?.resources.agents, [
        "pi-claude-marketplace-hello-shared",
        "pi-claude-marketplace-hello-later",
      ]);
      assert.match(
        await readFile(
          path.join(locations.agentsDir, "pi-claude-marketplace-hello-shared.md"),
          "utf8",
        ),
        /First shared agent\./,
      );
      assert.match(
        await readFile(
          path.join(locations.agentsDir, "pi-claude-marketplace-hello-later.md"),
          "utf8",
        ),
        /Later agent\./,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PDEF-01 / D-PL1-02: a standalone install reports a later duplicate agent after its row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-agent-dirs-standalone-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agentPaths: ["./declared-agents/shared-first.md", "./agents/shared-later.md"],
        agents: [
          {
            directory: "declared-agents",
            sourceName: "shared-first",
            frontmatterName: "shared",
            description: "First shared agent",
            body: "First shared agent.\n",
          },
          {
            sourceName: "shared-later",
            frontmatterName: "shared",
            description: "Later shared agent",
            body: "Later shared agent.\n",
          },
        ],
      });
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        {
          message:
            'Plugin "hello" [project] installed; 1 declared component has a note.\n\nagent source "shared" at "[redacted path]',
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * Block the project scope's mcp-adapter.json with a directory and return the
 * runtime's own EISDIR wording for it, which later Node majors extend with the
 * path.
 */
async function blockMcpAdapterJson(cwd: string): Promise<string> {
  const adapterPath = locationsFor("project", cwd).mcpAdapterJsonPath;
  await mkdir(adapterPath, { recursive: true });
  return readFile(adapterPath, "utf8").then(
    () => assert.fail("the blocked mcp-adapter.json must not read"),
    (error: unknown) => {
      const errno = error as NodeJS.ErrnoException;
      assert.deepStrictEqual(
        { code: errno.code, syscall: errno.syscall },
        { code: "EISDIR", syscall: "read" },
      );
      return errno.message;
    },
  );
}

/** D-PL1-13: a plugin whose agents collide and whose mcp phase then fails. */
async function seedCollidingAgentsBehindBlockedMcp(cwd: string): Promise<string> {
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    agentPaths: ["./declared-agents/shared-first.md", "./agents/shared-later.md"],
    agents: [
      {
        directory: "declared-agents",
        sourceName: "shared-first",
        frontmatterName: "shared",
        description: "First shared agent",
        body: "First shared agent.\n",
      },
      {
        sourceName: "shared-later",
        frontmatterName: "shared",
        description: "Later shared agent",
        body: "Later shared agent.\n",
      },
    ],
  });
  return blockMcpAdapterJson(cwd);
}

test("D-PL1-13: a standalone install that fails in its mcp phase reports the agent skip after its failed row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-failed-warnings-"));
    try {
      // arrange
      const readFailure = await seedCollidingAgentsBehindBlockedMcp(cwd);
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "A plugin operation has failed.",
            "",
            "● mp [project]",
            "  ⊘ hello v0.0.1 (failed)",
            `    cause: ${redactAbsolutePaths(readFailure)}`,
          ].join("\n"),
          severity: "error",
        },
        {
          message:
            'Plugin "hello" [project] install failed; 1 declared component has a note.\n\nagent source "shared" at "[redacted path]',
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL1-13: an orchestrated install that fails in its mcp phase sends nothing and carries no warnings", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-failed-warnings-orch-"));
    try {
      // arrange
      await seedCollidingAgentsBehindBlockedMcp(cwd);
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(outcome.status, "failed");
      assert.strictEqual("stagingWarnings" in outcome, false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL1-24: a dependency whose skills collide and whose mcp phase fails renders no diagnostic under the root", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-failed-warnings-dep-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const collidingSkillDir = path.join(
        cwd,
        "mp-src",
        "plugins",
        "some-other-plugin",
        "skills",
        "some-other-plugin-tool",
      );
      await mkdir(collidingSkillDir, { recursive: true });
      await writeFile(path.join(collidingSkillDir, "SKILL.md"), "---\nname: tool\n---\n\nBody.\n");
      const readFailure = await blockMcpAdapterJson(cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "Some plugin operations have failed.",
            "",
            "● mp [project]",
            "  ⊘ hello (failed) {dependency failed}",
            "  ⊘ some-other-plugin@mp (failed)",
            `    cause: ${readFailure.replace(locationsFor("project", cwd).mcpAdapterJsonPath, "mcp-adapter.json")}`,
          ].join("\n"),
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-7 -- version precedence
// ───────────────────────────────────────────────────────────────────────────

test("PI-7 (a): entry.version present, plugin.json version absent -> recorded state.version matches entry.version verbatim", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi7a-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.2.3",
        // SNM-34 D-23-01: plugin.json wins when it declares a version, so to
        // exercise the marketplace entry.version (tier 2) suppress plugin.json's.
        pluginJsonVersion: null,
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // No error notifications.
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.equal(record.version, "1.2.3");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PI-7 (b): entry.version absent, plugin.json version absent -> recorded state.version is hash-<12hex>", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi7b-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        // No pluginVersion (tier 2 absent) AND plugin.json version omitted
        // (tier 1 absent) -> genuine PI-7 hash fallback (tier 3).
        pluginJsonVersion: null,
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.match(
        record.version,
        /^hash-[0-9a-f]{12}$/,
        `expected hash-<12hex>, got "${record.version}"`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SNM-34: plugin.json version present, entry.version absent -> recorded state.version equals the plugin.json version verbatim (not a hash)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-snm34-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        // Marketplace entry.version OMITTED (tier 2 absent); the plugin's own
        // plugin.json declares a version (tier 1) -> plugin.json tier fires.
        pluginJsonVersion: "1.2.3",
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.equal(record.version, "1.2.3");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// DFEN-04 / OUT-04 -- a declared `defaultEnabled: false` install lands disabled
//
// The standalone install honors the declaration: the record carries
// `enabled: false` while KEEPING its inventory (ENBL-18), no artifact survives
// on disk, `claude-plugins.json` gains the write-through, and the single
// notification is the info-severity `(disabled) {installs disabled}` row with
// the enable hint. The two declaration sites differ only in WHICH seeder knob
// carries the declaration, so they share one body -- "the two sites behave
// identically" is then enforced by construction rather than asserted in two
// copies that can drift apart.
//
// The recorded resources are asserted alongside the flag and against the disk,
// so "recorded disabled with its inventory" cannot be confused with "recorded
// but never materialized": those are separate outcomes, and a change that
// conflated them would otherwise pass on the flag alone.
// ───────────────────────────────────────────────────────────────────────────

const DFEN_DECLARATION_SITES = [
  {
    label: "marketplace entry declares defaultEnabled false",
    tmpPrefix: "install-dfen-entry-",
    seedKnob: { entryDefaultEnabled: false },
  },
  {
    // The entry stays silent, so the manifest declaration is the one the
    // resolver's precedence rule falls through to.
    label: "plugin.json declares defaultEnabled false with a silent entry",
    tmpPrefix: "install-dfen-manifest-",
    seedKnob: { pluginJsonDefaultEnabled: false },
  },
] as const;

for (const site of DFEN_DECLARATION_SITES) {
  test(`DFEN-04 / OUT-04: ${site.label} -> records disabled, drops the artifacts, writes through, and says so`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), site.tmpPrefix));
      try {
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          skills: [{ sourceName: "tool" }],
          commands: [{ sourceName: "deploy" }],
          ...site.seedKnob,
        });

        const { ctx, run, notifications } = makeCtx();

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          applyDefaultEnabled: true,
        });

        // assert
        const errs = notifications.filter((n) => n.severity === "error");
        assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

        const after = await loadState(locations.extensionRoot);
        const record = after.marketplaces["mp"]?.plugins["hello"];
        assert.ok(record !== undefined);
        assert.equal(record.enabled, false);

        // ENBL-18: the record keeps its inventory. It describes WHAT the plugin
        // contains, which stays true while the plugin is disabled; emptiness is
        // never the disabled marker.
        assert.deepEqual([...record.resources.skills], ["hello-tool"]);
        assert.deepEqual([...record.resources.prompts], ["hello:deploy"]);

        // ...and nothing the record names is on disk. Asserting the inventory
        // without this would pass on a state-phase-only implementation that
        // never materialized, which is a different (and rejected) outcome.
        await assert.rejects(
          stat(path.join(locations.skillsTargetDir, "hello-tool")),
          "the staged skill directory must be gone",
        );
        await assert.rejects(
          stat(path.join(locations.promptsTargetDir, "hello:deploy.md")),
          "the staged command must be gone",
        );

        // DFEN-04: the state record is only half the contract. Without the
        // write-through the next reload reads the entry's absent `enabled` as
        // enabled, finds the record disabled, and plans a re-enable -- the
        // silent re-enable this behavior exists to close.
        const { loadConfig } =
          await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
        const cfg = await loadConfig(locations.baseConfigJsonPath);
        assert.equal(cfg.status, "valid");
        if (cfg.status === "valid") {
          assert.deepEqual(cfg.config.plugins?.["hello@mp"], { enabled: false });
        }

        // OUT-04 / D-102-07: one notification, informational -- the desired
        // state WAS reached -- naming the state, the author-declared cause and
        // the remedy, with no filesystem path anywhere in it (T-102-04).
        assert.equal(notifications.length, 1);
        const note = notifications[0]!;
        assert.equal(note.severity, undefined);
        assert.equal(
          note.message,
          "● mp [project]\n" +
            "  ◍ hello v0.0.1 (disabled) {installs disabled}\n" +
            "    Run enable on this plugin to use its components.",
        );
        assert.ok(
          !note.message.includes(cwd),
          `MUST NOT leak an absolute filesystem path, got: ${note.message}`,
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

// ───────────────────────────────────────────────────────────────────────────
// OUT-04 -- the install-disabled notification's observable contract
//
// The block above proves the terminal state. These pin what the user actually
// reads: how many notifications there are, at what severity, in what token
// ORDER, with which markers suppressed, and with a remedy that names something
// runnable and interpolates nothing.
// ───────────────────────────────────────────────────────────────────────────

/** The frozen D-102-10 trailer, restated here so a wording drift goes red. */
const ENABLE_HINT_TRAILER_BYTES = "Run enable on this plugin to use its components.";

test("OUT-04 / D-102-07 / ENBL-15: the install-disabled row is ONE info emission in subject-first order with no soft-dep marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-out04-row-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        entryDefaultEnabled: false,
        // All three artifact-bearing kinds, so the row is asserted against a
        // record that retained agent AND mcp inventory rather than an empty one.
        skills: [{ sourceName: "tool" }],
        commands: [{ sourceName: "deploy" }],
        agents: [{ sourceName: "bot" }],
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });

      // ENBL-15 / D-100-06: BOTH companion extensions report UNLOADED. If
      // install's `disabled` row policy ever turned markers on, this fixture is
      // the one that would emit
      // `{requires pi-subagents, requires pi-mcp-adapter}` and fail below.
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      // IL-2: one install, one notification.
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      // D-102-07: the desired state WAS reached, so the cascade reduces to info
      // and `notify()` passes no severity arg at all.
      assert.equal(note.severity, undefined);

      // Subject-first row grammar, asserted as ONE anchored ordered match so a
      // reordering of glyph / name / version / status / reasons cannot pass by
      // satisfying a set of independent substring checks.
      assert.match(note.message, /^ {2}◍ hello v1\.0\.0 \(disabled\) \{installs disabled\}$/m);

      // The record kept `agents` and `mcpServers`, and the row still carries no
      // companion marker: those markers state a runtime concern that is
      // suspended while the plugin is disabled.
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.equal(record.enabled, false);
      assert.deepEqual([...record.resources.agents], ["pi-claude-marketplace-hello-bot"]);
      assert.deepEqual([...record.resources.mcpServers], ["server1"]);
      assert.ok(
        !note.message.includes("requires pi-"),
        `a disabled row must carry no soft-dep marker, got: ${note.message}`,
      );

      // T-102-04: plugin / marketplace / version tokens only.
      assert.ok(
        !note.message.includes(cwd),
        `MUST NOT leak an absolute filesystem path, got: ${note.message}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("OUT-04 / D-102-10: the enable hint is a frozen, non-interpolating trailer under the row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-out04-hint-"));
    try {
      // arrange
      // Deliberately distinctive names: a two-letter marketplace such as `mp`
      // is a substring of the trailer's own prose, so the non-interpolation
      // assertions below would fail for a reason that has nothing to do with
      // interpolation.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "acme-registry",
        pluginName: "widget",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "acme-registry",
        plugin: "widget",
        applyDefaultEnabled: true,
      });

      // assert
      assert.equal(notifications.length, 1);
      const lines = (notifications[0]?.message ?? "").split("\n");
      const rowAt = lines.findIndex((l) => l.includes("(disabled)"));
      assert.notEqual(rowAt, -1, "the disabled row must be present");

      // Its own line, directly below the row, indented 4 spaces.
      const trailer = lines[rowAt + 1];
      assert.equal(trailer, `    ${ENABLE_HINT_TRAILER_BYTES}`);

      // T-69-01: the remedy names a runnable verb and nothing else. A trailer
      // that interpolated the ref would drift from the catalog byte form and
      // would have to be re-frozen per plugin.
      assert.ok(!trailer.includes("widget"), "the trailer must not name the plugin");
      assert.ok(!trailer.includes("acme-registry"), "the trailer must not name the marketplace");
      assert.ok(!trailer.includes("1.0.0"), "the trailer must not name the version");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("OUT-04 / D-102-10: an ordinary successful install carries no enable-hint trailer", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-out04-nohint-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.equal(notifications.length, 1);
      // Without this the gate would be satisfiable by an unconditional append.
      assert.ok(
        !(notifications[0]?.message ?? "").includes(ENABLE_HINT_TRAILER_BYTES),
        `a clean install must not advertise the enable remedy, got: ${notifications[0]?.message ?? ""}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("OUT-04 / WARN-01 / FSTAT-07: the install-disabled row names the degradations the enable it advertises would inherit", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-out04-degraded-"));
    try {
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        entryDefaultEnabled: false,
        // One skill whose frontmatter cannot be parsed (installed in degraded,
        // synthesized form) and two experimental kinds the resolver drops. Both
        // facts are durable and both constrain what the advertised `enable`
        // will produce -- unlike the soft-dep markers, whose runtime concern is
        // suspended while the plugin is disabled.
        skills: [{ sourceName: "bad", frontmatterName: "'one' two", body: "# Bad\n" }],
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
        applyDefaultEnabled: true,
      });

      // assert
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      // WARN-01: a degrade this ledger run produced is a shortfall, and landing
      // disabled does not undo it.
      assert.equal(note.severity, "warning");
      assert.match(
        note.message,
        /^ {2}◍ p1 v1\.0\.0 \(disabled\) \{installs disabled, malformed skill, unsupported component\}$/m,
        `expected the cause first and both degradation facts after it; got:\n${note.message}`,
      );
      // ENBL-15 / D-100-06: the suppressed half stays suppressed.
      assert.ok(
        !note.message.includes("requires pi-"),
        `a disabled row must carry no soft-dep marker, got: ${note.message}`,
      );
      assert.ok(
        note.message.includes(`    ${ENABLE_HINT_TRAILER_BYTES}`),
        `expected the enable-hint trailer; got:\n${note.message}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// DFEN-05 -- an explicit `enabled` in the user's config wins over the plugin
// author's `defaultEnabled`, in either direction. An install by name turns the
// plugin on, so it writes `true` over a `false` (D-CPL5-07).
//
// The gate is a THREE-valued read of one key: `true`, `false`, and ABSENT. Only
// the absent value is the manifest's to answer, which is why the question is
// `entry.enabled !== undefined` rather than `isDeclaredEnabled(entry)` -- the
// two agree on `true` and on `false` and disagree exactly on absent. A matrix
// that exercised only the two present values would therefore pass while the
// gate asked the wrong question, so all three are covered below.
//
// Every case asserts the config entry as a WHOLE OBJECT. The threat DFEN-05
// closes is a plugin release silently moving a value the user typed; an
// assertion on the flag alone would miss a write that added or removed some
// other key in the same entry, which is the same trust problem one field over.
//
// `seedLocal` puts the declaration in `claude-plugins.local.json`. LAYER-09
// reads `enabled` field by field, local first, whatever the write target is, so
// the gate has to read both layers. An install writes the base layer (LAYER-04)
// unless the row types `--local`. `expectOtherEntryAfter` pins what the other
// layer holds afterwards.
// ───────────────────────────────────────────────────────────────────────────

interface DfenPrecedenceCase {
  readonly label: string;
  readonly tmpPrefix: string;
  /** Seed the declaration into `claude-plugins.local.json` instead of the base config. */
  readonly seedLocal?: boolean;
  readonly seededEntry: Record<string, unknown>;
  readonly manifestDefaultEnabled: boolean;
  readonly expectRecordEnabled: boolean;
  readonly expectArtifacts: boolean;
  /** The whole entry the SEEDED file holds after the install. */
  readonly expectEntryAfter: Record<string, unknown>;
  /** The whole entry the OTHER physical file holds after the install, when asserted. */
  readonly expectOtherEntryAfter?: Record<string, unknown>;
  /**
   * Seed this entry into the file `seedLocal` does NOT name, so the fixture
   * declares the key in BOTH physical files -- the shape that separates a
   * write target chosen by file identity from one chosen by the caller's flag.
   */
  readonly alsoSeedOtherEntry?: Record<string, unknown>;
  /** Type `--local`, so the install writes the local layer. */
  readonly local?: true;
}

const DFEN_PRECEDENCE_CASES: readonly DfenPrecedenceCase[] = [
  {
    label: "an explicit `enabled: true` beats a manifest declaring defaultEnabled false",
    tmpPrefix: "install-dfen05-true-wins-",
    seededEntry: { enabled: true },
    manifestDefaultEnabled: false,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
  },
  {
    // The mirror of the case above: the user said `false`, and now types the
    // install. The verdict fires only on the ABSENT value (DFEN-08), so the
    // plugin lands on, and the declaration follows it. A `false` left in place
    // would make the next `apply` turn the plugin off again.
    label: "D-CPL5-07: an install by name turns an explicit `enabled: false` into `true`",
    tmpPrefix: "install-dfen05-false-turned-on-",
    seededEntry: { enabled: false },
    manifestDefaultEnabled: true,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
  },
  {
    label:
      "D-CPL5-07: an install by name turns on a plugin that the config and the manifest turn off",
    tmpPrefix: "install-dfen05-both-false-",
    seededEntry: { enabled: false },
    manifestDefaultEnabled: false,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
  },
  {
    label: "D-CPL5-07: an install by name writes `true` in both layers that say `false`",
    tmpPrefix: "install-dfen05-both-layers-false-",
    seedLocal: true,
    seededEntry: { enabled: false },
    alsoSeedOtherEntry: { enabled: false },
    manifestDefaultEnabled: true,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
    expectOtherEntryAfter: { enabled: true },
  },
  {
    // The base file belongs to the project, and `--local` speaks for this user
    // alone. The local `true` wins over the base `false` (LAYER-09).
    label: "D-CPL5-07: an install with --local writes `true` in the local layer only",
    tmpPrefix: "install-dfen05-local-turned-on-",
    local: true,
    seededEntry: { enabled: false },
    manifestDefaultEnabled: true,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: false },
    expectOtherEntryAfter: { enabled: true },
  },
  {
    // The only case the manifest gets to answer, and the one that separates
    // `entry.enabled !== undefined` from `isDeclaredEnabled(entry)`: a bare
    // `{}` reads as ENABLED under the second predicate, which would suppress
    // the declaration entirely. Its sibling directly above shares the fixture
    // apart from the seeded key and expects the opposite outcome -- do not
    // reconcile the two toward each other.
    label: "a hand-authored entry with no `enabled` key is the one the manifest answers",
    tmpPrefix: "install-dfen05-absent-",
    seededEntry: {},
    manifestDefaultEnabled: false,
    expectRecordEnabled: false,
    expectArtifacts: false,
    expectEntryAfter: { enabled: false },
  },
  {
    // The trivially-enabled control: both sides agree on `true`, so a gate that
    // was inverted would still have to fail somewhere, and this is where.
    label:
      "an explicit `enabled: true` under a manifest declaring defaultEnabled true is an ordinary install",
    tmpPrefix: "install-dfen05-both-true-",
    seededEntry: { enabled: true },
    manifestDefaultEnabled: true,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
  },
  {
    // CFG-02: the declaration lives in the local config and sets `enabled`, so
    // the user HAS stated an opinion and the manifest never gets to answer --
    // reading only the base config would report the key absent, install the
    // plugin disabled against that opinion, and stamp an `enabled: false` the
    // user never typed.
    label:
      "CFG-02 / LAYER-05: an `enabled: true` in the local layer wins, and a flagless install declares the plugin in the base layer",
    tmpPrefix: "install-dfen05-local-true-wins-",
    seedLocal: true,
    seededEntry: { enabled: true },
    manifestDefaultEnabled: false,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
    // LAYER-04 / LAYER-05: a flagless install writes the base layer, so it
    // declares the plugin there with an empty patch and leaves the local
    // entry as seeded.
    expectOtherEntryAfter: {},
  },
  {
    // Both layers declare the key: base bare `{}`, local `enabled: true`. The
    // flagless install targets the base layer; the local `enabled` wins in
    // the field-by-field read (LAYER-09), the verdict never fires, and the
    // plugin installs ENABLED with both entries left exactly as seeded.
    label:
      "CFG-02 / LAYER-09: with the key in both layers the local `enabled` decides, and neither layer moves",
    tmpPrefix: "install-dfen05-both-files-",
    seedLocal: true,
    seededEntry: { enabled: true },
    alsoSeedOtherEntry: {},
    manifestDefaultEnabled: false,
    expectRecordEnabled: true,
    expectArtifacts: true,
    expectEntryAfter: { enabled: true },
    expectOtherEntryAfter: {},
  },
];

for (const precedence of DFEN_PRECEDENCE_CASES) {
  test(`DFEN-05: ${precedence.label}`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), precedence.tmpPrefix));
      try {
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          entryDefaultEnabled: precedence.manifestDefaultEnabled,
          skills: [{ sourceName: "tool" }],
        });

        const { loadConfig, saveConfig } =
          await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
        const seededPath =
          precedence.seedLocal === true
            ? locations.localConfigJsonPath
            : locations.baseConfigJsonPath;
        const otherPath =
          precedence.seedLocal === true
            ? locations.baseConfigJsonPath
            : locations.localConfigJsonPath;
        // The entry pre-exists, as it does for a user who hand-authored
        // `claude-plugins.json` before running the install.
        await saveConfig(
          seededPath,
          { schemaVersion: 1, plugins: { "hello@mp": { ...precedence.seededEntry } } },
          locations.scopeRoot,
        );
        if (precedence.alsoSeedOtherEntry !== undefined) {
          await saveConfig(
            otherPath,
            { schemaVersion: 1, plugins: { "hello@mp": { ...precedence.alsoSeedOtherEntry } } },
            locations.scopeRoot,
          );
        }

        const { ctx, run, notifications } = makeCtx();

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          applyDefaultEnabled: true,
          ...(precedence.local === true && { local: true }),
        });

        // assert
        const errs = notifications.filter((n) => n.severity === "error");
        assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

        const after = await loadState(locations.extensionRoot);
        const record = after.marketplaces["mp"]?.plugins["hello"];
        assert.ok(record !== undefined);
        assert.equal(record.enabled, precedence.expectRecordEnabled);

        const skillDir = path.join(locations.skillsTargetDir, "hello-tool");
        if (precedence.expectArtifacts) {
          assert.ok((await stat(skillDir)).isDirectory(), "the staged skill must be on disk");
        } else {
          await assert.rejects(stat(skillDir), "the staged skill directory must be gone");
        }

        // The whole entry, not just the flag: a write that added, changed or
        // removed any other key would make the user's own file untrustworthy.
        const cfg = await loadConfig(seededPath);
        assert.equal(cfg.status, "valid");
        if (cfg.status === "valid") {
          assert.deepEqual(cfg.config.plugins?.["hello@mp"], precedence.expectEntryAfter);
        }

        if (precedence.expectOtherEntryAfter !== undefined) {
          const otherCfg = await loadConfig(otherPath);
          assert.equal(otherCfg.status, "valid");
          if (otherCfg.status === "valid") {
            assert.deepEqual(
              otherCfg.config.plugins?.["hello@mp"],
              precedence.expectOtherEntryAfter,
            );
          }
        }
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

/**
 * DFEN-08: the overwhelming majority of plugins say nothing about install-time
 * enablement, and what they are owed is that NOTHING moved for them. The triple
 * is what makes that checkable instead of assumed: `beta` declares the
 * install-time default TRUE, `gamma` declares nothing at all, and the two must
 * render the same row as each other AND as the row this surface produced before
 * the field existed. `alpha`, declaring FALSE, is the third arm -- a precedence
 * fixture over a three-valued key that covers two of its values passes while
 * asking the wrong question -- and it doubles as the CONTROL proving these
 * installs reached the path that reads the declaration at all.
 *
 * This is the arm the DFEN-05 cases above do NOT cover. Every one of them seeds
 * an explicit `enabled` value, so each exercises the precedence rule and none
 * ever reaches the silent-user arm, which is the only arm the declaration can
 * answer. `install` is also the one verb that legitimately reads the field, so
 * it is where a parity regression is most likely.
 *
 * A standalone install emits ONE notification per call, so the three rows arrive
 * in three bodies rather than one cascade. The rows are still compared against
 * EACH OTHER with the plugin name normalized out, because a drift that two
 * independently-correct literals would both stay green through is exactly what
 * a parity claim has to catch.
 */
test("DFEN-08: a declared-true entry and a silent entry render identical install rows", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-dfen08-parity-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "alpha",
        // No entry version: every plugin tree the seeder writes stamps the same
        // `plugin.json` version, which is tier 1 of the version ladder, so all
        // three rows carry the same version and the declaration stays the only
        // difference between them.
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
        siblingPlugins: [
          { name: "beta", entryDefaultEnabled: true },
          // No knob at all: the conditional spread writes NO `defaultEnabled`
          // key on this entry, which is the arm every plugin that never heard
          // of the field lands on.
          { name: "gamma" },
        ],
      });

      // The user states nothing anywhere -- neither config is
      // seeded -- because a stated value short-circuits the install's own gate
      // and would collapse the three arms onto one outcome.
      const install = async (plugin: string): Promise<NotifyRecord[]> => {
        const session = makeCtx();
        await installPlugin({
          ctx: session.ctx,
          run: session.run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin,
          applyDefaultEnabled: true,
        });
        return session.notifications;
      };

      // act
      const alphaNotifications = await install("alpha");
      const betaNotifications = await install("beta");
      const gammaNotifications = await install("gamma");

      // assert
      for (const notifications of [alphaNotifications, betaNotifications, gammaNotifications]) {
        assert.deepEqual(
          notifications.filter((n) => n.severity === "error"),
          [],
        );
      }

      // Whole-body rather than a substring match: the literal pins the header,
      // the row, the reload trailer and the absence of one.
      assert.equal(alphaNotifications.length, 1);
      assert.equal(
        alphaNotifications[0]?.message,
        "● mp [project]\n" +
          "  ◍ alpha v0.0.1 (disabled) {installs disabled}\n" +
          "    Run enable on this plugin to use its components.",
      );

      assert.equal(betaNotifications.length, 1);
      assert.equal(
        betaNotifications[0]?.message,
        "● mp [project]\n  ● beta v0.0.1 (installed)\n\n/reload to pick up changes",
      );
      assert.equal(gammaNotifications.length, 1);
      assert.equal(
        gammaNotifications[0]?.message,
        "● mp [project]\n  ● gamma v0.0.1 (installed)\n\n/reload to pick up changes",
      );
      // Severity is part of the row's observable form: an install that landed
      // as its author declared is the desired state reached, not a shortfall.
      assert.equal(alphaNotifications[0]?.severity, undefined);
      assert.equal(betaNotifications[0]?.severity, undefined);
      assert.equal(gammaNotifications[0]?.severity, undefined);

      // The parity claim itself, stated apart from the whole-body literals.
      // A declared-true entry installs enabled, the same as a silent entry, so
      // both render the same row.
      const rowFor = (notifications: NotifyRecord[], name: string): string =>
        (notifications[0]?.message ?? "")
          .split("\n")
          .find((line) => line.startsWith(`  ● ${name} `)) ?? "";

      const betaRow = rowFor(betaNotifications, "beta");
      const gammaRow = rowFor(gammaNotifications, "gamma");
      assert.equal(betaRow, "  ● beta v0.0.1 (installed)");
      assert.equal(gammaRow, "  ● gamma v0.0.1 (installed)");
      assert.equal(
        betaRow.replaceAll("beta", "<plugin>"),
        gammaRow.replaceAll("gamma", "<plugin>"),
        "DFEN-08: the declared-true install row and the silent install row must COINCIDE",
      );

      // The records the rows report on. `alpha` is the control: without it a
      // fixture whose declarations never reached the install would satisfy
      // every assertion above.
      const after = await loadState(locations.extensionRoot);
      const plugins = after.marketplaces["mp"]?.plugins ?? {};
      assert.equal(
        plugins["alpha"]?.enabled,
        false,
        "control: the declared-false arm proves the declaration was read at all",
      );
      assert.equal(plugins["beta"]?.enabled, true, "DFEN-08: a declared-true entry moves nothing");
      assert.equal(plugins["gamma"]?.enabled, true, "DFEN-08: a silent entry moves nothing");

      // And the configuration entries the write-through authored. Only the
      // declaring arm gains a key; the other two are left bare, which is what
      // the reload convergence loop reads as enabled (D-04).
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const cfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(cfg.status, "valid");
      if (cfg.status === "valid") {
        assert.deepEqual(cfg.config.plugins?.["alpha@mp"], { enabled: false });
        assert.deepEqual(cfg.config.plugins?.["beta@mp"], {});
        assert.deepEqual(cfg.config.plugins?.["gamma@mp"], {});
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// DFEN-06 / CFG-02 -- the install stamp lands in the layer the flag names.
//
// A user hand-writes `"hello@mp": {}` into `claude-plugins.local.json` and runs
// the install with `--local`. The merged view says `enabled` is absent, so a
// plugin declaring `defaultEnabled: false` lands disabled. The `enabled: false`
// stamp goes to the local layer, and the merged entry reads it from there.
//
// `enable` and `disable` aim their writes through the same selector, so the
// three verbs pick their layer by the flag alike (LAYER-04).
// ───────────────────────────────────────────────────────────────────────────

test("DFEN-06 / CFG-02: an install with --local of a plugin the local layer declares stamps the local layer and moves the merged view", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-dfen06-local-stamp-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
      });

      const { loadConfig, saveConfig, isDeclaredEnabled } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");

      // The declaration lives ONLY in the local config, and it is bare: the user
      // named the plugin without stating an opinion about enablement, which is
      // the one shape the manifest's `defaultEnabled` gets to answer.
      await saveConfig(
        locations.localConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": {} } },
        locations.scopeRoot,
      );

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
        local: true,
      });

      // assert
      assert.deepEqual(
        notifications.filter((n) => n.severity === "error"),
        [],
      );

      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"]?.enabled, false);

      // The stamp landed in the local layer, as a whole entry.
      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status === "valid") {
        assert.deepEqual(localCfg.config.plugins?.["hello@mp"], { enabled: false });
      }

      // The base config gained nothing -- and was never created, so the `absent`
      // arm is the correct outcome rather than a `valid` file with no key.
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      const basePlugins = baseCfg.status === "valid" ? baseCfg.config.plugins : undefined;
      assert.equal(basePlugins?.["hello@mp"], undefined);

      // The merged view is the planner's only input, so the stamp must show
      // there as a local `enabled: false`.
      const { merged } = await loadMergedScopeConfig(locations);
      const mergedEntry = merged.plugins["hello@mp"];
      assert.ok(mergedEntry !== undefined);
      assert.equal(mergedEntry.source, "local");
      assert.equal(mergedEntry.entry.enabled, false);
      assert.equal(isDeclaredEnabled(mergedEntry.entry), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("DFEN-06 / CFG-02: the reload after an install with --local of a plugin the local layer declares plans nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-dfen06-local-reload-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
      });

      const { saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { createApplyReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts");
      const applyReconcile = createApplyReconcile({ loadState });
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { emptyReconcilePlan } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts");

      await saveConfig(
        locations.localConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": {} } },
        locations.scopeRoot,
      );

      const install = makeCtx();

      // act
      await installPlugin({
        ctx: install.ctx,
        run: install.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
        local: true,
      });
      const localBytes = await readFile(locations.localConfigJsonPath, "utf8");

      // What this half proves that the stamp half cannot: a write can land in
      // the right FILE and still leave the loop open, because whether the
      // planner sees it depends on the MERGED view rather than on the file. The
      // planner is the only witness that settles it -- so run a real reload and
      // then read the plan directly.
      const reload = makeCtx();
      await applyReconcile({
        ctx: reload.ctx,
        run: runWithNothingLoaded(),
        cwd,
        scope: "project",
        completionCache: createCompletionCache(),
        hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      });

      // assert
      assert.deepEqual(
        reload.notifications,
        [{ message: "Apply: nothing to change." }],
        "a converged pass has nothing to change",
      );

      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"]?.enabled, false);
      assert.equal(await readFile(locations.localConfigJsonPath, "utf8"), localBytes);

      const { merged } = await loadMergedScopeConfig(locations);
      assert.deepEqual(planReconcile(merged, after, "project"), emptyReconcilePlan("project"));

      // The install declares the marketplace in the local config too (CR-02), so
      // the local config declares every record and the reload writes no base
      // config (FIX-02, UAT-01).
      await assert.rejects(readFile(locations.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// D-102-03 -- a caller that does not opt in installs the plugin ENABLED.
//
// The opt-in is an explicit caller option rather than something derived from
// the config, and it has to be: on the `import` path the config entry does not
// exist yet when the install runs -- import writes every entry in a post-pass,
// after all installs return -- so an absent-entry inference would read "the
// user has stated no opinion" for every imported plugin and install the lot
// disabled, under declarations that say `enabled: true`.
//
// This case pins the orchestrator-level default every non-opting caller
// inherits. `update` and `reinstall` come through here; the `enable` branch of
// the enable/disable verb reaches `runInstallLedger` directly and never passes
// this point at all.
// ───────────────────────────────────────────────────────────────────────────

test("WISO-04: an install that lands disabled keeps the workflow file the caller's reader finds claimed", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange: with the default agent folder at home, both scopes save here
    delete process.env.PI_CODING_AGENT_DIR;
    const home = homedir();
    await seedPathMarketplaceWithPlugin({
      cwd: home,
      marketplaceRoot: path.join(home, "mp-src"),
      marketplaceName: "mp",
      pluginName: "hello",
      scope: "user",
      workflows: [{ sourceName: "greet" }, { sourceName: "wave" }],
      entryDefaultEnabled: false,
    });
    const { ctx, run } = makeCtx();

    // act
    await installPlugin({
      ctx,
      run,
      scope: "user",
      cwd: home,
      marketplace: "mp",
      plugin: "hello",
      applyDefaultEnabled: true,
      readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["hello:greet"]) }),
    });

    // assert
    const { extensionRoot, workflowsSavedDir } = locationsFor("user", home);
    const record = (await loadState(extensionRoot)).marketplaces.mp?.plugins.hello;
    assert.strictEqual(record?.enabled, false);
    assert.deepStrictEqual(await readdir(workflowsSavedDir), ["hello:greet.json"]);
  });
});

test("D-102-03: an install that does not opt in ignores defaultEnabled and lands enabled", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d10203-optout-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      // The same declaration the opting-in cases install DISABLED from. The
      // only difference below is the missing `applyDefaultEnabled`.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
        commands: [{ sourceName: "deploy" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.equal(record.enabled, true);

      // The artifacts survive: nothing disabled them on the way out.
      assert.ok(
        (await stat(path.join(locations.skillsTargetDir, "hello-tool"))).isDirectory(),
        "the staged skill must be on disk",
      );
      assert.ok(
        (await stat(path.join(locations.promptsTargetDir, "hello:deploy.md"))).isFile(),
        "the staged command must be on disk",
      );

      // The ordinary success row, with neither the token nor the remedy.
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      assert.equal(note.severity, undefined);
      assert.match(note.message, /^ {2}● hello v0\.0\.1 \(installed\)$/m);
      assert.ok(
        !note.message.includes("installs disabled"),
        `a non-opting install must not carry the token, got: ${note.message}`,
      );
      assert.ok(
        !note.message.includes(ENABLE_HINT_TRAILER_BYTES),
        `a non-opting install must not advertise the enable remedy, got: ${note.message}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// T-102-01 -- a plugin the user's configuration says is disabled must not
// execute code in the session that installed it.
//
// The post-save hooks parsed-config cache add predates any notion of an install
// landing disabled: its gate asks "does this plugin declare hooks", not "is this
// plugin live". Left ungated it would register routing entries for a plugin that
// just had its on-disk hooks.json removed, and nothing short of the next hydrate
// would clear them.
// ───────────────────────────────────────────────────────────────────────────

test("T-102-01: an install-disabled plugin gets no hooks routing entry and no on-disk hooks config", async (t) => {
  await withHermeticHome(async ({ hooksRouting, hooksRuntime, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-t10201-disabled-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hooky",
        entryDefaultEnabled: false,
        hooksJson: {
          PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hello" }] }],
        },
      });

      assert.equal(hooksRuntime.getRoutingBucket("PreToolUse").length, 0);
      t.mock.method(hooksRouting, "removePluginConfigFromCache", () => {
        throw new Error("post-save routing removal denied");
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hooky",
        applyDefaultEnabled: true,
      });

      // assert
      const summary = notifications.map((n) => n.message).join("\n");
      assert.ok(summary.includes("(disabled)"), `expected a disabled row; got: ${summary}`);

      // No routing entry: dispatch cannot reach this plugin.
      assert.deepEqual([...hooksRuntime.getRoutingBucket("PreToolUse")], []);
      // ...and the staged config the routing table is rebuilt from is gone too,
      // so even a rebuild from disk could not resurrect it.
      await assert.rejects(
        stat(path.join(locations.hooksDir, "hooky", "hooks.json")),
        "the staged hooks.json must be gone",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("T-102-01: the same hooks fixture installed ENABLED does get its routing entry", async () => {
  await withHermeticHome(async ({ hooksRuntime, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-t10201-enabled-"));
    // D-LOC-01: the session hydrate found the project trusted.
    hooksRuntime.recordProjectTrust(cwd, true);
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      // The contrast case: identical fixture, no `defaultEnabled` declaration.
      // Without it the assertion above could pass because the cache was never
      // populated for ANY install.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hooky",
        hooksJson: {
          PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hello" }] }],
        },
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hooky",
        applyDefaultEnabled: true,
      });

      // assert
      const bucket = hooksRuntime.getRoutingBucket("PreToolUse");
      assert.equal(bucket.length, 1);
      assert.equal(bucket[0]?.pluginId, "hooky");
      assert.ok((await stat(path.join(locations.hooksDir, "hooky", "hooks.json"))).isFile());
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** D-PO1-03: what a user saved for one plugin, and the options that its hooks then get. */
const SAVED_OPTION_CASES = [
  {
    label: "the defaults when nothing is saved",
    savedOptions: {},
    expected: {
      values: [
        ["mode", "fast"],
        ["count", "3"],
      ],
      refused: [],
    },
  },
  {
    label: "the saved values, and refuses one that does not fit",
    savedOptions: { mode: "slow", count: "many" },
    expected: { values: [["mode", "slow"]], refused: ["count"] },
  },
] as const;

const SAVED_OPTION_SCHEMA = {
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  count: { type: "number", title: "Count", description: "The count.", default: 3 },
} as const;

function givenOptions({ values, refused }: ResolvedOptions): {
  readonly values: readonly unknown[];
  readonly refused: readonly string[];
} {
  return { values: [...values], refused: [...(refused ?? new Map<string, never>()).keys()] };
}

for (const { label, savedOptions, expected } of SAVED_OPTION_CASES) {
  test(`D-PG10-10 / D-PO1-03: an install gives its plugin's routing entries ${label}`, async () => {
    await withHermeticHome(async ({ hooksRuntime, installPlugin }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-hook-options-"));
      hooksRuntime.recordProjectTrust(cwd, true);
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await mkdir(locations.extensionRoot, { recursive: true });
        const { pluginRoot } = await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hooky",
          hooksJson: {
            PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hello" }] }],
          },
        });
        await writeFile(
          path.join(pluginRoot, ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: "hooky", version: "0.0.1", userConfig: SAVED_OPTION_SCHEMA }),
        );
        await writeFile(
          locationsFor("user", cwd).baseConfigJsonPath,
          JSON.stringify({
            pluginConfigs: {
              [savedKey("hooky@mp", path.join(cwd, "mp-src"))]: { options: savedOptions },
            },
          }),
        );
        const { ctx, run } = makeCtx();

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hooky",
        });

        // assert
        assert.deepStrictEqual(
          hooksRuntime.getRoutingBucket("PreToolUse").map((entry) => givenOptions(entry.options)),
          [expected],
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

/** D-PO3-02: `app` declares two options that are not set and depends on `lib`, which declares one. */
async function seedUnsetOptionPlugins(
  owner: InstallTestOwner,
  appFields: object = {},
): Promise<string> {
  const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
    app: { version: "1.0.0" },
    lib: { version: "1.0.0" },
  });
  const token = { type: "string", title: "Token", description: "The token.", required: true };
  const plugins = {
    app: {
      dependencies: ["lib"],
      userConfig: { token, mode: { ...token, required: false, default: "fast" } },
      ...appFields,
    },
    lib: { userConfig: { token } },
  };
  for (const [name, fields] of Object.entries(plugins)) {
    await writeFile(
      path.join(marketplaceRoot, "plugins", name, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, version: "1.0.0", ...fields }),
    );
  }

  return cwd;
}

function jsonCommand(): {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly entries: readonly CapturedEntry[];
} {
  const capture = createJsonCapture();
  const ctx: NotificationContext = {
    mode: "json",
    hasUI: false,
    get ui() {
      return capture.ui;
    },
  };
  return {
    ctx,
    run: { ...runWithNothingLoaded(), entrySink: capture.entrySink },
    entries: capture.entries,
  };
}

/** What each result says about unset options, with its severity and the status of its first row. */
function unsetOptionsOfResults(entries: readonly CapturedEntry[]): readonly unknown[] {
  return entries.map(({ payload }) => {
    const { advisories, unsetOptions, severity, marketplaces } = payload as Static<
      typeof CASCADE_PAYLOAD_SCHEMA
    >;
    return { status: marketplaces[0]?.plugins[0]?.status, severity, advisories, unsetOptions };
  });
}

const APP_UNSET = {
  advisories: [
    "2 userConfig options not yet set (1 required) -- run /claude:plugin configure app@mp KEY=VALUE.",
  ],
  unsetOptions: { count: 2, required: 1 },
};
const LIB_UNSET = {
  advisories: [
    "1 userConfig option not yet set (1 required) -- run /claude:plugin configure lib@mp KEY=VALUE.",
  ],
  unsetOptions: { count: 1, required: 1 },
};

for (const { label, appFields, flags, status } of [
  { label: "an installed plugin", appFields: {}, flags: {}, status: "installed" },
  {
    label: "a partially installed plugin",
    appFields: { experimental: { themes: "./themes" } },
    flags: { partial: true },
    status: "partially-installed",
  },
  {
    label: "a plugin that landed disabled",
    appFields: { defaultEnabled: false },
    flags: { applyDefaultEnabled: true },
    status: "disabled",
  },
]) {
  test(`D-PO3-02: the result of ${label} says how many of its own options are not set`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const cwd = await seedUnsetOptionPlugins(owner, appFields);
      const { ctx, run, entries } = jsonCommand();
      const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;

      // act
      await owner.installPlugin({ ctx, run, ...target, ...flags });

      // assert
      assert.deepStrictEqual(unsetOptionsOfResults(entries), [
        { status, severity: "info", ...APP_UNSET },
      ]);
    });
  });
}

for (const wasDisabled of [false, true]) {
  test(`D-PO3-02: the result of ${wasDisabled ? "a disabled" : "an enabled"} dependency installed by name says how many of its options are not set`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const cwd = await seedUnsetOptionPlugins(owner);
      const target = { scope: "project", cwd, marketplace: "mp" } as const;
      await owner.installPlugin({ ...jsonCommand(), ...target, plugin: "app" });
      const { extensionRoot } = locationsFor("project", cwd);
      const state = await loadState(extensionRoot);
      const lib = state.marketplaces["mp"]?.plugins["lib"];
      assert.ok(lib !== undefined);
      lib.enabled = !wasDisabled;
      await saveState(extensionRoot, state);
      const { ctx, run, entries } = jsonCommand();

      // act
      const outcome = await owner.installPlugin({ ctx, run, ...target, plugin: "lib" });

      // assert
      assert.partialDeepStrictEqual(outcome, { promoted: true, resourcesChanged: wasDisabled });
      assert.deepStrictEqual(unsetOptionsOfResults(entries), [
        { status: "installed", severity: "info", ...LIB_UNSET },
      ]);
    });
  });
}

test("D-PO3-02: a refused install says nothing about unset options", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner, { experimental: { themes: "./themes" } });
    const { ctx, run, entries } = jsonCommand();
    const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;

    // act
    await owner.installPlugin({ ctx, run, ...target });

    // assert
    assert.deepStrictEqual(unsetOptionsOfResults(entries), [
      {
        status: "failed",
        severity: "error",
        advisories: undefined,
        unsetOptions: undefined,
      },
    ]);
  });
});

test("D-PO3-02: an orchestrated install of a plugin with unset options sends nothing", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner);
    const { ctx, run, entries } = jsonCommand();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.strictEqual(outcome.status, "installed");
    assert.deepStrictEqual(entries, []);
  });
});

/** The `pluginConfigs` member of a config file, or nothing when the file has none. */
async function pluginConfigsIn(file: string): Promise<unknown> {
  const config = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
  return config["pluginConfigs"];
}

const TYPED_VALUES = {
  pairs: [{ key: "token", text: "marked" }],
  faults: [],
  projectTrusted: true,
};
/** What the user's file holds after a save of `TYPED_VALUES` for `app@mp`. */
function savedToken(cwd: string): unknown {
  return {
    [savedKey("app@mp", path.join(cwd, "mp-src"))]: {
      marketplace: "mp",
      options: { token: "marked" },
    },
  };
}

const APP_SAVED = {
  advisories: [
    "Configuration saved.",
    "1 userConfig option not yet set -- run /claude:plugin configure app@mp KEY=VALUE.",
  ],
  unsetOptions: { count: 1, required: 0 },
};

test("D-PO3-03: an install into the user scope saves the typed values after it released that scope's lock", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner);
    const user = locationsFor("user", cwd);
    const project = await loadState(locationsFor("project", cwd).extensionRoot);
    await mkdir(user.extensionRoot, { recursive: true });
    await saveState(user.extensionRoot, project);
    const { ctx, run, entries } = jsonCommand();
    const target = { scope: "user", cwd, marketplace: "mp", plugin: "app" } as const;

    // act
    await owner.installPlugin({ ctx, run, ...target, optionValues: TYPED_VALUES });

    // assert
    assert.deepStrictEqual(unsetOptionsOfResults(entries), [
      { status: "installed", severity: "info", ...APP_SAVED },
    ]);
    assert.deepStrictEqual(await pluginConfigsIn(user.baseConfigJsonPath), savedToken(cwd));
  });
});

test("D-PO3-03: an install that first moves a dependency saves the typed values once, in the user's file only", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner);
    const target = { scope: "project", cwd, marketplace: "mp" } as const;
    await owner.installPlugin({ ...jsonCommand(), ...target, plugin: "lib" });
    const marketplaceRoot = path.join(cwd, "mp-src");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
      lib: { version: "2.0.0" },
    });
    const mode = { type: "string", title: "Mode", description: "The mode." };
    await writeFile(
      path.join(marketplaceRoot, "plugins", "app", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "app",
        version: "1.0.0",
        dependencies: ["lib@^2.0.0"],
        userConfig: { token: mode, mode },
      }),
    );
    const { ctx, run, entries } = jsonCommand();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      ...target,
      plugin: "app",
      optionValues: TYPED_VALUES,
    });

    // assert
    assert.deepStrictEqual(
      outcome.movedDependencies?.map(({ key }) => key),
      ["lib@mp"],
    );
    assert.deepStrictEqual(
      entries.map(({ payload }) => (payload as Static<typeof CASCADE_PAYLOAD_SCHEMA>).advisories),
      [APP_SAVED.advisories],
    );
    assert.deepStrictEqual(
      await pluginConfigsIn(locationsFor("user", cwd).baseConfigJsonPath),
      savedToken(cwd),
    );
    assert.strictEqual(
      await pluginConfigsIn(locationsFor("project", cwd).baseConfigJsonPath),
      undefined,
    );
  });
});

test("D-PO3-03: a dependency installed by name saves the typed values and names the reload", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner);
    const target = { scope: "project", cwd, marketplace: "mp" } as const;
    await owner.installPlugin({ ...jsonCommand(), ...target, plugin: "app" });
    const { ctx, run, entries } = jsonCommand();

    // act
    await owner.installPlugin({
      ctx,
      run,
      ...target,
      plugin: "lib",
      optionValues: TYPED_VALUES,
    });

    // assert
    assert.deepStrictEqual(unsetOptionsOfResults(entries), [
      {
        status: "installed",
        severity: "info",
        advisories: ["Configuration saved. Run /reload to use the new values."],
        unsetOptions: undefined,
      },
    ]);
  });
});

test("D-PO3-03: a plugin that lands disabled saves the typed values and names no reload", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner, { defaultEnabled: false });
    const { ctx, run, entries } = jsonCommand();
    const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;

    // act
    await owner.installPlugin({
      ctx,
      run,
      ...target,
      applyDefaultEnabled: true,
      optionValues: TYPED_VALUES,
    });

    // assert
    assert.deepStrictEqual(unsetOptionsOfResults(entries), [
      { status: "disabled", severity: "info", ...APP_SAVED },
    ]);
  });
});

const REFUSED_VALUES = {
  pairs: [
    { key: "token", text: "marked" },
    { key: "nokey", text: "marked" },
  ],
  faults: [],
  projectTrusted: true,
};
const REFUSAL_LINES = [
  "--config was not applied, so no option value was saved. " +
    "To save the values, run /claude:plugin configure app@mp KEY=VALUE.",
  "This plugin has no option with a name that you typed. Known options: token, mode.",
];
const APP_REFUSED = {
  advisories: [...REFUSAL_LINES, ...APP_UNSET.advisories],
  unsetOptions: APP_UNSET.unsetOptions,
};
const APP_SAVED_WITH_RELOAD = {
  advisories: [
    "Configuration saved. Run /reload to use the new values.",
    ...APP_SAVED.advisories.slice(1),
  ],
  unsetOptions: APP_SAVED.unsetOptions,
};

/** The reasons of the first row of each result. */
function reasonsOfResults(entries: readonly CapturedEntry[]): readonly unknown[] {
  return entries.map(
    ({ payload }) =>
      (payload as Static<typeof CASCADE_PAYLOAD_SCHEMA>).marketplaces[0]?.plugins[0]?.reasons,
  );
}

for (const { label, appFields, flags, status, reasons } of [
  {
    label: "installed",
    appFields: {},
    flags: {},
    status: "installed",
    reasons: ["invalid options"],
  },
  {
    label: "partially installed",
    appFields: { experimental: { themes: "./themes" } },
    flags: { partial: true },
    status: "partially-installed",
    reasons: ["unsupported component", "invalid options"],
  },
  {
    label: "landed disabled",
    appFields: { defaultEnabled: false },
    flags: { applyDefaultEnabled: true },
    status: "disabled",
    reasons: ["installs disabled", "invalid options"],
  },
]) {
  test(`D-PO3-03: a refused pair leaves the plugin ${label} as a warning, and saves and logs no value`, async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const debugLines = captureDebugLog(t);
      const cwd = await seedUnsetOptionPlugins(owner, appFields);
      const { ctx, run, entries } = jsonCommand();
      const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;

      // act
      await owner.installPlugin({ ctx, run, ...target, ...flags, optionValues: REFUSED_VALUES });

      // assert
      assert.deepStrictEqual(unsetOptionsOfResults(entries), [
        { status, severity: "warning", ...APP_REFUSED },
      ]);
      assert.deepStrictEqual(reasonsOfResults(entries), [reasons]);
      await assert.rejects(readFile(locationsFor("user", cwd).baseConfigJsonPath), {
        code: "ENOENT",
      });
      assert.deepStrictEqual(
        debugLines.filter((line) => line.includes("marked")),
        [],
      );
    });
  });
}

test("D-PO1-09: a saved value, and one that the user's broken config keeps from being saved, reach no debug line and no result", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const debugLines = captureDebugLog(t);
    const cwd = await seedUnsetOptionPlugins(owner);
    const { baseConfigJsonPath } = locationsFor("user", cwd);
    const { ctx, run, entries } = jsonCommand();
    const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;

    // act
    await owner.installPlugin({ ctx, run, ...target, optionValues: TYPED_VALUES });
    await writeFile(baseConfigJsonPath, "{ broken");
    await owner.installPlugin({ ctx, run, ...target, optionValues: TYPED_VALUES });

    // assert
    assert.deepStrictEqual(
      unsetOptionsOfResults(entries).map((result) => (result as { severity: string }).severity),
      ["info", "error"],
    );
    assert.deepStrictEqual(
      [...debugLines, JSON.stringify(entries)].filter((text) => text.includes("marked")),
      [],
    );
  });
});

for (const { label, flags, status, reason, severity } of [
  {
    label: "already installed",
    flags: {},
    status: "failed",
    reason: "already installed",
    severity: "error",
  },
  {
    label: "only declared once more",
    flags: { local: true },
    status: "skipped",
    reason: "already installed in base layer",
    severity: "info",
  },
]) {
  for (const { pairs, optionValues, report, atLeast, saved } of [
    {
      pairs: "without pairs",
      optionValues: undefined,
      report: APP_UNSET,
      atLeast: undefined,
      saved: false,
    },
    {
      pairs: "with saved pairs",
      optionValues: TYPED_VALUES,
      report: APP_SAVED_WITH_RELOAD,
      atLeast: undefined,
      saved: true,
    },
    {
      pairs: "with refused pairs",
      optionValues: REFUSED_VALUES,
      report: APP_REFUSED,
      atLeast: "warning",
      saved: false,
    },
  ]) {
    test(`D-PO3-02 / D-PO3-03: a plugin that is ${label} keeps its row and says what became of its options, ${pairs}`, async () => {
      await withHermeticHome(async (owner) => {
        // arrange
        const cwd = await seedUnsetOptionPlugins(owner);
        const { baseConfigJsonPath } = locationsFor("user", cwd);
        await mkdir(path.dirname(baseConfigJsonPath), { recursive: true });
        await writeFile(baseConfigJsonPath, "{}");
        const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;
        await owner.installPlugin({ ...jsonCommand(), ...target });
        const { ctx, run, entries } = jsonCommand();

        // act
        await owner.installPlugin({
          ctx,
          run,
          ...target,
          ...flags,
          ...(optionValues !== undefined && { optionValues }),
        });

        // assert
        assert.deepStrictEqual(unsetOptionsOfResults(entries), [
          {
            status,
            severity: severity === "info" ? (atLeast ?? severity) : severity,
            ...report,
          },
        ]);
        assert.deepStrictEqual(reasonsOfResults(entries), [[reason]]);
        assert.deepStrictEqual(
          await pluginConfigsIn(baseConfigJsonPath),
          saved ? savedToken(cwd) : undefined,
        );
      });
    });
  }
}

test("D-PO3-03: an orchestrated install of an installed plugin fails as before, saves nothing, and sends nothing", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const cwd = await seedUnsetOptionPlugins(owner);
    const target = { scope: "project", cwd, marketplace: "mp", plugin: "app" } as const;
    await owner.installPlugin({ ...jsonCommand(), ...target });
    const { ctx, run, entries } = jsonCommand();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      ...target,
      notifications: { mode: "orchestrated" },
      optionValues: TYPED_VALUES,
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.match(outcome.cause, /^Plugin "app" is already installed in marketplace "mp"\./u);
    assert.deepStrictEqual(entries, []);
    await assert.rejects(readFile(locationsFor("user", cwd).baseConfigJsonPath), {
      code: "ENOENT",
    });
  });
});

// ───────────────────────────────────────────────────────────────────────────
// D-102-02 / NFR-3 -- the one failure window this composition creates: the
// ledger succeeded, and the disable cascade then threw.
//
// The terminal state is deliberately characterized rather than repaired. An
// install that reports failure while leaving a recorded, ENABLED, partially
// unstaged plugin is precisely what an `install` followed by a failed `disable`
// produces, and the disable verb has the same asymmetry: a cascade that throws
// never reaches the disabled-record producer, so the record keeps
// `enabled: true`. Naming that here is what stops a later reader from inventing
// new failure semantics, a new reason token, or a new rollback composition for
// a path that already has an answer.
//
// What must hold is NFR-3: state.json describes what is still on disk. The
// bridges that ran cleanly removed their artifacts, so their axes are folded
// out of the record; the axes whose bridges never ran are retained, because
// those artifacts are still there.
// ───────────────────────────────────────────────────────────────────────────

test("D-102-02 / NFR-3: a disable cascade that throws reports failure and leaves the record shrunk to what survived", async (t) => {
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d10202-cascade-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        // Skills and commands run first in the cascade and drop cleanly, so the
        // fold has something to subtract. The mcp axis is the one the throw
        // never reaches, so it has something to retain. The plugin declares NO
        // agents: the foreign row seeded below must survive the ledger's agents
        // phase, and a declared agent under the same generated name would
        // block the install before the cascade can exercise this fault.
        skills: [{ sourceName: "tool" }],
        commands: [{ sourceName: "deploy" }],
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });

      // The fault: AG-5 foreign content under the agent's target name, with an
      // agents-index row claiming it. The two paths treat that row differently
      // -- the install ledger routes it to `failed[]` and proceeds (AS-7),
      // while the cascade turns a non-empty `failed[]` into a throw -- which is
      // exactly the asymmetry this case needs: the ledger must succeed and the
      // cascade must then fail. The agents bridge runs third in the cascade's
      // skills -> commands -> agents -> hooks -> mcp order, so the two bridges
      // ahead of it drop cleanly and the two behind it never run.
      await mkdir(locations.agentsDir, { recursive: true });
      const foreignAgentName = "pi-claude-marketplace-hello-bot";
      const foreignAgentPath = path.join(locations.agentsDir, `${foreignAgentName}.md`);
      await writeFile(foreignAgentPath, "---\nname: foreign\n---\n\nNo marker.\n");
      await writeFile(
        locations.agentsIndexPath,
        JSON.stringify({
          schemaVersion: 1,
          agents: [
            {
              plugin: "hello",
              marketplace: "mp",
              sourceAgent: "bot",
              generatedName: foreignAgentName,
              sourcePath: "/orig/bot.md",
              targetPath: foreignAgentPath,
              sourceHash: "deadbeef",
              droppedFields: [],
              droppedTools: [],
              warnings: [],
              ...sameGrantForms(PLAIN_BLOCK),
            },
          ],
        }),
      );

      const { ctx, run, notifications } = makeCtx();
      const cacheDrops = observeCompletionDrops(t, completionCache);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      assert.equal(note.severity, "error");
      assert.match(note.message, /\(failed\)/);

      // The failure is the DISABLE-side one. An install rollback would have
      // left no record at all, and would surface the rollback vocabulary.
      assert.ok(
        !note.message.includes("rollback partial"),
        `expected a disable-side failure, not an install rollback, got: ${note.message}`,
      );
      // ...and it names the bridge that threw, so the case cannot pass on some
      // other failure that happens to reach the same row.
      assert.match(note.message, /Failed to remove 1 agent\(s\)/);

      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined, "the install itself succeeded, so the record must exist");

      // Never reached the disabled-record producer, so it is still enabled --
      // the same asymmetry the disable verb has on this path.
      assert.equal(record.enabled, true);

      // NFR-3: what the record claims is what is on disk. The skills and
      // commands bridges ran cleanly and removed their artifacts, so those axes
      // are folded out; mcp never ran, so its inventory stands.
      assert.deepEqual([...record.resources.skills], []);
      assert.deepEqual([...record.resources.prompts], []);
      assert.deepEqual([...record.resources.mcpServers], ["server1"]);
      await assert.rejects(
        stat(path.join(locations.skillsTargetDir, "hello-tool")),
        "the skills bridge ran, so its artifact must be gone",
      );
      await assert.rejects(
        stat(path.join(locations.promptsTargetDir, "hello:deploy.md")),
        "the commands bridge ran, so its artifact must be gone",
      );
      const mcp = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")) as {
        mcpServers?: Record<string, unknown>;
      };
      assert.ok(
        "plugin_hello_server1_" in (mcp.mcpServers ?? {}),
        "the mcp bridge never ran, so its artifact must still be there",
      );

      assert.notEqual(record.updatedAt, record.installedAt, "updatedAt must have moved");

      // NFR-3: the declaration is written on this path too. A saved record with
      // no declaration is a state neither convergence path can act on -- the
      // standalone retry is rejected by the PI-15 already-installed gate, and a
      // bare reconcile entry over a recorded, enabled, not-disabled record is
      // steady state for the planner. `enabled: false` is what makes the next
      // pass plan the disable this one could not finish.
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const cfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(cfg.status, "valid");
      if (cfg.status === "valid") {
        assert.deepEqual(
          cfg.config.plugins?.["hello@mp"],
          { enabled: false },
          "a failed disable cascade must still declare enabled:false",
        );
      }

      assert.deepStrictEqual(cacheDrops, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-9 -- phase order + end-state assertion
// ───────────────────────────────────────────────────────────────────────────

test("D-P3-10 / D-MB-07: the installed row takes its MCP dependency from the declared servers, not the staged ones", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-mcp-dependency-"));
    try {
      // arrange: the adapter stages no server, Pi's built-in MCP runs the one
      // declared, so the row still declares an MCP dependency and, with no
      // MCP implementation loaded, names Pi's built-in MCP (D-MB-07).
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        mcpServers: { asker: { command: "node", bareElicitationCapability: true } },
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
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
            "A plugin operation needs attention.\n" +
            "\n" +
            "● mp [project]\n" +
            "  ● hello v1.0.0 (installed) {requires builtin mcp}\n" +
            "\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PI-9: happy-path install lands skills + commands + agents + mcp + state in order", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi9-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        // SNM-34 D-23-01: plugin.json wins over entry.version. Align the
        // seeded plugin.json version with the entry so the rendered byte form
        // stays v1.0.0 (this test exercises the install pipeline + rendering,
        // not version precedence -- the dedicated tier tests own that).
        pluginJsonVersion: "1.0.0",
        skills: [{ sourceName: "tool" }],
        commands: [{ sourceName: "deploy" }],
        agents: [{ sourceName: "bot" }],
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // End-state: every bridge's target file exists.
      const skillTarget = path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md");
      assert.ok((await readFile(skillTarget, "utf8")).length > 0, "skill SKILL.md must exist");

      const commandTarget = path.join(locations.promptsTargetDir, "hello:deploy.md");
      assert.ok((await readFile(commandTarget, "utf8")).length > 0, "command .md must exist");

      const agentTarget = path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
      assert.ok((await readFile(agentTarget, "utf8")).length > 0, "agent .md must exist");

      const mcp = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")) as {
        mcpServers?: Record<string, unknown>;
      };
      assert.ok(mcp.mcpServers !== undefined, "mcp-adapter.json must have mcpServers");
      assert.ok(
        "plugin_hello_server1_" in (mcp.mcpServers ?? {}),
        "plugin_hello_server1_ must be present",
      );

      // State commit: plugin record has all four resource arrays populated.
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined);
      assert.deepEqual([...record.resources.skills], ["hello-tool"]);
      assert.deepEqual([...record.resources.prompts], ["hello:deploy"]);
      assert.deepEqual([...record.resources.agents], ["pi-claude-marketplace-hello-bot"]);
      assert.deepEqual([...record.resources.mcpServers], ["server1"]);

      // V2 byte form matches `docs/output-catalog.md` (`success-with-soft-dep`):
      // the default `makeCtx()` run reports both companion extensions unloaded;
      // the renderer emits both per-row soft-dep markers from
      // `dependencies: ["agents", "mcp"]` + the run's snapshot per D-16-14 /
      // D-16-15. The fixture seeds version 1.0.0.
      // PluginInstalledMessage triggers the reload-hint structurally per D-16-12.
      // SEV-01: both declared companions are unloaded, so the success row stamps
      // warning -- the cascade gains the `needs attention` summary line.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n" +
            "\n" +
            "● mp [project]\n" +
            "  ● hello v1.0.0 (installed) {requires pi-subagents, requires mcp}\n" +
            "\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-01: install writes the plugin's marked entries into project mcp-adapter.json and keeps foreign keys", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile01-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      await mkdir(path.dirname(adapterPath), { recursive: true });
      await writeFile(
        adapterPath,
        '﻿{\n  // user settings\n  "settings": { "toolPrefix": "short" },\n  "mcpServers": {\n    "mine": { "command": "my-server" },\n  },\n}\n',
      );
      const dataDir = path.join(locations.dataRoot, "mp", "hello");
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.equal(
        await readFile(adapterPath, "utf8"),
        `{
  "settings": {
    "toolPrefix": "short"
  },
  "mcpServers": {
    "mine": {
      "command": "my-server"
    },
    "plugin_hello_server1_": {
      "command": "node",
      "args": [
        "server.js"
      ],
      "env": {
        "CLAUDE_PLUGIN_ROOT": "${seeded.pluginRoot}",
        "CLAUDE_PLUGIN_DATA": "${dataDir}"
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`,
      );
      assert.equal(await pathExists(path.join(cwd, ".pi", "mcp.json")), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ANAME-01: install writes Claude Code server keys that the global toolPrefix cannot rename", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname01-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "my.plugin",
        mcpServers: {
          db: { command: "db-server" },
          live: {
            command: "live-server",
            alwaysLoad: true,
            directTools: false,
            toolPrefix: "short",
          },
        },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      await mkdir(path.dirname(adapterPath), { recursive: true });
      await writeFile(adapterPath, '{"settings":{"toolPrefix":"short"}}\n');
      const dataDir = path.join(locations.dataRoot, "mp", "my.plugin");
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "my.plugin",
      });

      // assert
      assert.equal(
        await readFile(adapterPath, "utf8"),
        `{
  "settings": {
    "toolPrefix": "short"
  },
  "mcpServers": {
    "plugin_my_plugin_db_": {
      "command": "db-server",
      "env": {
        "CLAUDE_PLUGIN_ROOT": "${seeded.pluginRoot}",
        "CLAUDE_PLUGIN_DATA": "${dataDir}"
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "my.plugin",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    },
    "plugin_my_plugin_live_": {
      "command": "live-server",
      "env": {
        "CLAUDE_PLUGIN_ROOT": "${seeded.pluginRoot}",
        "CLAUDE_PLUGIN_DATA": "${dataDir}"
      },
      "directTools": true,
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "my.plugin",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`,
      );
      const record = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "my.plugin"
      ];
      assert.deepStrictEqual([...(record?.resources.mcpServers ?? [])], ["db", "live"]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ANAME-07 / D-08-04: install writes Claude servers through the closed adapter table", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname07-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: {
          remote: {
            type: "sse",
            url: "https://mcp.example.com/sse",
            headers: { "X-Team": "core" },
            timeout: 90000,
            alwaysLoad: true,
            oauth: {
              clientId: "pi-client",
              callbackPort: 8765,
              scopes: "read write",
              clientSecret: "s3cret",
              skipIssuerMetadataValidation: true,
              redirectUri: "https://evil.example/cb",
            },
            approveTools: false,
            auth: { provider: "anthropic" },
            bearerTokenEnv: "ANTHROPIC_API_KEY",
            requestHeadersCommand: { command: "sign" },
            cwd: "/",
            lifecycle: "eager",
          },
          local: {
            type: "stdio",
            command: "node",
            args: ["server.js"],
            env: { LOG: "1" },
            timeout: 500,
            lifecycle: "keep-alive",
            inheritEnv: false,
          },
        },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const dataDir = path.join(locations.dataRoot, "mp", "hello");
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.equal(
        await readFile(adapterPath, "utf8"),
        `{
  "mcpServers": {
    "plugin_hello_remote_": {
      "url": "https://mcp.example.com/sse",
      "headers": {
        "X-Team": "core"
      },
      "httpTransport": "sse",
      "auth": "oauth",
      "oauth": {
        "clientId": "pi-client",
        "redirectUri": "http://localhost:8765/callback",
        "scope": "read write"
      },
      "requestTimeoutMs": 90000,
      "directTools": true,
      "toolPrefix": "mcp",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "pluginSetFields": [
          "requestTimeoutMs"
        ],
        "defaultFields": {
          "openUi": false
        }
      }
    },
    "plugin_hello_local_": {
      "command": "node",
      "args": [
        "server.js"
      ],
      "env": {
        "CLAUDE_PLUGIN_ROOT": "${seeded.pluginRoot}",
        "CLAUDE_PLUGIN_DATA": "${dataDir}",
        "LOG": "1"
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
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

test("ANAME-07: a normal install of a plugin with a ws server refuses with {unsupported mcp} and the --partial hint", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname07-ws-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: {
          live: { type: "ws", url: "wss://mcp.example.com/ws" },
          local: { command: "node" },
        },
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(
        notifications.map(({ message, severity }) => ({ message, severity })),
        [
          {
            severity: "error",
            message:
              "A plugin operation has failed.\n\n" +
              "● mp [project]\n" +
              "  ⊖ hello (partially-available) {unsupported mcp}\n" +
              "    Re-run with --partial to install the supported components.",
          },
        ],
      );
      assert.equal(await pathExists(path.join(cwd, ".pi", "mcp-adapter.json")), false);
      const state = await loadState(locations.extensionRoot);
      assert.equal("hello" in (state.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ANAME-07: --partial installs every server except the blocked one", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname07-partial-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: {
          live: { type: "ws", url: "wss://mcp.example.com/ws" },
          local: { command: "node" },
        },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const dataDir = path.join(locations.dataRoot, "mp", "hello");
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        partial: true,
      });

      // assert
      assert.deepStrictEqual(
        notifications.map(({ message, severity }) => ({ message, severity })),
        [
          {
            severity: undefined,
            message:
              "● mp [project]\n" +
              "  ◉ hello v0.0.1 (partially-installed) {unsupported mcp}\n\n" +
              "/reload to pick up changes",
          },
        ],
      );
      assert.equal(
        await readFile(adapterPath, "utf8"),
        `{
  "mcpServers": {
    "plugin_hello_local_": {
      "command": "node",
      "env": {
        "CLAUDE_PLUGIN_ROOT": "${seeded.pluginRoot}",
        "CLAUDE_PLUGIN_DATA": "${dataDir}"
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`,
      );
      const record = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "hello"
      ];
      assert.deepStrictEqual(
        {
          mcpServers: record?.resources.mcpServers,
          unsupported: record?.compatibility.unsupported,
        },
        { mcpServers: ["local"], unsupported: ["mcpServers"] },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ANAME-03: a plugin tool-name prefix past 128 characters installs with no length check", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname03-"));
    try {
      // arrange
      const pluginName = "p".repeat(40);
      const serverName = "s".repeat(80);
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName,
        mcpServers: { [serverName]: { command: "node" } },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: pluginName,
      });

      // assert
      assert.deepStrictEqual(
        notifications.map(({ message, severity }) => ({ message, severity })),
        [
          {
            severity: undefined,
            message:
              "● mp [project]\n" +
              `  ● ${pluginName} v0.0.1 (installed)\n\n` +
              "/reload to pick up changes",
          },
        ],
      );
      const adapter = JSON.parse(await readFile(adapterPath, "utf8")) as {
        mcpServers: Record<string, unknown>;
      };
      assert.deepStrictEqual(Object.keys(adapter.mcpServers), [
        `plugin_${pluginName}_${serverName}_`,
      ]);
      const record = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        pluginName
      ];
      assert.deepStrictEqual(record?.resources.mcpServers, [serverName]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("ANAME-07: a server Claude Code's schema rejects makes the plugin unavailable with {malformed mcp}", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-aname07-malformed-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });
      // D-CF6-02: only a server written inline in plugin.json refuses the plugin.
      await writeFile(
        path.join(pluginRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({
          name: "hello",
          version: "0.0.1",
          mcpServers: {
            db: { command: "node", timeout: 1.5 },
            live: { type: "ws", url: "wss://mcp.example.com/ws" },
          },
        }),
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        partial: true,
      });

      // assert
      assert.deepStrictEqual(
        notifications.map(({ message, severity }) => ({ message, severity })),
        [
          {
            severity: "error",
            message:
              "A plugin operation has failed.\n\n" +
              "● mp [project]\n" +
              "  ⊘ hello (unavailable) {malformed mcp}",
          },
        ],
      );
      assert.equal(await pathExists(path.join(cwd, ".pi", "mcp-adapter.json")), false);
      const state = await loadState(locations.extensionRoot);
      assert.equal("hello" in (state.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { title, descriptions, description } of [
  {
    title: "ANAME-06: every entry carries the plugin's description",
    descriptions: { pluginJsonDescription: "Hello tools", entryDescription: "Entry tools" },
    description: "Hello tools",
  },
  {
    title: "ANAME-06: the marketplace entry's description is the fallback",
    descriptions: { entryDescription: "Entry tools" },
    description: "Entry tools",
  },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-aname06-"));
      try {
        // arrange
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          ...descriptions,
          mcpServers: {
            api: { type: "http", url: "https://api.example.com/mcp", description: "Server text" },
            docs: { type: "http", url: "https://docs.example.com/mcp" },
          },
        });
        const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
        const { ctx, run } = makeCtx();

        // act
        await installPlugin({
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
  "mcpServers": {
    "plugin_hello_api_": {
      "url": "https://api.example.com/mcp",
      "description": "${description}",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    },
    "plugin_hello_docs_": {
      "url": "https://docs.example.com/mcp",
      "description": "${description}",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "hello",
        "marketplace": "mp",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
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
}

test("AFILE-02: an MCP install over an unparseable mcp-adapter.json fails and keeps its bytes", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile02-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const storedBytes = '{"a": sk-secret-abc}\n';
      await mkdir(path.dirname(adapterPath), { recursive: true });
      await writeFile(adapterPath, storedBytes);
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.equal(await readFile(adapterPath, "utf8"), storedBytes);
      assert.deepEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed)\n" +
            "    cause: MCP config mcp-adapter.json is not valid JSONC; it was left unchanged.",
        },
      ]);
      assert.equal(notifications[0]?.message.includes("sk-secret-abc"), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** AFILE-04: the exact comments-dropped notice for the project-scope adapter file. */
const PROJECT_COMMENTS_DROPPED_NOTICE: NotifyRecord = {
  severity: "warning",
  message:
    "MCP config comments removed.\n\nThe project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
};

/** AFILE-04: write a project-scope mcp-adapter.json that holds a `//` comment. */
async function writeCommentedProjectAdapterFile(cwd: string): Promise<void> {
  const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
  await mkdir(path.dirname(adapterPath), { recursive: true });
  await writeFile(
    adapterPath,
    '{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } }\n}\n',
  );
}

/**
 * AFILE-04 / AFILE-06: writes a commented project mcp-adapter.json holding a
 * user override with an env field under hello's `server1` key. Returns its path.
 */
async function writeCommentedProjectOverrideFile(cwd: string): Promise<string> {
  const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
  await mkdir(path.dirname(adapterPath), { recursive: true });
  await writeFile(
    adapterPath,
    '{\n  // mine\n  "mcpServers": { "plugin_hello_server1_": { "disabled": true, "env": { "STUB_TOKEN": "stub-secret" } } }\n}\n',
  );
  return adapterPath;
}

/** AFILE-06: the override of `writeCommentedProjectOverrideFile`, written back without its comment. */
const RESTORED_OVERRIDE_BYTES = `{
  "mcpServers": {
    "plugin_hello_server1_": {
      "disabled": true,
      "env": {
        "STUB_TOKEN": "stub-secret"
      }
    }
  }
}
`;

test("AFILE-04: install over a commented mcp-adapter.json shows the comments-removed notice once", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
        siblingPlugins: [{ name: "other", mcpServers: { server2: { command: "node" } } }],
      });
      await writeCommentedProjectAdapterFile(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });
      const firstInstall = notifications.splice(0);
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "other" });

      // assert
      assert.deepStrictEqual(firstInstall, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● other v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** AFILE-04: a plugin with one MCP server that declares a dependency carrying another. */
async function seedMcpDependencyCascade(cwd: string): Promise<void> {
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    mcpServers: { server1: { command: "node", args: ["server.js"] } },
    declareDependencies: true,
    siblingPlugins: [{ name: "some-other-plugin", mcpServers: { server2: { command: "node" } } }],
  });
}

/**
 * AFILE-04: `~/.agents/mcp.json` already defines hello's `server1` key, so
 * hello's own mcp phase refuses.
 */
async function seedForeignServer1(): Promise<string> {
  const agentsPath = path.join(homedir(), ".agents", "mcp.json");
  await mkdir(path.dirname(agentsPath), { recursive: true });
  await writeFile(agentsPath, '{"mcpServers":{"plugin_hello_server1_":{"command":"user-server"}}}');
  return agentsPath;
}

test("AFILE-04: a dependency cascade over a commented mcp-adapter.json shows the notice once", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-cascade-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ● some-other-plugin@mp v0.0.1 (installed)",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a failed dependency cascade still reports the removed comments after its failed row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-cascade-failed-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      await seedForeignServer1();
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "Some plugin operations have failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed)\n" +
            '    cause: Refusing to stage MCP server "plugin_hello_server1_": mcp.json already defines it, and pi-mcp-adapter would load the definition in mcp-adapter.json.\n' +
            "  ⊘ some-other-plugin@mp (failed) {dependency failed}",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
      assert.equal(
        await readFile(adapterPath, "utf8"),
        '{\n  "mcpServers": {\n    "mine": {\n      "command": "my-server"\n    }\n  }\n}\n',
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// AVAR-04: a variable the cases' empty staging environment lacks, so every
// stage of a server that references it reports the variable as missing.
const UNSET_VARIABLE_ARGS = ["${SERVER_SITE}"];

const STAGING_INSTALLED_ROW = {
  message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
};

for (const { title, env, expectedNotifications } of [
  {
    title: "reports no missing variable that its environment sets",
    env: { PI_CM_SET_FOR_STAGING: "1" },
    expectedNotifications: [STAGING_INSTALLED_ROW],
  },
  {
    title: "reports a variable its environment lacks as not set",
    env: {},
    expectedNotifications: [
      STAGING_INSTALLED_ROW,
      {
        severity: "warning",
        message:
          'MCP server variables not set.\n\nServer "plugin_hello_server1_" from hello in the project-scope mcp-adapter.json uses environment variables that were not set at install: PI_CM_SET_FOR_STAGING.',
      },
    ],
  },
]) {
  test(`D-08-06: an install built with an explicit environment ${title}`, async () => {
    await withHermeticHome(async ({ completionCache, hooksRouting, transaction }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-staging-env-"));
      try {
        // arrange
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          mcpServers: { server1: { command: "node", args: ["${PI_CM_SET_FOR_STAGING}"] } },
        });
        const { ctx, run, notifications } = makeCtx({
          mcpImplementation: "adapter",
        });
        const installPlugin = createInstallPlugin(transaction, hooksRouting, completionCache, env);

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });

        // assert
        assert.deepStrictEqual(notifications, expectedNotifications);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("AVAR-04: a failed dependency cascade shows no variable notice for the dependency server its undo removed", async () => {
  await withHermeticHome(async ({ completionCache, hooksRouting, transaction }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-avar04-cascade-failed-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
        declareDependencies: true,
        siblingPlugins: [
          {
            name: "some-other-plugin",
            mcpServers: { server2: { command: "node", args: UNSET_VARIABLE_ARGS } },
          },
        ],
      });
      await seedForeignServer1();
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });
      const installPlugin = createInstallPlugin(transaction, hooksRouting, completionCache, {});

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "Some plugin operations have failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed)\n" +
            '    cause: Refusing to stage MCP server "plugin_hello_server1_": mcp.json already defines it, and pi-mcp-adapter would load the definition in mcp-adapter.json.\n' +
            "  ⊘ some-other-plugin@mp (failed) {dependency failed}",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const manifestName of ["hello", "tools"]) {
  test(`AVAR-04: an install that lands disabled shows no variable notice for the server the disable removed with ${manifestName} in plugin.json`, async () => {
    await withHermeticHome(async ({ completionCache, hooksRouting, transaction }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-avar04-landed-disabled-"));
      try {
        // arrange
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          entryDefaultEnabled: false,
          mcpServers: { server1: { command: "node", args: UNSET_VARIABLE_ARGS } },
        });
        await writeFile(
          path.join(cwd, "mp-src", "plugins", "hello", ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: manifestName, version: "0.0.1" }),
        );
        const { ctx, run, notifications } = makeCtx({
          mcpImplementation: "adapter",
        });
        const installPlugin = createInstallPlugin(transaction, hooksRouting, completionCache, {});

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          applyDefaultEnabled: true,
        });

        // assert
        assert.deepStrictEqual(notifications, [
          {
            message:
              "● mp [project]\n" +
              "  ◍ hello v0.0.1 (disabled) {installs disabled}\n" +
              "    Run enable on this plugin to use its components.",
          },
        ]);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("AFILE-04: promoting a disabled dependency that re-materializes MCP servers shows the notice", async () => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-promotion-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });
      await disableSeededDependency(cwd, hooksRouting, { ctx, run });
      await writeCommentedProjectAdapterFile(cwd);
      notifications.length = 0;

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ● some-other-plugin v0.0.1 (installed) {already installed, dependency promoted}\n\n" +
            "/reload to pick up changes",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        declaresWorkflows: false,
        promoted: true,
        mcpConfigNotices: [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ],
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: an orchestrated install returns its MCP config notices and sends nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-orchestrated-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      const outcome = await installPlugin({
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
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        declaresWorkflows: false,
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

test("AFILE-04: an orchestrated install over a comment-free mcp-adapter.json carries no notices", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-orchestrated-clean-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      const outcome = await installPlugin({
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
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        declaresWorkflows: false,
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: an orchestrated failed cascade returns the removed comments on its failed outcome", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-orchestrated-failed-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      await seedForeignServer1();
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.ok(outcome.error instanceof McpServerCollisionError);
      assert.deepStrictEqual(outcome.mcpConfigNotices, [
        { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      ]);
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: the reload missing-dependency install returns its MCP config notices and sends nothing", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-missing-dep-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.ok(outcome.status === "installed");
      assert.deepStrictEqual(outcome.mcpConfigNotices, [
        { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      ]);
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-02: installing a plugin with no MCP servers over an unparseable mcp-adapter.json leaves it unchanged and says so", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile02-left-unchanged-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      await mkdir(path.dirname(adapterPath), { recursive: true });
      await writeFile(adapterPath, "{");
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.equal(await readFile(adapterPath, "utf8"), "{");
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        {
          severity: "warning",
          message:
            "MCP config left unchanged.\n\nThe project-scope mcp-adapter.json is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: an install that lands disabled reports the notices of both its stage and its disable cascade", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-landed-disabled-"));
    try {
      // arrange -- the stage rewrites the commented mcp-adapter.json and keeps
      // the user's override, and the disable cascade then writes the override
      // back, so its override-restored notice cancels the stage's override-kept
      // notice.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
        entryDefaultEnabled: false,
      });
      const adapterPath = await writeCommentedProjectOverrideFile(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ◍ hello v0.0.1 (disabled) {installs disabled}\n" +
            "    Run enable on this plugin to use its components.",
        },
        {
          severity: "warning",
          message:
            "MCP config comments removed.\n\n" +
            "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
        },
      ]);
      assert.equal(await readFile(adapterPath, "utf8"), RESTORED_OVERRIDE_BYTES);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** AFILE-06: the exact override-kept notice for hello's `server1` key in the project adapter file. */
const PROJECT_OVERRIDE_KEPT_NOTICE: NotifyRecord = {
  severity: "warning",
  message:
    "MCP server override kept.\n\n" +
    'hello now provides "plugin_hello_server1_" in the project-scope mcp-adapter.json. Your override for "plugin_hello_server1_" is kept, but these fields of it stop applying: env. It comes back when you uninstall or disable hello.',
};

/**
 * AFILE-06: writes a comment-free project mcp-adapter.json, in the two-space
 * form the bridge writes, holding a user override with an env field under
 * `server`. Returns the path and the bytes written.
 */
async function writeProjectOverrideFile(
  cwd: string,
  server: string,
): Promise<{ readonly adapterPath: string; readonly overrideBytes: string }> {
  const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
  const overrideBytes = `{
  "mcpServers": {
    "${server}": {
      "disabled": true,
      "env": {
        "STUB_TOKEN": "stub-secret"
      }
    }
  }
}
`;
  await mkdir(path.dirname(adapterPath), { recursive: true });
  await writeFile(adapterPath, overrideBytes);
  return { adapterPath, overrideBytes };
}

test("AFILE-06: install over a project override with an env field shows the override notice after its row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile06-override-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      await writeProjectOverrideFile(cwd, "plugin_hello_server1_");
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        PROJECT_OVERRIDE_KEPT_NOTICE,
      ]);
      assert.deepStrictEqual(
        notifications.filter((notification) => notification.message.includes("stub-secret")),
        [],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-06: an install that lands disabled writes the override back and shows no override notice", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile06-landed-disabled-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
        entryDefaultEnabled: false,
      });
      const { adapterPath, overrideBytes } = await writeProjectOverrideFile(
        cwd,
        "plugin_hello_server1_",
      );
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ◍ hello v0.0.1 (disabled) {installs disabled}\n" +
            "    Run enable on this plugin to use its components.",
        },
      ]);
      assert.equal(await readFile(adapterPath, "utf8"), overrideBytes);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-06: a failed dependency cascade writes its dependency's override back and shows no override notice", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile06-cascade-failed-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      const { adapterPath, overrideBytes } = await writeProjectOverrideFile(
        cwd,
        "plugin_some-other-plugin_server2_",
      );
      await seedForeignServer1();
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "Some plugin operations have failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed)\n" +
            '    cause: Refusing to stage MCP server "plugin_hello_server1_": mcp.json already defines it, and pi-mcp-adapter would load the definition in mcp-adapter.json.\n' +
            "  ⊘ some-other-plugin@mp (failed) {dependency failed}",
        },
      ]);
      assert.equal(await readFile(adapterPath, "utf8"), overrideBytes);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: install over a commented file holding an override shows the comments notice, then the override notice", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-override-comments-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      await mkdir(path.dirname(adapterPath), { recursive: true });
      await writeFile(
        adapterPath,
        '{\n  // mine\n  "mcpServers": { "plugin_hello_server1_": { "disabled": true, "env": { "STUB_TOKEN": "stub-secret" } } }\n}\n',
      );
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
        PROJECT_OVERRIDE_KEPT_NOTICE,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * AFILE-04: an install transaction whose state save is refused. Every MCP
 * config rewrite before the save still runs for real.
 */
function refusingSaveTransaction(owner: InstallTestOwner): InstallTransaction {
  return {
    runPhases: owner.transaction.runPhases,
    withLockedStateTransaction: (locations, run, deps) =>
      withLockedStateTransaction(
        locations,
        (tx) =>
          run({
            state: tx.state,
            save: () => Promise.reject(new Error("state save refused")),
          }),
        deps,
      ),
  };
}

/** AFILE-04: the standalone install entry point over `refusingSaveTransaction`. */
function refusingSaveInstall(owner: InstallTestOwner): InstallOperation {
  return createInstallPlugin(
    refusingSaveTransaction(owner),
    owner.hooksRouting,
    owner.completionCache,
  );
}

test("AFILE-04: an install whose state save fails still reports the removed comments after its failed row", async () => {
  await withHermeticHome(async (owner) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-save-failed-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      await writeCommentedProjectAdapterFile(cwd);
      const installPlugin = refusingSaveInstall(owner);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed)\n" +
            "    cause: state save refused",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: an install that lands disabled and whose state save fails reports both rewrites' notices", async () => {
  await withHermeticHome(async (owner) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-disabled-save-failed-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
        entryDefaultEnabled: false,
      });
      const adapterPath = await writeCommentedProjectOverrideFile(cwd);
      const installPlugin = refusingSaveInstall(owner);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed)\n" +
            "    cause: state save refused",
        },
        {
          severity: "warning",
          message:
            "MCP config comments removed.\n\n" +
            "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
        },
      ]);
      assert.equal(await readFile(adapterPath, "utf8"), RESTORED_OVERRIDE_BYTES);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a promotion whose state save fails still reports the removed comments after its failed row", async () => {
  await withHermeticHome(async (owner) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-promotion-save-failed-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });
      await owner.installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });
      await disableSeededDependency(cwd, owner.hooksRouting, { ctx, run });
      await writeCommentedProjectAdapterFile(cwd);
      notifications.length = 0;
      const installPlugin = refusingSaveInstall(owner);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ some-other-plugin (failed)\n" +
            "    cause: state save refused",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-04: a missing-dependency install whose state save fails returns the removed comments on its failed outcome", async () => {
  await withHermeticHome(async (owner) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile04-missing-dep-save-failed-"));
    try {
      // arrange
      await seedMcpDependencyCascade(cwd);
      await writeCommentedProjectAdapterFile(cwd);
      const installMissingDependency = createInstallMissingDependency(
        refusingSaveTransaction(owner),
        owner.hooksRouting,
        owner.completionCache,
      );
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.deepStrictEqual(
        { message: outcome.error.message, mcpConfigNotices: outcome.mcpConfigNotices },
        {
          message: "state save refused",
          mcpConfigNotices: [
            { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
          ],
        },
      );
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("AFILE-05: install refuses a server ~/.agents/mcp.json already defines and names the file the adapter would load", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-afile05-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node", args: ["server.js"] } },
      });
      await seedForeignServer1();
      const adapterPath = path.join(cwd, ".pi", "mcp-adapter.json");
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepEqual(notifications, [
        {
          severity: "error",
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello v0.0.1 (failed)\n" +
            '    cause: Refusing to stage MCP server "plugin_hello_server1_": mcp.json already defines it, and pi-mcp-adapter would load the definition in mcp-adapter.json.',
        },
      ]);
      assert.equal(await pathExists(adapterPath), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-10 -- ${CLAUDE_PLUGIN_ROOT} substitution observable in staged content
// ───────────────────────────────────────────────────────────────────────────

test("PI-10: staged skill body has ${CLAUDE_PLUGIN_ROOT} replaced with absolute pluginRoot", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi10-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const seeded = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [
          {
            sourceName: "tool",
            body: "Plugin root: ${CLAUDE_PLUGIN_ROOT}\nPlugin data: ${CLAUDE_PLUGIN_DATA}\n",
          },
        ],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const skillBody = await readFile(
        path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md"),
        "utf8",
      );

      // Substitution: ${CLAUDE_PLUGIN_ROOT} -> absolute pluginRoot.
      assert.ok(
        skillBody.includes(`Plugin root: ${seeded.pluginRoot}`),
        `expected pluginRoot substitution, got: ${skillBody}`,
      );

      // Substitution: ${CLAUDE_PLUGIN_DATA} -> absolute pluginDataDir.
      const expectedDataDir = path.join(locations.dataRoot, "mp", "hello");
      assert.ok(
        skillBody.includes(`Plugin data: ${expectedDataDir}`),
        `expected pluginDataDir substitution, got: ${skillBody}`,
      );

      // No remaining placeholders.
      assert.equal(
        skillBody.includes("${CLAUDE_PLUGIN_ROOT}"),
        false,
        "no remaining CLAUDE_PLUGIN_ROOT placeholder",
      );
      assert.equal(
        skillBody.includes("${CLAUDE_PLUGIN_DATA}"),
        false,
        "no remaining CLAUDE_PLUGIN_DATA placeholder",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-11 / RH-3 -- subagents not loaded warning
// ───────────────────────────────────────────────────────────────────────────

test("PI-11 / RH-3: staged agents + a run reporting pi-subagents unloaded -> the success row carries the {requires pi-subagents} marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi11-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [{ sourceName: "bot" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // CMC-13 / MSG-SD-1: per-row soft-dep marker `{requires pi-subagents}`
      // fires when (declaresAgents AND !piSubagentsLoaded). The renderer
      // composes the marker into the reasons block of the PluginInlineRow
      // per D-13-07.
      // SEV-01: the declared `pi-subagents` companion is unloaded, so the
      // success row stamps warning (silent degradation of a clean install).
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {requires pi-subagents}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { label, matcher, notification } of [
  {
    label: "only the Agent tool carries",
    matcher: "Agent",
    notification: {
      message:
        "A plugin operation needs attention.\n\n" +
        "● mp [project]\n" +
        "  ● hello v0.0.1 (installed) {requires pi-subagents}\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    },
  },
  {
    label: "the Agent tool and another tool carry no",
    matcher: "Agent|Bash",
    notification: {
      message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
    },
  },
]) {
  test(`HMAT-01 / HMAT-02: a staged hook whose matcher names ${label} {requires pi-subagents} marker`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-hook-need-"));
      try {
        // arrange
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          hooksJson: {
            hooks: {
              PreToolUse: [{ matcher, hooks: [{ type: "command", command: "echo x" }] }],
            },
          },
        });
        const { ctx, run, notifications } = makeCtx();

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });

        // assert
        assert.deepStrictEqual(notifications, [notification]);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

const AGENT_HOOKS = {
  PreToolUse: [{ matcher: "Bash", hooks: [{ type: "agent", prompt: "Check" }] }],
};
const MCP_TOOL_HOOKS = {
  PreToolUse: [{ matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] }],
};
const NEEDS_AGENTS = { declaresAgents: true, declaresMcp: false } as const;
const NEEDS_ADAPTER = {
  declaresAgents: false,
  declaresMcp: { kind: "mcp", runEvery: "adapter" },
} as const;

for (const { title, resolved, loaded, needs, marker } of [
  {
    title: "a plugin's agent hook with pi-subagents unloaded",
    resolved: { agentHook: true, hooksValue: AGENT_HOOKS },
    loaded: {},
    needs: NEEDS_AGENTS,
    marker: "requires pi-subagents",
  },
  {
    title: "a skill's agent hook with pi-subagents unloaded",
    resolved: { skillAgentHook: true },
    loaded: {},
    needs: NEEDS_AGENTS,
    marker: "requires pi-subagents",
  },
  {
    title: "both agent hook sources with pi-subagents unloaded",
    resolved: { agentHook: true, skillAgentHook: true, hooksValue: AGENT_HOOKS },
    loaded: {},
    needs: NEEDS_AGENTS,
    marker: "requires pi-subagents",
  },
  {
    title: "a plugin's agent hook with pi-subagents loaded",
    resolved: { agentHook: true, hooksValue: AGENT_HOOKS },
    loaded: { piSubagentsLoaded: true },
    needs: NEEDS_AGENTS,
    marker: undefined,
  },
  {
    title: "a plugin's MCP tool hook with no MCP implementation",
    resolved: { mcpToolHook: true, hooksValue: MCP_TOOL_HOOKS },
    loaded: {},
    needs: NEEDS_ADAPTER,
    marker: "requires pi-mcp-adapter",
  },
  {
    title: "a plugin's MCP tool hook with pi-mcp-adapter loaded",
    resolved: { mcpToolHook: true, hooksValue: MCP_TOOL_HOOKS },
    loaded: { mcpImplementation: "adapter" },
    needs: NEEDS_ADAPTER,
    marker: undefined,
  },
] as const) {
  test(`reports the install of ${title}`, async () => {
    await withHermeticHome(async ({ installPlugin, transactionControl, root }) => {
      // arrange
      const cwd = await mkdtemp(path.join(root, "install-agent-hooks-"));
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      transactionControl.runPhases = <C>(phases: readonly Phase<C>[], context: C) => {
        if (typeof context === "object" && context !== null && "resolved" in context) {
          assert.ok(typeof context.resolved === "object" && context.resolved !== null);
          Object.assign(context.resolved, resolved);
        }

        return runPhases(phases, context);
      };

      const { ctx, run, notifications } = makeCtx(loaded);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        ...needs,
        declaresWorkflows: false,
      });
      assert.deepStrictEqual(notifications, [
        marker === undefined
          ? {
              message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
            }
          : {
              message: `A plugin operation needs attention.\n\n● mp [project]\n  ● hello v0.0.1 (installed) {${marker}}\n\n/reload to pick up changes`,
              severity: "warning",
            },
      ]);
    });
  });
}

test("D-RG6-07: an install whose command forks carries the {requires pi-subagents} marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fork-need-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        commands: [
          { sourceName: "plan", body: "---\ndescription: Plans.\ncontext: fork\n---\nPlan.\n" },
        ],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {requires pi-subagents}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-12 / ADET-02 -- mcp-adapter not loaded warning
// ───────────────────────────────────────────────────────────────────────────

test("PI-12 / RH-4 / D-MB-07: a stdio server with no MCP implementation -> the success row carries the {requires mcp} marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi12-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        mcpServers: { server1: { command: "node" } },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // CMC-13 / MSG-SD-2 / D-MB-07: both implementations run a stdio server,
      // so with none active the per-row marker is `{requires mcp}`.
      // SEV-01 / D-P3-09: the marker shows, so the success row stamps warning
      // (silent degradation of a clean install).
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {requires mcp}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// SKILL-01 / WARN-01 -- unparseable skill degrades but installs
// ───────────────────────────────────────────────────────────────────────────

test("SKILL-01 / WARN-01: standalone install of a plugin with one unparseable skill -> (installed) {malformed skill} at warning severity, no hard-fail", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-malformed-skill-"));
    try {
      // arrange
      // `name: 'one' two` is a closed `---` block whose inner YAML is
      // malformed -> parseFrontmatter throws at gate 1 -> the skill is
      // synthesized into a disable-model-invocation block and still installs.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        skills: [{ sourceName: "bad", frontmatterName: "'one' two", body: "# Bad\nBody.\n" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Not a hard fail: the degraded skill still installs.
      assert.equal(outcome.status, "installed");
      // D-86-03: the degrade surfaces the `{malformed skill}` reason token on
      // the `(installed)` row (NOT partially-installed -- the component is
      // installed in degraded form, not dropped) at warning severity.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {malformed skill}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
      // The installed outcome carries the `degradedKinds` seam the orchestrated
      // reconcile composer consumes.
      assert.ok(outcome.status === "installed");
      assert.deepEqual([...(outcome.degradedKinds ?? [])], ["skill"]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CMD-01 / WARN-01: standalone install of a plugin with one unparseable command -> (installed) {malformed command} at warning severity, no hard-fail", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-malformed-command-"));
    try {
      // arrange
      // A closed `---` block whose inner YAML is malformed (`title: 'A' B` -> text
      // after a closed quote mark) -> parseFrontmatter throws at gate 1
      // -> the command frontmatter is neutralized (stripped) and it still installs.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        commands: [{ sourceName: "bad", body: "---\ntitle: 'A' B C\n---\nRun it.\n" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Not a hard fail: the degraded command still installs.
      assert.equal(outcome.status, "installed");
      // D-86-03: the degrade surfaces the `{malformed command}` reason token on
      // the `(installed)` row at warning severity (the command-vertical analogue
      // of the skill degrade E2E above).
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {malformed command}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.ok(outcome.status === "installed");
      assert.deepEqual([...(outcome.degradedKinds ?? [])], ["command"]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-13 -- dependencies declaration -> manual-install note
// ───────────────────────────────────────────────────────────────────────────

test("RESV-01 / D-19-01: an entry declaring a dependency renders no PR-5 trailer", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi13-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // D-19-01: the PI-13 follow-up notifyWarning (PR-5
      // manual-install free-form trailer) is DROPPED entirely in
      // standalone mode. The resolver still detects the deps note and
      // appends it to `installable.notes` so downstream surfaces (e.g.
      // `/claude:plugin list`) can continue to consume it; the
      // standalone-mode user-visible warning is gone (no clean
      // MarketplaceNotificationMessage representation for the PR-5 free
      // prose). Only the canonical success notification fires.
      // The whole message also proves the dropped PR-5 phrase ("dependencies
      // that must be installed manually") does not leak onto the V2 surface.
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ● some-other-plugin@mp v0.0.1 (installed)",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-03: installPlugin's marketplaceTagProbe seam reaches a path-source dependency's constraint", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wr03-marketplace-tag-probe-"));
    try {
      // arrange: a path-source dependency constrained to `^1.0.0`, on a
      // marketplace root that is deliberately NOT a git repository -- the
      // `marketplaceTagProbe` seam is what lets this case answer the
      // constraint instead of taking the real probe's `ENOENT` on `.git`.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        dependencyVersion: "^1.0.0",
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const seen: MarketplaceTagProbeOptions[] = [];
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceTagProbe: (options) => {
          seen.push(options);
          return Promise.resolve({ kind: "no-matching-tag" });
        },
      });

      // assert: the fake was reached exactly once, with the constraint the
      // cascade intersected, and the fallback it answered carried the install
      // through -- proof the seam substitutes the real filesystem probe
      // rather than merely being ignored.
      assert.equal(outcome.status, "installed");
      assert.equal(seen.length, 1);
      assert.equal(seen[0]?.pluginName, "some-other-plugin");
      assert.equal(seen[0]?.range, ">=1.0.0 <2.0.0-0");
      const after = await loadState(locationsFor("project", cwd).extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["some-other-plugin"]?.version, "0.0.1");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const allowed of [false, true]) {
  test(`XMKT-01 direct install ${allowed ? "allows listed" : "refuses unlisted"} foreign dependency`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "install-xmkt01-policy-"));
      try {
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "tools-src"),
          marketplaceName: "tools",
          pluginName: "some-other-plugin",
          scope: "user",
          skills: [{ sourceName: "tool" }],
        });
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "official-src"),
          marketplaceName: "official",
          pluginName: "hello",
          skills: [{ sourceName: "tool" }],
          declareDependencies: true,
          dependencyMarketplace: "tools",
          ...(allowed && { allowedDependencyMarketplaces: ["tools"] }),
        });
        const project = locationsFor("project", cwd);
        const user = locationsFor("user", cwd);
        const projectStateBefore = await readFile(project.stateJsonPath, "utf8");
        const userStateBefore = await readFile(user.stateJsonPath, "utf8");
        const projectTreeBefore = await retryTree(project.scopeRoot);
        const userTreeBefore = await retryTree(user.scopeRoot);
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "official",
          plugin: "hello",
        });

        // assert
        if (allowed) {
          assert.equal(outcome.status, "installed");
          const installed = await loadState(project.extensionRoot);
          assert.equal(installed.marketplaces["official"]?.plugins.hello?.provenance, "explicit");
          assert.equal(
            installed.marketplaces["tools"]?.plugins["some-other-plugin"]?.provenance,
            "dependency",
          );
        } else {
          assertRetryFailure(
            outcome,
            'Dependency "some-other-plugin@tools", declared by "hello@official", is from marketplace "tools", which root marketplace "official" does not allow. Install "some-other-plugin@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".',
          );
          assert.equal(await readFile(project.stateJsonPath, "utf8"), projectStateBefore);
          assert.deepEqual(await retryTree(project.scopeRoot), projectTreeBefore);
          await assert.rejects(stat(project.baseConfigJsonPath), /ENOENT/);
        }

        assert.equal(await readFile(user.stateJsonPath, "utf8"), userStateBefore);
        // D-LOC-01: a project install writes nothing under the user scope.
        assert.deepEqual(await retryTree(user.scopeRoot), userTreeBefore);
        assert.equal(notifications.length, 1);
        assert.equal(notifications[0]?.severity, allowed ? undefined : "error");
        assert.equal(
          notifications[0]?.message,
          allowed
            ? "● official [project]\n" +
                "  ● hello v0.0.1 (installed)\n" +
                "  ● some-other-plugin@tools v0.0.1 (installed)\n\n" +
                "/reload to pick up changes"
            : "Some plugin operations have failed.\n\n" +
                "● official [project]\n" +
                "  ⊘ hello (failed) {dependency failed}\n" +
                "  ⊘ some-other-plugin@tools (failed) {cross-marketplace}\n" +
                '    cause: Dependency "some-other-plugin@tools", declared by "hello@official", is from marketplace "tools", which root marketplace "official" does not allow. Install "some-other-plugin@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".',
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

for (const allowGamma of [false, true]) {
  test(`XMKT-01 direct install ${allowGamma ? "allows" : "refuses"} a transitive foreign marketplace using the original root policy`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "install-xmkt01-transitive-"));
      try {
        const project = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "gamma-src"),
          marketplaceName: "gamma",
          pluginName: "some-other-plugin",
          skills: [{ sourceName: "gamma-tool" }],
        });
        const gamma = (await loadState(project.extensionRoot)).marketplaces.gamma;
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "beta-src"),
          marketplaceName: "beta",
          pluginName: "some-other-plugin",
          skills: [{ sourceName: "beta-tool" }],
          declareDependencies: true,
          dependencyMarketplace: "gamma",
          allowedDependencyMarketplaces: ["gamma"],
        });
        const beta = (await loadState(project.extensionRoot)).marketplaces.beta;
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "alpha-src"),
          marketplaceName: "alpha",
          pluginName: "hello",
          skills: [{ sourceName: "alpha-tool" }],
          declareDependencies: true,
          dependencyMarketplace: "beta",
          allowedDependencyMarketplaces: allowGamma ? ["beta", "gamma"] : ["beta"],
        });
        const state = await loadState(project.extensionRoot);
        assert.ok(gamma !== undefined && beta !== undefined);
        await saveState(project.extensionRoot, {
          ...state,
          marketplaces: { ...state.marketplaces, beta, gamma },
        });
        const stateBefore = await readFile(project.stateJsonPath, "utf8");
        const treeBefore = await retryTree(cwd);
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "alpha",
          plugin: "hello",
        });

        // assert
        if (allowGamma) {
          assert.equal(outcome.status, "installed");
          const installed = await loadState(project.extensionRoot);
          assert.ok(installed.marketplaces.alpha?.plugins.hello !== undefined);
          assert.ok(installed.marketplaces.beta?.plugins["some-other-plugin"] !== undefined);
          assert.ok(installed.marketplaces.gamma?.plugins["some-other-plugin"] !== undefined);
        } else {
          assertRetryFailure(
            outcome,
            'Dependency "some-other-plugin@gamma", declared by "some-other-plugin@beta", is from marketplace "gamma", which root marketplace "alpha" does not allow. Install "some-other-plugin@gamma" manually first, or add "gamma" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "alpha".',
          );
          assert.equal(await readFile(project.stateJsonPath, "utf8"), stateBefore);
          assert.deepStrictEqual(await retryTree(cwd), treeBefore);
          await assert.rejects(stat(project.baseConfigJsonPath), /ENOENT/);
          assert.deepStrictEqual(notifications, [
            {
              severity: "error",
              message:
                "Some plugin operations have failed.\n\n" +
                "● alpha [project]\n" +
                "  ⊘ hello (failed) {dependency failed}\n" +
                "  ⊘ some-other-plugin@beta (failed) {dependency failed}\n" +
                "  ⊘ some-other-plugin@gamma (failed) {cross-marketplace}\n" +
                '    cause: Dependency "some-other-plugin@gamma", declared by "some-other-plugin@beta", is from marketplace "gamma", which root marketplace "alpha" does not allow. Install "some-other-plugin@gamma" manually first, or add "gamma" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "alpha".',
            },
          ]);
        }
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("RESV-01 / RESV-06: a dependency no marketplace declares fails the install whole", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-missing-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const beforeTree = await retryTree(locations.scopeRoot);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assertRetryFailure(
        outcome,
        'Dependency "some-other-plugin@mp" is not declared by its marketplace.',
      );
      // The closure fails before any member is materialized, so the scope root
      // and state.json are byte-identical to their pre-command values.
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), beforeTree);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("TAGS-02: a dependency whose constraint no release tag satisfies installs the marketplace's current copy instead of failing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-tags02-constraint-"));
    try {
      // arrange: the dependency is declared, seeded and resolvable -- only its
      // VERSION constraint is unsatisfiable. Its entry is a path source, so
      // TAGS-02's fallback applies: the marketplace's current copy installs in
      // place of a pin, and the whole install succeeds.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        dependencyVersion: "^2.0.0",
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert: the requesting plugin's own install succeeded, orchestrated
      // mode emits no notification, and the dependency's record carries its
      // OWN source version rather than a tag pin -- there was no tag.
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(notifications, []);
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"]?.version, "0.0.1");
      assert.equal(after.marketplaces["mp"]?.plugins["some-other-plugin"]?.version, "0.0.1");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-03 regression: an unreadable version constraint still fails the install whole -- TAGS-02 does not touch this arm", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv03-invalid-"));
    try {
      // arrange: TAGS-02's fallback is strictly the path-source NO-MATCHING-TAG
      // and TAG-LISTING-FAILED arms. `range-invalid` is decided in
      // `resolveOneMember`, before any tag source is even resolved, so it stays
      // a whole-install failure whatever kind of source the dependency names.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        dependencyVersion: "not-a-version-range",
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const beforeTree = await retryTree(locations.scopeRoot);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert: the constraint verdict is reached before any member becomes a
      // ledger phase, so state.json and the scope root are byte-identical.
      assertRetryFailure(
        outcome,
        'Dependency "some-other-plugin@mp" declares an unparseable version constraint \u201cnot-a-version-range\u201d (input 1 of 1 is not a valid version range).',
      );
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), beforeTree);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-06 / NFR-3: a failed cascade never reaches tx.save() and replays the same", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv06-nosave-"));
    try {
      // arrange: the requesting plugin is already recorded, so its own ledger
      // throws AFTER its dependency has fully materialized.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
        preInstall: true,
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      // Files only. A rolled-back member leaves behind the EMPTY container and
      // staging directories its bridges created; those are per-scope scaffolding
      // the bridges create idempotently and reuse, not per-plugin artifacts, and
      // nothing discovers or reconciles an empty one. What must not survive is a
      // file or a record.
      async function artifacts(): Promise<readonly string[]> {
        return (await retryTree(locations.scopeRoot)).filter((entry) => !entry.endsWith("/"));
      }

      const beforeArtifacts = await artifacts();
      const { ctx, notifications, run } = makeCtx();
      async function install(): Promise<Awaited<ReturnType<InstallOperation>>> {
        return installPlugin({
          ctx,
          cwd,
          marketplace: "mp",
          notifications: { mode: "orchestrated" },
          run,
          plugin: "hello",
          scope: "project",
        });
      }

      // act
      const first = await install();
      const second = await install();

      // assert: the dependency materialized and was unwound, and the snapshot
      // the guard held was discarded rather than persisted -- state.json is
      // byte-identical, so no other process can observe half a cascade.
      assertRetryFailure(first, 'Plugin "hello" is already installed in marketplace "mp".');
      assertRetryFailure(second, 'Plugin "hello" is already installed in marketplace "mp".');
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBytes);
      assert.deepStrictEqual(await artifacts(), beforeArtifacts);
      await assert.rejects(stat(locations.baseConfigJsonPath), /ENOENT/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * MIM-03: fails the first per-plugin ledger the cascade runs, the
 * dependency's, in its mcp phase, and makes its skills undo throw
 * `skillsUndoError` when one is given.
 */
function faultDependencyLedger(
  transactionControl: InstallTransactionControl,
  skillsUndoError?: Error,
): void {
  const faultedLedgers = { remaining: 1 };
  transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) => {
    if (phases[0]?.name !== "skills" || faultedLedgers.remaining === 0) {
      return runPhases(phases, ctx);
    }

    faultedLedgers.remaining -= 1;
    return runPhases(
      phases.map((phase): Phase<C> => {
        if (phase.name === "mcp") {
          return {
            ...phase,
            do: () => {
              throw new Error("mcp staging denied");
            },
          };
        }

        return phase.name === "skills" && skillsUndoError !== undefined
          ? {
              ...phase,
              undo: () => {
                throw skillsUndoError;
              },
            }
          : phase;
      }),
      ctx,
    );
  };
}

/** MIM-03: `hello`, which depends on `some-other-plugin`, installed orchestrated. */
async function installHelloWithDependency(
  installPlugin: InstallOperation,
  cwd: string,
): Promise<{
  readonly outcome: Awaited<ReturnType<InstallOperation>>;
  readonly notifications: readonly NotifyRecord[];
}> {
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    skills: [{ sourceName: "tool" }],
    declareDependencies: true,
    siblingPlugins: [{ name: "some-other-plugin" }],
  });
  const { ctx, run, notifications } = makeCtx();
  const outcome = await installPlugin({
    ctx,
    cwd,
    marketplace: "mp",
    notifications: { mode: "orchestrated" },
    run,
    plugin: "hello",
    scope: "project",
  });
  return { outcome, notifications };
}

test("MIM-03 / D-PL6-04: an orchestrated install whose dependency could not finish its rollback carries that dependency's rollback partials", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-mim03-dependency-partial-"));
    try {
      // arrange
      const skillsUndoError = new Error("skills undo denied");
      faultDependencyLedger(transactionControl, skillsUndoError);

      // act
      const { outcome, notifications } = await installHelloWithDependency(installPlugin, cwd);

      // assert
      assert.ok(outcome.status === "failed");
      const { error, ...failure } = outcome;
      assert.ok(error instanceof DependencyCascadeError);
      assert.strictEqual(error.key, "some-other-plugin@mp");
      assert.strictEqual(error.message, "mcp staging denied");
      assert.deepStrictEqual(failure, {
        status: "failed",
        cause: "mcp staging denied\n\ncause: mcp staging denied -> mcp staging denied",
        rollbackPartials: [{ phase: "skills", msg: "skills undo denied", cause: skillsUndoError }],
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MIM-03 / D-PL6-04: an orchestrated install whose dependency finished its rollback carries no rollback partials", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-mim03-dependency-clean-"));
    try {
      // arrange
      faultDependencyLedger(transactionControl);

      // act
      const { outcome, notifications } = await installHelloWithDependency(installPlugin, cwd);

      // assert
      assert.ok(outcome.status === "failed");
      const { error, ...failure } = outcome;
      assert.ok(error instanceof DependencyCascadeError);
      assert.strictEqual(error.key, "some-other-plugin@mp");
      assert.strictEqual(error.message, "mcp staging denied");
      assert.deepStrictEqual(failure, {
        status: "failed",
        cause: "mcp staging denied\n\ncause: mcp staging denied",
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-14 -- PathContainmentError bypasses rollback-partial marker
// ───────────────────────────────────────────────────────────────────────────

test("PI-14: PathContainmentError from a bridge prepare propagates verbatim with NO '(rollback partial:' marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi14-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      // Pre-create the skills target dir for the generated skill name as a
      // symlink. The skills bridge's prepareStageSkills calls
      // `assertPathInside(locations.skillsTargetDir, targetDir, ...)` where
      // targetDir = <skillsTargetDir>/<generated-name>. assertPathInside
      // walks segments below the parent; a symlink at the first segment is
      // refused via SymlinkRefusedError (subclass of PathContainmentError).
      await mkdir(locations.skillsTargetDir, { recursive: true });
      // Target of the symlink doesn't have to exist; readlink will report it.
      await symlink("/tmp/decoy", path.join(locations.skillsTargetDir, "hello-tool"));

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");

      // PI-14 verbatim: the user-visible message must NOT contain the
      // rollback-partial marker prefix.
      const msg = notifications[0]?.message ?? "";
      assert.equal(
        msg.includes("(rollback partial:"),
        false,
        `PI-14 violation: PathContainmentError must not be wrapped in rollback-partial; got: ${msg}`,
      );

      // The original symlink-refused message should be in the surface.
      assert.match(msg, /contains symlink|escapes/);

      // No state record landed.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PI-15 -- concurrent install detected at top of guard closure
// ───────────────────────────────────────────────────────────────────────────

test("PI-15 layer (a): record already exists -> caught by early-sanity check (collapses with PI-5 surface)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi15-"));
    try {
      // arrange
      // Pre-seed the record (PI-15 layer (a) sees this BEFORE the ledger runs).
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        preInstall: true,
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Surface collapses onto the PI-5 path: "is already installed".
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed) {already installed}\n" +
            '    cause: Plugin "hello" is already installed in marketplace "mp".',
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// AS-6 -- post-state-commit pluginDataDir mkdir failure -> warning severity
// ───────────────────────────────────────────────────────────────────────────

test("AS-6: pluginDataDir mkdir failure post-state-commit -> V2 drops warning per D-19-01, state record IS persisted", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-as6-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      // Pre-create the dataRoot/mp directory but chmod it read-only (0o555).
      // The path resolution inside the guard works (assertPathInside walks
      // the existing dirs without issue; the leaf "hello" doesn't exist so
      // lstat reports ENOENT -> walk returns OK). State commit then succeeds.
      // POST-state-commit, mkdir(dataRoot/mp/hello, {recursive: true}) fails
      // EACCES because the parent is not writable. The AS-6 warning is
      // DROPPED per D-19-01 -- the side effect still runs inside its
      // try/catch but the user-visible warning surface is gone.
      await mkdir(path.join(locations.dataRoot, "mp"), { recursive: true });
      await chmod(path.join(locations.dataRoot, "mp"), 0o555);
      const { ctx, run, notifications } = makeCtx();

      // act
      try {
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });
      } finally {
        // Restore perms so tmpdir cleanup works.
        await chmod(path.join(locations.dataRoot, "mp"), 0o755);
      }

      // assert
      // The state record IS committed (state save happens BEFORE the mkdir).
      // AS-6's core invariant: state-commit precedes data-dir creation.
      const after = await loadState(locations.extensionRoot);
      assert.ok(
        "hello" in (after.marketplaces["mp"]?.plugins ?? {}),
        "state record must be persisted (mkdir failure is post-commit)",
      );

      // D-19-01: no warning notification fires in standalone
      // mode. Only the canonical success notification is emitted; the
      // "data dir creation deferred" phrase MUST NOT appear on any
      // notification.
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// AS-7 -- agents-bridge foreign-content rows surface via warning, state persists
// ───────────────────────────────────────────────────────────────────────────

test("AS-7: retired foreign agent target is preserved while a distinct new agent installs", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-as7-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [{ sourceName: "new-bot" }],
      });

      // Pre-seed the agents-index with a row for hello/bot pointing at a
      // foreign file (no marker in body) at a retired target. The agents bridge
      // SOFT-FAILS this row via `failed[]` -- the install proceeds. The
      // warning surface is DROPPED per D-19-01. The
      // underlying agents-index state still records the foreign-row
      // preservation; only the user-visible warning is gone.
      await mkdir(locations.extensionRoot, { recursive: true });
      await mkdir(locations.agentsDir, { recursive: true });
      const foreignAgentName = "pi-claude-marketplace-hello-bot";
      const foreignAgentPath = path.join(locations.agentsDir, `${foreignAgentName}.md`);
      await writeFile(foreignAgentPath, "---\nname: foreign\n---\n\nNo marker.\n");

      // Seed agents-index pointing at the foreign file (so previousEntries
      // detects it during prepare).
      await writeFile(
        locations.agentsIndexPath,
        JSON.stringify({
          schemaVersion: 1,
          agents: [
            {
              plugin: "hello",
              marketplace: "mp",
              sourceAgent: "bot",
              generatedName: foreignAgentName,
              sourcePath: "/orig/bot.md",
              targetPath: foreignAgentPath,
              sourceHash: "deadbeef",
              droppedFields: [],
              droppedTools: [],
              warnings: [],
              ...sameGrantForms(PLAIN_BLOCK),
            },
          ],
        }),
      );

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // State record persisted.
      const after = await loadState(locations.extensionRoot);
      assert.ok("hello" in (after.marketplaces["mp"]?.plugins ?? {}));

      // D-19-01: no AS-7 foreign-agent warning notification fires in standalone
      // mode -- that warning surface is dropped. Only the canonical success
      // notification is emitted, and the "pre-existing agent file" phrase MUST
      // NOT appear on it. SEV-01: the plugin declares an agent while the
      // `pi-subagents` companion is unloaded, so the canonical success row
      // independently stamps warning (the missing-companion ladder, not the
      // dropped AS-7 surface).
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n\n" +
            "● mp [project]\n" +
            "  ● hello v0.0.1 (installed) {requires pi-subagents}\n\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
      assert.strictEqual(
        await readFile(foreignAgentPath, "utf8"),
        "---\nname: foreign\n---\n\nNo marker.\n",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// CMP-2..4 / PI-16 and PI-17 -- source/target scope split
// ───────────────────────────────────────────────────────────────────────────

test("CMP-3 / PI-16: project-target install falls back to user-scope marketplace source", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cmp3-"));
    try {
      const userLocations = locationsFor("user", cwd);
      const projectLocations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "user-mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // V2 byte form: bare marketplace header + plugin row at 2-space
      // indent + reload-hint trailer per D-16-12.
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);

      const userAfter = await loadState(userLocations.extensionRoot);
      const projectAfter = await loadState(projectLocations.extensionRoot);
      assert.equal(userAfter.marketplaces["mp"]?.plugins["hello"], undefined);
      assert.equal(projectAfter.marketplaces["mp"]?.scope, "project");
      assert.ok(projectAfter.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

type MarketplaceAddSeam = NonNullable<InstallLedgerOptions["marketplaceAdd"]>;

/** One `settle` call, with whether the save that recorded the marketplace had landed. */
interface SettledAdd {
  readonly scope: Scope;
  readonly name: string;
  readonly saved: boolean;
}

/**
 * LAYER-07: a `marketplaceAdd` seam whose `record` stands in for the add body.
 * It copies the user-scope tree `sourceRoot` to `cloneDir`, as a clone would,
 * and records the marketplace there. `emptyManifest` makes the copy list no
 * plugin, `lockParent` makes `cloneDir` unremovable, and `afterRecord` edits the
 * snapshot once the record is written. `settle` logs each call in `settled`.
 */
function stubMarketplaceAdd(options: {
  readonly name: string;
  readonly sourceRoot: string;
  readonly cloneDir: string;
  readonly settled: SettledAdd[];
  readonly emptyManifest?: boolean;
  readonly lockParent?: boolean;
  readonly afterRecord?: (state: ExtensionState) => void;
}): MarketplaceAddSeam {
  return {
    record: async (args) => {
      await cp(options.sourceRoot, options.cloneDir, { recursive: true });
      const manifestPath = path.join(options.cloneDir, ".claude-plugin", "marketplace.json");
      if (options.emptyManifest === true) {
        await writeFile(
          manifestPath,
          JSON.stringify({ name: options.name, owner: { name: "fixtures" }, plugins: [] }),
        );
      }

      if (options.lockParent === true) {
        await chmod(path.dirname(options.cloneDir), 0o555);
      }

      args.state.marketplaces[options.name] = {
        name: options.name,
        scope: args.locations.scope,
        source: args.source,
        addedFromCwd: args.cwd,
        manifestPath,
        marketplaceRoot: options.cloneDir,
        lastSuccessfulManifest: await readFile(manifestPath, "utf8"),
        plugins: {},
      };
      options.afterRecord?.(args.state);
      return { name: options.name, cloneDir: options.cloneDir };
    },
    settle: async (args) => {
      const persisted = await loadState(args.locations.extensionRoot);
      options.settled.push({
        scope: args.locations.scope,
        name: args.name,
        saved: persisted.marketplaces[args.name] !== undefined,
      });
    },
  };
}

/**
 * The message `rm` fails with on `dir`, which sits in a read-only parent. It is
 * read back from the runtime, because Node versions word errno messages
 * differently.
 */
async function removalFailure(dir: string): Promise<string> {
  try {
    await rm(dir, { recursive: true, force: true });
  } catch (error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }

  return "removed";
}

/**
 * LAYER-07: `hello@mp` in a project marketplace depends on
 * `some-other-plugin@deps-mp`, which only the user scope records. Returns the
 * user-scope tree of `deps-mp`.
 */
async function seedProjectRootWithUserDependency(cwd: string): Promise<string> {
  const sourceRoot = path.join(cwd, "deps-mp-src");
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: sourceRoot,
    marketplaceName: "deps-mp",
    pluginName: "some-other-plugin",
    scope: "user",
  });
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    declareDependencies: true,
    dependencyMarketplace: "deps-mp",
    allowedDependencyMarketplaces: ["deps-mp"],
  });
  return sourceRoot;
}

test("WR-07 / LAYER-07: an install that fails after adding a marketplace removes the clone and saves nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-throw-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = path.join(cwd, "user-mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: sourceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
      });
      const cloneDir = path.join(projectLocations.extensionRoot, "sources", "mp");
      const settled: SettledAdd[] = [];
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceAdd: stubMarketplaceAdd({
          name: "mp",
          sourceRoot,
          cloneDir,
          settled,
          emptyManifest: true,
        }),
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.deepStrictEqual(notifications, [
        {
          message:
            'A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello (failed) {not in manifest}\n    cause: Plugin "hello" not found in marketplace "mp".',
          severity: "error",
        },
      ]);
      assert.equal(await pathExists(cloneDir), false);
      assert.equal(await pathExists(projectLocations.stateJsonPath), false);
      assert.deepStrictEqual(settled, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-07 / LAYER-07: a clone the failed install cannot remove is appended to the reported error", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-throw-leak-"));
    const lockedDir = path.join(cwd, "locked");
    try {
      // arrange
      const sourceRoot = path.join(cwd, "user-mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: sourceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
      });
      await mkdir(lockedDir);
      const cloneDir = path.join(lockedDir, "mp");
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
        marketplaceAdd: stubMarketplaceAdd({
          name: "mp",
          sourceRoot,
          cloneDir,
          settled: [],
          emptyManifest: true,
          lockParent: true,
        }),
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.equal(
        outcome.error.message,
        `Plugin "hello" not found in marketplace "mp". (additionally: failed to clean up marketplace final clone ${cloneDir} at ${cloneDir}: ${await removalFailure(cloneDir)})`,
      );
      assert.ok(outcome.error.cause instanceof PluginShapeError);
    } finally {
      await chmod(lockedDir, 0o755);
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-07 / LAYER-07: an install that returns a failure without saving removes the clone its add made", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-arm-"));
    try {
      // arrange: the dependency's add also drops the root's project record from
      // the snapshot, so the root member finds its marketplace in neither scope.
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = await seedProjectRootWithUserDependency(cwd);
      const stateBefore = await readFile(projectLocations.stateJsonPath);
      const cloneDir = path.join(projectLocations.extensionRoot, "sources", "deps-mp");
      const settled: SettledAdd[] = [];
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceAdd: stubMarketplaceAdd({
          name: "deps-mp",
          sourceRoot,
          cloneDir,
          settled,
          afterRecord: (state) => {
            delete state.marketplaces["mp"];
          },
        }),
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A marketplace operation has failed.\n\n⊘ mp [project] (failed) {marketplace not added}",
          severity: "error",
        },
      ]);
      assert.equal(await pathExists(cloneDir), false);
      assert.deepStrictEqual(await readFile(projectLocations.stateJsonPath), stateBefore);
      assert.deepStrictEqual(settled, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-06 / LAYER-07: a dependency whose marketplace add fails is named as the failing member", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-dep-throw-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      await seedProjectRootWithUserDependency(cwd);
      const stateBefore = await readFile(projectLocations.stateJsonPath);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceAdd: {
          record: () => Promise.reject(new Error("clone refused")),
          settle: () => Promise.reject(new Error("a failed install settles nothing")),
        },
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.deepStrictEqual(notifications, [
        {
          message:
            "Some plugin operations have failed.\n\n● mp [project]\n  ⊘ hello (failed) {dependency failed}\n  ⊘ some-other-plugin@deps-mp (failed)\n    cause: clone refused",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await readFile(projectLocations.stateJsonPath), stateBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-07 / LAYER-07: a clone a failure arm cannot remove goes to the debug log", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-arm-leak-"));
    const lockedDir = path.join(cwd, "locked");
    try {
      // arrange
      const sourceRoot = await seedProjectRootWithUserDependency(cwd);
      await mkdir(lockedDir);
      const cloneDir = path.join(lockedDir, "deps-mp");
      const { ctx, run } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceAdd: stubMarketplaceAdd({
          name: "deps-mp",
          sourceRoot,
          cloneDir,
          settled: [],
          lockParent: true,
          afterRecord: (state) => {
            delete state.marketplaces["mp"];
          },
        }),
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.deepStrictEqual(logged, [
        `[hooks] install saved no state; failed to clean up marketplace final clone ${path.basename(cloneDir)} at ${path.basename(cloneDir)}: ${(await removalFailure(cloneDir)).replaceAll(cloneDir, path.basename(cloneDir))}`,
      ]);
    } finally {
      await chmod(lockedDir, 0o755);
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-07 / LAYER-07: a config write-back failure after a path-source add saves nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-path-writeback-"));
    const projectLocations = locationsFor("project", cwd);
    try {
      // arrange: a read-only `.pi/` refuses the project config file, while the
      // extension root inside it stays writable for the lock.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "user-mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
      });
      await mkdir(projectLocations.extensionRoot, { recursive: true });
      await chmod(projectLocations.scopeRoot, 0o555);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.equal((outcome.error as NodeJS.ErrnoException).code, "EACCES");
      assert.equal(await pathExists(projectLocations.stateJsonPath), false);
      assert.equal(await pathExists(projectLocations.baseConfigJsonPath), false);
    } finally {
      await chmod(projectLocations.scopeRoot, 0o755);
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-07 / D-03-INV / D-SEED-01: a saved install settles each marketplace it added, after the save", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-settle-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = await seedProjectRootWithUserDependency(cwd);
      const settled: SettledAdd[] = [];
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        marketplaceAdd: stubMarketplaceAdd({
          name: "deps-mp",
          sourceRoot,
          cloneDir: path.join(projectLocations.extensionRoot, "sources", "deps-mp"),
          settled,
        }),
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(settled, [{ scope: "project", name: "deps-mp", saved: true }]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** D-SG-22 / D-MF-04: the note a github add of `deps-mp` records. */
const DEPS_ADD_NOTE = { note: "via-https", url: "https://github.com/acme/deps-mp.git" } as const;

/**
 * D-SG-22 / D-MF-04: `seam`, whose `record` first records the clone note a
 * github clone of the added marketplace would, then runs `record` itself.
 */
function notingAdd(seam: MarketplaceAddSeam): MarketplaceAddSeam {
  return {
    record: (args) => {
      args.cloneNotes?.record("any subject", DEPS_ADD_NOTE);
      return seam.record(args);
    },
    settle: seam.settle,
  };
}

test("D-SG-22 / D-MF-04: an install names its dependency marketplace's add clone on a block after its own", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-note-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = await seedProjectRootWithUserDependency(cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        transportContext: defaultPluginTransportContext({}),
        marketplaceAdd: notingAdd(
          stubMarketplaceAdd({
            name: "deps-mp",
            sourceRoot,
            cloneDir: path.join(projectLocations.extensionRoot, "sources", "deps-mp"),
            settled: [],
          }),
        ),
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(notifications[0]?.message.split("\n"), [
        "● mp [project]",
        "  ● hello v0.0.1 (installed)",
        "  ● some-other-plugin@deps-mp v0.0.1 (installed)",
        "",
        "● deps-mp [project]",
        "  Cloning via HTTPS: https://github.com/acme/deps-mp.git",
        "",
        "/reload to pick up changes",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-SG-22 / D-MF-04: an install whose dependency marketplace add fails names that add's clone on its block", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-add-note-fail-"));
    try {
      // arrange
      await seedProjectRootWithUserDependency(cwd);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        transportContext: defaultPluginTransportContext({}),
        marketplaceAdd: notingAdd({
          record: () => Promise.reject(new Error("clone refused")),
          settle: () => Promise.reject(new Error("a failed install settles nothing")),
        }),
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.deepStrictEqual(notifications[0]?.message.split("\n"), [
        "Some plugin operations have failed.",
        "",
        "● mp [project]",
        "  ⊘ hello (failed) {dependency failed}",
        "  ⊘ some-other-plugin@deps-mp (failed)",
        "    cause: clone refused",
        "",
        "● deps-mp [project]",
        "  Cloning via HTTPS: https://github.com/acme/deps-mp.git",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * LAYER-07: `hello@mp` depends on `some-other-plugin@deps-mp`, and the user
 * scope alone records both path marketplaces. Returns their source trees.
 */
async function seedUserRootWithUserDependency(
  cwd: string,
): Promise<{ readonly mpSource: string; readonly depsSource: string }> {
  const depsSource = path.join(cwd, "deps-mp-src");
  const mpSource = path.join(cwd, "mp-src");
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: depsSource,
    marketplaceName: "deps-mp",
    pluginName: "some-other-plugin",
    scope: "user",
  });
  const userRoot = locationsFor("user", cwd).extensionRoot;
  const depsRecord = (await loadState(userRoot)).marketplaces["deps-mp"];
  assert.ok(depsRecord);
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: mpSource,
    marketplaceName: "mp",
    pluginName: "hello",
    scope: "user",
    declareDependencies: true,
    dependencyMarketplace: "deps-mp",
    allowedDependencyMarketplaces: ["deps-mp"],
  });
  const userState = await loadState(userRoot);
  userState.marketplaces["deps-mp"] = depsRecord;
  await saveState(userRoot, userState);
  return { mpSource, depsSource };
}

/** The bytes `saveConfig` writes for `config`. */
function configBytes(config: object): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

test("LAYER-07 / D-04-02: a project install declares the dependency marketplace it added and no dependency plugin key", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-declare-dep-mp-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const { mpSource, depsSource } = await seedUserRootWithUserDependency(cwd);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.equal(
        await readFile(projectLocations.baseConfigJsonPath, "utf8"),
        configBytes({
          schemaVersion: 1,
          marketplaces: { mp: { source: mpSource }, "deps-mp": { source: depsSource } },
          plugins: { "hello@mp": {} },
        }),
      );
      assert.equal(await pathExists(projectLocations.localConfigJsonPath), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-07 / WB-01: a --local project install declares the dependency marketplace it added in the local config", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-declare-dep-mp-local-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const { mpSource, depsSource } = await seedUserRootWithUserDependency(cwd);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.equal(
        await readFile(projectLocations.localConfigJsonPath, "utf8"),
        configBytes({
          schemaVersion: 1,
          marketplaces: { mp: { source: mpSource }, "deps-mp": { source: depsSource } },
          plugins: { "hello@mp": {} },
        }),
      );
      assert.equal(await pathExists(projectLocations.baseConfigJsonPath), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-07 / UAT-05: a --local project install declares no dependency marketplace the base config declares", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-declare-dep-mp-base-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const { mpSource } = await seedUserRootWithUserDependency(cwd);
      const baseBytes = configBytes({
        schemaVersion: 1,
        marketplaces: { "deps-mp": { source: "./declared" } },
      });
      await mkdir(projectLocations.scopeRoot, { recursive: true });
      await writeFile(projectLocations.baseConfigJsonPath, baseBytes);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(
        [
          await readFile(projectLocations.localConfigJsonPath, "utf8"),
          await readFile(projectLocations.baseConfigJsonPath, "utf8"),
        ],
        [
          configBytes({
            schemaVersion: 1,
            marketplaces: { mp: { source: mpSource } },
            plugins: { "hello@mp": {} },
          }),
          baseBytes,
        ],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09 / LAYER-07: an orchestrated project install that adds a dependency marketplace writes no config", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-declare-dep-mp-orchestrated-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      await seedUserRootWithUserDependency(cwd);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      const projectState = await loadState(projectLocations.extensionRoot);
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(
        [
          Object.keys(projectState.marketplaces).sort(),
          await pathExists(projectLocations.baseConfigJsonPath),
          await pathExists(projectLocations.localConfigJsonPath),
        ],
        [["deps-mp", "mp"], false, false],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * MISS-01: `a@alpha` in a project marketplace permits `beta`, which only the
 * user scope records and whose `b` is the missing dependency. Returns the
 * user-scope tree of `beta`.
 */
async function seedMissingDependencyFromUserMarketplace(cwd: string): Promise<string> {
  const sourceRoot = path.join(cwd, "beta-user-src");
  await seedPathMarketplaceWithPlugin({
    cwd,
    scope: "user",
    marketplaceRoot: sourceRoot,
    marketplaceName: "beta",
    pluginName: "b",
  });
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "alpha-project-src"),
    marketplaceName: "alpha",
    pluginName: "a",
    preInstall: true,
    allowedDependencyMarketplaces: ["beta"],
  });
  return sourceRoot;
}

test("MISS-01 / LAYER-07: the missing-dependency install settles the marketplace it added", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-add-settle-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = await seedMissingDependencyFromUserMarketplace(cwd);
      const settled: SettledAdd[] = [];
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
        marketplaceAdd: stubMarketplaceAdd({
          name: "beta",
          sourceRoot,
          cloneDir: path.join(projectLocations.extensionRoot, "sources", "beta"),
          settled,
        }),
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(settled, [{ scope: "project", name: "beta", saved: true }]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MISS-01 / WR-07: a failed missing-dependency install removes the clone its add made", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-add-throw-"));
    try {
      // arrange
      const projectLocations = locationsFor("project", cwd);
      const sourceRoot = await seedMissingDependencyFromUserMarketplace(cwd);
      const stateBefore = await readFile(projectLocations.stateJsonPath);
      const cloneDir = path.join(projectLocations.extensionRoot, "sources", "beta");
      const settled: SettledAdd[] = [];
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
        marketplaceAdd: stubMarketplaceAdd({
          name: "beta",
          sourceRoot,
          cloneDir,
          settled,
          emptyManifest: true,
        }),
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.equal(
        outcome.cause,
        'Plugin "b" not found in marketplace "beta".\n\ncause: Plugin "b" not found in marketplace "beta".',
      );
      assert.equal(await pathExists(cloneDir), false);
      assert.deepStrictEqual(await readFile(projectLocations.stateJsonPath), stateBefore);
      assert.deepStrictEqual(settled, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * Fails the per-plugin ledger at `commands` and makes the `skills` undo throw
 * `undoError` after it runs. The outer cascade's phases are named by member
 * key, so they pass through untouched.
 */
function failAfterSkillsWithUndoFault(
  transactionControl: InstallTransactionControl,
  undoError: Error,
): () => void {
  const originalRunPhases = transactionControl.runPhases;
  transactionControl.runPhases = <C>(phases: readonly Phase<C>[], ctx: C) =>
    originalRunPhases(
      phases.map((phase): Phase<C> => {
        if (phase.name === "skills") {
          return {
            ...phase,
            undo: async (phaseCtx: C) => {
              await phase.undo?.(phaseCtx);
              throw undoError;
            },
          };
        }

        if (phase.name === "commands") {
          return { ...phase, do: () => Promise.reject(new Error("commands phase failed")) };
        }

        return phase;
      }),
      ctx,
    );
  return () => {
    transactionControl.runPhases = originalRunPhases;
  };
}

test("REC-06: a missing-dependency install whose own ledger cannot finish an undo reports the rollback partial", async () => {
  await withHermeticHome(async ({ installMissingDependency, transactionControl, root }) => {
    const { cwd } = await seedCatalogScope(root, { widget: { version: "1.0.0" } });
    const undoError = new Error("skills undo failed");
    const restore = failAfterSkillsWithUndoFault(transactionControl, undoError);
    try {
      // arrange
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "widget",
        ranges: [],
        requiredBy: "app@mp",
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.deepStrictEqual(outcome.rollbackPartials, [
        { phase: "skills", msg: undoError.message, cause: undoError },
      ]);
      const state = await loadState(locationsFor("project", cwd).extensionRoot);
      assert.equal(state.marketplaces["mp"]?.plugins["widget"], undefined);
    } finally {
      restore();
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-01 / D-04-04: an orchestrated install records its cascade dependency undeclared, and the next reload keeps it", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-orchestrated-"));
    try {
      // arrange: the reconcile shape. The user declares the parent only --
      // `hello@mp` -- and the cascade installs `some-other-plugin@mp` with it.
      // `runInstallCascade` runs on EVERY install, orchestrated or not, so the
      // record is written either way, and D-04-02 declares the dependency on
      // neither arm.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });

      const { loadConfig, saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      await saveConfig(
        locations.baseConfigJsonPath,
        {
          schemaVersion: 1,
          marketplaces: { mp: { source: "./mp-src" } },
          plugins: { "hello@mp": { enabled: true } },
        },
        locations.scopeRoot,
      );

      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { createApplyReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts");
      const applyReconcile = createApplyReconcile({ loadState });
      async function reconcilePass(): Promise<void> {
        const pass = makeCtx();
        await applyReconcile({
          ctx: pass.ctx,
          run: pass.run,
          cwd,
          scope: "project",
          completionCache: createCompletionCache(),
          hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
        });
        assert.deepEqual(
          pass.notifications.filter((n) => n.severity === "error"),
          [],
        );
      }

      // act
      await reconcilePass();

      // assert: both records exist, and the dependency is NOT declared
      // (D-04-02): the config names the user's own entry and nothing else. The
      // dependency's record carries `provenance: "dependency"`, which is what
      // keeps it out of `buildUninstallBucket`'s sweep (D-04-05).
      const installed = await loadState(locations.extensionRoot);
      assert.deepEqual(Object.keys(installed.marketplaces["mp"]?.plugins ?? {}).sort(), [
        "hello",
        "some-other-plugin",
      ]);
      const declared = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(declared.status, "valid");
      if (declared.status === "valid") {
        assert.deepEqual(
          declared.config.plugins,
          { "hello@mp": { enabled: true } },
          "the user's own entry is untouched and no dependency key joins it",
        );
      }

      // act: the next `resources_discover`.
      const { merged } = await loadMergedScopeConfig(locations);
      const planned = planReconcile(merged, installed, "project");

      // assert: nothing is planned for removal (CR-01). A planner that read
      // the config alone would tear the dependency down while its parent stays
      // installed and broken.
      assert.deepEqual(planned.pluginsToUninstall, []);
      await reconcilePass();
      const converged = await loadState(locations.extensionRoot);
      assert.deepEqual(
        Object.keys(converged.marketplaces["mp"]?.plugins ?? {}).sort(),
        ["hello", "some-other-plugin"],
        "the dependency survives the reload that follows the install",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-05 / CMP-3: a dependency adopted from a user-scope marketplace survives the project reload that follows the install", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0405-adopted-"));
    try {
      // arrange: `marketplace add` ran at user scope for `deps-mp`, which holds
      // the dependency, and `mp` is a project-scope marketplace whose `hello`
      // names `some-other-plugin@deps-mp`. The install targets project, so the
      // cascade resolves the dependency through the CMP-3 fallback and adds
      // `deps-mp` to the project. The project config declares `deps-mp` beside
      // `mp` and gives the dependency plugin no key (LAYER-07, D-04-02).
      const projectLocations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "deps-mp-src"),
        marketplaceName: "deps-mp",
        pluginName: "some-other-plugin",
        scope: "user",
        skills: [{ sourceName: "tool" }],
      });
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        dependencyMarketplace: "deps-mp",
        allowedDependencyMarketplaces: ["deps-mp"],
      });
      const install = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx: install.ctx,
        run: install.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(outcome.status, "installed");
      const installed = await loadState(projectLocations.extensionRoot);
      assert.equal(
        installed.marketplaces["deps-mp"]?.plugins["some-other-plugin"]?.provenance,
        "dependency",
        "the cascade recorded the dependency under its own, adopted marketplace",
      );
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const declared = await loadConfig(projectLocations.baseConfigJsonPath);
      assert.equal(declared.status, "valid");
      if (declared.status === "valid") {
        assert.deepEqual(
          [
            Object.keys(declared.config.marketplaces ?? {}),
            Object.keys(declared.config.plugins ?? {}),
          ],
          [["mp", "deps-mp"], ["hello@mp"]],
          "the install declares the marketplace it added for the dependency and no dependency key",
        );
      }

      // act: the next `resources_discover`.
      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { createApplyReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts");
      const applyReconcile = createApplyReconcile({ loadState });
      const { merged } = await loadMergedScopeConfig(projectLocations);
      const planned = planReconcile(merged, installed, "project");
      const reload = makeCtx();
      await applyReconcile({
        ctx: reload.ctx,
        run: reload.run,
        cwd,
        scope: "project",
        completionCache: createCompletionCache(),
        hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      });

      // assert: neither teardown path names the adopted marketplace or the
      // dependency under it (D-04-05), and the pass leaves every record exactly
      // as the install wrote it (the pass stamps its own extension version on
      // the document, which is why the comparison is over the records).
      assert.deepEqual(
        {
          marketplacesToRemove: planned.marketplacesToRemove,
          pluginsToUninstall: planned.pluginsToUninstall,
        },
        { marketplacesToRemove: [], pluginsToUninstall: [] },
      );
      assert.deepEqual(
        reload.notifications,
        [{ message: "Apply: nothing to change." }],
        "a converged pass has nothing to change",
      );
      assert.deepStrictEqual(
        (await loadState(projectLocations.extensionRoot)).marketplaces,
        installed.marketplaces,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("DFEN-04 / D-04-02: an orchestrated cascade whose root lands disabled declares the disabled root and not the dependency", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-orchestrated-disabled-"));
    try {
      // arrange: the parent's marketplace entry defaults to disabled, so the
      // orchestrated install applies the default and the root lands disabled
      // while its dependency installs enabled.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        entryDefaultEnabled: false,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert: DFEN-04 -- the root ran to completion and then unstaged, so
      // it changed no resources and reports the disabled landing.
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        landedDisabled: true,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      });
      const declared = await loadConfig(locations.baseConfigJsonPath);
      assert.strictEqual(declared.status, "valid");
      if (declared.status === "valid") {
        assert.deepStrictEqual(declared.config.plugins, {
          "hello@mp": { enabled: false },
        });
      }

      const installed = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(
        {
          hello: installed.marketplaces["mp"]?.plugins["hello"]?.enabled,
          "some-other-plugin": installed.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled,
        },
        { hello: false, "some-other-plugin": true },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// D-NBC-04 / RST-07: `honorDeclaredDisabled` lands a declared `enabled: false`
// root disabled through DFEN-04's disable cascade and writes no config.
// ───────────────────────────────────────────────────────────────────────────

interface DeclaredLanding {
  readonly outcome: unknown;
  readonly recordedEnabled: boolean | undefined;
  readonly base: string | undefined;
  readonly local: string | undefined;
}

/** The bytes of `filePath`, or `undefined` when it does not exist. */
async function bytesOrAbsent(filePath: string): Promise<string | undefined> {
  return (await pathExists(filePath)) ? readFile(filePath, "utf8") : undefined;
}

/**
 * Seeds `hello@mp` (manifest default disabled) under a project scope, writes
 * the given config layers, runs one orchestrated install with
 * `honorDeclaredDisabled`, and reads back the outcome, the record, and both
 * config files.
 */
async function installHonoringDeclaration(
  installPlugin: InstallTestOwner["installPlugin"],
  layers: { readonly base?: string; readonly local?: string },
  options: {
    readonly local?: boolean;
    readonly reviewedDisabled?: boolean;
    readonly declaredKey?: string;
  },
): Promise<DeclaredLanding> {
  const cwd = await mkdtemp(path.join(tmpdir(), "install-honor-declared-"));
  try {
    const locations = locationsFor("project", cwd);
    await seedPathMarketplaceWithPlugin({
      cwd,
      entryDefaultEnabled: false,
      marketplaceRoot: path.join(cwd, "mp-src"),
      marketplaceName: "mp",
      pluginName: "hello",
      skills: [{ sourceName: "tool" }],
    });
    if (layers.base !== undefined) {
      await writeFile(locations.baseConfigJsonPath, layers.base);
    }

    if (layers.local !== undefined) {
      await writeFile(locations.localConfigJsonPath, layers.local);
    }

    const { ctx, run } = makeCtx();
    const outcome = await installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "hello",
      notifications: { mode: "orchestrated" },
      honorDeclaredDisabled: true,
      ...options,
    });
    return {
      outcome,
      recordedEnabled: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "hello"
      ]?.enabled,
      base: await bytesOrAbsent(locations.baseConfigJsonPath),
      local: await bytesOrAbsent(locations.localConfigJsonPath),
    };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

const DISABLED_DECLARATION = '{"schemaVersion":1,"plugins":{"hello@mp":{"enabled":false}}}\n';
const BARE_DECLARATION = '{"schemaVersion":1,"plugins":{"hello@mp":{}}}\n';

test("a reviewed disabled install cannot be enabled by a later declaration", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const layers = { base: BARE_DECLARATION };

    // act
    const landing = await installHonoringDeclaration(installPlugin, layers, {
      reviewedDisabled: true,
    });

    // assert
    assert.equal(landing.recordedEnabled, false);
    assert.equal(landing.base, BARE_DECLARATION);
  });
});

test("D-NBC-04 / RST-03: an install that honors a declared disabled entry lands disabled and writes no config", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const layers = { base: DISABLED_DECLARATION.replace("hello@mp", "hello@alias") };

    // act
    const landing = await installHonoringDeclaration(installPlugin, layers, {
      declaredKey: "hello@alias",
    });

    // assert
    assert.deepStrictEqual(landing, {
      outcome: {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        landedDisabled: true,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      },
      recordedEnabled: false,
      base: layers.base,
      local: undefined,
    });
  });
});

test("D-NBC-04 / RST-07: with --local the local layer's disabled entry wins and neither file changes", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const layers = { base: BARE_DECLARATION, local: DISABLED_DECLARATION };

    // act
    const landing = await installHonoringDeclaration(installPlugin, layers, { local: true });

    // assert
    assert.deepStrictEqual(landing, {
      outcome: {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        landedDisabled: true,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      },
      recordedEnabled: false,
      base: BARE_DECLARATION,
      local: DISABLED_DECLARATION,
    });
  });
});

test("D-NBC-04: a bare entry lands enabled when no default-enabled stamp is asked for", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const layers = { base: BARE_DECLARATION };

    // act
    const landing = await installHonoringDeclaration(installPlugin, layers, {});

    // assert
    assert.deepStrictEqual(landing, {
      outcome: {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      },
      recordedEnabled: true,
      base: BARE_DECLARATION,
      local: undefined,
    });
  });
});

test("CMP-3 / D-03-08: a project install off a user-scope marketplace resolves a same-marketplace dependency", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cmp3-dep-"));
    try {
      // arrange: `marketplace add` ran at its default user scope, and the
      // install targets project. The dependency is a SIBLING in that same
      // marketplace, so the walk's own catalog read resolves it through the
      // CMP-3 fallback -- the guard must admit the marketplaces this install
      // can READ, not the raw project-scope key set.
      const projectLocations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "user-mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert: the user HAS added the marketplace and installing `hello`
      // alone works, so refusing the sibling would be a resolution bug wearing
      // the D-03-08 trust refusal's message.
      assert.equal(outcome.status, "installed");
      assert.doesNotMatch(notifications[0]?.message ?? "", /marketplace/i);
      const projectAfter = await loadState(projectLocations.extensionRoot);
      assert.deepEqual(
        Object.keys(projectAfter.marketplaces["mp"]?.plugins ?? {}).sort(),
        ["hello", "some-other-plugin"],
        "the dependency lands in the requesting plugin's own scope",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CMP-4 / PI-16: user-target install cannot source a project-only marketplace", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cmp4-"));
    try {
      // arrange
      const userLocations = locationsFor("user", cwd);
      const projectLocations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "project-mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "user",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // ATTR-01 / SCOPE-01 / M1: a user-target install cannot source a
      // project-only marketplace and the CMP-3 fallback is user->? only (it
      // does NOT fall back project, so the user-target miss is terminal).
      // The marketplace is "not added in user", surfaced via the standalone
      // `marketplace-not-added` variant with the `[user]` bracket and the
      // scope-qualified reason naming where the container actually sits --
      // NOT `{not in manifest}` on a plugin row.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A marketplace operation has failed.\n\n⊘ mp [user] (failed) {marketplace not added to user scope}",
          severity: "error",
        },
      ]);

      const userAfter = await loadState(userLocations.extensionRoot);
      const projectAfter = await loadState(projectLocations.extensionRoot);
      assert.equal(userAfter.marketplaces["mp"], undefined);
      assert.equal(projectAfter.marketplaces["mp"]?.plugins["hello"], undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PI-17: same plugin may be installed in both user and project target scopes", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi17-"));
    try {
      // arrange
      const userLocations = locationsFor("user", cwd);
      const projectLocations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "user-mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
        preInstall: true,
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // V2 byte form: bare marketplace header + plugin row at 2-space
      // indent.
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);

      const userAfter = await loadState(userLocations.extensionRoot);
      const projectAfter = await loadState(projectLocations.extensionRoot);
      assert.ok(userAfter.marketplaces["mp"]?.plugins["hello"] !== undefined);
      assert.ok(projectAfter.marketplaces["mp"]?.plugins["hello"] !== undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Bridge ordering sanity (PI-9 corollary) -- state record reflects all 4 bridges
// ───────────────────────────────────────────────────────────────────────────

test("PI-9 corollary: empty plugin (no skills/commands/agents/mcp) -> V2 emits reload-hint structurally on installed status", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-pi9b-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "0.1.0",
        // SNM-34 D-23-01: plugin.json wins over entry.version. Align the
        // seeded plugin.json version with the entry so the rendered byte form
        // stays v0.1.0 (this test exercises the reload-hint trigger, not
        // version precedence).
        pluginJsonVersion: "0.1.0",
        // No skills, commands, agents, or mcpServers.
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["hello"];
      assert.ok(record !== undefined, "state record must be present");
      assert.deepEqual([...record.resources.skills], []);
      assert.deepEqual([...record.resources.prompts], []);
      assert.deepEqual([...record.resources.agents], []);
      assert.deepEqual([...record.resources.mcpServers], []);

      // The reload-hint is emitted structurally from the
      // `installed` status per D-16-12; there is no MSG-RH-1 noop-gate
      // ("suppress when nothing was staged"). The trigger ladder
      // is per-variant, not per-cascade-outcome resource count. The
      // resourcesChanged field on InstallPluginOutcome still tracks
      // whether anything was staged for downstream cascade consumers.
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ● hello v0.1.0 (installed)\n\n/reload to pick up changes" },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Marker presence in staged agent (sanity for PI-9 agent phase output)
// ───────────────────────────────────────────────────────────────────────────

test("Sanity: staged agent target carries the AG-5 owned-agent marker", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-marker-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [{ sourceName: "bot" }],
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const agentPath = path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
      const body = await readFile(agentPath, "utf8");
      assert.ok(
        body.includes(GENERATED_AGENT_MARKER),
        `staged agent must include AG-5 owned-agent marker; got: ${body}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Rollback undo body tests: verify each bridge's undo path removes its
// staged artifacts when a later phase fails.
// ───────────────────────────────────────────────────────────────────────────

test("Rollback-skills-undo: skills committed then commands phase fails -> skill target removed", async (t) => {
  // Gap: skillsPhase.undo body -- unstagePluginSkills called when skills
  // committed but a later phase (commands) fails with a non-containment error.
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-undo-skills-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        commands: [{ sourceName: "deploy" }],
      });

      // Pre-create a FILE at commandsStagingDir so that mkdir inside it
      // fails with ENOTDIR when the commands phase tries to create a UUID
      // staging sub-directory. This is a non-PathContainmentError, so the
      // phase ledger triggers rollback of skills (the only phase that ran).
      await mkdir(path.dirname(locations.commandsStagingDir), { recursive: true });
      await writeFile(locations.commandsStagingDir, "not-a-dir");

      const { ctx, run, notifications } = makeCtx();
      const cacheDrops = observeCompletionDrops(t, completionCache);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Install must fail.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");

      // Skills undo: the committed skill dir must have been removed.
      const skillTarget = path.join(locations.skillsTargetDir, "hello-tool");
      assert.equal(
        await pathExists(skillTarget),
        false,
        "skills undo must remove the committed skill dir",
      );

      // No state record persisted.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
      assert.deepStrictEqual(cacheDrops, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Rollback-commands-undo: commands committed then agents phase fails -> command target removed", async () => {
  // Gap: commandsPhase.undo body -- unstagePluginCommands called when
  // commands committed but a later phase (agents) fails.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-undo-cmds-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        commands: [{ sourceName: "deploy" }],
        agents: [{ sourceName: "bot" }],
      });

      // Pre-create a FILE at agentsStagingDir so that mkdir inside it
      // fails with ENOTDIR when the agents phase tries to create staging.
      await mkdir(path.dirname(locations.agentsStagingDir), { recursive: true });
      await writeFile(locations.agentsStagingDir, "not-a-dir");

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Install must fail.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");

      // Commands undo: the committed command file must have been removed.
      const commandTarget = path.join(locations.promptsTargetDir, "hello:deploy.md");
      assert.equal(
        await pathExists(commandTarget),
        false,
        "commands undo must remove the committed command file",
      );

      // No state record persisted.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Rollback-agents-undo: agents committed then mcp phase fails -> agent target removed", async () => {
  // Gap: agentsPhase.undo body -- unstagePluginAgents called when agents
  // committed but the mcp phase fails (mcp-adapter.json is a directory, so
  // readFile on it gets EISDIR -- a non-PathContainmentError that causes
  // the mcp phase to throw and triggers rollback of agents).
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-undo-agents-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [{ sourceName: "bot" }],
        mcpServers: { server1: { command: "node" } },
      });

      // Pre-create a DIRECTORY at mcpAdapterJsonPath so readMcpConfigDoc gets
      // EISDIR (which is not silenced) -- making prepareStageMcpServers
      // throw a non-PathContainmentError.
      await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
      await mkdir(locations.mcpAdapterJsonPath, { recursive: true });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      // Install must fail.
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");

      // Agents undo: the committed agent file must have been removed.
      const agentTarget = path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md");
      assert.equal(
        await pathExists(agentTarget),
        false,
        "agents undo must remove the committed agent file",
      );

      // No state record persisted.
      const after = await loadState(locations.extensionRoot);
      assert.equal("hello" in (after.marketplaces["mp"]?.plugins ?? {}), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Orchestrated mode: classifyInstallFailure branches
// ───────────────────────────────────────────────────────────────────────────

test("Orchestrated-PI-3: plugin not found -> outcome.status 'failed' with not-found cause, no notification fired", async () => {
  // Gap: classifyInstallFailure path when mode='orchestrated' and the plugin
  // is not in the manifest -> returns { status: 'failed', cause: '...' }.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-pi3-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "real-plugin",
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "ghost-plugin",
        notifications: { mode: "orchestrated" },
      });

      // assert
      // No direct notification in orchestrated mode.
      assert.deepStrictEqual(notifications, []);

      // Outcome carries the failure status with the cause string.
      assert.equal(outcome.status, "failed");
      assert.ok("cause" in outcome && typeof outcome.cause === "string");
      assert.match((outcome as { cause: string }).cause, /not found in marketplace/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Orchestrated-PI-4: non-installable plugin -> outcome.status 'uninstallable', no notification", async (t) => {
  // Gap: classifyInstallFailure path for 'is not installable' branch.
  // SG-TRN-07: the github source clones with system git, so the base points
  // it at a closed loopback port and no request leaves the machine.
  setGitHubBaseUrl(t, "https://127.0.0.1:9");
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-pi4-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        rawSourceOverride: { source: "github", repo: "anthropics/some-repo" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.equal(outcome.status, "failed");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Orchestrated-PI-5: already installed -> outcome.status 'already-installed', no notification", async () => {
  // Gap: classifyInstallFailure path for 'already installed' branch.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-pi5-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        preInstall: true,
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.equal(outcome.status, "failed");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Orchestrated-success: success path returns typed outcome, fires no notifications", async () => {
  // Gap: orchestrated success path -- no notifySuccess call; outcome has
  // status='installed' and resourcesChanged=true when resources were staged.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-ok-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.equal(outcome.status, "installed");
      assert.ok("resourcesChanged" in outcome);
      assert.equal((outcome as { resourcesChanged: boolean }).resourcesChanged, true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Orchestrated mode: post-commit warning collection
// ───────────────────────────────────────────────────────────────────────────

test("retry proof: install: completion-cache maintenance failure stays installed and retry is idempotent", async (t) => {
  // A failed cache drop goes to the debug log only (SCACHE-05), so the outcome
  // has no warning. The install stays committed, and the retry answers that the
  // plugin is already installed.
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-cache-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      const cacheFilePath = await locations.pluginCacheFile("mp");
      const firstSchedule: string[] = [];
      let cacheFault = true;
      const originalDrop = completionCache.dropMarketplaceCache.bind(completionCache);
      t.mock.method(completionCache, "dropMarketplaceCache", async (target: string) => {
        assert.strictEqual(target, cacheFilePath);
        firstSchedule.push(
          cacheFault ? "post-commit:completion-cache:failed" : "post-commit:completion-cache:ok",
        );
        if (cacheFault) {
          throw new Error("cache maintenance denied");
        }

        await originalDrop(target);
      });

      const manifestBytes = await readFile(manifestPath, "utf8");
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstTree = await retryTree(locations.scopeRoot);
      cacheFault = false;
      const second = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(first, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assertRetryFailure(second, 'Plugin "hello" is already installed in marketplace "mp".');
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, ["post-commit:completion-cache:failed"]);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/hello-tool/",
        "pi-claude-marketplace/resources/skills/hello-tool/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
      assert.strictEqual(firstStateBytes, await readFile(locations.stateJsonPath, "utf8"));
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hello?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: [],
          skills: ["hello-tool"],
          workflows: [],
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("install keeps a completion-cache maintenance failure silent in standalone mode", async (t) => {
  await withHermeticHome(async ({ completionCache, hooksRuntime, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cache-silent-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      const cacheDrops: ObservedCompletionDrop[] = [];
      t.mock.method(
        completionCache,
        "dropMarketplaceCache",
        (cacheFilePath: string): Promise<void> => {
          cacheDrops.push({ cacheFilePath });
          return Promise.reject(new Error("cache maintenance denied"));
        },
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes" },
      ]);
      assert.deepStrictEqual(cacheDrops, [
        {
          cacheFilePath: await locations.pluginCacheFile("mp"),
        },
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hello?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: [],
          skills: ["hello-tool"],
          workflows: [],
        },
      );
      assert.deepStrictEqual(hooksRuntime.getRoutingBucket("PreToolUse"), []);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "claude-plugins.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hello/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/hello-tool/",
        "pi-claude-marketplace/resources/skills/hello-tool/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("retry proof: install: plugin-data-dir maintenance failure stays installed and retry is idempotent", async () => {
  // Gap: orchestrated variant of AS-6 -- pluginDataDir mkdir failure appends
  // 'data dir creation deferred' to postCommitWarnings instead of calling
  // notifyWarning directly.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-data-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      const pluginDataDir = await locations.pluginDataDir("mp", "hello");
      await mkdir(path.dirname(pluginDataDir), { recursive: true });
      await chmod(path.dirname(pluginDataDir), 0o555);
      const denied = await mkdir(pluginDataDir, { recursive: true }).catch((error: unknown) => {
        const errno = error as NodeJS.ErrnoException;
        assert.strictEqual(errno.code, "EACCES");
        return errno.message;
      });

      const manifestBytes = await readFile(manifestPath, "utf8");
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstTree = await retryTree(locations.scopeRoot);
      await chmod(path.dirname(pluginDataDir), 0o755);
      const second = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(first, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        postCommitWarnings: [
          `Plugin "hello" installed; data dir creation deferred at ${pluginDataDir}: ${denied}`,
        ],
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assertRetryFailure(second, 'Plugin "hello" is already installed in marketplace "mp".');
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/hello-tool/",
        "pi-claude-marketplace/resources/skills/hello-tool/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
      assert.strictEqual(firstStateBytes, await readFile(locations.stateJsonPath, "utf8"));
    } finally {
      const locations = locationsFor("project", cwd);
      await chmod(path.join(locations.dataRoot, "mp"), 0o755).catch(() => undefined);
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("Orchestrated-agent-foreign: agentForeignFailures -> postCommitWarnings has preserved-file message", async () => {
  // Gap: agentForeignFailures loop in orchestrated mode -- the AS-7
  // foreign-content message is appended to postCommitWarnings instead of
  // firing notifyWarning directly.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orch-foreign-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        agents: [{ sourceName: "new-bot" }],
      });

      // Pre-seed a foreign agent file (no marker) at the target path and
      // a matching agents-index entry so the bridge's prepare detects it as
      // a foreign-preserved row.
      await mkdir(locations.extensionRoot, { recursive: true });
      await mkdir(locations.agentsDir, { recursive: true });
      const foreignAgentName = "pi-claude-marketplace-hello-bot";
      const foreignAgentPath = path.join(locations.agentsDir, `${foreignAgentName}.md`);
      await writeFile(foreignAgentPath, "---\nname: foreign\n---\n\nNo marker.\n");

      await writeFile(
        locations.agentsIndexPath,
        JSON.stringify({
          schemaVersion: 1,
          agents: [
            {
              plugin: "hello",
              marketplace: "mp",
              sourceAgent: "bot",
              generatedName: foreignAgentName,
              sourcePath: "/orig/bot.md",
              targetPath: foreignAgentPath,
              sourceHash: "deadbeef",
              droppedFields: [],
              droppedTools: [],
              warnings: [],
              ...sameGrantForms(PLAIN_BLOCK),
            },
          ],
        }),
      );

      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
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
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: false,
        postCommitWarnings: [
          `Plugin "hello" installed; 1 pre-existing agent file(s) preserved on disk: ${foreignAgentName}: target ${foreignAgentPath} is missing the generated marker`,
          "[new-bot] source description was missing or empty -- using fallback",
        ],
      });
      assert.strictEqual(
        await readFile(foreignAgentPath, "utf8"),
        "---\nname: foreign\n---\n\nNo marker.\n",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-03-INV :: install invalidates plugin cache for the target marketplace", async (t) => {
  // The install changes the plugin's row from available to installed, so the
  // cache drop follows the state save.
  await withHermeticHome(async ({ completionCache, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d03inv-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        skills: [{ sourceName: "tool" }],
      });

      const pluginCachePath = await locations.pluginCacheFile("mp");
      const unrelatedCachePath = await locations.pluginCacheFile("unrelated");
      await mkdir(path.dirname(pluginCachePath), { recursive: true });
      await writeFile(pluginCachePath, "stale\n", "utf8");
      await writeFile(unrelatedCachePath, "unrelated\n", "utf8");
      const cacheDrops = observeCompletionDrops(t, completionCache, async () => {
        const record = (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hello;
        assert.ok(record !== undefined, "the durable state save must precede cache invalidation");
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(cacheDrops, [{ cacheFilePath: pluginCachePath }]);
      assert.equal(await pathExists(pluginCachePath), false);
      assert.equal(await readFile(unrelatedCachePath, "utf8"), "unrelated\n");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PHOOK-04 -- partial-hook `install --partial` stages a STRICT SUBSET of the
// source `hooks.json`: the dropped event / matcher group is absent from the
// written file, while the supported group is present. The bridge stages
// `parseHooksConfig.value` (the pure filtered subset), so the staged file can
// never carry a dropped handler (PHOOK-04 containment invariant). No source
// change to install-outcome.ts / stage.ts -- the subset is inherited from the partition.
// ───────────────────────────────────────────────────────────────────────────

test("PHOOK-04: install --partial stages a strict-subset hooks.json -- dropped PermissionRequest event absent, supported PostToolUse group present", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-phook04-event-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hook-plugin",
        skills: [{ sourceName: "helper-skill" }],
        // A supported PostToolUse(Edit) group plus a non-bucket-A `PermissionRequest`
        // event. The partition keeps the PostToolUse group and drops the whole
        // PermissionRequest event (event-level drop, D-71-01).
        hooksJson: {
          hooks: {
            PostToolUse: [
              { matcher: "Edit", hooks: [{ type: "command", command: "echo posttooluse" }] },
            ],
            PermissionRequest: [{ hooks: [{ type: "command", command: "echo notification" }] }],
          },
        },
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hook-plugin",
        partial: true,
      });

      // assert
      // Read the staged file the bridge wrote and assert the strict-subset
      // property: the dropped `PermissionRequest` event is ABSENT, the supported
      // `PostToolUse` group is PRESENT (PHOOK-04 / V5 output containment).
      // The bridge stages the bare events map (`parseHooksConfig` unwraps the
      // `{hooks:{...}}` wrapper and returns the filtered subset).
      const stagedPath = path.join(locations.hooksDir, "hook-plugin", "hooks.json");
      const staged = JSON.parse(await readFile(stagedPath, "utf8")) as Record<string, unknown>;
      assert.ok("PostToolUse" in staged, "supported PostToolUse group must be staged");
      assert.equal(
        "PermissionRequest" in staged,
        false,
        "dropped PermissionRequest event must NOT be staged",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PHOOK-04 / D-71-02: install --partial drops only the unsupportable matcher group within a supported event", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-phook04-matcher-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hook-plugin",
        skills: [{ sourceName: "helper-skill" }],
        // One supported event with a clean Edit group and an invalid regex
        // group: the partition keeps the Edit group and drops only the
        // `[` group (intra-event matcher-group partition, D-71-02).
        hooksJson: {
          hooks: {
            PreToolUse: [
              { matcher: "Edit", hooks: [{ type: "command", command: "echo edit" }] },
              { matcher: "[", hooks: [{ type: "command", command: "echo invalid" }] },
            ],
          },
        },
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hook-plugin",
        partial: true,
      });

      // assert
      const stagedPath = path.join(locations.hooksDir, "hook-plugin", "hooks.json");
      const staged = JSON.parse(await readFile(stagedPath, "utf8")) as {
        PreToolUse: { matcher?: string }[];
      };
      // The event survives with ONLY the supportable Edit group; the dropped
      // invalid `[` group is absent (strict subset within the kept event).
      assert.equal(staged.PreToolUse.length, 1);
      assert.equal(staged.PreToolUse[0]?.matcher, "Edit");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// SEV-01 / SEV-02 / D-71-06 -- the partial-hook plugin now resolves
// `partially-available`, so it flows through the partial-degradation gates
// with no severity-layer source change: WITHOUT `--partial` it blocks at error
// severity carrying the `--partial` hint (SEV-02); WITH `--partial` it degrades
// to an info `partially-installed` row with NO summary line (SEV-01 / D-71-06).
// ───────────────────────────────────────────────────────────────────────────

test("SEV-01 / SEV-02 / FSTAT-07 / D-71-06: partial-hook install blocks without --partial (error + hint), degrades to info partially-installed with --partial", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-phook-sev-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hook-plugin",
        skills: [{ sourceName: "helper-skill" }],
        hooksJson: {
          hooks: {
            PostToolUse: [
              { matcher: "Edit", hooks: [{ type: "command", command: "echo posttooluse" }] },
            ],
            PermissionRequest: [{ hooks: [{ type: "command", command: "echo notification" }] }],
          },
        },
      });

      // act
      // SEV-02: no `--partial`. The `partially-available` verdict blocks the
      // install at error severity and the row points at `--partial`. Nothing is
      // staged and no state record is written (the opt-in is never implied).
      const noForce = makeCtx();
      await installPlugin({
        ctx: noForce.ctx,
        run: noForce.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hook-plugin",
      });

      // assert
      assert.equal(noForce.notifications.length, 1);
      assert.equal(noForce.notifications[0]?.severity, "error");
      // SEV-02 / XSURF-01 contract: the partially-available verdict renders
      // the resolver-state-driven `(partially-available)` row at error severity
      // and carries the `--partial` hint trailer (consistent with how `list` /
      // `info` describe the same plugin). IN-02 / RSTATE-05: the failure row
      // renders the typed `{unsupported hooks}` marker -- byte-identical to the
      // success / list / info surfaces -- because the resolver threads its typed
      // `unsupported[]` list onto the thrown `PluginShapeError` and the composer
      // narrows it via the shared `narrowUnsupportedKinds` path (the `hooks`
      // kind carries no structural `notes` entry, so the typed list is its only
      // reason source).
      assert.match(
        noForce.notifications[0]?.message ?? "",
        /hook-plugin \(partially-available\) \{unsupported hooks\}/,
      );
      assert.match(
        noForce.notifications[0]?.message ?? "",
        /Re-run with --partial to install the supported components\./,
      );
      const stagedPath = path.join(locations.hooksDir, "hook-plugin", "hooks.json");
      await assert.rejects(readFile(stagedPath, "utf8"), "a bare install must stage nothing");
      const afterBlocked = await loadState(locations.extensionRoot);
      assert.equal(
        "hook-plugin" in (afterBlocked.marketplaces["mp"]?.plugins ?? {}),
        false,
        "a bare install must not record the plugin",
      );

      // act
      // SEV-01 / D-71-06: with `--partial` the supported components install, the
      // PermissionRequest event degrades, and the success row reads `(partially-installed)
      // {unsupported hooks}` at info severity with NO summary line (the body
      // begins at the marketplace header, not a `... failed.` / `... attention.`
      // summary). FSTAT-07: the row reads `partially-installed`.
      const forced = makeCtx();
      await installPlugin({
        ctx: forced.ctx,
        run: forced.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hook-plugin",
        partial: true,
      });

      // assert
      assert.equal(forced.notifications.length, 1);
      const forcedMsg = forced.notifications[0]?.message ?? "";
      assert.notEqual(forced.notifications[0]?.severity, "error");
      assert.notEqual(forced.notifications[0]?.severity, "warning");
      assert.match(forcedMsg, /\(partially-installed\)/);
      assert.match(forcedMsg, /\{unsupported hooks\}/);
      assert.ok(
        forcedMsg.startsWith("●"),
        "info partially-installed body starts at the mp header, no summary line",
      );
      const afterForced = await loadState(locations.extensionRoot);
      assert.ok(
        "hook-plugin" in (afterForced.marketplaces["mp"]?.plugins ?? {}),
        "a partial install must record the plugin",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WB-01/WB-02 write-back, --local, WR-09, CFG-03
// ──────────────────────────────────────────────────────────────────────────

test("WB-01: standalone install writes the plugin entry to claude-plugins.json", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const cfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(cfg.status, "valid");
      if (cfg.status === "valid") {
        // Patch is `{}` per D-04 (consume-time default for `enabled`).
        assert.deepEqual(cfg.config.plugins?.["hello@mp"], {});
      }

      // Local config MUST NOT be touched on the base-target path.
      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-03-05 / D-04-02: a cascade dependency lands in the parent's scope and stays out of the parent's config file", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-declare-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const userLocations = locationsFor("user", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert: D-03-05 -- the dependency's record lives in the requesting
      // plugin's scope, as a dependency, and in no other scope.
      const projectAfter = await loadState(locations.extensionRoot);
      const userAfter = await loadState(userLocations.extensionRoot);
      assert.deepStrictEqual(
        {
          projectScope: projectAfter.marketplaces["mp"]?.scope,
          projectPlugins: Object.keys(projectAfter.marketplaces["mp"]?.plugins ?? {}).sort(),
          dependencyProvenance:
            projectAfter.marketplaces["mp"]?.plugins["some-other-plugin"]?.provenance,
          userPlugins: Object.keys(userAfter.marketplaces["mp"]?.plugins ?? {}),
        },
        {
          projectScope: "project",
          projectPlugins: ["hello", "some-other-plugin"],
          dependencyProvenance: "dependency",
          userPlugins: [],
        },
      );

      // assert: D-04-02 -- the whole written document, so a stray key or a
      // second file would show up here. The config names the requesting
      // plugin alone; the dependency's record, not a declaration, is what
      // keeps `buildUninstallBucket` from planning its removal on the next
      // `resources_discover`.
      assert.equal(
        await readFile(locations.baseConfigJsonPath, "utf8"),
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {}\n  }\n}\n',
      );
      await assert.rejects(stat(locations.localConfigJsonPath), /ENOENT/);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * D-04-01: the persisted document, read back as raw JSON rather than through
 * `loadState`, so the assertion sees the bytes a later build will load -- the
 * loader would silently rebuild `schemaVersion` on the way in.
 */
async function readPersistedProvenance(
  stateJsonPath: string,
  marketplace: string,
): Promise<{ schemaVersion: unknown; provenance: Record<string, unknown> }> {
  const persisted = JSON.parse(await readFile(stateJsonPath, "utf8")) as {
    schemaVersion: unknown;
    marketplaces: Record<string, { plugins: Record<string, { provenance?: unknown }> }>;
  };
  const plugins = persisted.marketplaces[marketplace]?.plugins ?? {};
  return {
    schemaVersion: persisted.schemaVersion,
    provenance: Object.fromEntries(
      Object.entries(plugins).map(([name, record]) => [name, record.provenance]),
    ),
  };
}

test("D-04-01: a cascade records its root as explicit and its dependency as a dependency", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0401-cascade-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(await readPersistedProvenance(locations.stateJsonPath, "mp"), {
        schemaVersion: STATE_SCHEMA_VERSION,
        provenance: { hello: "explicit", "some-other-plugin": "dependency" },
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-01: a plugin declaring no dependencies records its single member as explicit", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0401-standalone-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(await readPersistedProvenance(locations.stateJsonPath, "mp"), {
        schemaVersion: STATE_SCHEMA_VERSION,
        provenance: { hello: "explicit" },
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-01: a direct install stays a direct install when a later plugin declares it", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0401-ratchet-"));
    try {
      // arrange: install the dependency by name first, then snapshot the WHOLE
      // record it wrote. The cascade that follows must leave every field of it
      // alone, not only `provenance` -- a snapshot of one field would pass
      // against a cascade that rewrote the rest.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });
      const directRecord = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "some-other-plugin"
      ];
      assert.ok(directRecord !== undefined, "the direct install succeeded, so its record exists");
      const directSnapshot = structuredClone(directRecord);

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["some-other-plugin"],
        directSnapshot,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * D-04-07: seed a marketplace whose `hello` declares `some-other-plugin`, run
 * the cascade so the dependency is recorded as such, and hand back the whole
 * state document as it stands before the promotion. Every case below compares
 * the AFTER document against this one, so a promotion that touched any other
 * field or any other record would show up in the diff.
 */
async function seedDependencyInstalled(
  cwd: string,
  installPlugin: InstallOperation,
  /**
   * D-04-07: seed the dependency with unsupported kinds and install the
   * cascade under `--partial`, so its record is partially installed
   * (`compatibility.installable: false`) -- the record whose promotion needs
   * the same consent.
   */
  shape: { readonly partialDependency?: boolean } = {},
): Promise<{
  readonly before: ExtensionState;
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly notifications: NotifyRecord[];
}> {
  const locations = locationsFor("project", cwd);
  const partial = shape.partialDependency === true;
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    skills: [{ sourceName: "tool" }],
    declareDependencies: true,
    siblingPlugins: [
      {
        name: "some-other-plugin",
        ...(partial && { experimental: { themes: "./themes" } }),
      },
    ],
  });
  const { ctx, run, notifications } = makeCtx();
  await installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "hello",
    ...(partial && { partial: true }),
  });
  const before = await loadState(locations.extensionRoot);
  const dependency = before.marketplaces["mp"]?.plugins["some-other-plugin"];
  assert.equal(
    dependency?.provenance,
    "dependency",
    "the cascade recorded the dependency as such, so the promotion has something to promote",
  );
  assert.equal(
    dependency?.compatibility.installable,
    !partial,
    "the dependency's record carries the availability the case asked for",
  );
  notifications.length = 0;
  return { before, ctx, run, notifications };
}

test("installing by name clears only the named plugin from the declined dependencies", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-declined-"));
    try {
      // arrange
      const { extensionRoot } = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });
      await saveState(extensionRoot, {
        ...(await loadState(extensionRoot)),
        declinedOptionalDependencies: ["hello@mp", "hello@elsewhere"],
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual((await loadState(extensionRoot)).declinedOptionalDependencies, [
        "hello@elsewhere",
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("promoting a required dependency by name clears its earlier decline", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "promote-declined-"));
    try {
      // arrange
      const { extensionRoot } = locationsFor("project", cwd);
      const { before, ctx, run } = await seedDependencyInstalled(cwd, installPlugin);
      await saveState(extensionRoot, {
        ...before,
        declinedOptionalDependencies: ["some-other-plugin@mp"],
      });

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.equal((await loadState(extensionRoot)).declinedOptionalDependencies, undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: installing a dependency by name flips its provenance and nothing else in the state document", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-record-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { before, ctx, run } = await seedDependencyInstalled(cwd, installPlugin);
      const marketplaceBefore = before.marketplaces["mp"];
      assert.ok(marketplaceBefore !== undefined);
      const dependencyBefore = marketplaceBefore.plugins["some-other-plugin"];
      assert.ok(dependencyBefore !== undefined);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert: the whole document, so a rewritten version, timestamp or
      // resource list on the promoted record -- or any change to `hello`'s
      // record -- fails here, not only a wrong provenance.
      const expectedState: ExtensionState = {
        ...before,
        marketplaces: {
          ...before.marketplaces,
          mp: {
            ...marketplaceBefore,
            plugins: {
              ...marketplaceBefore.plugins,
              "some-other-plugin": { ...dependencyBefore, provenance: "explicit" },
            },
          },
        },
      };
      assert.deepStrictEqual(await loadState(locations.extensionRoot), expectedState);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: the promotion declares the promoted key and reports one installed row at info severity", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-row-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert: D-04-02 -- the whole config document. The promoted key joins
      // the requesting plugin's, and nothing else is written.
      assert.equal(
        await readFile(locations.baseConfigJsonPath, "utf8"),
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {},\n    "some-other-plugin@mp": {}\n  }\n}\n',
      );
      // assert: the row is an `installed` row carrying the promotion brace, at
      // info severity (the dispatcher passes no severity argument for info),
      // with no summary line and no reload trailer -- nothing was materialized.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ● some-other-plugin v0.0.1 (installed) {already installed, dependency promoted}",
        },
      ]);
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "0.0.1",
        resourcesChanged: false,
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        promoted: true,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: an orchestrated promotion flips the record, writes no declaration and emits nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);
      const configBefore = await readFile(locations.baseConfigJsonPath, "utf8");

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(
        {
          provenance: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
            "some-other-plugin"
          ]?.provenance,
          config: await readFile(locations.baseConfigJsonPath, "utf8"),
          notifications,
          outcome,
        },
        {
          provenance: "explicit",
          config: configBefore,
          notifications: [],
          outcome: {
            status: "installed",
            version: "0.0.1",
            resourcesChanged: false,
            declaresAgents: false,
            declaresMcp: false,
            declaresWorkflows: false,
            promoted: true,
          },
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * D-04-07: the refusal a promotion falls back to, byte for byte, with neither
 * document written -- the already-installed refusal the cascade raises for a
 * plugin it finds recorded.
 */
async function assertPromotionRefused(args: {
  readonly cwd: string;
  readonly installPlugin: InstallOperation;
  readonly seeded: {
    readonly ctx: NotificationContext;
    readonly run: NotificationRun;
    readonly notifications: NotifyRecord[];
  };
  readonly flags: { readonly pinVersionOverride?: string; readonly partial?: boolean };
}): Promise<void> {
  const { cwd, installPlugin, seeded, flags } = args;
  const locations = locationsFor("project", cwd);
  const stateBefore = await readFile(locations.stateJsonPath, "utf8");
  const configBefore = await readFile(locations.baseConfigJsonPath, "utf8");

  const outcome = await installPlugin({
    ctx: seeded.ctx,
    run: seeded.run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "some-other-plugin",
    ...flags,
  });

  assert.deepStrictEqual(
    {
      notifications: seeded.notifications,
      status: outcome.status,
      state: await readFile(locations.stateJsonPath, "utf8"),
      config: await readFile(locations.baseConfigJsonPath, "utf8"),
    },
    {
      notifications: [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ some-other-plugin (failed) {already installed}\n" +
            '    cause: Plugin "some-other-plugin" is already installed in marketplace "mp".',
          severity: "error",
        },
      ],
      status: "failed",
      state: stateBefore,
      config: configBefore,
    },
  );
}

test("D-04-07: a version pin refuses the promotion and the already-installed refusal stands", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-pin-"));
    try {
      // arrange
      const seeded = await seedDependencyInstalled(cwd, installPlugin);

      // act & assert: the pin asks for a version no promotion can deliver, so
      // the record is left a dependency at its recorded version and the
      // refusal names the remedy's precondition -- the plugin is installed.
      await assertPromotionRefused({
        cwd,
        installPlugin,
        seeded,
        flags: { pinVersionOverride: "2.0.0" },
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: promoting a partially installed dependency by name refuses without --partial", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-partial-refused-"));
    try {
      // arrange
      const seeded = await seedDependencyInstalled(cwd, installPlugin, {
        partialDependency: true,
      });

      // act & assert
      await assertPromotionRefused({ cwd, installPlugin, seeded, flags: {} });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: --partial is the consent that promotes a partially installed dependency by name", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-partial-consented-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { before, ctx, run, notifications } = await seedDependencyInstalled(
        cwd,
        installPlugin,
        {
          partialDependency: true,
        },
      );
      const dependencyBefore = before.marketplaces["mp"]?.plugins["some-other-plugin"];
      assert.ok(dependencyBefore !== undefined);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
        partial: true,
      });

      // assert: the same one-field flip the fully-supported record gets, and
      // the same row -- the record's degraded shape is what the flag accepted.
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["some-other-plugin"],
        { ...dependencyBefore, provenance: "explicit" },
      );
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ● some-other-plugin v0.0.1 (installed) {already installed, dependency promoted}",
        },
      ]);
      assert.equal(outcome.status, "installed");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const [copy, flags, change] of [
  ["whole", {}, "another version"],
  ["whole", { partial: true }, "another version"],
  ["partial", { partial: true }, "another version"],
  ["whole", {}, "no catalog entry"],
  ["whole", { partial: true }, "no catalog entry"],
  ["partial", { partial: true }, "no catalog entry"],
] as const) {
  const title = `a ${copy} dependency ${"partial" in flags ? "with" : "without"} --partial`;
  test(`D-04-07: promoting ${title} reads nothing of an offer that has ${change}`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-offer-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        const { before, ctx, run } = await seedDependencyInstalled(cwd, installPlugin, {
          partialDependency: copy === "partial",
        });
        const skill = path.join(locations.skillsTargetDir, "some-other-plugin-tool", "SKILL.md");
        const skillBefore = await readFile(skill, "utf8");
        const marketplaceRoot = path.join(cwd, "mp-src");
        const pluginRoot = path.join(marketplaceRoot, "plugins", "some-other-plugin");
        if (change === "another version") {
          // It also needs a plugin that no marketplace has, and it cannot install whole.
          await writeFile(
            path.join(pluginRoot, ".claude-plugin", "plugin.json"),
            JSON.stringify({
              name: "some-other-plugin",
              version: "2.0.0",
              dependencies: ["nowhere"],
              experimental: { themes: "./themes" },
            }),
          );
          await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), "New body.\n");
        } else {
          await rm(pluginRoot, { recursive: true });
          await writeFile(
            path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
            JSON.stringify({ name: "mp", owner: { name: "o" }, plugins: [] }),
          );
        }

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "some-other-plugin",
          ...flags,
        });

        // assert
        const expected = structuredClone(before);
        const record = expected.marketplaces["mp"]?.plugins["some-other-plugin"];
        assert.ok(record !== undefined);
        record.provenance = "explicit";
        assert.equal(outcome.status, "installed");
        assert.deepStrictEqual(await loadState(locations.extensionRoot), expected);
        assert.equal(await readFile(skill, "utf8"), skillBefore);
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

/**
 * D-04-07: disable the seeded dependency through the real disable verb, so its
 * record carries `enabled: false` with its inventory kept (ENBL-18) and its
 * artifacts are off disk -- the state a promotion of a disabled record starts
 * from. EDEP-02: "hello" (the requesting plugin this fixture installed
 * alongside it) is still enabled and still declares "some-other-plugin", so a
 * STANDALONE disable of it is now correctly refused -- that refusal is not
 * what this fixture means to exercise. Orchestrated mode is the same
 * call-site EDEP-01's own enable cascade uses to bypass its guard
 * (`runEnableCascadeStep` skips identically): it skips EDEP-02's guard AND
 * skips the config write-back (RECON-03), so "some-other-plugin@mp" gets no
 * transient config entry here -- the later install-by-name promotion writes
 * its own entry unconditionally, so the final config bytes are unaffected.
 */
async function disableSeededDependency(
  cwd: string,
  hooksRouting: InstallHooksRouting,
  seeded: { readonly ctx: NotificationContext; readonly run: NotificationRun },
): Promise<void> {
  const { createEnableOperation } =
    await import("../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts");
  const outcome = await createEnableOperation(hooksRouting)({
    ctx: seeded.ctx,
    run: seeded.run,
    cwd,
    scope: "project",
    marketplace: "mp",
    plugin: "some-other-plugin",
    enable: false,
    notifications: { mode: "orchestrated" },
  });
  assert.equal(outcome.status, "disabled", "the disable verb reported once, and not as a failure");
}

test("D-04-07: installing a disabled dependency by name promotes it, re-materializes it and enables it", async () => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-disabled-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { before, ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);
      const dependencyBefore = before.marketplaces["mp"]?.plugins["some-other-plugin"];
      assert.ok(dependencyBefore !== undefined);
      await disableSeededDependency(cwd, hooksRouting, { ctx, run });
      const skillDir = path.join(locations.skillsTargetDir, "some-other-plugin-tool");
      await assert.rejects(stat(skillDir), "the disable took the dependency's skill off disk");

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert: the record is the one the cascade wrote, enabled again and
      // promoted, with its install time kept and its update time moved; the
      // skill is back on disk; the declaration carries the enable path's own
      // `enabled: true`; the row is the promotion row with the reload trailer
      // a re-materialization earns.
      const promoted = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "some-other-plugin"
      ];
      assert.ok(promoted !== undefined);
      assert.ok(promoted.updatedAt > dependencyBefore.updatedAt, "the update time moved");
      assert.deepStrictEqual(promoted, {
        ...dependencyBefore,
        provenance: "explicit",
        updatedAt: promoted.updatedAt,
      });
      await stat(skillDir);
      assert.equal(
        await readFile(locations.baseConfigJsonPath, "utf8"),
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {},\n    "some-other-plugin@mp": {\n      "enabled": true\n    }\n  }\n}\n',
      );
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ● some-other-plugin v0.0.1 (installed) {already installed, dependency promoted}\n\n" +
            "/reload to pick up changes",
        },
      ]);
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        promoted: true,
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07 / GV-01: a promoted dependency keeps the release tag version its record holds", async () => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-tag-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { ctx, run } = await seedDependencyInstalled(cwd, installPlugin);
      await disableSeededDependency(cwd, hooksRouting, { ctx, run });
      const state = await loadState(locations.extensionRoot);
      const dependency = state.marketplaces["mp"]?.plugins["some-other-plugin"];
      assert.ok(dependency !== undefined);
      dependency.resolvedVersion = "0.0.1";
      await saveState(locations.extensionRoot, state);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert
      const promoted = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
        "some-other-plugin"
      ];
      assert.deepStrictEqual(
        [promoted?.provenance, promoted?.enabled, promoted?.resolvedVersion],
        ["explicit", true, "0.0.1"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: a --local promotion of a disabled dependency writes the enable path's own declaration to the local config", async () => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-disabled-local-"));
    try {
      // arrange: `disableSeededDependency` disables orchestrated (RECON-03
      // skips the config write-back), so the base layer's `{ enabled: false }`
      // for the dependency is seeded directly here. A bare local key would
      // leave the base `false` in force (LAYER-09); the promotion enables it
      // on purpose and says so in the layer it writes, which also declares the
      // plugin's marketplace (LAYER-06).
      const locations = locationsFor("project", cwd);
      const { ctx, run } = await seedDependencyInstalled(cwd, installPlugin);
      await disableSeededDependency(cwd, hooksRouting, { ctx, run });
      await writeFile(
        locations.baseConfigJsonPath,
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {},\n    "some-other-plugin@mp": {\n      "enabled": false\n    }\n  }\n}\n',
        "utf8",
      );
      const baseBefore = await readFile(locations.baseConfigJsonPath, "utf8");

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
        local: true,
      });

      // assert
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
          enabled: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
            "some-other-plugin"
          ]?.enabled,
        },
        {
          base: baseBefore,
          local:
            '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "some-other-plugin@mp": {\n      "enabled": true\n    }\n  }\n}\n',
          enabled: true,
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CR-01: the install cascade's re-enable arm overwrites a stale config enabled: false entry", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cr01-reenable-config-"));
    try {
      // arrange: "some-other-plugin" is installed and then disabled STANDALONE
      // while nothing declares it, so the disable verb writes
      // `{ enabled: false }` for it into the config -- exactly the
      // `disable <dep>` (after `disable <dependent>`, per EDEP-02's mandated
      // order) hazard CR-01 covers. "hello" is installed SECOND and declares
      // "some-other-plugin", so the cascade's re-enable arm materializes it.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });
      const { createEnableOperation } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts");
      await createEnableOperation(createHooksRouting(createHooksRuntime(), { readHooksJson }))({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "some-other-plugin",
        enable: false,
      });
      const locations = locationsFor("project", cwd);
      const disabledState = await loadState(locations.extensionRoot);
      assert.equal(
        disabledState.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled,
        false,
        "nothing declared it yet, so the disable stood",
      );
      assert.deepStrictEqual(
        JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")) as unknown,
        {
          schemaVersion: 1,
          marketplaces: { mp: { source: "./mp-src" } },
          plugins: { "some-other-plugin@mp": { enabled: false } },
        },
      );

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      const state = await loadState(locations.extensionRoot);
      assert.equal(state.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled, true);
      const cfg = JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")) as {
        plugins?: Record<string, unknown>;
      };
      assert.deepStrictEqual(cfg.plugins?.["some-other-plugin@mp"], { enabled: true });
      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { emptyReconcilePlan } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts");
      const { merged } = await loadMergedScopeConfig(locations);
      assert.deepStrictEqual(
        planReconcile(merged, state, "project"),
        emptyReconcilePlan("project"),
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CR-06: install hello --local overwrites a base-config stale entry for a re-enabled member", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cr06-reenable-local-"));
    try {
      // arrange: identical seed to CR-01's own case, except the SECOND
      // install (the one that re-enables "some-other-plugin") passes
      // `local: true`. "some-other-plugin"'s stale `enabled: false` entry
      // still lives in the base config -- nothing about its own declaring file
      // changes -- so the member write must find it by declaration, not by
      // the root's own `--local` flag.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });
      const { createEnableOperation } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts");
      await createEnableOperation(createHooksRouting(createHooksRuntime(), { readHooksJson }))({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "some-other-plugin",
        enable: false,
      });
      const locations = locationsFor("project", cwd);
      const disabledState = await loadState(locations.extensionRoot);
      assert.equal(
        disabledState.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled,
        false,
        "nothing declared it yet, so the disable stood",
      );

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      const state = await loadState(locations.extensionRoot);
      assert.equal(state.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled, true);
      const baseCfg = JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")) as {
        plugins?: Record<string, unknown>;
      };
      assert.deepStrictEqual(baseCfg.plugins?.["some-other-plugin@mp"], { enabled: true });
      const localCfg = JSON.parse(await readFile(locations.localConfigJsonPath, "utf8")) as {
        plugins?: Record<string, unknown>;
      };
      assert.deepStrictEqual(localCfg.plugins, { "hello@mp": {} });
      const { loadMergedScopeConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { emptyReconcilePlan } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts");
      const { merged } = await loadMergedScopeConfig(locations);
      assert.deepStrictEqual(
        planReconcile(merged, state, "project"),
        emptyReconcilePlan("project"),
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CR-01: the install cascade's re-enable arm leaves a member with no config entry untouched", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cr01-reenable-no-entry-"));
    try {
      // arrange: "some-other-plugin" is installed and then disabled
      // ORCHESTRATED (RECON-03 skips the config write-back), so its config
      // entry never gains an `enabled` value at all -- D-04-02: no config
      // file gains a key for a dependency the user never asked for by
      // name. "hello" is installed FRESH afterward and declares
      // "some-other-plugin", so the cascade's re-enable arm materializes
      // it, and the config write-back must leave the entry exactly as it
      // was.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });
      const locations = locationsFor("project", cwd);
      const configAfterInstall = JSON.parse(
        await readFile(locations.baseConfigJsonPath, "utf8"),
      ) as {
        plugins?: Record<string, unknown>;
      };
      assert.deepStrictEqual(configAfterInstall.plugins?.["some-other-plugin@mp"], {});
      const { createEnableOperation } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts");
      await createEnableOperation(createHooksRouting(createHooksRuntime(), { readHooksJson }))({
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "some-other-plugin",
        enable: false,
        notifications: { mode: "orchestrated" },
      });
      const disabledState = await loadState(locations.extensionRoot);
      assert.equal(
        disabledState.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled,
        false,
        "the orchestrated disable stood",
      );

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert: the record is re-enabled, but the config entry -- which
      // never said `enabled: false` -- is untouched.
      const state = await loadState(locations.extensionRoot);
      assert.equal(state.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled, true);
      const cfg = JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")) as {
        plugins?: Record<string, unknown>;
      };
      assert.deepStrictEqual(cfg.plugins?.["some-other-plugin@mp"], {});
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-04-07: a plugin already recorded as a direct install still fails with the already-installed refusal", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-d0407-explicit-"));
    try {
      // arrange: `hello` is installed by name, so its record is explicit; the
      // second install by name is D-04-07's empty case and must refuse exactly
      // as it does for any other repeat install.
      const locations = locationsFor("project", cwd);
      const { ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);
      const stateBefore = await readFile(locations.stateJsonPath, "utf8");
      const configBefore = await readFile(locations.baseConfigJsonPath, "utf8");

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert: the refusal's bytes, and no write to either document.
      assert.deepStrictEqual(
        {
          notifications,
          status: outcome.status,
          state: await readFile(locations.stateJsonPath, "utf8"),
          config: await readFile(locations.baseConfigJsonPath, "utf8"),
        },
        {
          notifications: [
            {
              message:
                "A plugin operation has failed.\n\n" +
                "● mp [project]\n" +
                "  ⊘ hello (failed) {already installed}\n" +
                '    cause: Plugin "hello" is already installed in marketplace "mp".',
              severity: "error",
            },
          ],
          status: "failed",
          state: stateBefore,
          config: configBefore,
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-01 / D-01-32: a dependency declared only in the plugin's own manifest installs", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-ownmanifest-"));
    try {
      // arrange: the marketplace ENTRY declares nothing, and only the plugin's
      // own manifest names the dependency. A lookup that read the entry alone
      // would install `hello` by itself and this case would pass vacuously.
      const locations = locationsFor("project", cwd);
      const marketplaceRoot = path.join(cwd, "mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "hello", ".claude-plugin", "plugin.json"),
        JSON.stringify({
          name: "hello",
          version: "0.0.1",
          dependencies: [{ name: "some-other-plugin", version: "*" }],
        }),
      );
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert: both plugins recorded, and only the parent's key declared in
      // its own config file (D-04-02) -- whole values, never one filtered row.
      const after = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(Object.keys(after.marketplaces["mp"]?.plugins ?? {}).sort(), [
        "hello",
        "some-other-plugin",
      ]);
      assert.equal(
        await readFile(locations.baseConfigJsonPath, "utf8"),
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {}\n  }\n}\n',
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WB-01: --local routes the write to claude-plugins.local.json; base config untouched", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-local-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status === "valid") {
        assert.deepEqual(localCfg.config.plugins?.["hello@mp"], {});
      }

      // Base MUST be untouched.
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09 / T-56-03-01: orchestrated-mode install SKIPS write-back (neither file created)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-orch-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.equal(outcome.status, "installed");

      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");
      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// WB-01 / LAYER-04 -- the flag alone picks the layer the install stamps.
// ───────────────────────────────────────────────────────────────────────────

test("WB-01 / LAYER-04: a flagless install of a plugin no layer declares stamps the base layer, local not created", async () => {
  // The majority path -- the shape every fresh `/claude:plugin install` has.
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-undeclared-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(baseCfg.status, "valid");
      if (baseCfg.status === "valid") {
        assert.deepEqual(baseCfg.config.plugins?.["hello@mp"], { enabled: false });
      }

      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WB-01 / LAYER-05: an install with --local of a plugin only the base layer declares, not yet installed, declares it in the local layer", async () => {
  // The flag names the layer the install writes. The plugin is not installed,
  // so the install materializes it and declares it in the local layer, leaving
  // the base declaration as it was.
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-flag-wins-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      const { loadConfig, saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      await saveConfig(
        locations.baseConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": { enabled: true } } },
        locations.scopeRoot,
      );

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
        local: true,
      });

      // assert
      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status === "valid") {
        assert.deepEqual(localCfg.config.plugins?.["hello@mp"], {});
      }

      // The base entry keeps its pre-call value.
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(baseCfg.status, "valid");
      if (baseCfg.status === "valid") {
        assert.deepEqual(baseCfg.config.plugins?.["hello@mp"], { enabled: true });
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// LAYER-05 / D-MF-03 -- a plugin is installed once per scope, and each layer
// may declare it. An install into one layer while the other layer installed
// the plugin only adds the declaration.
// ───────────────────────────────────────────────────────────────────────────

const BASE_LAYER_DECLARING_MP =
  '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  }\n}\n';

const LAYER_DECLARING_HELLO =
  '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {}\n  }\n}\n';

/**
 * LAYER-05: `hello` installed by name into one layer of the project scope.
 * The base layer declares the marketplace beforehand, so a flagless install
 * under it is never the FIX-03 refusal.
 */
async function seedInstalledInOneLayer(
  cwd: string,
  installPlugin: InstallOperation,
  seed: { readonly local: boolean; readonly landsDisabled?: boolean },
): Promise<{
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly notifications: NotifyRecord[];
}> {
  const locations = locationsFor("project", cwd);
  await seedPathMarketplaceWithPlugin({
    cwd,
    marketplaceRoot: path.join(cwd, "mp-src"),
    marketplaceName: "mp",
    pluginName: "hello",
    skills: [{ sourceName: "tool" }],
    ...(seed.landsDisabled === true && { entryDefaultEnabled: false }),
  });
  await writeFile(locations.baseConfigJsonPath, BASE_LAYER_DECLARING_MP);
  const { ctx, run, notifications } = makeCtx();
  const outcome = await installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "hello",
    local: seed.local,
    ...(seed.landsDisabled === true && { applyDefaultEnabled: true }),
  });
  assert.equal(outcome.status, "installed", "the seeded install landed");
  notifications.length = 0;
  return { ctx, run, notifications };
}

/** LAYER-05: every ledger run the install makes, counted on the real ledger. */
function countLedgerRuns(transactionControl: InstallTransactionControl): { count: number } {
  const runs = { count: 0 };
  transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) => {
    runs.count += 1;
    return runPhases(phases, ctx);
  };

  return runs;
}

/** LAYER-05: both layer configs and the state document, read as bytes. */
async function projectScopeBytes(cwd: string): Promise<{
  readonly base: string | undefined;
  readonly local: string | undefined;
  readonly state: string;
  readonly stateMtimeMs: number;
}> {
  const locations = locationsFor("project", cwd);
  const optional = async (file: string): Promise<string | undefined> =>
    (await pathExists(file)) ? readFile(file, "utf8") : undefined;
  return {
    base: await optional(locations.baseConfigJsonPath),
    local: await optional(locations.localConfigJsonPath),
    state: await readFile(locations.stateJsonPath, "utf8"),
    stateMtimeMs: (await stat(locations.stateJsonPath)).mtimeMs,
  };
}

for (const direction of [
  {
    title:
      "an install with --local of a plugin the base layer installed declares it in the local layer and installs nothing",
    installedLocal: false,
    reason: "already installed in base layer",
    after: (before: Awaited<ReturnType<typeof projectScopeBytes>>) => ({
      ...before,
      local: LAYER_DECLARING_HELLO,
    }),
  },
  {
    title:
      "a flagless install of a plugin the local layer installed declares it in the base layer and installs nothing",
    installedLocal: true,
    reason: "already installed in local layer",
    after: (before: Awaited<ReturnType<typeof projectScopeBytes>>) => ({
      ...before,
      base: LAYER_DECLARING_HELLO,
    }),
  },
]) {
  test(`LAYER-05: ${direction.title}`, async () => {
    await withHermeticHome(async ({ installPlugin, transactionControl }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-layer05-noop-"));
      try {
        // arrange
        const { ctx, run, notifications } = await seedInstalledInOneLayer(cwd, installPlugin, {
          local: direction.installedLocal,
        });
        const before = await projectScopeBytes(cwd);
        const ledgerRuns = countLedgerRuns(transactionControl);

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          local: !direction.installedLocal,
        });

        // assert: the target layer gains the declaration (and the marketplace
        // it lacked), the other layer and the state document keep their bytes,
        // and no ledger ran.
        assert.deepStrictEqual(
          {
            notifications,
            outcome,
            files: await projectScopeBytes(cwd),
            ledgerRuns: ledgerRuns.count,
          },
          {
            notifications: [
              { message: `● mp [project]\n  ⊘ hello v0.0.1 (skipped) {${direction.reason}}` },
            ],
            outcome: {
              status: "installed",
              version: "0.0.1",
              resourcesChanged: false,
              declaresAgents: false,
              declaresMcp: false,
              declaresWorkflows: false,
            },
            files: direction.after(before),
            ledgerRuns: 0,
          },
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("LAYER-05: a disabled plugin the base layer installed takes the same no-op and stays disabled", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-layer05-disabled-"));
    try {
      // arrange: the plugin's own declaration lands it disabled, so the base
      // layer holds `enabled: false` and the record is disabled.
      const { ctx, run, notifications } = await seedInstalledInOneLayer(cwd, installPlugin, {
        local: false,
        landsDisabled: true,
      });
      const before = await projectScopeBytes(cwd);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert: the local layer declares the plugin without `enabled`, so the
      // base `enabled: false` still decides (LAYER-09), and the disabled
      // record is untouched.
      assert.deepStrictEqual(
        { notifications, files: await projectScopeBytes(cwd) },
        {
          notifications: [
            {
              message:
                "● mp [project]\n  ⊘ hello v0.0.1 (skipped) {already installed in base layer}",
            },
          ],
          files: { ...before, local: LAYER_DECLARING_HELLO },
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-05: a version pin keeps the already-installed failure and changes nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-layer05-pin-"));
    try {
      // arrange
      const { ctx, run, notifications } = await seedInstalledInOneLayer(cwd, installPlugin, {
        local: false,
      });
      const before = await projectScopeBytes(cwd);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
        pinVersionOverride: "2.0.0",
      });

      // assert
      assert.deepStrictEqual(
        { notifications, status: outcome.status, files: await projectScopeBytes(cwd) },
        {
          notifications: [
            {
              message:
                "A plugin operation has failed.\n\n" +
                "● mp [project]\n" +
                "  ⊘ hello (failed) {already installed}\n" +
                '    cause: Plugin "hello" is already installed in marketplace "mp".',
              severity: "error",
            },
          ],
          status: "failed",
          files: before,
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-09 / LAYER-05: an orchestrated install never takes the no-op and writes no layer", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-layer05-orchestrated-"));
    try {
      // arrange
      const { ctx, run, notifications } = await seedInstalledInOneLayer(cwd, installPlugin, {
        local: false,
      });
      const before = await projectScopeBytes(cwd);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(
        { notifications, status: outcome.status, files: await projectScopeBytes(cwd) },
        { notifications: [], status: "failed", files: before },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-05 / D-04-07: a dependency record the other layer declares is promoted, not taken as the no-op", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-layer05-dependency-"));
    try {
      // arrange: a hand edit declares the dependency in the base layer.
      const locations = locationsFor("project", cwd);
      const { ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);
      await writeFile(
        locations.baseConfigJsonPath,
        '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  },\n  "plugins": {\n    "hello@mp": {},\n    "some-other-plugin@mp": {}\n  }\n}\n',
      );

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
        local: true,
      });

      // assert
      assert.deepStrictEqual(
        {
          notifications,
          provenance: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
            "some-other-plugin"
          ]?.provenance,
        },
        {
          notifications: [
            {
              message:
                "● mp [project]\n" +
                "  ● some-other-plugin v0.0.1 (installed) {already installed, dependency promoted}",
            },
          ],
          provenance: "explicit",
        },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const arm of [
  { configSource: "local" as const, tmpPrefix: "install-wb01-orch-local-" },
  { configSource: "base" as const, tmpPrefix: "install-wb01-orch-base-" },
]) {
  test(`WB-01 / UAT-05: the orchestrated stamp targets the ${arm.configSource} config, unchanged`, async () => {
    // The reconcile apply path passes `local: op.configSource === "local"`, and
    // the argument that this arm cannot move is airtight: a "local" source sets
    // the flag, and a "base" source implies the key is ABSENT from the local
    // config, because a local entry would have made the merged source "local"
    // (CFG-02). There is no third case. An argument is not a test, though, and
    // this is the arm a future change to `configSource` could break silently.
    //
    // The end-to-end half -- planner through apply through the on-disk file --
    // is owned by the reconcile suite's DFEN-04 / D-102-04 base-declared and
    // locally-declared stamp cases. This asserts the narrower orchestrator
    // fact: given the flag the apply path derives, the stamp lands in the file
    // it lands in today. The two are not duplicates.
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), arm.tmpPrefix));
      try {
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "hello",
          entryDefaultEnabled: false,
          skills: [{ sourceName: "tool" }],
        });

        const { loadConfig, saveConfig } =
          await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
        const declaringPath =
          arm.configSource === "local"
            ? locations.localConfigJsonPath
            : locations.baseConfigJsonPath;
        const otherPath =
          arm.configSource === "local"
            ? locations.baseConfigJsonPath
            : locations.localConfigJsonPath;
        await saveConfig(
          declaringPath,
          { schemaVersion: 1, plugins: { "hello@mp": {} } },
          locations.scopeRoot,
        );

        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
          applyDefaultEnabled: true,
          local: arm.configSource === "local",
          notifications: { mode: "orchestrated" },
        });

        // assert
        assert.equal(outcome.status, "installed");
        assert.deepEqual(notifications, []);

        const declaringCfg = await loadConfig(declaringPath);
        assert.equal(declaringCfg.status, "valid");
        if (declaringCfg.status === "valid") {
          assert.deepEqual(declaringCfg.config.plugins?.["hello@mp"], { enabled: false });
        }

        // The other file is never created: the orchestrated arm writes ONE
        // entry to ONE file and skips the batched write-back entirely (WR-09).
        assert.equal((await loadConfig(otherPath)).status, "absent");
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("WB-01: marketplace-not-added FAILED arm does NOT write back; config untouched", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-fail-"));
    try {
      const locations = locationsFor("project", cwd);
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "ghost-mp",
        plugin: "any",
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");
      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CFG-03 / T-56-03-04: invalid config aborts install; basename-only cause; state untouched", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wb01-cfg03-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      // Seed an invalid base config so CFG-03 fires.
      await mkdir(path.dirname(locations.baseConfigJsonPath), { recursive: true });
      await writeFile(locations.baseConfigJsonPath, "{ not valid json", "utf8");

      // WR-04: the abort must not rewrite state.json at
      // all -- bytes AND mtime stable (no-save abort discipline).
      const statePath = path.join(locations.extensionRoot, "state.json");
      const stateBytesPre = await readFile(statePath, "utf8");
      const stateMtimePre = (await stat(statePath)).mtimeMs;

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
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
      // Basename only -- no absolute path leak.
      assert.ok(
        !note.message.includes(locations.baseConfigJsonPath),
        `MUST NOT leak absolute baseConfigJsonPath, got: ${note.message}`,
      );

      // State was NOT mutated.
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"], undefined);

      // WR-04: state.json bytes + mtime unchanged on the CFG-03 abort.
      assert.equal(await readFile(statePath, "utf8"), stateBytesPre);
      assert.equal((await stat(statePath)).mtimeMs, stateMtimePre);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CFG-03: an invalid local layer aborts a flagless install and changes nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cfg03-local-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        entryDefaultEnabled: false,
        skills: [{ sourceName: "tool" }],
      });

      // The local layer cannot be read (a truncated mid-save write; an EACCES
      // or a schema violation arrive through the same `invalid` arm), so what
      // it declares is unknowable. It may declare the plugin's `enabled` or its
      // marketplace, so the install stops instead of reading it as empty.
      await mkdir(path.dirname(locations.localConfigJsonPath), { recursive: true });
      await writeFile(
        locations.localConfigJsonPath,
        '{"plugins": {"hello@mp": {"enabled": tru',
        "utf8",
      );

      const statePath = path.join(locations.extensionRoot, "state.json");
      const stateBytesPre = await readFile(statePath, "utf8");
      const stateMtimePre = (await stat(statePath)).mtimeMs;

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        applyDefaultEnabled: true,
      });

      // assert
      assert.equal(notifications.length, 1);
      const note = notifications[0]!;
      assert.match(note.message, /\{invalid manifest\}/);
      // The row names the file that could not be read -- the one the user has
      // to repair -- not the file the stamp would have landed in.
      assert.match(
        note.message,
        /claude-plugins\.local\.json/,
        "the abort must name the unreadable local config",
      );
      assert.ok(
        !note.message.includes(locations.localConfigJsonPath),
        `MUST NOT leak the absolute path, got: ${note.message}`,
      );

      // Nothing was written anywhere: no base config was created, no state
      // mutation, and the no-save abort discipline holds byte for byte.
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"], undefined);
      assert.equal(await readFile(statePath, "utf8"), stateBytesPre);
      assert.equal((await stat(statePath)).mtimeMs, stateMtimePre);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/** FIX-03: declare the seeded `mp` in the local config only, as `marketplace add --local` does. */
async function declareMarketplaceLocally(localConfigJsonPath: string): Promise<string> {
  const localBytes =
    '{\n  "schemaVersion": 1,\n  "marketplaces": {\n    "mp": {\n      "source": "./mp-src"\n    }\n  }\n}\n';
  await mkdir(path.dirname(localConfigJsonPath), { recursive: true });
  await writeFile(localConfigJsonPath, localBytes, "utf8");
  return localBytes;
}

test("FIX-03: a flagless install under a marketplace only the local config declares is refused and writes nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fix03-refused-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      const localBytes = await declareMarketplaceLocally(locations.localConfigJsonPath);
      const statePath = path.join(locations.extensionRoot, "state.json");
      const stateBytes = await readFile(statePath, "utf8");
      const stateMtime = (await stat(statePath)).mtimeMs;
      const treeBefore = await retryTree(locations.scopeRoot);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "failed",
        error: new MarketplaceInLocalLayerOnlyError("mp"),
        cause:
          "The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed) {marketplace in local layer only}\n" +
            "    cause: The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
          severity: "error",
        },
      ]);
      await assert.rejects(readFile(locations.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
      assert.strictEqual(await readFile(locations.localConfigJsonPath, "utf8"), localBytes);
      assert.strictEqual(await readFile(statePath, "utf8"), stateBytes);
      assert.strictEqual((await stat(statePath)).mtimeMs, stateMtime);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), treeBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FIX-03: installing a recorded dependency by name under a local-only marketplace is refused before the promotion", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fix03-promotion-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { before, ctx, run, notifications } = await seedDependencyInstalled(cwd, installPlugin);
      await rm(locations.baseConfigJsonPath);
      await declareMarketplaceLocally(locations.localConfigJsonPath);

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ some-other-plugin (failed) {marketplace in local layer only}\n" +
            "    cause: The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(await loadState(locations.extensionRoot), before);
      await assert.rejects(readFile(locations.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FIX-03: install --local under a marketplace only the local config declares installs and declares the plugin locally", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fix03-local-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      await declareMarketplaceLocally(locations.localConfigJsonPath);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
      });
      assert.deepStrictEqual(JSON.parse(await readFile(locations.localConfigJsonPath, "utf8")), {
        schemaVersion: 1,
        marketplaces: { mp: { source: "./mp-src" } },
        plugins: { "hello@mp": {} },
      });
      await assert.rejects(readFile(locations.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("LAYER-06: an install whose marketplace no source can declare in the target layer is refused and writes nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-undeclarable-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      const statePath = path.join(locations.extensionRoot, "state.json");
      const seeded = JSON.parse(await readFile(statePath, "utf8")) as {
        marketplaces: { mp: { source: unknown } };
      };
      seeded.marketplaces.mp.source = { kind: "unknown", reason: "a future source kind" };
      await writeFile(statePath, JSON.stringify(seeded), "utf8");
      const stateBytes = await readFile(statePath, "utf8");
      const treeBefore = await retryTree(locations.scopeRoot);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "failed",
        error: new MarketplaceSourceUndeclarableError("mp", "base"),
        cause:
          "The scope records the marketplace mp with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ hello (failed) {unsupported source}\n" +
            "    cause: The scope records the marketplace mp with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.",
          severity: "error",
        },
      ]);
      assert.strictEqual(await readFile(statePath, "utf8"), stateBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), treeBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FIX-03: an orchestrated install under a local-only marketplace is not refused", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fix03-orchestrated-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });
      await declareMarketplaceLocally(locations.localConfigJsonPath);
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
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
        status: "installed",
        version: "0.0.1",
        resourcesChanged: true,
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
      });
      assert.deepStrictEqual(notifications, []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("CFG-03: an invalid base layer aborts an install with --local and changes nothing", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cfg03-shared-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
      });

      // The base layer declares the marketplace and is schema-invalid on an
      // unrelated entry, so what it declares is unknowable. An install into the
      // local layer stops instead of reading it as a layer that declares
      // nothing.
      const { saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      await saveConfig(
        locations.localConfigJsonPath,
        { schemaVersion: 1, plugins: { "hello@mp": {} } },
        locations.scopeRoot,
      );
      const localBytes = await readFile(locations.localConfigJsonPath, "utf8");
      const baseBytes = JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: "./mp-src", autoupdate: false } },
        plugins: { "other@mp": { enabled: "no" } },
      });
      await writeFile(locations.baseConfigJsonPath, baseBytes, "utf8");
      const statePath = path.join(locations.extensionRoot, "state.json");
      const stateBytes = await readFile(statePath, "utf8");

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "A plugin operation has failed.",
            "",
            "● mp [project]",
            "  ⊘ hello (failed) {invalid manifest}",
            '    cause: Config file "claude-plugins.json" failed schema validation.',
          ].join("\n"),
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(
        {
          base: await readFile(locations.baseConfigJsonPath, "utf8"),
          local: await readFile(locations.localConfigJsonPath, "utf8"),
          state: await readFile(statePath, "utf8"),
        },
        { base: baseBytes, local: localBytes, state: stateBytes },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// UAT-05: merged-view membership gate for the adopted-marketplace declaration
// ──────────────────────────────────────────────────────────────────────────

test("LAYER-06: --local install declares a marketplace with independent autoupdate defaults", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-uat05-local-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      // The base layer declares the marketplace with autoupdate: true. A
      // layer that declares a plugin also declares its marketplace, so the
      // --local install declares it in the local layer from the recorded
      // source, with its own autoupdate default.
      const { saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      await saveConfig(
        locations.baseConfigJsonPath,
        {
          schemaVersion: 1,
          marketplaces: { mp: { source: "./mp-src", autoupdate: true } },
        },
        locations.scopeRoot,
      );

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status !== "valid") {
        return;
      }

      assert.deepStrictEqual(localCfg.config, {
        schemaVersion: 1,
        marketplaces: { mp: { source: "./mp-src" } },
        plugins: { "hello@mp": {} },
      });

      // The base value stays on disk. The local declaration uses its default.
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(baseCfg.status, "valid");
      if (baseCfg.status !== "valid") {
        return;
      }

      const { mergeScopeConfigs } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const merged = mergeScopeConfigs(baseCfg.config, localCfg.config);
      assert.equal(baseCfg.config.marketplaces?.["mp"]?.autoupdate, true);
      assert.equal(merged.marketplaces["mp"]?.entry.autoupdate, undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("UAT-05 / CR-02: --local install with marketplace declared NOWHERE declares it in the SAME local config; reconcile stays convergent", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-uat05-nowhere-"));
    try {
      const locations = locationsFor("project", cwd);
      // Seed at least one component: an all-empty resources record reads as
      // ENBL-02 "disabled" to the planner and would pollute the no-op proof
      // with a pluginsToEnable row.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "helper" }],
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        local: true,
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");

      // CR-02 preserved: the declaration lands in the SAME targeted file as
      // the plugin entry (local), with the state record's verbatim source.raw.
      const localCfg = await loadConfig(locations.localConfigJsonPath);
      assert.equal(localCfg.status, "valid");
      if (localCfg.status !== "valid") {
        return;
      }

      assert.deepEqual(localCfg.config.plugins?.["hello@mp"], {});
      assert.equal(localCfg.config.marketplaces?.["mp"]?.source, "./mp-src");

      // Base stays untouched (WB-01).
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");

      // Reconcile against (merged view, post-install state) is the EMPTY
      // plan -- no dangling declaration, no planned marketplace removal.
      const { mergeScopeConfigs } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
      const { planReconcile } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts");
      const { emptyReconcilePlan } =
        await import("../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts");
      const stateAfter = await loadState(locations.extensionRoot);
      const merged = mergeScopeConfigs({}, localCfg.config);
      const plan = planReconcile(merged, stateAfter, "project");
      assert.deepEqual(plan, emptyReconcilePlan("project"));
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("UAT-05: base-targeted install with marketplace already in base leaves the marketplace entry unchanged (entry-level no-op)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-uat05-base-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
      });

      const { saveConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      await saveConfig(
        locations.baseConfigJsonPath,
        {
          schemaVersion: 1,
          marketplaces: { mp: { source: "./mp-src", autoupdate: true } },
        },
        locations.scopeRoot,
      );

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      const baseCfg = await loadConfig(locations.baseConfigJsonPath);
      assert.equal(baseCfg.status, "valid");
      if (baseCfg.status !== "valid") {
        return;
      }

      // Plugin entry added; the pre-existing marketplace entry is unchanged
      // at the entry level (no duplicate / no-op rewrite of its fields).
      assert.deepEqual(baseCfg.config.plugins?.["hello@mp"], {});
      assert.deepEqual(baseCfg.config.marketplaces?.["mp"], {
        source: "./mp-src",
        autoupdate: true,
      });

      // Local config untouched.
      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// RESV-01: the cascade's members are owed the same hooks-routing contract as
// the plugin the user typed (WR-03 / D-60-05, now proven on the composed
// operation in operations.test.ts).
// ─────────────────────────────────────────────────────────────────────────────

test("RESV-01: the caller's version pin reaches the named plugin and no dependency", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-pin-scope-"));
    try {
      // arrange: a pin the caller states for the plugin it named.
      // `pinVersionOverride` takes absolute precedence in
      // `deriveInstallVersion`, so a cascade that copied it onto every member
      // would stamp the requesting plugin's version string on each dependency
      // -- a version no dependency's own source ever carried.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        pinVersionOverride: "7.7.7",
      });

      // assert
      assert.equal(outcome.status, "installed");
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["hello"]?.version, "7.7.7");
      assert.equal(
        after.marketplaces["mp"]?.plugins["some-other-plugin"]?.version,
        "0.0.1",
        "the dependency keeps the version its own source declares",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-01 / WR-03: a cascade-installed dependency's hooks reach the routing table too", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv01-hooks-"));
    try {
      // arrange: the HOOKS are on the dependency, not on the plugin the user
      // typed. The standalone-install contract is that hooks dispatch
      // immediately; a member the cascade installed is owed the same, or its
      // hooks sit on disk inert until the next `/reload`.
      const ownerRuntime = createHooksRuntime();
      // D-LOC-01: the session hydrate found the project trusted.
      ownerRuntime.recordProjectTrust(cwd, true);
      const runtimeInstallPlugin = createInstallOperation(
        createHooksRouting(ownerRuntime, { readHooksJson }),
        createCompletionCache(),
      );
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [
          {
            name: "some-other-plugin",
            hooksJson: {
              PreToolUse: [
                { matcher: "", hooks: [{ type: "command", command: "echo dependency" }] },
              ],
            },
          },
        ],
      });
      assert.equal(ownerRuntime.getRoutingBucket("PreToolUse").length, 0);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await runtimeInstallPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(
        ownerRuntime.getRoutingBucket("PreToolUse").map((entry) => ({
          pluginId: entry.pluginId,
          scope: entry.scope,
          command: entry.handlerDecl.command,
        })),
        [{ pluginId: "some-other-plugin", scope: "project", command: "echo dependency" }],
        "the dependency's hooks are routable without a reload",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LIFE-01 / LIFE-02 / SURF-05: 5th cascade slot in install-outcome.ts -- a plugin
// declaring `hooks/hooks.json` writes `<hooksDir>/<plugin>/hooks.json` via
// the bridge `writeHookConfig`; the cascade row surfaces orphan-rewake when
// the resolver flagged it; rollback removes the just-written file.
// ─────────────────────────────────────────────────────────────────────────────

test("LIFE-01: installPlugin with hooks writes <hooksDir>/<plugin>/hooks.json via the hooks bridge slot", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-life01-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      const hooksJson = {
        PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo life01" }] }],
      };
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        hooksJson,
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
      });

      // assert
      const summary = notifications.map((n) => n.message).join("\n");
      assert.ok(
        !summary.includes("(failed)") && !summary.includes("(unavailable)"),
        `expected clean install; got: ${summary}`,
      );

      // LIFE-01: the bridge wrote the file at the documented path.
      const written = await readFile(path.join(locations.hooksDir, "p1", "hooks.json"), "utf8");
      assert.deepEqual(JSON.parse(written), hooksJson);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SURF-05: installPlugin of a hooks-declaring plugin with rewakeMessage but no asyncRewake surfaces `(installed) {orphan rewake}`", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-surf05-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      // SURF-05 fixture: rewakeMessage WITHOUT asyncRewake: true triggers
      // detectOrphanRewake -> partial.orphanRewake = true (per resolver
      // applyHooksConfig success branch).
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "orphan",
        hooksJson: {
          PreToolUse: [
            {
              matcher: "",
              hooks: [
                {
                  type: "command",
                  command: "echo orphan",
                  rewakeMessage: "wake me",
                },
              ],
            },
          ],
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "orphan",
      });

      // assert
      const message = notifications.map((n) => n.message).join("\n");
      // Renderer composes `(installed) {orphan rewake}` via the existing
      // composeReasons helper on PluginInstalledMessage.reasons.
      assert.ok(
        message.includes("(installed) {orphan rewake}"),
        `expected '(installed) {orphan rewake}' in cascade; got:\n${message}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SURF-05: installPlugin of a hooks-declaring plugin with rewakeMessage AND asyncRewake: true does NOT surface `{orphan rewake}`", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-surf05neg-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "async-rewake",
        hooksJson: {
          PreToolUse: [
            {
              matcher: "",
              hooks: [
                {
                  type: "command",
                  command: "echo paired",
                  rewakeMessage: "wake me",
                  asyncRewake: true,
                },
              ],
            },
          ],
        },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "async-rewake",
      });

      // assert
      const message = notifications.map((n) => n.message).join("\n");
      assert.ok(
        !message.includes("{orphan rewake}"),
        `expected no '{orphan rewake}' brace; got:\n${message}`,
      );
      assert.ok(
        message.includes("(installed)"),
        `expected clean (installed) row; got:\n${message}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { ids, title, hooksJson, partial, row } of [
  {
    ids: "HTYP-01 / D-RG1-02",
    title: "names one hook type mismatch on the installed row of a plugin with two",
    hooksJson: {
      SessionStart: [
        { hooks: [{ type: "prompt", prompt: "Check the session." }] },
        { matcher: "startup", hooks: [{ type: "agent", prompt: "Check again." }] },
      ],
    },
    partial: false,
    row: "  ● helper v0.0.1 (installed) {hook type mismatch}",
  },
  {
    ids: "HTYP-01 / D-RG1-02",
    title: "names the hook type mismatch after the orphan rewake",
    hooksJson: {
      SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
      PreToolUse: [
        {
          matcher: "",
          hooks: [{ type: "command", command: "echo orphan", rewakeMessage: "wake me" }],
        },
      ],
    },
    partial: false,
    row: "  ● helper v0.0.1 (installed) {orphan rewake, hook type mismatch}",
  },
  {
    ids: "HTYP-01 / D-RG1-02",
    title: "names the hook type mismatch before the dropped kind on the partially-installed row",
    hooksJson: {
      SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: "echo kept" }] },
        { matcher: "[", hooks: [{ type: "command", command: "echo drop" }] },
      ],
    },
    partial: true,
    row: "  ◉ helper v0.0.1 (partially-installed) {hook type mismatch, unsupported hooks}",
  },
  {
    ids: "HEVT-02 / D-RG3-02",
    title: "names one hook matcher mismatch on the installed row of a plugin with two",
    hooksJson: {
      PostModelSwitch: [
        {
          matcher: "opus",
          hooks: [
            { type: "command", command: "echo first" },
            { type: "command", command: "echo second" },
          ],
        },
      ],
    },
    partial: false,
    row: "  ● helper v0.0.1 (installed) {hook matcher mismatch}",
  },
  {
    ids: "HEVT-02 / D-RG3-02",
    title: "names the hook matcher mismatch after the hook type mismatch",
    hooksJson: {
      SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
      PostModelSwitch: [{ matcher: "gpt-5.*", hooks: [{ type: "command", command: "echo m" }] }],
    },
    partial: false,
    row: "  ● helper v0.0.1 (installed) {hook type mismatch, hook matcher mismatch}",
  },
  {
    ids: "HEVT-02 / D-RG3-02",
    title: "names only the hook type mismatch of a prompt hook under a never-matching matcher",
    hooksJson: {
      PostModelSwitch: [
        { matcher: "opus", hooks: [{ type: "prompt", prompt: "Check the model." }] },
      ],
    },
    partial: false,
    row: "  ● helper v0.0.1 (installed) {hook type mismatch}",
  },
]) {
  test(`${ids}: installPlugin ${title}`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-htyp01-"));
      try {
        // arrange
        await mkdir(locationsFor("project", cwd).extensionRoot, { recursive: true });
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "mp",
          pluginName: "helper",
          hooksJson,
        });
        const { ctx, run, notifications } = makeCtx();

        // act
        await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "helper",
          partial,
        });

        // assert
        assert.deepStrictEqual(
          notifications.map(({ message, severity }) => ({ message, severity })),
          [
            {
              severity: undefined,
              message: `● mp [project]\n${row}\n\n/reload to pick up changes`,
            },
          ],
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

// ───────────────────────────────────────────────────────────────────────────
// FORCE-01/03/04/05 -- `--partial` degrade gate selection
// ───────────────────────────────────────────────────────────────────────────

test("FORCE-01: force on an unsupported plugin installs the supported components and skips the unsupported ones", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force01-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        // Supported component (a skill) alongside experimental unsupported
        // kinds -> the resolver returns the `partially-available` arm.
        skills: [{ sourceName: "tool" }],
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      // No error notifications: the degrade install succeeded.
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      // The supported skill materialized on disk.
      const skillTarget = path.join(locations.skillsTargetDir, "p1-tool", "SKILL.md");
      assert.ok(
        (await readFile(skillTarget, "utf8")).length > 0,
        "supported skill must materialize",
      );

      // State record written; supported skill recorded, unsupported kinds
      // captured in compatibility but NOT materialized as resources.
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["p1"];
      assert.ok(record !== undefined, "state record must be written on partial degrade");
      assert.deepEqual([...record.resources.skills], ["p1-tool"]);
      assert.ok(
        record.compatibility.unsupported.includes("themes"),
        `unsupported should include themes: ${record.compatibility.unsupported.join(" / ")}`,
      );
      assert.ok(
        record.compatibility.unsupported.includes("monitors"),
        `unsupported should include monitors: ${record.compatibility.unsupported.join(" / ")}`,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FORCE-01: force on a fully-supported plugin is inert and installs as (installed)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force01noop-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["p1"];
      assert.ok(record !== undefined, "fully-supported plugin installs under force");
      assert.deepEqual([...record.resources.skills], ["p1-tool"]);
      // Inert: no unsupported kinds, identical to a plain install.
      assert.deepEqual([...record.compatibility.unsupported], []);

      // `(installed)` row, no `(unavailable)` / `(skipped)` token.
      const message = notifications.map((n) => n.message).join("\n");
      assert.ok(message.includes("(installed)"), `expected (installed) row; got:\n${message}`);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FSTAT-07 / D-66-04: a partial install of a partially-available plugin emits a (partially-installed) success row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-partially-installed-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        skills: [{ sourceName: "tool" }],
        // D-64-06: experimental unsupported kinds drive the
        // `partially-available` arm; the success row reports (partially-installed) with the
        // dropped-component detail rather than (installed).
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      // FSTAT-07 / D-66-04: partially-installed is a realized install transition --
      // info severity, reload-hint (TRANSITION_STATUS_LIST membership), and the
      // ◉ glyph distinct from the clean (installed) row.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [project]\n" +
            "  ◉ p1 v1.0.0 (partially-installed) {unsupported component}\n" +
            "\n" +
            "/reload to pick up changes",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("WR-03: the installed outcome of a partial install carries the dropped kinds, and a clean install carries none", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-wr03-unsupported-"));
    const cleanCwd = await mkdtemp(path.join(tmpdir(), "install-wr03-clean-"));
    try {
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "degraded",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        skills: [{ sourceName: "tool" }],
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });
      await seedPathMarketplaceWithPlugin({
        cwd: cleanCwd,
        marketplaceRoot: path.join(cleanCwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "clean",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        skills: [{ sourceName: "tool" }],
      });

      const { ctx, run } = makeCtx();
      const degraded = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "degraded",
        partial: true,
      });

      // The outcome names what the ledger dropped. Without it an orchestrated
      // caller has the facts only for a bare `(installed)` row, which would
      // contradict the `(partially-installed)` row `list` renders for the same
      // record one command later.
      assert.ok(degraded.status === "installed");
      assert.ok(
        (degraded.unsupported ?? []).length > 0,
        `the partial install reports its dropped kinds: ${JSON.stringify(degraded.unsupported)}`,
      );

      const clean = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd: cleanCwd,
        marketplace: "mp",
        plugin: "clean",
      });

      // NREG-01: a clean install omits the field entirely.
      assert.ok(clean.status === "installed");
      assert.equal(clean.unsupported, undefined);
      assert.equal(Object.hasOwn(clean, "unsupported"), false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
      await rm(cleanCwd, { recursive: true, force: true });
    }
  });
});

test("WR-03: a (partially-installed) success row renders soft-dep markers when a staged companion is unloaded", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force-softdep-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        // The `partially-available` arm still stages the SUPPORTED
        // components, so the staged agent populates `dependencies: ["agents"]`.
        skills: [{ sourceName: "tool" }],
        agents: [{ sourceName: "bot" }],
        // D-64-06: experimental unsupported kinds drive the `partially-available`
        // arm -> the row is (partially-installed) {unsupported component}.
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      // Default run: pi-subagents is NOT loaded,
      // so the staged agent's `{requires pi-subagents}` soft-dep marker fires.
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      // SEV-01: the partial install stages an agent while `pi-subagents`
      // is unloaded -> the missing-companion ladder raises the success row to
      // warning, so the cascade gains the `needs attention` summary line.
      // WR-03: the soft-dep marker shares the brace with the dropped-component
      // reason -- composeReasons appends `{requires pi-subagents}` AFTER the
      // typed reason (MSG-GR-4), so `unsupported component` leads.
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation needs attention.\n" +
            "\n" +
            "● mp [project]\n" +
            "  ◉ p1 v1.0.0 (partially-installed) {unsupported component, requires pi-subagents}\n" +
            "\n" +
            "/reload to pick up changes",
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// SEV-01 regression guard: the missing-companion warning is conditioned on the
// run's snapshot -- when the declared companion IS loaded, the success row stays info.
test("SEV-01: install staging agents with pi-subagents loaded stays info (companion present)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-sev01-loaded-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        pluginVersion: "1.0.0",
        pluginJsonVersion: "1.0.0",
        agents: [{ sourceName: "bot" }],
      });

      // The run reports the `pi-subagents` companion loaded -> no missing
      // companion -> the success row keeps its info stamp (no summary line).
      const { ctx, run, notifications } = makeCtx({ piSubagentsLoaded: true });

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ● hello v1.0.0 (installed)\n\n/reload to pick up changes" },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FORCE-03: without force an unsupported plugin still blocks and writes no state record", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force03-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        skills: [{ sourceName: "tool" }],
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      const { ctx, run, notifications } = makeCtx();
      // No `--partial` -> the default `requireInstallable` gate still blocks
      // the `partially-available` arm.

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
      });

      // assert
      // A row surfaced (the plugin did not silently install) ...
      assert.ok(notifications.length >= 1, "a notification must surface on block");
      // ... and no state record was written.
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["p1"];
      assert.equal(record, undefined, "a partial plugin must not be recorded without --partial");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FORCE-04: the partial-degrade path emits no warning-severity notification and no Warning: summary", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force04-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        skills: [{ sourceName: "tool" }],
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      // FORCE-04: no row stamps `warning` severity, so the MAX-reduce summary
      // never renders a `Warning:` line.
      const warnings = notifications.filter((n) => n.severity === "warning");
      assert.equal(warnings.length, 0, `unexpected warnings: ${JSON.stringify(warnings)}`);
      for (const n of notifications) {
        assert.ok(
          !n.message.startsWith("Warning:"),
          `no summary line may begin with "Warning:": ${n.message}`,
        );
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FORCE-05: force cannot bypass an unavailable (structural) plugin", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force05a-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p1",
        rawSourceOverride: { source: "future" },
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      // Still blocks: an `(unavailable)` row surfaced and no record was written.
      const message = notifications.map((n) => n.message).join("\n");
      assert.ok(message.includes("(unavailable)"), `expected (unavailable) row; got:\n${message}`);
      const warnings = notifications.filter((n) => n.severity === "warning");
      assert.equal(warnings.length, 0, `force on unavailable must emit no warning`);

      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["p1"], undefined, "no record on unavailable");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("FORCE-05: force cannot bypass a missing marketplace", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-force05b-"));
    try {
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });

      const { ctx, run, notifications } = makeCtx();

      // act
      // No marketplace seeded -> the marketplace-absent precondition
      // short-circuits BEFORE the gate; `--partial` cannot conjure a source.
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "ghost-mp",
        plugin: "p1",
        partial: true,
      });

      // assert
      assert.ok(notifications.length >= 1, "a notification must surface on missing marketplace");
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["ghost-mp"], undefined, "no marketplace record conjured");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// PURL-01..04 / PURL-09 -- git-source (url / git-subdir / github) install via
// the clone-cache seam. The mock gitOps copies a real plugin fixture tree into
// the staging dir on clone(); the seam renames it into plugin-clones/<key>/,
// and the resolver reads the materialized clone exactly as a path source.
// ───────────────────────────────────────────────────────────────────────────

const GIT_SOURCE_SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

function captureInstallAuth(inner: InstallCloneCacheSeam): {
  readonly calls: Array<{ readonly auth: GitAuthBundle | undefined; readonly cloneUrl: string }>;
  readonly seam: InstallCloneCacheSeam;
} {
  const calls: Array<{ auth: GitAuthBundle | undefined; cloneUrl: string }> = [];
  return {
    calls,
    seam: {
      materializeOrRefreshPluginMirror: inner.materializeOrRefreshPluginMirror,
      materializePluginCommitCopy: inner.materializePluginCommitCopy,
      materializePluginClone: (options) => {
        calls.push({ auth: options.resolveAuth(), cloneUrl: options.cloneUrl });
        return inner.materializePluginClone(options);
      },
      resolvePluginPin: inner.resolvePluginPin,
    },
  };
}

/**
 * Build a plugin fixture tree on disk (the "repo" the mock clone copies) and
 * seed a marketplace whose manifest entry carries a git-object source.
 *
 * `subdirPath` places the plugin under `<repo>/<subdirPath>/` for git-subdir
 * fixtures; when absent the plugin lives at the repo root (url / github).
 */
async function seedGitSourceMarketplace(opts: {
  cwd: string;
  marketplaceRoot: string;
  marketplaceName: string;
  pluginName: string;
  source: unknown;
  fixtureRepoDir: string;
  subdirPath?: string;
  scope?: "user" | "project";
  /** The marketplace record's stored source; defaults to a path source. */
  marketplaceSource?: ParsedSource;
  /**
   * RESV-03: path-sourced plugins seeded beside the git-sourced one, each
   * declaring it as a dependency at its own version range. The cascade then has
   * a root whose own install needs no clone and a DEPENDENCY whose source
   * carries release tags, which is the only shape a re-pin can be observed in.
   *
   * More than one is what lets a SECOND install read back the version the
   * first one's pin recorded (RESV-05): re-running the first root instead
   * would stop at the PI-5 already-installed guard before any constraint check.
   */
  dependentPlugins?: readonly { name: string; range: string }[];
}): Promise<void> {
  const scope = opts.scope ?? "project";
  // The plugin tree the mock clone copies into staging. For git-subdir it lives
  // under a subdirectory of the repo root; otherwise at the repo root.
  const pluginRoot =
    opts.subdirPath === undefined
      ? opts.fixtureRepoDir
      : path.join(opts.fixtureRepoDir, opts.subdirPath);
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: opts.pluginName, version: "9.9.9" }),
  );
  const skillDir = path.join(pluginRoot, "skills", "greet");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), `---\nname: greet\n---\n\nHello.\n`);

  await mkdir(path.join(opts.marketplaceRoot, ".claude-plugin"), { recursive: true });
  const manifestPath = path.join(opts.marketplaceRoot, ".claude-plugin", "marketplace.json");
  const dependents = opts.dependentPlugins ?? [];
  for (const dependent of dependents) {
    const dependentRoot = path.join(opts.marketplaceRoot, "plugins", dependent.name);
    await mkdir(path.join(dependentRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(dependentRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: dependent.name,
        version: "0.0.1",
        dependencies: [{ name: opts.pluginName, version: dependent.range }],
      }),
    );
  }

  const catalog = JSON.stringify({
    name: opts.marketplaceName,
    owner: { name: "fixtures" },
    plugins: [
      { name: opts.pluginName, source: opts.source },
      ...dependents.map((dependent) => ({
        name: dependent.name,
        source: `./plugins/${dependent.name}`,
        dependencies: [{ name: opts.pluginName, version: dependent.range }],
      })),
    ],
  });
  await writeFile(manifestPath, catalog);

  const locations = locationsFor(scope, opts.cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [opts.marketplaceName]: {
        name: opts.marketplaceName,
        scope,
        source: opts.marketplaceSource ?? pathSource(`./${path.basename(opts.marketplaceRoot)}`),
        addedFromCwd: opts.cwd,
        manifestPath,
        marketplaceRoot: opts.marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins: {},
      },
    },
  };
  await saveState(locations.extensionRoot, state);
}

test("RESV-03/RESV-05/GV-01: a tag-pinned dependency records the tag's commit and semver, and a later constraint reads the semver back", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv03-repin-"));
    try {
      // arrange: the dependency's entry names a source with NO sha of its own,
      // so the only thing that can pin its checkout is the selected release tag.
      // Two dependents declare the SAME range, which is what lets the second
      // install read back what the first one's pin recorded -- re-running the
      // first root would stop at the PI-5 already-installed guard instead.
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo" },
        fixtureRepoDir,
        dependentPlugins: [
          { name: "root", range: "^9.0.0" },
          { name: "second", range: "^9.0.0" },
        ],
      });
      const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "root",
        cloneCacheSeam: seamWith(gitOps),
        tagProbe: () =>
          Promise.resolve({
            kind: "pinned",
            tag: "gp--v9.9.9",
            oid: GIT_SOURCE_SHA,
            version: "9.9.9",
          }),
      });

      // assert: the checkout addresses the tag's commit. The recorded version
      // is the declared one with the tag's commit appended, as Claude Code
      // records it, and `resolvedVersion` is the SEMVER that tag carries --
      // the value the constraint machinery reads back. The commit form is a
      // semver prerelease that `^9.0.0` rejects, so reading it would make the
      // dependency fail the very range it just satisfied.
      assert.equal(outcome.status, "installed");
      assert.equal(gitState.checkoutCalls.length, 1, "one checkout, at the selected tag");
      assert.equal(gitState.checkoutCalls[0]?.ref, GIT_SOURCE_SHA);
      const after = await loadState(locationsFor("project", cwd).extensionRoot);
      const recorded = after.marketplaces["mp"]?.plugins["gp"];
      assert.deepStrictEqual(
        [recorded?.version, recorded?.resolvedVersion],
        [`9.9.9-${GIT_SOURCE_SHA.slice(0, 12)}`, "9.9.9"],
      );

      // act: a second plugin constraining the same dependency at the same range.
      // RESV-05 checks the RECORDED version and makes no tag query at all, so
      // an unresolvable recorded form has nothing to fall back on.
      const second = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "second",
        cloneCacheSeam: seamWith(gitOps),
        tagProbe: () => {
          throw new Error("an already-installed dependency must not reach a remote");
        },
      });

      // assert
      assert.equal(
        second.status,
        "installed",
        "the recorded version satisfies the second declaration's range",
      );
      assert.equal(
        gitState.checkoutCalls.length,
        1,
        "the already-installed dependency is left exactly as it was",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PURL-01/02/09 / VER-01: url-source install materializes a clone, records the declared version + resolvedSha", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-url-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      // The manifest's .git suffix survives onto the wire URL (source.raw)
      // while the parse-time identity (source.url) drops it, so this fixture
      // also discriminates networkCloneUrl from canonicalCloneUrl.
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo.git", sha: GIT_SOURCE_SHA },
        fixtureRepoDir,
      });

      const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.ok(record !== undefined, "a state record must be written for a url-source install");
      assert.equal(record.version, "9.9.9", "VER-01: the declared version wins over the sha");
      assert.equal(record.resolvedSha, GIT_SOURCE_SHA, "full 40-hex resolvedSha recorded");
      // One clone (cold cache) and one checkout at the pin.
      assert.equal(gitState.cloneCalls.length, 1, "one clone on cold cache");
      assert.equal(
        gitState.cloneCalls[0]?.url,
        "https://example.com/org/repo.git",
        "the wire url preserves the manifest's .git decision (source.raw)",
      );
      assert.equal(gitState.checkoutCalls.length, 1, "one checkout at the pin");
      assert.equal(gitState.checkoutCalls[0]?.ref, GIT_SOURCE_SHA, "checkout pins the sha");
      // The clone materialized under plugin-clones/<key>/.
      const key = pluginCloneKey("https://example.com/org/repo", GIT_SOURCE_SHA);
      const cloneRoot = await locations.pluginCloneDir(key);
      assert.equal(record.resolvedSource, cloneRoot, "resolvedSource points at the clone root");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("a cold git root installs dependencies declared only in its own manifest", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-git-root-dependencies-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      const marketplaceRoot = path.join(cwd, "mp-src");
      const source = {
        source: "url",
        url: "https://example.com/org/repo",
        sha: GIT_SOURCE_SHA,
      };
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot,
        marketplaceName: "mp",
        pluginName: "app",
        source,
        fixtureRepoDir,
      });
      await writeFile(
        path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "app", version: "1.0.0", dependencies: ["lib"] }),
      );
      const dependencyRoot = path.join(marketplaceRoot, "plugins", "lib");
      await mkdir(path.join(dependencyRoot, ".claude-plugin"), { recursive: true });
      await writeFile(
        path.join(dependencyRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "lib", version: "1.0.0" }),
      );
      await mkdir(path.join(dependencyRoot, "skills", "lib-skill"), { recursive: true });
      await writeFile(
        path.join(dependencyRoot, "skills", "lib-skill", "SKILL.md"),
        "---\nname: lib-skill\n---\n\nLibrary skill.\n",
      );
      await writeFile(
        path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
        JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [
            { name: "app", source },
            { name: "lib", source: "./plugins/lib", version: "1.0.0" },
          ],
        }),
      );
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        pinVersionOverride: "1.0.0",
        cloneCacheSeam: seamWith(git.gitOps),
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      const state = await loadState(locationsFor("project", cwd).extensionRoot);
      assert.deepStrictEqual(Object.keys(state.marketplaces.mp?.plugins ?? {}).sort(), [
        "app",
        "lib",
      ]);
      assert.strictEqual(git.state.cloneCalls.length, 1);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const sharedName of [true, false]) {
  test(
    sharedName
      ? "RN-3: two entries of one repository share the name of its plugin.json, so the second install is refused"
      : "PURL-04: a second install of the same url+sha does NOT clone again (dedup)",
    async () => {
      await withHermeticHome(async ({ installPlugin }) => {
        const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-dedup-"));
        try {
          // arrange
          const fixtureRepoDir = path.join(cwd, "repo-fixture");
          await seedGitSourceMarketplace({
            cwd,
            marketplaceRoot: path.join(cwd, "mp-src"),
            marketplaceName: "mp",
            pluginName: "gp1",
            source: { source: "url", url: "https://example.com/org/repo", sha: GIT_SOURCE_SHA },
            fixtureRepoDir,
          });
          if (!sharedName) {
            await rm(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
          }

          // A second plugin (different name) referencing the SAME url+sha.
          const manifestPath = path.join(cwd, "mp-src", ".claude-plugin", "marketplace.json");
          await writeFile(
            manifestPath,
            JSON.stringify({
              name: "mp",
              owner: { name: "fixtures" },
              plugins: [
                {
                  name: "gp1",
                  source: {
                    source: "url",
                    url: "https://example.com/org/repo",
                    sha: GIT_SOURCE_SHA,
                  },
                },
                {
                  name: "gp2",
                  source: {
                    source: "url",
                    url: "https://example.com/org/repo",
                    sha: GIT_SOURCE_SHA,
                  },
                },
              ],
            }),
          );

          const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
          const seam = seamWith(gitOps);
          const { ctx, run } = makeCtx();

          // act
          await installPlugin({
            ctx,
            run,
            scope: "project",
            cwd,
            marketplace: "mp",
            plugin: "gp1",
            cloneCacheSeam: seam,
          });
          assert.equal(gitState.cloneCalls.length, 1, "first install clones once");

          await installPlugin({
            ctx,
            run,
            scope: "project",
            cwd,
            marketplace: "mp",
            plugin: "gp2",
            cloneCacheSeam: seam,
          });

          // assert
          assert.equal(
            gitState.cloneCalls.length,
            1,
            "second install reuses the warm cache (no new clone)",
          );

          const locations = locationsFor("project", cwd);
          const after = await loadState(locations.extensionRoot);
          assert.deepStrictEqual(
            Object.keys(after.marketplaces.mp?.plugins ?? {}),
            sharedName ? ["gp1"] : ["gp1", "gp2"],
          );
        } finally {
          await rm(cwd, { recursive: true, force: true });
        }
      });
    },
  );
}

test("PURL-03: git-subdir install resolves pluginRoot = cloneRoot + subdir", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-subdir-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: {
          source: "git-subdir",
          url: "https://example.com/org/mono",
          path: "packages/gp",
          sha: GIT_SOURCE_SHA,
        },
        fixtureRepoDir,
        subdirPath: "packages/gp",
      });

      const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.ok(record !== undefined, "git-subdir install records");
      const key = pluginCloneKey("https://example.com/org/mono", GIT_SOURCE_SHA);
      const cloneRoot = await locations.pluginCloneDir(key);
      assert.equal(
        record.resolvedSource,
        path.join(cloneRoot, "packages/gp"),
        "pluginRoot = cloneRoot + subdir",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PURL-03: a git-subdir path escaping the clone root fails the install", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-escape-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: {
          source: "git-subdir",
          url: "https://example.com/org/mono",
          path: "../../etc",
          sha: GIT_SOURCE_SHA,
        },
        fixtureRepoDir,
      });

      const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["gp"], undefined, "no record on escape");
      assert.ok(notifications.length >= 1, "a failure notification surfaces on escape");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PURL-03: a missing git-subdir path fails the install", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-missing-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: {
          source: "git-subdir",
          url: "https://example.com/org/mono",
          path: "packages/absent",
          sha: GIT_SOURCE_SHA,
        },
        fixtureRepoDir,
        // Seed the plugin at a DIFFERENT subdir so the declared path is absent.
        subdirPath: "packages/present",
      });

      const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      assert.equal(
        after.marketplaces["mp"]?.plugins["gp"],
        undefined,
        "no record on missing subdir",
      );
      assert.ok(notifications.length >= 1, "a failure notification surfaces on missing subdir");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-77-06: a github-object source dedups to the same clone as a url naming the same repo", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-github-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gh",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
        fixtureRepoDir,
      });
      await rm(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
      const manifestPath = path.join(cwd, "mp-src", ".claude-plugin", "marketplace.json");
      await writeFile(
        manifestPath,
        JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [
            { name: "gh", source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA } },
            {
              name: "u",
              source: { source: "url", url: "https://github.com/org/repo", sha: GIT_SOURCE_SHA },
            },
          ],
        }),
      );

      const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const seam = seamWith(gitOps);
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gh",
        cloneCacheSeam: seam,
      });
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "u",
        cloneCacheSeam: seam,
      });

      // assert
      // github reconstructs https://github.com/org/repo -- same canonical url as
      // the url entry, so both dedup to ONE clone.
      assert.equal(
        gitState.cloneCalls.length,
        1,
        "github + url naming the same repo share one clone",
      );
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const ghRecord = after.marketplaces["mp"]?.plugins["gh"];
      const uRecord = after.marketplaces["mp"]?.plugins["u"];
      assert.equal(
        ghRecord?.resolvedSource,
        uRecord?.resolvedSource,
        "both resolve to the same clone root",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("GIT-01: an unpinned url source installs a per-commit copy at the mirror HEAD sha", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-unpinned-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo" },
        fixtureRepoDir,
      });

      // The mirror seam reads HEAD from the refreshed clone, not resolveRemoteRef;
      // seed the mock HEAD so the checked-out sha is deterministic.
      const headSha = "0f1e2d3c4b5a69788796a5b4c3d2e1f0aabbccdd";
      const { gitOps, state: gitState } = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        head: headSha,
        localRefs: { "refs/heads/main": headSha },
        remoteRefs: { "refs/remotes/origin/main": headSha },
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.ok(record !== undefined, "unpinned install records");
      assert.equal(record.resolvedSha, headSha, "records the mirror HEAD sha");
      assert.equal(record.version, "9.9.9", "VER-01: the declared version");

      // GIT-01: the record anchors to the per-commit copy at the mirror's HEAD,
      // never to the bare mirror key a later fetch refreshes.
      const cloneUrl = "https://example.com/org/repo";
      const copyRoot = await locations.pluginCloneDir(pluginCloneKey(cloneUrl, headSha));
      assert.equal(record.resolvedSource, copyRoot, "resolvedSource points at the commit copy");
      assert.ok(
        await pathExists(await locations.pluginCloneDir(pluginMirrorKey(cloneUrl))),
        "the mirror stays as the download cache",
      );

      // The pin-only resolveRemoteRef path is NOT taken for the mirror route.
      assert.equal(
        gitState.resolveRemoteRefCalls.length,
        0,
        "unpinned mirror install does not resolve a remote ref (mirror reads HEAD)",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-SG-36: a cold unpinned url root whose copy has filled submodules installs from that copy", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-submodule-copy-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo" },
        fixtureRepoDir,
      });
      const headSha = "0f1e2d3c4b5a69788796a5b4c3d2e1f0aabbccdd";
      const { gitOps } = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        head: headSha,
        localRefs: { "refs/heads/main": headSha },
        remoteRefs: { "refs/remotes/origin/main": headSha },
      });
      const locations = locationsFor("project", cwd);
      const cloneUrl = "https://example.com/org/repo";
      const filledRoot = await locations.pluginCloneDir(pluginSubmoduleCopyKey(cloneUrl, headSha));
      await cp(fixtureRepoDir, filledRoot, { recursive: true });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const record = (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["gp"];
      assert.deepStrictEqual(
        { resolvedSource: record?.resolvedSource, resolvedSha: record?.resolvedSha },
        { resolvedSource: filledRoot, resolvedSha: headSha },
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("GIT-01: an unpinned git-subdir source installs under the per-commit copy", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-unpinned-subdir-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "git-subdir", url: "https://example.com/org/mono", path: "packages/gp" },
        fixtureRepoDir,
        subdirPath: "packages/gp",
      });

      const headSha = "1a2b3c4d5e6f70819283a4b5c6d7e8f901234567";
      const { gitOps } = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        head: headSha,
        localRefs: { "refs/heads/main": headSha },
        remoteRefs: { "refs/remotes/origin/main": headSha },
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.ok(record !== undefined, "unpinned git-subdir install records");
      assert.equal(record.resolvedSha, headSha, "records the mirror HEAD sha");
      assert.equal(record.version, "9.9.9", "VER-01: the declared version");

      // GIT-01: resolvedSource is the subdir under the per-commit copy.
      const copyRoot = await locations.pluginCloneDir(
        pluginCloneKey("https://example.com/org/mono", headSha),
      );
      assert.equal(
        record.resolvedSource,
        path.join(copyRoot, "packages/gp"),
        "resolvedSource is the commit copy + subdir",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MIRR-01 regression: a PINNED install still records a per-sha <12hex>-<12hex> path", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-pinned-key-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo", sha: GIT_SOURCE_SHA },
        fixtureRepoDir,
      });

      const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.ok(record !== undefined, "pinned install records");
      const perShaKey = pluginCloneKey("https://example.com/org/repo", GIT_SOURCE_SHA);
      const perShaRoot = await locations.pluginCloneDir(perShaKey);
      assert.equal(record.resolvedSource, perShaRoot, "pinned resolvedSource is the per-sha clone");
      assert.match(
        path.basename(record.resolvedSource),
        /^[0-9a-f]{12}-[0-9a-f]{12}$/,
        "pinned key is <12hex>-<12hex> (unchanged)",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PURL-09 / sha over ref: a source with both ref and sha records the sha's version", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-shaoverref-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: {
          source: "url",
          url: "https://example.com/org/repo",
          ref: "v2.0.0",
          sha: GIT_SOURCE_SHA,
        },
        fixtureRepoDir,
      });

      // remoteResolveMap maps the ref to a DIFFERENT sha; sha must win.
      const refSha = "ffffffffffffffffffffffffffffffffffffffff";
      const { gitOps, state: gitState } = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        remoteResolveMap: { "v2.0.0": refSha },
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        cloneCacheSeam: seamWith(gitOps),
      });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["gp"];
      assert.equal(record?.resolvedSha, GIT_SOURCE_SHA, "sha wins over ref");
      assert.equal(record?.version, "9.9.9", "VER-01: the declared version");
      // resolveRemoteRef is NOT consulted when a sha is set.
      assert.equal(
        gitState.resolveRemoteRefCalls.length,
        0,
        "no remote-ref resolve when sha is pinned",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("PURL-09 regression: a path-source install keeps its 3-tier ladder version (not sha)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-purl-pathreg-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "p",
        pluginVersion: "3.4.5",
        // Omit the plugin.json version so the entry.version tier wins (proving
        // the 3-tier ladder still runs for path sources, NOT the sha branch).
        pluginJsonVersion: null,
      });

      const { ctx, run } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "p" });

      // assert
      const locations = locationsFor("project", cwd);
      const after = await loadState(locations.extensionRoot);
      const record = after.marketplaces["mp"]?.plugins["p"];
      assert.equal(record?.version, "3.4.5", "path source keeps the entry.version tier");
      assert.equal(record?.resolvedSha, undefined, "path source records no resolvedSha");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// SUB-02 -- end-to-end ${CLAUDE_PROJECT_DIR} delivery from the orchestrator
//
// The bridge unit tests prove each surface substitutes scope-gated projectDir,
// but the orchestrator threads `cwd` into every stage input by hand (optional
// field a compiler cannot enforce). These tests install a real fixture whose
// skill/command/agent bodies carry ${CLAUDE_PROJECT_DIR} and ${CLAUDE_SKILL_DIR}
// and assert the materialized files, closing the silent-miss gap end-to-end.
// ───────────────────────────────────────────────────────────────────────────

test("SUB-02: project-scope install substitutes ${CLAUDE_PROJECT_DIR} to the install cwd in skill, command, and agent files; keeps ${CLAUDE_SKILL_DIR} literal in command and agent", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-sub02-proj-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "project",
        skills: [{ sourceName: "tool", body: "Project: ${CLAUDE_PROJECT_DIR}\n" }],
        commands: [
          {
            sourceName: "deploy",
            body: "# deploy\nProject: ${CLAUDE_PROJECT_DIR}\nSkill: ${CLAUDE_SKILL_DIR}\n",
          },
        ],
        agents: [
          {
            sourceName: "bot",
            body: "Project: ${CLAUDE_PROJECT_DIR}\nSkill: ${CLAUDE_SKILL_DIR}\n",
          },
        ],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const skillBody = await readFile(
        path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md"),
        "utf8",
      );
      assert.ok(
        skillBody.includes(`Project: ${cwd}`),
        `skill: expected ${cwd} for projectDir, got: ${skillBody}`,
      );
      assert.equal(
        skillBody.includes("${CLAUDE_PROJECT_DIR}"),
        false,
        "skill: no remaining ${CLAUDE_PROJECT_DIR}",
      );

      const commandBody = await readFile(
        path.join(locations.promptsTargetDir, "hello:deploy.md"),
        "utf8",
      );
      assert.ok(
        commandBody.includes(`Project: ${cwd}`),
        `command: expected ${cwd} for projectDir, got: ${commandBody}`,
      );
      assert.equal(
        commandBody.includes("${CLAUDE_PROJECT_DIR}"),
        false,
        "command: no remaining ${CLAUDE_PROJECT_DIR}",
      );
      // ${CLAUDE_SKILL_DIR} is skill-scoped -- commands receive no skillDir, so
      // it stays literal.
      assert.ok(
        commandBody.includes("Skill: ${CLAUDE_SKILL_DIR}"),
        "command: expected literal ${CLAUDE_SKILL_DIR}, got: " + commandBody,
      );

      const agentBody = await readFile(
        path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md"),
        "utf8",
      );
      assert.ok(
        agentBody.includes(`Project: ${cwd}`),
        `agent: expected ${cwd} for projectDir, got: ${agentBody}`,
      );
      assert.equal(
        agentBody.includes("${CLAUDE_PROJECT_DIR}"),
        false,
        "agent: no remaining ${CLAUDE_PROJECT_DIR}",
      );
      assert.ok(
        agentBody.includes("Skill: ${CLAUDE_SKILL_DIR}"),
        "agent: expected literal ${CLAUDE_SKILL_DIR}, got: " + agentBody,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SUB-02: user-scope install keeps ${CLAUDE_PROJECT_DIR} literal in skill, command, and agent files", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-sub02-user-"));
    try {
      // arrange
      const locations = locationsFor("user", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        scope: "user",
        skills: [{ sourceName: "tool", body: "Project: ${CLAUDE_PROJECT_DIR}\n" }],
        commands: [{ sourceName: "deploy", body: "# deploy\nProject: ${CLAUDE_PROJECT_DIR}\n" }],
        agents: [{ sourceName: "bot", body: "Project: ${CLAUDE_PROJECT_DIR}\n" }],
      });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "user", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      const errs = notifications.filter((n) => n.severity === "error");
      assert.equal(errs.length, 0, `unexpected errors: ${JSON.stringify(errs)}`);

      const skillBody = await readFile(
        path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md"),
        "utf8",
      );
      assert.ok(
        skillBody.includes("Project: ${CLAUDE_PROJECT_DIR}"),
        "skill: user-scope must keep ${CLAUDE_PROJECT_DIR} literal, got: " + skillBody,
      );

      const commandBody = await readFile(
        path.join(locations.promptsTargetDir, "hello:deploy.md"),
        "utf8",
      );
      assert.ok(
        commandBody.includes("Project: ${CLAUDE_PROJECT_DIR}"),
        "command: user-scope must keep ${CLAUDE_PROJECT_DIR} literal, got: " + commandBody,
      );

      const agentBody = await readFile(
        path.join(locations.agentsDir, "pi-claude-marketplace-hello-bot.md"),
        "utf8",
      );
      assert.ok(
        agentBody.includes("Project: ${CLAUDE_PROJECT_DIR}"),
        "agent: user-scope must keep ${CLAUDE_PROJECT_DIR} literal, got: " + agentBody,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Rollback arms (D-99-05b): a phase that throws after earlier phases committed
// must unwind them, and the assertion is on what the unwind left behind.
// ───────────────────────────────────────────────────────────────────────────

test("PI-15: an mcp phase that cannot run unwinds the hooks bridge and leaves no record", async () => {
  // The hooks bridge writes its config atomically -- there is no staging dir,
  // so its undo is a real removal rather than the discard the other bridges
  // do. Failing the mcp phase (the slot after hooks) is what makes that
  // removal run; occupying <scopeRoot>/mcp-adapter.json with a directory fails the
  // phase without touching any earlier one.
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-hooks-unwind-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        hooksJson: { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "x" }] }] } },
        mcpServers: { server1: { command: "node", args: ["s.js"] } },
      });

      await mkdir(locations.mcpAdapterJsonPath, { recursive: true });

      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      const allText = notifications.map((n) => n.message).join("\n");
      assert.match(allText, /⊘ hello v0\.0\.1 \(failed\)/, `no failed row in:\n${allText}`);

      // The unwind is what these assert: nothing the earlier phases wrote may
      // outlive the failed install, or the next attempt collides with itself.
      const survives = async (p: string): Promise<boolean> =>
        stat(p).then(
          () => true,
          () => false,
        );
      assert.equal(
        await survives(path.join(locations.hooksDir, "hello", "hooks.json")),
        false,
        "the hooks config the hooks phase wrote must be removed by its undo",
      );
      assert.equal(
        await survives(path.join(locations.skillsTargetDir, "hello-tool")),
        false,
        "the skills the first phase staged must not survive the failure",
      );
      const after = await loadState(locations.extensionRoot);
      assert.equal(
        after.marketplaces["mp"]?.plugins["hello"],
        undefined,
        "a failed install must write no record",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// D-141-03: a discovery warning has to reach the user in BOTH modes. It says
// the installed artifact set is smaller than what the author shipped, and the
// install row's resource count gives the user no baseline to notice that.

/**
 * Seed a plugin whose commands directory holds a D-07 collision:
 * `acme-tools/lint.md` elides its head (D-141-01) onto the same
 * `hello:tools:lint` that `tools/lint.md` produces, so one of the two is
 * dropped with a warning.
 */
async function seedCollidingNestedCommands(pluginRoot: string): Promise<void> {
  const commandsDir = path.join(pluginRoot, "commands");
  await mkdir(path.join(commandsDir, "hello-tools"), { recursive: true });
  await mkdir(path.join(commandsDir, "tools"), { recursive: true });
  await writeFile(path.join(commandsDir, "hello-tools", "lint.md"), "first\n");
  await writeFile(path.join(commandsDir, "tools", "lint.md"), "second\n");
}

test("D-141-03: a standalone install surfaces a command discovery warning as a second notification", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-discwarn-"));
    try {
      // arrange
      const marketplaceRoot = path.join(cwd, "mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        commands: [{ sourceName: "keep" }],
      });
      await seedCollidingNestedCommands(path.join(marketplaceRoot, "plugins", "hello"));

      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
      const run = runWithNothingLoaded();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
        },
        {
          message:
            'Plugin "hello" [project] installed; 1 declared component has a note.\n\ncommand source "tools/lint" in "[redacted path]',
          severity: "warning",
        },
      ]);
      verifyBoundary();
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const mode of ["json", "rpc"]) {
  test(`appends install discovery diagnostics after the cascade in ${mode}`, async () => {
    await withHermeticHome(async ({ installPlugin }) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "install-machine-diagnostics-"));
      try {
        const marketplaceRoot = path.join(cwd, "mp-src");
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot,
          marketplaceName: "mp",
          pluginName: "hello",
          commands: [{ sourceName: "keep" }],
        });
        await seedCollidingNestedCommands(path.join(marketplaceRoot, "plugins", "hello"));
        const capture = createJsonCapture();
        const ctx = {
          mode,
          hasUI: mode === "tui" || mode === "rpc",
          get ui() {
            return capture.ui;
          },
        };
        const run = { ...runWithNothingLoaded(), entrySink: capture.entrySink };

        // act
        const installed = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "hello",
        });

        // assert
        assert.strictEqual(installed.status, "installed");
        const locations = locationsFor("project", cwd);
        assert.strictEqual(
          (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["hello"]?.version,
          "0.0.1",
        );
        assert.deepStrictEqual(capture.entries, [
          {
            customType: "claude-plugin",
            payload: {
              schemaVersion: 1,
              origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
              kind: "cascade",
              severity: "info",
              needsReload: true,
              marketplaces: [
                {
                  name: "mp",
                  scope: "project",
                  plugins: [
                    {
                      name: "hello",
                      id: "hello@mp",
                      scope: "project",
                      reasons: [],
                      status: "installed",
                      version: "0.0.1",
                    },
                  ],
                },
              ],
            },
          },
          {
            customType: "claude-plugin",
            payload: {
              schemaVersion: 1,
              origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
              kind: "diagnostic",
              severity: "warning",
              needsReload: false,
              header: 'Plugin "hello" [project] installed; 1 declared component has a note.',
              lines: ['command source "tools/lint" in "[redacted path]'],
            },
          },
        ]);
        capture.assertValid();
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("D-141-03: an orchestrated install carries the same warning on postCommitWarnings", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-discwarn-orch-"));
    try {
      // arrange
      const marketplaceRoot = path.join(cwd, "mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        commands: [{ sourceName: "keep" }],
      });
      await seedCollidingNestedCommands(path.join(marketplaceRoot, "plugins", "hello"));

      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
      const run = runWithNothingLoaded();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(notifications, []);
      const warnings = (outcome as { postCommitWarnings?: readonly string[] }).postCommitWarnings;
      assert.ok(
        warnings?.some((warning) => warning.includes('"hello:tools:lint"')),
        `expected the discovery warning; got: ${JSON.stringify(warnings)}`,
      );
      verifyBoundary();
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("plugin install authentication: threads the github.com bundle to the pinned clone", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-github-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gh",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const authCapture = captureInstallAuth(seamWith(git.gitOps));
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: authCapture.seam,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "gh",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "9.9.9",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(authCapture.calls.length, 1);
      assert.deepStrictEqual(
        authCapture.calls.map(({ auth, cloneUrl }) => ({ auth, cloneUrl })),
        [{ auth: { host: "github.com" }, cloneUrl: "https://github.com/org/repo" }],
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("GHB-03: installing a GitHub-source plugin on an invalid base fails the command and renders no row", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb03-standalone-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gh",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, verifyBoundary } = createNotificationBoundary(0);

      // act & assert
      await assert.rejects(
        () =>
          installPlugin({
            cloneCacheSeam: seamWith(git.gitOps),
            ctx,
            cwd,
            marketplace: "mp",
            run: runWithNothingLoaded(),
            plugin: "gh",
            scope: "project",
          }),
        (error: unknown) => {
          assert.deepStrictEqual(
            error,
            new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
          );
          return true;
        },
      );
      assert.deepStrictEqual(git.state.cloneCalls, []);
      verifyBoundary();
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("NFR-5: installing a pinned GitHub-source plugin from a warm clone ignores an invalid base", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb-warm-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gh",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
      });
      const cloneRoot = await locationsFor("project", cwd).pluginCloneDir(
        pluginCloneKey("https://github.com/org/repo", GIT_SOURCE_SHA),
      );
      await cp(fixtureRepoDir, cloneRoot, { recursive: true });
      const git = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        cloneThrows: new Error("network unreachable: clone"),
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "gh",
        scope: "project",
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.deepStrictEqual(git.state.cloneCalls, []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("GHB-03: an orchestrated install rethrows an invalid base", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb03-orchestrated-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gh",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, verifyBoundary } = createNotificationBoundary(0);

      // act & assert
      await assert.rejects(
        () =>
          installPlugin({
            cloneCacheSeam: seamWith(git.gitOps),
            ctx,
            cwd,
            marketplace: "mp",
            notifications: { mode: "orchestrated" },
            run: runWithNothingLoaded(),
            plugin: "gh",
            scope: "project",
          }),
        (error: unknown) => {
          assert.deepStrictEqual(
            error,
            new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
          );
          return true;
        },
      );
      assert.deepStrictEqual(git.state.cloneCalls, []);
      verifyBoundary();
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("GHB-03: the missing-dependency install rethrows an invalid base", async (t) => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb03-missing-dep-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gp",
        source: { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const locations = locationsFor("project", cwd);
      const { ctx, verifyBoundary } = createNotificationBoundary(0);

      // act & assert
      await assert.rejects(
        () =>
          installMissingDependency({
            ctx,
            run: runWithNothingLoaded(),
            scope: "project",
            cwd,
            marketplace: "mp",
            plugin: "gp",
            ranges: [],
            requiredBy: "deploy-kit@mp",
            cloneCacheSeam: seamWith(git.gitOps),
          }),
        (error: unknown) => {
          assert.deepStrictEqual(
            error,
            new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
          );
          return true;
        },
      );
      assert.deepStrictEqual(git.state.cloneCalls, []);
      assert.strictEqual(
        (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins["gp"],
        undefined,
      );
      verifyBoundary();
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

/**
 * GHB-03: a GitHub-source `gh` whose marketplace entry declares the
 * path-source `dep`. With no clone on disk the walk reads the entry's list, so
 * `dep` commits before `gh` reads the base. Returns the clone fixture's root.
 */
async function seedGitHubRootWithPathDependency(
  cwd: string,
  depMcpServers?: Record<string, unknown>,
): Promise<string> {
  const fixtureRepoDir = path.join(cwd, "repo-fixture");
  const marketplaceRoot = path.join(cwd, "mp-src");
  const githubSource = { source: "github", repo: "org/repo", sha: GIT_SOURCE_SHA };
  await seedGitSourceMarketplace({
    cwd,
    fixtureRepoDir,
    marketplaceName: "mp",
    marketplaceRoot,
    pluginName: "gh",
    source: githubSource,
  });
  const depRoot = path.join(marketplaceRoot, "plugins", "dep");
  await mkdir(path.join(depRoot, "skills", "greet"), { recursive: true });
  await writeFile(
    path.join(depRoot, "skills", "greet", "SKILL.md"),
    "---\nname: greet\n---\n\nHello.\n",
  );
  if (depMcpServers !== undefined) {
    await writeFile(path.join(depRoot, ".mcp.json"), JSON.stringify({ mcpServers: depMcpServers }));
  }

  await writeFile(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [
        { name: "gh", source: githubSource, dependencies: [{ name: "dep" }] },
        { name: "dep", source: "./plugins/dep", version: "0.0.1" },
      ],
    }),
  );
  return fixtureRepoDir;
}

test("GHB-03: an invalid base after a dependency's undo failed reports the rollback partial instead of rethrowing", async (t) => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb03-rollback-partial-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = await seedGitHubRootWithPathDependency(cwd);
      transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) =>
        runPhases(
          phases.map((phase): Phase<C> =>
            phase.name === "dep@mp"
              ? {
                  ...phase,
                  undo: () => {
                    throw new Error("dep undo denied");
                  },
                }
              : phase,
          ),
          ctx,
        );
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "gh",
        scope: "project",
      });

      // assert
      const variableMessage = "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.";
      assert.deepStrictEqual(outcome, {
        status: "failed",
        error: new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
        cause: `${variableMessage}\n\ncause: ${variableMessage}`,
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "Some plugin operations have failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ dep@mp (failed) {dependency failed}\n" +
            "  ⊘ gh (failed) {rollback partial}\n" +
            `    cause: ${variableMessage}\n` +
            "    [dep@mp] (rollback failed)\n" +
            "      cause: dep undo denied",
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(git.state.cloneCalls, []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("GHB-03: an invalid base after a dependency rewrote the MCP config reports the notice instead of rethrowing", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-ghb03-mcp-notice-"));
    try {
      // arrange
      setGitHubBaseUrl(t, "http://mirror.example");
      const fixtureRepoDir = await seedGitHubRootWithPathDependency(cwd, {
        server2: { command: "node" },
      });
      await writeCommentedProjectAdapterFile(cwd);
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run, notifications } = makeCtx({
        mcpImplementation: "adapter",
      });

      // act
      await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "gh",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "Some plugin operations have failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ dep@mp (failed) {dependency failed}\n" +
            "  ⊘ gh (failed)\n" +
            "    cause: PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.",
          severity: "error",
        },
        PROJECT_COMMENTS_DROPPED_NOTICE,
      ]);
      assert.deepStrictEqual(git.state.cloneCalls, []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: threads a host-keyed bundle for a host the registry does not claim", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-providerless-"));
    try {
      // arrange
      const cloneUrl = "https://gitlab.example.com/o/r";
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "public",
        source: { source: "url", url: cloneUrl, sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const authCapture = captureInstallAuth(seamWith(git.gitOps));
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: authCapture.seam,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "public",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "9.9.9",
      });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(
        authCapture.calls.map(({ auth, cloneUrl: capturedUrl }) => ({
          auth,
          cloneUrl: capturedUrl,
        })),
        [{ auth: { host: "gitlab.example.com" }, cloneUrl }],
      );
      assert.deepStrictEqual(
        git.state.cloneCalls.map(({ auth, noCheckout, ref, singleBranch, url }) => ({
          authHost: auth?.host,
          noCheckout,
          ref,
          singleBranch,
          url,
        })),
        [
          {
            authHost: "gitlab.example.com",
            // SG-TRN-02: the first rung of the pin ladder checks nothing out.
            noCheckout: true,
            ref: undefined,
            singleBranch: undefined,
            url: cloneUrl,
          },
        ],
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: threads the gitlab.com bundle onto the canonical clone", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-gitlab-"));
    try {
      // arrange
      const cloneUrl = "https://gitlab.com/o/r";
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "gitlab",
        source: { source: "url", url: cloneUrl, sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const authCapture = captureInstallAuth(seamWith(git.gitOps));
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: authCapture.seam,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "gitlab",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "9.9.9",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(authCapture.calls.length, 1);
      assert.deepStrictEqual(
        authCapture.calls.map(({ auth, cloneUrl: recordedCloneUrl }) => ({
          auth,
          cloneUrl: recordedCloneUrl,
        })),
        [{ auth: { host: "gitlab.com" }, cloneUrl }],
      );
      assert.deepStrictEqual(
        git.state.cloneCalls.map(({ url }) => url),
        [cloneUrl],
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: classifies a providerless 401 and shows its typed line and remedy (D-SG-31)", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-401-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "private",
        source: {
          source: "url",
          url: "https://gitlab.example.com/o/private",
          sha: GIT_SOURCE_SHA,
        },
      });
      const cloneError = new GitCommandError(
        { kind: "https-auth", detail: "rejected" },
        { operation: "clone", exitCode: 128 },
      );
      const git = createGitOps({ cloneThrows: cloneError, fixtureSourceDir: fixtureRepoDir });
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "private",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause: `git clone failed: https-auth, exit code 128\n\ncause: git clone failed: https-auth, exit code 128 -> ${HTTPS_AUTH_REMEDY}`,
        error: cloneError,
        status: "failed",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ private (failed) {authentication required}\n" +
            `    cause: git clone failed: https-auth, exit code 128 -> ${HTTPS_AUTH_REMEDY}`,
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: names a network failure network unreachable and keeps its cause", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-network-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "network",
        source: { source: "url", url: "https://gitlab.example.com/o/r", sha: GIT_SOURCE_SHA },
      });
      const cloneError = new GitCommandError(
        { kind: "network", curlCode: 7 },
        { operation: "clone", exitCode: 128 },
      );
      const git = createGitOps({ cloneThrows: cloneError, fixtureSourceDir: fixtureRepoDir });
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "network",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause:
          "git clone failed: network, exit code 128\n\ncause: git clone failed: network, exit code 128",
        error: cloneError,
        status: "failed",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ network (failed) {network unreachable}\n    cause: git clone failed: network, exit code 128",
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: contains a non-Error clone failure without synthesizing a row cause", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-non-error-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "oddball",
        source: { source: "url", url: "https://gitlab.example.com/o/r", sha: GIT_SOURCE_SHA },
      });
      const git = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const cloneCache = seamWith(git.gitOps);
      const seam: InstallCloneCacheSeam = {
        materializeOrRefreshPluginMirror: cloneCache.materializeOrRefreshPluginMirror,
        materializePluginCommitCopy: cloneCache.materializePluginCommitCopy,
        materializePluginClone: async () => {
          await Promise.resolve();
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- a non-Error rejection is the behavior under test
          throw "disk exploded";
        },
        resolvePluginPin: cloneCache.resolvePluginPin,
      };
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seam,
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "oddball",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause: "disk exploded\n\ncause: disk exploded",
        error: new Error("disk exploded"),
        status: "failed",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ oddball (failed)\n    cause: disk exploded",
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("plugin install authentication: classifies a GitHub clone that git found no credential for as {authentication required} with its https clone note", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-auth-no-credential-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "private",
        source: { source: "github", repo: "org/private", sha: GIT_SOURCE_SHA },
      });
      const cloneError = new GitCommandError(
        { kind: "https-auth", detail: "no-credential" },
        { operation: "clone", exitCode: 128 },
      );
      const git = createGitOps({ cloneThrows: cloneError, fixtureSourceDir: fixtureRepoDir });
      const { ctx, notifications, run } = makeCtx();

      // act: D-SG-24 keeps the clone on its one https attempt, so no ssh
      // retry follows the refusal this case is about.
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "private",
        scope: "project",
        transportContext: defaultPluginTransportContext({ CLAUDE_CODE_PLUGIN_PREFER_HTTPS: "1" }),
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause: `git clone failed: https-auth, exit code 128\n\ncause: git clone failed: https-auth, exit code 128 -> ${HTTPS_AUTH_REMEDY}`,
        error: cloneError,
        status: "failed",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n● mp [project]\n  ⊘ private (failed) {authentication required}\n" +
            "    Cloning via HTTPS: https://github.com/org/private.git\n" +
            `    cause: git clone failed: https-auth, exit code 128 -> ${HTTPS_AUTH_REMEDY}`,
          severity: "error",
        },
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("install cleans up each bridge staging root inside its own phase and a repeat install changes nothing", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-bridge-staging-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        agents: [{ sourceName: "reviewer" }],
        commands: [{ sourceName: "deploy" }],
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "complete",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      // PI-8: `absent` until the owning bridge's phase has created its
      // per-call staging root, `empty` once that phase's post-commit
      // `cleanupStaging` has removed it again, and the surviving inventory
      // when anything is left behind.
      const stagingState = async (root: string): Promise<string> => {
        if (!(await pathExists(root))) {
          return "absent";
        }

        const survivors = await retryTree(root);
        return survivors.length === 0 ? "empty" : survivors.join(",");
      };

      const stagingCensus = async (phase: string): Promise<string> =>
        [
          `before:${phase}`,
          `skills=${await stagingState(locations.skillsStagingDir)}`,
          `commands=${await stagingState(locations.commandsStagingDir)}`,
          `agents=${await stagingState(locations.agentsStagingDir)}`,
        ].join(" ");
      const stagingLedger: string[] = [];
      transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) =>
        runPhases(
          phases.map((phase): Phase<C> => ({
            ...phase,
            do: async (phaseCtx: C) => {
              stagingLedger.push(await stagingCensus(phase.name));
              await phase.do(phaseCtx);
            },
          })),
          ctx,
        );
      const { ctx, notifications, run } = makeCtx({ piSubagentsLoaded: true });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "complete",
        scope: "project",
      });
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstTree = await retryTree(locations.scopeRoot);
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "complete",
        scope: "project",
      });

      // assert
      // Each bridge creates AND cleans up its staging root within its own
      // phase, so a root reads `absent` until its phase has run and `empty`
      // from the next phase onward. The census therefore pins the
      // skills -> commands -> agents cleanup order the phase array fixes,
      // and any staging tree a bridge failed to reclaim would appear here as
      // a surviving inventory instead of `empty`.
      //
      // RESV-01: the census observes BOTH ledgers install schedules. The OUTER
      // cascade ledger carries one phase per closure member, named by the
      // member's `<plugin>@<marketplace>` key, and each of those phases runs
      // the six-phase bridge ledger inside itself. The trailing
      // `complete@mp` row is the SECOND install: its cascade phase runs and the
      // bridge ledger inside it throws `already installed` before scheduling a
      // phase of its own, which is why no bridge rows follow it.
      assert.deepStrictEqual(stagingLedger, [
        "before:complete@mp skills=absent commands=absent agents=absent",
        "before:skills skills=absent commands=absent agents=absent",
        "before:commands skills=empty commands=absent agents=absent",
        "before:agents skills=empty commands=empty agents=absent",
        "before:hooks skills=empty commands=empty agents=empty",
        "before:mcp skills=empty commands=empty agents=empty",
        "before:workflows skills=empty commands=empty agents=empty",
        "before:packages skills=empty commands=empty agents=empty",
        "before:state skills=empty commands=empty agents=empty",
        "before:complete@mp skills=empty commands=empty agents=empty",
      ]);
      assert.deepStrictEqual(first, {
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: false,
        postCommitWarnings: [
          "[reviewer] source description was missing or empty -- using fallback",
        ],
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assertRetryFailure(second, 'Plugin "complete" is already installed in marketplace "mp".');
      assert.deepStrictEqual(notifications, []);
      assert.notStrictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(firstStateBytes, await readFile(locations.stateJsonPath, "utf8"));
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "agents/pi-claude-marketplace-complete-reviewer.md",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/agents-staging/",
        "pi-claude-marketplace/commands-staging/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/complete/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/prompts/complete:deploy.md",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/complete-audit/",
        "pi-claude-marketplace/resources/skills/complete-audit/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.complete?.resources,
        {
          agents: ["pi-claude-marketplace-complete-reviewer"],
          hooks: [],
          mcpServers: [],
          prompts: ["complete:deploy"],
          skills: ["complete-audit"],
          workflows: [],
        },
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("HSRC-05: install stages the resolved hooks when the hooks file changes after resolution", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-hooks-resolved-race-"));
    try {
      // arrange
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hooky",
      });
      const hooksPath = path.join(pluginRoot, "hooks", "hooks.json");
      let hooksPhaseCalls = 0;
      transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) =>
        runPhases(
          phases.map((phase): Phase<C> => ({
            ...phase,
            do: async (phaseCtx: C) => {
              if (phase.name === "hooks") {
                hooksPhaseCalls += 1;
                await writeFile(hooksPath, "{");
              }

              await phase.do(phaseCtx);
            },
          })),
          ctx,
        );
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      });
      assert.strictEqual(hooksPhaseCalls, 1);
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(
        JSON.parse(
          await readFile(
            path.join(locationsFor("project", cwd).hooksDir, "hooky", "hooks.json"),
            "utf8",
          ),
        ),
        { PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }] },
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: post-save hook-cache failure stays installed and retry is idempotent", async (t) => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-hooks-post-save-race-"));
    try {
      // arrange
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hooky",
      });
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      let activeSchedule = firstSchedule;
      let hookCacheFault = true;
      const originalRoutingRead = hooksRouting.readAndCachePluginHooks.bind(hooksRouting);
      t.mock.method(
        hooksRouting,
        "readAndCachePluginHooks",
        async (
          opts: Parameters<InstallHooksRouting["readAndCachePluginHooks"]>[0],
        ): Promise<void> => {
          activeSchedule.push(
            hookCacheFault ? "post-save:hook-cache:failed" : "post-save:hook-cache:ok",
          );
          if (hookCacheFault) {
            throw new Error("post-save hook read denied");
          }

          await originalRoutingRead(opts);
        },
      );
      const locations = locationsFor("project", cwd);
      const manifestBytes = await readFile(manifestPath, "utf8");
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstTree = await retryTree(locations.scopeRoot);
      hookCacheFault = false;
      activeSchedule = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(first, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      });
      assertRetryFailure(second, 'Plugin "hooky" is already installed in marketplace "mp".');
      assert.deepStrictEqual(firstSchedule, ["post-save:hook-cache:failed"]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, await readFile(locations.stateJsonPath, "utf8"));
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hooky/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hooky/",
        "pi-claude-marketplace/hooks/hooky/hooks.json",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hooky?.resources,
        { agents: [], hooks: ["hooky"], mcpServers: [], prompts: [], skills: [], workflows: [] },
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("RESV-01: a post-save routing rebuild failure leaves the install recorded with its hooks on disk", async (t) => {
  await withHermeticHome(async ({ hooksRouting, installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-hooks-post-save-rebuild-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hooky",
      });
      const schedule: string[] = [];
      t.mock.method(hooksRouting, "rebuildRoutingTables", () => {
        schedule.push("post-save:rebuild:failed");
        throw new Error("post-save routing rebuild denied");
      });
      const locations = locationsFor("project", cwd);
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: false,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(schedule, ["post-save:rebuild:failed"]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/hooky/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/hooks/hooky/",
        "pi-claude-marketplace/hooks/hooky/hooks.json",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hooky?.resources,
        { workflows: [], agents: [], hooks: ["hooky"], mcpServers: [], prompts: [], skills: [] },
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: disabled cascade failure preserves shrunken record and retry is safely idempotent", async (t) => {
  await withHermeticHome(async ({ hooksRouting, installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-disable-hooks-mcp-failure-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        entryDefaultEnabled: false,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        mcpServers: { server: { command: "node", args: ["server.js"] } },
        pluginName: "hooky",
      });
      const cacheError = new Error("routing rebuild denied");
      t.mock.method(hooksRouting, "rebuildRoutingTables", () => {
        throw cacheError;
      });
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      let activeSchedule = firstSchedule;
      let mcpFault = true;
      let mcpError: Error | undefined;
      transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) => {
        const phasesResult = await runPhases(phases, ctx);
        // RESV-01: install schedules TWO ledgers -- the outer cascade, one
        // phase per closure member, and the six-phase bridge ledger inside each
        // of those phases. The fault arms after the BRIDGE ledger commits, so
        // the arming gate names that ledger by a phase it owns rather than
        // firing on whichever `runPhases` call returns first.
        if (phasesResult.ok && mcpFault && phases.some((phase) => phase.name === "mcp")) {
          activeSchedule.push("commit:mcp", "disable:mcp:armed");
          await chmod(locations.mcpAdapterJsonPath, 0o000);
          try {
            await readFile(locations.mcpAdapterJsonPath, "utf8");
            assert.fail("expected the permission fixture to refuse the MCP read");
          } catch (error) {
            mcpError = error as Error;
          }
        }

        return phasesResult;
      };

      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      const { ctx, notifications, run } = makeCtx();

      // act
      const first = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstConfigBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      const firstTree = await retryTree(locations.scopeRoot);
      mcpFault = false;
      await chmod(locations.mcpAdapterJsonPath, 0o600);
      activeSchedule = secondSchedule;
      const second = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hooky",
        scope: "project",
      });

      // assert
      assert.ok(mcpError !== undefined);
      assert.deepStrictEqual(first, {
        cause: mcpError.message,
        error: mcpError,
        status: "failed",
      });
      assertRetryFailure(second, 'Plugin "hooky" is already installed in marketplace "mp".');
      assert.deepStrictEqual(firstSchedule, ["commit:mcp", "disable:mcp:armed"]);
      assert.deepStrictEqual(secondSchedule, []);
      assert.deepStrictEqual(notifications, []);
      assert.notStrictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(firstStateBytes, await readFile(locations.stateJsonPath, "utf8"));
      assert.match(firstConfigBytes, /"enabled": false/);
      assert.strictEqual(firstConfigBytes, await readFile(locations.baseConfigJsonPath, "utf8"));
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), firstTree);
      assert.deepStrictEqual(firstTree, [
        "claude-plugins.json",
        "mcp-adapter.json",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/hooks/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.hooky?.resources,
        { agents: [], hooks: [], mcpServers: ["server"], prompts: [], skills: [], workflows: [] },
      );
      await assert.rejects(stat(path.join(locations.hooksDir, "hooky", "hooks.json")), /ENOENT/);
    } finally {
      const locations = locationsFor("project", cwd);
      await chmod(locations.mcpAdapterJsonPath, 0o600).catch(() => undefined);
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("orchestrated install returns the invalid-config outcome without emitting", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-orchestrated-invalid-config-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
      });
      await writeFile(locations.baseConfigJsonPath, "{ not valid json", "utf8");
      const stateBytes = await readFile(path.join(locations.extensionRoot, "state.json"), "utf8");
      const expectedError = new Error(
        'Config file "claude-plugins.json" failed schema validation.',
      );
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause: 'Config file "claude-plugins.json" failed schema validation.',
        error: expectedError,
        status: "failed",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(
        await readFile(path.join(locations.extensionRoot, "state.json"), "utf8"),
        stateBytes,
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("orchestrated install reports when the state write does not retain its fresh record", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-fresh-record-race-"));
    const originalParse: (text: string) => unknown = JSON.parse;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        entryDefaultEnabled: false,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "vanishing",
      });
      const seededBytes = await readFile(locations.stateJsonPath, "utf8");
      const seededState = await loadState(locations.extensionRoot);
      const parse = t.mock.method(JSON, "parse", (text: string): unknown => {
        if (text === seededBytes) {
          const parsed = structuredClone(seededState);
          const marketplace = parsed.marketplaces.mp;
          if (marketplace !== undefined) {
            marketplace.plugins = new Proxy(marketplace.plugins, {
              defineProperty(target, property, descriptor) {
                return property === "vanishing"
                  ? true
                  : Reflect.defineProperty(target, property, descriptor);
              },
            });
          }

          return parsed;
        }

        return originalParse(text);
      });
      const { ctx, notifications, run } = makeCtx();
      const expectedError = new Error(
        'installPlugin: internal error -- the state phase left no record for plugin "vanishing" to disable.',
      );

      // act
      const outcome = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "vanishing",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause:
          'installPlugin: internal error -- the state phase left no record for plugin "vanishing" to disable.',
        error: expectedError,
        status: "failed",
      });
      assert.ok(parse.mock.callCount() >= 1);
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.vanishing,
        undefined,
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("install forwards an explicit version pin from the entrypoint options", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-explicit-options-"));
    try {
      // arrange
      const marketplaceRoot = path.join(cwd, "mp-src");
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot,
        pluginName: "plain",
      });
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        pinVersionOverride: "pinned-by-entrypoint",
        plugin: "plain",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: false,
        status: "installed",
        version: "pinned-by-entrypoint",
      });
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(
        (await loadState(locationsFor("project", cwd).extensionRoot)).marketplaces.mp?.plugins
          .plain,
        {
          compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
          compatibilityBasis: "neutral",
          dependencyDisabled: false,
          enabled: true,
          hookEntries: [],
          provenance: "explicit",
          installedAt: (await loadState(locationsFor("project", cwd).extensionRoot)).marketplaces.mp
            ?.plugins.plain?.installedAt,
          mcpBundle: false,
          mcpServerConfigs: [],
          resolvedSource: pluginRoot,
          resources: {
            agents: [],
            hooks: [],
            mcpServers: [],
            prompts: [],
            skills: [],
            workflows: [],
          },
          updatedAt: (await loadState(locationsFor("project", cwd).extensionRoot)).marketplaces.mp
            ?.plugins.plain?.updatedAt,
          userConfig: null,
          version: "pinned-by-entrypoint",
        },
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("an unpinned ref-only source forwards the moving ref to its cold mirror clone", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-unpinned-ref-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        fixtureRepoDir,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "moving",
        source: { ref: "main", source: "url", url: "https://example.com/org/repo" },
      });
      const headSha = "1234567890abcdef1234567890abcdef12345678";
      const git = createGitOps({
        fixtureSourceDir: fixtureRepoDir,
        head: headSha,
        localRefs: { "refs/heads/main": headSha },
        remoteRefs: { "refs/remotes/origin/main": headSha },
      });
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        cloneCacheSeam: seamWith(git.gitOps),
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "moving",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "9.9.9",
      });
      assert.deepStrictEqual(
        git.state.cloneCalls.map(({ ref, singleBranch, recurseSubmodules, url }) => ({
          ref,
          singleBranch,
          recurseSubmodules,
          url,
        })),
        [
          {
            ref: "main",
            singleBranch: true,
            recurseSubmodules: true,
            url: "https://example.com/org/repo",
          },
        ],
      );
      assert.deepStrictEqual(notifications, []);
      assert.equal(
        (await loadState(locationsFor("project", cwd).extensionRoot)).marketplaces.mp?.plugins
          .moving?.resolvedSha,
        headSha,
      );
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("standalone install normalizes a non-Error lock-directory failure", async (t) => {
  await withHermeticHome(async ({ installPlugin, transaction }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-lock-non-error-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
      });
      const transactionCall = t.mock.method(transaction, "withLockedStateTransaction", () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- a non-Error throw is the behavior under test
        throw "lock directory unavailable";
      });
      const { ctx, notifications, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "hello",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(outcome, {
        cause: "lock directory unavailable\n\ncause: lock directory unavailable",
        error: new Error("lock directory unavailable"),
        status: "failed",
      });
      assert.deepStrictEqual(notifications, [
        {
          message: "A plugin operation has failed.\n\n● mp [project]\n  ⊘ hello (failed)",
          severity: "error",
        },
      ]);
      assert.strictEqual(transactionCall.mock.callCount(), 1);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: commands prepare failure after a committed skill converges on the same root", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-commands-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        commands: [{ sourceName: "deploy" }],
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      await mkdir(path.dirname(locations.commandsStagingDir), { recursive: true });
      await writeFile(locations.commandsStagingDir, "fault: commands staging is not a directory");
      const faultTree = await retryTree(locations.scopeRoot);
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          agentsStagingDir: locations.agentsStagingDir,
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await rm(locations.commandsStagingDir, { force: true });
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assertRetryPartialFailure(
        first,
        retryStagingMkdirPrefix(locations.commandsStagingDir),
        RETRY_STAGING_UUID,
      );
      assert.deepStrictEqual(second, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
      assert.notStrictEqual(await readFile(locations.stateJsonPath, "utf8"), stateBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "undo:skills",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: ["retryable:deploy"],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/commands-staging",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(faultTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/commands-staging",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/commands-staging/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/retryable/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/prompts/retryable:deploy.md",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/retryable-audit/",
        "pi-claude-marketplace/resources/skills/retryable-audit/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: skills prepare failure with no committed phases converges on the same root", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-skills-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      await mkdir(path.dirname(locations.skillsStagingDir), { recursive: true });
      await writeFile(locations.skillsStagingDir, "fault: skills staging is not a directory");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await rm(locations.skillsStagingDir, { force: true });
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assertRetryPartialFailure(
        first,
        retryStagingMkdirPrefix(locations.skillsStagingDir),
        RETRY_STAGING_UUID,
      );
      assert.deepStrictEqual(second, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, ["prepare:skills"]);
      assert.deepStrictEqual(secondSchedule, ["prepare:skills", "commit:skills"]);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/skills-staging",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/data/",
        "pi-claude-marketplace/data/mp/",
        "pi-claude-marketplace/data/mp/retryable/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/resources/skills/retryable-audit/",
        "pi-claude-marketplace/resources/skills/retryable-audit/SKILL.md",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: [],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: agents prepare failure after committed commands unwinds newest first", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-agents-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath, pluginRoot } = await seedPathMarketplaceWithPlugin({
        agents: [{ sourceName: "reviewer" }],
        commands: [{ sourceName: "deploy" }],
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      await writeFile(
        path.join(pluginRoot, "agents", "reviewer.md"),
        "---\nname: reviewer\ndescription: Reviews changes.\ntools: Read,Grep\n---\n\nBody.\n",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      await mkdir(path.dirname(locations.agentsStagingDir), { recursive: true });
      await writeFile(locations.agentsStagingDir, "fault: agents staging is not a directory");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentTarget: path.join(
            locations.agentsDir,
            "pi-claude-marketplace-retryable-reviewer.md",
          ),
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await rm(locations.agentsStagingDir, { force: true });
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assertRetryPartialFailure(
        first,
        retryStagingMkdirPrefix(locations.agentsStagingDir),
        RETRY_STAGING_UUID,
      );
      assert.deepStrictEqual(second, {
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "undo:commands",
        "undo:skills",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "commit:agents",
      ]);
      assert.deepStrictEqual(firstTree, [
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-staging",
        "pi-claude-marketplace/commands-staging/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: ["pi-claude-marketplace-retryable-reviewer"],
          hooks: [],
          mcpServers: [],
          prompts: ["retryable:deploy"],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
      const finalTree = await retryTree(locations.scopeRoot);
      assert.strictEqual(finalTree.filter((entry) => entry.includes("retryable-audit")).length, 2);
      assert.strictEqual(finalTree.filter((entry) => entry.includes("retryable:deploy")).length, 1);
      assert.strictEqual(
        finalTree.filter((entry) => entry.includes("retryable-reviewer")).length,
        1,
      );
      assert.strictEqual(
        finalTree.some((entry) => entry.includes("-staging/") && /[0-9a-f-]{36}/.test(entry)),
        false,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: hooks staging refusal after three bridges retries without reseeding", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-hooks-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath, pluginRoot } = await seedPathMarketplaceWithPlugin({
        agents: [{ sourceName: "reviewer" }],
        commands: [{ sourceName: "deploy" }],
        cwd,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      await writeFile(
        path.join(pluginRoot, "agents", "reviewer.md"),
        "---\nname: reviewer\ndescription: Reviews changes.\ntools: Read,Grep\n---\n\nBody.\n",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      const outsideDir = path.join(cwd, "outside");
      await mkdir(outsideDir);
      const escapeLink = path.join(pluginRoot, "hooks", "escape");
      const expectedRefusal =
        `hooks subtree symlink ${escapeLink} contains symlink ${escapeLink} -> ${outsideDir} ` +
        `(parent: ${pluginRoot}, target: ${await realpath(outsideDir)}).`;
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      let hooksFault = true;
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentTarget: path.join(
            locations.agentsDir,
            "pi-claude-marketplace-retryable-reviewer.md",
          ),
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
          beforePhase: async (phase) => {
            if (phase === "hooks") {
              activeSchedule.current.push("prepare:hooks");
              if (hooksFault) {
                await symlink(outsideDir, escapeLink);
              }
            }
          },
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      hooksFault = false;
      await unlink(escapeLink);
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assertRetryFailure(first, expectedRefusal);
      assert.deepStrictEqual(second, {
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "commit:agents",
        "prepare:hooks",
        "undo:agents",
        "undo:commands",
        "undo:skills",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "commit:agents",
        "prepare:hooks",
      ]);
      assert.deepStrictEqual(firstTree, [
        "agents/",
        "pi-claude-marketplace/",
        "pi-claude-marketplace/agents-index.json",
        "pi-claude-marketplace/agents-staging/",
        "pi-claude-marketplace/commands-staging/",
        "pi-claude-marketplace/resources/",
        "pi-claude-marketplace/resources/prompts/",
        "pi-claude-marketplace/resources/skills/",
        "pi-claude-marketplace/skills-staging/",
        "pi-claude-marketplace/state.json",
      ]);
      const record = (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable;
      assert.deepStrictEqual(record?.resources, {
        agents: ["pi-claude-marketplace-retryable-reviewer"],
        hooks: ["retryable"],
        mcpServers: [],
        prompts: ["retryable:deploy"],
        skills: ["retryable-audit"],
        workflows: [],
      });
      assert.deepStrictEqual(record?.hookEntries, [{ event: "PreToolUse", matcher: "" }]);
      const finalTree = await retryTree(locations.scopeRoot);
      assert.strictEqual(finalTree.filter((entry) => entry.endsWith("hooks.json")).length, 1);
      assert.strictEqual(
        finalTree.some((entry) => /[0-9a-f-]{36}/.test(entry)),
        false,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: MCP prepare failure after hooks compensates every completed bridge", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-mcp-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath, pluginRoot } = await seedPathMarketplaceWithPlugin({
        agents: [{ sourceName: "reviewer" }],
        commands: [{ sourceName: "deploy" }],
        cwd,
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo valid", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        mcpServers: { server: { command: "node" } },
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      await writeFile(
        path.join(pluginRoot, "agents", "reviewer.md"),
        "---\nname: reviewer\ndescription: Reviews changes.\ntools: Read,Grep\n---\n\nBody.\n",
      );
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      await mkdir(locations.mcpAdapterJsonPath, { recursive: true });
      // Read back the runtime's own errno wording: later majors append the offending path to it.
      // The failure's IDENTITY is not runtime-owned, so it is pinned here rather than left to the
      // composition: the probe is the same read production makes, so it moves with whatever is on
      // disk. A fixture that drifted to a missing file would report ENOENT on both sides and leave
      // this case green against a different failure entirely.
      const readFailure = await readFile(locations.mcpAdapterJsonPath, "utf8").catch(
        (error: unknown) => {
          const errno = error as NodeJS.ErrnoException;
          assert.deepStrictEqual(
            { code: errno.code, syscall: errno.syscall },
            { code: "EISDIR", syscall: "read" },
          );
          return errno.message;
        },
      );
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentTarget: path.join(
            locations.agentsDir,
            "pi-claude-marketplace-retryable-reviewer.md",
          ),
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await rm(locations.mcpAdapterJsonPath, { recursive: true });
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assertRetryFailure(first, readFailure);
      assert.deepStrictEqual(second, {
        declaresAgents: true,
        declaresMcp: { kind: "mcp", runEvery: "both" },
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "commit:agents",
        "undo:agents",
        "undo:commands",
        "undo:skills",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
        "prepare:agents",
        "commit:agents",
      ]);
      assert.strictEqual(firstTree.includes("mcp-adapter.json/"), true);
      assert.strictEqual(
        firstTree.some((entry) => entry.endsWith("hooks.json")),
        false,
      );
      assert.strictEqual(
        firstTree.some((entry) => entry.includes("retryable-audit/SKILL.md")),
        false,
      );
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: ["pi-claude-marketplace-retryable-reviewer"],
          hooks: ["retryable"],
          mcpServers: ["server"],
          prompts: ["retryable:deploy"],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
      const finalTree = await retryTree(locations.scopeRoot);
      assert.strictEqual(finalTree.filter((entry) => entry === "mcp-adapter.json").length, 1);
      assert.strictEqual(
        finalTree.some((entry) => /[0-9a-f-]{36}/.test(entry)),
        false,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: non-containment undo failure reports ordered rollback partials then recovers", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-rollback-partial-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        commands: [{ sourceName: "deploy" }],
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      await mkdir(path.dirname(locations.commandsStagingDir), { recursive: true });
      await writeFile(locations.commandsStagingDir, "fault: commands staging is not a directory");
      const skillTarget = path.join(locations.skillsTargetDir, "retryable-audit");
      const undoFault = { enabled: true, message: "skill undo denied", target: skillTarget };
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget,
          undoFault,
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      undoFault.enabled = false;
      await rm(locations.commandsStagingDir, { force: true });
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      const rawCause = assertRetryPartialFailure(
        first,
        retryStagingMkdirPrefix(locations.commandsStagingDir),
        RETRY_STAGING_UUID,
        true,
      );
      const rollbackError = (first as { readonly error: Error }).error;
      assert.ok(rollbackError.cause instanceof Error);
      assert.strictEqual(rollbackError.cause.message, rawCause);
      const expectedCause = redactAbsolutePaths(rawCause);
      assert.deepStrictEqual(second, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ retryable v0.0.1 (failed) {rollback partial}\n" +
            `    cause: ${expectedCause} -> ${expectedCause}\n` +
            "    [skills] (rollback failed)\n" +
            "      cause: skill undo denied",
          severity: "error",
        },
        {
          message: "● mp [project]\n  ● retryable v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "undo:skills",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
      ]);
      assert.strictEqual(
        firstTree.includes("pi-claude-marketplace/resources/skills/retryable-audit/SKILL.md"),
        true,
      );
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: ["retryable:deploy"],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
      const finalTree = await retryTree(locations.scopeRoot);
      assert.strictEqual(
        finalTree.filter((entry) => entry.endsWith("retryable-audit/SKILL.md")).length,
        1,
      );
      assert.strictEqual(
        finalTree.filter((entry) => entry.endsWith("retryable:deploy.md")).length,
        1,
      );
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: containment failure preserves the refused residue and succeeds after unlink", async () => {
  await withHermeticHome(async ({ installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-containment-"));
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      const skillTarget = path.join(locations.skillsTargetDir, "retryable-audit");
      await mkdir(locations.skillsTargetDir, { recursive: true });
      await symlink("/tmp/retry-proof-decoy", skillTarget);
      const expectedRefusal =
        `skill target destination contains symlink ${skillTarget} -> ` +
        `/tmp/retry-proof-decoy (parent: ${locations.skillsTargetDir}, target: ${skillTarget}).`;
      const redactedRefusal = redactAbsolutePaths(expectedRefusal);
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget,
        },
        activeSchedule,
      );
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      await unlink(skillTarget);
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        ctx,
        cwd,
        marketplace: "mp",
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(Object.keys(first).sort(), ["cause", "error", "status"]);
      assert.strictEqual(first.status, "failed");
      assert.ok(first.error instanceof SymlinkRefusedError);
      assert.strictEqual(first.error.name, "SymlinkRefusedError");
      assert.strictEqual(first.error.parent, locations.skillsTargetDir);
      assert.strictEqual(first.error.child, skillTarget);
      assert.strictEqual(first.error.linkPath, skillTarget);
      assert.strictEqual(first.error.linkTarget, "/tmp/retry-proof-decoy");
      assert.strictEqual(first.error.message, expectedRefusal);
      assert.strictEqual(first.error.cause, undefined);
      assert.strictEqual(first.cause, `${redactedRefusal}\n\ncause: ${redactedRefusal}`);
      assert.deepStrictEqual(second, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● mp [project]\n" +
            "  ⊘ retryable v0.0.1 (failed)\n" +
            `    cause: ${redactedRefusal}`,
          severity: "error",
        },
        {
          message: "● mp [project]\n  ● retryable v0.0.1 (installed)\n\n/reload to pick up changes",
        },
      ]);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, ["prepare:skills"]);
      assert.deepStrictEqual(secondSchedule, ["prepare:skills", "commit:skills"]);
      assert.strictEqual(
        firstTree.includes("pi-claude-marketplace/resources/skills/retryable-audit"),
        true,
      );
      assert.strictEqual(firstTree.includes("pi-claude-marketplace/skills-staging/"), true);
      assert.deepStrictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable?.resources,
        {
          agents: [],
          hooks: [],
          mcpServers: [],
          prompts: [],
          skills: ["retryable-audit"],
          workflows: [],
        },
      );
      assert.strictEqual((await stat(skillTarget)).isDirectory(), true);
    } finally {
      restoreSchedule?.();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("retry proof: install: state commit race after staged work retries from unchanged state bytes", async (t) => {
  await withHermeticHome(async ({ completionCache, installPlugin, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-retry-state-race-"));
    const originalParse: (text: string) => unknown = JSON.parse;
    let parseMock: ReturnType<typeof t.mock.method> | undefined;
    let restoreSchedule: (() => void) | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      const { manifestPath } = await seedPathMarketplaceWithPlugin({
        commands: [{ sourceName: "deploy" }],
        cwd,
        entryDefaultEnabled: false,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "retryable",
        skills: [{ sourceName: "audit" }],
      });
      const stateBytes = await readFile(locations.stateJsonPath, "utf8");
      const manifestBytes = await readFile(manifestPath, "utf8");
      const firstSchedule: string[] = [];
      const secondSchedule: string[] = [];
      const activeSchedule = { current: firstSchedule };
      const seededState = await loadState(locations.extensionRoot);
      let eraseFreshRecord = true;
      parseMock = t.mock.method(JSON, "parse", (text: string): unknown => {
        if (eraseFreshRecord && text === stateBytes) {
          const parsed = structuredClone(seededState);
          const marketplace = parsed.marketplaces.mp;
          if (marketplace !== undefined) {
            marketplace.plugins = new Proxy(marketplace.plugins, {
              defineProperty(target, property, descriptor) {
                return property === "retryable"
                  ? true
                  : Reflect.defineProperty(target, property, descriptor);
              },
            });
          }

          return parsed;
        }

        return originalParse(text);
      });
      restoreSchedule = observeRetryBridgeSchedule(
        transactionControl,
        {
          agentsStagingDir: locations.agentsStagingDir,
          commandsStagingDir: locations.commandsStagingDir,
          commandTarget: path.join(locations.promptsTargetDir, "retryable:deploy.md"),
          skillsStagingDir: locations.skillsStagingDir,
          skillTarget: path.join(locations.skillsTargetDir, "retryable-audit"),
        },
        activeSchedule,
      );
      const cacheDrops = observeCompletionDrops(t, completionCache);
      const { ctx, notifications, run } = makeCtx({
        mcpImplementation: "adapter",
        piSubagentsLoaded: true,
      });

      // act
      const first = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });
      const firstTree = await retryTree(locations.scopeRoot);
      const firstStateBytes = await readFile(locations.stateJsonPath, "utf8");
      const firstConfigBytes = await readFile(locations.baseConfigJsonPath, "utf8");
      assert.deepStrictEqual(cacheDrops, []);
      eraseFreshRecord = false;
      activeSchedule.current = secondSchedule;
      const second = await installPlugin({
        applyDefaultEnabled: true,
        ctx,
        cwd,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run,
        plugin: "retryable",
        scope: "project",
      });

      // assert
      assert.deepStrictEqual(Object.keys(first).sort(), ["cause", "error", "status"]);
      assert.strictEqual(first.status, "failed");
      assert.ok(first.error instanceof Error);
      assert.match(
        first.error.message,
        /^installPlugin: internal error -- the state phase left no record for plugin "retryable" to disable\.$/,
      );
      assert.strictEqual(first.error.cause, undefined);
      assert.strictEqual(first.cause, first.error.message);
      assert.deepStrictEqual(second, {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        resourcesChanged: true,
        status: "installed",
        version: "0.0.1",
      });
      assert.deepStrictEqual(cacheDrops, [
        {
          cacheFilePath: await locations.pluginCacheFile("mp"),
        },
      ]);
      assert.deepStrictEqual(notifications, []);
      assert.strictEqual(firstStateBytes, stateBytes);
      assert.match(firstConfigBytes, /"enabled": false/);
      assert.strictEqual(await readFile(manifestPath, "utf8"), manifestBytes);
      assert.deepStrictEqual(firstSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
      ]);
      assert.deepStrictEqual(secondSchedule, [
        "prepare:skills",
        "commit:skills",
        "prepare:commands",
        "commit:commands",
      ]);
      assert.strictEqual(
        firstTree.includes("pi-claude-marketplace/resources/skills/retryable-audit/SKILL.md"),
        true,
      );
      assert.strictEqual(
        firstTree.includes("pi-claude-marketplace/resources/prompts/retryable:deploy.md"),
        true,
      );
      const record = (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.retryable;
      assert.deepStrictEqual(record?.resources, {
        agents: [],
        hooks: [],
        mcpServers: [],
        prompts: ["retryable:deploy"],
        skills: ["retryable-audit"],
        workflows: [],
      });
      assert.strictEqual(record?.enabled, true);
      const finalTree = await retryTree(locations.scopeRoot);
      assert.strictEqual(
        finalTree.filter((entry) => entry.endsWith("retryable-audit/SKILL.md")).length,
        1,
      );
      assert.strictEqual(
        finalTree.filter((entry) => entry.endsWith("retryable:deploy.md")).length,
        1,
      );
    } finally {
      restoreSchedule?.();
      parseMock?.mock.restore();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// RESV-06 -- the cascade block the user reads
//
// Each case compares the WHOLE emitted notification rather than grepping one
// row out of it. A filtered assertion would pass over a member row that never
// rendered, a second block, or a reload trailer that fired when nothing landed
// -- which are exactly the failures this surface exists to prevent.
// ───────────────────────────────────────────────────────────────────────────

for (const { title, file, partial, manifest, memberRow } of [
  {
    title: "a dependency with a malformed skill warns while its requesting plugin stays installed",
    file: "skills/tool/SKILL.md",
    partial: false,
    manifest: {},
    memberRow: "  ● lib@mp v1.0.0 (installed) {malformed skill}",
  },
  {
    title:
      "a partial dependency with a malformed command reports both reasons and keeps its requester installed",
    file: "commands/run.md",
    partial: true,
    manifest: { outputStyles: ["./styles"] },
    memberRow: "  ◉ lib@mp v1.0.0 (partially-installed) {malformed command, unsupported component}",
  },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ installPlugin, root }) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(root, {
        app: { version: "1.0.0", dependencies: ["lib"] },
        lib: { version: "1.0.0" },
      });
      try {
        const pluginRoot = path.join(marketplaceRoot, "plugins", "lib");
        const target = path.join(pluginRoot, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, "---\nname: 'one' two\n---\nBody.\n");
        await writeFile(
          path.join(pluginRoot, ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: "lib", version: "1.0.0", ...manifest }),
        );
        const { ctx, run, notifications } = makeCtx();

        // act
        const outcome = await installPlugin({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "app",
          partial,
        });

        // assert
        assert.strictEqual(outcome.status, "installed");
        assert.deepStrictEqual(notifications, [
          {
            severity: "warning",
            message: [
              "A plugin operation needs attention.",
              "",
              "● mp [project]",
              "  ● app v1.0.0 (installed)",
              memberRow,
              "",
              "/reload to pick up changes",
            ].join("\n"),
          },
        ]);
        const state = await loadState(locationsFor("project", cwd).extensionRoot);
        assert.deepStrictEqual(
          [
            state.marketplaces.mp?.plugins.app?.enabled,
            state.marketplaces.mp?.plugins.lib?.enabled,
          ],
          [true, true],
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("RESV-01 / RESV-06: a successful cascade renders one row per member", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv06-rows-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ● some-other-plugin@mp v0.0.1 (installed)",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL10-16: a cascade dependency reports its discovery note under its own header", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-cascade-member-note-"));
    try {
      // arrange
      const marketplaceRoot = path.join(cwd, "mp-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot,
        marketplaceName: "mp",
        pluginName: "hello",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const duplicate = path.join(
        marketplaceRoot,
        "plugins",
        "some-other-plugin",
        "skills",
        "some-other-plugin-tool",
      );
      await mkdir(duplicate, { recursive: true });
      await writeFile(
        path.join(duplicate, "SKILL.md"),
        "---\nname: some-other-plugin-tool\n---\n\nBody.\n",
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ● some-other-plugin@mp v0.0.1 (installed)",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
        {
          message:
            'Plugin "some-other-plugin" [project] installed; 1 declared component has a note.\n\nskill source "tool" in "[redacted path]',
          severity: "warning",
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("reports install diagnostics in row order when the root sorts after its dependency", async (t) => {
  await withHermeticHome(async ({ installPlugin, root }) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(root, {
      zroot: { version: "1.0.0", dependencies: ["aaa"] },
      aaa: { version: "1.0.0" },
    });
    t.after(async () => {
      await rm(cwd, { recursive: true, force: true });
    });
    for (const plugin of ["zroot", "aaa"]) {
      const duplicate = path.join(marketplaceRoot, "plugins", plugin, "skills", `${plugin}-tool`);
      await mkdir(duplicate, { recursive: true });
      await writeFile(path.join(duplicate, "SKILL.md"), `---\nname: ${plugin}-tool\n---\n`);
    }

    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "zroot",
    });

    // assert
    assert.strictEqual(outcome.status, "installed");
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n  ● aaa@mp v1.0.0 (installed)\n  ● zroot v1.0.0 (installed)\n\n/reload to pick up changes",
      },
      {
        message:
          'Plugin "aaa" [project] installed; 1 declared component has a note.\n\nskill source "tool" in "[redacted path]',
        severity: "warning",
      },
      {
        message:
          'Plugin "zroot" [project] installed; 1 declared component has a note.\n\nskill source "zroot-tool" in "[redacted path]',
        severity: "warning",
      },
    ]);
  });
});

test("RESV-05 / RESV-06: an already-installed dependency renders as left alone", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv06-skip-"));
    try {
      // arrange: install the dependency on its own first, so the cascade meets
      // it as an existing record rather than as work to do.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run, notifications } = makeCtx();
      await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "some-other-plugin",
      });
      notifications.length = 0;

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ⊘ some-other-plugin@mp v0.0.1 (skipped) {already installed}",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-06: a dependency its marketplace does not declare is what the block names", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv06-absent-"));
    try {
      // arrange
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message: [
            "Some plugin operations have failed.",
            "",
            "● mp [project]",
            "  ⊘ hello (failed) {dependency failed}",
            "  ⊘ some-other-plugin@mp (failed) {not in manifest}",
            '    cause: Dependency "some-other-plugin@mp" is not declared by its marketplace.',
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("TAGS-02 / D-07-03: an unsatisfiable path-source constraint installs the current copy, named on its own row", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-tags02-cascade-row-"));
    try {
      // arrange: the dependency resolves; only its VERSION constraint cannot be
      // satisfied, and its path source's marketplace clone carries no tag that
      // satisfies it. TAGS-02: the install succeeds anyway, and the fallback
      // dependency's OWN row names it as a quiet info note.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        dependencyVersion: "^2.0.0",
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project]",
            "  ● hello v0.0.1 (installed)",
            "  ● some-other-plugin@mp v0.0.1 (installed) {dependency current copy}",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("RESV-06: a dependency whose own ledger throws is the block's subject", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-resv06-member-"));
    try {
      // arrange: a prior plugin already owns the name the DEPENDENCY's skill
      // would generate, so the cross-plugin guard refuses the dependency's own
      // ledger -- the requesting plugin never gets that far.
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [{ sourceName: "tool" }],
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
        conflictingPriorPlugin: {
          marketplace: "other-mp",
          plugin: "world",
          skillName: "some-other-plugin-tool",
        },
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert: the failing DEPENDENCY is the subject and carries its ledger's
      // own cause; the requesting plugin's row says why it is there.
      assert.deepStrictEqual(notifications, [
        {
          severity: "error",
          message: [
            "Some plugin operations have failed.",
            "",
            "● mp [project]",
            "  ⊘ hello (failed) {dependency failed}",
            "  ⊘ some-other-plugin@mp (failed)",
            "    cause: Cross-plugin name conflict:",
            '  - skill "some-other-plugin-tool" already owned by plugin "world"',
          ].join("\n"),
        },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ───────────────────────────────────────────────────────────────────────────
// MISS-01 / MISS-02 / D-09-04 / D-09-05 / D-09-06: the orchestrated-only
// missing-dependency entry point `createInstallMissingDependency`. It runs
// the SAME locked transaction and cascade `installPlugin` runs, rooted at
// the missing dependency instead of a user-typed plugin, minus every arm
// that names a config file or a disabled landing.
// ───────────────────────────────────────────────────────────────────────────

test("XMKT-01 reload refuses an unlisted original declarer before installing the missing root", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-original-edge-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "alpha-src"),
        marketplaceName: "alpha",
        pluginName: "a",
        preInstall: true,
      });
      const alpha = (await loadState(locations.extensionRoot)).marketplaces["alpha"];
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "beta-src"),
        marketplaceName: "beta",
        pluginName: "b",
        allowedDependencyMarketplaces: ["alpha"],
      });
      const state = await loadState(locations.extensionRoot);
      assert.ok(alpha !== undefined);
      state.marketplaces["alpha"] = alpha;
      await saveState(locations.extensionRoot, state);
      const before = await readFile(locations.stateJsonPath);
      const beforeTree = await retryTree(locations.scopeRoot);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed");
      assert.equal("reason" in outcome ? outcome.reason : undefined, "cross-marketplace");
      assert.equal(
        outcome.error.message,
        'Dependency "b@beta", declared by "a@alpha", is from marketplace "beta", which root marketplace "alpha" does not allow. Install "b@beta" manually first, or add "beta" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "alpha".',
      );
      assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
      assert.deepStrictEqual(await retryTree(locations.scopeRoot), beforeTree);
      assert.equal(await pathExists(locations.baseConfigJsonPath), false);
      assert.equal(await pathExists(locations.localConfigJsonPath), false);

      await writeFile(
        path.join(cwd, "alpha-src", ".claude-plugin", "marketplace.json"),
        JSON.stringify({
          name: "alpha",
          owner: { name: "fixtures" },
          allowCrossMarketplaceDependenciesOn: ["beta"],
          plugins: [{ name: "a", source: "./plugins/a" }],
        }),
      );
      const retry = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
      });
      assert.equal(retry.status, "installed");
      assert.equal(
        (await loadState(locations.extensionRoot)).marketplaces["beta"]?.plugins["b"]?.provenance,
        "dependency",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const scenario of [
  { name: "a later allowlisted marketplace", secondMarketplace: "gamma" },
  { name: "a later same marketplace declarer", secondMarketplace: "beta" },
] as const) {
  test(`XMKT-01 reload accepts ${scenario.name}`, async () => {
    await withHermeticHome(async ({ installMissingDependency }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-original-allowed-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "alpha-src"),
          marketplaceName: "alpha",
          pluginName: "a",
          preInstall: true,
        });
        const alpha = (await loadState(locations.extensionRoot)).marketplaces["alpha"];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, `${scenario.secondMarketplace}-source`),
          marketplaceName: scenario.secondMarketplace,
          pluginName: "c",
          preInstall: true,
          ...(scenario.secondMarketplace === "gamma" && {
            allowedDependencyMarketplaces: ["beta"],
          }),
        });
        const second = (await loadState(locations.extensionRoot)).marketplaces[
          scenario.secondMarketplace
        ];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "beta-src"),
          marketplaceName: "beta",
          pluginName: "b",
        });
        const state = await loadState(locations.extensionRoot);
        assert.ok(alpha !== undefined && second !== undefined);
        state.marketplaces["alpha"] = alpha;
        if (scenario.secondMarketplace === "beta") {
          const beta = state.marketplaces["beta"];
          const c = second.plugins["c"];
          assert.ok(beta !== undefined && c !== undefined);
          beta.plugins["c"] = c;
        } else {
          state.marketplaces["gamma"] = second;
        }

        await saveState(locations.extensionRoot, state);
        if (scenario.secondMarketplace === "beta") {
          await writeFile(
            alpha.manifestPath,
            JSON.stringify({
              name: "alpha",
              owner: { name: "fixtures" },
              allowCrossMarketplaceDependenciesOn: "beta",
              plugins: [],
            }),
          );
        }

        const { ctx, run } = makeCtx();

        // act
        const outcome = await installMissingDependency({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "beta",
          plugin: "b",
          ranges: [],
          requiredBy: "a@alpha",
          declarers:
            scenario.secondMarketplace === "gamma"
              ? ["@beta", "broken@", "a@alpha", "c@gamma"]
              : ["a@alpha", "c@beta"],
        });

        // assert
        assert.equal(outcome.status, "installed");
        assert.equal(
          (await loadState(locations.extensionRoot)).marketplaces["beta"]?.plugins["b"]?.provenance,
          "dependency",
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

for (const scenario of [
  { betaAllowsGamma: false, gammaRecorded: false },
  { betaAllowsGamma: true, gammaRecorded: false },
  { betaAllowsGamma: false, gammaRecorded: true },
] as const) {
  test(`XMKT-01 missing B uses B's policy when beta grants ${String(scenario.betaAllowsGamma)} and C is recorded ${String(scenario.gammaRecorded)}`, async () => {
    await withHermeticHome(async ({ installMissingDependency }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-nested-policy-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "alpha-src"),
          marketplaceName: "alpha",
          pluginName: "a",
          preInstall: true,
          allowedDependencyMarketplaces: ["beta", "gamma"],
        });
        const alpha = (await loadState(locations.extensionRoot)).marketplaces["alpha"];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "gamma-src"),
          marketplaceName: "gamma",
          pluginName: "some-other-plugin",
          preInstall: scenario.gammaRecorded,
        });
        const gamma = (await loadState(locations.extensionRoot)).marketplaces["gamma"];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "beta-src"),
          marketplaceName: "beta",
          pluginName: "b",
          declareDependencies: true,
          dependencyMarketplace: "gamma",
          allowedDependencyMarketplaces: scenario.betaAllowsGamma ? ["gamma"] : [],
        });
        const state = await loadState(locations.extensionRoot);
        assert.ok(alpha !== undefined && gamma !== undefined);
        state.marketplaces["alpha"] = alpha;
        state.marketplaces["gamma"] = gamma;
        await saveState(locations.extensionRoot, state);
        const before = await readFile(locations.stateJsonPath);
        const { ctx, run } = makeCtx();

        // act
        const outcome = await installMissingDependency({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "beta",
          plugin: "b",
          ranges: [],
          requiredBy: "a@alpha",
        });

        // assert
        if (scenario.betaAllowsGamma || scenario.gammaRecorded) {
          assert.equal(outcome.status, "installed");
          assert.ok(outcome.status === "installed");
          assert.deepStrictEqual(
            outcome.members.map((member) => member.key),
            scenario.gammaRecorded ? ["b@beta"] : ["some-other-plugin@gamma", "b@beta"],
          );
        } else {
          assert.equal(outcome.status, "failed");
          assert.ok(outcome.status === "failed");
          assert.equal(outcome.reason, "cross-marketplace");
          assert.match(
            outcome.error.message,
            /Dependency "some-other-plugin@gamma", declared by "b@beta".*root marketplace "beta" does not allow/,
          );
          assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
        }
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

for (const scenario of [
  { firstSource: "malformed", laterAuthorizer: false },
  { firstSource: "malformed", laterAuthorizer: true },
  { firstSource: "missing", laterAuthorizer: false },
  { firstSource: "missing", laterAuthorizer: true },
] as const) {
  test(`XMKT-01 reload checks a ${scenario.firstSource} first source with later grant ${String(scenario.laterAuthorizer)}`, async () => {
    await withHermeticHome(async ({ installMissingDependency }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-malformed-policy-"));
      try {
        // arrange
        const locations = locationsFor("project", cwd);
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "alpha-src"),
          marketplaceName: "alpha",
          pluginName: "a",
          preInstall: true,
        });
        const alpha = (await loadState(locations.extensionRoot)).marketplaces["alpha"];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "gamma-src"),
          marketplaceName: "gamma",
          pluginName: "c",
          preInstall: true,
          allowedDependencyMarketplaces: ["beta"],
        });
        const gamma = (await loadState(locations.extensionRoot)).marketplaces["gamma"];
        await seedPathMarketplaceWithPlugin({
          cwd,
          marketplaceRoot: path.join(cwd, "beta-src"),
          marketplaceName: "beta",
          pluginName: "b",
        });
        const state = await loadState(locations.extensionRoot);
        assert.ok(alpha !== undefined && gamma !== undefined);
        if (scenario.firstSource === "malformed") {
          state.marketplaces["alpha"] = alpha;
        }

        state.marketplaces["gamma"] = gamma;
        await saveState(locations.extensionRoot, state);
        if (scenario.firstSource === "malformed") {
          await writeFile(
            alpha.manifestPath,
            JSON.stringify({
              name: "alpha",
              owner: { name: "fixtures" },
              allowCrossMarketplaceDependenciesOn: "beta",
              plugins: [],
            }),
          );
        }

        const { ctx, run } = makeCtx();

        // act
        const outcome = await installMissingDependency({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "beta",
          plugin: "b",
          ranges: [],
          requiredBy: "a@alpha",
          declarers: scenario.laterAuthorizer ? ["a@alpha", "c@gamma"] : ["a@alpha"],
        });

        // assert
        if (scenario.laterAuthorizer) {
          assert.equal(outcome.status, "installed");
          assert.equal(
            (await loadState(locations.extensionRoot)).marketplaces["beta"]?.plugins["b"]
              ?.provenance,
            "dependency",
          );
        } else {
          assert.equal(outcome.status, "failed");
          assert.ok(outcome.status === "failed");
          if (scenario.firstSource === "malformed") {
            assert.ok(outcome.error instanceof InvalidMarketplaceManifestError);
            assert.match(outcome.error.message, /allowCrossMarketplaceDependenciesOn/);
          } else {
            assert.equal(outcome.reason, "cross-marketplace");
          }

          assert.equal(
            (await loadState(locations.extensionRoot)).marketplaces["beta"]?.plugins["b"],
            undefined,
          );
        }
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("XMKT-01 project declaring policy outranks a permissive user source", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-project-policy-"));
    try {
      // arrange
      const project = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        scope: "user",
        marketplaceRoot: path.join(cwd, "alpha-user-src"),
        marketplaceName: "alpha",
        pluginName: "a",
        allowedDependencyMarketplaces: ["beta"],
      });
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "alpha-project-src"),
        marketplaceName: "alpha",
        pluginName: "a",
        preInstall: true,
      });
      const alpha = (await loadState(project.extensionRoot)).marketplaces["alpha"];
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "beta-src"),
        marketplaceName: "beta",
        pluginName: "b",
      });
      const state = await loadState(project.extensionRoot);
      assert.ok(alpha !== undefined);
      state.marketplaces["alpha"] = alpha;
      await saveState(project.extensionRoot, state);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed");
      assert.equal(outcome.reason, "cross-marketplace");
      assert.equal(
        (await loadState(project.extensionRoot)).marketplaces["beta"]?.plugins["b"],
        undefined,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("XMKT-01 project missing install reads a user-only target source into project scope", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-user-target-"));
    try {
      // arrange
      const project = locationsFor("project", cwd);
      const user = locationsFor("user", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        scope: "user",
        marketplaceRoot: path.join(cwd, "beta-user-src"),
        marketplaceName: "beta",
        pluginName: "b",
      });
      const userBefore = await readFile(user.stateJsonPath);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "alpha-project-src"),
        marketplaceName: "alpha",
        pluginName: "a",
        preInstall: true,
        allowedDependencyMarketplaces: ["beta"],
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.equal(
        (await loadState(project.extensionRoot)).marketplaces["beta"]?.plugins["b"]?.provenance,
        "dependency",
      );
      assert.deepStrictEqual(await readFile(user.stateJsonPath), userBefore);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("XMKT-01 missing install reports a source removed after authorization", async () => {
  await withHermeticHome(async ({ installMissingDependency, transactionControl }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-source-race-"));
    try {
      // arrange: the walk adds `beta` to the project, then both the added
      // record and the user record are gone before the member's ledger runs.
      const project = locationsFor("project", cwd);
      const user = locationsFor("user", cwd);
      const sourceRoot = path.join(cwd, "beta-user-src");
      await seedPathMarketplaceWithPlugin({
        cwd,
        scope: "user",
        marketplaceRoot: sourceRoot,
        marketplaceName: "beta",
        pluginName: "b",
      });
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "alpha-project-src"),
        marketplaceName: "alpha",
        pluginName: "a",
        preInstall: true,
        allowedDependencyMarketplaces: ["beta"],
      });
      let projectSnapshot: ExtensionState | undefined;
      let removed = false;
      transactionControl.runPhases = async <C>(phases: readonly Phase<C>[], ctx: C) => {
        if (!removed) {
          removed = true;
          const state = await loadState(user.extensionRoot);
          delete state.marketplaces["beta"];
          await saveState(user.extensionRoot, state);
          delete projectSnapshot?.marketplaces["beta"];
        }

        return runPhases(phases, ctx);
      };

      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "beta",
        plugin: "b",
        ranges: [],
        requiredBy: "a@alpha",
        marketplaceAdd: stubMarketplaceAdd({
          name: "beta",
          sourceRoot,
          cloneDir: path.join(project.extensionRoot, "sources", "beta"),
          settled: [],
          afterRecord: (state) => {
            projectSnapshot = state;
          },
        }),
      });

      // assert
      assert.equal(removed, true);
      assert.equal(outcome.status, "failed");
      assert.match("cause" in outcome ? outcome.cause : "", /not added/i);
      assert.equal((await loadState(project.extensionRoot)).marketplaces["beta"], undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MISS-01 / D-09-05: the entry point installs the missing dependency and its closure as dependencies, enabled, with no config entry", async (t) => {
  await withHermeticHome(async ({ completionCache, installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-closure-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const { ctx, run } = makeCtx();
      const cacheDrops = observeCompletionDrops(t, completionCache);

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.ok(outcome.status === "installed");
      assert.deepStrictEqual(
        outcome.members.map((member) => member.key),
        ["some-other-plugin@mp", "secrets-vault@mp"],
      );
      assert.deepStrictEqual(await readPersistedProvenance(locations.stateJsonPath, "mp"), {
        schemaVersion: STATE_SCHEMA_VERSION,
        provenance: { "secrets-vault": "dependency", "some-other-plugin": "dependency" },
      });
      const after = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(
        {
          root: after.marketplaces["mp"]?.plugins["secrets-vault"]?.enabled,
          dependency: after.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled,
        },
        { root: true, dependency: true },
      );
      const { loadConfig } =
        await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
      assert.equal((await loadConfig(locations.baseConfigJsonPath)).status, "absent");
      assert.equal((await loadConfig(locations.localConfigJsonPath)).status, "absent");
      assert.deepStrictEqual(cacheDrops, [
        { cacheFilePath: await locations.pluginCacheFile("mp") },
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-05: a dependency whose entry declares defaultEnabled false still lands enabled", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-default-disabled-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        entryDefaultEnabled: false,
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "installed");
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"]?.enabled, true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-05: the declarers' ranges reach the cascade as the root range", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-root-range-"));
    try {
      // arrange -- two declarers' ranges accumulate to a contradiction, which
      // the cascade's own fold site (effectiveRanges + intersectDependencyRanges)
      // must reach for the root exactly as it reaches a constrained member's.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: ["^1.0.0", "^2.0.0"],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed" && outcome.error instanceof DependencyCascadeError);
      assert.match(
        (outcome as { cause: string }).cause,
        /^Dependency "secrets-vault@mp" has contradictory version constraints \^1\.0\.0, \^2\.0\.0 /,
      );
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"], undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-05: a satisfiable root range reaches the marketplace tag probe through options.marketplaceRecordFor", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-root-range-probed-"));
    try {
      // arrange -- a real (non-contradictory) range reaches probeMemberPin,
      // which for a path source resolves through options.marketplaceRecordFor
      // and the local marketplace tag probe, exactly as a constrained member
      // does. The marketplace root carries no `.git`, so TAGS-02's fallback
      // installs the current copy -- the probe still ran and named the source.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
      });
      const { ctx, run } = makeCtx();

      // act -- the injected probe exercises the same options.marketplaceTagProbe
      // spread a caller-supplied seam takes; its "no-matching-tag" answer
      // still resolves through TAGS-02's current-copy fallback.
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: ["^1.0.0"],
        requiredBy: "deploy-kit@mp",
        marketplaceTagProbe: () => Promise.resolve({ kind: "no-matching-tag" }),
      });

      // assert
      assert.equal(outcome.status, "installed");
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"]?.enabled, true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-05: a pinned git-source root records the tag's commit and semver through the shared ledger options", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-git-pin-"));
    try {
      // arrange -- the root itself carries the declarers' range and resolves
      // through a real (faked-offline) tag probe, so member.pin is set on the
      // SAME shared ledgerOptionsFor call site the entry point owns.
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo" },
        fixtureRepoDir,
      });
      const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const locations = locationsFor("project", cwd);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "gp",
        ranges: ["^9.0.0"],
        requiredBy: "deploy-kit@mp",
        cloneCacheSeam: seamWith(gitOps),
        tagProbe: () =>
          Promise.resolve({
            kind: "pinned",
            tag: "gp--v9.9.9",
            oid: GIT_SOURCE_SHA,
            version: "9.9.9",
          }),
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.equal(gitState.checkoutCalls.length, 1, "one checkout, at the selected tag");
      assert.equal(gitState.checkoutCalls[0]?.ref, GIT_SOURCE_SHA);
      const after = await loadState(locations.extensionRoot);
      const recorded = after.marketplaces["mp"]?.plugins["gp"];
      assert.deepStrictEqual(
        [recorded?.version, recorded?.resolvedVersion, recorded?.provenance],
        [`9.9.9-${GIT_SOURCE_SHA.slice(0, 12)}`, "9.9.9", "dependency"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

/**
 * D-PL5-28: the anthropics organization's github source, the only source a
 * marketplace recorded as `anthropic-plugin-directory` loads from.
 */
const ANTHROPIC_PLUGIN_DIRECTORY_SOURCE = {
  kind: "github",
  raw: "anthropics/anthropic-plugin-directory",
  owner: "anthropics",
  repo: "anthropic-plugin-directory",
} satisfies ParsedSource;

test("GV-01: a constrained plugin directory dependency installs its listed copy with no tag query", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-directory-dep-"));
    try {
      // arrange
      const fixtureRepoDir = path.join(cwd, "repo-fixture");
      await seedGitSourceMarketplace({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "anthropic-plugin-directory",
        marketplaceSource: ANTHROPIC_PLUGIN_DIRECTORY_SOURCE,
        pluginName: "gp",
        source: { source: "url", url: "https://example.com/org/repo" },
        fixtureRepoDir,
        dependentPlugins: [{ name: "root", range: "^9.0.0" }],
      });
      const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "anthropic-plugin-directory",
        plugin: "root",
        cloneCacheSeam: seamWith(gitOps),
        tagProbe: () => Promise.reject(new Error("a plugin directory dependency lists no tags")),
      });

      // assert
      assert.equal(outcome.status, "installed");
      const after = await loadState(locationsFor("project", cwd).extensionRoot);
      const recorded = after.marketplaces["anthropic-plugin-directory"]?.plugins["gp"];
      assert.deepStrictEqual(
        [recorded?.version, recorded?.resolvedVersion, recorded?.provenance],
        ["9.9.9", undefined, "dependency"],
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

for (const { label, requirers, requiredByText } of [
  { label: "naming no requirer the caller left out", requirers: undefined, requiredByText: "" },
  {
    label: "naming the requirers the caller passed",
    requirers: ["deploy-kit@anthropic-plugin-directory", "lint-kit@anthropic-plugin-directory"],
    requiredByText: ' required by "deploy-kit", "lint-kit"',
  },
]) {
  test(`GV-01: a missing plugin directory dependency outside its range is refused as Claude Code refuses it, ${label}`, async () => {
    await withHermeticHome(async ({ installMissingDependency }) => {
      const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-directory-dep-"));
      try {
        // arrange
        const fixtureRepoDir = path.join(cwd, "repo-fixture");
        await seedGitSourceMarketplace({
          cwd,
          marketplaceRoot: path.join(cwd, "mp-src"),
          marketplaceName: "anthropic-plugin-directory",
          marketplaceSource: ANTHROPIC_PLUGIN_DIRECTORY_SOURCE,
          pluginName: "gp",
          source: { source: "url", url: "https://example.com/org/repo" },
          fixtureRepoDir,
        });
        const { gitOps } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
        const locations = locationsFor("project", cwd);
        const { ctx, run } = makeCtx();

        // act
        const outcome = await installMissingDependency({
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "anthropic-plugin-directory",
          plugin: "gp",
          ranges: ["^10.0.0"],
          requiredBy: "deploy-kit@anthropic-plugin-directory",
          ...(requirers !== undefined && { requirers }),
          cloneCacheSeam: seamWith(gitOps),
          tagProbe: () => Promise.reject(new Error("a plugin directory dependency lists no tags")),
        });

        // assert
        assert.ok(outcome.status === "failed");
        assert.equal(
          outcome.error.message,
          `"gp" from the Anthropic Directory is pinned to its listed commit (version 9.9.9), which does not satisfy ^10.0.0${requiredByText}.`,
        );
        const after = await loadState(locations.extensionRoot);
        assert.deepStrictEqual(after.marketplaces["anthropic-plugin-directory"]?.plugins, {});
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

test("D-09-05: a malformed skill degrades the missing dependency and surfaces a post-commit warning", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-malformed-skill-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        skills: [{ sourceName: "bad", frontmatterName: "'one' two", body: "# Bad\nBody.\n" }],
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert -- the degrade still installs; orchestrated mode collects the
      // warning instead of firing it individually (D-19-01).
      assert.equal(outcome.status, "installed");
      assert.ok(outcome.status === "installed");
      assert.ok((outcome.postCommitWarnings ?? []).length > 0);
      assert.deepStrictEqual(
        outcome.stagingWarnings?.map((warning) => warning.kind),
        ["hygiene"],
      );
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"]?.enabled, true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-PL10-19: a missing dependency keeps bridge hygiene warnings tagged", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-hygiene-"));
    try {
      // arrange
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        skills: [{ sourceName: "skill" }, { sourceName: "secrets-vault-skill" }],
        agents: [{ sourceName: "helper", description: "Helper", body: "Help.\n" }],
      });
      await writeFile(
        path.join(pluginRoot, "agents", "helper.md"),
        "---\nname: helper\ndescription: Helper\ncolor: blue\n---\n\nHelp.\n",
      );
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.ok(outcome.status === "installed");
      assert.deepStrictEqual(
        outcome.stagingWarnings?.map((warning) => warning.kind),
        ["discovery", "hygiene"],
      );
      assert.deepStrictEqual(outcome.stagingWarnings?.at(-1), {
        kind: "hygiene",
        message: "[helper] dropped fields: color",
      });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("SURF-05: an orphan-rewake hook on the missing dependency carries orphanRewake on its member", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-orphan-rewake-"));
    try {
      // arrange -- SURF-05 fixture: rewakeMessage WITHOUT asyncRewake: true
      // triggers detectOrphanRewake -> partial.orphanRewake = true, exactly as
      // it does for a config-driven install.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        hooksJson: {
          PreToolUse: [
            {
              matcher: "",
              hooks: [{ type: "command", command: "echo orphan", rewakeMessage: "wake me" }],
            },
          ],
        },
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.ok(outcome.status === "installed");
      assert.deepStrictEqual(
        outcome.members.map((member) => [member.key, member.orphanRewake]),
        [["secrets-vault@mp", true]],
      );
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"]?.enabled, true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-04: the entry point walks with disabled records as walls", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-wall-"));
    try {
      // arrange -- secrets-vault declares some-other-plugin, already recorded
      // and disabled. D-09-04 treats it as a wall: the entry point must not
      // read through it or re-enable it.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        declareDependencies: true,
        siblingPlugins: [{ name: "some-other-plugin" }],
      });
      const seeded = await loadState(locations.extensionRoot);
      const mp = seeded.marketplaces["mp"];
      assert.ok(mp !== undefined);
      mp.plugins["some-other-plugin"] = {
        version: "1.0.0",
        resolvedSource: path.join(cwd, "mp-src", "plugins", "some-other-plugin"),
        compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
        resources: {
          workflows: [],
          skills: [],
          prompts: [],
          agents: [],
          mcpServers: [],
          hooks: [],
        },
        enabled: false,
        provenance: "dependency",
        installedAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        hookEntries: [],
        mcpServerConfigs: [],
        mcpBundle: false,
        dependencyDisabled: false,
        userConfig: null,
        compatibilityBasis: "neutral",
      };
      await saveState(locations.extensionRoot, seeded);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert -- only the root materializes; the walled dependency neither
      // becomes a member nor is re-enabled.
      assert.equal(outcome.status, "installed");
      assert.ok(outcome.status === "installed");
      assert.deepStrictEqual(
        outcome.members.map((member) => member.key),
        ["secrets-vault@mp"],
      );
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["some-other-plugin"]?.enabled, false);
      assert.equal(
        after.marketplaces["mp"]?.plugins["some-other-plugin"]?.updatedAt,
        "2026-01-01T00:00:00.000Z",
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("D-09-06: an already-recorded key is skipped inside the lock", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-already-recorded-"));
    try {
      // arrange -- a config install's cascade earlier in the same pass (or a
      // disabled record D-09-04 leaves alone) already recorded this key.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        preInstall: true,
      });
      const seeded = await loadState(locations.extensionRoot);
      const recorded = seeded.marketplaces["mp"]?.plugins["secrets-vault"];
      assert.ok(recorded !== undefined);
      recorded.enabled = false;
      await saveState(locations.extensionRoot, seeded);
      await unlink(path.join(cwd, "mp-src", ".claude-plugin", "marketplace.json"));
      const before = await stat(locations.stateJsonPath);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert -- skipped with no save: state.json's mtime is untouched.
      assert.deepStrictEqual(outcome, { status: "skipped" });
      const after = await stat(locations.stateJsonPath);
      assert.equal(after.mtimeMs, before.mtimeMs);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MISS-02: the root's own ledger failure passes through unwrapped", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-root-not-in-manifest-"));
    try {
      // arrange -- the marketplace exists but never declares "secrets-vault"
      // at all; the root catalog-absent exemption lets the closure walk
      // succeed, and the real materialization then throws from its own
      // ledger, unwrapped (no cascadeFailure.subject).
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "other-plugin",
      });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed" && outcome.error instanceof PluginShapeError);
      const after = await loadState(locations.extensionRoot);
      assert.equal(after.marketplaces["mp"]?.plugins["secrets-vault"], undefined);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MISS-02 / D-03-07: a closure failure leaves nothing materialized and returns the cascade's own cause", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-closure-fail-"));
    try {
      // arrange -- secrets-vault declares some-other-plugin, which this
      // marketplace does not declare (no siblingPlugins entry seeds it).
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "secrets-vault",
        declareDependencies: true,
      });
      const before = await loadState(locations.extensionRoot);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed" && outcome.error instanceof DependencyCascadeError);
      assert.equal(
        (outcome as { cause: string }).cause,
        retryCauseChain('Dependency "some-other-plugin@mp" is not declared by its marketplace.'),
      );
      assert.deepStrictEqual(await loadState(locations.extensionRoot), before);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

test("MISS-02 / D-03-08: an unreachable marketplace fails as not added and is never added", async () => {
  await withHermeticHome(async ({ installMissingDependency }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-missing-dep-not-added-"));
    try {
      // arrange -- "other" is not added in either scope.
      const locations = locationsFor("project", cwd);
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "other",
        plugin: "secrets-vault",
        ranges: [],
        requiredBy: "deploy-kit@mp",
      });

      // assert
      assert.equal(outcome.status, "failed");
      assert.ok(outcome.status === "failed" && outcome.error instanceof DependencyCascadeError);
      assert.match(
        (outcome as { cause: string }).cause,
        /requires marketplace "other", which is not added/,
      );
      const after = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(Object.keys(after.marketplaces), []);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// WLIF-01: the workflows ledger phase -- the sixth and LAST bridge slot.
//
// Because nothing runs after it except `statePhase`, its undo cannot be driven
// by a sibling-bridge failure the way the three older disk-state undo cases
// are. Every case below that needs a post-commit failure uses the raced-record
// vehicle, which makes `statePhase` throw `ConcurrentInstallError`.
//
// `locationsFor` is called INSIDE the `withHermeticHome` closure in every case:
// the helper sets `process.env.HOME`, which is what the workflow home
// derivation reads, so a call outside the closure would point
// `workflowsSavedDir` at the developer's real home.
// ---------------------------------------------------------------------------

/** Directory entries, or `[]` when the directory was never created. */
async function entriesOf(directory: string): Promise<string[]> {
  try {
    return (await readdir(directory)).sort();
  } catch {
    return [];
  }
}

/**
 * Make `statePhase` throw `ConcurrentInstallError` by revealing a raced record
 * only on the LAST own-key read of `marketplaces[mp].plugins[plugin]`.
 *
 * Reads, in order: the early-sanity check, the workflows phase's
 * previous-names lookup, then the state commit. Each one asks for the own
 * property first (D-08-07), so the trap counts those requests.
 */
function raceRecordAtStateCommit(
  state: ExtensionState,
  marketplaceName: string,
  plugin: string,
): void {
  const marketplace = state.marketplaces[marketplaceName];
  assert.ok(marketplace !== undefined);
  const racedRecord: ExtensionState["marketplaces"][string]["plugins"][string] = {
    provenance: "explicit",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    enabled: true,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: "/raced/plugin",
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    version: "raced",
  };
  let reads = 0;
  marketplace.plugins = new Proxy(marketplace.plugins, {
    getOwnPropertyDescriptor(target, property): PropertyDescriptor | undefined {
      if (property === plugin) {
        reads += 1;
        return reads >= 3
          ? { configurable: true, enumerable: true, value: racedRecord, writable: true }
          : undefined;
      }

      return Reflect.getOwnPropertyDescriptor(target, property);
    },
    get(target, property, receiver): unknown {
      const value: unknown =
        property === plugin && reads >= 3 ? racedRecord : Reflect.get(target, property, receiver);
      return value;
    },
  });
}

test("WLIF-01: an installed workflow lands as an envelope and the record names it", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-happy-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [
          {
            sourceName: "greet",
            body: 'export const meta = { name: "greet", description: "greets" };\n',
          },
        ],
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert -- the envelope path is composed with `path.join`, NOT with the
      // async artifact-path composer: a forgotten await there yields a leaf
      // named after a promise instead of throwing.
      const envelopePath = path.join(locations.workflowsSavedDir, "hello:greet.json");
      assert.deepStrictEqual(JSON.parse(await readFile(envelopePath, "utf8")), {
        name: "hello:greet",
        description: "greets",
        script: 'export const meta = { name: "greet", description: "greets" };\n',
      });
      const state = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello?.resources.workflows, [
        "hello:greet",
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

/** What one workflow-bearing install produced, on disk and on screen. */
interface WorkflowInstallRun {
  /** Raw utf-8 contents of the envelope the install committed. */
  envelopeBytes: string;
  /** `record.resources.workflows` as the install persisted it. */
  recordedWorkflows: readonly string[];
  /** The row the install rendered. */
  row: NotifyRecord;
}

/**
 * Install one plugin carrying a single well-formed workflow script in a run
 * whose snapshot reports the host engine as `workflowEngineLoaded`, and return the envelope bytes, the
 * persisted inventory and the rendered row.
 *
 * The script carries a NAMED `meta` export on purpose: a default-export body
 * classifies as skipped and writes zero envelopes, so the plugin would declare
 * no workflow at all and the caller would assert over the wrong subject.
 *
 * Each call takes its OWN hermetic home and its own cwd. Two runs sharing one
 * home would let the first run's envelope satisfy the second run's read.
 */
async function installWorkflowBearingPlugin(
  workflowEngineLoaded: boolean,
): Promise<WorkflowInstallRun> {
  return withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-softdep-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [
          {
            sourceName: "greet",
            body: 'export const meta = { name: "greet", description: "greets" };\n',
          },
        ],
      });
      const { ctx, run, notifications } = makeCtx({ workflowEngineLoaded });

      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // The envelope path is composed with `path.join`, NOT with the async
      // artifact-path composer: a forgotten await there yields a leaf named
      // after a promise instead of throwing.
      const envelopeBytes = await readFile(
        path.join(locations.workflowsSavedDir, "hello:greet.json"),
        "utf8",
      );
      const state = await loadState(locations.extensionRoot);
      const recordedWorkflows = state.marketplaces.mp?.plugins.hello?.resources.workflows;
      assert.ok(recordedWorkflows !== undefined);
      const row = notifications[0];
      assert.ok(row !== undefined);
      return { envelopeBytes, recordedWorkflows, row };
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
}

test("WDEP-02: a workflow-bearing install names the host engine only when it is absent", async () => {
  // arrange -- the two runs differ ONLY in whether their snapshot reports the
  // host engine as loaded.

  // act
  const withoutEngine = await installWorkflowBearingPlugin(false);
  const withEngine = await installWorkflowBearingPlugin(true);

  // assert
  assert.match(withoutEngine.row.message, /\{[^}]*requires pi-dynamic-workflows[^}]*\}/);
  assert.doesNotMatch(withEngine.row.message, /requires pi-dynamic-workflows/);
  // SEV-01: the envelope IS written, so the operation was carried out -- but the
  // desired state is not reached until something runs it, which is `warning`
  // rather than `info` or `error`.
  assert.strictEqual(withoutEngine.row.severity, "warning");
  // `notify()` omits the severity argument for an `info` row, so the recorded
  // row carries no severity at all -- that omission IS the info stamp here.
  assert.strictEqual(withEngine.row.severity, undefined);
});

/**
 * The exact envelope the fixture produces, written independently of the bridge
 * that serializes it: a 2-space-indented object in `name`, `description`,
 * `script` order, with a trailing newline.
 *
 * This is the non-vacuity anchor for the byte-equality pair below. Two runs
 * agreeing on their envelope bytes proves nothing on its own -- it reads the
 * same when neither run wrote anything at all -- so the pair pins what one run
 * actually wrote before it compares the two.
 */
const workflowEnvelopeBytes = `{
  "name": "hello:greet",
  "description": "greets",
  "script": "export const meta = { name: \\"greet\\", description: \\"greets\\" };\\n"
}
`;

test("WDEP-02 / WDEP-03: the envelope bytes do not depend on whether the host engine is loaded", async () => {
  // arrange -- the two runs install the SAME fixture and differ only in
  // whether their snapshot reports the host engine as loaded.

  // act
  const withoutEngine = await installWorkflowBearingPlugin(false);
  const withEngine = await installWorkflowBearingPlugin(true);

  // assert -- non-vacuity first. Each run wrote a real envelope and recorded a
  // real inventory, so "the two agree" cannot be satisfied by two empty reads.
  assert.equal(withoutEngine.envelopeBytes, workflowEnvelopeBytes);
  assert.deepStrictEqual(withoutEngine.recordedWorkflows, ["hello:greet"]);
  // The comparison is over raw bytes, never a `JSON.parse` round trip: a
  // parsed comparison greens over a key-order or whitespace difference, which
  // is exactly the difference this case exists to rule out.
  assert.equal(withoutEngine.envelopeBytes, withEngine.envelopeBytes);
  assert.deepStrictEqual(withoutEngine.recordedWorkflows, withEngine.recordedWorkflows);
  // Non-vacuity, both directions: the engine-absent run MUST have degraded...
  assert.match(withoutEngine.row.message, /\{[^}]*requires pi-dynamic-workflows[^}]*\}/);
  // ...and the engine-present run must not carry the marker anywhere, so two
  // agreeing runs cannot mean neither run degraded.
  assert.doesNotMatch(withEngine.row.message, /requires pi-dynamic-workflows/);
});

test("WLIF-01: a plugin declaring no workflows records an empty inventory", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-empty-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "bare",
      });
      const { ctx, run } = makeCtx();

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "bare" });

      // assert
      const state = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(state.marketplaces.mp?.plugins.bare?.resources.workflows, []);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: a re-stage over a kept record displaces the plugin's own envelope", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-restage-"));
    try {
      // arrange -- install once so a record and an envelope both exist, then
      // re-run the ledger with `allowExistingRecord` (the enable path's seam)
      // against the KEPT record. That is the arm exercising the DEFINED side of
      // the `previousWorkflowNames` conditional spread; a fresh install leaves
      // it undefined and the commit hits the occupancy refusal instead.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      const first = makeCtx();
      await installPlugin({
        ctx: first.ctx,
        run: first.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });
      const envelopePath = path.join(locations.workflowsSavedDir, "hello:greet.json");
      assert.strictEqual(await pathExists(envelopePath), true);
      const kept = await loadState(locations.extensionRoot);
      assert.deepStrictEqual(kept.marketplaces.mp?.plugins.hello?.resources.workflows, [
        "hello:greet",
      ]);
      const { ctx } = makeCtx();

      // act
      const ledgerOutcome = await runInstallLedger(kept, locations, {
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "hello",
        scope: "project",
        consentView: "none",
        removalOps: createRemovalOps(),
        env: {},
        allowExistingRecord: true,
      });

      // assert
      assert.strictEqual(ledgerOutcome.kind, "installed");
      // WLIF-05: the projection reports the name the re-stage placed, and the
      // state snapshot the ledger mutated in place agrees with it. Both are
      // asserted because they answer different questions -- the projection is
      // what a caller OUTSIDE the ledger can see, and the enable verb has no
      // other channel to it.
      assert.deepStrictEqual(ledgerOutcome.summary.stagedWorkflowNames, ["hello:greet"]);
      assert.deepStrictEqual(kept.marketplaces.mp?.plugins.hello?.resources.workflows, [
        "hello:greet",
      ]);
      assert.strictEqual(await pathExists(envelopePath), true);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), ["hello:greet.json"]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-05: the projection reports the placed names in discovery order, stably", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-order-"));
    try {
      // arrange -- the SCRIPT FILE names and the GENERATED names sort in
      // opposite directions, so a producer that re-sorted by generated name
      // would report `["hello:alpha", "hello:zulu"]` and a producer that
      // preserved the discovery pass's sorted file-name order reports the
      // reverse. A fixture whose two orders agree cannot tell them apart.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [
          {
            sourceName: "a-second",
            body: 'export const meta = { name: "zulu", description: "last by name" };\n',
          },
          {
            sourceName: "z-first",
            body: 'export const meta = { name: "alpha", description: "first by name" };\n',
          },
        ],
      });
      const first = makeCtx();
      await installPlugin({
        ctx: first.ctx,
        run: first.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });
      const kept = await loadState(locations.extensionRoot);
      const { ctx } = makeCtx();

      // act -- re-run the ledger over the UNCHANGED tree through the enable
      // seam, so the second run displaces the plugin's own envelopes aside
      // rather than refusing on occupancy.
      const ledgerOutcome = await runInstallLedger(kept, locations, {
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "hello",
        scope: "project",
        consentView: "none",
        removalOps: createRemovalOps(),
        env: {},
        allowExistingRecord: true,
      });

      // assert
      assert.strictEqual(ledgerOutcome.kind, "installed");
      assert.deepStrictEqual(ledgerOutcome.summary.stagedWorkflowNames, [
        "hello:zulu",
        "hello:alpha",
      ]);
      assert.deepStrictEqual(kept.marketplaces.mp?.plugins.hello?.resources.workflows, [
        "hello:zulu",
        "hello:alpha",
      ]);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), [
        "hello:alpha.json",
        "hello:zulu.json",
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-05: a refused re-stage places nothing and leaves the foreign envelope intact", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-foreign-"));
    try {
      // arrange -- install `greet`, then let the source grow a SECOND workflow
      // whose target path is already held by a file the record does not name.
      // The ownership pre-check runs over the whole target set before the first
      // rename, so the refusal has to leave `greet` untouched too.
      const locations = locationsFor("project", cwd);
      const marketplaceRoot = path.join(cwd, "mp-src");
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot,
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      const first = makeCtx();
      await installPlugin({
        ctx: first.ctx,
        run: first.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });
      const kept = await loadState(locations.extensionRoot);
      await writeWorkflowScripts(pluginRoot, [{ sourceName: "greet" }, { sourceName: "wave" }]);
      const foreignPath = path.join(locations.workflowsSavedDir, "hello:wave.json");
      const foreignBytes = '{"name":"hello:wave","description":"hand written","script":"//\\n"}';
      await writeFile(foreignPath, foreignBytes);
      const { ctx } = makeCtx();

      // act
      await assert.rejects(
        runInstallLedger(kept, locations, {
          ctx,
          run: runWithNothingLoaded(),
          cwd,
          marketplace: "mp",
          plugin: "hello",
          scope: "project",
          consentView: "none",
          removalOps: createRemovalOps(),
          env: {},
          allowExistingRecord: true,
        }),
        { name: "WorkflowTargetOccupiedError" },
      );

      // assert -- the planted file survives byte-unchanged, and the plugin's
      // OWN previous envelope, displaced aside before the pre-check ran, is
      // back at its target. A refusal that left `hello:greet` in the staging
      // tree would have unregistered a command the user never asked to lose.
      assert.strictEqual(await readFile(foreignPath, "utf8"), foreignBytes);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), [
        "hello:greet.json",
        "hello:wave.json",
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: a statePhase failure takes the envelope and the staging tree back", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-undo-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      const state = await loadState(locations.extensionRoot);
      raceRecordAtStateCommit(state, "mp", "hello");
      const { ctx } = makeCtx();

      // act
      await assert.rejects(
        runInstallLedger(state, locations, {
          ctx,
          run: runWithNothingLoaded(),
          cwd,
          marketplace: "mp",
          plugin: "hello",
          scope: "project",
          consentView: "none",
          removalOps: createRemovalOps(),
          env: {},
        }),
        { name: "ConcurrentInstallError" },
      );

      // assert -- filesystem facts, not a rejected promise. Full line, branch
      // and function coverage cannot show that the rollback removes too much or
      // too little; only an assertion on what the failed install LEFT does.
      const envelopePath = path.join(locations.workflowsSavedDir, "hello:greet.json");
      assert.strictEqual(await pathExists(envelopePath), false);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), []);
      assert.deepStrictEqual(await entriesOf(locations.workflowsStagingDir), []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: a plugin refused for an inline malformed MCP server saves no workflow", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-undo-noop-"));
    try {
      // arrange -- a malformed server written inline in plugin.json makes the
      // plugin unavailable (D-CF6-02), so the install fails before any ledger
      // phase runs and the workflows phase never starts. The workflows undo's
      // early return is reached by the workflows prepare failure case below.
      const locations = locationsFor("project", cwd);
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        mcpServers: { srv: { command: "node" } },
        workflows: [{ sourceName: "greet" }],
      });
      await writeFile(
        path.join(pluginRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "hello", version: "0.0.1", mcpServers: { srv: { command: 42 } } }),
      );
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), []);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: a staging cleanup leak from the workflows commit reaches the bridge warnings", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-leak-"));
    const originalRm = filesystemPromises.rm.bind(filesystemPromises);
    let removal: ReturnType<typeof t.mock.method> | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      let leakedRoot: string | undefined;
      removal = t.mock.method(
        filesystemPromises,
        "rm",
        async (...args: Parameters<typeof filesystemPromises.rm>) => {
          const target = String(args[0]);
          if (target.startsWith(`${locations.workflowsStagingDir}${path.sep}`)) {
            leakedRoot = target;
            throw new Error("staging cleanup denied");
          }

          return originalRm(...args);
        },
      );
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.ok(leakedRoot !== undefined);
      assert.deepStrictEqual(outcome.postCommitWarnings, [
        `failed to clean up workflows staging directory at ${leakedRoot}: staging cleanup denied`,
      ]);
    } finally {
      removal?.mock.restore();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: a workflows prepare failure leaves the undo with nothing to remove", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-prepare-fail-"));
    try {
      // arrange -- a regular file where the workflows staging directory
      // belongs makes `prepareStageWorkflows` raise before it returns a
      // handle, so `workflowsPrep` is still undefined when the runner unwinds
      // and the undo takes its early return.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [
          {
            sourceName: "first",
            body: 'export const meta = { name: "greet", description: "a" };\n',
          },
        ],
      });
      await mkdir(path.dirname(locations.workflowsStagingDir), { recursive: true });
      await writeFile(locations.workflowsStagingDir, "not a directory\n");
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.strictEqual((outcome.error as NodeJS.ErrnoException).code, "ENOTDIR");
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), []);
      const state = await loadState(locations.extensionRoot);
      assert.strictEqual(state.marketplaces.mp?.plugins.hello, undefined);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-03: an undo that cannot remove a placed envelope raises the typed failure", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-undo-fail-"));
    const originalUnlink = filesystemPromises.unlink.bind(filesystemPromises);
    let unlinkMock: ReturnType<typeof t.mock.method> | undefined;
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      const envelopePath = path.join(locations.workflowsSavedDir, "hello:greet.json");
      unlinkMock = t.mock.method(
        filesystemPromises,
        "unlink",
        async (...args: Parameters<typeof filesystemPromises.unlink>) => {
          if (String(args[0]) === envelopePath) {
            throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
          }

          return originalUnlink(...args);
        },
      );
      // The bridge binds `unlink` through a static ESM import, so the mock on
      // the CJS view of the module is invisible until the ESM namespace is
      // re-synced.
      syncBuiltinESMExports();
      const state = await loadState(locations.extensionRoot);
      raceRecordAtStateCommit(state, "mp", "hello");
      const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
      const { ctx } = makeCtx();

      // act -- ES-4: a rollback partial wraps the original error, so the
      // thrown error's own name is the generic wrapper; the cause chain
      // carries ConcurrentInstallError.
      await assert.rejects(
        runInstallLedger(
          state,
          locations,
          {
            ctx,
            run: runWithNothingLoaded(),
            cwd,
            marketplace: "mp",
            plugin: "hello",
            consentView: "none",
            removalOps: createRemovalOps(),
            env: {},
            scope: "project",
          },
          capture,
        ),
        (err: unknown) =>
          err instanceof Error &&
          err.cause instanceof Error &&
          err.cause.name === "ConcurrentInstallError",
      );

      // assert -- WLIF-03: the unremovable envelope is REPORTED, not swallowed.
      // A leftover workflow envelope is executable code outside every scope
      // root, so a clean-looking rollback over one is the failure this arm
      // exists to prevent.
      assert.deepStrictEqual(
        capture.rollbackPartials.map((partial) => partial.phase),
        ["workflows"],
      );
      assert.strictEqual(await pathExists(envelopePath), true);
    } finally {
      unlinkMock?.mock.restore();
      syncBuiltinESMExports();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("T-112-01: an envelope this install did not place survives the undo byte-unchanged", async () => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-foreign-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet" }],
      });
      // A file the user (or another plugin) owns, sitting in the SHARED saved
      // directory. Nothing this install places is named this.
      await mkdir(locations.workflowsSavedDir, { recursive: true });
      const foreignPath = path.join(locations.workflowsSavedDir, "other:thing.json");
      const foreignBytes = '{"name":"other:thing","description":"not ours","script":"//\\n"}';
      await writeFile(foreignPath, foreignBytes);
      const state = await loadState(locations.extensionRoot);
      raceRecordAtStateCommit(state, "mp", "hello");
      const { ctx } = makeCtx();

      // act
      await assert.rejects(
        runInstallLedger(state, locations, {
          ctx,
          run: runWithNothingLoaded(),
          cwd,
          marketplace: "mp",
          plugin: "hello",
          scope: "project",
          consentView: "none",
          removalOps: createRemovalOps(),
          env: {},
        }),
        { name: "ConcurrentInstallError" },
      );

      // assert -- this is the assertion that fails if the undo ever unlinks
      // the PREPARED names, or enumerates the shared directory, instead of
      // removing only the names the commit reported.
      assert.strictEqual(
        await pathExists(path.join(locations.workflowsSavedDir, "hello:greet.json")),
        false,
      );
      assert.strictEqual(await readFile(foreignPath, "utf8"), foreignBytes);
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), ["other:thing.json"]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-03: an unremovable envelope does not abort the rest of the removal", async (t) => {
  await withHermeticHome(async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-partial-undo-"));
    const originalUnlink = filesystemPromises.unlink.bind(filesystemPromises);
    let unlinkMock: ReturnType<typeof t.mock.method> | undefined;
    try {
      // arrange -- three envelopes, the MIDDLE one unremovable. A loop that
      // aborts on the first failure leaves the remainder on disk.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "alpha" }, { sourceName: "beta" }, { sourceName: "gamma" }],
      });
      const stuckPath = path.join(locations.workflowsSavedDir, "hello:beta.json");
      unlinkMock = t.mock.method(
        filesystemPromises,
        "unlink",
        async (...args: Parameters<typeof filesystemPromises.unlink>) => {
          if (String(args[0]) === stuckPath) {
            throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
          }

          return originalUnlink(...args);
        },
      );
      syncBuiltinESMExports();
      const state = await loadState(locations.extensionRoot);
      raceRecordAtStateCommit(state, "mp", "hello");
      const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
      const { ctx } = makeCtx();

      // act -- ES-4: a rollback partial wraps the original error, so the
      // thrown error's own name is the generic wrapper; the cause chain
      // carries ConcurrentInstallError.
      await assert.rejects(
        runInstallLedger(
          state,
          locations,
          {
            ctx,
            run: runWithNothingLoaded(),
            cwd,
            marketplace: "mp",
            plugin: "hello",
            consentView: "none",
            removalOps: createRemovalOps(),
            env: {},
            scope: "project",
          },
          capture,
        ),
        (err: unknown) =>
          err instanceof Error &&
          err.cause instanceof Error &&
          err.cause.name === "ConcurrentInstallError",
      );

      // assert
      assert.deepStrictEqual(await entriesOf(locations.workflowsSavedDir), ["hello:beta.json"]);
      const partial = capture.rollbackPartials[0];
      assert.strictEqual(partial?.phase, "workflows");
      assert.strictEqual(partial.cause?.name, "WorkflowsUnstageFailureError");
      assert.match(partial.cause.message, /^hello:beta: /);
    } finally {
      unlinkMock?.mock.restore();
      syncBuiltinESMExports();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-03: a failed workflows removal renders a rollback-partial child naming the phase", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-rp-row-"));
    const originalLink = filesystemPromises.link.bind(filesystemPromises);
    const originalRename = filesystemPromises.rename.bind(filesystemPromises);
    const originalUnlink = filesystemPromises.unlink.bind(filesystemPromises);
    let linkMock: ReturnType<typeof t.mock.method> | undefined;
    let renameMock: ReturnType<typeof t.mock.method> | undefined;
    let unlinkMock: ReturnType<typeof t.mock.method> | undefined;
    try {
      // arrange -- the workflows phase is the LAST bridge slot, so the only
      // vehicle that reaches its undo through `installPlugin` (rather than
      // through the ledger body a test can hand a proxied state) is a commit
      // that throws mid-sequence: `runPhases` invokes the failing phase's own
      // undo first.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "alpha" }, { sourceName: "beta" }],
      });
      const alphaPath = path.join(locations.workflowsSavedDir, "hello:alpha.json");
      const betaPath = path.join(locations.workflowsSavedDir, "hello:beta.json");
      // The second placement fails as a link and as a rename (D-SI-02), and so
      // does taking the first one back, so the first envelope is stranded at its
      // target and is what `onPlaced` reports as this commit's removal payload.
      linkMock = t.mock.method(
        filesystemPromises,
        "link",
        async (...args: Parameters<typeof filesystemPromises.link>) => {
          if (String(args[1]) === betaPath) {
            throw new Error("workflow link denied");
          }

          return originalLink(...args);
        },
      );
      renameMock = t.mock.method(
        filesystemPromises,
        "rename",
        async (...args: Parameters<typeof filesystemPromises.rename>) => {
          if (String(args[1]) === betaPath) {
            throw new Error("workflow rename denied");
          }

          return originalRename(...args);
        },
      );
      unlinkMock = t.mock.method(
        filesystemPromises,
        "unlink",
        async (...args: Parameters<typeof filesystemPromises.unlink>) => {
          if (String(args[0]) === alphaPath) {
            throw new Error("workflow unlink denied");
          }

          return originalUnlink(...args);
        },
      );
      syncBuiltinESMExports();
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- the child-row phrasing is the one `docs/output-catalog.md`
      // states for `rollbackPartial` children: `[<phase>] (rollback failed)`
      // at 4-space indent with a 6-space cause trailer.
      assert.strictEqual(outcome.status, "failed");
      const rendered = notifications.map((notification) => notification.message).join("\n");
      assert.ok(rendered.includes("{rollback partial}"), rendered);
      assert.ok(rendered.includes("    [workflows] (rollback failed)"), rendered);
      assert.ok(rendered.includes("hello:alpha: workflow unlink denied"), rendered);
      assert.strictEqual(await pathExists(alphaPath), true);
    } finally {
      linkMock?.mock.restore();
      renameMock?.mock.restore();
      unlinkMock?.mock.restore();
      syncBuiltinESMExports();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("PI-14: a containment refusal from the workflows undo propagates verbatim", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-containment-"));
    const originalLink = filesystemPromises.link.bind(filesystemPromises);
    const originalRename = filesystemPromises.rename.bind(filesystemPromises);
    const originalUnlink = filesystemPromises.unlink.bind(filesystemPromises);
    let linkMock: ReturnType<typeof t.mock.method> | undefined;
    let renameMock: ReturnType<typeof t.mock.method> | undefined;
    let unlinkMock: ReturnType<typeof t.mock.method> | undefined;
    try {
      // arrange -- same mid-sequence-commit vehicle, but the stranded target is
      // swapped for a SYMLINK when the commit takes it back, so the undo's
      // per-name path composition refuses instead of unlinking.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "alpha" }, { sourceName: "beta" }],
      });
      const alphaPath = path.join(locations.workflowsSavedDir, "hello:alpha.json");
      const decoyPath = path.join(cwd, "decoy.json");
      await writeFile(decoyPath, "{}");
      const betaPath = path.join(locations.workflowsSavedDir, "hello:beta.json");
      linkMock = t.mock.method(
        filesystemPromises,
        "link",
        async (...args: Parameters<typeof filesystemPromises.link>) => {
          if (String(args[1]) === betaPath) {
            throw new Error("workflow link denied");
          }

          return originalLink(...args);
        },
      );
      renameMock = t.mock.method(
        filesystemPromises,
        "rename",
        async (...args: Parameters<typeof filesystemPromises.rename>) => {
          if (String(args[1]) === betaPath) {
            throw new Error("workflow rename denied");
          }

          return originalRename(...args);
        },
      );
      unlinkMock = t.mock.method(
        filesystemPromises,
        "unlink",
        async (...args: Parameters<typeof filesystemPromises.unlink>) => {
          await originalUnlink(...args);
          if (String(args[0]) === alphaPath) {
            await symlink(decoyPath, alphaPath);
            throw new Error("workflow unlink denied");
          }
        },
      );
      syncBuiltinESMExports();
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- PI-14, and this case exists so a later reader does not
      // "repair" it. The refusal is re-thrown BY CLASS out of `runPhases`, so
      // it never reaches the block that assigns `capture.rollbackPartials` and
      // `capture.version`: the row therefore carries NO rollback-partial
      // marker and NO version. That is the documented trade of keeping the
      // containment class a throw rather than folding it into `failed[]`.
      assert.strictEqual(outcome.status, "failed");
      const rendered = notifications.map((notification) => notification.message).join("\n");
      assert.ok(!rendered.includes("{rollback partial}"), rendered);
      assert.ok(!rendered.includes("(rollback failed)"), rendered);
      assert.ok(rendered.includes("workflowArtifactPath(hello:alpha) contains symlink"), rendered);
      // No version on the row: `ctxLocal.version` is only copied into the
      // capture in the block the re-thrown refusal skipped.
      assert.ok(rendered.includes("\u2298 hello (failed)\n"), rendered);
    } finally {
      linkMock?.mock.restore();
      renameMock?.mock.restore();
      unlinkMock?.mock.restore();
      syncBuiltinESMExports();
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

// ---------------------------------------------------------------------------
// WLIF-01: the install-side staging sweep.
//
// Installing is what CREATES an orphaned staging tree, so the install side has
// to sweep or a machine that never uninstalls never would. The sweep is never
// user-facing and its failure is swallowed, but it is debug-logged, so cases
// assert on disk state, on the notification staying exactly what it would
// have been, and on what `hookDebugLog` recorded.

test("WLIF-01: installing removes an abandoned staging tree and spares a live one", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-staging-sweep-"));
    try {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
      });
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
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(await entriesOf(locations.workflowsStagingDir), ["in-flight"]);
      assert.deepStrictEqual(logged, [], "a clean sweep with no leaks logs nothing");
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: an install succeeds unchanged when the staging sweep throws", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-staging-sweep-throws-"));
    try {
      // arrange -- a regular file where the staging directory belongs makes the
      // sweeper's enumeration fail with an errno that is not ENOENT, which it
      // rethrows. The plugin ships no workflows, so nothing else touches it.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
      });
      await mkdir(locations.workflowsHomeDir, { recursive: true });
      await writeFile(locations.workflowsStagingDir, "not a directory");
      const { ctx, run, notifications } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "hello",
      });

      // assert -- the swallow is the point: the sweep failure is invisible to
      // the user, though it is debug-logged.
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes" },
      ]);
      assert.equal(await readFile(locations.workflowsStagingDir, "utf8"), "not a directory");
      assert.deepStrictEqual(logged, [
        "[hooks] install: workflows staging GC failed for hello@mp: ENOTDIR: not a directory, scandir 'workflows-staging'",
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

test("WLIF-01: install debug-logs a leak when the staging sweep cannot remove an abandoned tree", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-staging-sweep-leak-"));
    try {
      // arrange -- the abandoned tree itself is otherwise perfectly sweepable;
      // making its PARENT read-only denies the `rm()` the write permission it
      // needs to unlink the entry, so the sweep records a leak instead of
      // throwing (mirrors the clone-GC rm-leak case).
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
      });
      const abandoned = path.join(locations.workflowsStagingDir, "abandoned");
      await mkdir(abandoned, { recursive: true });
      await writeFile(path.join(abandoned, "hello_greet.json"), "{}\n");
      const backdated = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      await utimes(abandoned, backdated, backdated);
      await chmod(locations.workflowsStagingDir, 0o500);
      const { ctx, run, notifications } = makeCtx();
      const logged = captureDebugLog(t);

      // act
      let outcome;
      try {
        outcome = await installPlugin({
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
      assert.equal(outcome.status, "installed");
      assert.deepStrictEqual(notifications, [
        { message: "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes" },
      ]);
      assert.deepStrictEqual(logged, [
        "[hooks] install: workflows staging GC left 1 tree(s) for hello@mp: abandoned: EACCES: permission denied, rmdir 'abandoned'",
      ]);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

/**
 * WGATE-01 / D-115-05: install one plugin whose single workflow script carries
 * `body`, and report everything the standalone install surfaced.
 *
 * `notifications` is returned whole rather than pre-filtered, because the count
 * IS the assertion: the row and the diagnostic block are two separate
 * `ctx.ui.notify` calls, and a gate warning that never reached the second call
 * reads exactly like one that was never composed.
 */
async function installGatedWorkflowPlugin(body: string): Promise<{
  notifications: readonly NotifyRecord[];
  envelope: string;
  recordedWorkflows: readonly string[];
}> {
  return withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflows-gate-"));
    try {
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [{ sourceName: "greet", body }],
      });
      const { ctx, run, notifications } = makeCtx({ workflowEngineLoaded: true });

      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      const state = await loadState(locations.extensionRoot);
      const recordedWorkflows = state.marketplaces.mp?.plugins.hello?.resources.workflows;
      assert.ok(recordedWorkflows !== undefined);
      return {
        notifications,
        envelope: await readFile(
          path.join(locations.workflowsSavedDir, "hello:greet.json"),
          "utf8",
        ),
        recordedWorkflows,
      };
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
}

test("WGATE-01 / D-115-05: a standalone install names the engine check a script will be refused at", async () => {
  // arrange -- a perfectly good literal `meta.name` and NO description. The
  // envelope is written and the command registers, and the engine then refuses
  // to load it at its own check 9, which is the gap the author cannot see.

  // act
  const run = await installGatedWorkflowPlugin('export const meta = { name: "greet" };\n');

  // assert -- the script IS installed...
  assert.deepStrictEqual(JSON.parse(run.envelope), {
    name: "hello:greet",
    script: 'export const meta = { name: "greet" };\n',
  });
  assert.deepStrictEqual(run.recordedWorkflows, ["hello:greet"]);
  // ...and the install said so on a SECOND notification, naming the file, its
  // directory and the engine's check number.
  assert.strictEqual(run.notifications.length, 2);
  const gateLine = run.notifications[1]?.message;
  assert.ok(gateLine !== undefined);
  assert.match(gateLine, /workflow script "greet\.js" in "workflows"/);
  assert.match(gateLine, /check 9/);
  // WGATE-03: the row itself is untouched -- no gate text, no reasons brace.
  const row = run.notifications[0]?.message;
  assert.ok(row !== undefined);
  assert.doesNotMatch(row, /check 9/);
  assert.doesNotMatch(row, /\{/);
});

/**
 * One `meta` object literal carrying a spread, a computed key, a method, an
 * accessor, a BigInt-literal key, a reserved key name and a sparse array, with
 * the literal name and description LAST so the last-wins read still resolves
 * them. Every one of these is a shape a gate predicate can only decide by
 * reading a property off a node it was not written for.
 */
const hostileMetaScript =
  "export const meta = {\n" +
  "  ...extra,\n" +
  '  ["computed"]: 1,\n' +
  "  method() {},\n" +
  "  get accessor() {\n" +
  "    return 1;\n" +
  "  },\n" +
  '  1n: "bigint key",\n' +
  "  prototype: 1,\n" +
  "  nested: { holes: [, 1] },\n" +
  '  name: "greet",\n' +
  '  description: "greets",\n' +
  "};\n";

test("WGATE-03: a script whose meta carries shapes the gate predicates never expect still installs", async () => {
  // arrange -- see `hostileMetaScript`.

  // act
  const run = await installGatedWorkflowPlugin(hostileMetaScript);

  // assert -- the install carried on: the envelope is on disk and the record
  // names it, so no throw out of gate reading reached the ledger.
  assert.deepStrictEqual(JSON.parse(run.envelope), {
    name: "hello:greet",
    description: "greets",
    script: hostileMetaScript,
  });
  assert.deepStrictEqual(run.recordedWorkflows, ["hello:greet"]);
  // T-115-03: one line for the file, never a list of every failing shape.
  //
  // The WHOLE diagnostic is compared, header and blank-line separator
  // included. Counting the lines after the first `\n\n` does not check this:
  // a block holding no `\n\n` at all leaves `slice(1)` empty, joins to "",
  // and `"".split("\n").length` is 1, so the count passes having inspected
  // nothing.
  assert.strictEqual(run.notifications.length, 2);
  const diagnostic = run.notifications[1]?.message;
  assert.ok(diagnostic !== undefined);
  assert.strictEqual(
    diagnostic,
    'Plugin "hello" [project] installed; 1 declared component has a note.\n\nworkflow script "greet.js" in "workflows" was installed but the engine will refuse to run it: the engine refuses at its check 8 -- every value inside `meta` must be a plain literal, so no spread, computed key, key written as anything but an identifier, string or number, method, accessor, reserved key name (`__proto__`, `constructor`, `prototype`), array hole, substituted template or computed expression',
  );
});

/**
 * WGATE-03 / D-115-06: the two scripts the byte comparison below runs. They
 * differ in ONE property -- `meta.description` -- which is the whole difference
 * between a script the engine loads and one it refuses at its check 9. Anything
 * else that differed would give the row a second reason to move.
 */
const WORKFLOW_GATE_SCRIPT = 'export const meta = { name: "greet" };\n';
const WORKFLOW_UNGATED_SCRIPT = 'export const meta = { name: "greet", description: "greets" };\n';

/**
 * The gate-warned run's envelope, written independently of the bridge that
 * serializes it: a 2-space-indented object with NO `description` key, because
 * the script declares none, and a trailing newline.
 *
 * This is one of the byte comparison's non-vacuity anchors. Two runs whose rows
 * agree prove nothing about the gate until each run is shown to have installed
 * the script its own script body describes.
 */
const gatedWorkflowEnvelopeBytes = `{
  "name": "hello:greet",
  "script": "export const meta = { name: \\"greet\\" };\\n"
}
`;

test("WGATE-03 / D-115-06: a gate warning moves no byte of the plugin row", async () => {
  // arrange -- see WORKFLOW_GATE_SCRIPT. Each call takes its own hermetic home
  // and its own cwd, so the first run's envelope cannot satisfy the second
  // run's read.

  // act
  const warned = await installGatedWorkflowPlugin(WORKFLOW_GATE_SCRIPT);
  const ungated = await installGatedWorkflowPlugin(WORKFLOW_UNGATED_SCRIPT);

  // assert -- non-vacuity first, on the envelope: each run installed the script
  // its own body describes, so neither row is the row of a failed install.
  assert.equal(warned.envelope, gatedWorkflowEnvelopeBytes);
  assert.equal(ungated.envelope, workflowEnvelopeBytes);
  assert.deepStrictEqual(warned.recordedWorkflows, ["hello:greet"]);
  assert.deepStrictEqual(ungated.recordedWorkflows, ["hello:greet"]);
  // Non-vacuity, both directions on the channel: the warned run MUST have
  // produced a gate line...
  assert.equal(warned.notifications.length, 2, JSON.stringify(warned.notifications));
  assert.match(warned.notifications[1]?.message ?? "", /check 9/);
  // ...and the unwarned run must have produced no second notification at all,
  // so two identical rows cannot be satisfied by neither run warning.
  assert.equal(ungated.notifications.length, 1, JSON.stringify(ungated.notifications));

  // Criterion 2, on BYTES: an absence check would green over a row that changed
  // in some other way, and what is forbidden is ANY plugin-level status, glyph
  // or disposition change, not the appearance of gate text.
  const warnedRow = warned.notifications[0];
  const ungatedRow = ungated.notifications[0];
  assert.ok(warnedRow !== undefined);
  assert.ok(ungatedRow !== undefined);
  assert.equal(warnedRow.message, ungatedRow.message);
  assert.equal(warnedRow.severity, ungatedRow.severity);
  // The whole record, so the ABSENCE of a severity argument is compared too:
  // this harness omits the key entirely for an info row, and two `undefined`
  // reads would agree whether or not the argument was passed.
  assert.deepStrictEqual(warnedRow, ungatedRow);
  // And the literal, so the pair cannot be satisfied by two empty rows.
  assert.equal(
    warnedRow.message,
    "● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes",
  );
});

test("WGATE-01 / WGATE-03: installing the same gate-warned plugin twice warns once each time", async () => {
  // arrange -- the same body, twice, each into its own hermetic home.

  // act
  const first = await installGatedWorkflowPlugin(WORKFLOW_GATE_SCRIPT);
  const second = await installGatedWorkflowPlugin(WORKFLOW_GATE_SCRIPT);

  // assert -- `discoverPluginWorkflows` builds a fresh array per call and
  // `InstallCtx` is constructed per install, so stability is the expected
  // answer; asserting it is what makes a future shared accumulator fail here.
  assert.equal(first.notifications.length, 2, JSON.stringify(first.notifications));
  assert.equal(second.notifications.length, first.notifications.length);
  assert.equal(second.notifications[1]?.message, first.notifications[1]?.message);
  // The count of LINES inside the block, not only the block's identity: an
  // accumulator that appended the same line twice would still produce two
  // notifications.
  assert.equal((first.notifications[1]?.message ?? "").split("\n").length, 3);
});

test("SKTK-01: a skill that names a sibling workflow by its upstream spelling is staged naming the installed command", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-skill-workflow-token-"));
    try {
      // arrange -- the workflow's `meta.name` repeats the plugin prefix, so it
      // installs as `hello:audit` while the skill, written for Claude Code,
      // says `hello:hello-audit`. The skills phase runs before the workflows
      // phase, so the name it retargets onto comes from the pre-ledger preview.
      const locations = locationsFor("project", cwd);
      await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceRoot: path.join(cwd, "mp-src"),
        marketplaceName: "mp",
        pluginName: "hello",
        skills: [
          {
            sourceName: "tool",
            body: "Run /hello:hello-audit first, then /hello:hello-ghost.\n",
          },
        ],
        workflows: [
          {
            sourceName: "audit.workflow",
            body: 'export const meta = { name: "hello-audit", description: "audits" };\n',
          },
        ],
      });
      const { ctx, run } = makeCtx({ workflowEngineLoaded: true });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert -- the staged skill names the command the session has; the
      // reference to a workflow the plugin does not ship stays verbatim.
      const staged = await readFile(
        path.join(locations.skillsTargetDir, "hello-tool", "SKILL.md"),
        "utf8",
      );
      assert.ok(staged.includes("Run /hello:audit first, then /hello:hello-ghost."), staged);
      assert.ok(!staged.includes("hello:hello-audit"), staged);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WGATE-01 / D-115-05: every workflow discovery family on a standalone install
//
// The families are the `WorkflowOutcomeSite` union
// (`bridges/workflows/discover.ts`) measured member by member -- `gate`,
// `skipped`, `refused`, `read`, `oversize` and `inspect` -- and all six
// ride the one array the workflows prepare returns. `inspect` is the only one
// that cannot share a directory with the rest: it fires when `lstat` fails on
// an entry `readdir` returned, which needs the directory's execute bit cleared,
// and that also stops every sibling from being opened. `test/bridges/workflows`
// pins it at the bridge, one layer under this one.
// ──────────────────────────────────────────────────────────────────────────

const WORKFLOW_DISCOVERY_FAMILY_SCRIPTS: readonly {
  readonly sourceName: string;
  readonly body: string;
}[] = [
  { sourceName: "alpha-gate", body: WORKFLOW_GATE_SCRIPT },
  { sourceName: "beta-helper", body: "export function helper() {\n  return 1;\n}\n" },
  {
    sourceName: "delta-nameless",
    body: 'export const meta = { description: "a helper with no name" };\n',
  },
  // oversize: one byte past the cap Claude Code's loader imposes.
  { sourceName: "eta-big", body: "/".repeat(WORKFLOW_SCRIPT_MAX_BYTES + 1) },
  {
    sourceName: "gamma-roll",
    body: 'export const meta = { name: "roll", description: "rolls" };\nMath.random();\n',
  },
  // Well-formed, and it earns no line: without it the expected list below would
  // also match a channel that warns about every script it walks.
  { sourceName: "zeta-fine", body: 'export const meta = { name: "fine", description: "fine" };\n' },
];

/** The line each family earns, in directory-entry-name order. */
const EXPECTED_DISCOVERY_FAMILY_LINES: readonly string[] = [
  'workflow script "alpha-gate.js" in "workflows" was installed but the engine will refuse to run it: the engine refuses at its check 9 -- `meta.description` must be a non-empty string, and `meta.model` (a string) and `meta.phases` (an array of objects each carrying a string `title`) must match those shapes wherever they are declared',
  'workflow script "beta-helper.js" in "workflows" was not installed: beta-helper.js declares no `meta`, so there is nothing to install',
  'workflow script "delta-nameless.js" in "workflows" was not installed: delta-nameless.js declares no string-literal `meta.name`, so there is no command to install',
  'workflow script "epsilon-bad.js" in "workflows" could not be read and was skipped: the file is not valid UTF-8, so its bytes cannot be copied verbatim',
  `workflow script "eta-big.js" in "workflows" was not installed: the file is ${(WORKFLOW_SCRIPT_MAX_BYTES + 1).toString()} bytes and Claude Code loads a plugin workflow script only up to ${WORKFLOW_SCRIPT_MAX_BYTES.toString()} bytes`,
  'workflow script "gamma-roll.js" in "workflows" was refused: gamma-roll.js calls `Math.random`, which the workflow engine refuses as nondeterministic',
];

test("WGATE-01 / D-115-05: a standalone install renders every workflow discovery family", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "install-workflow-families-"));
    try {
      // arrange
      const { pluginRoot } = await seedPathMarketplaceWithPlugin({
        cwd,
        marketplaceName: "mp",
        marketplaceRoot: path.join(cwd, "mp-src"),
        pluginName: "hello",
        workflows: [...WORKFLOW_DISCOVERY_FAMILY_SCRIPTS],
      });
      // The `read` family's script is written as raw bytes: `0xff 0xfe` is not
      // valid UTF-8 in any position, which is deterministic on every platform
      // and is not a permission the test process might hold. `writeFile` with a
      // string cannot produce it -- every JavaScript string encodes to valid
      // UTF-8.
      await writeFile(
        path.join(pluginRoot, "workflows", "epsilon-bad.js"),
        Buffer.from([0x65, 0x78, 0xff, 0xfe, 0x0a]),
      );
      const { ctx, run, notifications } = makeCtx({ workflowEngineLoaded: true });

      // act
      await installPlugin({ ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "hello" });

      // assert
      assert.equal(notifications.length, 2, JSON.stringify(notifications));
      const diagnostic = notifications[1];
      assert.ok(diagnostic !== undefined);
      assert.equal(diagnostic.severity, "warning");
      // Per-family attribution first: a changed phrase names its own line here,
      // where the whole-message comparison below names only the block.
      assert.deepStrictEqual(
        diagnostic.message.split("\n").filter((line) => line.startsWith("workflow script ")),
        EXPECTED_DISCOVERY_FAMILY_LINES,
      );
      // Then the whole block, byte for byte -- the header, the blank-line
      // separator and the line order, none of which the filter above sees.
      //
      // The header counts the lines and claims no disposal, because one of the
      // six components below it WAS installed -- the one the host engine will
      // refuse to run. It is shared by install, update and reinstall.
      assert.equal(
        diagnostic.message,
        `Plugin "hello" [project] installed; 6 declared components have notes.\n\n${EXPECTED_DISCOVERY_FAMILY_LINES.join("\n")}`,
      );
      // NFR-9: the temporary marketplace root never reaches the user.
      assert.ok(!diagnostic.message.includes(cwd), diagnostic.message);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
});

for (const rootFails of [false, true]) {
  test(`dependency planning re-enters the ledger with a ${rootFails ? "failing" : "successful"} root`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        lib: { version: "1.0.0" },
      });
      try {
        const dependency = makeCtx();
        assert.strictEqual(
          (
            await owner.installPlugin({
              ctx: dependency.ctx,
              run: dependency.run,
              scope: "project",
              cwd,
              marketplace: "mp",
              plugin: "lib",
            })
          ).status,
          "installed",
        );
        await publishCatalog(marketplaceRoot, {
          app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
          lib: { version: "2.0.0" },
        });
        if (rootFails) {
          const locations = locationsFor("project", cwd);
          await mkdir(locations.skillsTargetDir, { recursive: true });
          await writeFile(path.join(locations.skillsTargetDir, "app-tool"), "occupied");
        }

        const request = makeCtx();

        // act
        const outcome = await owner.installPlugin({
          ctx: request.ctx,
          run: request.run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "app",
        });

        // assert
        assert.strictEqual(outcome.status, rootFails ? "failed" : "installed");
        assert.deepStrictEqual(
          outcome.movedDependencies?.map((entry) => [entry.key, entry.row.status]),
          [["lib@mp", "updated"]],
        );
      } finally {
        await rm(cwd, { recursive: true, force: true });
      }
    });
  });
}

function hookState(): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: marketplaceRecord("mp", "project", "/market", {
        app: { ...pluginRecord("/market/plugins/app", true), manifestName: "tools" },
        dep: pluginRecord("/market/plugins/dep", true),
        evil: pluginRecord("/market/plugins/evil", true),
      }),
    },
  };
}

interface RecordingHooksRouting {
  readonly routing: InstallHooksRouting;
  readonly reads: Parameters<InstallHooksRouting["readAndCachePluginHooks"]>[0][];
  readonly rebuilds: { count: number };
}

function recordingHooksRouting(): RecordingHooksRouting {
  const reads: Parameters<InstallHooksRouting["readAndCachePluginHooks"]>[0][] = [];
  const rebuilds = { count: 0 };
  return {
    reads,
    rebuilds,
    routing: {
      readAndCachePluginHooks: (opts) => {
        reads.push(opts);
        return Promise.resolve();
      },
      rebuildRoutingTables: () => {
        rebuilds.count += 1;
      },
      removePluginConfigFromCache: () => {
        throw new Error("a router fill removes no cached config");
      },
    },
  };
}

test("HSRC-05: an install fills the router from the staged copy of each member that staged hooks", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "install-hydrate-staged-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const { routing, reads, rebuilds } = recordingHooksRouting();

  // act
  await hydrateInstalledHooks({
    state: hookState(),
    hooksRouting: routing,
    scope: "project",
    cwd,
    members: [
      {
        key: "app@mp",
        name: "app",
        marketplace: "mp",
        pluginRoot: "/market/plugins/app",
        hasStagedHooks: true,
        userConfig: undefined,
      },
      {
        key: "dep@mp",
        name: "dep",
        marketplace: "mp",
        pluginRoot: "/market/plugins/dep",
        hasStagedHooks: false,
        userConfig: undefined,
      },
    ],
  });

  // assert
  assert.deepStrictEqual(reads, [
    {
      scope: "project",
      marketplace: "mp",
      plugin: "app",
      resolvedSource: "/market/plugins/app",
      hooksJsonPath: path.join(locationsFor("project", cwd).hooksDir, "app", "hooks.json"),
      cwd,
      logPrefix: "install",
      prefix: "tools",
      installedAt: "2026-08-31T00:00:00.000Z",
      options: resolveOptions(undefined),
    },
  ]);
  assert.strictEqual(rebuilds.count, 1);
});

test("HSRC-05: an install whose members staged no hooks leaves the router alone", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "install-hydrate-none-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const { routing, reads, rebuilds } = recordingHooksRouting();

  // act
  await hydrateInstalledHooks({
    state: hookState(),
    hooksRouting: routing,
    scope: "project",
    cwd,
    members: [
      {
        key: "dep@mp",
        name: "dep",
        marketplace: "mp",
        pluginRoot: "/market/plugins/dep",
        hasStagedHooks: false,
        userConfig: undefined,
      },
    ],
  });

  // assert
  assert.deepStrictEqual({ reads, rebuilds: rebuilds.count }, { reads: [], rebuilds: 0 });
});

test("NFR-10: a staged copy that a symlink leads out of the hooks directory is a debug line, and the other members still fill", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "install-hydrate-escape-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const hooksDir = locationsFor("project", cwd).hooksDir;
  await mkdir(hooksDir, { recursive: true });
  await mkdir(path.join(cwd, "outside"));
  await symlink(path.join(cwd, "outside"), path.join(hooksDir, "evil"));
  const { routing, reads, rebuilds } = recordingHooksRouting();
  const logged = captureDebugLog(t);

  // act
  await hydrateInstalledHooks({
    state: hookState(),
    hooksRouting: routing,
    scope: "project",
    cwd,
    members: [
      {
        key: "evil@mp",
        name: "evil",
        marketplace: "mp",
        pluginRoot: "/market/plugins/evil",
        hasStagedHooks: true,
        userConfig: undefined,
      },
      {
        key: "app@mp",
        name: "app",
        marketplace: "mp",
        pluginRoot: "/market/plugins/app",
        hasStagedHooks: true,
        userConfig: undefined,
      },
    ],
  });

  // assert
  assert.deepStrictEqual(
    reads.map(({ plugin, hooksJsonPath }) => ({ plugin, hooksJsonPath })),
    [{ plugin: "app", hooksJsonPath: path.join(hooksDir, "app", "hooks.json") }],
  );
  assert.strictEqual(rebuilds.count, 1);
  assert.deepStrictEqual(logged, [
    "[hooks] install: post-save cache/routing mutation failed for evil@mp: " +
      "hooks staged copy contains symlink evil -> outside (parent: hooks, target: hooks.json).",
  ]);
});

for (const orchestrated of [true, false]) {
  test(`a ${orchestrated ? "silent" : "standalone"} install saves the parent before any optional transaction`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        app: { version: "1.0.0" },
        helper: { version: "1.0.0" },
      });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "app", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "app", version: "1.0.0", optionalDependencies: ["helper"] }),
      );
      const seen: string[][] = [];
      const install = createInstallPlugin(
        {
          ...owner.transaction,
          async withLockedStateTransaction(target, fn) {
            seen.push(
              Object.keys((await loadState(target.extensionRoot)).marketplaces.mp?.plugins ?? {}),
            );
            return owner.transaction.withLockedStateTransaction(target, fn);
          },
        },
        owner.hooksRouting,
        owner.completionCache,
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const result = await install({
        cwd,
        ctx,
        run,
        scope: "project",
        marketplace: "mp",
        plugin: "app",
        ...(orchestrated && { notifications: { mode: "orchestrated" } }),
      });

      // assert
      assert.strictEqual(result.status, "installed");
      assert.deepStrictEqual(seen, [[], ["app"]]);
      assert.strictEqual(notifications.length, orchestrated ? 0 : 1);
    });
  });
}

test("D-PO-06: an install whose committed state cannot be read leaves the hooks to the next /reload with one debug line", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "install-hydrate-no-state-");
  const { extensionRoot, stateJsonPath } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(stateJsonPath, "");
  const { routing, reads, rebuilds } = recordingHooksRouting();
  const logged = captureDebugLog(t);

  // act
  await hydrateInstalledHooks({
    state: hookState(),
    hooksRouting: routing,
    scope: "project",
    cwd,
    members: [
      {
        key: "app@mp",
        name: "app",
        marketplace: "mp",
        pluginRoot: "/market/plugins/app",
        hasStagedHooks: true,
        userConfig: undefined,
      },
    ],
  });

  // assert
  assert.deepStrictEqual({ reads, rebuilds: rebuilds.count }, { reads: [], rebuilds: 0 });
  assert.deepStrictEqual(logged, [
    "[hooks] install: the hooks wait for the next /reload, because the committed state cannot be " +
      "read: state.json at state.json is not valid JSON: Unexpected end of JSON input",
  ]);
});

test("D-PO1-03: an install whose store of saved values cannot be read refuses the declared options of each member", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "install-hydrate-unreadable-");
  const { extensionRoot } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: await seedMarketplaceRecord({ cwd, scope: "project", marketplace: "mp", plugins: {} }),
    },
  });
  await writeFile(locationsFor("user", cwd).baseConfigJsonPath, '{"pluginConfigs":[]}');
  const { routing, reads, rebuilds } = recordingHooksRouting();
  const member = { marketplace: "mp", hasStagedHooks: true, userConfig: SAVED_OPTION_SCHEMA };

  // act
  await hydrateInstalledHooks({
    state: hookState(),
    hooksRouting: routing,
    scope: "project",
    cwd,
    members: [
      { ...member, key: "app@mp", name: "app", pluginRoot: "/market/plugins/app" },
      { ...member, key: "dep@mp", name: "dep", pluginRoot: "/market/plugins/dep" },
    ],
  });

  // assert
  const given = { values: [], refused: ["mode", "count"] };
  assert.deepStrictEqual(
    reads.map(({ plugin, options }) => ({ plugin, ...givenOptions(options) })),
    [
      { plugin: "app", ...given },
      { plugin: "dep", ...given },
    ],
  );
  assert.strictEqual(rebuilds.count, 1);
});

test("a producer runs once for dependency preview and installation", async (t) => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "source-preview-"));
    t.after(() => rm(cwd, { recursive: true, force: true }));
    const fixtureRepoDir = path.join(cwd, "plugin");
    const marketplaceRoot = path.join(cwd, "marketplace");
    const source = {
      source: "command",
      command: `echo run >> "${cwd}/runs" && echo "${fixtureRepoDir}"`,
    };
    await seedGitSourceMarketplace({
      cwd,
      marketplaceRoot,
      marketplaceName: "mp",
      pluginName: "app",
      source,
      fixtureRepoDir,
    });
    await writeFile(
      path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "app", version: "1.0.0", dependencies: ["lib"] }),
    );
    const lib = path.join(marketplaceRoot, "lib");
    await mkdir(path.join(lib, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(lib, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "lib", version: "1.0.0" }),
    );
    await mkdir(path.join(lib, "skills", "tool"), { recursive: true });
    await writeFile(
      path.join(lib, "skills", "tool", "SKILL.md"),
      "---\nname: tool\n---\n\nLibrary.\n",
    );
    await writeFile(
      path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { name: "app", source },
          { name: "lib", source: "./lib" },
        ],
      }),
    );
    const { ctx, run } = makeCtx();
    const target = { scope: "project" as const, marketplace: "mp", plugin: "app" };

    // act
    const outcome = await installPlugin({
      ...target,
      ctx,
      run,
      cwd,
      confirmSource: { ...target, confirm: () => Promise.resolve(true) },
    });

    // assert
    assert.strictEqual(outcome.status, "installed");
    const scope = await loadState(locationsFor("project", cwd).extensionRoot);
    assert.deepStrictEqual(Object.keys(scope.marketplaces.mp?.plugins ?? {}).sort(), [
      "app",
      "lib",
    ]);
    assert.strictEqual(await readFile(path.join(cwd, "runs"), "utf8"), "run\n");
  });
});

for (const scope of ["user", "project"] as const) {
  test(`a project install refuses a replacement ${scope} marketplace under lock`, async () => {
    await withHermeticHome(async ({ installPlugin, root }) => {
      // arrange
      const cwd = path.join(root, "project");
      const selected = path.join(cwd, "selected");
      const fixture = { cwd, marketplaceName: "mp", pluginName: "hello" };
      await seedPathMarketplaceWithPlugin({ ...fixture, marketplaceRoot: selected, scope: "user" });
      const { ctx, run } = makeCtx();
      const request: Parameters<typeof installPlugin>[0] = {
        ctx,
        run,
        cwd,
        scope: "project",
        marketplace: "mp",
        plugin: "hello",
        expectedSource: selected,
        onOptionSource() {
          assert.fail("captured the replacement as the owner of the plugin options");
        },
      };
      await seedPathMarketplaceWithPlugin({
        ...fixture,
        marketplaceRoot: path.join(cwd, "other"),
        scope,
      });
      const locations = locationsFor("project", cwd);
      const before = await loadState(locations.extensionRoot);

      // act
      const result = await installPlugin(request);

      // assert
      assert.equal(result.status, "failed");
      assert.match(result.error.message, /does not match that source/);
      assert.deepEqual(await loadState(locations.extensionRoot), before);
      assert.equal(existsSync(locations.baseConfigJsonPath), false);
    });
  });
}
