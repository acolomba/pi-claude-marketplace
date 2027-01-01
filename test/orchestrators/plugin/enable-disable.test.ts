// ENBL behaviors for the setPluginEnabled orchestrator.
//
// Each test exercises an ENBL-{01..04} behavior or an idempotency / CFG-03
// / --local invariant against
// `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts`.
//
// Hermetic harness: each test uses a temp HOME + cwd so state/config files
// are isolated. The orchestrator is exercised end-to-end through its
// production runtime-bound factory.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import { cascadeUnstagePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { createSetPluginEnabled } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts";
import { runInstallLedger } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import {
  createEnableOperation,
  createReinstallOperation,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import {
  loadTargetLayers,
  writeAdoptingConfigEntries,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts";
import { createPluginUpdateOperations } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts";
import { createApplyReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts";
import { planReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts";
import { emptyReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import { isDeclaredEnabled } from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import { loadMergedScopeConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-merge.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { WorkflowTargetOccupiedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  InvalidGitHubBaseUrlError,
  MarketplaceNotFoundError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { notify } from "../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { openNotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { setGitHubBaseUrl } from "../../shared/github-base-url-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";
import { savedKey } from "../scope-state-seeds.ts";

import type { HooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { AgentHookFlags } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts";
import type { McpToolHookFlags } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { PluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type {
  EnableDisableTransaction,
  EnableDisablePluginOptions,
  EnableDisablePluginOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts";
import type { otherScopeWorkflowClaims } from "../../../extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { CloneTransportNote } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

/**
 * The reconcile composition: the factory bound to the real selected-state
 * reader, which is the same reader the extension entry point binds.
 */
const applyReconcile = createApplyReconcile({ loadState });

const REAL_ENABLE_DISABLE_TRANSACTION: EnableDisableTransaction = {
  cascadeUnstagePlugin,
  runInstallLedger,
  loadTargetLayers,
  withLockedStateTransaction,
  writeConfigEntries: writeAdoptingConfigEntries,
};

/**
 * The real transaction with counters on the cascade unstage and the save, so a
 * refusal case can prove that neither ran.
 */
function countingTransaction(): {
  transaction: EnableDisableTransaction;
  calls: { cascadeUnstage: number; save: number };
} {
  const calls = { cascadeUnstage: 0, save: 0 };
  const transaction: EnableDisableTransaction = {
    ...REAL_ENABLE_DISABLE_TRANSACTION,
    async cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd) {
      calls.cascadeUnstage += 1;
      return cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd);
    },
    async withLockedStateTransaction(locations, run) {
      return withLockedStateTransaction(locations, async (tx) => {
        return run({
          state: tx.state,
          save: async () => {
            calls.save += 1;
            await tx.save();
          },
        });
      });
    },
  };
  return { transaction, calls };
}

function transactionFailingAfterHookDrop(cause: Error): EnableDisableTransaction {
  return {
    ...REAL_ENABLE_DISABLE_TRANSACTION,
    async cascadeUnstagePlugin(plugin, marketplace, locations) {
      assert.equal(marketplace, "mp");
      await rm(path.join(locations.hooksDir, plugin), { recursive: true, force: true });
      return {
        ok: false,
        dropped: {
          agents: [],
          commands: [],
          hooks: [plugin],
          mcpServers: [],
          skills: [],
          workflows: [],
        },
        cause,
      };
    },
  };
}

interface NotifyRecord {
  message: string;
  severity?: string;
}

function makeCtx(cwd: string): { ctx: NotificationContext; notifications: NotifyRecord[] } {
  const notifications: NotifyRecord[] = [];
  const ctx = {
    mode: "tui",
    hasUI: true,
    cwd,
    ui: {
      notify(message: string, severity?: string): void {
        notifications.push(severity === undefined ? { message } : { message, severity });
      },
    },
  };
  return { ctx, notifications };
}

const GITHUB_SOURCE_SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

function runWithMcpAdapterLoaded(): NotificationRun {
  return runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "adapter",
    workflowEngineLoaded: false,
  });
}

function createUpdatePlugins() {
  return createPluginUpdateOperations(
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
  ).updatePlugins;
}

function createReinstallPlugin() {
  return createReinstallOperation(
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
  );
}

function setPluginEnabled(
  opts: EnableDisablePluginOptions & { notifications: { mode: "orchestrated" } },
): Promise<EnableDisablePluginOutcome>;
function setPluginEnabled(
  opts: EnableDisablePluginOptions,
): Promise<EnableDisablePluginOutcome | undefined>;
function setPluginEnabled(
  opts: EnableDisablePluginOptions,
): Promise<EnableDisablePluginOutcome | undefined> {
  const operation = createEnableOperation(
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
  );
  return operation(opts);
}

async function populateRuntimeRoute(
  cwd: string,
  runtime: HooksRuntime,
  opts: { command: string; marketplace?: string; plugin?: string; scope?: "project" | "user" },
): Promise<HooksRouting> {
  const marketplace = opts.marketplace ?? "mp";
  const plugin = opts.plugin ?? "foo";
  const scope = opts.scope ?? "user";
  const pluginRoot = path.join(cwd, "runtime-routes", `${scope}-${marketplace}-${plugin}`);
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
    logPrefix: "enable-disable-owner-test",
    marketplace,
    plugin,
    prefix: plugin,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(pluginRoot),
    scope,
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  return hooksRouting;
}

test("enable-disable exposes its required transaction factory", () => {
  assert.strictEqual(typeof createSetPluginEnabled, "function");
});

async function withHermeticHome<T>(
  fn: (env: { cwd: string; home: string }) => Promise<T>,
): Promise<T> {
  return withHermeticEnvironment("enable-disable-", ({ cwd, home }) => fn({ cwd, home }));
}

// Construct a state.json for the user scope where a marketplace `mp` contains
// a plugin `foo` in the requested shape (populated vs. disabled).
async function writeUserState(
  home: string,
  opts: {
    marketplaceName: string;
    pluginName: string;
    disabled: boolean;
    version?: string;
    scope?: "project" | "user";
    cwd?: string;
    // D-63-04: when true, seed an ENABLED hooks-only record
    // (resources.hooks populated, every other axis empty) -- the
    // production shape of a hooks-only installed plugin. Ignored when
    // `disabled: true` (a disabled record always has every axis empty).
    hooksOnly?: boolean;
    // ENBL-07 / D-66-01: seed the persisted `compatibility.unsupported`
    // list, with the availability discriminant derived from its emptiness
    // (the same derivation the list and info fixtures use). Non-empty +
    // `disabled: true` is the disabled PARTIAL shape.
    unsupported?: readonly string[];
    // The plugin's manifest source. Defaults to `./plugins/<pluginName>`.
    pluginSource?: { readonly source: "github"; readonly repo: string; readonly sha: string };
  },
): Promise<{
  statePath: string;
  baseConfigPath: string;
  localConfigPath: string;
  scopeRoot: string;
  mpRoot: string;
}> {
  const scope = opts.scope ?? "user";
  const scopeRoot =
    scope === "user"
      ? path.join(home, ".pi", "agent")
      : locationsFor("project", opts.cwd ?? home).scopeRoot;
  const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
  await mkdir(extRoot, { recursive: true });
  const statePath = path.join(extRoot, "state.json");
  const baseConfigPath = path.join(scopeRoot, "claude-plugins.json");
  const localConfigPath = path.join(scopeRoot, "claude-plugins.local.json");
  let resources: {
    skills: string[];
    prompts: string[];
    agents: string[];
    mcpServers: string[];
    hooks: string[];
    workflows: string[];
  };
  if (opts.disabled) {
    resources = { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] };
  } else if (opts.hooksOnly === true) {
    resources = {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: [],
      hooks: [opts.pluginName],
      workflows: [],
    };
  } else {
    resources = {
      skills: ["s1"],
      prompts: [],
      agents: [],
      mcpServers: [],
      hooks: [],
      workflows: [],
    };
  }

  const unsupported = opts.unsupported ?? [];
  // EDEP-01: the enable cascade reads every record's declared dependencies
  // off its scope's marketplace manifest BEFORE anything else runs
  // (`buildScopeDeclarationDetail`, D-05-07 fail-closed), so a manifest must
  // exist and list the plugin for that read to succeed -- otherwise every
  // enable in this fixture would fail cascade-side with `{unreadable}`
  // regardless of what the test itself is exercising. The plugin's own
  // directory is deliberately NOT created here: a case that needs a
  // genuinely missing clone/source still observes that failure at the
  // install ledger, several steps later than the declaration read.
  const mpRoot = path.join(home, "mp-src", `${scope}-${opts.marketplaceName}`);
  await mkdir(path.join(mpRoot, ".claude-plugin"), { recursive: true });
  const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.stringify({
    name: opts.marketplaceName,
    owner: { name: "fixtures" },
    plugins: [
      {
        name: opts.pluginName,
        source: opts.pluginSource ?? `./plugins/${opts.pluginName}`,
        version: opts.version ?? "1.2.3",
      },
    ],
  });
  await writeFile(manifestPath, catalog, "utf8");
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [opts.marketplaceName]: {
        name: opts.marketplaceName,
        scope,
        source: {
          kind: "path" as const,
          raw: mpRoot,
          logical: mpRoot,
        },
        addedFromCwd: "/tmp",
        marketplaceRoot: mpRoot,
        manifestPath,
        lastSuccessfulManifest: catalog,
        plugins: {
          [opts.pluginName]: {
            version: opts.version ?? "1.2.3",
            resolvedSource: path.join(mpRoot, "plugins", opts.pluginName),
            compatibility: {
              installable: unsupported.length === 0,
              notes: [],
              supported: [],
              unsupported: [...unsupported],
            },
            resources,
            enabled: !opts.disabled,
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
      },
    },
  };
  await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
  return { statePath, baseConfigPath, localConfigPath, scopeRoot, mpRoot };
}

async function readConfig(filePath: string): Promise<unknown> {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

/** Build a rejected promise for defensive unknown-rejection partitions. */
function rejectUnknown(reason: unknown): Promise<never> {
  return new Promise<never>((_resolve, reject) => {
    Reflect.apply(reject, undefined, [reason]);
  });
}

/**
 * The MERGED view of the user scope, which is the only view that proves a
 * config write happened: a local entry's explicit `enabled` wins over the base
 * entry's (LAYER-09), so an `enabled` written into the base config under it
 * changes no effective value even though the file on disk visibly gained it.
 */
async function readMergedUserPluginEntry(
  cwd: string,
  key: string,
): Promise<{ source: "base" | "local"; declaredEnabled: boolean } | undefined> {
  const { merged } = await loadMergedScopeConfig(locationsFor("user", cwd));
  const entry = merged.plugins[key];
  return entry === undefined
    ? undefined
    : { source: entry.source, declaredEnabled: isDeclaredEnabled(entry.entry) };
}

/**
 * Build a REAL on-disk path-source marketplace (manifest + skill-bearing
 * plugin tree) AND a user-scope state.json carrying the KEPT disabled record
 * (ENBL-02 empty-resources marker) pointing at it. This is the fixture the
 * fresh-enable success path needs: the enable branch re-materializes from
 * the cached clone via the install ledger (PI-2 cached read, NFR-5
 * network-free).
 */
async function seedRealDisabledMarketplace(
  home: string,
  opts: {
    marketplaceName: string;
    pluginName: string;
    version: string;
    /**
     * ENBL-07: seed the DISABLED PARTIAL shape. Writes the resolver's
     * convention marker file for the named unsupported kind into the plugin
     * root (`.lsp.json` for `lspServers`) so `resolveStrict` returns the
     * partially-available arm, and seeds the record's availability
     * discriminant to match (`installable: false` + the kind listed in the
     * `unsupported` array). The plugin keeps its skill, so the degraded record
     * still has a supported component to re-materialize.
     */
    unsupportedKind?: "lspServers";
    /**
     * WR-02 / D-98-03: keep the persisted availability discriminant at the
     * FULLY-installable form while the on-disk plugin carries
     * `unsupportedKind`'s marker. That is the stale gate: the record was
     * installable when the user disabled it, the manifest entry has since
     * gained an unsupported kind, and the enable branch derives its ledger
     * gate from the record rather than from the current resolution.
     */
    staleInstallableGate?: boolean;
    /**
     * WARN-01 / D-86-03: write the plugin's only skill with unparseable
     * frontmatter (`name: 'one' two` -- a closed `---` block whose inner
     * YAML throws in `parseFrontmatter`), so the enable branch's ledger
     * degrades it into a synthesized `disable-model-invocation` block and still
     * installs it. Orthogonal to `unsupportedKind`: a DEGRADED component is
     * installed-but-short, a DROPPED one is absent.
     */
    malformedSkill?: boolean;
    /**
     * ENBL-07 / D-97-01: write the marketplace manifest WITHOUT the plugin
     * entry, so the enable path's PI-3 lookup throws before any ledger phase
     * runs. The state record still names the plugin (it was installed against
     * an earlier manifest).
     */
    omitFromManifest?: boolean;
    /**
     * WR-06 / SEV-01: give the plugin an agent so the re-enable's ledger stages
     * one, which is what makes the row declare the `pi-subagents` companion.
     */
    withAgent?: boolean;
    /** Give the plugin a real hooks declaration for hook/cache and rewake cases. */
    hooksJson?: Record<string, unknown>;
    /** Give the plugin real MCP server declarations for companion/cascade cases. */
    mcpServers?: Record<string, unknown>;
    /**
     * WLIF-03: give the plugin a runnable workflow script so an enable
     * materializes one envelope under the host engine's saved directory, which
     * is what a later disable has to take back off disk.
     */
    withWorkflow?: boolean;
    /**
     * DFEN-07: spread `defaultEnabled` onto the plugin's MARKETPLACE ENTRY.
     * The entry is the side that WINS the resolution (`resolveDefaultEnabled`
     * consults it before `plugin.json`), so a fixture that declared the field
     * on the manifest instead could be satisfied by an entry that never
     * carried it. Omitted by default, which resolves to `true`.
     */
    defaultEnabled?: boolean;
    /**
     * Seed the plugin's config declaration into ONE of the scope's two
     * physical files, alongside the marketplace declaration the planner needs
     * to see. Naming the file is the point: which file a declaration lives in
     * is what selects the write target of every verb that authors enablement.
     * Omitted by default, leaving both files absent.
     */
    configSeed?: { file: "base" | "local"; entry: Record<string, unknown> };
  },
): Promise<{
  statePath: string;
  baseConfigPath: string;
  localConfigPath: string;
  mpRoot: string;
  manifestPath: string;
}> {
  const scopeRoot = path.join(home, ".pi", "agent");
  const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
  await mkdir(extRoot, { recursive: true });

  // Marketplace clone on disk.
  const mpRoot = path.join(home, "mp-src");
  await mkdir(path.join(mpRoot, ".claude-plugin"), { recursive: true });
  const pluginRoot = path.join(mpRoot, "plugins", opts.pluginName);
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: opts.pluginName, version: opts.version }),
  );
  const skillDir = path.join(pluginRoot, "skills", "s1");
  await mkdir(skillDir, { recursive: true });
  await writeFile(
    path.join(skillDir, "SKILL.md"),
    opts.malformedSkill === true
      ? "---\nname: 'one' two\n---\n\nBody.\n"
      : "---\nname: s1\n---\n\nBody.\n",
  );
  if (opts.unsupportedKind === "lspServers") {
    // The resolver's `lspServers` convention probe: a `.lsp.json` at the
    // plugin root makes the entry resolve `partially-available`.
    await writeFile(path.join(pluginRoot, ".lsp.json"), JSON.stringify({ servers: {} }));
  }

  if (opts.withAgent === true) {
    const agentsDir = path.join(pluginRoot, "agents");
    await mkdir(agentsDir, { recursive: true });
    await writeFile(
      path.join(agentsDir, "helper.md"),
      "---\nname: helper\ntools: Read,Grep\n---\n\nBody.\n",
    );
  }

  if (opts.hooksJson !== undefined) {
    const hooksDir = path.join(pluginRoot, "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(path.join(hooksDir, "hooks.json"), JSON.stringify(opts.hooksJson));
  }

  if (opts.mcpServers !== undefined) {
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: opts.mcpServers }),
    );
  }

  if (opts.withWorkflow === true) {
    // A NAMED meta export -- a default-export body classifies as skipped and
    // stages nothing, so a case built on it would pass having removed nothing.
    await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "workflows", "greet.js"),
      'export const meta = { name: "greet", description: "greets" };\n',
    );
  }

  const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.stringify({
    name: opts.marketplaceName,
    owner: { name: "fixtures" },
    plugins:
      opts.omitFromManifest === true
        ? []
        : [
            {
              name: opts.pluginName,
              source: `./plugins/${opts.pluginName}`,
              version: opts.version,
              ...(opts.defaultEnabled !== undefined && { defaultEnabled: opts.defaultEnabled }),
            },
          ],
  });
  await writeFile(manifestPath, catalog);

  if (opts.configSeed !== undefined) {
    await writeFile(
      path.join(
        scopeRoot,
        opts.configSeed.file === "local" ? "claude-plugins.local.json" : "claude-plugins.json",
      ),
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { [opts.marketplaceName]: { source: mpRoot } },
        plugins: { [`${opts.pluginName}@${opts.marketplaceName}`]: opts.configSeed.entry },
      }),
      "utf8",
    );
  }

  // State: the KEPT disabled record -- the pinned version + explicit
  // enabled: false. `installable` mirrors the seeded availability axis, which
  // is orthogonal to the disabled marker (ENBL-05). The empty `resources`
  // arrays below are this fixture's CHOICE of the simplest legal inventory, NOT
  // a property of disabled records: ENBL-18 preserves whatever inventory the
  // install wrote, so a production disabled record usually carries a populated
  // one.
  const compatibility =
    opts.unsupportedKind === undefined || opts.staleInstallableGate === true
      ? { installable: true, notes: [], supported: [], unsupported: [] }
      : {
          installable: false,
          notes: [`contains ${opts.unsupportedKind}`],
          supported: ["skills"],
          unsupported: [opts.unsupportedKind],
        };
  const statePath = path.join(extRoot, "state.json");
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [opts.marketplaceName]: {
        name: opts.marketplaceName,
        scope: "user",
        source: { kind: "path" as const, raw: mpRoot, logical: mpRoot },
        addedFromCwd: home,
        marketplaceRoot: mpRoot,
        manifestPath,
        lastSuccessfulManifest: catalog,
        plugins: {
          [opts.pluginName]: {
            version: opts.version,
            resolvedSource: pluginRoot,
            compatibility,
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
              workflows: [],
            },
            enabled: false,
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
      },
    },
  };
  await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
  return {
    statePath,
    baseConfigPath: path.join(scopeRoot, "claude-plugins.json"),
    localConfigPath: path.join(scopeRoot, "claude-plugins.local.json"),
    mpRoot,
    manifestPath,
  };
}

// ──────────────────────────────────────────────────────────────────────────
// ENBL-01: config write-back (base + --local)
// ──────────────────────────────────────────────────────────────────────────

test("ENBL-01: disable writes enabled:false to claude-plugins.json (base)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    const cfg = await readConfig(baseConfigPath);
    const plugins = (cfg as { plugins?: Record<string, { enabled?: boolean }> }).plugins ?? {};
    // assert
    assert.equal(plugins["foo@mp"]?.enabled, false, "config entry should carry enabled:false");
  });
});

test("ENBL-01: enable --local writes enabled:true to claude-plugins.local.json (base unchanged)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // Reset state to populated (so disable is a fresh transition).
    // arrange
    const { baseConfigPath, localConfigPath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });

    // Verify base does NOT exist at start.
    const baseExistsPre = await fileExists(baseConfigPath);
    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      local: true,
    });

    // Base config should still not exist.
    const baseExistsPost = await fileExists(baseConfigPath);
    // assert
    assert.equal(baseExistsPost, baseExistsPre, "base config mtime/existence must be unchanged");

    // Local config should exist with enabled:false.
    const cfg = await readConfig(localConfigPath);
    const plugins = (cfg as { plugins?: Record<string, { enabled?: boolean }> }).plugins ?? {};
    assert.equal(plugins["foo@mp"]?.enabled, false, "--local config should carry enabled:false");
  });
});

test("ENBL-01: enable with --local of a plugin the local layer declares writes the local layer and moves the merged view", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const baseConfigPath = path.join(scopeRoot, "claude-plugins.json");
    const localConfigPath = path.join(scopeRoot, "claude-plugins.local.json");
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    // The declaration lives ONLY in the local config, matching the disabled
    // record. The base config does not exist.
    await writeFile(
      localConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: path.join(home, "mp-src") } },
        plugins: { "foo@mp": { enabled: false } },
      }),
      "utf8",
    );

    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // The flip landed in the local layer, as the whole entry -- an added or
    // removed key fails here rather than passing on a loose field probe.
    const localCfg = (await readConfig(localConfigPath)) as {
      plugins?: Record<string, unknown>;
    };
    // assert
    assert.deepEqual(localCfg.plugins?.["foo@mp"], { enabled: true });
    // The base layer was not touched. It did not exist and still does not.
    assert.equal(await fileExists(baseConfigPath), false, "base config must stay absent");

    // A flip written to the base layer would leave the merged view reading
    // `enabled: false` from the local entry, whose explicit value wins, so a
    // physical-file check alone cannot tell that write from a correct one.
    assert.deepEqual(await readMergedUserPluginEntry(cwd, "foo@mp"), {
      source: "local",
      declaredEnabled: true,
    });

    const state = JSON.parse(
      await readFile(path.join(scopeRoot, "pi-claude-marketplace", "state.json"), "utf8"),
    ) as {
      marketplaces: Record<string, { plugins: Record<string, { enabled: boolean }> }>;
    };
    assert.equal(state.marketplaces["mp"]?.plugins["foo"]?.enabled, true);
  });
});

test("WB-01: a flagless enable of a plugin the base layer declares writes the base layer, local absent", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const baseConfigPath = path.join(scopeRoot, "claude-plugins.json");
    const localConfigPath = path.join(scopeRoot, "claude-plugins.local.json");
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    // The mirror of the local-layer case above: the flag names the base
    // layer, which declares the plugin. An inverted selector would pass the
    // local-layer case and fail here.
    await writeFile(
      baseConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: path.join(home, "mp-src") } },
        plugins: { "foo@mp": { enabled: false } },
      }),
      "utf8",
    );

    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    const baseCfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    // assert
    assert.deepEqual(baseCfg.plugins?.["foo@mp"], { enabled: true });
    assert.equal(await fileExists(localConfigPath), false, "local config must stay absent");
    assert.deepEqual(await readMergedUserPluginEntry(cwd, "foo@mp"), {
      source: "base",
      declaredEnabled: true,
    });
  });
});

test("LAYER-04: enable with --local of a plugin both layers declare writes only the local layer", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const baseConfigPath = path.join(scopeRoot, "claude-plugins.json");
    const localConfigPath = path.join(scopeRoot, "claude-plugins.local.json");
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const baseBytes = JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: path.join(home, "mp-src") } },
      plugins: { "foo@mp": { enabled: false } },
    });
    await writeFile(baseConfigPath, baseBytes, "utf8");
    await declareFooIn(localConfigPath, path.join(home, "mp-src"), {});

    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // A per-machine override over a declaration in the base layer is the
    // purpose of the local layer, so `--local` writes the local layer and leaves
    // the base declaration as it was.
    const localCfg = (await readConfig(localConfigPath)) as { plugins?: Record<string, unknown> };
    // assert
    assert.deepEqual(localCfg.plugins?.["foo@mp"], { enabled: true });
    // The base declaration keeps its pre-call value, byte for byte.
    assert.equal(await readFile(baseConfigPath, "utf8"), baseBytes);
    // And the local `enabled` now wins over it (LAYER-09).
    assert.deepEqual(await readMergedUserPluginEntry(cwd, "foo@mp"), {
      source: "local",
      declaredEnabled: true,
    });
  });
});

test("CFG-03: an invalid local layer aborts a flagless enable and changes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const baseConfigPath = path.join(scopeRoot, "claude-plugins.json");
    const localConfigPath = path.join(scopeRoot, "claude-plugins.local.json");
    const statePath = path.join(scopeRoot, "pi-claude-marketplace", "state.json");
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const baseBytes = JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: path.join(home, "mp-src") } },
      plugins: { "foo@mp": { enabled: false } },
    });
    await writeFile(baseConfigPath, baseBytes, "utf8");
    // The local layer cannot be read (a truncated mid-save write; an EACCES or
    // a schema violation arrive through the same `invalid` arm), so whether it
    // declares `foo@mp` is unknowable. A flagless enable must refuse a plugin
    // only that layer declares, so it stops instead of reading the layer as
    // empty.
    await writeFile(localConfigPath, '{"plugins": {"foo@mp": {"enabled": fal', "utf8");
    const statePre = await readFile(statePath, "utf8");
    const mtimePre = (await stat(statePath)).mtimeMs;

    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(failed\) \{invalid manifest\}/);
    // The row names the file that could not be read -- the one the user has to
    // repair -- not the file the write would have landed in.
    assert.match(
      notifications[0]!.message,
      /claude-plugins\.local\.json/,
      "the abort must name the unreadable local config",
    );
    assert.ok(
      !notifications[0]!.message.includes(localConfigPath),
      "absolute path must not be leaked (T-54-02-02)",
    );

    // Nothing was written anywhere: the base config keeps its bytes and the
    // no-save abort discipline holds for state.json.
    assert.equal(await readFile(baseConfigPath, "utf8"), baseBytes);
    assert.equal(await readFile(statePath, "utf8"), statePre);
    assert.equal((await stat(statePath)).mtimeMs, mtimePre);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// LAYER-04: a named enable or disable acts on the layer its flag names
// ──────────────────────────────────────────────────────────────────────────

/** Declare `foo@mp` and its marketplace in one layer config of the user scope. */
async function declareFooIn(file: string, mpRoot: string, entry: object): Promise<void> {
  await writeFile(
    file,
    JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": entry },
    }),
    "utf8",
  );
}

/** The bytes of a file, or `undefined` when it does not exist. */
async function bytesOrAbsent(file: string): Promise<string | undefined> {
  return (await fileExists(file)) ? readFile(file, "utf8") : undefined;
}

/** The bytes of both layer configs and of state.json, to prove a refusal changed nothing. */
async function scopeBytes(paths: {
  readonly baseConfigPath: string;
  readonly localConfigPath: string;
  readonly statePath: string;
}): Promise<Record<"base" | "local" | "state", string | undefined>> {
  return {
    base: await bytesOrAbsent(paths.baseConfigPath),
    local: await bytesOrAbsent(paths.localConfigPath),
    state: await bytesOrAbsent(paths.statePath),
  };
}

const IN_LOCAL_LAYER_ONLY_ROW = [
  "  ⊘ foo (failed) {plugin in local layer only}",
  "    cause: The plugin foo@mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
];

const IN_BASE_LAYER_ONLY_ROW = [
  "  ⊘ foo (failed) {plugin in base layer only}",
  "    cause: The plugin foo@mp is declared only in the base config (claude-plugins.json). Run the command again without --local.",
];

for (const { verb, enable, local, layer, row, seed } of [
  {
    verb: "enable",
    enable: true,
    local: false,
    layer: "the local layer",
    row: IN_LOCAL_LAYER_ONLY_ROW,
    seed: async (home: string) => {
      const paths = await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      });
      await declareFooIn(paths.localConfigPath, paths.mpRoot, { enabled: false });
      return paths;
    },
  },
  {
    verb: "enable",
    enable: true,
    local: true,
    layer: "the base layer",
    row: IN_BASE_LAYER_ONLY_ROW,
    seed: async (home: string) => {
      const paths = await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      });
      await declareFooIn(paths.baseConfigPath, paths.mpRoot, { enabled: false });
      return paths;
    },
  },
  {
    verb: "disable",
    enable: false,
    local: false,
    layer: "the local layer",
    row: IN_LOCAL_LAYER_ONLY_ROW,
    seed: async (home: string) => {
      const paths = await writeUserState(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        disabled: false,
      });
      await declareFooIn(paths.localConfigPath, paths.mpRoot, {});
      return paths;
    },
  },
  {
    verb: "disable",
    enable: false,
    local: true,
    layer: "the base layer",
    row: IN_BASE_LAYER_ONLY_ROW,
    seed: async (home: string) => {
      const paths = await writeUserState(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        disabled: false,
      });
      await declareFooIn(paths.baseConfigPath, paths.mpRoot, {});
      return paths;
    },
  },
]) {
  test(`LAYER-04: ${verb} with local ${local} of a plugin only ${layer} declares is refused and changes nothing`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const paths = await seed(home);
      const bytesBefore = await scopeBytes(paths);
      const { transaction, calls } = countingTransaction();
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
        local,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["A plugin operation has failed.", "", "● mp [user]", ...row].join("\n"),
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(calls, { cascadeUnstage: 0, save: 0 });
      assert.deepStrictEqual(await scopeBytes(paths), bytesBefore);
    });
  });
}

test("LAYER-04: an idempotent enable of a plugin only the local layer declares is refused", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const paths = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    await declareFooIn(paths.localConfigPath, paths.mpRoot, {});
    const bytesBefore = await scopeBytes(paths);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          ...IN_LOCAL_LAYER_ONLY_ROW,
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await scopeBytes(paths), bytesBefore);
  });
});

test("WR-09: an orchestrated enable of a plugin only the local layer declares is not refused", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const paths = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await declareFooIn(paths.localConfigPath, paths.mpRoot, { enabled: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, { status: "enabled", name: "foo", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
  });
});

// LAYER-04 / D-MF-03: a flagless enable or disable whose plugin the local
// layer pins to the opposite value is refused, because the local value wins
// the field merge at the next load.

const DISABLED_IN_LOCAL_ROW = [
  "  ⊘ foo (failed) {disabled in local layer}",
  "    cause: Run the command again with --local to enable it.",
];

const ENABLED_IN_LOCAL_ROW = [
  "  ⊘ foo (failed) {enabled in local layer}",
  "    cause: Run the command again with --local to disable it.",
];

/** Seed `foo@mp` in user state, declared in the base layer and with `localEntry` in the local layer. */
async function seedBothLayers(
  home: string,
  record: { readonly disabled: boolean },
  localEntry: object,
): Promise<{
  readonly baseConfigPath: string;
  readonly localConfigPath: string;
  readonly statePath: string;
}> {
  const paths = record.disabled
    ? await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      })
    : await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
  await declareFooIn(paths.baseConfigPath, paths.mpRoot, {});
  await declareFooIn(paths.localConfigPath, paths.mpRoot, localEntry);
  return paths;
}

for (const { title, enable, disabled, localEntry, row } of [
  {
    title: "an enable of a plugin the local layer disables",
    enable: true,
    disabled: true,
    localEntry: { enabled: false },
    row: DISABLED_IN_LOCAL_ROW,
  },
  {
    title: "a disable of a plugin the local layer enables",
    enable: false,
    disabled: false,
    localEntry: { enabled: true },
    row: ENABLED_IN_LOCAL_ROW,
  },
  {
    title: "an enable the record already matches, of a plugin the local layer disables,",
    enable: true,
    disabled: false,
    localEntry: { enabled: false },
    row: DISABLED_IN_LOCAL_ROW,
  },
]) {
  test(`LAYER-04: without --local, ${title} is refused and changes nothing`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const paths = await seedBothLayers(home, { disabled }, localEntry);
      const bytesBefore = await scopeBytes(paths);
      const { transaction, calls } = countingTransaction();
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["A plugin operation has failed.", "", "● mp [user]", ...row].join("\n"),
          severity: "error",
        },
      ]);
      assert.deepStrictEqual(calls, { cascadeUnstage: 0, save: 0 });
      assert.deepStrictEqual(await scopeBytes(paths), bytesBefore);
    });
  });
}

test("LAYER-04: a flagless enable is not refused by a local entry that sets no enabled value", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const paths = await seedBothLayers(home, { disabled: true }, {});
    const localBefore = await readFile(paths.localConfigPath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    const base = (await readConfig(paths.baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepStrictEqual(
      {
        notifications,
        baseEntry: base.plugins?.["foo@mp"],
        local: await readFile(paths.localConfigPath, "utf8"),
        merged: await readMergedUserPluginEntry(cwd, "foo@mp"),
      },
      {
        notifications: [
          { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
        ],
        baseEntry: { enabled: true },
        local: localBefore,
        merged: { source: "local", declaredEnabled: true },
      },
    );
  });
});

test("WR-09: an orchestrated enable of a plugin the local layer disables is not refused", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedBothLayers(home, { disabled: true }, { enabled: false });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, { status: "enabled", name: "foo", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
  });
});

test("LAYER-04: enable with --local of a plugin no layer declares writes the local layer", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, localConfigPath, mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    assert.deepStrictEqual(await readConfig(localConfigPath), {
      schemaVersion: 1,
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: true } },
    });
    assert.equal(await fileExists(baseConfigPath), false);
  });
});

test("LAYER-06: enable with --local of a plugin no layer declares under a marketplace only the base layer declares writes the marketplace and the flag into the local layer", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, localConfigPath, mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const baseBytes = JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: mpRoot, autoupdate: true } },
    });
    await writeFile(baseConfigPath, baseBytes, "utf8");
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    assert.deepStrictEqual(
      {
        base: await readFile(baseConfigPath, "utf8"),
        local: await readConfig(localConfigPath),
      },
      {
        base: baseBytes,
        local: {
          schemaVersion: 1,
          marketplaces: { mp: { source: mpRoot } },
          plugins: { "foo@mp": { enabled: true } },
        },
      },
    );
  });
});

test("LAYER-04: a plugin that is not installed reports not installed whatever layer declares it", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const paths = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "other-plugin",
      disabled: false,
    });
    await declareFooIn(paths.localConfigPath, paths.mpRoot, {});
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo (skipped) {not installed}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("CFG-03: an invalid base layer aborts an enable with --local and changes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const paths = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeFile(paths.baseConfigPath, "{", "utf8");
    const bytesBefore = await scopeBytes(paths);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo (failed) {invalid manifest}",
          '    cause: Config file "claude-plugins.json" failed schema validation.',
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await scopeBytes(paths), bytesBefore);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// FIX-03: no base declaration under a marketplace only the local config declares
// ──────────────────────────────────────────────────────────────────────────

/** Declare marketplace `mp` in the local config only, and return the bytes written. */
async function writeLocalOnlyMarketplace(localConfigPath: string, mpRoot: string): Promise<string> {
  const localBytes = JSON.stringify({ schemaVersion: 1, marketplaces: { mp: { source: mpRoot } } });
  await writeFile(localConfigPath, localBytes, "utf8");
  return localBytes;
}

for (const { verb, enable, seed } of [
  {
    verb: "enable",
    enable: true,
    seed: (home: string) =>
      seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      }),
  },
  {
    verb: "disable",
    enable: false,
    seed: (home: string) =>
      writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false }),
  },
]) {
  test(`FIX-03: a flagless ${verb} under a marketplace only the local config declares is refused and writes nothing`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { statePath, baseConfigPath, localConfigPath, mpRoot } = await seed(home);
      const localBytes = await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
      const stateBytes = await readFile(statePath, "utf8");
      const mtimeBefore = (await stat(statePath)).mtimeMs;
      const { transaction, calls } = countingTransaction();
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
      });

      // assert
      assert.deepEqual(notifications, [
        {
          message: [
            "A plugin operation has failed.",
            "",
            "● mp [user]",
            "  ⊘ foo (failed) {marketplace in local layer only}",
            "    cause: The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
          ].join("\n"),
          severity: "error",
        },
      ]);
      assert.deepEqual(calls, { cascadeUnstage: 0, save: 0 });
      assert.equal(await readFile(statePath, "utf8"), stateBytes);
      assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
      assert.equal(await fileExists(baseConfigPath), false);
      assert.equal(await readFile(localConfigPath, "utf8"), localBytes);
    });
  });
}

/** LAYER-06: record `mp` with a source of a kind this version does not know, and no `raw`. */
async function forgetRecordedSource(statePath: string): Promise<void> {
  const state = JSON.parse(await readFile(statePath, "utf8")) as {
    marketplaces: { mp: { source: unknown } };
  };
  state.marketplaces.mp.source = { kind: "unknown", reason: "a future source kind" };
  await writeFile(statePath, JSON.stringify(state), "utf8");
}

for (const { verb, enable, seed } of [
  {
    verb: "enable",
    enable: true,
    seed: (home: string) =>
      seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      }),
  },
  {
    verb: "disable",
    enable: false,
    seed: (home: string) =>
      writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false }),
  },
]) {
  test(`LAYER-06: ${verb} is refused and writes nothing when no source can declare the marketplace in the target layer`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { statePath, baseConfigPath, localConfigPath } = await seed(home);
      await forgetRecordedSource(statePath);
      const stateBytes = await readFile(statePath, "utf8");
      const { transaction, calls } = countingTransaction();
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
      });

      // assert
      assert.deepEqual(notifications, [
        {
          message: [
            "A plugin operation has failed.",
            "",
            "● mp [user]",
            "  ⊘ foo (failed) {unsupported source}",
            "    cause: The scope records the marketplace mp with no source that the base config (claude-plugins.json) can declare. Declare the marketplace in the base config, then run the command again.",
          ].join("\n"),
          severity: "error",
        },
      ]);
      assert.deepEqual(calls, { cascadeUnstage: 0, save: 0 });
      assert.equal(await readFile(statePath, "utf8"), stateBytes);
      assert.equal(await fileExists(baseConfigPath), false);
      assert.equal(await fileExists(localConfigPath), false);
    });
  });
}

test("FIX-03: enable --local under a marketplace only the local config declares writes the local entry", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, localConfigPath, mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    assert.deepEqual(await readConfig(localConfigPath), {
      schemaVersion: 1,
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: true } },
    });
    assert.equal(await fileExists(baseConfigPath), false);
  });
});

test("FIX-03: an orchestrated enable under a marketplace only the local config declares is not refused", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { localConfigPath, mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepEqual(outcome, { status: "enabled", name: "foo", version: "1.2.3" });
    assert.deepEqual(notifications, []);
  });
});

test("FIX-03: a plugin that is not installed under a local-only marketplace reports not installed", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { localConfigPath, mpRoot } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "other-plugin",
      disabled: false,
    });
    await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo (skipped) {not installed}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

for (const { verb, enable, disabled } of [
  { verb: "enable", enable: true, disabled: false },
  { verb: "disable", enable: false, disabled: true },
]) {
  test(`FIX-03: an idempotent ${verb} under a marketplace only the local config declares is skipped and writes nothing`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { statePath, baseConfigPath, localConfigPath, mpRoot } = await writeUserState(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        disabled,
      });
      const localBytes = await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
      const stateBytes = await readFile(statePath, "utf8");
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabled({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
      });

      // assert
      assert.deepEqual(notifications, [
        { message: ["● mp [user]", `  ⊘ foo (skipped) {already ${verb}d}`].join("\n") },
      ]);
      assert.equal(await readFile(statePath, "utf8"), stateBytes);
      assert.equal(await fileExists(baseConfigPath), false);
      assert.equal(await readFile(localConfigPath, "utf8"), localBytes);
    });
  });
}

test("FIX-03: an idempotent enable that would rewrite the base flag under a local-only marketplace is refused", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath, localConfigPath, mpRoot } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    await writeLocalOnlyMarketplace(localConfigPath, mpRoot);
    const baseBytes = JSON.stringify({
      schemaVersion: 1,
      plugins: { "foo@mp": { enabled: false } },
    });
    await writeFile(baseConfigPath, baseBytes, "utf8");
    const stateBytes = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo (failed) {marketplace in local layer only}",
          "    cause: The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.equal(await readFile(statePath, "utf8"), stateBytes);
    assert.equal(await readFile(baseConfigPath, "utf8"), baseBytes);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// ENBL-02 / ENBL-18: disable preserves the version pin AND the inventory
// ──────────────────────────────────────────────────────────────────────────

test("ENBL-02 / ENBL-18: disable preserves the version pin and the record's resource inventory", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
      version: "9.9.9",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // UAT-03: catalog
    // `disable-fresh` byte form -- bare marketplace header + the closed-set
    // `(disabled)` row (same glyph + token as the disabled-inventory row,
    // version slot kept) + the `/reload` trailer. RLD-05 / D-07: the trailer
    // fires via the fresh `(disabled)` row's `needsReload: true` stamp (RLD-02
    // OR-reduce), not a cascade kind (the row's artifacts were unstaged --
    // SNM-33).
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "fresh disable routes to info severity");
    assert.equal(
      notifications[0]!.message,
      ["● mp [user]", "  ◍ foo v9.9.9 (disabled)", "", "/reload to pick up changes"].join("\n"),
    );

    const raw = await readFile(statePath, "utf8");
    const state = JSON.parse(raw) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            {
              version: string;
              resources: {
                skills: string[];
                prompts: string[];
                agents: string[];
                mcpServers: string[];
                hooks: string[];
                workflows: string[];
              };
              compatibility: { installable: boolean };
              installedAt: string;
              enabled: boolean;
            }
          >;
        }
      >;
    };
    const rec = state.marketplaces.mp!.plugins.foo!;
    assert.equal(rec.version, "9.9.9", "version pin preserved");
    assert.equal(rec.compatibility.installable, true, "installable flag preserved");
    assert.equal(rec.installedAt, "2026-01-01T00:00:00.000Z", "installedAt preserved");
    // ENBL-18 / D-100-10: the whole `resources` block is deep-equal to the
    // seeded record, element order included. The record describes what was
    // INSTALLED, not what is currently on disk, so disabling changes `enabled`
    // and `updatedAt` and nothing else.
    assert.deepEqual(
      rec.resources,
      { skills: ["s1"], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      "ENBL-18: disable retains the record's inventory verbatim",
    );
    // ENBL-02: the explicit disabled marker must be written -- without this
    // assertion, a regression dropping `enabled = false` in runDisableBranch
    // would pass while isRecordedButDisabled silently breaks.
    assert.equal(rec.enabled, false, "enabled field must be false after disable");
  });
});

// ENBL-13 / ENBL-18 / D-100-04: artifact removal stays symmetric across all
// six kinds -- cascadeUnstagePlugin still unstages hooks via removeHookConfig,
// so hooks.json is gone from disk. What the record keeps is the DESCRIPTION of
// what was installed, not the artifact: `resources.hooks` survives the disable
// so `info` can still report the plugin's contents while it is disabled, and
// even after its marketplace manifest entry disappears. The read-side disabled
// predicate never consulted the arrays (state-io.ts), so nothing misclassifies.
test("ENBL-13 / ENBL-18: disable of a hooks-only plugin removes hooks.json but retains resources.hooks", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, scopeRoot } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
      version: "9.9.9",
      hooksOnly: true,
    });
    // Materialize the hooks artifact the record names, so the disk-side half
    // of ENBL-13 is a real removal rather than an ENOENT-tolerant no-op.
    const hooksJsonPath = path.join(
      scopeRoot,
      "pi-claude-marketplace",
      "hooks",
      "foo",
      "hooks.json",
    );
    await mkdir(path.dirname(hooksJsonPath), { recursive: true });
    await writeFile(
      hooksJsonPath,
      JSON.stringify({ PreToolUse: [{ hooks: [{ type: "command", command: "echo hi" }] }] }),
      "utf8",
    );
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // Same catalog disable-fresh byte form as ENBL-02 above; the disable
    // path does not branch on which resources axis was populated.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "fresh disable routes to info severity");
    assert.equal(
      notifications[0]!.message,
      ["● mp [user]", "  ◍ foo v9.9.9 (disabled)", "", "/reload to pick up changes"].join("\n"),
    );

    const raw = await readFile(statePath, "utf8");
    const state = JSON.parse(raw) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            {
              version: string;
              resources: {
                skills: string[];
                prompts: string[];
                agents: string[];
                mcpServers: string[];
                hooks: string[];
                workflows: string[];
              };
              compatibility: { installable: boolean };
            }
          >;
        }
      >;
    };
    const rec = state.marketplaces.mp!.plugins.foo!;
    assert.deepEqual(
      rec.resources,
      { skills: [], prompts: [], agents: [], mcpServers: [], hooks: ["foo"], workflows: [] },
      "ENBL-18: the hooks-only inventory survives the disable verbatim",
    );
    // ENBL-13 / D-100-04: the artifact itself is gone.
    await assert.rejects(
      () => stat(hooksJsonPath),
      /ENOENT/,
      "ENBL-13: disable still unstages hooks.json from disk",
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// CR-01 / ENBL-01 / ENBL-03: fresh enable success (end-to-end, real clone)
// ──────────────────────────────────────────────────────────────────────────

test("offers options for the resolved scope after the enable reports success", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);
    const offered: string[] = [];

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      onEnabled: (scope) => {
        offered.push(`${scope} after ${notifications.length} report`);
      },
    });

    // assert
    assert.deepStrictEqual(offered, ["user after 1 report"]);
  });
});

test("CR-01: fresh enable succeeds end-to-end against a real on-disk marketplace (single lock, catalog enable-fresh byte form, state re-populated)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // Exactly one notify, info severity, catalog `enable-fresh` byte form:
    // BARE marketplace header (UAT-04: no `(added)` token -- that header
    // belongs to `marketplace add`) + `(installed)` row + `/reload` trailer.
    // A nested withStateGuard would instead produce a `(failed)` row with a
    // StateLockHeldError cause (the CR-01 regression this test pins).
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "fresh enable routes to info severity");
    assert.equal(
      notifications[0]!.message,
      [
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );

    // State: the ledger's mutation must be what got SAVED (no outer
    // stale-snapshot clobber) -- resources.skills re-populated, version pin
    // + installedAt preserved (ENBL-02), record no longer disabled.
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            {
              version: string;
              installedAt: string;
              resources: { skills: string[] };
            }
          >;
        }
      >;
    };
    const rec = state.marketplaces["acme-plugins"]!.plugins["foo-plugin"]!;
    assert.ok(
      rec.resources.skills.length > 0,
      "resources.skills must be non-empty after a fresh enable (state/disk drift otherwise)",
    );
    assert.equal(rec.version, "1.2.3", "ENBL-02 version pin preserved across re-materialization");
    assert.equal(
      rec.installedAt,
      "2026-01-01T00:00:00.000Z",
      "installedAt preserved on re-materialization (record was disabled, never uninstalled)",
    );

    // Config write-back: enabled:true recorded (ENBL-01).
    const cfg = await readConfig(baseConfigPath);
    const plugins = (cfg as { plugins?: Record<string, { enabled?: boolean }> }).plugins ?? {};
    assert.equal(
      plugins["foo-plugin@acme-plugins"]?.enabled,
      true,
      "config entry should carry enabled:true",
    );
  });
});

test("publishes a freshly enabled hook only to the supplied runtime after durable save", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, statePath } = await seedRealDisabledMarketplace(home, {
      configSeed: { file: "base", entry: { enabled: false } },
      hooksJson: {
        PreToolUse: [{ hooks: [{ command: "echo enabled", type: "command" }], matcher: "" }],
      },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const ownerRuntime = createHooksRuntime();
    const peerRuntime = createHooksRuntime();
    const setPluginEnabledForOwner = createEnableOperation(
      createHooksRouting(ownerRuntime, { readHooksJson }),
    );
    const configBefore = await readFile(baseConfigPath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, { name: "foo", status: "enabled", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
    assert.equal(
      (await loadState(locationsFor("user", cwd).extensionRoot)).marketplaces.mp?.plugins.foo
        ?.enabled,
      true,
    );
    assert.notEqual(await readFile(statePath, "utf8"), "");
    assert.strictEqual(await readFile(baseConfigPath, "utf8"), configBefore);
    assert.deepStrictEqual(
      ownerRuntime.getRoutingBucket("PreToolUse").map((entry) => ({
        command: entry.handlerDecl.command,
        marketplace: entry.marketplace,
        pluginId: entry.pluginId,
        scope: entry.scope,
      })),
      [{ command: "echo enabled", marketplace: "mp", pluginId: "foo", scope: "user" }],
    );
    assert.deepStrictEqual(peerRuntime.getRoutingBucket("PreToolUse"), []);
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
  test(`D-PG10-10 / D-PO1-03: an enable gives its plugin's routing entries ${label}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { mpRoot } = await seedRealDisabledMarketplace(home, {
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo enabled", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      });
      await writeFile(
        path.join(mpRoot, "plugins", "foo", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "foo", version: "1.2.3", userConfig: SAVED_OPTION_SCHEMA }),
      );
      await writeFile(
        locationsFor("user", cwd).baseConfigJsonPath,
        JSON.stringify({
          pluginConfigs: { [savedKey("foo@mp", mpRoot)]: { options: savedOptions } },
        }),
      );
      const runtime = createHooksRuntime();
      const { ctx } = makeCtx(cwd);

      // act
      await createEnableOperation(createHooksRouting(runtime, { readHooksJson }))({
        ctx,
        cwd,
        enable: true,
        marketplace: "mp",
        run: runWithNothingLoaded(),
        plugin: "foo",
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(
        runtime.getRoutingBucket("PreToolUse").map((entry) => givenOptions(entry.options)),
        [expected],
      );
    });
  });
}

test("D-PG10-10: an enable gives its plugin's routing entries the options of the resolution it enabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      hooksJson: {
        PreToolUse: [{ hooks: [{ command: "echo enabled", type: "command" }], matcher: "" }],
      },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const userConfig = {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    } as const;
    await writeFile(
      path.join(mpRoot, "plugins", "foo", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "tools", version: "1.2.3", userConfig }),
    );
    const runtime = createHooksRuntime();
    const { ctx } = makeCtx(cwd);

    // act
    await createEnableOperation(createHooksRouting(runtime, { readHooksJson }))({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      Array.from(runtime.parsedConfigEntries().values(), ({ prefix, installedAt }) => ({
        prefix,
        installedAt,
      })),
      [{ prefix: "tools", installedAt: "2026-01-01T00:00:00.000Z" }],
    );
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.options),
      [resolveOptions(userConfig)],
    );
  });
});

test("D-PO2-01: an enable writes the value that is saved at that moment into its plugin's agent", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      withAgent: true,
    });
    const pluginRoot = path.join(mpRoot, "plugins", "foo");
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "tools", version: "1.2.3", userConfig: SAVED_OPTION_SCHEMA }),
    );
    await writeFile(
      path.join(pluginRoot, "agents", "helper.md"),
      "---\nname: helper\ndescription: Helps\n---\nMode ${user_config.mode}.\n",
    );
    const locations = locationsFor("user", cwd);
    await writeFile(
      locations.baseConfigJsonPath,
      JSON.stringify({
        pluginConfigs: { [savedKey("foo@mp", mpRoot)]: { options: { mode: "slow" } } },
      }),
    );
    const { ctx } = makeCtx(cwd);

    // act
    await createEnableOperation(createHooksRouting(createHooksRuntime(), { readHooksJson }))({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    const text = await readFile(
      path.join(locations.agentsDir, "pi-claude-marketplace-tools-helper.md"),
      "utf8",
    );
    assert.strictEqual(text.split("---\n").at(-1), "\nMode slow.\n");
  });
});

for (const { failure, label } of [
  { failure: new Error("route publication denied"), label: "Error" },
  { failure: "route publication denied", label: "non-Error" },
] as const) {
  test(`keeps a committed enable successful when post-save route publication fails (${label})`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { baseConfigPath, statePath } = await seedRealDisabledMarketplace(home, {
        configSeed: { file: "base", entry: { enabled: false } },
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo enabled", type: "command" }], matcher: "" }],
        },
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      });
      const runtime = createHooksRuntime();
      const hooksRouting = createHooksRouting(runtime, { readHooksJson });
      const failingRouting: HooksRouting = {
        ...hooksRouting,
        async readAndCachePluginHooks(): Promise<void> {
          await rejectUnknown(failure);
        },
      };
      const configBefore = await readFile(baseConfigPath, "utf8");
      const { ctx, notifications } = makeCtx(cwd);

      // act
      const outcome = await createEnableOperation(failingRouting)({
        ctx,
        cwd,
        enable: true,
        marketplace: "mp",
        notifications: { mode: "orchestrated" },
        run: runWithNothingLoaded(),
        plugin: "foo",
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(outcome, { name: "foo", status: "enabled", version: "1.2.3" });
      assert.deepStrictEqual(notifications, []);
      assert.equal(
        (await loadState(locationsFor("user", cwd).extensionRoot)).marketplaces.mp?.plugins.foo
          ?.enabled,
        true,
      );
      assert.notEqual(await readFile(statePath, "utf8"), "");
      assert.strictEqual(await readFile(baseConfigPath, "utf8"), configBefore);
      assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
    });
  });
}

// ──────────────────────────────────────────────────────────────────────────
// WLIF-03: disable takes the workflow envelope off disk and KEEPS its name
// ──────────────────────────────────────────────────────────────────────────

test("WLIF-03: disable removes the workflow envelope while the record keeps naming it", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
      withWorkflow: true,
    });
    const args = {
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      scope: "user" as const,
    };
    const locations = locationsFor("user", cwd);
    const envelopePath = path.join(locations.workflowsSavedDir, "foo-plugin:greet.json");

    // act -- the enable materializes the envelope, the disable takes it back
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const recordAfterEnable = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        { plugins: Record<string, { enabled: boolean; resources: { workflows: string[] } }> }
      >;
    };
    assert.deepStrictEqual(
      recordAfterEnable.marketplaces["acme-plugins"]?.plugins["foo-plugin"]?.resources.workflows,
      ["foo-plugin:greet"],
      "precondition: the enable must actually record an envelope",
    );
    await stat(envelopePath);

    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });

    // assert -- ENBL-18: a disabled record keeps its DESCRIPTION of the
    // installation, not its artifacts. The retained name is what the next
    // enable reads to displace its own envelopes aside rather than hitting the
    // occupancy refusal.
    await assert.rejects(() => stat(envelopePath), { code: "ENOENT" });
    const after = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        { plugins: Record<string, { enabled: boolean; resources: { workflows: string[] } }> }
      >;
    };
    const record = after.marketplaces["acme-plugins"]?.plugins["foo-plugin"];
    assert.equal(record?.enabled, false);
    assert.deepStrictEqual(record?.resources.workflows, ["foo-plugin:greet"]);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WLIF-05: what a re-enable's materialization actually places
//
// Every case here drives a full disable/enable round trip, because the set
// difference that matters -- recorded names the next enable does NOT re-place
// -- only exists once a real disable has left a populated inventory behind. A
// hand-seeded record cannot produce it.
//
// `locationsFor` is called INSIDE the `withHermeticHome` closure: the helper
// sets `process.env.HOME`, which is what the workflow home derivation reads, so
// a call outside would point `workflowsSavedDir` at the developer's real home.
// ──────────────────────────────────────────────────────────────────────────

/** Directory entries, or `[]` when the directory was never created. */
async function workflowEntriesOf(directory: string): Promise<string[]> {
  try {
    return (await readdir(directory)).sort();
  } catch {
    return [];
  }
}

/**
 * Replace the plugin's WHOLE workflow script set in the marketplace clone.
 *
 * Replacing rather than adding is the point: a source that WITHDREW a script
 * is the shape that makes the difference between the recorded inventory and
 * the newly staged set non-empty, and an additive helper cannot express it.
 *
 * The default body carries a NAMED `meta` export -- a default-export body
 * classifies as skipped and stages zero envelopes, so a case built on the
 * default would pass having placed nothing.
 */
async function rewriteWorkflowScripts(
  mpRoot: string,
  pluginName: string,
  scripts: readonly { sourceName: string; metaName?: string }[],
): Promise<void> {
  const workflowsDir = path.join(mpRoot, "plugins", pluginName, "workflows");
  await rm(workflowsDir, { force: true, recursive: true });
  await mkdir(workflowsDir, { recursive: true });
  for (const script of scripts) {
    const name = script.metaName ?? script.sourceName;
    await writeFile(
      path.join(workflowsDir, `${script.sourceName}.js`),
      `export const meta = { name: "${name}", description: "does ${name}" };\n`,
    );
  }
}

/** The persisted workflow inventory for the fixture's one plugin. */
async function recordedWorkflowNames(statePath: string): Promise<readonly string[] | undefined> {
  const parsed = JSON.parse(await readFile(statePath, "utf8")) as {
    marketplaces: Record<
      string,
      { plugins: Record<string, { resources: { workflows: string[] } }> }
    >;
  };
  return parsed.marketplaces["acme-plugins"]?.plugins["foo-plugin"]?.resources.workflows;
}

/**
 * Seed the disabled record, write the plugin's initial script set, and hand
 * back everything the cases below act on. `scripts: []` leaves the plugin
 * without a workflows directory at all, which is the empty-inventory shape.
 */
async function seedWorkflowRoundTrip(
  home: string,
  cwd: string,
  scripts: readonly { sourceName: string; metaName?: string }[],
): Promise<{
  args: { run: NotificationRun; cwd: string; marketplace: string; plugin: string; scope: "user" };
  statePath: string;
  mpRoot: string;
  savedDir: string;
}> {
  const { statePath, mpRoot } = await seedRealDisabledMarketplace(home, {
    marketplaceName: "acme-plugins",
    pluginName: "foo-plugin",
    version: "1.2.3",
  });
  if (scripts.length > 0) {
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", scripts);
  }

  return {
    args: {
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      scope: "user" as const,
    },
    statePath,
    mpRoot,
    savedDir: locationsFor("user", cwd).workflowsSavedDir,
  };
}

test("WLIF-05: an enable over a shrunken source re-places only the surviving workflow", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- two workflows recorded by a real enable, then taken off disk
    // by a real disable, then the author withdraws one of them.
    const { args, statePath, mpRoot, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    assert.deepStrictEqual(
      await recordedWorkflowNames(statePath),
      ["foo-plugin:greet", "foo-plugin:wave"],
      "precondition: the first enable must record both envelopes",
    );
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "greet" }]);

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });

    // assert -- the withdrawn name is gone from BOTH the record and the disk.
    // The record alone would not distinguish a name that was dropped from one
    // whose envelope was left behind.
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), ["foo-plugin:greet"]);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
  });
});

test("WLIF-05: an enable over a renamed workflow re-places only the new name", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { args, statePath, mpRoot, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    // A rename moves BOTH the script file and the exported name, which is what
    // an author renaming a command does. The generated name follows the `meta`
    // export, so moving only the file would leave the name unchanged.
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "hail" }]);

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });

    // assert -- a rename retires the old command exactly as a deletion does.
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), ["foo-plugin:hail"]);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:hail.json"]);
  });
});

test("WLIF-05: a plugin declaring no workflows enables and disables placing none", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- no workflows directory at all, so the record's inventory and
    // the source's declaration are BOTH empty. Neither verb may error and
    // neither may write an envelope.
    const { args, statePath, savedDir } = await seedWorkflowRoundTrip(home, cwd, []);

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const afterEnable = await recordedWorkflowNames(statePath);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });

    // assert -- an EMPTY array, not an absent key: the record composition
    // cannot omit the axis, so a missing key would mean the ledger never
    // reported on it rather than reporting nothing on it.
    assert.deepStrictEqual(afterEnable, []);
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), []);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), []);
  });
});

test("WLIF-05: a disable takes every recorded envelope off disk", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { args, statePath, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), [
      "foo-plugin:greet.json",
      "foo-plugin:wave.json",
    ]);

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });

    // assert -- EVERY name the record holds, not just the first. The removal
    // itself runs through the shared cascade primitive, whose per-kind dropped
    // axis is pinned in `test/orchestrators/marketplace/shared.test.ts`; what
    // this case adds is that the disable VERB reaches it for the whole set.
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), []);
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), [
      "foo-plugin:greet",
      "foo-plugin:wave",
    ]);
  });
});

/**
 * Records the plugin of `seedWorkflowRoundTrip` in the project scope of the
 * home folder too, enabled and claiming `workflows`.
 */
async function claimWorkflowsInHomeProject(
  home: string,
  workflows: readonly string[],
): Promise<void> {
  const { statePath } = await writeUserState(home, {
    marketplaceName: "acme-plugins",
    pluginName: "foo-plugin",
    disabled: false,
    scope: "project",
  });
  const state = await loadState(path.dirname(statePath));
  state.marketplaces["acme-plugins"]!.plugins["foo-plugin"]!.resources.workflows = [...workflows];
  await saveState(path.dirname(statePath), state);
}

test("WISO-04: a disable in a shared workflow folder keeps the file the project scope claims and removes the others", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: with the default agent folder at home, both scopes save here
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });
    const greetPath = path.join(savedDir, "foo-plugin:greet.json");
    const greetBytes = await readFile(greetPath);
    await claimWorkflowsInHomeProject(home, ["foo-plugin:greet"]);

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: false });

    // assert
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
    assert.deepStrictEqual(await readFile(greetPath), greetBytes);
  });
});

test("WISO-04: the undo of a failed enable keeps the file the project scope claimed meanwhile and removes the others", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: the claim lands after the enable placed its files, and before
    // its last step fails
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir, statePath } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    const placed: string[] = [];
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        async writeConfigEntries() {
          placed.push(...(await workflowEntriesOf(savedDir)));
          await claimWorkflowsInHomeProject(home, ["foo-plugin:greet"]);
          throw new Error("config write denied");
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(home);

    // act
    await enable({ ...args, ctx, enable: true });

    // assert
    assert.deepStrictEqual(placed, ["foo-plugin:greet.json", "foo-plugin:wave.json"]);
    assert.match(soleRow(notifications).message, /\(failed\)[\s\S]*config write denied/);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
    const { plugins } = (await loadState(path.dirname(statePath))).marketplaces["acme-plugins"]!;
    assert.strictEqual(plugins["foo-plugin"]!.enabled, false);
  });
});

// ---------------------------------------------------------------------------
// WLIF-06: the reload remedy for a command whose envelope is gone
// ---------------------------------------------------------------------------

/** The single row a standalone enable/disable emits, minus its trailer. */
function soleRow(notifications: readonly NotifyRecord[]): NotifyRecord {
  assert.equal(notifications.length, 1, "IL-2: exactly one notify() per invocation");
  const only = notifications[0];
  assert.ok(only !== undefined);
  return only;
}

test("WLIF-06: a disable that took an envelope off disk names the reload remedy", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- a real enable so the record holds a real inventory and the
    // envelopes are really on disk. A hand-seeded disabled record cannot reach
    // this state: its `resources` arrays are empty.
    const { args } = await seedWorkflowRoundTrip(home, cwd, [{ sourceName: "greet" }]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: false });

    // assert -- the host cannot unregister `foo-plugin:greet`, so the command
    // is still runnable and the row says so. Severity is the middle band: the
    // disable WAS carried out.
    assert.deepStrictEqual(soleRow(notifications), {
      message:
        "A plugin operation needs attention.\n\n" +
        "● acme-plugins [user]\n" +
        "  ◍ foo-plugin v1.2.3 (disabled) {stale workflow command}\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    });
  });
});

test("WLIF-06: a disable that retired nothing renders the row it always rendered", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the same verb over a plugin declaring no workflow at all.
    const { args } = await seedWorkflowRoundTrip(home, cwd, []);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: false });

    // assert -- brace-less and info, byte-for-byte what this row rendered
    // before the token existed. The absent key is what preserves the bytes; a
    // present-and-empty `reasons` would render the same but is a different
    // shape, so the severity assertion is the one that would catch it.
    assert.deepStrictEqual(soleRow(notifications), {
      message:
        "● acme-plugins [user]\n" +
        "  ◍ foo-plugin v1.2.3 (disabled)\n\n" +
        "/reload to pick up changes",
    });
  });
});

test("WLIF-06: an enable whose source dropped a workflow names the retired command", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- round trip, then the author withdraws one of the two.
    const { args, mpRoot } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "greet" }]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: true });

    // assert -- `foo-plugin:wave` was in the pre-enable record and is not in
    // what the ledger re-placed, so its command is registered over nothing.
    // WDEP-02: this enable also staged a workflow into a session with no host
    // engine, so the marker composes after the content token.
    assert.deepStrictEqual(soleRow(notifications), {
      message:
        "A plugin operation needs attention.\n\n" +
        "● acme-plugins [user]\n" +
        "  ● foo-plugin v1.2.3 (installed) " +
        "{stale workflow command, requires pi-dynamic-workflows}\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    });
  });
});

test("WLIF-06: a renamed workflow retires a command exactly as a deletion does", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the generated name follows the `meta` export, so moving BOTH
    // the file and the export is what makes this a rename rather than a no-op.
    const { args, mpRoot } = await seedWorkflowRoundTrip(home, cwd, [{ sourceName: "greet" }]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "hail" }]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: true });

    // assert -- one name left, one name arrived, and the LEFT one is what the
    // token is about. Set difference is what makes the two cases identical.
    assert.equal(soleRow(notifications).severity, "warning");
    assert.match(
      soleRow(notifications).message,
      /\{stale workflow command, requires pi-dynamic-workflows\}/u,
    );
  });
});

test("WLIF-06: a name in both the recorded and the staged set retires nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- an unchanged tree across the round trip. Every recorded name
    // is re-placed, so the difference is empty and this is the ordinary
    // re-place rather than a retirement.
    const { args } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: true });

    // assert -- SEV-01 / WDEP-02: this enable staged workflows into a session
    // with no host workflow engine, so the desired state is not reached, the row
    // is stamped `warning`, and the brace names WHY. The `stale workflow
    // command` token is absent because the difference is empty.
    assert.deepStrictEqual(soleRow(notifications), {
      message:
        "A plugin operation needs attention.\n\n" +
        "● acme-plugins [user]\n" +
        "  ● foo-plugin v1.2.3 (installed) {requires pi-dynamic-workflows}\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    });
  });
});

test("WLIF-06: three retired names stamp exactly one token", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- four recorded, one survives.
    const { args, mpRoot } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
      { sourceName: "nod" },
      { sourceName: "bow" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "greet" }]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: true });

    // assert -- one row, one brace, one token. The row states that a command
    // lingers and names the remedy; the remedy is the same reload whether one
    // or three commands linger, so repeating the token would add no fact.
    const message = soleRow(notifications).message;
    assert.equal(message.split("stale workflow command").length - 1, 1);
    assert.match(
      message,
      /\(installed\) \{stale workflow command, requires pi-dynamic-workflows\}/u,
    );
  });
});

test("WLIF-06: a partial disable cascade names the envelopes it DID remove", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- two envelopes on disk, then the second one's target path is
    // replaced by a directory so its unlink fails with a non-ENOENT error while
    // the first is removed cleanly. The cascade therefore drops one and then
    // throws, which is the arm this case exists for.
    const { args, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const blocked = path.join(savedDir, "foo-plugin:wave.json");
    await rm(blocked, { force: true });
    await mkdir(blocked, { recursive: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: false });

    // assert -- the row names BOTH facts. Reporting only the failure would tell
    // the operator nothing changed, while `foo-plugin:greet` is off disk and
    // its command is still registered. The failure reason comes first and the
    // stale-command token joins it at the tail; severity stays `error` because
    // the disable itself was not carried out.
    const row = soleRow(notifications);
    assert.equal(row.severity, "error");
    assert.match(row.message, /\(failed\) \{unreadable, stale workflow command\}/u);
  });
});

test("WLIF-06: the reconcile projection carries no token after a retiring disable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { args } = await seedWorkflowRoundTrip(home, cwd, [{ sourceName: "greet" }]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ...args,
      ctx,
      enable: false,
      notifications: { mode: "orchestrated" },
    });

    // assert -- the whole projection, by equality rather than by absence of one
    // key, so a token added under any other spelling turns this red too. A
    // reload is what CLEARS a lingering command, so the path that runs ON a
    // reload must have no way to claim the remedy.
    assert.equal(notifications.length, 0);
    assert.deepStrictEqual(outcome, { status: "disabled", name: "foo-plugin", version: "1.2.3" });
  });
});

for (const { title, workflows, claimed, reasons, severity } of [
  {
    title: "alone and stays info when it kept every workflow",
    workflows: [{ sourceName: "greet" }],
    claimed: ["foo-plugin:greet"],
    reasons: "{workflow kept}",
    severity: undefined,
  },
  {
    title: "after the stale command, whose warning stays, when it also removed one",
    workflows: [{ sourceName: "greet" }, { sourceName: "wave" }],
    claimed: ["foo-plugin:greet"],
    reasons: "{stale workflow command, workflow kept}",
    severity: "warning",
  },
]) {
  test(`WISO-04: a disable names a kept workflow ${title}`, async () => {
    await withHermeticHome(async ({ home }) => {
      // arrange: with the default agent folder at home, both scopes save here
      delete process.env.PI_CODING_AGENT_DIR;
      const { args } = await seedWorkflowRoundTrip(home, home, workflows);
      await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });
      await claimWorkflowsInHomeProject(home, claimed);
      const { ctx, notifications } = makeCtx(home);

      // act
      await setPluginEnabled({ ...args, ctx, enable: false });

      // assert
      assert.deepStrictEqual(soleRow(notifications), {
        message:
          (severity === undefined ? "" : "A plugin operation needs attention.\n\n") +
          "● acme-plugins [user]\n" +
          `  ◍ foo-plugin v1.2.3 (disabled) ${reasons}\n\n` +
          "/reload to pick up changes",
        ...(severity !== undefined && { severity }),
      });
    });
  });
}

test("D-SI-02: a disable is refused, and saves nothing, while the project scope's records cannot be read", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: with the default agent folder at home, both scopes save here
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir } = await seedWorkflowRoundTrip(home, home, [{ sourceName: "greet" }]);
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });
    const project = locationsFor("project", home);
    await mkdir(project.extensionRoot, { recursive: true });
    await writeFile(project.stateJsonPath, "{ not json", "utf8");
    const { stateJsonPath } = locationsFor("user", home);
    const record = await readFile(stateJsonPath);
    const { mtimeNs } = await stat(stateJsonPath, { bigint: true });
    const { ctx, notifications } = makeCtx(home);

    // act
    await setPluginEnabled({ ...args, ctx, enable: false });

    // assert
    assert.deepStrictEqual(soleRow(notifications), {
      message:
        "A plugin operation has failed.\n\n" +
        "● acme-plugins [user]\n" +
        "  ⊘ foo-plugin v1.2.3 (failed) {unreadable}\n" +
        "    cause: the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it.",
      severity: "error",
    });
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
    assert.deepStrictEqual(await readFile(stateJsonPath), record);
    assert.equal((await stat(stateJsonPath, { bigint: true })).mtimeNs, mtimeNs);
  });
});

test("D-SI-02: the undo of a failed enable never refuses: it keeps every file while the project scope's records cannot be read", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: the record breaks after the enable placed its file, and before
    // its last step fails
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir, statePath } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
    ]);
    const project = locationsFor("project", home);
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        async writeConfigEntries() {
          await mkdir(project.extensionRoot, { recursive: true });
          await writeFile(project.stateJsonPath, "{ not json", "utf8");
          throw new Error("config write denied");
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(home);

    // act
    await enable({ ...args, ctx, enable: true });

    // assert
    const { message } = soleRow(notifications);
    assert.match(message, /\(failed\)[\s\S]*config write denied/);
    assert.doesNotMatch(message, /rollback partial|cannot be read/);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
    const { plugins } = (await loadState(path.dirname(statePath))).marketplaces["acme-plugins"]!;
    assert.strictEqual(plugins["foo-plugin"]!.enabled, false);
  });
});

/** A reader of the other claims that finds the workflow `greet` of `foo-plugin`. */
const claimsGreet: typeof otherScopeWorkflowClaims = () =>
  Promise.resolve({ kind: "read", names: new Set(["foo-plugin:greet"]) });

test("D-SI-02: a disable keeps the workflow file the caller's reader finds claimed", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: with the default agent folder at home, both scopes save here
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });

    // act
    await setPluginEnabled({
      ...args,
      ctx: makeCtx(home).ctx,
      enable: false,
      readWorkflowClaims: claimsGreet,
    });

    // assert
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
  });
});

test("D-SI-02: the undo of a failed enable keeps the workflow file the caller's reader finds claimed", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        writeConfigEntries: () => Promise.reject(new Error("config write denied")),
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );

    // act
    await enable({
      ...args,
      ctx: makeCtx(home).ctx,
      enable: true,
      readWorkflowClaims: claimsGreet,
    });

    // assert
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:greet.json"]);
  });
});

test("D-SI-02: an enable gives the caller's reader of the other claims to the root's and every re-enabled member's ledger", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const received: { readonly plugin: string; readonly given: boolean }[] = [];
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        runInstallLedger(state, locations, options, capture) {
          received.push({
            plugin: options.plugin,
            given: options.readWorkflowClaims === claimsGreet,
          });
          return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(
            state,
            locations,
            options,
            capture,
          );
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );

    // act
    await enable({
      ctx: makeCtx(cwd).ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      readWorkflowClaims: claimsGreet,
    });

    // assert
    assert.deepStrictEqual(received, [
      { plugin: "b", given: true },
      { plugin: "a", given: true },
    ]);
  });
});

test("WISO-04: an orchestrated disable returns workflowKept without the lingering command, and sends nothing", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: with the default agent folder at home, both scopes save here
    delete process.env.PI_CODING_AGENT_DIR;
    const { args } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });
    await claimWorkflowsInHomeProject(home, ["foo-plugin:greet"]);
    const { ctx, notifications } = makeCtx(home);

    // act
    const outcome = await setPluginEnabled({
      ...args,
      ctx,
      enable: false,
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(notifications, []);
    assert.deepStrictEqual(outcome, {
      status: "disabled",
      name: "foo-plugin",
      version: "1.2.3",
      workflowKept: true,
    });
  });
});

test("WISO-04: a disable that fails on one workflow does not name the one it kept", async () => {
  await withHermeticHome(async ({ home }) => {
    // arrange: a directory at the second workflow's path makes its removal fail
    delete process.env.PI_CODING_AGENT_DIR;
    const { args, savedDir } = await seedWorkflowRoundTrip(home, home, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(home).ctx, enable: true });
    await claimWorkflowsInHomeProject(home, ["foo-plugin:greet"]);
    const blocked = path.join(savedDir, "foo-plugin:wave.json");
    await rm(blocked, { force: true });
    await mkdir(blocked, { recursive: true });
    const { ctx, notifications } = makeCtx(home);

    // act
    await setPluginEnabled({ ...args, ctx, enable: false });

    // assert
    const row = soleRow(notifications);
    assert.equal(row.severity, "error");
    assert.match(row.message, /\(failed\) \{unreadable\}/u);
  });
});

test("WLIF-06: the reconcile projection carries no token after a retiring enable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the SYMMETRIC case. `enable` is the fifth stamp site and the
    // one that rides the module-private sentinel, so type-level exclusion from
    // the exported union is the whole argument that it cannot leak; an argument
    // with no case behind it is what this pins shut.
    const { args, mpRoot } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [{ sourceName: "greet" }]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ...args,
      ctx,
      enable: true,
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0);
    assert.deepStrictEqual(outcome, {
      status: "enabled",
      name: "foo-plugin",
      version: "1.2.3",
      stagedWorkflows: true,
    });
  });
});

test("WLIF-05: two enables over an unchanged tree report the same names in file order", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the SCRIPT FILE names and the GENERATED names sort in opposite
    // directions, so a producer that re-sorted by generated name would report
    // `[alpha, zulu]` and one preserving the discovery pass's sorted file-name
    // order reports the reverse. A fixture whose two orders agree cannot tell
    // them apart.
    const { args, statePath, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "a-second", metaName: "zulu" },
      { sourceName: "z-first", metaName: "alpha" },
    ]);

    // act -- a full round trip, then a second enable over the SAME tree.
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const first = await recordedWorkflowNames(statePath);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });

    // assert
    assert.deepStrictEqual(first, ["foo-plugin:zulu", "foo-plugin:alpha"]);
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), first);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), [
      "foo-plugin:alpha.json",
      "foo-plugin:zulu.json",
    ]);
  });
});

test("WLIF-05: an enable refuses a target held by a file the record does not name", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the saved directory is shared with the user's own hand-saved
    // workflows, so a target the record never named is FOREIGN by construction.
    const { args, statePath, mpRoot, savedDir } = await seedWorkflowRoundTrip(home, cwd, [
      { sourceName: "greet" },
    ]);
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    await rewriteWorkflowScripts(mpRoot, "foo-plugin", [
      { sourceName: "greet" },
      { sourceName: "wave" },
    ]);
    const foreignPath = path.join(savedDir, "foo-plugin:wave.json");
    const foreignBytes = '{"name":"foo-plugin:wave","description":"hand written","script":"//\\n"}';
    await mkdir(savedDir, { recursive: true });
    await writeFile(foreignPath, foreignBytes);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({ ...args, ctx, enable: true });

    // assert -- the enable failed as a whole, and the planted file is still
    // exactly the user's bytes. The ownership pre-check runs over the whole
    // target set before the first rename, so nothing was placed beside it.
    assert.strictEqual(await readFile(foreignPath, "utf8"), foreignBytes);
    assert.deepStrictEqual(await workflowEntriesOf(savedDir), ["foo-plugin:wave.json"]);
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]?.message ?? "", /\(failed\)/);
    assert.deepStrictEqual(await recordedWorkflowNames(statePath), ["foo-plugin:greet"]);
  });
});

/**
 * WISO-01: a disabled project record of `foo`, and an enable whose install
 * ledger refuses the project's workflow folder.
 */
async function seedRefusedWorkflowFolderEnable(home: string, cwd: string) {
  const { statePath, scopeRoot } = await writeUserState(home, {
    cwd,
    disabled: true,
    marketplaceName: "mp",
    pluginName: "foo",
    scope: "project",
  });
  const refusal = new WorkflowFolderSharedError("foo@mp", "shared");
  const enable = createSetPluginEnabled(
    { ...REAL_ENABLE_DISABLE_TRANSACTION, runInstallLedger: () => Promise.reject(refusal) },
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
  );
  return { enable, refusal, scopeRoot, statePath };
}

test("WISO-01: an enable whose workflow folder is refused names the reason and the way out, and leaves the plugin disabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { enable, scopeRoot, statePath } = await seedRefusedWorkflowFolderEnable(home, cwd);
    const stateBefore = await readFile(statePath, "utf8");
    const filesBefore = await readdir(scopeRoot, { recursive: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [project]\n" +
          "  ⊘ foo v1.2.3 (failed) {workflow folder shared}\n" +
          "    cause: foo@mp has workflows, and this project's .pi/workflows folder is your user workflow folder, " +
          "so they would show in every project. Install it with --scope user, or start Pi from the project's own folder.",
        severity: "error",
      },
    ]);
    assert.strictEqual(await readFile(statePath, "utf8"), stateBefore);
    assert.deepStrictEqual(await readdir(scopeRoot, { recursive: true }), filesBefore);
  });
});

test("WISO-01: an orchestrated enable whose workflow folder is refused returns the reason and the refusal, and leaves the plugin disabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { enable, refusal, statePath } = await seedRefusedWorkflowFolderEnable(home, cwd);
    const stateBefore = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await enable({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      reason: "workflow folder shared",
      error: refusal,
      cause: refusal.message,
    });
    assert.deepStrictEqual(notifications, []);
    assert.strictEqual(await readFile(statePath, "utf8"), stateBefore);
  });
});

test("WISO-03: an enable whose workflow name the project scope took names the workflow and the holder, and leaves the plugin disabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { scopeRoot, statePath } = await writeUserState(home, {
      disabled: true,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const refusal = new WorkflowTargetOccupiedError("foo:greet", "project");
    const enable = createSetPluginEnabled(
      { ...REAL_ENABLE_DISABLE_TRANSACTION, runInstallLedger: () => Promise.reject(refusal) },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const stateBefore = await readFile(statePath, "utf8");
    const filesBefore = await readdir(scopeRoot, { recursive: true });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [user]\n" +
          "  ⊘ foo v1.2.3 (failed) {workflow name taken}\n" +
          '    cause: workflow "foo:greet" is already installed by the project scope',
        severity: "error",
      },
    ]);
    assert.strictEqual(await readFile(statePath, "utf8"), stateBefore);
    assert.deepStrictEqual(await readdir(scopeRoot, { recursive: true }), filesBefore);
    assert.strictEqual(
      (await loadState(path.dirname(statePath))).marketplaces.mp?.plugins.foo?.enabled,
      false,
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// ENBL-19: enable does not self-conflict against the retained inventory
// ──────────────────────────────────────────────────────────────────────────

// The hazard only appears on the SECOND enable of a round trip, because that
// is the first disabled record whose inventory a real disable produced. A
// hand-seeded disabled record with empty arrays (the shape the fixtures above
// use) cannot reach it. `runEnableBranch` re-runs `runInstallLedger`, whose
// pre-flight cross-plugin guard reads the same-scope state; without the
// ENBL-19 exclusion the plugin's own retained skill name is "already owned"
// and every such enable fails with CrossPluginConflictError.
test("ENBL-19: an enable/disable/enable round trip succeeds -- the retained inventory does not self-conflict", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    const args = {
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      scope: "user" as const,
    };

    // 1. First enable: materializes the skill and records its generated name.
    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });

    // 2. Disable: ENBL-18 keeps the inventory on the record.
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });

    // assert
    const readSkills = async (): Promise<string[]> => {
      const state = JSON.parse(await readFile(statePath, "utf8")) as {
        marketplaces: Record<
          string,
          { plugins: Record<string, { enabled: boolean; resources: { skills: string[] } }> }
        >;
      };
      const rec = state.marketplaces["acme-plugins"]!.plugins["foo-plugin"]!;
      assert.equal(rec.enabled, false, "the round trip's middle step must leave a DISABLED record");
      return rec.resources.skills;
    };

    const retained = await readSkills();
    assert.ok(
      retained.length > 0,
      "ENBL-18 precondition: the disabled record still names the skill it installed",
    );

    // 3. Second enable: the guard must exclude the plugin's own record.
    const { ctx, notifications } = makeCtx(cwd);
    await setPluginEnabled({ ...args, ctx, enable: true });

    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
      "ENBL-19: the second enable renders the ordinary success row, not (failed)",
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// ENBL-07: enable on a DISABLED PARTIAL record
// ──────────────────────────────────────────────────────────────────────────

for (const partial of [false, true]) {
  test(`enable reports a prefix change on a ${partial ? "partial" : "full"} install`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { mpRoot } = await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "demo",
        version: "1.0.0",
        ...(partial && { unsupportedKind: "lspServers" as const }),
      });
      await writeFile(
        path.join(mpRoot, "plugins", "demo", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "tools", version: "1.0.0" }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabled({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "demo",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(
        notifications.map((notice) => notice.message),
        [
          [
            "● mp [user]",
            partial ? "  ◉ demo v1.0.0 (partially-installed) {lsp}" : "  ● demo v1.0.0 (installed)",
            "    component names: demo: → tools:",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        ],
      );
    });
  });
}

test("ENBL-07: enable on a disabled PARTIAL re-materializes through the partial gate, restoring the CURRENT manifest's supported set (BFILL-01 / D-18-06 partial-capable stance)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      unsupportedKind: "lspServers",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // The fresh arm at the recorded version pin -- NOT the idempotent skip
    // (which is what the pre-ENBL-05 two-axis predicate produced here) and
    // NOT the `(failed)` row the strict gate produces when the ledger is
    // handed no partial flag.
    //
    // FSTAT-07 / D-66-04: the row follows the RESOLUTION, not the verb. The
    // ledger re-materialized with `lspServers` dropped and wrote a record
    // carrying `installable: false` + that same unsupported list, so a clean
    // `(installed)` row here would contradict the `(partially-installed)` row
    // `list` renders for the very same record (catalog `enable-partial`).
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.severity,
      undefined,
      "SEV-03: the degradation predates the enable, so the realized transition stays info",
    );
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user]",
        "  ◉ foo-plugin v1.2.3 (partially-installed) {lsp}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
    assert.ok(
      !notifications[0]!.message.includes("(skipped)"),
      "a disabled partial must never render as an idempotent skip on enable",
    );

    // The record re-materialized in place: the CURRENT manifest's supported
    // set is what got staged (the ledger re-discovers from the manifest; only
    // the version is pinned), and the disabled marker is cleared.
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            { version: string; enabled: boolean; resources: { skills: string[] } }
          >;
        }
      >;
    };
    const rec = state.marketplaces.mp!.plugins["foo-plugin"]!;
    assert.equal(rec.enabled, true, "the disabled marker must be cleared by a realized enable");
    assert.ok(
      rec.resources.skills.length > 0,
      "the supported components must be re-staged (state/disk drift otherwise)",
    );
    assert.equal(rec.version, "1.2.3", "ENBL-02 version pin preserved across re-materialization");
  });
});

test("MREC-06 / D-P3-13: enabling a plugin with an sse server under Pi's built-in MCP needs no --partial and reads partially installed", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } },
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "builtin",
        workflowEngineLoaded: false,
      }),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user]",
          "  ◉ foo-plugin v1.2.3 (partially-installed) {unsupported mcp, requires pi-mcp-adapter}",
          "",
          "/reload to pick up changes",
        ].join("\n"),
        severity: "warning",
      },
    ]);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            { enabled: boolean; compatibility: { installable: boolean; unsupported: string[] } }
          >;
        }
      >;
    };
    const record = state.marketplaces.mp!.plugins["foo-plugin"]!;
    assert.deepStrictEqual(
      { enabled: record.enabled, compatibility: record.compatibility },
      {
        enabled: true,
        compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
      },
    );
  });
});

test("WARN-01 / D-86-03: enable of a plugin whose skill frontmatter is unparseable renders (installed) {malformed skill} at warning severity, matching install of the same plugin", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // The enable branch runs the SAME runInstallLedger over the SAME bridges as
    // install, so the ledger degrades the skill identically. The row must
    // report that: an unadorned `(installed)` at info here would say the
    // re-enable produced a clean materialization while the ledger that produced
    // it recorded a degrade -- the same row-contradicts-ledger class ENBL-07
    // closed for DROPPED kinds, left open for degraded ones.
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      malformedSkill: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    // WARN-01: a degraded component is carried out but short of ideal, so the
    // row takes the same info -> warning raise as install-flow.ts
    // applies. Distinct from the SEV-03 info stance for DROPPED kinds, where
    // the shortfall predates the enable.
    assert.equal(notifications[0]!.severity, "warning");
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation needs attention.",
        "",
        "● mp [user]",
        "  ● foo-plugin v1.2.3 (installed) {malformed skill}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WR-06: the enable row derives its dependency list from the ledger's staged
// counts, so the soft-dep markers and the SEV-01 raise apply on a re-enable
// exactly as they do on an install of the same plugin.
// ──────────────────────────────────────────────────────────────────────────

test("WR-06 / SEV-01: enable of a plugin that stages an agent renders {requires pi-subagents} at warning severity when the companion is unloaded", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
      withAgent: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // The ledger staged an agent, so the row DECLARES the `pi-subagents`
    // companion. With the companion unloaded the re-enable is silently
    // degraded -- the same fact, the same marker and the same info -> warning
    // raise the install row takes for the identical ledger run.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "warning");
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation needs attention.",
        "",
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed) {requires pi-subagents}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("WR-06 / SEV-01: the same re-enable with pi-subagents loaded renders no marker and stays info", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
      withAgent: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithSoftDeps({
        piSubagentsLoaded: true,
        mcpImplementation: "none",
        workflowEngineLoaded: false,
      }),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // A declared companion that IS loaded degrades nothing: the marker is a
    // probe result, not a property of the plugin, so the row falls back to the
    // clean `enable-fresh` byte form.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined);
    assert.equal(
      notifications[0]!.message,
      [
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("WR-06 / WARN-01: a re-enable that staged an agent AND degraded a skill composes both raises -- one warning row carrying both tokens", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // The two raises are independent rules over the same row: a malformed
    // component is `warning` whatever the companion probe says, and a missing
    // companion is `warning` whatever degraded. Taking the stronger of the two
    // is what keeps either rule from silently replacing the other.
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
      withAgent: true,
      malformedSkill: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "warning");
    // MSG-GR-4: the typed reasons and the soft-dep markers share ONE brace,
    // typed reasons first.
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation needs attention.",
        "",
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed) {malformed skill, requires pi-subagents}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("WR-06 / NREG-01: a re-enable that staged neither agents nor MCP servers renders the catalog enable-fresh row unchanged", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // The regression guard for the derivation: a skill-only plugin declares no
    // companion, so an unloaded probe must produce no marker and no raise.
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined);
    assert.ok(!notifications[0]!.message.includes("requires"));
    assert.equal(
      notifications[0]!.message,
      [
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

const AGENT_GUARD_CASES = [
  {
    label: "names only Agent renders {requires pi-subagents} at warning severity",
    matcher: "Agent",
    severity: "warning",
    lines: [
      "A plugin operation needs attention.",
      "",
      "● acme-plugins [user]",
      "  ● foo-plugin v1.2.3 (installed) {requires pi-subagents}",
    ],
  },
  {
    label: "names Agent and Bash renders no marker and stays info",
    matcher: "Agent|Bash",
    severity: undefined,
    lines: ["● acme-plugins [user]", "  ● foo-plugin v1.2.3 (installed)"],
  },
] as const;

for (const { label, matcher, severity, lines } of AGENT_GUARD_CASES) {
  test(`HMAT-01 / HMAT-02: a re-enable whose only staged hook matcher ${label} when pi-subagents is unloaded`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      await seedRealDisabledMarketplace(home, {
        marketplaceName: "acme-plugins",
        pluginName: "foo-plugin",
        version: "1.2.3",
        hooksJson: {
          PreToolUse: [{ hooks: [{ command: "echo guard", type: "command" }], matcher }],
        },
      });
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabled({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "acme-plugins",
        plugin: "foo-plugin",
        enable: true,
        scope: "user",
      });

      // assert
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]!.severity, severity);
      assert.equal(
        notifications[0]!.message,
        [...lines, "", "/reload to pick up changes"].join("\n"),
      );
    });
  });
}

test("D-RG6-07: a re-enable whose skill forks renders {requires pi-subagents} at warning severity when pi-subagents is unloaded", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    await writeFile(
      path.join(mpRoot, "plugins", "foo-plugin", "skills", "s1", "SKILL.md"),
      "---\nname: s1\ncontext: fork\n---\n\nBody.\n",
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "warning");
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation needs attention.",
        "",
        "● acme-plugins [user]",
        "  ● foo-plugin v1.2.3 (installed) {requires pi-subagents}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("DLS-01 / ATTR-08: enable on a delisted root whose installed copy declares a missing dependency refuses as not found", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      unsupportedKind: "lspServers",
      omitFromManifest: true,
    });
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { mp: { plugins: Record<string, { resolvedSource: string }> } };
    };
    const copy = state.marketplaces.mp.plugins["foo-plugin"]!.resolvedSource;
    await mkdir(path.join(copy, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(copy, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "foo-plugin", dependencies: ["missing@mp"] }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      notifications.map((notification) => notification.message),
      [
        [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo-plugin v1.2.3 (failed)",
          '    cause: Plugin "foo-plugin" not found in marketplace "mp".',
        ].join("\n"),
      ],
    );
  });
});

test("WR-03 / ATTR-08: enable on a delisted root whose installed copy is gone still refuses as not found, not as unreadable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      unsupportedKind: "lspServers",
      omitFromManifest: true,
    });
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { mp: { plugins: Record<string, { resolvedSource: string }> } };
    };
    await rm(state.marketplaces.mp.plugins["foo-plugin"]!.resolvedSource, {
      recursive: true,
      force: true,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      notifications.map((notification) => notification.message),
      [
        [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo-plugin v1.2.3 (failed)",
          '    cause: Plugin "foo-plugin" not found in marketplace "mp".',
        ].join("\n"),
      ],
    );
  });
});

test("ENBL-07 / D-97-01: enable on a manifest-absent disabled PARTIAL fails clean -- nothing materialized, record stays disabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      unsupportedKind: "lspServers",
      omitFromManifest: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // WR-03 / ATTR-08: the enable cascade's own root-declaration read hits
    // this exact absence, but a manifest-readable, entry-absent ROOT is not
    // a reason to fail closed at the cascade level -- the root's own enable
    // is going to refuse through the ledger's ordinary PI-3 lookup either
    // way, so the cascade treats it as "declares nothing" and lets that
    // refusal render, restoring the pre-EDEP-01 bytes rather than
    // misreporting `{unreadable}` over a fact the cascade cannot itself act
    // on. No ledger phase staged an artifact and no state was written.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● mp [user]",
        "  ⊘ foo-plugin v1.2.3 (failed)",
        '    cause: Plugin "foo-plugin" not found in marketplace "mp".',
      ].join("\n"),
    );
    assert.equal(notifications[0]!.severity, "error");

    // Fail-clean: the record is untouched and no artifact was staged.
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            {
              enabled: boolean;
              resources: {
                skills: string[];
                prompts: string[];
                agents: string[];
                mcpServers: string[];
                hooks: string[];
                workflows: string[];
              };
            }
          >;
        }
      >;
    };
    const rec = state.marketplaces.mp!.plugins["foo-plugin"]!;
    assert.equal(rec.enabled, false, "the record must stay disabled after a failed enable");
    assert.deepEqual(rec.resources.skills, []);
    assert.deepEqual(rec.resources.prompts, []);
    assert.deepEqual(rec.resources.agents, []);
    assert.deepEqual(rec.resources.mcpServers, []);
    assert.deepEqual(rec.resources.hooks, []);

    const skillsTargetDir = path.join(
      home,
      ".pi",
      "agent",
      "pi-claude-marketplace",
      "resources",
      "skills",
    );
    // An absent target dir and an empty one are the same fact here: the
    // ledger never reached its staging phase.
    const staged = await readdir(skillsTargetDir).catch((): string[] => []);
    assert.deepEqual(staged, [], "no skill artifact may be staged by a failed enable");
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WR-02 / D-98-03: the stale installable gate on the enable branch
// ──────────────────────────────────────────────────────────────────────────

test("WR-02: an enable whose persisted installable gate is stale names the dropped kinds and points at update --partial", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo-plugin",
      version: "1.2.3",
      unsupportedKind: "lspServers",
      staleInstallableGate: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    // The row names the dropped kind through the same `narrowUnsupportedKinds`
    // seam the list `(partially-upgradable)` row uses, and carries the
    // stale-gate remediation trailer -- `update --partial` is the remedy that
    // re-pins the record against the current manifest entry. CR-01: the trailer
    // NAMES `update`; the command that just failed is `enable`, which rejects
    // `--partial`, so a "re-run" wording would send the user into a usage error.
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● mp [user]",
        "  ⊘ foo-plugin v1.2.3 (failed) {lsp}",
        "    Run update --partial on this plugin, then enable it again.",
        '    cause: Plugin "foo-plugin" is not installable: contains lspServers',
      ].join("\n"),
    );
  });
});

async function seedDisabledPluginWithAbsoluteHooksPath(home: string): Promise<void> {
  const { mpRoot } = await seedRealDisabledMarketplace(home, {
    marketplaceName: "mp",
    pluginName: "foo-plugin",
    version: "1.2.3",
  });
  await writeFile(
    path.join(mpRoot, "plugins", "foo-plugin", ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: "foo-plugin",
      version: "1.2.3",
      hooks: path.join(home, "author", "x.json"),
    }),
  );
}

test("T-55-02-02: an enable whose plugin.json names an absolute hooks path names the field and not the path", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedDisabledPluginWithAbsoluteHooksPath(home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo-plugin v1.2.3 (failed)",
          '    cause: Plugin "foo-plugin" is not installable: malformed plugin.json: hooks: must start with "./"',
        ].join("\n"),
      },
    ]);
  });
});

test("T-55-02-02: an orchestrated enable whose plugin.json names an absolute hooks path names the field and not the path", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedDisabledPluginWithAbsoluteHooksPath(home);
    const { ctx } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(outcome.status, "failed");
    assert.equal(
      outcome.status === "failed" ? outcome.cause : undefined,
      'Plugin "foo-plugin" is not installable: malformed plugin.json: hooks: must start with "./"',
    );
  });
});

test("T-55-02-02: an enable whose plugin source is gone names the source directory by its last segment", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo v1.2.3 (failed) {source missing}",
          '    cause: Plugin "foo" is not installable: source dir does not exist: foo',
        ].join("\n"),
      },
    ]);
  });
});

test("WR-02: an enable that fails for an unrelated reason keeps its bare failed row -- no remediation trailer", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /\(failed\) \{source missing\}/);
    assert.ok(
      !notifications[0]!.message.includes("Re-run with --partial"),
      `a missing source is not remediable by --partial: ${notifications[0]!.message}`,
    );
  });
});

test("WR-02: a failed plugin row from another surface renders byte-identically -- the widened trailer gate is inert without the hint", () => {
  // arrange
  const { ctx, notifications: emitted } = makeCtx("/tmp");

  // The catalog `failure-runtime-with-cause` row: a failed row that stamps no
  // `partialHint`. Widening the trailer gate to admit the `failed` status must
  // leave it byte-for-byte where it was.
  // act
  notify(ctx, runWithNothingLoaded(), {
    marketplaces: [
      {
        name: "acme-plugins",
        scope: "user",
        plugins: [
          {
            status: "failed",
            severity: "error",
            needsReload: false,
            name: "foo-plugin",
            reasons: [],
            cause: new Error("EACCES: permission denied, mkdir '/home/user/.pi/agent/skills'"),
          },
        ],
      },
    ],
  });

  // assert
  assert.equal(emitted.length, 1);
  assert.equal(
    emitted[0]!.message,
    [
      "A plugin operation has failed.",
      "",
      "● acme-plugins [user]",
      "  ⊘ foo-plugin (failed)",
      "    cause: EACCES: permission denied, mkdir '/home/user/.pi/agent/skills'",
    ].join("\n"),
  );
});

// ──────────────────────────────────────────────────────────────────────────
// ENBL-03: enable from cache (no network, NFR-5)
// ──────────────────────────────────────────────────────────────────────────

test("ENBL-03: missing cached clone aborts with (failed) {source missing}", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    // WR-06: pin the FULL brace byte form. A bare /\(failed\)/ assertion
    // also passed for the CR-01 nested-lock StateLockHeldError (which
    // narrowEnableFailure maps to reasons: [], no brace) -- the weak match
    // is exactly how a never-working fresh enable shipped green. The
    // ENBL-03 classification requires the ENOENT-class failure to surface
    // as `{source missing}`.
    assert.match(
      notifications[0]!.message,
      /\(failed\) \{source missing\}/,
      `cached-clone-missing must classify as {source missing}: ${notifications[0]!.message}`,
    );
  });
});

test("GHB-03: enabling a GitHub-source plugin on an invalid base fails the command", async (t) => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    setGitHubBaseUrl(t, "http://mirror.example");
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
      pluginSource: { source: "github", repo: "org/repo", sha: GITHUB_SOURCE_SHA },
    });
    const stateBefore = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act & assert
    await assert.rejects(
      () =>
        setPluginEnabled({
          ctx,
          run: runWithNothingLoaded(),
          cwd,
          marketplace: "mp",
          plugin: "foo",
          enable: true,
          scope: "user",
        }),
      (error: unknown) => {
        assert.deepStrictEqual(
          error,
          new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
        );
        return true;
      },
    );
    assert.deepStrictEqual(notifications, []);
    assert.strictEqual(await readFile(statePath, "utf8"), stateBefore);
  });
});

test("GHB-03: an orchestrated enable rethrows an invalid base", async (t) => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    setGitHubBaseUrl(t, "http://mirror.example");
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
      pluginSource: { source: "github", repo: "org/repo", sha: GITHUB_SOURCE_SHA },
    });
    const stateBefore = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act & assert
    await assert.rejects(
      () =>
        setPluginEnabled({
          ctx,
          run: runWithNothingLoaded(),
          cwd,
          marketplace: "mp",
          plugin: "foo",
          enable: true,
          scope: "user",
          notifications: { mode: "orchestrated" },
        }),
      (error: unknown) => {
        assert.deepStrictEqual(
          error,
          new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
        );
        return true;
      },
    );
    assert.deepStrictEqual(notifications, []);
    assert.strictEqual(await readFile(statePath, "utf8"), stateBefore);
  });
});

test("GHB-03: an enable whose ledger left a rollback partial reports it instead of rethrowing an invalid base", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const invalidBase = new InvalidGitHubBaseUrlError(
      "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
      "scheme",
    );
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      runInstallLedger(_state, _locations, _options, capture) {
        assert.ok(capture !== undefined);
        capture.version = "1.2.3";
        capture.rollbackPartials = [{ msg: "skill rollback denied", phase: "skills" }];
        return rejectUnknown(invalidBase);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    const typedFailure = await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo v1.2.3 (failed) {rollback partial}",
          "    cause: PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.",
          "    [skills] (rollback failed)",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(typedFailure, {
      status: "failed",
      reason: "rollback partial",
      error: invalidBase,
      cause: "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.",
      rollbackPartials: [{ msg: "skill rollback denied", phase: "skills" }],
    });
  });
});

const MIM03_MCP_FAILURE = new Error("mcp staging denied");

for (const { title, rollbackPartials, typedFailure: expectedFailure } of [
  {
    title: "an orchestrated enable whose rollback could not finish carries the rollback partials",
    rollbackPartials: [{ msg: "skill rollback denied", phase: "skills" }],
    typedFailure: {
      status: "failed",
      reason: "rollback partial",
      error: MIM03_MCP_FAILURE,
      cause: "mcp staging denied",
      rollbackPartials: [{ msg: "skill rollback denied", phase: "skills" }],
    },
  },
  {
    title: "an orchestrated enable whose rollback finished carries no rollback partials",
    rollbackPartials: [],
    typedFailure: {
      status: "failed",
      reason: "unreadable",
      error: MIM03_MCP_FAILURE,
      cause: "mcp staging denied",
    },
  },
]) {
  test(`MIM-03 / D-PL6-11: ${title}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
      });
      const transaction: EnableDisableTransaction = {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        runInstallLedger(_state, _locations, _options, capture) {
          assert.ok(capture !== undefined);
          capture.version = "1.2.3";
          capture.rollbackPartials = rollbackPartials;
          return rejectUnknown(MIM03_MCP_FAILURE);
        },
      };
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      const typedFailure = await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable: true,
        scope: "user",
        notifications: { mode: "orchestrated" },
      });

      // assert
      assert.deepStrictEqual(typedFailure, expectedFailure);
      assert.deepStrictEqual(notifications, []);
    });
  });
}

// ──────────────────────────────────────────────────────────────────────────
// ENBL idempotency arm
// ──────────────────────────────────────────────────────────────────────────

test("Idempotency: enable on already-enabled plugin renders (skipped) {already enabled} at info severity", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    // benign reason -> info severity (no severity arg).
    assert.equal(notifications[0]!.severity, undefined, "benign idempotent skip routes to info");
    assert.match(notifications[0]!.message, /\(skipped\) \{already enabled\}/);
  });
});

test("Idempotency: disable on already-disabled plugin renders (skipped) {already disabled} at info severity", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const statePre = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "benign idempotent skip routes to info");
    assert.match(notifications[0]!.message, /\(skipped\) \{already disabled\}/);
    // WR-01: the idempotent arm returns without tx.save() -- state.json is
    // not rewritten on a no-op.
    const statePost = await readFile(statePath, "utf8");
    assert.equal(statePost, statePre, "state.json bytes unchanged after idempotent no-op");
  });
});

test("ENBL-04 byte-lock: disable-already-disabled renders `⊘ foo (skipped) {already disabled}` (no version, info severity)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    // Full-message byte-lock -- the existing regex-match test at
    // `Idempotency: disable on already-disabled` does not pin the
    // marketplace header or the absence of a version slot / reload-hint
    // trailer. The idempotent skip returns no version field, so the
    // version slot is empty; no realized transition, so no
    // `/reload to pick up changes` trailer.
    assert.equal(
      notifications[0]!.message,
      ["● mp [user]", "  ⊘ foo (skipped) {already disabled}"].join("\n"),
    );
    assert.equal(notifications[0]!.severity, undefined, "info routing locked");
  });
});

test("ENBL-07 / ENBL-04 byte-lock: disable on an already-disabled PARTIAL renders the same skipped row and leaves state.json bytes unchanged", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
      unsupported: ["lspServers"],
    });
    const statePre = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // Idempotency now covers the PARTIAL shape: the degraded availability
    // axis is orthogonal to the disabled marker (ENBL-05), so the row is
    // byte-identical to the canonical already-disabled skip.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      ["● mp [user]", "  ⊘ foo (skipped) {already disabled}"].join("\n"),
    );
    assert.equal(notifications[0]!.severity, undefined, "info routing locked");
    // Unchanged bytes are the strongest available proof the unstage cascade
    // never ran -- the idempotent arm returns before tx.save().
    const statePost = await readFile(statePath, "utf8");
    assert.equal(statePost, statePre, "state.json bytes unchanged after idempotent no-op");
  });
});

test("WR-03: enable on state-enabled plugin with config enabled:false lands the config-side truth (promotion, state untouched)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    // Config drift: the targeted config carries the OPPOSITE explicit value
    // (hand-edited config or base/local divergence pending reconcile). A
    // state-side-only idempotency gate would skip here and the next
    // reconcile would DISABLE the plugin the user just explicitly enabled.
    await writeFile(
      baseConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: "/tmp/dummy-mp" } },
        plugins: { "foo@mp": { enabled: false } },
      }),
      "utf8",
    );
    const statePre = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // The config-side truth landed: enabled flipped to true.
    const cfg = (await readConfig(baseConfigPath)) as {
      plugins?: Record<string, { enabled?: boolean }>;
    };
    // assert
    assert.equal(cfg.plugins?.["foo@mp"]?.enabled, true);
    // State untouched -- the promotion arm writes config ONLY (no tx.save()).
    const statePost = await readFile(statePath, "utf8");
    assert.equal(statePost, statePre, "state.json bytes unchanged on config-only promotion");
    // Rendered as a FRESH enable (the user's command landed), not a skip.
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(installed\)/);
  });
});

test("WR-03: the config-truth promotion with --local writes the local layer and moves the merged view", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath, localConfigPath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    // The same drift the case directly above pins, in the local layer: the
    // state side already says enabled, while the local layer carries the
    // opposite explicit value. This is the second of the orchestrator's two
    // write sites, the arm that stops a config/state divergence from letting
    // the next reconcile invert the user's command.
    await writeFile(
      localConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: "/tmp/dummy-mp" } },
        plugins: { "foo@mp": { enabled: false } },
      }),
      "utf8",
    );
    const statePre = await readFile(statePath, "utf8");

    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    const localCfg = (await readConfig(localConfigPath)) as { plugins?: Record<string, unknown> };
    // assert
    assert.deepEqual(localCfg.plugins?.["foo@mp"], { enabled: true });
    assert.equal(await fileExists(baseConfigPath), false, "base config must stay absent");
    assert.deepEqual(await readMergedUserPluginEntry(cwd, "foo@mp"), {
      source: "local",
      declaredEnabled: true,
    });

    // The arm writes config ONLY (no tx.save()). A change that accidentally
    // saved would churn state.json's mtime, which the load-time no-op
    // detection depends on.
    assert.equal(await readFile(statePath, "utf8"), statePre);
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(installed\)/);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// CFG-03: invalid-config abort
// ──────────────────────────────────────────────────────────────────────────

test("CFG-03 / WR-01: invalid config aborts and state.json is byte- and mtime-unchanged (path.basename containment, T-54-02-02)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    // 0-byte file -> CFG-03 invalid (JSON parse failure).
    await writeFile(baseConfigPath, "", "utf8");
    const statePre = await readFile(statePath, "utf8");
    const mtimePre = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /\(failed\) \{invalid manifest\}/);
    // Information-disclosure: the absolute path must NOT appear.
    assert.ok(
      !notifications[0]!.message.includes(baseConfigPath),
      "absolute path must not be leaked (T-54-02-02)",
    );
    // The cause should mention the basename only.
    assert.match(
      notifications[0]!.message,
      /claude-plugins\.json/,
      "basename should be cited in the cause",
    );
    // WR-01: the abort arms return WITHOUT tx.save(), so state.json is not
    // rewritten at all -- the catalog's "state.json mtime is UNCHANGED"
    // claim for `enable-invalid-config` / `disable-invalid-config` is a real
    // byte-level invariant (not just load-bearing-field preservation).
    const statePost = await readFile(statePath, "utf8");
    assert.equal(statePost, statePre, "state.json bytes unchanged after CFG-03 abort");
    const mtimePost = (await stat(statePath)).mtimeMs;
    assert.equal(mtimePost, mtimePre, "state.json mtime unchanged after CFG-03 abort");
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WR-03: marketplace present, plugin row absent -> (skipped) {not installed}
// ──────────────────────────────────────────────────────────────────────────

test("WR-03: enable on a present marketplace whose plugin row is absent renders (skipped) {not installed} at error severity", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // Seed state with the marketplace container but a DIFFERENT plugin row.
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "other-plugin",
      disabled: false,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    // D-01: nothing was enabled, so the operation was NOT carried out and the
    // row stamps `error`. The taxonomy must NOT misuse `{not in manifest}`
    // (reserved for "plugin absent from a PRESENT manifest").
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /⊘ foo \(skipped\) \{not installed\}/);
    assert.ok(
      !notifications[0]!.message.includes("{not in manifest}"),
      `must not misuse the not-in-manifest reason: ${notifications[0]!.message}`,
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// Marketplace-not-added (M3 / M4)
// ──────────────────────────────────────────────────────────────────────────

test("Marketplace not added: explicit --scope emits standalone marketplace-not-added row", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "ghost-mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    assert.match(
      notifications[0]!.message,
      /⊘ ghost-mp \[user\] \(failed\) \{marketplace not added\}/,
    );
  });
});

test("D-08-07: enable of a plugin named constructor reports it as not installed and changes no file", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "other-plugin",
      disabled: false,
    });
    const stateBefore = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "constructor",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n● mp [user]\n  ⊘ constructor (skipped) {not installed}",
        severity: "error",
      },
    ]);
    assert.equal(await readFile(statePath, "utf8"), stateBefore);
  });
});

test("D-08-07: disable in a marketplace named toString reports the marketplace as not added", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "x",
      disabled: false,
    });
    const stateBefore = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "toString",
      plugin: "x",
      enable: false,
      scope: "user",
    });

    // assert
    assert.deepEqual(notifications, [
      {
        message:
          "A marketplace operation has failed.\n\n⊘ toString [user] (failed) {marketplace not added}",
        severity: "error",
      },
    ]);
    assert.equal(await readFile(statePath, "utf8"), stateBefore);
  });
});

test("D-08-07: a plugin named constructor enables, disables and enables through its own record", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "constructor",
      version: "1.2.3",
    });
    const args = {
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "constructor",
      scope: "user" as const,
    };
    const recordedEnabled = async (): Promise<boolean | undefined> => {
      const state = await loadState(path.dirname(statePath));
      const plugins = state.marketplaces["mp"]?.plugins ?? {};
      return Object.hasOwn(plugins, "constructor") ? plugins["constructor"]?.enabled : undefined;
    };

    // act
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: true });
    const afterFirstEnable = await recordedEnabled();
    await setPluginEnabled({ ...args, ctx: makeCtx(cwd).ctx, enable: false });
    const afterDisable = await recordedEnabled();
    const { ctx, notifications } = makeCtx(cwd);
    await setPluginEnabled({ ...args, ctx, enable: true });
    const afterSecondEnable = await recordedEnabled();

    // assert
    assert.deepEqual([afterFirstEnable, afterDisable, afterSecondEnable], [true, false, true]);
    assert.deepEqual(notifications, [
      {
        message: [
          "● mp [user]",
          "  ● constructor v1.2.3 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// RECON-03: orchestrated-mode coverage
// ──────────────────────────────────────────────────────────────────────────

test("RECON-03 enable-disable orchestrated mode -- disable returns { status: 'disabled', name, version } with ZERO notify calls", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
    assert.ok(outcome);
    assert.equal(outcome.status, "disabled");
    if (outcome.status === "disabled") {
      assert.equal(outcome.name, "foo");
      assert.equal(outcome.version, "1.2.3");
    }
  });
});

test("RECON-03 enable-disable orchestrated mode -- idempotent disable-already-disabled returns { status: 'skipped', reason: 'already disabled' } no notify", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
    assert.ok(outcome);
    assert.equal(outcome.status, "skipped");
    if (outcome.status === "skipped") {
      assert.equal(outcome.reason, "already disabled");
    }
  });
});

test("ENBL-07 / RECON-03: orchestrated disable on an already-disabled PARTIAL returns { status: 'skipped', reason: 'already disabled' } no notify", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
      version: "1.2.3",
      unsupported: ["lspServers"],
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
    assert.ok(outcome);
    assert.equal(outcome.status, "skipped");
    if (outcome.status === "skipped") {
      assert.equal(outcome.reason, "already disabled");
    }
  });
});

test("RECON-03 enable-disable orchestrated mode -- idempotent enable-already-enabled returns { status: 'skipped', reason: 'already enabled' }", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false, // populated resources = enabled
      version: "1.2.3",
    });
    const runtime = createHooksRuntime();
    const hooksRouting = await populateRuntimeRoute(cwd, runtime, { command: "echo existing" });
    const routesBefore = runtime.getRoutingBucket("PreToolUse");
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await createEnableOperation(hooksRouting)({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
    assert.deepStrictEqual(outcome, { name: "foo", reason: "already enabled", status: "skipped" });
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), routesBefore);
  });
});

test("RECON-03 enable-disable orchestrated mode -- missing marketplace returns { status: 'failed', reason: 'marketplace not added' } no notifications", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "ghost-mp",
      plugin: "foo",
      enable: false,
      scope: "user",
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
  });
});

test("RECON-03 enable-disable standalone-default mode -- omitted notifications option remains byte-identical to today (regression guard)", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "ghost-mp-byte",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    assert.equal(outcome, undefined, "standalone (omitted) returns undefined");
    assert.equal(notifications.length, 1);
    assert.match(
      notifications[0]!.message,
      /⊘ ghost-mp-byte \[user\] \(failed\) \{marketplace not added\}/,
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// UAT-05: merged-view membership gate for the adopted-marketplace declaration
// ──────────────────────────────────────────────────────────────────────────

test("LAYER-06: --local enable declares a marketplace with independent autoupdate defaults", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, localConfigPath, mpRoot } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    // The base layer declares the marketplace with autoupdate: true; the
    // local layer carries an explicit enabled:false for the plugin so the
    // WR-03 promotion arm fires a config write against the --local target. A
    // layer that declares a plugin also declares its marketplace, so the flip
    // declares it in the local layer from the recorded source.
    await writeFile(
      baseConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: "/tmp/dummy-mp", autoupdate: true } },
      }),
      "utf8",
    );
    await writeFile(
      localConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        plugins: { "foo@mp": { enabled: false } },
      }),
      "utf8",
    );

    const { ctx } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    assert.deepStrictEqual(await readConfig(localConfigPath), {
      schemaVersion: 1,
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: true } },
    });

    // The base value stays on disk. The local declaration uses its default.
    const { mergeScopeConfigs } =
      await import("../../../extensions/pi-claude-marketplace/persistence/config-merge.ts");
    const { loadConfig } =
      await import("../../../extensions/pi-claude-marketplace/persistence/config-io.ts");
    const baseLoaded = await loadConfig(baseConfigPath);
    const localLoaded = await loadConfig(localConfigPath);
    assert.equal(baseLoaded.status, "valid");
    assert.equal(localLoaded.status, "valid");
    if (baseLoaded.status !== "valid" || localLoaded.status !== "valid") {
      return;
    }

    const merged = mergeScopeConfigs(baseLoaded.config, localLoaded.config);
    assert.equal(baseLoaded.config.marketplaces?.["mp"]?.autoupdate, true);
    assert.equal(merged.marketplaces["mp"]?.entry.autoupdate, undefined);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// C1: corrupt state.json -> setPluginEnabled NEVER re-throws (PR #51 / C1)
// ──────────────────────────────────────────────────────────────────────────

test("C1: corrupt state.json in the requested scope renders a (failed) row (no throw escapes; basename-only path; IL-2)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // Seed a CORRUPT state.json in the user scope so resolveCrossScopePluginTarget's
    // loadState call throws on parse. The doc on setPluginEnabled at the entry
    // promises "never re-throws" -- the throw must surface through notify().
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
    await mkdir(extRoot, { recursive: true });
    const statePath = path.join(extRoot, "state.json");
    await writeFile(statePath, "{ not json ", "utf8");

    const { ctx, notifications } = makeCtx(cwd);
    // No throw -- the never-re-throws contract holds.
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // assert
    assert.equal(outcome, undefined, "standalone mode returns undefined");

    // Exactly one notify call (IL-2 single chokepoint) at error severity.
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /\(failed\)/);

    // T-53-02-02: the absolute path must NOT appear; only the basename.
    assert.ok(
      !notifications[0]!.message.includes(statePath),
      `absolute state.json path must not leak: ${notifications[0]!.message}`,
    );
    assert.match(
      notifications[0]!.message,
      /state\.json/,
      "basename should appear in the cause trailer",
    );
  });
});

test("C1: orchestrated mode -- corrupt state.json returns { status: 'failed' } typed outcome; ZERO notify calls", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const scopeRoot = path.join(home, ".pi", "agent");
    const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
    await mkdir(extRoot, { recursive: true });
    await writeFile(path.join(extRoot, "state.json"), "{ not json ", "utf8");

    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });
    // assert
    assert.equal(notifications.length, 0, "orchestrated mode never fires notify()");
    assert.ok(outcome);
    assert.equal(outcome.status, "failed");
    if (outcome.status === "failed") {
      // T-53-02-02: the cause string must not embed the absolute state.json
      // path; the basename-only sanitizer collapsed any "/.../state.json"
      // match to "state.json".
      assert.ok(
        !outcome.cause.includes("/.pi/agent/pi-claude-marketplace/state.json"),
        `absolute state.json path must not leak: ${outcome.cause}`,
      );
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// I3: disable cascade partial failure folds dropped + saves shrunken record
// ──────────────────────────────────────────────────────────────────────────

test("I3: disable cascade partial failure mutates state.resources to drop the cascaded artifacts (TR-03 fold) and surfaces (failed)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // Seed a populated user-scope record. The cascade primitive walks bridges
    // in skills -> commands -> agents -> mcp order; we make the AGENTS bridge
    // throw (agents-index.json seeded as a directory -> EISDIR on read) so
    // the cascade returns ok:false with non-empty dropped.skills /
    // dropped.commands. The (now-folded) state record must drop only the
    // axes whose bridge actually removed something on disk.
    // arrange
    const { statePath } = await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
    });
    const extRoot = path.join(home, ".pi", "agent", "pi-claude-marketplace");
    // Pre-seed populated resources across all 4 axes so the fold has something
    // to drop in skills + prompts, and something to retain in agents + mcp.
    const stateRaw = await readFile(statePath, "utf8");
    const stateJson = JSON.parse(stateRaw) as {
      marketplaces: Record<
        string,
        {
          plugins: Record<
            string,
            {
              resources: {
                skills: string[];
                prompts: string[];
                agents: string[];
                mcpServers: string[];
              };
            }
          >;
        }
      >;
    };
    stateJson.marketplaces.mp!.plugins.foo!.resources.skills = ["s1"];
    stateJson.marketplaces.mp!.plugins.foo!.resources.prompts = ["c1"];
    stateJson.marketplaces.mp!.plugins.foo!.resources.agents = ["a1"];
    stateJson.marketplaces.mp!.plugins.foo!.resources.mcpServers = ["m1"];
    await writeFile(statePath, JSON.stringify(stateJson, null, 2), "utf8");

    // Create the on-disk skill + command targets so the bridges
    // report removedNames non-empty when they run. The cascade walks
    // skills -> commands -> agents -> mcp; both skills and commands must
    // see a real target dir to push the name into `removed`.
    const skillsTargetDir = path.join(extRoot, "resources", "skills");
    await mkdir(path.join(skillsTargetDir, "s1"), { recursive: true });
    const promptsTargetDir = path.join(extRoot, "resources", "prompts");
    await mkdir(promptsTargetDir, { recursive: true });
    await writeFile(path.join(promptsTargetDir, "c1.md"), "# c1\n", "utf8");

    // Force the agents bridge to throw by seeding agents-index.json as a
    // directory (EISDIR on read). The cascade's skills + commands bridges
    // run cleanly first, populating dropped.skills + dropped.commands.
    const agentsIndexPath = path.join(extRoot, "agents-index.json");
    await mkdir(agentsIndexPath, { recursive: true });

    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // Exactly one notify; failed row.
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /\(failed\)/);

    // I3: state.json drops the SKILLS + PROMPTS the cascade actually unstaged
    // (their bridge ran ok), but RETAINS the agents + mcp axes (their
    // bridges never ran). The TR-03 fold makes the persisted row reflect
    // only artifacts still on disk.
    const stateAfter = JSON.parse(await readFile(statePath, "utf8")) as typeof stateJson;
    const rec = stateAfter.marketplaces.mp!.plugins.foo!;
    assert.deepEqual(rec.resources.skills, [], "skills folded (bridge ran ok before agents threw)");
    assert.deepEqual(rec.resources.prompts, [], "commands folded");
    assert.deepEqual(
      rec.resources.agents,
      ["a1"],
      "agents retained (bridge threw before completing)",
    );
    assert.deepEqual(rec.resources.mcpServers, ["m1"], "mcp retained (bridge never ran)");
  });
});

// ──────────────────────────────────────────────────────────────────────────
// I4: enable failure threads InstallFailureCapture -> rollback-partial trailer
// ──────────────────────────────────────────────────────────────────────────
// I4 produces rollback-partials only when runInstallLedger's commit phase
// fails midway. Constructing that mid-commit-failure end-to-end requires the
// full install harness; the smaller pin here is that the capture-threading
// type contract holds: the existing fresh-enable test (CR-01) drives the
// happy path (capture stays empty, the row renders as `(installed)`), AND
// the ENBL-03 missing-clone test pins the non-rollback failure path.
// The non-empty-rollbackPartials shape is pinned by install-outcome.test.ts's
// `composeInstallFailureMessage` coverage; this test only exercises the
// I4 thread (capture argument provided) without asserting a rollback row.

test("I4: enable branch threads InstallFailureCapture into runInstallLedger (regression: empty capture leaves narrowEnableFailure path intact)", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // Drive the ENBL-03 missing-clone failure -- the capture is constructed
    // but stays empty (no commit phase ran), so the rendered row keeps the
    // catalog `(failed) {source missing}` byte form (regression-pin for the
    // I4 thread: providing the capture argument must not alter the
    // pre-commit failure shape).
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    // Empty rollbackPartials must NOT promote the reason to `rollback partial`.
    assert.match(notifications[0]!.message, /\(failed\) \{source missing\}/);
    assert.ok(
      !notifications[0]!.message.includes("rollback partial"),
      `empty capture must not render rollback-partial: ${notifications[0]!.message}`,
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// Y3 (PR #51): orchestrated overload narrows the return type to
// `Promise<EnableDisablePluginOutcome>` (no `| undefined`). The cascade in
// `applyPluginToggles` relied on this narrowing to drop its silent-vanish
// guard; a future regression that widens the orchestrated arm back to
// `| undefined` would re-introduce the lost row, so both shapes are pinned at
// the type level here.
// ──────────────────────────────────────────────────────────────────────────

test("Y3: orchestrated overload returns EnableDisablePluginOutcome (no | undefined) -- typecheck pin", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      disabled: false,
      version: "1.2.3",
    });
    const { ctx } = makeCtx(cwd);
    // The annotation is load-bearing: pre-Y3 the orchestrated arm returned
    // `Promise<EnableDisablePluginOutcome | undefined>` and this assignment
    // would fail typecheck (TS2322 -- `Outcome | undefined` not assignable to
    // `Outcome`). Post-Y3 the overload narrows the return so the assignment
    // succeeds without a non-null assertion or runtime guard.
    // act
    const outcome: EnableDisablePluginOutcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });
    // assert
    assert.equal(outcome.status, "disabled");
  });
});

test("Y3: standalone overload still returns | undefined -- typecheck pin", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, notifications } = makeCtx(cwd);
    // The standalone arm fires its own notify() and the caller has nothing to
    // consume; the overload pair preserves that shape so existing callers
    // (edge handlers) keep their current contract.
    // act
    const outcome: EnableDisablePluginOutcome | undefined = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "ghost-mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });
    // assert
    // @ts-expect-error -- standalone arm DOES carry `| undefined`; assigning
    // to a non-undefined type must remain a TS error so a regression that
    // widens the standalone arm to non-undefined (or narrows it the same way
    // as orchestrated) is caught at typecheck.
    const _narrow: EnableDisablePluginOutcome = outcome;
    void _narrow;
    assert.strictEqual(outcome, undefined);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A marketplace operation has failed.\n\n⊘ ghost-mp [user] (failed) {marketplace not added}",
        severity: "error",
      },
    ]);
  });
});

test("orchestrated mode enable-success returns { status: 'enabled', name, version } with zero notify calls", async () => {
  // A fresh enable against a disabled record returns the typed outcome with
  // the version pin preserved and fires no notifications: the reconcile
  // apply-cascade is the sole projection seam in orchestrated mode.
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "acme-plugins",
      pluginName: "foo-plugin",
      version: "1.2.3",
    });
    await writeFile(
      path.join(mpRoot, "plugins", "foo-plugin", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "kit", version: "1.2.3" }),
    );
    const { ctx, notifications } = makeCtx(cwd);
    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "acme-plugins",
      plugin: "foo-plugin",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.equal(notifications.length, 0, "orchestrated mode must not fire notifications");
    assert.equal(outcome.status, "enabled");
    if (outcome.status === "enabled") {
      assert.equal(outcome.name, "foo-plugin");
      assert.deepStrictEqual(outcome.componentNames, { from: "foo-plugin", to: "kit" });
      // ENBL-02: the version pin survives a disable -> enable cycle and
      // surfaces on the typed outcome so apply.ts can compose the
      // `(installed) v1.2.3` row in the reconcile cascade.
      assert.equal(outcome.version, "1.2.3");
    }
  });
});

const MCP_TOOL_HOOKS = {
  PreToolUse: [{ matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "echo" }] }],
};

function ledgerWithHookFacts(
  plugin: string,
  flags: AgentHookFlags & McpToolHookFlags,
): typeof runInstallLedger {
  return async (...args) => {
    const ledger = await runInstallLedger(...args);
    if (ledger.kind !== "installed" || ledger.summary.plugin !== plugin) {
      return ledger;
    }

    return { ...ledger, summary: { ...ledger.summary, ...flags } };
  };
}

test("enabling a partial plugin reports its skill agent hook separately from dropped hooks", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      unsupportedKind: "lspServers",
      hooksJson: {
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "future_type" }] }],
      },
      mcpServers: { server: { command: "node" } },
    });
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        runInstallLedger: ledgerWithHookFacts("foo", { skillAgentHook: true }),
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);
    const request = {
      ctx,
      cwd,
      marketplace: "mp",
      plugin: "foo",
      scope: "user",
      enable: true,
      run: runWithNothingLoaded(),
      notifications: { mode: "orchestrated" },
    } as const;

    // act
    const enabled = await enable(request);
    const committed = await readFile(statePath);
    const repeated = await enable(request);

    // assert
    assert.deepStrictEqual(enabled, {
      status: "enabled",
      name: "foo",
      version: "1.2.3",
      unsupported: ["hooks", "lspServers"],
      stagedAgents: true,
      stagedMcpServers: { kind: "mcp", runEvery: "both" },
    });
    assert.deepStrictEqual(repeated, { name: "foo", status: "skipped", reason: "already enabled" });
    assert.deepStrictEqual(await readFile(statePath), committed);
    assert.deepStrictEqual(notifications, []);
  });
});

test("D-RG14-04: enabling a plugin with an MCP tool hook and no server needs the adapter", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        runInstallLedger: ledgerWithHookFacts("foo", { mcpToolHook: true }),
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );

    // act
    const enabled = await enable({
      ctx: makeCtx(cwd).ctx,
      cwd,
      marketplace: "mp",
      plugin: "foo",
      scope: "user",
      enable: true,
      run: runWithNothingLoaded(),
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(enabled, {
      status: "enabled",
      name: "foo",
      version: "1.2.3",
      stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
    });
  });
});

for (const { mcpImplementation, summary, row } of [
  { mcpImplementation: "adapter", summary: [], row: "● foo v1.2.3 (installed)" },
  {
    mcpImplementation: "builtin",
    summary: ["A plugin operation needs attention.", ""],
    row: "◉ foo v1.2.3 (partially-installed) {unsupported hooks, requires pi-mcp-adapter}",
  },
  {
    mcpImplementation: "none",
    summary: ["A plugin operation needs attention.", ""],
    row: "● foo v1.2.3 (installed) {requires pi-mcp-adapter}",
  },
] as const) {
  test(`D-RG14-04: enabling a plugin with only an MCP tool hook needs no --partial with the MCP implementation ${mcpImplementation}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { mpRoot, statePath } = await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
        hooksJson: MCP_TOOL_HOOKS,
      });
      await rm(path.join(mpRoot, "plugins", "foo", "skills"), { recursive: true });
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabled({
        ctx,
        run: runWithSoftDeps({
          piSubagentsLoaded: false,
          mcpImplementation,
          workflowEngineLoaded: false,
        }),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(
        notifications.map(({ message }) => message),
        [[...summary, "● mp [user]", `  ${row}`, "", "/reload to pick up changes"].join("\n")],
      );
      const state = JSON.parse(await readFile(statePath, "utf8")) as {
        marketplaces: { mp: { plugins: { foo: Record<string, unknown> } } };
      };
      const { enabled, mcpToolHook, compatibility } = state.marketplaces.mp.plugins.foo;
      assert.deepStrictEqual(
        { enabled, mcpToolHook, compatibility },
        {
          enabled: true,
          mcpToolHook: true,
          compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
        },
      );
    });
  });
}

test("orchestrated enable returns every live degradation and companion signal without writing config", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, statePath } = await seedRealDisabledMarketplace(home, {
      hooksJson: {
        PreToolUse: [
          {
            hooks: [{ command: "echo orphan", rewakeMessage: "wake me", type: "command" }],
            matcher: "",
          },
        ],
      },
      malformedSkill: true,
      marketplaceName: "mp",
      mcpServers: { server: { args: ["server.js"], command: "node" } },
      pluginName: "foo",
      unsupportedKind: "lspServers",
      version: "1.2.3",
      withAgent: true,
    });
    const beforeState = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithSoftDeps({
        piSubagentsLoaded: true,
        mcpImplementation: "adapter",
        workflowEngineLoaded: false,
      }),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      degradedKinds: ["skill"],
      name: "foo",
      orphanRewake: true,
      stagedAgents: true,
      stagedMcpServers: { kind: "mcp", runEvery: "both" },
      stagingWarnings: [
        {
          kind: "hygiene",
          message: "[helper] source description was missing or empty -- using fallback",
        },
      ],
      status: "enabled",
      unsupported: ["lspServers"],
      version: "1.2.3",
    });
    assert.deepStrictEqual(notifications, []);
    assert.equal(await fileExists(baseConfigPath), false);
    assert.notStrictEqual(await readFile(statePath, "utf8"), beforeState);
  });
});

test("standalone enable renders the exact orphan-rewake byte form", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      hooksJson: {
        PreToolUse: [
          {
            hooks: [{ command: "echo orphan", rewakeMessage: "wake me", type: "command" }],
            matcher: "",
          },
        ],
      },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(outcome, undefined);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user]\n  ● foo v1.2.3 (installed) {orphan rewake}\n\n/reload to pick up changes",
      },
    ]);
    assert.doesNotMatch(notifications[0]!.message, /\n\nPlugin (?:enable|disable):/u);
  });
});

const SESSION_START_PROMPT_HOOKS = {
  SessionStart: [
    {
      hooks: [
        { command: "echo start", type: "command" },
        { prompt: "Check the session.", type: "prompt" },
      ],
    },
  ],
};

const POST_MODEL_SWITCH_OPUS_HOOKS = {
  PostModelSwitch: [{ hooks: [{ command: "echo switch", type: "command" }], matcher: "opus" }],
};

test("HTYP-01 / HEVT-02: orchestrated enable of a plugin with a prompt hook on SessionStart and a never-matching PostModelSwitch matcher carries both mismatches", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      hooksJson: { ...SESSION_START_PROMPT_HOOKS, ...POST_MODEL_SWITCH_OPUS_HOOKS },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      hookMatcherMismatch: true,
      hookTypeMismatch: true,
      name: "foo",
      status: "enabled",
      version: "1.2.3",
    });
  });
});

test("HTYP-01 / HEVT-02 / D-RG1-02: standalone enable names the hook type and matcher mismatches at info severity", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      hooksJson: { ...SESSION_START_PROMPT_HOOKS, ...POST_MODEL_SWITCH_OPUS_HOOKS },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user]\n  ● foo v1.2.3 (installed) {hook type mismatch, hook matcher mismatch}\n\n/reload to pick up changes",
      },
    ]);
  });
});

test("HTYP-01 / HEVT-02: standalone enable puts the hook type and matcher mismatches after orphan rewake and before the malformed tokens", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      hooksJson: {
        ...SESSION_START_PROMPT_HOOKS,
        ...POST_MODEL_SWITCH_OPUS_HOOKS,
        PreToolUse: [
          {
            hooks: [{ command: "echo orphan", rewakeMessage: "wake me", type: "command" }],
            matcher: "",
          },
        ],
      },
      malformedSkill: true,
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(
      notifications[0]!.message,
      /\(installed\) \{orphan rewake, hook type mismatch, hook matcher mismatch, malformed skill\}\n/u,
    );
    assert.equal(notifications[0]!.severity, "warning");
  });
});

test("orchestrated invalid local config returns an exact typed failure and leaves state unchanged", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { localConfigPath, statePath } = await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    await writeFile(localConfigPath, "{ invalid", "utf8");
    const beforeState = await readFile(statePath, "utf8");
    const expectedError = new Error(
      'Config file "claude-plugins.local.json" failed schema validation.',
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      local: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      cause: expectedError.message,
      error: expectedError,
      reason: "invalid manifest",
      status: "failed",
    });
    assert.deepStrictEqual(notifications, []);
    assert.strictEqual(await readFile(statePath, "utf8"), beforeState);
  });
});

test("orchestrated missing installed row returns an exact skipped outcome", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "seed",
    });
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { mp: { plugins: Record<string, unknown> } };
    };
    delete state.marketplaces.mp.plugins.seed;
    await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
    const beforeState = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, { name: "foo", reason: "not installed", status: "skipped" });
    assert.deepStrictEqual(notifications, []);
    assert.strictEqual(await readFile(statePath, "utf8"), beforeState);
  });
});

test("orchestrated enable failure returns the exact source classification and permits a clean retry", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { manifestPath, statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      omitFromManifest: true,
      pluginName: "foo",
      version: "1.2.3",
    });
    const beforeState = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const failure = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    await writeFile(
      manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [{ name: "foo", source: "./plugins/foo", version: "1.2.3" }],
      }),
    );
    const retry = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(failure.status, "failed");
    if (failure.status === "failed") {
      assert.deepStrictEqual(
        { cause: failure.cause, reason: failure.reason },
        {
          cause: 'Plugin "foo" not found in marketplace "mp".',
          reason: "unreadable",
        },
      );
    }

    assert.notStrictEqual(await readFile(statePath, "utf8"), beforeState);
    assert.deepStrictEqual(retry, { name: "foo", status: "enabled", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
  });
});

test("SCOPE-01 orchestrated mode -- a container one scope over returns the not-installed skip without notifying", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      cwd,
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
      scope: "project",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, { status: "skipped", name: "foo", reason: "not installed" });
    assert.deepStrictEqual(notifications, []);
  });
});

test("SCOPE-01: an explicit user request names the project scope the marketplace container sits in", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      cwd,
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
      scope: "project",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(outcome, undefined);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [user]\n" +
          "  ⊘ foo (skipped) {not installed, marketplace in project scope}",
        severity: "error",
      },
    ]);
  });
});

test("reports fresh and already-enabled project outcomes after releasing the lock", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await writeUserState(home, {
      cwd,
      disabled: true,
      marketplaceName: "mp",
      pluginName: "foo",
      scope: "project",
    });
    const folder = path.join(mpRoot, "plugins", "foo", ".claude-plugin");
    await mkdir(folder, { recursive: true });
    await writeFile(
      path.join(folder, "plugin.json"),
      JSON.stringify({ name: "foo", version: "1.2.3" }),
    );
    const { ctx, notifications } = makeCtx(cwd);
    const lock = locationsFor("project", cwd).stateLockFile;
    const completed: string[] = [];
    const operation: EnableDisablePluginOptions = {
      ctx,
      cwd,
      run: runWithNothingLoaded(),
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      onEnabled(scope, ownsOptions) {
        assert.equal(existsSync(lock), false);
        assert.equal(ownsOptions("foo", savedKey("foo@mp", mpRoot)), true);
        completed.push(scope);
      },
    };

    // act
    const enabled = await setPluginEnabled(operation);
    const repeated = await setPluginEnabled(operation);
    const disabled = await setPluginEnabled({ ...operation, enable: false });
    const applied = await setPluginEnabled({
      ...operation,
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual([enabled, repeated, disabled], [undefined, undefined, undefined]);
    assert.equal(applied.status, "enabled");
    assert.deepStrictEqual(notifications, [
      { message: "● mp [project]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
      { message: "● mp [project]\n  ⊘ foo (skipped) {already enabled}" },
      { message: "● mp [project]\n  ◍ foo v1.2.3 (disabled)\n\n/reload to pick up changes" },
    ]);
    assert.deepStrictEqual(completed, ["project", "project"]);
  });
});

test("a held project lock returns lock-held in orchestrated mode and succeeds after release", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      cwd,
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
      scope: "project",
    });
    const locations = locationsFor("project", cwd);
    const beforeState = await readFile(statePath, "utf8");
    const release = await lockfile.lock(locations.extensionRoot, {
      lockfilePath: locations.stateLockFile,
      realpath: false,
      retries: 0,
      stale: 10_000,
      update: 2_000,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const blocked = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "project",
    });
    const afterBlocked = await readFile(statePath, "utf8");
    await release();
    const retry = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "project",
    });

    // assert
    assert.equal(blocked.status, "failed");
    if (blocked.status === "failed") {
      assert.equal(blocked.reason, "lock held");
    }

    assert.strictEqual(afterBlocked, beforeState);
    assert.deepStrictEqual(retry, { name: "foo", status: "disabled", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
  });
});

test("FLR-01: a held project lock fails a standalone disable as lock held with its cause and changes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      cwd,
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
      scope: "project",
    });
    const locations = locationsFor("project", cwd);
    const beforeState = await readFile(statePath, "utf8");
    const release = await lockfile.lock(locations.extensionRoot, {
      lockfilePath: locations.stateLockFile,
      realpath: false,
      retries: 0,
      stale: 10_000,
      update: 2_000,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    try {
      await setPluginEnabled({
        ctx,
        cwd,
        enable: false,
        marketplace: "mp",
        run: runWithNothingLoaded(),
        plugin: "foo",
        scope: "project",
      });
    } finally {
      await release();
    }

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [project]\n" +
          "  ⊘ foo (failed) {lock held}\n" +
          "    cause: Another pi-claude-marketplace operation is in progress for project scope " +
          `(${locations.stateLockFile}). Retry after it completes. -> Lock file is already being held`,
        severity: "error",
      },
    ]);
    assert.strictEqual(await readFile(statePath, "utf8"), beforeState);
  });
});

test("a config-write failure leaves the state bytes unchanged and a standalone retry succeeds", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, statePath, mpRoot } = await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const beforeState = await readFile(statePath, "utf8");
    const writeError = Object.assign(new Error("config directory denied"), { code: "EACCES" });
    let configFailure: Error | undefined = writeError;
    let transactionFailure: Error | string | undefined;
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async withLockedStateTransaction(locations, run) {
        if (transactionFailure !== undefined) {
          return rejectUnknown(transactionFailure);
        }

        return withLockedStateTransaction(locations, run);
      },
      async writeConfigEntries(options) {
        if (configFailure !== undefined) {
          throw configFailure;
        }

        await writeAdoptingConfigEntries(options);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const first = makeCtx(cwd);

    // act
    const failure = await setPluginEnabledForOwner({
      ctx: first.ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterFailure = await readFile(statePath, "utf8");
    configFailure = undefined;
    transactionFailure = writeError;
    const typedFailure = await setPluginEnabledForOwner({
      ctx: first.ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    transactionFailure = "lock directory denied";
    const nonErrorFailure = await setPluginEnabledForOwner({
      ctx: first.ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    transactionFailure = undefined;
    const second = makeCtx(cwd);
    const retry = await setPluginEnabledForOwner({
      ctx: second.ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(failure, undefined);
    assert.deepStrictEqual(first.notifications, [
      {
        message:
          "A plugin operation has failed.\n\n● mp [user]\n  ⊘ foo (failed)\n    cause: config directory denied",
        severity: "error",
      },
    ]);
    assert.strictEqual(afterFailure, beforeState);
    assert.deepStrictEqual(typedFailure, {
      cause: writeError.message,
      error: writeError,
      reason: "permission denied",
      status: "failed",
    });
    assert.deepStrictEqual(nonErrorFailure, {
      cause: "lock directory denied",
      error: new Error("lock directory denied"),
      reason: "unreadable",
      status: "failed",
    });
    assert.equal(retry, undefined);
    assert.deepStrictEqual(second.notifications, [
      {
        message: "● mp [user]\n  ◍ foo v1.2.3 (disabled)\n\n/reload to pick up changes",
      },
    ]);
    assert.deepStrictEqual(await readConfig(baseConfigPath), {
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: false } },
      schemaVersion: 1,
    });
  });
});

test("a source-normalization failure without a path uses the disable context and default user scope", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { mp: { source: { kind: string; raw: string } } };
    };
    state.marketplaces.mp.source = { kind: "broken", raw: "opaque" };
    await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
    });

    // assert
    assert.equal(outcome, undefined);
    assert.deepStrictEqual(notifications, [
      {
        message:
          'A plugin operation has failed.\n\n● mp [user]\n  ⊘ foo (failed) {unreadable}\n    cause: state.json marketplace "mp" has malformed source object (missing kind/raw)',
        severity: "error",
      },
    ]);
  });
});

test("a non-Error state normalization failure is contained as a typed unreadable outcome", async (t) => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const originalParse: (text: string) => unknown = JSON.parse;
    t.mock.method(JSON, "parse", (text: string): unknown => {
      const parsed = originalParse(text);
      if (typeof parsed === "object" && parsed !== null && "marketplaces" in parsed) {
        const marketplaces = Reflect.get(parsed, "marketplaces");
        if (typeof marketplaces === "object" && marketplaces !== null && "mp" in marketplaces) {
          const marketplace = Reflect.get(marketplaces, "mp");
          if (typeof marketplace === "object" && marketplace !== null) {
            Object.defineProperty(marketplace, "source", {
              configurable: true,
              enumerable: true,
              get() {
                // eslint-disable-next-line @typescript-eslint/only-throw-error
                throw "source normalization denied";
              },
            });
          }
        }
      }

      return parsed;
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      cause: "source normalization denied",
      error: new Error("source normalization denied"),
      reason: "unreadable",
      status: "failed",
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("orchestrated enable normalizes a non-Error manifest read rejection and retries cleanly", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { manifestPath, statePath } = await seedRealDisabledMarketplace(home, {
      hooksJson: {
        PreToolUse: [{ hooks: [{ command: "echo retry", type: "command" }], matcher: "" }],
      },
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const manifestBytes = await readFile(manifestPath, "utf8");
    const beforeState = await readFile(statePath, "utf8");
    const runtime = createHooksRuntime();
    const hooksRouting = await populateRuntimeRoute(cwd, runtime, { command: "echo before" });
    const routesBefore = runtime.getRoutingBucket("PreToolUse");
    let rejectManifestRead = true;
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      runInstallLedger(...args) {
        if (rejectManifestRead) {
          return rejectUnknown("manifest read denied");
        }

        return runInstallLedger(...args);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(transaction, hooksRouting);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const failure = await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterFailure = await readFile(statePath, "utf8");
    const routesAfterFailure = runtime.getRoutingBucket("PreToolUse");
    rejectManifestRead = false;
    await writeFile(manifestPath, `${manifestBytes}\n`, "utf8");
    const retry = await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(failure, {
      cause: "manifest read denied",
      error: new Error("manifest read denied"),
      reason: "unreadable",
      status: "failed",
    });
    assert.strictEqual(afterFailure, beforeState);
    assert.deepStrictEqual(routesAfterFailure, routesBefore);
    assert.deepStrictEqual(retry, { name: "foo", status: "enabled", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo retry"],
    );
  });
});

test("orchestrated partial disable folds a removed hook after MCP cleanup fails", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      disabled: false,
      hooksOnly: true,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const locations = locationsFor("user", cwd);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: {
        mp: { plugins: { foo: { resources: { hooks: string[]; mcpServers: string[] } } } };
      };
    };
    state.marketplaces.mp.plugins.foo.resources.mcpServers = ["server"];
    await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
    await mkdir(path.join(locations.hooksDir, "foo"), { recursive: true });
    await writeFile(
      path.join(locations.hooksDir, "foo", "hooks.json"),
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo partial", type: "command" }], matcher: "" }],
      }),
    );
    await writeFile(
      locations.mcpAdapterJsonPath,
      JSON.stringify({ mcpServers: { server: { command: "node" } } }),
    );
    const runtime = createHooksRuntime();
    const hooksRouting = createHooksRouting(runtime, { readHooksJson });
    await hooksRouting.readAndCachePluginHooks({
      cwd,
      hooksJsonPath: path.join(locations.hooksDir, "foo", "hooks.json"),
      logPrefix: "partial-disable-owner-test",
      marketplace: "mp",
      plugin: "foo",
      prefix: "foo",
      installedAt: "2026-01-01T00:00:00.000Z",
      resolvedSource: asAbsolutePluginRoot(cwd),
      scope: "user",
      options: resolveOptions(undefined),
    });
    hooksRouting.rebuildRoutingTables();
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo partial"],
    );
    const mcpError = new Error("mcp cleanup denied");
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transactionFailingAfterHookDrop(mcpError),
      hooksRouting,
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const fallbackOutcome = await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    Object.assign(mcpError, { code: "EACCES" });
    const classifiedOutcome = await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(fallbackOutcome, {
      cause: mcpError.message,
      error: mcpError,
      reason: "unreadable",
      status: "failed",
    });
    assert.deepStrictEqual(classifiedOutcome, {
      cause: mcpError.message,
      error: mcpError,
      reason: "permission denied",
      status: "failed",
    });
    assert.deepStrictEqual(notifications, []);
    assert.deepStrictEqual(
      (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.foo?.resources,
      { agents: [], hooks: [], mcpServers: ["server"], prompts: [], skills: [], workflows: [] },
    );
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
    await assert.rejects(stat(path.join(locations.hooksDir, "foo", "hooks.json")), /ENOENT/);
  });
});

test("a partial disable preserves its committed fold when route publication fails", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      disabled: false,
      hooksOnly: true,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const locations = locationsFor("user", cwd);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: {
        mp: { plugins: { foo: { resources: { hooks: string[]; mcpServers: string[] } } } };
      };
    };
    state.marketplaces.mp.plugins.foo.resources.mcpServers = ["server"];
    await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
    await mkdir(path.join(locations.hooksDir, "foo"), { recursive: true });
    const hooksJsonPath = path.join(locations.hooksDir, "foo", "hooks.json");
    await writeFile(
      hooksJsonPath,
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo partial", type: "command" }], matcher: "" }],
      }),
    );
    await writeFile(
      locations.mcpAdapterJsonPath,
      JSON.stringify({ mcpServers: { server: { command: "node" } } }),
    );
    const runtime = createHooksRuntime();
    const hooksRouting = createHooksRouting(runtime, { readHooksJson });
    await hooksRouting.readAndCachePluginHooks({
      cwd,
      hooksJsonPath,
      logPrefix: "partial-disable-routing-failure-test",
      marketplace: "mp",
      plugin: "foo",
      prefix: "foo",
      installedAt: "2026-01-01T00:00:00.000Z",
      resolvedSource: asAbsolutePluginRoot(cwd),
      scope: "user",
      options: resolveOptions(undefined),
    });
    hooksRouting.rebuildRoutingTables();
    const failingRouting: HooksRouting = {
      ...hooksRouting,
      rebuildRoutingTables(): void {
        throw new Error("routing rebuild denied");
      },
    };
    const mcpError = new Error("mcp cleanup denied");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await createSetPluginEnabled(
      transactionFailingAfterHookDrop(mcpError),
      failingRouting,
    )({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, {
      cause: mcpError.message,
      error: mcpError,
      reason: "unreadable",
      status: "failed",
    });
    assert.deepStrictEqual(notifications, []);
    assert.deepStrictEqual(
      (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.foo?.resources,
      { agents: [], hooks: [], mcpServers: ["server"], prompts: [], skills: [], workflows: [] },
    );
    await assert.rejects(stat(hooksJsonPath), /ENOENT/);
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo partial"],
    );
  });
});

test("a clean disable remains successful when the hooks cache rebuild throws", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await writeUserState(home, {
      disabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
    });
    const runtime = createHooksRuntime();
    const hooksRouting = await populateRuntimeRoute(cwd, runtime, { command: "echo active" });
    const failingRouting: HooksRouting = {
      ...hooksRouting,
      rebuildRoutingTables(): void {
        throw new Error("routing rebuild denied");
      },
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await createEnableOperation(failingRouting)({
      ctx,
      cwd,
      enable: false,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(outcome, { name: "foo", status: "disabled", version: "1.2.3" });
    assert.deepStrictEqual(notifications, []);
    assert.equal(
      (await loadState(locationsFor("user", cwd).extensionRoot)).marketplaces.mp?.plugins.foo
        ?.enabled,
      false,
    );
    assert.notEqual(await readFile(statePath, "utf8"), "");
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo active"],
    );
  });
});

test("standalone enable exposes ordered rollback partials and retries without duplicate artifacts", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      hooksJson: {
        PreToolUse: [{ hooks: [{ command: "echo hook", type: "command" }], matcher: "" }],
      },
      marketplaceName: "mp",
      mcpServers: { server: { command: "node" } },
      pluginName: "foo",
      version: "1.2.3",
    });
    const locations = locationsFor("user", cwd);
    const beforeState = await readFile(statePath, "utf8");
    const runtime = createHooksRuntime();
    const mcpFailure = new Error("mcp staging denied");
    const hookRollbackFailure = new Error("hook rollback denied");
    let failedRuns = 0;
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, ledgerLocations, options, capture) {
        failedRuns += 1;
        if (failedRuns === 1) {
          assert.ok(capture !== undefined);
          capture.version = "1.2.3";
          capture.rollbackPartials = [
            { cause: hookRollbackFailure, msg: hookRollbackFailure.message, phase: "hooks" },
            { msg: "skill rollback denied", phase: "skills" },
          ];
          throw new Error(mcpFailure.message, { cause: mcpFailure });
        }

        if (failedRuns === 2) {
          assert.ok(capture !== undefined);
          capture.version = "1.2.3";
          capture.rollbackPartials = [{ msg: "skill rollback denied", phase: "skills" }];
          throw new Error("skill rollback denied");
        }

        return runInstallLedger(state, ledgerLocations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(runtime, { readHooksJson }),
    );
    const first = makeCtx(cwd);

    // act
    const failure = await setPluginEnabledForOwner({
      ctx: first.ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterFailure = await readFile(statePath, "utf8");
    const routesAfterFailure = runtime.getRoutingBucket("PreToolUse");
    const typedFailure = await setPluginEnabledForOwner({
      ctx: first.ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const second = makeCtx(cwd);
    const retry = await setPluginEnabledForOwner({
      ctx: second.ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "adapter",
        workflowEngineLoaded: false,
      }),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.equal(failure, undefined);
    assert.strictEqual(afterFailure, beforeState);
    assert.deepStrictEqual(routesAfterFailure, []);
    assert.equal(first.notifications.length, 1);
    assert.equal(first.notifications[0]?.severity, "error");
    assert.equal(
      first.notifications[0]?.message,
      [
        "A plugin operation has failed.",
        "",
        "● mp [user]",
        "  ⊘ foo v1.2.3 (failed) {rollback partial}",
        "    cause: mcp staging denied -> mcp staging denied",
        "    [hooks] (rollback failed)",
        "      cause: hook rollback denied",
        "    [skills] (rollback failed)",
      ].join("\n"),
    );
    assert.equal(typedFailure.status, "failed");
    if (typedFailure.status === "failed") {
      assert.deepStrictEqual(
        { cause: typedFailure.cause, reason: typedFailure.reason },
        { cause: "skill rollback denied", reason: "rollback partial" },
      );
    }

    assert.equal(retry, undefined);
    assert.deepStrictEqual(second.notifications, [
      {
        message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes",
      },
    ]);
    const state = await loadState(locations.extensionRoot);
    assert.deepStrictEqual(state.marketplaces.mp?.plugins.foo?.resources, {
      agents: [],
      hooks: ["foo"],
      mcpServers: ["server"],
      prompts: [],
      skills: ["foo-s1"],
      workflows: [],
    });
    assert.deepStrictEqual(await readdir(locations.skillsTargetDir), ["foo-s1"]);
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo hook"],
    );
  });
});

// ──────────────────────────────────────────────────────────────────────────
// DFEN-07 / D-103-10 / D-103-11: an explicit enable outlives the lifecycle
// ──────────────────────────────────────────────────────────────────────────

test("DFEN-07 / D-103-10 / D-103-11: an explicit enable of a BASE-declared plugin survives reload, update and reinstall", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, manifestPath, mpRoot } = await seedRealDisabledMarketplace(home, {
      configSeed: { entry: { enabled: false }, file: "base" },
      defaultEnabled: false,
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.0.0",
    });
    const locations = locationsFor("user", cwd);
    const observe = async (): Promise<{
      enabled: boolean | undefined;
      merged: { source: "base" | "local"; declaredEnabled: boolean } | undefined;
      skills: string[];
      version: string | undefined;
    }> => {
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.foo;
      return {
        enabled: record?.enabled,
        merged: await readMergedUserPluginEntry(cwd, "foo@mp"),
        skills: await readdir(locations.skillsTargetDir),
        version: record?.version,
      };
    };

    const initialState = await loadState(locations.extensionRoot);
    const initialMerged = await readMergedUserPluginEntry(cwd, "foo@mp");
    const enableContext = makeCtx(cwd);
    const firstReload = makeCtx(cwd);
    const updateContext = makeCtx(cwd);
    const reinstallContext = makeCtx(cwd);
    const secondReload = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx: enableContext.ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterEnable = await observe();
    const declaringConfig = await readConfig(baseConfigPath);
    await applyReconcile({
      ctx: firstReload.ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "user",
      completionCache: createCompletionCache(),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    });
    const afterFirstReload = await observe();
    await writeFile(
      manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { defaultEnabled: false, name: "foo", source: "./plugins/foo", version: "2.0.0" },
        ],
      }),
    );
    await writeFile(
      path.join(mpRoot, "plugins", "foo", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "foo", version: "2.0.0" }),
    );
    await createUpdatePlugins()({
      ctx: updateContext.ctx,
      cwd,
      run: runWithNothingLoaded(),
      scope: "user",
      target: { kind: "plugin", marketplace: "mp", plugin: "foo" },
    });
    const afterUpdate = await observe();
    await createReinstallPlugin()({
      ctx: reinstallContext.ctx,
      cwd,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterReinstall = await observe();
    await applyReconcile({
      ctx: secondReload.ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "user",
      completionCache: createCompletionCache(),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    });
    const afterSecondReload = await observe();

    // assert
    assert.deepStrictEqual(
      {
        enabled: initialState.marketplaces.mp?.plugins.foo?.enabled,
        merged: initialMerged,
      },
      { enabled: false, merged: { declaredEnabled: false, source: "base" } },
    );
    assert.deepStrictEqual(afterEnable, {
      enabled: true,
      merged: { declaredEnabled: true, source: "base" },
      skills: ["foo-s1"],
      version: "1.0.0",
    });
    assert.deepStrictEqual(declaringConfig, {
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: true } },
      schemaVersion: 1,
    });
    assert.deepStrictEqual(firstReload.notifications, [{ message: "Apply: nothing to change." }]);
    assert.deepStrictEqual(afterFirstReload, afterEnable);
    assert.deepStrictEqual(afterUpdate, {
      enabled: true,
      merged: { declaredEnabled: true, source: "base" },
      skills: ["foo-s1"],
      version: "2.0.0",
    });
    assert.deepStrictEqual(afterReinstall, afterUpdate);
    assert.deepStrictEqual(secondReload.notifications, [{ message: "Apply: nothing to change." }]);
    assert.deepStrictEqual(afterSecondReload, afterUpdate);
    assert.equal(enableContext.notifications.length, 1);
    assert.equal(updateContext.notifications.length, 1);
    assert.equal(reinstallContext.notifications.length, 1);
  });
});

test("DFEN-07 / D-103-10 / D-103-11: an explicit enable with --local of a plugin the local layer declares survives reload, update and reinstall", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { localConfigPath, baseConfigPath, manifestPath, mpRoot } =
      await seedRealDisabledMarketplace(home, {
        configSeed: { entry: { enabled: false }, file: "local" },
        defaultEnabled: false,
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.0.0",
      });
    const locations = locationsFor("user", cwd);
    const observe = async (): Promise<{
      enabled: boolean | undefined;
      merged: { source: "base" | "local"; declaredEnabled: boolean } | undefined;
      skills: string[];
      version: string | undefined;
    }> => {
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.foo;
      return {
        enabled: record?.enabled,
        merged: await readMergedUserPluginEntry(cwd, "foo@mp"),
        skills: await readdir(locations.skillsTargetDir),
        version: record?.version,
      };
    };

    const initialState = await loadState(locations.extensionRoot);
    const initialMerged = await readMergedUserPluginEntry(cwd, "foo@mp");
    const enableContext = makeCtx(cwd);
    const firstReload = makeCtx(cwd);
    const updateContext = makeCtx(cwd);
    const reinstallContext = makeCtx(cwd);
    const secondReload = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx: enableContext.ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
      local: true,
    });
    const afterEnable = await observe();
    const declaringConfig = await readConfig(localConfigPath);
    const baseExistsAfterEnable = await fileExists(baseConfigPath);
    await applyReconcile({
      ctx: firstReload.ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "user",
      completionCache: createCompletionCache(),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    });
    const afterFirstReload = await observe();
    const baseExistsAfterReload = await fileExists(baseConfigPath);
    await writeFile(
      manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { defaultEnabled: false, name: "foo", source: "./plugins/foo", version: "2.0.0" },
        ],
      }),
    );
    await writeFile(
      path.join(mpRoot, "plugins", "foo", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "foo", version: "2.0.0" }),
    );
    await createUpdatePlugins()({
      ctx: updateContext.ctx,
      cwd,
      run: runWithNothingLoaded(),
      scope: "user",
      target: { kind: "plugin", marketplace: "mp", plugin: "foo" },
      local: true,
    });
    const afterUpdate = await observe();
    const baseExistsAfterUpdate = await fileExists(baseConfigPath);
    await createReinstallPlugin()({
      ctx: reinstallContext.ctx,
      cwd,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });
    const afterReinstall = await observe();
    const baseExistsAfterReinstall = await fileExists(baseConfigPath);
    await applyReconcile({
      ctx: secondReload.ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "user",
      completionCache: createCompletionCache(),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    });
    const afterSecondReload = await observe();

    // assert
    assert.deepStrictEqual(
      {
        enabled: initialState.marketplaces.mp?.plugins.foo?.enabled,
        merged: initialMerged,
      },
      { enabled: false, merged: { declaredEnabled: false, source: "local" } },
    );
    assert.deepStrictEqual(afterEnable, {
      enabled: true,
      merged: { declaredEnabled: true, source: "local" },
      skills: ["foo-s1"],
      version: "1.0.0",
    });
    assert.deepStrictEqual(declaringConfig, {
      marketplaces: { mp: { source: mpRoot } },
      plugins: { "foo@mp": { enabled: true } },
      schemaVersion: 1,
    });
    assert.equal(baseExistsAfterEnable, false);
    assert.deepStrictEqual(firstReload.notifications, [{ message: "Apply: nothing to change." }]);
    assert.deepStrictEqual(afterFirstReload, afterEnable);
    // FIX-02: the local config declares every record, so the reload writes no
    // base config.
    assert.equal(baseExistsAfterReload, false);
    assert.deepStrictEqual(afterUpdate, {
      enabled: true,
      merged: { declaredEnabled: true, source: "local" },
      skills: ["foo-s1"],
      version: "2.0.0",
    });
    // D-MF-03: the local config declares the plugin, so neither the update with
    // --local nor the flagless reinstall writes a base config.
    assert.equal(baseExistsAfterUpdate, false);
    assert.deepStrictEqual(afterReinstall, afterUpdate);
    assert.equal(baseExistsAfterReinstall, false);
    assert.deepStrictEqual(secondReload.notifications, [{ message: "Apply: nothing to change." }]);
    assert.deepStrictEqual(afterSecondReload, afterUpdate);
    assert.equal(enableContext.notifications.length, 1);
    assert.equal(updateContext.notifications.length, 1);
    assert.equal(reinstallContext.notifications.length, 1);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// EDEP-01 / EDEP-03: the enable cascade
// ──────────────────────────────────────────────────────────────────────────

/**
 * A single seeded plugin record, disabled or enabled, pointing at a real
 * on-disk plugin root.
 */
function edepCascadeRecord(opts: {
  readonly resolvedSource: string;
  readonly version: string;
  readonly enabled: boolean;
}): {
  version: string;
  resolvedSource: string;
  compatibility: {
    installable: boolean;
    notes: string[];
    supported: string[];
    unsupported: string[];
  };
  resources: {
    skills: string[];
    prompts: string[];
    agents: string[];
    mcpServers: string[];
    hooks: string[];
    workflows: string[];
  };
  enabled: boolean;
  provenance: "explicit";
  installedAt: string;
  updatedAt: string;
  hookEntries: [];
  mcpServerConfigs: [];
  mcpBundle: false;
  dependencyDisabled: boolean;
  userConfig: null;
  compatibilityBasis: "neutral";
} {
  return {
    version: opts.version,
    resolvedSource: opts.resolvedSource,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: opts.enabled,
    provenance: "explicit",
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

/** Write one plugin's real on-disk root: a `plugin.json` plus one skill. */
async function writeEdepPluginRoot(
  pluginRoot: string,
  opts: { readonly name: string; readonly version: string; readonly dependencies?: unknown },
): Promise<void> {
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: opts.name,
      version: opts.version,
      ...(opts.dependencies !== undefined && { dependencies: opts.dependencies }),
    }),
  );
  const skillDir = path.join(pluginRoot, "skills", "s1");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: s1\n---\n\nBody.\n");
}

/**
 * Two REAL on-disk marketplaces in the user scope: "official" holding the
 * disabled root `helper`, and "tools" holding its dependency `formatter` --
 * declared or not, disabled or not, per the case. Mirrors
 * `seedRealDisabledMarketplace`'s single-plugin shape, extended to a second
 * marketplace so EDEP-01's cross-marketplace member key
 * (`formatter@tools`) is a REAL closure member, not a synthetic one.
 */
async function seedEnableCascadeFixture(
  home: string,
  opts: {
    readonly declareDependency: boolean;
    readonly dependencyEnabled?: boolean;
    /**
     * D-PL2-06: record `helper` at a commit whose per-commit clone under the
     * scope's `plugin-clones/` declares `formatter@tools`, whatever the
     * catalog tree declares.
     */
    readonly installedCopyDeclaresDependency?: true;
  },
): Promise<{
  statePath: string;
  baseConfigPath: string;
  localConfigPath: string;
  scopeRoot: string;
}> {
  const scopeRoot = path.join(home, ".pi", "agent");
  const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
  await mkdir(extRoot, { recursive: true });

  const officialRoot = path.join(home, "official-src");
  const helperRoot = path.join(officialRoot, "plugins", "helper");
  await writeEdepPluginRoot(helperRoot, {
    name: "helper",
    version: "1.0.0",
    ...(opts.declareDependency && {
      dependencies: [{ name: "formatter", marketplace: "tools" }],
    }),
  });
  const officialManifestPath = path.join(officialRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(officialManifestPath), { recursive: true });
  const officialCatalog = JSON.stringify({
    name: "official",
    owner: { name: "fixtures" },
    plugins: [{ name: "helper", source: "./plugins/helper", version: "1.0.0" }],
  });
  await writeFile(officialManifestPath, officialCatalog);

  const toolsRoot = path.join(home, "tools-src");
  const formatterRoot = path.join(toolsRoot, "plugins", "formatter");
  await writeEdepPluginRoot(formatterRoot, { name: "formatter", version: "2.1.0" });
  const toolsManifestPath = path.join(toolsRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(toolsManifestPath), { recursive: true });
  const toolsCatalog = JSON.stringify({
    name: "tools",
    owner: { name: "fixtures" },
    plugins: [{ name: "formatter", source: "./plugins/formatter", version: "2.1.0" }],
  });
  await writeFile(toolsManifestPath, toolsCatalog);

  const helperClone = path.join(extRoot, "plugin-clones", "acme-helper", "0123456");
  if (opts.installedCopyDeclaresDependency !== undefined) {
    await writeEdepPluginRoot(helperClone, {
      name: "helper",
      version: "1.0.0",
      dependencies: [{ name: "formatter", marketplace: "tools" }],
    });
  }

  const statePath = path.join(extRoot, "state.json");
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      official: {
        name: "official",
        scope: "user",
        source: { kind: "path" as const, raw: officialRoot, logical: officialRoot },
        addedFromCwd: home,
        marketplaceRoot: officialRoot,
        manifestPath: officialManifestPath,
        lastSuccessfulManifest: officialCatalog,
        plugins: {
          helper: {
            ...edepCascadeRecord({
              resolvedSource:
                opts.installedCopyDeclaresDependency === undefined ? helperRoot : helperClone,
              version: "1.0.0",
              enabled: false,
            }),
            ...(opts.installedCopyDeclaresDependency !== undefined && {
              resolvedSha: "0123456789abcdef0123456789abcdef01234567",
            }),
          },
        },
      },
      tools: {
        name: "tools",
        scope: "user",
        source: { kind: "path" as const, raw: toolsRoot, logical: toolsRoot },
        addedFromCwd: home,
        marketplaceRoot: toolsRoot,
        manifestPath: toolsManifestPath,
        lastSuccessfulManifest: toolsCatalog,
        plugins: {
          formatter: edepCascadeRecord({
            resolvedSource: formatterRoot,
            version: "2.1.0",
            enabled: opts.dependencyEnabled ?? false,
          }),
        },
      },
    },
  };
  await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
  return {
    statePath,
    baseConfigPath: path.join(scopeRoot, "claude-plugins.json"),
    localConfigPath: path.join(scopeRoot, "claude-plugins.local.json"),
    scopeRoot,
  };
}

interface EdepStateShape {
  marketplaces: Record<string, { plugins: Record<string, { enabled: boolean }> }>;
}

test("D-P3-13 / D-MB-06: enabling a plugin under Pi's built-in MCP turns on its disabled dependency with an sse server without --partial", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEnableCascadeFixture(home, {
      declareDependency: true,
      dependencyEnabled: false,
    });
    await writeFile(
      path.join(home, "tools-src", "plugins", "formatter", ".mcp.json"),
      JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "builtin",
        workflowEngineLoaded: false,
      }),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● formatter@tools v2.1.0 (installed) {dependency enabled, requires pi-mcp-adapter}",
          "  ● helper v1.0.0 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.tools!.plugins.formatter!.enabled, true);
  });
});

test("D-RG14-04: enabling a plugin under Pi's built-in MCP turns on its disabled dependency with an MCP tool hook without --partial", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEnableCascadeFixture(home, {
      declareDependency: true,
      dependencyEnabled: false,
    });
    const hooksDir = path.join(home, "tools-src", "plugins", "formatter", "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(path.join(hooksDir, "hooks.json"), JSON.stringify(MCP_TOOL_HOOKS));
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "builtin",
        workflowEngineLoaded: false,
      }),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● formatter@tools v2.1.0 (installed) {dependency enabled, requires pi-mcp-adapter}",
          "  ● helper v1.0.0 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.tools!.plugins.formatter!.enabled, true);
  });
});

for (const { source, flags, marker } of [
  { source: "agent hook", flags: { agentHook: true }, marker: "requires pi-subagents" },
  { source: "MCP tool hook", flags: { mcpToolHook: true }, marker: "requires pi-mcp-adapter" },
] as const) {
  test(`enabling a dependency with a plugin ${source} marks only the dependency`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      await seedEnableCascadeFixture(home, { declareDependency: true, dependencyEnabled: false });
      const enable = createSetPluginEnabled(
        {
          ...REAL_ENABLE_DISABLE_TRANSACTION,
          runInstallLedger: ledgerWithHookFacts("formatter", flags),
        },
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await enable({
        ctx,
        cwd,
        enable: true,
        marketplace: "official",
        plugin: "helper",
        run: runWithNothingLoaded(),
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● official [user]",
            `  ● formatter@tools v2.1.0 (installed) {dependency enabled, ${marker}}`,
            "  ● helper v1.0.0 (installed)",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        },
      ]);
    });
  });
}

test("HMAT-01: enabling a plugin turns on a dependency whose only hook listens to SubagentStop and names pi-subagents on its row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEnableCascadeFixture(home, {
      declareDependency: true,
      dependencyEnabled: false,
    });
    const hooksDir = path.join(home, "tools-src", "plugins", "formatter", "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(
      path.join(hooksDir, "hooks.json"),
      JSON.stringify({
        SubagentStop: [{ hooks: [{ command: "echo stopped", type: "command" }] }],
      }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● formatter@tools v2.1.0 (installed) {dependency enabled, requires pi-subagents}",
          "  ● helper v1.0.0 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
  });
});

test("EDEP-01 / EDEP-03: enabling a plugin turns on its one disabled dependency and reports both rows", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath, localConfigPath } = await seedEnableCascadeFixture(home, {
      declareDependency: true,
      dependencyEnabled: false,
    });
    await writeEdepPluginRoot(path.join(home, "tools-src", "plugins", "formatter"), {
      name: "kit",
      version: "2.1.0",
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert: one notification, two rows, the member sorted before the root.
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ● formatter@tools v2.1.0 (installed) {dependency enabled}",
        "    component names: formatter: → kit:",
        "  ● helper v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );

    // Both records end enabled.
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.helper!.enabled, true);
    assert.equal(state.marketplaces.tools!.plugins.formatter!.enabled, true);

    // D-04-02: only the plugin the user named reaches the config write --
    // neither config file gains a key for the cascade member.
    assert.equal(await fileExists(localConfigPath), false);
    const cfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepEqual(Object.keys(cfg.plugins ?? {}), ["helper@official"]);
  });
});

test("D-PL2-06: enabling a root pinned to a commit turns on the dependency its installed copy declares, though its catalog entry declares none", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEnableCascadeFixture(home, {
      declareDependency: false,
      dependencyEnabled: false,
      installedCopyDeclaresDependency: true,
    });
    const { ctx, notifications } = makeCtx(cwd);
    // The fixture's catalog tree is no git checkout, so the ledger
    // materializes it without the recorded commit; the closure, decided
    // before any ledger runs, is what this case observes.
    const enable = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        runInstallLedger(state, locations, { sourcePinOverride: _pin, ...options }, capture) {
          return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(
            state,
            locations,
            options,
            capture,
          );
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      notifications.map((notification) => notification.message),
      [
        [
          "● official [user]",
          "  ● formatter@tools v2.1.0 (installed) {dependency enabled}",
          "  ● helper v1.0.0 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      ],
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.helper!.enabled, true);
    assert.equal(state.marketplaces.tools!.plugins.formatter!.enabled, true);
  });
});

for (const mode of ["json", "rpc"]) {
  test(`joins delegated installation under the enable invocation in ${mode}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { statePath } = await seedEnableCascadeFixture(home, {
        declareDependency: true,
        dependencyEnabled: false,
      });
      const capture = createJsonCapture();
      const events: unknown[] = [];
      const origin = {
        kind: "command",
        commandId: "plugin enable",
        invocationId: "enable-run",
      } as const;
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        get ui() {
          return capture.ui;
        },
      };
      const run = openNotificationRun(
        {
          getAllTools: () => [],
          getCommands: () => [],
          appendEntry(customType, payload) {
            capture.entrySink.appendEntry(customType, payload);
            events.push({ customType, payload });
          },
        },
        origin,
      );
      let started!: () => void;
      const installStarted = new Promise<void>((resolve) => {
        started = resolve;
      });
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const transaction: EnableDisableTransaction = {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        async runInstallLedger(state, locations, options, failureCapture) {
          events.push(options.plugin);
          started();
          await pending;
          return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(
            state,
            locations,
            options,
            failureCapture,
          );
        },
      };
      const enable = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const entry = {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin,
          kind: "cascade",
          severity: "info",
          needsReload: true,
          marketplaces: [
            {
              name: "official",
              scope: "user",
              plugins: [
                {
                  name: "formatter@tools",
                  id: "formatter@tools",
                  scope: "user",
                  status: "installed",
                  version: "2.1.0",
                  reasons: ["dependency enabled"],
                },
                {
                  name: "helper",
                  id: "helper@official",
                  scope: "user",
                  status: "installed",
                  version: "1.0.0",
                  reasons: [],
                },
              ],
            },
          ],
        },
      };

      // act
      const enabling = enable({
        ctx,
        run,
        cwd,
        marketplace: "official",
        plugin: "helper",
        enable: true,
        scope: "user",
      }).then(() => {
        events.push("settled");
      });
      await installStarted;
      const beforeRelease = [...events];
      release();
      await enabling;

      // assert
      assert.deepStrictEqual(beforeRelease, ["formatter"]);
      assert.deepStrictEqual(events, ["formatter", "helper", entry, "settled"]);
      assert.deepStrictEqual(capture.entries, [entry]);
      const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
      assert.strictEqual(state.marketplaces.official!.plugins.helper!.enabled, true);
      assert.strictEqual(state.marketplaces.tools!.plugins.formatter!.enabled, true);
      capture.assertValid();
    });
  });
}

test("EDEP-03: an already-enabled dependency renders (skipped) {already enabled} and its record is untouched", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEnableCascadeFixture(home, {
      declareDependency: true,
      dependencyEnabled: true,
    });
    const before = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { tools: { plugins: { formatter: { updatedAt: string } } } };
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ⊘ formatter@tools v2.1.0 (skipped) {already enabled}",
        "  ● helper v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );

    const after = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { tools: { plugins: { formatter: { updatedAt: string } } } };
    };
    assert.equal(
      after.marketplaces.tools.plugins.formatter.updatedAt,
      before.marketplaces.tools.plugins.formatter.updatedAt,
    );
  });
});

test("EDEP-01 empty edge: a root declaring no dependencies enables byte-identically to the plain enable-fresh row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEnableCascadeFixture(home, {
      declareDependency: false,
      dependencyEnabled: false,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "helper",
      enable: true,
      scope: "user",
    });

    // assert: one row, byte-identical to the catalog `enable-fresh` state.
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      ["● official [user]", "  ● helper v1.0.0 (installed)", "", "/reload to pick up changes"].join(
        "\n",
      ),
    );

    // The undeclared dependency's own record is never touched.
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.tools!.plugins.formatter!.enabled, false);
  });
});

/**
 * One marketplace "official" holding several REAL on-disk plugins, some of
 * which declare others as dependencies -- for the depth-2, diamond, cycle
 * and consequence-marker cases, which all stay within one scope and one
 * marketplace. `opts.scope` (default "user") and `opts.cwd` let a caller seed
 * a SECOND graph in the OTHER scope from the same `home`, for the D-05-05
 * cross-scope guard case -- the two graphs' marketplace clones live under
 * distinct `mpRoot`s so seeding both from one `home` cannot collide.
 */
async function seedEdepGraph(
  home: string,
  plugins: readonly {
    readonly name: string;
    readonly version: string;
    readonly dependencies?: readonly {
      readonly name: string;
      readonly marketplace?: string;
      readonly sha?: string;
    }[];
    readonly enabled: boolean;
    readonly dependencyDisabled?: true;
  }[],
  opts: { readonly scope?: "user" | "project"; readonly cwd?: string } = {},
): Promise<{ statePath: string; baseConfigPath: string; scopeRoot: string; mpRoot: string }> {
  const scope = opts.scope ?? "user";
  const scopeRoot =
    scope === "user"
      ? path.join(home, ".pi", "agent")
      : locationsFor("project", opts.cwd ?? home).scopeRoot;
  const extRoot = path.join(scopeRoot, "pi-claude-marketplace");
  await mkdir(extRoot, { recursive: true });
  const mpRoot = path.join(home, `official-src-${scope}`);
  await mkdir(path.join(mpRoot, ".claude-plugin"), { recursive: true });

  const pluginRecords: Record<string, ReturnType<typeof edepCascadeRecord>> = {};
  const manifestPlugins: unknown[] = [];
  for (const plugin of plugins) {
    const pluginRoot = path.join(mpRoot, "plugins", plugin.name);
    await writeEdepPluginRoot(pluginRoot, {
      name: plugin.name,
      version: plugin.version,
      ...(plugin.dependencies !== undefined && { dependencies: plugin.dependencies }),
    });
    manifestPlugins.push({
      name: plugin.name,
      source: `./plugins/${plugin.name}`,
      version: plugin.version,
    });
    const record = edepCascadeRecord({
      resolvedSource: pluginRoot,
      version: plugin.version,
      enabled: plugin.enabled,
    });
    pluginRecords[plugin.name] =
      plugin.dependencyDisabled === true ? { ...record, dependencyDisabled: true } : record;
  }

  const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.stringify({
    name: "official",
    owner: { name: "fixtures" },
    plugins: manifestPlugins,
  });
  await writeFile(manifestPath, catalog);

  const statePath = path.join(extRoot, "state.json");
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      official: {
        name: "official",
        scope,
        source: { kind: "path" as const, raw: mpRoot, logical: mpRoot },
        addedFromCwd: home,
        marketplaceRoot: mpRoot,
        manifestPath,
        lastSuccessfulManifest: catalog,
        plugins: pluginRecords,
      },
    },
  };
  await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
  return {
    statePath,
    baseConfigPath: path.join(scopeRoot, "claude-plugins.json"),
    scopeRoot,
    mpRoot,
  };
}

/** Moves `helper` under an outer key that differs from its recorded marketplace name. */
async function moveHelperToAliasedMarketplace(
  statePath: string,
  dependencyDisabled?: true,
): Promise<void> {
  const state = JSON.parse(await readFile(statePath, "utf8")) as ExtensionState;
  const official = state.marketplaces["official"]!;
  const helper = official.plugins["helper"]!;
  delete official.plugins["helper"];
  state.marketplaces["alias"] = {
    ...official,
    name: "tools",
    plugins: {
      helper: dependencyDisabled === true ? { ...helper, dependencyDisabled } : helper,
    },
  };
  await writeFile(statePath, JSON.stringify(state, null, 2), "utf8");
}

test("EDEP-01: depth-2 transitivity enables the whole chain in dependency-first order", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", dependencies: [{ name: "c" }], enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    const callOrder: string[] = [];
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        callOrder.push(options.plugin);
        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepEqual(callOrder, ["c", "b", "a"]);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, true);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, true);
    assert.equal(state.marketplaces.official!.plugins.c!.enabled, true);
  });
});

test("EDEP-01: a diamond shares its member once", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", dependencies: [{ name: "d" }], enabled: false },
      { name: "c", version: "1.0.0", dependencies: [{ name: "d" }], enabled: false },
      { name: "d", version: "1.0.0", enabled: false },
    ]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    const rows = notifications[0]!.message.split("\n").filter((line) => line.startsWith("  "));
    assert.equal(rows.length, 4);
    const dRows = rows.filter((line) => line.includes("d@official"));
    assert.equal(dRows.length, 1);
  });
});

test("EDEP-01: a declared dependency that is not installed refuses the enable and writes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "formatter", marketplace: "tools" }],
        enabled: false,
      },
    ]);
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a (failed) {dependency unsatisfied}",
        "    cause: Install formatter@tools first, then enable a@official.",
      ].join("\n"),
    );
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
  });
});

test("EDEP-01: a missing dependency two edges away refuses the enable and leaves its disabled declarer off", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      {
        name: "b",
        version: "1.0.0",
        dependencies: [{ name: "formatter", marketplace: "tools" }],
        enabled: false,
      },
    ]);
    const before = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(
      notifications[0]?.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a (failed) {dependency unsatisfied}",
        "    cause: Install formatter@tools first, then enable a@official.",
      ].join("\n"),
    );
    assert.equal(await readFile(statePath, "utf8"), before);
  });
});

test("EDEP-01: an enabled root with a missing dependency is skipped as already enabled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "formatter", marketplace: "tools" }],
        enabled: true,
      },
    ]);
    const before = await readFile(statePath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(
      notifications[0]?.message,
      ["● official [user]", "  ⊘ a (skipped) {already enabled}"].join("\n"),
    );
    assert.equal(await readFile(statePath, "utf8"), before);
  });
});

test("EDEP-01: a cycle refuses the enable and writes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", dependencies: [{ name: "a" }], enabled: false },
    ]);
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a (failed) {dependency cycle}",
        "    cause: Dependency cycle: a@official -> b@official -> a@official.",
      ].join("\n"),
    );
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
  });
});

test("WR-03: an unrelated plugin's unreadable manifest entry never blocks this enable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "x" declares nothing and is unrelated to "y". "y"'s own
    // manifest entry is broken, mirroring the "unreadable declarer"
    // fixture's own technique. Enabling "x" reads only "x"'s own reachable
    // closure, so "y"'s broken entry never blocks it.
    const { statePath } = await seedEdepGraph(home, [
      { name: "x", version: "1.0.0", enabled: false },
      { name: "y", version: "1.0.0", enabled: false },
    ]);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { official: { manifestPath: string } };
    };
    const manifest = JSON.parse(
      await readFile(state.marketplaces.official.manifestPath, "utf8"),
    ) as { plugins: { name: string }[] };
    manifest.plugins = manifest.plugins.filter((entry) => entry.name !== "y");
    await writeFile(state.marketplaces.official.manifestPath, JSON.stringify(manifest), "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "x",
      enable: true,
      scope: "user",
    });

    // assert: "x" enables cleanly; "y"'s brokenness never surfaces, because
    // the walk never visits a plugin unrelated to what "x" declares.
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      ["● official [user]", "  ● x v1.0.0 (installed)", "", "/reload to pick up changes"].join(
        "\n",
      ),
    );
    const stateAfter = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(stateAfter.marketplaces.official!.plugins.x!.enabled, true);
  });
});

test("CR-02: a sha-pinned declaration refuses the enable with {invalid manifest} and writes nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b", sha: "abc1234" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a (failed) {invalid manifest}",
        '    cause: Plugin "a@official" declares an unusable dependency (dependencies.0: sha pinning is not supported).',
      ].join("\n"),
    );
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
  });
});

test("EDEP-01: an unreadable declarer refuses the enable with no absolute path leaked", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    // Delist "b" AND delete its installed copy, so neither the
    // marketplace nor the copy (DLS-01) can state its declarations and the
    // declarer read fails closed (D-05-07).
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: {
        official: {
          manifestPath: string;
          marketplaceRoot: string;
          plugins: Record<string, { resolvedSource: string }>;
        };
      };
    };
    const manifest = JSON.parse(
      await readFile(state.marketplaces.official.manifestPath, "utf8"),
    ) as { plugins: { name: string }[] };
    manifest.plugins = manifest.plugins.filter((entry) => entry.name !== "b");
    await writeFile(state.marketplaces.official.manifestPath, JSON.stringify(manifest), "utf8");
    await rm(state.marketplaces.official.plugins["b"]!.resolvedSource, {
      recursive: true,
      force: true,
    });
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a (failed) {unreadable}",
        "    cause: cannot read the dependencies of b@official: not declared by its marketplace, and its installed copy cannot be read",
      ].join("\n"),
    );
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
    assert.ok(!notifications[0]!.message.includes(state.marketplaces.official.marketplaceRoot));
  });
});

test("EDEP-01: row order follows the canonical comparator even when the root is not first", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "zeta", version: "1.0.0", dependencies: [{ name: "alpha" }], enabled: false },
      { name: "alpha", version: "1.0.0", enabled: false },
    ]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "zeta",
      enable: true,
      scope: "user",
    });

    // assert: `alpha@official` sorts before the root `zeta` -- the root does
    // NOT always lead.
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ● alpha@official v1.0.0 (installed) {dependency enabled}",
        "  ● zeta v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("CR-01: a re-enabled member's config entry saying enabled: false is overwritten to true", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    // The exact hazard: `disable b` (after `disable a`, per EDEP-02's mandated
    // order) writes `{ enabled: false }` for `b` into the config. `enable a`
    // must overwrite it, not leave it for the next reload to plan a disable.
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({ schemaVersion: 1, plugins: { "b@official": { enabled: false } } }),
      "utf8",
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    const stateAfter = await loadState(locationsFor("user", cwd).extensionRoot);
    assert.equal(stateAfter.marketplaces.official?.plugins.a?.enabled, true);
    assert.equal(stateAfter.marketplaces.official?.plugins.b?.enabled, true);
    const cfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepEqual(cfg.plugins?.["b@official"], { enabled: true });
    const merged = (await loadMergedScopeConfig(locationsFor("user", cwd))).merged;
    assert.deepEqual(planReconcile(merged, stateAfter, "user"), emptyReconcilePlan("user"));
  });
});

test("CR-06: enable a --local overwrites a base-config stale entry for a re-enabled member", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "b"'s stale `enabled: false` entry lives in the base config --
    // the flagless `disable b` shape -- while `enable a --local` targets the
    // local config for "a"'s own write. The member's file must still be found
    // by declaration, not by the root's own `--local` flag.
    const { baseConfigPath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({ schemaVersion: 1, plugins: { "b@official": { enabled: false } } }),
      "utf8",
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      local: true,
    });

    // assert
    const stateAfter = await loadState(locationsFor("user", cwd).extensionRoot);
    assert.equal(stateAfter.marketplaces.official?.plugins.a?.enabled, true);
    assert.equal(stateAfter.marketplaces.official?.plugins.b?.enabled, true);
    const baseCfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepEqual(baseCfg.plugins?.["b@official"], { enabled: true });
    const localCfg = (await readConfig(locationsFor("user", cwd).localConfigJsonPath)) as {
      plugins?: Record<string, unknown>;
    };
    assert.deepEqual(localCfg.plugins, { "a@official": { enabled: true } });
    const merged = (await loadMergedScopeConfig(locationsFor("user", cwd))).merged;
    assert.deepEqual(planReconcile(merged, stateAfter, "user"), emptyReconcilePlan("user"));
  });
});

test("CR-01: a member with NO config entry stays untouched", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the root "a" is what the user named, so it gets its own
    // config entry (pre-existing D-04-07 promotion behavior) -- but D-04-02
    // still holds for the dependency "b", which the config never mentions.
    const cfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepEqual(cfg.plugins, { "a@official": { enabled: true } });
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, true);
  });
});

test("EDEP-01: an idempotent root still enables a disabled dependency and reports both rows", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, baseConfigPath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: true },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    // The config ALREADY declares `a` enabled, so the idempotent arm returns
    // `{ kind: "idempotent" }` rather than `{ kind: "fresh" }` -- the branch
    // this test exists to prove still forces a save for the cascade.
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({ schemaVersion: 1, plugins: { "a@official": { enabled: true } } }),
      "utf8",
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the root's own row reads `already enabled`, and the disabled
    // dependency still turns on.
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ⊘ a (skipped) {already enabled}",
        "  ● b@official v1.0.0 (installed) {dependency enabled}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, true);
  });
});

test("CR-01: a re-enabled member's config entry is overwritten even when the root is idempotent", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { baseConfigPath, mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: true },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { official: { source: mpRoot } },
        plugins: { "a@official": { enabled: true }, "b@official": { enabled: false } },
      }),
      "utf8",
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the root stays idempotent, but `b`'s config entry is still
    // overwritten -- CR-01 does not depend on the root itself changing state.
    const stateAfter = await loadState(locationsFor("user", cwd).extensionRoot);
    assert.equal(stateAfter.marketplaces.official?.plugins.b?.enabled, true);
    const cfg = (await readConfig(baseConfigPath)) as { plugins?: Record<string, unknown> };
    assert.deepEqual(cfg.plugins?.["b@official"], { enabled: true });
    const merged = (await loadMergedScopeConfig(locationsFor("user", cwd))).merged;
    assert.deepEqual(planReconcile(merged, stateAfter, "user"), emptyReconcilePlan("user"));
  });
});

test("EDEP-01: a member ledger failure unwinds every member even when the root is idempotent", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "a" is already enabled (idempotent root), so its cascade
    // members materialize through their OWN ledger (runEnableCascadeMembers),
    // not the merged root ledger (runEnableCascadeWithRoot) -- a member
    // failure here unwinds only the OTHER members, never the root.
    const { statePath, baseConfigPath } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: true,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({ schemaVersion: 1, plugins: { "a@official": { enabled: true } } }),
      "utf8",
    );
    const failure = new Error("c's ledger failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          return rejectUnknown(failure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the whole operation fails, and "b" -- materialized before "c"
    // threw -- is unwound back to disabled. The root's own idempotent state
    // is untouched either way (its branch never materializes it).
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(failed\)/);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, true);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.c!.enabled, false);
  });
});

test("EDEP-01: a rollback partial on the idempotent-root path threads into the failed outcome", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "a" is already enabled (idempotent root); "b"'s own rollback
    // unstage only partially completes when "c"'s ledger fails, exercising
    // the idempotent path's own rollbackPartials threading (WR-01) -- the
    // fresh-root path already has its own dedicated CR-05 coverage.
    const { statePath, baseConfigPath } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: true,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.dirname(baseConfigPath), { recursive: true });
    await writeFile(
      baseConfigPath,
      JSON.stringify({ schemaVersion: 1, plugins: { "a@official": { enabled: true } } }),
      "utf8",
    );
    const ledgerFailure = new Error("c's ledger failed");
    const unstageFailure = new Error("b's rollback unstage failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          return rejectUnknown(ledgerFailure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
      async cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd) {
        if (plugin === "b") {
          return {
            ok: false,
            dropped: {
              skills: ["s1"],
              commands: [],
              agents: [],
              hooks: [],
              mcpServers: [],
              workflows: [],
            },
            cause: unstageFailure,
          };
        }

        return cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed) {rollback partial}",
        "    cause: c's ledger failed",
        "    [b@official] (rollback failed)",
        "      cause: b's rollback unstage failed",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, true);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
  });
});

test("EDEP-01 / LOAD-02: enabling a consequence-disabled member clears its dependencyDisabled marker", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false, dependencyDisabled: true },
    ]);
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: {
        official: { plugins: Record<string, { enabled: boolean; dependencyDisabled?: boolean }> };
      };
    };
    assert.equal(state.marketplaces.official.plugins.b!.enabled, true);
    assert.equal(state.marketplaces.official.plugins.b!.dependencyDisabled, false);
  });
});

test("CR-05: a member ledger failure unwinds every member this command already turned on", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    const failure = new Error("c's ledger failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          return rejectUnknown(failure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the whole operation fails, and "b" -- materialized before "c"
    // threw -- is unwound back to disabled rather than left enabled. This
    // path never saves (see the file's own "Save discipline" comment), so
    // state.json is byte-for-byte the seed regardless of whether the unwind
    // ran -- the on-disk footprint and the exact row bytes are the only
    // observables that prove it did (CR-05).
    await assert.rejects(
      stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1")),
      { code: "ENOENT" },
      "b's staged skill is off disk again",
    );
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed) {dependency failed}",
        "    cause: c's ledger failed",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.c!.enabled, false);
  });
});

test("EDEP-01: orchestrated mode skips the cascade entirely -- a cyclic declaration does not refuse a reconcile-driven enable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- a declares b, b declares a: a cycle that WOULD refuse a
    // standalone enable (see the cycle test above), proving this is a real
    // gate and not merely an untriggered one.
    const { statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", dependencies: [{ name: "a" }], enabled: false },
    ]);
    const setPluginEnabledForOwner = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act -- a reconcile-driven (orchestrated) call is a different call site
    // with its own dependency handling; EDEP-01's cascade never runs for it.
    const outcome = await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      notifications: { mode: "orchestrated" },
      scope: "user",
    });

    // assert: the root alone enables; "b" is left exactly as it was.
    assert.equal(notifications.length, 0);
    assert.deepStrictEqual(outcome, { name: "a", status: "enabled", version: "1.0.0" });
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, true);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
  });
});

test("CR-05: a member's undo tolerates the record vanishing from the snapshot before it runs", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    const failure = new Error("c's ledger failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          // Simulate the record vanishing from the shared snapshot between
          // "b"'s materialization and its own undo -- the guard `undo` must
          // tolerate rather than assume.
          delete state.marketplaces.official?.plugins.b;
          return rejectUnknown(failure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the operation still fails cleanly (no throw escapes the
    // guard), and the exact row bytes and the real footprint are the
    // observables that prove it (CR-05) -- this path never saves, so
    // state.json is byte-for-byte the seed either way. With no record left
    // to read, the guard CANNOT unstage "b" -- its skill stays on disk,
    // which is the guard tolerating rather than crashing, not cleaning up.
    await stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1"));
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed) {dependency failed}",
        "    cause: c's ledger failed",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.c!.enabled, false);
  });
});

test("WR-02: a re-enabled member's hooks are hydrated into the routing cache with no /reload", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.join(mpRoot, "plugins", "b", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "plugins", "b", "hooks", "hooks.json"),
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo b-hook", type: "command" }], matcher: "" }],
      }),
    );
    const runtime = createHooksRuntime();
    const hooksRouting = createHooksRouting(runtime, { readHooksJson });
    const setPluginEnabledForOwner = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      hooksRouting,
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the route is live with no /reload, proving the member's
    // hooks.json reached the routing cache during THIS command.
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo b-hook"],
    );
  });
});

test("HSRC-05: a re-enabled member's inline plugin.json hooks reach the routing cache from its staged copy with no /reload", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await writeFile(
      path.join(mpRoot, "plugins", "b", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "b",
        version: "1.0.0",
        hooks: {
          PreToolUse: [{ hooks: [{ command: "echo b-inline", type: "command" }], matcher: "" }],
        },
      }),
    );
    const runtime = createHooksRuntime();
    const { ctx } = makeCtx(cwd);

    // act
    await createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      createHooksRouting(runtime, { readHooksJson }),
    )({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo b-inline"],
    );
  });
});

test("HSRC-05: an enabled plugin's inline plugin.json hooks reach the routing cache from its staged copy with no /reload", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [{ name: "a", version: "1.0.0", enabled: false }]);
    await writeFile(
      path.join(mpRoot, "plugins", "a", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "a",
        version: "1.0.0",
        hooks: {
          PreToolUse: [{ hooks: [{ command: "echo a-inline", type: "command" }], matcher: "" }],
        },
      }),
    );
    const runtime = createHooksRuntime();
    const { ctx } = makeCtx(cwd);

    // act
    await createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      createHooksRouting(runtime, { readHooksJson }),
    )({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(
      runtime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
      ["echo a-inline"],
    );
  });
});

for (const { label, savedOptions, expected } of SAVED_OPTION_CASES) {
  test(`D-PG10-10 / D-PO1-03: a re-enabled member's routing entries hold ${label}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { mpRoot } = await seedEdepGraph(home, [
        { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
        { name: "b", version: "1.0.0", enabled: false },
      ]);
      await writeFile(
        path.join(mpRoot, "plugins", "b", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "b", version: "1.0.0", userConfig: SAVED_OPTION_SCHEMA }),
      );
      await mkdir(path.join(mpRoot, "plugins", "b", "hooks"), { recursive: true });
      await writeFile(
        path.join(mpRoot, "plugins", "b", "hooks", "hooks.json"),
        JSON.stringify({
          PreToolUse: [{ hooks: [{ command: "echo b-hook", type: "command" }], matcher: "" }],
        }),
      );
      await writeFile(
        locationsFor("user", cwd).baseConfigJsonPath,
        JSON.stringify({
          pluginConfigs: { [savedKey("b@official", mpRoot)]: { options: savedOptions } },
        }),
      );
      const runtime = createHooksRuntime();
      const { ctx } = makeCtx(cwd);

      // act
      await createSetPluginEnabled(
        REAL_ENABLE_DISABLE_TRANSACTION,
        createHooksRouting(runtime, { readHooksJson }),
      )({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "official",
        plugin: "a",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(
        runtime.getRoutingBucket("PreToolUse").map((entry) => givenOptions(entry.options)),
        [expected],
      );
    });
  });
}

test("D-PO-06: an enable whose committed state cannot be read after the save leaves a member's hooks to the next /reload", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot, statePath } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.join(mpRoot, "plugins", "b", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "plugins", "b", "hooks", "hooks.json"),
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo b-hook", type: "command" }], matcher: "" }],
      }),
    );
    const runtime = createHooksRuntime();
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        withLockedStateTransaction: (locations, run) =>
          withLockedStateTransaction(locations, (tx) =>
            run({
              ...tx,
              save: async () => {
                await tx.save();
                await writeFile(statePath, "");
              },
            }),
          ),
      },
      createHooksRouting(runtime, { readHooksJson }),
    )({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(installed\)/);
    assert.doesNotMatch(notifications[0]!.message, /\(failed\)/);
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
  });
});

test("WR-02: a re-enabled member's hooks cache-read failure is non-fatal and does not surface as failed", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.join(mpRoot, "plugins", "b", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "plugins", "b", "hooks", "hooks.json"),
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo b-hook", type: "command" }], matcher: "" }],
      }),
    );
    const runtime = createHooksRuntime();
    const hooksRouting = createHooksRouting(runtime, { readHooksJson });
    const failingRouting: HooksRouting = {
      ...hooksRouting,
      async readAndCachePluginHooks(): Promise<void> {
        await rejectUnknown(new Error("member hook cache read denied"));
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      failingRouting,
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: state.json already records the enable as successful
    // (WR-02), so the cache failure must NOT surface as a failed row; the
    // route stays absent until the next /reload rebuilds it from state.json.
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(installed\)/);
    assert.doesNotMatch(notifications[0]!.message, /\(failed\)/);
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
  });
});

test("WR-02: a re-enabled member's routing-table rebuild failure is non-fatal and does not surface as failed", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await mkdir(path.join(mpRoot, "plugins", "b", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "plugins", "b", "hooks", "hooks.json"),
      JSON.stringify({
        PreToolUse: [{ hooks: [{ command: "echo b-hook", type: "command" }], matcher: "" }],
      }),
    );
    const runtime = createHooksRuntime();
    const hooksRouting = createHooksRouting(runtime, { readHooksJson });
    const failingRouting: HooksRouting = {
      ...hooksRouting,
      rebuildRoutingTables(): void {
        throw new Error("routing rebuild denied");
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      failingRouting,
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the rebuild failure must NOT surface as a failed row either.
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(installed\)/);
    assert.doesNotMatch(notifications[0]!.message, /\(failed\)/);
  });
});

test("CR-03: a root ledger failure AFTER a member materialized unwinds the member too", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "a" declares "b"; both disabled. "b" materializes cleanly
    // (it is the cascade's own phase, ahead of the root's in post order),
    // and THEN "a"'s own ledger call -- the merged ledger's last phase --
    // rejects. The root and the members share one `runPhases` ledger, so
    // this failure unwinds "b" too.
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const stageDependency = ledgerWithHookFacts("b", { skillAgentHook: true });
    const failure = new Error("a's own ledger failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "a") {
          return rejectUnknown(failure);
        }

        return stageDependency(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);
    const completed: string[] = [];

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      onEnabled(scope) {
        completed.push(scope);
      },
    });

    // assert: "b"'s staged skill is off disk again -- the real, observable
    // proof the unwind ran, since this path never saves and state.json is
    // byte-for-byte the seed either way (CR-05 precedent).
    await assert.rejects(
      stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1")),
      { code: "ENOENT" },
      "b's staged skill is off disk again",
    );
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed)",
        "    cause: a's own ledger failed",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
    assert.deepStrictEqual(completed, []);
  });
});

test("WR-08: a config-write throw after the merged ledger commits unwinds the member and the root too", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: "a" declares "b"; both disabled. Both materialize cleanly
    // through the merged ledger (member then root), and THEN the config
    // phase's own write -- the ledger's final phase -- rejects. Both the
    // member's and the root's artifacts must unwind; state.json is
    // byte-for-byte the seed either way (this path never saves).
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const failure = new Error("config write denied");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      writeConfigEntries() {
        return rejectUnknown(failure);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: both "b"'s and "a"'s staged skills are off disk again.
    await assert.rejects(
      stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1")),
      { code: "ENOENT" },
      "b's staged skill is off disk again",
    );
    await assert.rejects(
      stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "a-s1")),
      { code: "ENOENT" },
      "a's staged skill is off disk again",
    );
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(failed\)/);
    assert.match(notifications[0]!.message, /config write denied/);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.a!.enabled, false);
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
  });
});

test("CR-05: a member's undo folds a partial unstage failure and rethrows it as a rollback partial", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    const ledgerFailure = new Error("c's ledger failed");
    const unstageFailure = new Error("b's rollback unstage failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          return rejectUnknown(ledgerFailure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
      async cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd) {
        if (plugin === "b") {
          return {
            ok: false,
            dropped: {
              skills: ["s1"],
              commands: [],
              agents: [],
              hooks: [],
              mcpServers: [],
              workflows: [],
            },
            cause: unstageFailure,
          };
        }

        return cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert: the operation still fails cleanly, and "b" -- whose rollback
    // unstage only partially completed -- is folded and its own throw is
    // reported as a rollback partial (WR-01) rather than swallowed. The
    // mocked `cascadeUnstagePlugin` never touches disk, so "b"'s staged
    // skill is the real, observable remainder the fold claims (CR-05).
    await stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1"));
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed) {rollback partial}",
        "    cause: c's ledger failed",
        "    [b@official] (rollback failed)",
        "      cause: b's rollback unstage failed",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
  });
});

test("CR-05: a member's undo whose unstage failure carries no cause still rethrows with a synthesized message", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange: mirrors the fold test above, except the mocked
    // cascadeUnstagePlugin failure carries no `cause` -- exercising
    // unstageBackToDisabled's `outcome.cause ?? new Error(...)` fallback.
    const { statePath, scopeRoot } = await seedEdepGraph(home, [
      {
        name: "a",
        version: "1.0.0",
        dependencies: [{ name: "b" }, { name: "c" }],
        enabled: false,
      },
      { name: "b", version: "1.0.0", enabled: false },
      { name: "c", version: "1.0.0", enabled: false },
    ]);
    const ledgerFailure = new Error("c's ledger failed");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "c") {
          return rejectUnknown(ledgerFailure);
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
      async cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd) {
        if (plugin === "b") {
          return {
            ok: false,
            dropped: {
              skills: ["s1"],
              commands: [],
              agents: [],
              hooks: [],
              mcpServers: [],
              workflows: [],
            },
          };
        }

        return cascadeUnstagePlugin(plugin, marketplace, locations, installedPlugin, cwd);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    await stat(path.join(scopeRoot, "pi-claude-marketplace", "resources", "skills", "b-s1"));
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ a v1.0.0 (failed) {rollback partial}",
        "    cause: c's ledger failed",
        "    [b@official] (rollback failed)",
        '      cause: Rollback of "b@official" did not complete.',
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins.b!.enabled, false);
  });
});

test("EDEP-02: a disable is refused while an installed and enabled plugin still declares it", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "helper", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true },
    ]);
    const { transaction, calls } = countingTransaction();
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ shared-lib (failed) {dependents remain}",
        "    cause: Disable helper@official first, then shared-lib@official.",
      ].join("\n"),
    );
    assert.deepEqual(calls, { cascadeUnstage: 0, save: 0 });
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
  });
});

test("EDEP-02: a DISABLED declarer does not block the disable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "helper", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: false },
    ]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ◍ shared-lib v1.0.0 (disabled)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins["shared-lib"]!.enabled, false);
  });
});

test("EDEP-02: a user-disabled declarer under a mismatched outer key does not block the disable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      {
        name: "helper",
        version: "1.0.0",
        dependencies: [{ name: "shared-lib", marketplace: "official" }],
        enabled: false,
      },
    ]);
    await moveHelperToAliasedMarketplace(statePath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ◍ shared-lib v1.0.0 (disabled)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
    const state = JSON.parse(await readFile(statePath, "utf8")) as ExtensionState;
    assert.equal(state.marketplaces["official"]!.plugins["shared-lib"]!.enabled, false);
  });
});

test("EDEP-02: a dependency-disabled declarer under a mismatched outer key still blocks the disable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      {
        name: "helper",
        version: "1.0.0",
        dependencies: [{ name: "shared-lib", marketplace: "official" }],
        enabled: false,
      },
    ]);
    await moveHelperToAliasedMarketplace(statePath, true);
    const { transaction, calls } = countingTransaction();
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ shared-lib (failed) {dependents remain}",
        "    cause: Disable helper@tools first, then shared-lib@official.",
      ].join("\n"),
    );
    assert.deepEqual(calls, { cascadeUnstage: 0, save: 0 });
  });
});

test("EDEP-02: a declarer in the OTHER scope does not block the disable", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
    ]);
    await seedEdepGraph(
      home,
      [{ name: "helper", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true }],
      { scope: "project", cwd },
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /\(disabled\)/);
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins["shared-lib"]!.enabled, false);
  });
});

test("EDEP-02: nothing declares the target, disable proceeds byte-identically to disable-fresh", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [{ name: "shared-lib", version: "1.0.0", enabled: true }]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "● official [user]",
        "  ◍ shared-lib v1.0.0 (disabled)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    );
  });
});

test("EDEP-02: two enabled dependents are named on the cause line, sorted", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "zeta", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true },
      { name: "alpha", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true },
    ]);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ shared-lib (failed) {dependents remain}",
        "    cause: Disable alpha@official, zeta@official first, then shared-lib@official.",
      ].join("\n"),
    );
    assert.ok(!notifications[0]!.message.includes("&&"));
  });
});

test("EDEP-02: an orchestrated disable skips the dependents guard entirely", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- a reconcile-driven call is a different call site with its
    // own dependency handling (orchestrators/reconcile/dependency-verdict.ts);
    // the EDEP-01 enable cascade skips identically for orchestrated calls.
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "helper", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true },
    ]);

    // act
    const outcome = await setPluginEnabled({
      ctx: makeCtx(cwd).ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, { status: "disabled", name: "shared-lib", version: "1.0.0" });
    const state = JSON.parse(await readFile(statePath, "utf8")) as EdepStateShape;
    assert.equal(state.marketplaces.official!.plugins["shared-lib"]!.enabled, false);
  });
});

test("EDEP-02: an unreadable declarer refuses the disable with no absolute path leaked", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "other", version: "1.0.0", enabled: true },
    ]);
    // Delist "other" AND delete its installed copy, so neither the
    // marketplace nor the copy (DLS-01) can state its declarations and the
    // declarer read fails closed (D-05-07).
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: {
        official: {
          manifestPath: string;
          marketplaceRoot: string;
          plugins: Record<string, { resolvedSource: string }>;
        };
      };
    };
    const manifest = JSON.parse(
      await readFile(state.marketplaces.official.manifestPath, "utf8"),
    ) as { plugins: { name: string }[] };
    manifest.plugins = manifest.plugins.filter((entry) => entry.name !== "other");
    await writeFile(state.marketplaces.official.manifestPath, JSON.stringify(manifest), "utf8");
    await rm(state.marketplaces.official.plugins["other"]!.resolvedSource, {
      recursive: true,
      force: true,
    });
    let saveCalls = 0;
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async withLockedStateTransaction(locations, run) {
        return withLockedStateTransaction(locations, async (tx) => {
          return run({
            state: tx.state,
            save: async () => {
              saveCalls += 1;
              await tx.save();
            },
          });
        });
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const mtimeBefore = (await stat(statePath)).mtimeMs;
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: false,
      scope: "user",
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.equal(
      notifications[0]!.message,
      [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ shared-lib (failed) {unreadable}",
        "    cause: cannot read the dependencies of other@official: not declared by its marketplace, and its installed copy cannot be read",
      ].join("\n"),
    );
    assert.equal(saveCalls, 0);
    assert.equal((await stat(statePath)).mtimeMs, mtimeBefore);
    assert.ok(!notifications[0]!.message.includes(state.marketplaces.official.marketplaceRoot));
  });
});

// AFILE-04 / AFILE-02: MCP config file notices on enable and disable.

/** AFILE-04: the exact comments-dropped notice for the user-scope adapter file. */
const USER_COMMENTS_DROPPED_NOTICE: NotifyRecord = {
  severity: "warning",
  message:
    "MCP config comments removed.\n\nThe user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
};

/** AFILE-04: the user-scope adapter file every case below reads and writes. */
function userAdapterPath(home: string): string {
  return path.join(home, ".pi", "agent", "mcp-adapter.json");
}

/** AFILE-04: write a user-scope mcp-adapter.json that holds a `//` comment. */
async function writeCommentedUserAdapterFile(home: string): Promise<void> {
  await mkdir(path.dirname(userAdapterPath(home)), { recursive: true });
  await writeFile(
    userAdapterPath(home),
    '{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } }\n}\n',
  );
}

/** AFILE-04: put a `//` comment at the top of the adapter file as it stands. */
async function prependAdapterComment(home: string): Promise<void> {
  const current = await readFile(userAdapterPath(home), "utf8");
  await writeFile(userAdapterPath(home), `// mine\n${current}`);
}

/** AFILE-04: give an `seedEdepGraph` plugin one MCP server. */
async function writeEdepMcpServer(mpRoot: string, name: string): Promise<void> {
  await writeFile(
    path.join(mpRoot, "plugins", name, ".mcp.json"),
    JSON.stringify({ mcpServers: { [`${name}-server`]: { command: "node" } } }),
  );
}

/**
 * AFILE-04: an enabled `foo@mp` whose MCP server sits in a commented user-scope
 * mcp-adapter.json, so the next disable rewrites a commented file.
 */
async function seedEnabledMcpPluginUnderComment(cwd: string, home: string): Promise<void> {
  await seedRealDisabledMarketplace(home, {
    marketplaceName: "mp",
    pluginName: "foo",
    version: "1.2.3",
    mcpServers: { server1: { command: "node" } },
  });
  const { ctx } = makeCtx(cwd);
  await setPluginEnabled({
    ctx,
    run: runWithMcpAdapterLoaded(),
    cwd,
    marketplace: "mp",
    plugin: "foo",
    enable: true,
    scope: "user",
  });
  await prependAdapterComment(home);
}

/** AFILE-04: a cascade that removed the MCP server, then failed on a later slot. */
function transactionFailingAfterMcpSlot(cause: Error): EnableDisableTransaction {
  return {
    ...REAL_ENABLE_DISABLE_TRANSACTION,
    cascadeUnstagePlugin() {
      return Promise.resolve({
        ok: false,
        dropped: {
          agents: [],
          commands: [],
          hooks: [],
          mcpServers: [],
          skills: ["s1"],
          workflows: [],
        },
        cause,
        mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" }],
      });
    },
  };
}

test("AFILE-04: disable over a commented mcp-adapter.json shows the comments-removed notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEnabledMcpPluginUnderComment(cwd, home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ◍ foo v1.2.3 (disabled)\n\n/reload to pick up changes" },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
    assert.equal(await readFile(userAdapterPath(home), "utf8"), '{\n  "mcpServers": {}\n}\n');
  });
});

test("AFILE-04: a disable whose cascade fails after the MCP slot still shows the notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transactionFailingAfterMcpSlot(new Error("workflows could not be removed")),
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message:
          "A plugin operation has failed.\n\n● mp [user]\n  ⊘ foo v1.2.3 (failed) {unreadable}\n    cause: workflows could not be removed",
      },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
  });
});

test("AFILE-04: a disable whose config write fails after the cascade still shows the notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEnabledMcpPluginUnderComment(cwd, home);
    const setPluginEnabledForOwner = createSetPluginEnabled(
      {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        writeConfigEntries() {
          return rejectUnknown(new Error("config write denied"));
        },
      },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message:
          "A plugin operation has failed.\n\n● mp [user]\n  ⊘ foo (failed)\n    cause: config write denied",
      },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
  });
});

test("AFILE-04: an orchestrated disable returns the notice on its outcome and sends nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEnabledMcpPluginUnderComment(cwd, home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "disabled",
      name: "foo",
      version: "1.2.3",
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" }],
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("AFILE-04: an orchestrated disable whose cascade fails after the MCP slot returns the notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const cause = new Error("workflows could not be removed");
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transactionFailingAfterMcpSlot(cause),
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      reason: "unreadable",
      error: cause,
      cause: "workflows could not be removed",
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" }],
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("AFILE-04: enable over a commented mcp-adapter.json shows the comments-removed notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      mcpServers: { server1: { command: "node" } },
    });
    await writeCommentedUserAdapterFile(home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
  });
});

test("AFILE-06: disable writes a kept override back and enable keeps it again with the override notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      mcpServers: { server1: { command: "node" } },
    });
    const overrideBytes = `{
  "mcpServers": {
    "plugin_foo_server1_": {
      "disabled": true,
      "env": {
        "STUB_TOKEN": "stub-secret"
      }
    }
  }
}
`;
    await mkdir(path.dirname(userAdapterPath(home)), { recursive: true });
    await writeFile(userAdapterPath(home), overrideBytes);
    const setEnabled = async (enable: boolean): Promise<NotifyRecord[]> => {
      const { ctx, notifications } = makeCtx(cwd);
      await setPluginEnabled({
        ctx,
        run: runWithMcpAdapterLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable,
        scope: "user",
      });
      return notifications;
    };

    // act
    const enabled = await setEnabled(true);
    const disabled = await setEnabled(false);
    const disabledBytes = await readFile(userAdapterPath(home), "utf8");
    const enabledAgain = await setEnabled(true);

    // assert
    const overrideNotice: NotifyRecord = {
      severity: "warning",
      message:
        'MCP server override kept.\n\nfoo now provides "plugin_foo_server1_" in the user-scope mcp-adapter.json. Your override for "plugin_foo_server1_" is kept, but these fields of it stop applying: env. It comes back when you uninstall or disable foo.',
    };
    const enabledRow: NotifyRecord = {
      message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes",
    };
    assert.deepStrictEqual(
      { enabled, disabled, disabledBytes, enabledAgain },
      {
        enabled: [enabledRow, overrideNotice],
        disabled: [
          { message: "● mp [user]\n  ◍ foo v1.2.3 (disabled)\n\n/reload to pick up changes" },
        ],
        disabledBytes: overrideBytes,
        enabledAgain: [enabledRow, overrideNotice],
      },
    );
  });
});

test("AFILE-04: an enable cascade reports the notice once for the root and its re-enabled dependencies", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the dependency stages first and removes the comments, so the
    // root's own stage meets a comment-free file.
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await writeEdepMcpServer(mpRoot, "a");
    await writeEdepMcpServer(mpRoot, "b");
    await writeCommentedUserAdapterFile(home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● a v1.0.0 (installed)",
          "  ● b@official v1.0.0 (installed) {dependency enabled}",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
  });
});

/** AFILE-04: `a` declares `b`, both disabled, and `b` carries one MCP server. */
async function seedMcpEnableCascade(home: string): Promise<void> {
  const { mpRoot } = await seedEdepGraph(home, [
    { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
    { name: "b", version: "1.0.0", enabled: false },
  ]);
  await writeEdepMcpServer(mpRoot, "b");
}

/** AFILE-04: the row an enable cascade whose root ledger threw renders. */
const ROOT_LEDGER_FAILED_ROW: NotifyRecord = {
  severity: "error",
  message: [
    "A plugin operation has failed.",
    "",
    "● official [user]",
    "  ⊘ a v1.0.0 (failed)",
    "    cause: a's own ledger failed",
  ].join("\n"),
};

/**
 * GHB-03: the root's failed row when its ledger reads an invalid GitHub base
 * after a member rewrote the MCP config. The row reports the rewrite, and its
 * cause names the variable.
 */
const INVALID_BASE_ROOT_FAILED_ROW: NotifyRecord = {
  severity: "error",
  message: [
    "A plugin operation has failed.",
    "",
    "● official [user]",
    "  ⊘ a v1.0.0 (failed)",
    "    cause: PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL must use the https scheme.",
  ].join("\n"),
};

for (const { rootFailure, failedRow, when } of [
  {
    rootFailure: () => new Error("a's own ledger failed"),
    failedRow: ROOT_LEDGER_FAILED_ROW,
    when: "the root's own ledger fails",
  },
  {
    rootFailure: () =>
      new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
    failedRow: INVALID_BASE_ROOT_FAILED_ROW,
    when: "the root reads an invalid GitHub base",
  },
]) {
  test(`AFILE-04: an enable cascade that unwinds after a member rewrote the file still shows the notice when ${when}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      await seedMcpEnableCascade(home);
      await writeCommentedUserAdapterFile(home);
      const transaction: EnableDisableTransaction = {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        async runInstallLedger(state, locations, options, capture) {
          if (options.plugin === "a") {
            return rejectUnknown(rootFailure());
          }

          return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(
            state,
            locations,
            options,
            capture,
          );
        },
      };
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithMcpAdapterLoaded(),
        cwd,
        marketplace: "official",
        plugin: "a",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(notifications, [failedRow, USER_COMMENTS_DROPPED_NOTICE]);
      assert.equal(
        await readFile(userAdapterPath(home), "utf8"),
        '{\n  "mcpServers": {\n    "mine": {\n      "command": "my-server"\n    }\n  }\n}\n',
      );
    });
  });
}

test("AFILE-04: an enable cascade undo that unstages from a commented mcp-adapter.json shows the notice", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange -- the member stages into a comment-free file, and the user's
    // comment lands before the root's ledger throws, so only the member's
    // undo rewrites a commented file.
    await seedMcpEnableCascade(home);
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async runInstallLedger(state, locations, options, capture) {
        if (options.plugin === "a") {
          await prependAdapterComment(home);
          return rejectUnknown(new Error("a's own ledger failed"));
        }

        return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [ROOT_LEDGER_FAILED_ROW, USER_COMMENTS_DROPPED_NOTICE]);
    assert.equal(await readFile(userAdapterPath(home), "utf8"), '{\n  "mcpServers": {}\n}\n');
  });
});

for (const manifestName of ["b", "tools"]) {
  test(`AVAR-04: an enable cascade undo shows no variable notice for the member server it removed with ${manifestName} in plugin.json`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange -- the member's server references a variable the empty staging
      // environment lacks, and the root's ledger throws after the member staged it.
      const { mpRoot } = await seedEdepGraph(home, [
        { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
        { name: "b", version: "1.0.0", enabled: false },
      ]);
      await writeFile(
        path.join(mpRoot, "plugins", "b", ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: manifestName, version: "1.0.0" }),
      );
      await writeFile(
        path.join(mpRoot, "plugins", "b", ".mcp.json"),
        JSON.stringify({
          mcpServers: { "b-server": { command: "node", args: ["${B_SERVER_SITE}"] } },
        }),
      );
      const transaction: EnableDisableTransaction = {
        ...REAL_ENABLE_DISABLE_TRANSACTION,
        async runInstallLedger(state, locations, options, capture) {
          if (options.plugin === "a") {
            return rejectUnknown(new Error("a's own ledger failed"));
          }

          return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(
            state,
            locations,
            options,
            capture,
          );
        },
      };
      const setPluginEnabledForOwner = createSetPluginEnabled(
        transaction,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        {},
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithMcpAdapterLoaded(),
        cwd,
        marketplace: "official",
        plugin: "a",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(notifications, [ROOT_LEDGER_FAILED_ROW]);
    });
  });
}

const STAGING_ENABLED_ROW = {
  message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes",
};

for (const { title, env, expectedNotifications } of [
  {
    title: "reports no missing variable that its environment sets",
    env: { PI_CM_SET_FOR_STAGING: "1" },
    expectedNotifications: [STAGING_ENABLED_ROW],
  },
  {
    title: "reports a variable its environment lacks as not set",
    env: {},
    expectedNotifications: [
      STAGING_ENABLED_ROW,
      {
        severity: "warning",
        message:
          'MCP server variables not set.\n\nServer "plugin_foo_local_" from foo in the user-scope mcp-adapter.json uses environment variables that were not set at install: PI_CM_SET_FOR_STAGING.',
      },
    ],
  },
]) {
  test(`D-08-06: an enable built with an explicit environment ${title}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      await seedRealDisabledMarketplace(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        version: "1.2.3",
        mcpServers: { local: { command: "node", args: ["${PI_CM_SET_FOR_STAGING}"] } },
      });
      const setPluginEnabledForOwner = createSetPluginEnabled(
        REAL_ENABLE_DISABLE_TRANSACTION,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        env,
      );
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await setPluginEnabledForOwner({
        ctx,
        run: runWithMcpAdapterLoaded(),
        cwd,
        marketplace: "mp",
        plugin: "foo",
        enable: true,
        scope: "user",
      });

      // assert
      assert.deepStrictEqual(notifications, expectedNotifications);
    });
  });
}

test("AVAR-04 / AVAR-05: with pi-mcp-adapter loaded, enable reports an info success row and the MCP notices as separate warnings (D-08-03)", async (t) => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const savedSite = process.env.PI_CM_AVAR_SITE;
    const savedCredential = process.env.ANTHROPIC_API_KEY;
    t.after(() => {
      if (savedSite === undefined) {
        delete process.env.PI_CM_AVAR_SITE;
      } else {
        process.env.PI_CM_AVAR_SITE = savedSite;
      }

      if (savedCredential === undefined) {
        delete process.env.ANTHROPIC_API_KEY;
      } else {
        process.env.ANTHROPIC_API_KEY = savedCredential;
      }
    });
    delete process.env.PI_CM_AVAR_SITE;
    process.env.ANTHROPIC_API_KEY = "avar-sentinel-enable";
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      mcpServers: {
        local: { command: "node", args: ["--site", "${PI_CM_AVAR_SITE}"] },
        api: {
          type: "http",
          url: "https://mcp.example.test/mcp",
          headers: { Authorization: "Bearer ${ANTHROPIC_API_KEY}" },
        },
      },
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
      {
        severity: "warning",
        message:
          'MCP server variables not set.\n\nServer "plugin_foo_local_" from foo in the user-scope mcp-adapter.json uses environment variables that were not set at install: PI_CM_AVAR_SITE.',
      },
      {
        severity: "warning",
        message:
          'MCP server credentials withheld.\n\nServer "plugin_foo_api_" from foo in the user-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: ANTHROPIC_API_KEY. They were written as empty values.',
      },
    ]);
  });
});

test("AFILE-02: enabling a plugin with no MCP servers over an unparseable mcp-adapter.json leaves it unchanged and says so", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await mkdir(path.dirname(userAdapterPath(home)), { recursive: true });
    await writeFile(userAdapterPath(home), "{");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(await readFile(userAdapterPath(home), "utf8"), "{");
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
      {
        severity: "warning",
        message:
          "MCP config left unchanged.\n\nThe user-scope mcp-adapter.json is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.",
      },
    ]);
  });
});

test("AFILE-04: an orchestrated enable returns the notice on its outcome and sends nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      mcpServers: { server1: { command: "node" } },
    });
    await writeCommentedUserAdapterFile(home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "enabled",
      name: "foo",
      version: "1.2.3",
      stagedMcpServers: { kind: "mcp", runEvery: "both" },
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" }],
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("GIT-01: enable re-materializes the commit the record names", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const recordedSha = "1".repeat(40);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<string, { plugins: Record<string, Record<string, unknown>> }>;
    };
    const record = state.marketplaces["mp"]?.plugins["foo"];
    assert.ok(record !== undefined);
    record["resolvedSha"] = recordedSha;
    // D-PL2-12: a record pinned to a commit owns a copy under the plugin clones.
    record["resolvedSource"] = path.join(locationsFor("user", cwd).pluginClonesDir, "foo-copy");
    await writeFile(statePath, JSON.stringify(state), "utf8");
    const pins: (string | undefined)[] = [];
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      runInstallLedger(_state, _locations, options) {
        pins.push(options.sourcePinOverride);
        return Promise.reject(new Error("stop after the pin is read"));
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(pins, [recordedSha]);
  });
});

test("GIT-01 / GV-01: enable keeps the release tag version the record holds", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const recordedSha = "1".repeat(40);
    const state = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: Record<string, { plugins: Record<string, Record<string, unknown>> }>;
    };
    const record = state.marketplaces["mp"]?.plugins["foo"];
    assert.ok(record !== undefined);
    record["version"] = "1.2.3-111111111111";
    record["resolvedSha"] = recordedSha;
    // D-PL2-12: a record pinned to a commit owns a copy under the plugin clones.
    record["resolvedSource"] = path.join(locationsFor("user", cwd).pluginClonesDir, "foo-copy");
    record["resolvedVersion"] = "1.2.3";
    await writeFile(statePath, JSON.stringify(state), "utf8");
    const pins: (string | undefined)[][] = [];
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      runInstallLedger(_state, _locations, options) {
        pins.push([options.pinVersionOverride, options.sourcePinOverride, options.resolvedVersion]);
        return Promise.reject(new Error("stop after the pin is read"));
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      cwd,
      enable: true,
      marketplace: "mp",
      run: runWithNothingLoaded(),
      plugin: "foo",
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(pins, [["1.2.3-111111111111", recordedSha, "1.2.3"]]);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// D-PL1-12 / WRN-01: the staging warnings of the enable root.
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-PL1-12: give a plugin a second skill whose generated name collides with
 * its `s1` skill's, so its staging skips one of them with a discovery warning.
 */
async function writeCollidingSkill(pluginRoot: string, pluginName: string): Promise<void> {
  const skillDir = path.join(pluginRoot, "skills", `${pluginName}-s1`);
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: s1\n---\n\nColliding.\n");
}

/** D-PL1-12: replace the seeded agent with one whose conversion drops a tool. */
async function writeToolDroppingAgent(pluginRoot: string): Promise<void> {
  await writeFile(
    path.join(pluginRoot, "agents", "helper.md"),
    "---\nname: helper\ndescription: Helps.\ntools: Read, WebFetch\n---\n\nBody.\n",
  );
}

test("D-PL1-12: a standalone enable shows the root's skipped skill after its row and before the MCP notices", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      mcpServers: { server1: { command: "node" } },
    });
    await writeCollidingSkill(path.join(mpRoot, "plugins", "foo"), "foo");
    await writeCommentedUserAdapterFile(home);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithMcpAdapterLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
      {
        severity: "warning",
        message:
          'Plugin "foo" [user] enabled; 1 declared component has a note.\n\nskill source "s1" in "[redacted path]',
      },
      USER_COMMENTS_DROPPED_NOTICE,
    ]);
  });
});

test("D-PL1-12: a standalone enable whose only staging warning is hygiene shows no diagnostic", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      withAgent: true,
    });
    await writeToolDroppingAgent(path.join(mpRoot, "plugins", "foo"));
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithSoftDeps({
        piSubagentsLoaded: true,
        mcpImplementation: "none",
        workflowEngineLoaded: false,
      }),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ● foo v1.2.3 (installed)\n\n/reload to pick up changes" },
    ]);
  });
});

test("D-PL1-12: a standalone enable whose config write fails after the root committed shows no diagnostic", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeCollidingSkill(path.join(mpRoot, "plugins", "foo"), "foo");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      writeConfigEntries() {
        return rejectUnknown(new Error("config write denied"));
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        severity: "error",
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user]",
          "  ⊘ foo v1.2.3 (failed)",
          "    cause: config write denied",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PL1-12: a standalone enable shows no diagnostic for a re-enabled dependency whose skills collide", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    await writeCollidingSkill(path.join(mpRoot, "plugins", "b"), "b");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● a v1.0.0 (installed)",
          "  ● b@official v1.0.0 (installed) {dependency enabled}",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PL1-12: an orchestrated enable carries both halves of the root's staging warnings and sends nothing", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
      withAgent: true,
    });
    await writeCollidingSkill(path.join(mpRoot, "plugins", "foo"), "foo");
    await writeToolDroppingAgent(path.join(mpRoot, "plugins", "foo"));
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "enabled",
      name: "foo",
      version: "1.2.3",
      stagedAgents: true,
      stagingWarnings: [
        {
          kind: "discovery",
          message: `skill source "s1" in "${path.join(mpRoot, "plugins", "foo", "skills")}" elides to generated name "foo-s1", already produced by skill source "foo-s1"; ignoring duplicate.`,
        },
        { kind: "hygiene", message: "[helper] dropped tools: WebFetch" },
      ],
    });
    assert.deepStrictEqual(notifications, []);
  });
});

test("D-PL1-12: an orchestrated enable with no staging warning carries no stagingWarnings member", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    const { ctx } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabled({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, { status: "enabled", name: "foo", version: "1.2.3" });
  });
});

test("D-PL1-12: an orchestrated disable of a plugin whose skills collide carries no stagingWarnings member", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeCollidingSkill(path.join(mpRoot, "plugins", "foo"), "foo");
    const options = {
      ctx: makeCtx(cwd).ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      scope: "user",
      notifications: { mode: "orchestrated" },
    } as const;
    await setPluginEnabled({ ...options, enable: true });

    // act
    const outcome = await setPluginEnabled({ ...options, enable: false });

    // assert
    assert.deepStrictEqual(outcome, { status: "disabled", name: "foo", version: "1.2.3" });
  });
});

test("D-PL1-12: an orchestrated enable whose save fails after the root's ledger carries no stagingWarnings member", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.2.3",
    });
    await writeCollidingSkill(path.join(mpRoot, "plugins", "foo"), "foo");
    const failure = new Error("state save denied");
    const transaction: EnableDisableTransaction = {
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      async withLockedStateTransaction(locations, run) {
        return withLockedStateTransaction(locations, async (tx) =>
          run({ state: tx.state, save: () => rejectUnknown(failure) }),
        );
      },
    };
    const setPluginEnabledForOwner = createSetPluginEnabled(
      transaction,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    const outcome = await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      scope: "user",
      notifications: { mode: "orchestrated" },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      reason: "unreadable",
      error: failure,
      cause: "state save denied",
    });
    assert.deepStrictEqual(notifications, []);
  });
});

// ─── D-SG-19: one GitHub transport context per enable command ───────────────

/** D-SG-19: a transport context whose checks must not run, for a case that clones nothing. */
function unplannedTransportContext(): PluginTransportContext {
  const unasked = (): Promise<never> => Promise.reject(new Error("no plan is made"));
  return createPluginTransportContext({
    env: {},
    platform: "linux",
    ssh: {
      probe: unasked,
      userOverride: unasked,
      urlRewritten: unasked,
      showsDirectGitHub: unasked,
      showsDirectGitHubThroughGit: unasked,
    },
  });
}

/**
 * D-SG-19: a transaction whose install ledger records, per plugin, the
 * transport context its options carry, then runs the real ledger.
 */
function contextRecordingTransaction(
  received: Array<{ readonly plugin: string; readonly context: unknown }>,
): EnableDisableTransaction {
  return {
    ...REAL_ENABLE_DISABLE_TRANSACTION,
    runInstallLedger(state, locations, options, capture) {
      received.push({ plugin: options.plugin, context: options.transportContext });
      return REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
    },
  };
}

test("D-SG-19: an enable makes one transport context and gives it to the root's and every re-enabled member's ledger", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const made: PluginTransportContext[] = [];
    const received: Array<{ readonly plugin: string; readonly context: unknown }> = [];
    const setPluginEnabledForOwner = createSetPluginEnabled(
      contextRecordingTransaction(received),
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      process.env,
      () => {
        const context = unplannedTransportContext();
        made.push(context);
        return context;
      },
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.equal(made.length, 1);
    assert.deepStrictEqual(
      received.map(({ plugin, context }) => ({ plugin, shared: context === made[0] })),
      [
        { plugin: "b", shared: true },
        { plugin: "a", shared: true },
      ],
    );
  });
});

test("D-SG-19: an enable given a transport context passes it to every ledger and makes none", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const given = unplannedTransportContext();
    let made = 0;
    const received: Array<{ readonly plugin: string; readonly context: unknown }> = [];
    const setPluginEnabledForOwner = createSetPluginEnabled(
      contextRecordingTransaction(received),
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      process.env,
      () => {
        made += 1;
        return unplannedTransportContext();
      },
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabledForOwner({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      transportContext: given,
    });

    // assert
    assert.deepStrictEqual(
      {
        made,
        received: received.map(({ plugin, context }) => ({ plugin, given: context === given })),
      },
      {
        made: 0,
        received: [
          { plugin: "b", given: true },
          { plugin: "a", given: true },
        ],
      },
    );
  });
});

test("D-SG-19: two enable commands make two transport contexts", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const made: PluginTransportContext[] = [];
    const received: Array<{ readonly plugin: string; readonly context: unknown }> = [];
    const setPluginEnabledForOwner = createSetPluginEnabled(
      contextRecordingTransaction(received),
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      process.env,
      () => {
        const context = unplannedTransportContext();
        made.push(context);
        return context;
      },
    );
    const enable = async (plugin: string): Promise<void> => {
      const { ctx } = makeCtx(cwd);
      await setPluginEnabledForOwner({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        marketplace: "official",
        plugin,
        enable: true,
        scope: "user",
      });
    };

    // act
    await enable("a");
    await enable("b");

    // assert
    assert.deepStrictEqual(
      {
        made: made.length,
        plugins: received.map(({ plugin }) => plugin),
        firstOwn: received[0]?.context === made[0],
        secondOwn: received[1]?.context === made[1],
        distinct: made[0] !== made[1],
      },
      { made: 2, plugins: ["a", "b"], firstOwn: true, secondOwn: true, distinct: true },
    );
  });
});

// ─── D-SG-22: each enable row names the transport of its own clone ──────────

/**
 * D-SG-22: a transaction whose install ledger, for each plugin `notes` names,
 * records that note into its options' transport context under the plugin's
 * `<plugin>@<marketplace>`, as a re-clone of its source does, then runs the
 * real ledger, or throws `fail` when it is given: for the plugin
 * `failingSubject` names, or for every plugin without it.
 */
function cloningTransaction(
  notes: Readonly<Record<string, CloneTransportNote>>,
  fail?: Error,
  failingSubject?: string,
): EnableDisableTransaction {
  return {
    ...REAL_ENABLE_DISABLE_TRANSACTION,
    runInstallLedger(state, locations, options, capture) {
      const subject = `${options.plugin}@${options.marketplace}`;
      const note = notes[subject];
      if (note !== undefined) {
        options.transportContext?.notes.record(subject, note);
      }

      const fails = fail !== undefined && (failingSubject ?? subject) === subject;
      return fails
        ? Promise.reject(fail)
        : REAL_ENABLE_DISABLE_TRANSACTION.runInstallLedger(state, locations, options, capture);
    },
  };
}

/** D-SG-22: an enable command over `transaction`, with a context whose checks must not run. */
function enableOver(
  transaction: EnableDisableTransaction,
): ReturnType<typeof createSetPluginEnabled> {
  return createSetPluginEnabled(
    transaction,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    process.env,
    unplannedTransportContext,
  );
}

test("D-SG-22: an enable whose root and a re-enabled member re-clone names each clone under its own row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(
      cloningTransaction({
        "a@official": { note: "ssh-not-configured", url: "https://github.com/acme/a.git" },
        "b@official": { note: "via-ssh", url: "git@github.com:acme/b.git" },
      }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● a v1.0.0 (installed)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/a.git",
          "  ● b@official v1.0.0 (installed) {dependency enabled}",
          "    Cloning via SSH: git@github.com:acme/b.git",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
  });
});

test("D-SG-22: an enable over kept clones names no clone", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(cloningTransaction({}));
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● official [user]",
          "  ● a v1.0.0 (installed)",
          "  ● b@official v1.0.0 (installed) {dependency enabled}",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
  });
});

test("D-SG-22: an enable whose re-clone fails names each attempt under its failed row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [{ name: "a", version: "1.0.0", enabled: false }]);
    const enable = enableOver(
      cloningTransaction(
        {
          "a@official": {
            note: "ssh-not-configured",
            url: "https://github.com/acme/a.git",
            retries: ["git@github.com:acme/a.git"],
          },
        },
        new Error("both clones failed"),
      ),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a v1.0.0 (failed)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/a.git",
          "    HTTPS clone failed, retrying with SSH: git@github.com:acme/a.git",
          "    cause: both clones failed",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: an enable given a transport context names the clones its collector keeps for its rows", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [{ name: "a", version: "1.0.0", enabled: false }]);
    const given = unplannedTransportContext();
    const enable = enableOver(
      cloningTransaction({
        "a@official": { note: "via-https", url: "https://github.com/acme/a.git" },
      }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      transportContext: given,
    });

    // assert
    assert.deepStrictEqual(
      {
        kept: given.notes.noteFor("a@official"),
        message: notifications.map((notification) => notification.message),
      },
      {
        kept: { note: "via-https", url: "https://github.com/acme/a.git" },
        message: [
          [
            "● official [user]",
            "  ● a v1.0.0 (installed)",
            "    Cloning via HTTPS: https://github.com/acme/a.git",
            "",
            "/reload to pick up changes",
          ].join("\n"),
        ],
      },
    );
  });
});

test("D-SG-22: an enable whose re-enabled member's re-clone fails names that member's clone on the root's failed row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(
      cloningTransaction(
        {
          "b@official": {
            note: "ssh-not-configured",
            url: "https://github.com/acme/b.git",
            retries: ["git@github.com:acme/b.git"],
          },
        },
        new Error("both clones failed"),
        "b@official",
      ),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a v1.0.0 (failed) {dependency failed}",
          "    b@official: SSH not configured, cloning via HTTPS: https://github.com/acme/b.git",
          "    b@official: HTTPS clone failed, retrying with SSH: git@github.com:acme/b.git",
          "    cause: both clones failed",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: an already-enabled plugin whose re-enabled member's re-clone fails names that member's clone on its failed row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: true },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(
      cloningTransaction(
        { "b@official": { note: "via-https", url: "https://github.com/acme/b.git" } },
        new Error("clone failed"),
        "b@official",
      ),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a v1.0.0 (failed) {dependency failed}",
          "    b@official: Cloning via HTTPS: https://github.com/acme/b.git",
          "    cause: clone failed",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: an enable whose own re-clone fails after its member's names only its own clone, unlabelled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(
      cloningTransaction(
        {
          "a@official": { note: "ssh-not-configured", url: "https://github.com/acme/a.git" },
          "b@official": { note: "via-ssh", url: "git@github.com:acme/b.git" },
        },
        new Error("clone failed"),
        "a@official",
      ),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a v1.0.0 (failed)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/a.git",
          "    cause: clone failed",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: an enable whose config write fails after every re-clone names only the root's clone, unlabelled", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver({
      ...cloningTransaction({
        "a@official": { note: "via-https", url: "https://github.com/acme/a.git" },
        "b@official": { note: "via-ssh", url: "git@github.com:acme/b.git" },
      }),
      writeConfigEntries() {
        return rejectUnknown(new Error("config write denied"));
      },
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a v1.0.0 (failed)",
          "    Cloning via HTTPS: https://github.com/acme/a.git",
          "    cause: config write denied",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

/**
 * D-SG-22: `transaction` with a locked state transaction whose save rejects
 * with `fail` after the run reached it.
 */
function savingFailsTransaction(
  transaction: EnableDisableTransaction,
  fail: Error,
): EnableDisableTransaction {
  return {
    ...transaction,
    async withLockedStateTransaction(locations, run) {
      return withLockedStateTransaction(locations, async (tx) =>
        run({ state: tx.state, save: () => Promise.reject(fail) }),
      );
    },
  };
}

test("D-SG-22: an enable whose save fails after its re-clone names that clone on its failed row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "a", version: "1.0.0", dependencies: [{ name: "b" }], enabled: false },
      { name: "b", version: "1.0.0", enabled: false },
    ]);
    const enable = enableOver(
      savingFailsTransaction(
        cloningTransaction({
          "a@official": { note: "ssh-not-configured", url: "https://github.com/acme/a.git" },
          "b@official": { note: "via-ssh", url: "git@github.com:acme/b.git" },
        }),
        new Error("state.json could not be saved"),
      ),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a (failed)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/a.git",
          "    cause: state.json could not be saved",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: an enable whose transaction fails before any clone keeps its failed row", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [{ name: "a", version: "1.0.0", enabled: false }]);
    const given = unplannedTransportContext();
    given.notes.record("b@official", { note: "via-ssh", url: "git@github.com:acme/b.git" });
    const enable = enableOver({
      ...cloningTransaction({}),
      withLockedStateTransaction() {
        return rejectUnknown(new Error("state lock unavailable"));
      },
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: true,
      scope: "user",
      transportContext: given,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a (failed)",
          "    cause: state lock unavailable",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-SG-22: a disable whose transaction fails keeps its failed row, whatever clone the context holds", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [{ name: "a", version: "1.0.0", enabled: true }]);
    const given = unplannedTransportContext();
    given.notes.record("a@official", { note: "via-ssh", url: "git@github.com:acme/a.git" });
    const disable = enableOver({
      ...REAL_ENABLE_DISABLE_TRANSACTION,
      withLockedStateTransaction() {
        return rejectUnknown(new Error("state lock unavailable"));
      },
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await disable({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "official",
      plugin: "a",
      enable: false,
      scope: "user",
      transportContext: given,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ a (failed)",
          "    cause: state lock unavailable",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("only a fresh typed enable installs optional plugins and reports their warnings and notices", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const { mpRoot, statePath } = await seedRealDisabledMarketplace(home, {
      marketplaceName: "mp",
      pluginName: "foo",
      version: "1.0.0",
    });
    await writeFile(
      path.join(mpRoot, "plugins", "foo", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "foo", version: "1.0.0", optionalDependencies: ["kit", "gone"] }),
    );
    const calls: string[] = [];
    const enable = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      undefined,
      undefined,
      ({ plugin }) => {
        calls.push(plugin);
        if (plugin === "gone") {
          return Promise.resolve({
            status: "failed",
            error: new Error("missing"),
            cause: "missing",
            reasons: ["not in manifest"],
          });
        }

        return Promise.resolve({
          status: "installed",
          members: [
            {
              key: "kit@mp",
              name: "kit",
              marketplace: "mp",
              requiredBy: undefined,
              version: "1.0.0",
              declaresAgents: false,
              declaresMcp: false,
              declaresWorkflows: false,
              pluginRoot: path.join(mpRoot, "kit"),
              hasStagedHooks: false,
              userConfig: undefined,
              fellBackToCurrentCopy: false,
              reEnabledFromRecord: false,
            },
          ],
          stagingWarnings: [{ kind: "discovery", message: "kit warning" }],
          mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" }],
        });
      },
    );
    const { ctx, notifications } = makeCtx(cwd);
    const request = {
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      marketplace: "mp",
      plugin: "foo",
      scope: "user",
      enable: true,
    } as const;

    // act
    await enable(request);
    const committed = JSON.parse(await readFile(statePath, "utf8")) as {
      marketplaces: { mp: { plugins: { foo: { enabled: boolean } } } };
    };
    await enable(request);
    await enable({ ...request, enable: false });
    await enable({ ...request, notifications: { mode: "orchestrated" } });

    // assert
    assert.equal(committed.marketplaces.mp.plugins.foo.enabled, true);
    assert.deepEqual(calls, ["kit", "gone"]);
    assert.equal(notifications[0]?.severity, "warning");
    assert.match(notifications[0]?.message ?? "", /gone@mp.*skipped/u);
    assert.match(notifications[0]?.message ?? "", /kit@mp.*installed/u);
    assert.match(notifications[1]?.message ?? "", /kit warning/u);
    assert.deepEqual(notifications[2], USER_COMMENTS_DROPPED_NOTICE);
  });
});

test("a fresh enable checks optional plugins of the dependency it turned on", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEnableCascadeFixture(home, { declareDependency: true, dependencyEnabled: false });
    await writeFile(
      path.join(home, "tools-src", "plugins", "formatter", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "formatter", version: "2.1.0", optionalDependencies: ["gone"] }),
    );
    const enable = createSetPluginEnabled(
      REAL_ENABLE_DISABLE_TRANSACTION,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      undefined,
      undefined,
      ({ readWorkflowClaims }) =>
        Promise.resolve({
          status: "failed",
          error: new Error(
            readWorkflowClaims === claimsGreet ? "missing formatter tool" : "lost claims",
          ),
          cause: "missing",
          reasons: ["not in manifest"],
        }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await enable({
      ctx,
      cwd,
      enable: true,
      marketplace: "official",
      plugin: "helper",
      scope: "user",
      run: runWithNothingLoaded(),
      readWorkflowClaims: claimsGreet,
    });

    // assert
    assert.match(notifications[0]?.message ?? "", /gone@tools.*skipped/u);
    assert.match(notifications[0]?.message ?? "", /missing formatter tool/u);
  });
});

for (const local of [false, true]) {
  test(`a project can hide and restore a user plugin in the ${local ? "local" : "base"} layer`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const { statePath } = await writeUserState(home, {
        marketplaceName: "mp",
        pluginName: "foo",
        disabled: false,
      });
      const before = await readFile(statePath);
      const project = locationsFor("project", cwd);
      const { ctx, notifications } = makeCtx(cwd);
      const opts = { ctx, cwd, local, scope: "project" as const, plugin: "foo", marketplace: "mp" };

      // act
      await setPluginEnabled({ ...opts, enable: false, run: runWithNothingLoaded() });
      const hidden = await readConfig(
        local ? project.localConfigJsonPath : project.baseConfigJsonPath,
      );
      await setPluginEnabled({ ...opts, enable: false, run: runWithNothingLoaded() });
      await setPluginEnabled({ ...opts, enable: true, run: runWithNothingLoaded() });

      // assert
      assert.deepEqual(hidden, { schemaVersion: 1, plugins: { "foo@mp": { enabled: false } } });
      assert.match(notifications[1]!.message, /already disabled/);
      assert.match(notifications[2]!.message, /foo .*installed/);
      assert.deepEqual((await loadMergedScopeConfig(project)).merged.plugins, {});
      assert.deepEqual(await readFile(statePath), before);
      assert.equal(existsSync(project.stateJsonPath), false);
    });
  });
}

test("a project marketplace alone cannot turn on a disabled user plugin", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: true });
    await writeUserState(home, {
      marketplaceName: "mp",
      pluginName: "other",
      disabled: false,
      scope: "project",
      cwd,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      scope: "project",
      plugin: "foo",
      marketplace: "mp",
      enable: true,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.match(notifications[0]!.message, /not installed/);
    assert.equal(existsSync(locationsFor("project", cwd).baseConfigJsonPath), false);
  });
});

test("a project must hide the user plugin that needs a dependency first", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "shared-lib", version: "1.0.0", enabled: true },
      { name: "helper", version: "1.0.0", dependencies: [{ name: "shared-lib" }], enabled: true },
    ]);
    const { ctx, notifications } = makeCtx(cwd);
    const opts = { ctx, cwd, marketplace: "official", scope: "project" as const, enable: false };

    // act
    await setPluginEnabled({ ...opts, plugin: "shared-lib", run: runWithNothingLoaded() });
    await setPluginEnabled({ ...opts, plugin: "helper", run: runWithNothingLoaded() });
    await setPluginEnabled({ ...opts, plugin: "shared-lib", run: runWithNothingLoaded() });
    await setPluginEnabled({
      ctx: { ...ctx, isProjectTrusted: () => true },
      cwd,
      marketplace: "official",
      plugin: "shared-lib",
      enable: true,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.match(notifications[0]!.message, /Disable helper@official first/);
    assert.match(notifications[2]!.message, /shared-lib .*disabled/);
    assert.match(notifications[3]!.message, /official .project./);
    const project = await loadMergedScopeConfig(locationsFor("project", cwd));
    assert.deepEqual(project.merged.plugins, {
      "helper@official": { entry: { enabled: false }, source: "base" },
    });
  });
});

test("a local project override leaves the shared project config alone", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const project = locationsFor("project", cwd);
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      marketplace: "mp",
      plugin: "foo",
      scope: "project",
      local: true,
      enable: false,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.deepEqual(await readConfig(project.localConfigJsonPath), {
      schemaVersion: 1,
      plugins: { "foo@mp": { enabled: false } },
    });
    assert.equal(existsSync(project.baseConfigJsonPath), false);
  });
});

test("an untrusted project cannot redirect an unscoped command to its override", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const project = locationsFor("project", cwd);
    const config = JSON.stringify({ plugins: { "foo@mp": { enabled: false } } });
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(project.baseConfigJsonPath, config);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx: { ...ctx, isProjectTrusted: () => false },
      cwd,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.match(notifications[0]!.message, /already enabled/);
    assert.equal(await readFile(project.baseConfigJsonPath, "utf8"), config);
  });
});

test("enabling a user plugin refuses to erase other project settings", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const project = locationsFor("project", cwd);
    const config = JSON.stringify({ plugins: { "foo@mp": { enabled: false, partial: true } } });
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(project.baseConfigJsonPath, config);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      scope: "project",
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /foo@mp has other settings/);
    assert.equal(await readFile(project.baseConfigJsonPath, "utf8"), config);
  });
});

test("disabling a user plugin keeps other settings of its project declaration", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const project = locationsFor("project", cwd);
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(
      project.baseConfigJsonPath,
      JSON.stringify({ plugins: { "foo@mp": { enabled: true, partial: true } } }),
    );
    const { ctx } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      scope: "project",
      marketplace: "mp",
      plugin: "foo",
      enable: false,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.deepEqual(await readConfig(project.baseConfigJsonPath), {
      schemaVersion: 1,
      plugins: { "foo@mp": { enabled: false, partial: true } },
    });
  });
});

test("restoring a user plugin leaves both overrides in place until the project restores its dependency", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await seedEdepGraph(home, [
      { name: "lib", version: "1.0.0", enabled: true },
      { name: "app", version: "1.0.0", dependencies: [{ name: "lib" }], enabled: true },
    ]);
    const { ctx, notifications } = makeCtx(cwd);
    const opts = { ctx, cwd, marketplace: "official", scope: "project" as const };
    await setPluginEnabled({ ...opts, enable: false, plugin: "app", run: runWithNothingLoaded() });
    await setPluginEnabled({ ...opts, enable: false, plugin: "lib", run: runWithNothingLoaded() });
    const project = locationsFor("project", cwd);
    const before = await readFile(project.baseConfigJsonPath);

    // act
    await setPluginEnabled({ ...opts, enable: true, plugin: "app", run: runWithNothingLoaded() });

    // assert
    assert.equal(notifications[2]!.severity, "error");
    assert.match(notifications[2]!.message, /Enable lib@official first, then app@official/);
    assert.deepEqual(await readFile(project.baseConfigJsonPath), before);
  });
});

test("a local enable refuses to expose another project override that hides the same user plugin", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    await writeUserState(home, { marketplaceName: "mp", pluginName: "foo", disabled: false });
    const project = locationsFor("project", cwd);
    const config = JSON.stringify({ plugins: { "foo@mp": { enabled: false } } });
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(project.baseConfigJsonPath, config);
    await writeFile(project.localConfigJsonPath, config);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await setPluginEnabled({
      ctx,
      cwd,
      scope: "project",
      local: true,
      marketplace: "mp",
      plugin: "foo",
      enable: true,
      run: runWithNothingLoaded(),
    });

    // assert
    assert.equal(notifications[0]!.severity, "error");
    assert.match(notifications[0]!.message, /Both project layers disable foo@mp/);
    assert.equal(await readFile(project.baseConfigJsonPath, "utf8"), config);
    assert.equal(await readFile(project.localConfigJsonPath, "utf8"), config);
  });
});
