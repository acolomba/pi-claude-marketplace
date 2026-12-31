// orchestrators/plugin/install-flow-results.ts
//
// Typed install outcome, promotion, declaration, and warning projection.
import { isDeepStrictEqual } from "node:util";

import { needsPiSubagents } from "../../domain/components/hooks/pi-subagents-need.ts";
import { unsetOptionsOf } from "../../domain/option-state.ts";
import { unreadFilesOf, type SavedPluginOptions } from "../../domain/option-values.ts";
import { parseUserConfig } from "../../domain/user-config.ts";
import { writePluginConfigEntry } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { isRecordedButDisabled } from "../../persistence/state-io.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  errorMessage,
  PluginShapeError,
  rethrowInvalidGitHubBaseUrl,
  type MarketplaceInLocalLayerOnlyError,
  type MarketplaceSourceUndeclarableError,
} from "../../shared/errors.ts";
import { notifyWithContext, type MarketplaceRows } from "../../shared/notify-context.ts";
import { skipSeverity } from "../../shared/notify-reasons.ts";
import { ownValue } from "../../shared/own-key.ts";
import { recordedServersSourceFor } from "../mcp/recorded-servers.ts";

import { supersedePinRefreshes } from "./dependency-move.ts";
import { movedFromRow } from "./dependency-settle.ts";
import {
  CASCADE_CONTEXT,
  cascadeFailureCause,
  composeCascadeFailureMessage,
  composeCascadeMemberRow,
  composeCascadeMemberRows,
} from "./install-cascade.messaging.ts";
import { turnedOnPatch } from "./install-declared-enabled.ts";
import { runInstallLedger } from "./install-outcome.ts";
import {
  classifyEntityShapeError,
  classifyInstallFailure,
  composeInstallFailureMessage,
  composePromotedRow,
  configSaveLines,
  configSaveReason,
  formatOrchestratedCause,
  unsetOptionsLine,
  withConfigSaveReason,
} from "./install.messaging.ts";
import { readRecordMcpDependency } from "./mcp-verdict-read.ts";
import { mcpDependencyOf } from "./mcp-verdict.ts";
import {
  installedPlugins,
  savePluginOptions,
  type InstalledPlugin,
  type OptionSaveAnswer,
  type TypedOption,
} from "./option-save.ts";
import {
  localOnlyMarketplaceRefusal,
  overwriteDisabledMemberEntries,
  pluginLayerVerdict,
  recordedSourcePin,
  undeclarableMarketplaceRefusal,
  sweepWorkflowsStaging,
  writeAdoptingConfigEntries,
  type TargetLayers,
} from "./shared.ts";
import { surfaceStagingDiagnostics } from "./staging-diagnostics.ts";
import { leftOutNote, optionalNote } from "./update-row.ts";

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { UserConfigSchema } from "../../domain/user-config.ts";
import type { PluginConfigEntry, ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { NotificationContext, SoftDepStatus } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { McpDependency } from "../../shared/concerns/soft-dep.ts";
import type { RemovalOps } from "../../shared/fs-utils.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type {
  CascadeNotificationMessage,
  CloneTransportNote,
  ComponentNames,
  ContentReason,
  McpConfigNotice,
} from "../../shared/notification-types.ts";
import type { DiscoveryWarning } from "../../shared/staging-warnings.ts";
import type { Scope } from "../../shared/types.ts";
import type { GitHubCloneNotes } from "../github-transport.ts";
import type {
  InstallPluginOutcome,
  MovedDependency,
  OptionalDependencyRow,
  UpdateDependencyRow,
} from "../types.ts";
import type { CascadeFailureSubject, CascadeInstalledRow } from "./install-cascade.messaging.ts";
import type { CascadeMemberOutcome, CascadeSkippedMember } from "./install-cascade.ts";
import type { CascadeFailureSink } from "./install-flow-cascade-context.ts";
import type { CascadeInstallOptions, CascadeTransaction } from "./install-flow-cascade-context.ts";
import type {
  InstallFailureCapture,
  InstallLedgerResult,
  InstallLedgerSummary,
  InstallPluginNotifications,
} from "./install-outcome.ts";
import type { OptionalDependencyRows } from "./optional-dependencies.ts";
import type { surfaceDiscoveryWarnings } from "./staging-diagnostics.ts";

/** D-PO3-03: the option values that the user typed with an install. */
export interface InstallOptionValues {
  /** The pairs in the order typed. */
  readonly pairs: readonly TypedOption[];
  /** The sentences for arguments that are no pair. */
  readonly faults: readonly string[];
  /** Pi's trust answer for the install's `cwd`. */
  readonly projectTrusted: boolean;
}

export interface ResultInstallOptions extends CascadeInstallOptions {
  readonly scope: Scope;
  readonly cwd: string;
  readonly marketplace: string;
  readonly plugin: string;
  readonly pinVersionOverride?: string;
  readonly notifications?: InstallPluginNotifications;
  readonly optionValues?: InstallOptionValues;
}

export type HydratableMember = Pick<
  CascadeMemberOutcome,
  "key" | "name" | "marketplace" | "pluginRoot" | "hasStagedHooks" | "userConfig"
>;

/**
 * The one declaration an ORCHESTRATED install owes its own config entry.
 *
 * WR-09 forbids an orchestrated caller the full write-back -- reconcile derives
 * desired state FROM the merged config, so rewriting it would clobber a
 * per-machine override. It does NOT forbid the DFEN-04 / D-102-04 disabled
 * stamp, and that stamp must be declared or the very next `resources_discover`
 * undoes the install: without it the record lands disabled while the entry the
 * reconcile planner reads says nothing about enablement; the next reload reads
 * absent-as-enabled (D-04), finds the record disabled, and plans an enable,
 * re-enabling a plugin whose author declared it off.
 *
 * D-04-02: no dependency plugin gets a key. The desired-state config names
 * only the plugins the user asked for by name; each dependency's record carries
 * `provenance: "dependency"`, and D-04-05's exemption in `buildUninstallBucket`
 * is what keeps that record out of the uninstall sweep on the next reload.
 *
 * The stamp addresses `targetConfigPath` -- which for reconcile is the file the
 * plugin's own declaration lives in (see `ResultInstallOptions.local`) -- and
 * is spread over the existing entry, so no forward-compat key (D-09) and no
 * sibling entry is disturbed.
 *
 * The stamp's condition is the landed-disabled verdict and nothing else. That
 * verdict already required the caller's opt-in (so `import` never reaches
 * here, D-102-03) and an ABSENT `enabled` key (so a value the user wrote is
 * never rewritten, D-102-04); re-testing either would be a second, drift-prone
 * copy of the same gate.
 *
 * Nothing to declare writes nothing at all, which is the shape a plugin
 * installed enabled produces -- RECON-05 byte stability.
 *
 * The stamp goes through `writePluginConfigEntry`, SPLIT-02 / D-102-09's sole
 * sanctioned single-entry writer. The batched writer is not interchangeable
 * here: it always emits a `marketplaces` key, so routing the stamp through it
 * would add `"marketplaces": {}` to a file that declares none.
 */
export async function writeOrchestratedDeclarations(args: {
  readonly current: ScopeConfig;
  readonly targetConfigPath: string;
  readonly scopeRoot: string;
  readonly plugin: string;
  readonly marketplace: string;
  readonly landedDisabled: boolean;
}): Promise<void> {
  if (args.landedDisabled) {
    await writePluginConfigEntry(
      args.current,
      args.targetConfigPath,
      args.scopeRoot,
      args.plugin,
      args.marketplace,
      { enabled: false },
    );
  }
}

/**
 * POST-state-commit side effects and their soft warnings (D-08 / AS-6 /
 * AS-7 / WARN-01). The state record is already committed, so every arm is
 * defensive: a failure here must not strand a successful install.
 *
 * D-19-01 gates the HYGIENE warnings on orchestrated mode, where the cascade
 * caller owns a `pushDiagnostic` channel. A deferred data-dir mkdir describes
 * housekeeping the extension will retry; `MarketplaceNotificationMessage` has
 * no field for one, and a standalone user has nothing to do about it.
 *
 * D-141-03 amends that for the DISCOVERY warnings, which ride
 * `installCtx.discoveryWarnings` and surface in BOTH modes. A discovery
 * warning says the installed artifact set does not match what the plugin
 * author shipped, and the install row's resource count gives the user no
 * baseline to notice the shortfall. The caller renders the standalone half
 * through `./staging-diagnostics.ts::surfaceDiscoveryWarnings`; update,
 * reinstall and enable render theirs through `surfaceStagingDiagnostics`
 * (D-141-05). Every bridge tags its warnings at the producer, and the ledger
 * partitions them by tag (D-PL1-02, D-PL1-03).
 */
export async function collectPostCommitWarnings(
  installCtx: InstallLedgerSummary,
  completionCache: CompletionCache,
  orchestrated: boolean,
  ensurePluginDataDir: () => Promise<void>,
): Promise<string[]> {
  const { locations, marketplace, plugin } = installCtx;
  const warnings: string[] = [];
  // Hygiene warnings ride the returned array only in orchestrated mode
  // (D-19-01); logged unconditionally either way so a standalone install
  // does not drop the failure without a trace.
  const push = (msg: string): void => {
    hookDebugLog(msg);
    if (orchestrated) {
      warnings.push(msg);
    }
  };

  // D-141-03: never gated. The standalone caller does not read the returned
  // array; it renders the typed `installCtx.discoveryWarnings` itself
  // (D-PL1-04).
  warnings.push(...installCtx.discoveryWarnings.map((w) => w.message));

  // AS-6 / D-08: eager per-plugin data dir mkdir.
  try {
    await ensurePluginDataDir();
  } catch (mkdirErr) {
    push(
      `Plugin "${plugin}" installed; data dir creation deferred at ${installCtx.pluginDataDir}: ${errorMessage(mkdirErr)}`,
    );
  }

  // D-03-INV: the plugin moved from "available" to "installed", so drop the
  // cache file of this marketplace and let the next read rebuild it.
  // A failed drop is not shown in any mode (SCACHE-05).
  try {
    await completionCache.dropMarketplaceCache(await locations.pluginCacheFile(marketplace));
  } catch (err) {
    hookDebugLog(
      `install: completion-cache drop failed for ${plugin}@${marketplace}: ${errorMessage(err)}`,
    );
  }

  // AS-7 / W-08 / B-08: agents-bridge preserved foreign-content rows during
  // prepare. The NEW agents installed; the preserved rows are a
  // manual-cleanup hint recorded in agents-index.json regardless.
  if (installCtx.agentForeignFailures.length > 0) {
    const detail = installCtx.agentForeignFailures
      .map((f) => `${f.generatedName}: ${f.reason}`)
      .join("; ");
    push(
      `Plugin "${plugin}" installed; ${installCtx.agentForeignFailures.length.toString()} pre-existing agent file(s) preserved on disk: ${detail}`,
    );
  }

  // WARN-01 / D-86-03: skills/commands whose SOURCE frontmatter could not be
  // parsed were degraded (synthesized / neutralized) but still installed.
  // The per-component detail rides here; the closed-set reason token rides
  // the install row.
  for (const d of installCtx.frontmatterDegradations) {
    push(`${plugin}/${d.generatedName}: ${d.parseError}`);
  }

  // Bridge-side soft warnings (e.g. agents-bridge cleanup-leak return values
  // aggregated during the staged phases).
  for (const w of installCtx.bridgeWarnings) {
    push(w.message);
  }

  // WLIF-01: sweep workflow staging trees a previous run abandoned. Installing
  // is what creates them, so the install side has to sweep or a machine that
  // never uninstalls never would. Debug-logged only (D-19-01): no row is
  // pushed, because a cleanup the user did not ask for does not narrate itself.
  await sweepWorkflowsStaging(installCtx.locations, "install", `${plugin}@${marketplace}`);

  return warnings;
}

/**
 * Emit a single-plugin `(failed)` row and return the matching outcome.
 * Shared by the CFG-03 invalid-config abort and the defensive
 * internal-error arm, which differ only in their reason token.
 *
 * CR-02: row-level `scope` is OMITTED -- the marketplace block carries the
 * same scope and `renderScopeBracket` suppresses the duplicate.
 */
export function failedRowOutcome(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly error: Error;
  readonly reasons: readonly ContentReason[];
  readonly orchestrated: boolean;
  /** UPD-DEP-D1: the moves that landed before the failure. */
  readonly moved?: readonly MovedDependency[] | undefined;
}): InstallPluginOutcome {
  const { ctx, run, marketplace, scope, plugin, error, reasons, orchestrated } = args;
  const cause = error.message;
  if (orchestrated) {
    return { status: "failed", error, cause, ...movedMember(args.moved) };
  }

  notifyWithContext(
    ctx,
    run,
    CASCADE_CONTEXT,
    [
      {
        name: marketplace,
        scope,
        plugins: [
          {
            status: "failed",
            severity: "error" as const,
            name: plugin,
            reasons,
            cause: error,
          },
          ...movedRows(args.moved),
        ],
      },
    ],
    undefined,
    "single",
  );
  return { status: "failed", error, cause, ...movedMember(args.moved) };
}

/**
 * D-PO3-02: what the result of an install says about the options of the plugin
 * that are not set: the line and the two numbers, or nothing when every option
 * is set. `schema` holds the options that the plugin declares.
 */
function unsetOptionsReport(
  pluginId: string,
  schema: UserConfigSchema | undefined,
  saved: SavedPluginOptions,
): OptionsReport["details"] {
  const unsetOptions = unsetOptionsOf(schema, saved);
  return unsetOptions === undefined
    ? {}
    : {
        advisories: [unsetOptionsLine(pluginId, unsetOptions, unreadFilesOf(saved))],
        unsetOptions,
      };
}

/** What an install reports about the options of the plugin that the user named. */
export interface OptionsReport {
  /** The members of the notification that speak of the options. */
  readonly details: Pick<CascadeNotificationMessage, "advisories" | "unsetOptions">;
  /** Why typed values were not saved, or not followed by the servers: a warning (D-PO3-03). */
  readonly reason?: ContentReason | undefined;
  /** The MCP config notices of the install, as they are after the save. */
  readonly notices: readonly McpConfigNotice[];
}

/**
 * The notices of an install after its option values were saved. The sync judged
 * the named plugin's servers by the new values, so its notices replace those of
 * the install that call such a server held back. A scope that the sync left out,
 * or whose file it could not change, keeps them, and so does another plugin.
 */
function noticesAfterSave(
  installed: readonly McpConfigNotice[],
  { plugin, marketplace }: Pick<ResultInstallOptions, "plugin" | "marketplace">,
  answer: OptionSaveAnswer,
): readonly McpConfigNotice[] {
  if (answer.kind !== "saved") {
    return installed;
  }

  const unchanged = new Set(
    answer.notices.filter(({ kind }) => kind === "left-unchanged").map(({ scope }) => scope),
  );
  const judged = new Set(
    answer.scopes
      .filter(({ scope, synced }) => synced && !unchanged.has(scope))
      .map(({ scope }) => scope),
  );
  const kept = installed.filter(
    (notice) =>
      notice.kind !== "option-blocked" ||
      notice.plugin !== plugin ||
      notice.marketplace !== marketplace ||
      !judged.has(notice.scope),
  );
  const added = answer.notices.filter(
    (notice) => !kept.some((known) => isDeepStrictEqual(known, notice)),
  );
  return [...kept, ...added];
}

/** The installation in the target scope, or nothing when its record is gone or cannot be read. */
async function installationIn({
  scope,
  cwd,
  plugin,
  marketplace,
}: ResultInstallOptions): Promise<InstalledPlugin | undefined> {
  try {
    const [installation] = await installedPlugins({ cwd, plugin, marketplace }, [scope]);
    return installation;
  } catch {
    return undefined;
  }
}

/**
 * D-PO3-02 / D-PO3-03: saves the option values that the user typed with an
 * install, and says what became of them and how many options are not set. The
 * count comes after the save, so it knows the new values. The caller holds no
 * lock: a save takes the lock of the user scope, and a lock never waits. An
 * orchestrated install saves nothing and says nothing.
 */
export async function reportInstallOptions(
  opts: ResultInstallOptions,
  installed: {
    /** The options that the plugin declares. */
    readonly schema: UserConfigSchema | undefined;
    /** Whether the plugin's own row asks for a reload. */
    readonly needsReload: boolean;
    readonly notices: readonly McpConfigNotice[];
  },
): Promise<OptionsReport> {
  const { cwd, scope, plugin, marketplace, optionValues, notifications } = opts;
  const { schema, needsReload, notices } = installed;
  if (notifications?.mode === "orchestrated") {
    return { details: {}, notices };
  }

  const pluginId = `${plugin}@${marketplace}`;
  const answer =
    optionValues === undefined
      ? undefined
      : await savePluginOptions({ cwd, plugin, marketplace, scope, ...optionValues });
  // D-PO1-01: the user scope holds the saved values of a plugin of either scope.
  // The source that the target scope records says which ones count (D-PO-06).
  const [store, owner] = await Promise.all([
    readSavedOptions(locationsFor("user", cwd)),
    installationIn(opts).then((installation) => installation?.owner),
  ]);
  const saved: SavedPluginOptions = owner === undefined ? { kind: "none" } : store.of(owner);
  const unset = unsetOptionsReport(pluginId, schema, saved);
  if (answer === undefined) {
    return { details: unset, notices };
  }

  const lines = configSaveLines(pluginId, answer, needsReload, unreadFilesOf(saved));
  return {
    details: { ...unset, advisories: [...lines, ...(unset.advisories ?? [])] },
    reason: configSaveReason(answer),
    notices: noticesAfterSave(notices, opts, answer),
  };
}

/**
 * D-PO3-02 / D-PO3-03: the same report under the failed row of a plugin that is
 * already installed. Its options come from the record of the target scope, and a
 * record that is gone or cannot be read has none. Every other failure saves
 * nothing and says nothing about the options.
 */
export async function reportCaughtInstallOptions(
  opts: ResultInstallOptions,
  err: unknown,
  notices: readonly McpConfigNotice[],
): Promise<OptionsReport> {
  const { plugin, marketplace, notifications } = opts;
  const isReported =
    notifications?.mode !== "orchestrated" &&
    err instanceof PluginShapeError &&
    err.shape.kind === "already-installed" &&
    err.shape.plugin === plugin &&
    err.shape.marketplace === marketplace;
  if (!isReported) {
    return { details: {}, notices };
  }

  const installation = await installationIn(opts);
  return reportInstallOptions(opts, {
    schema: installation === undefined ? undefined : recordedUserConfigOf(installation.record),
    needsReload: false,
    notices,
  });
}

/** The options that an install record holds, or none when they do not parse (D-PG10-25). */
export function recordedUserConfigOf(record: PluginInstallRecord): UserConfigSchema | undefined {
  const parsed = parseUserConfig(record.userConfig ?? {}, "installed");
  return parsed.kind === "ok" ? parsed.schema : undefined;
}

/**
 * D-04-07: what the promotion arm hands the post-guard row -- the promoted
 * record's version and what it declares, and the plugin as this command
 * re-materialized it when the record was disabled (empty when its artifacts
 * were already on disk). The row reads these rather than the record itself
 * because the state phase replaces the record object when it re-materializes.
 */
export interface PromotionOutcome {
  readonly componentNames?: ComponentNames;
  readonly version: string;
  readonly declaresAgents: boolean;
  /** D-P3-10: the promoted plugin's MCP dependency, or `false`. */
  readonly declaresMcp: McpDependency | false;
  readonly declaresWorkflows: boolean;
  /** D-PO3-02: the options that the promoted plugin declares, for the count of the unset ones. */
  readonly userConfig: UserConfigSchema | undefined;
  readonly materialized: readonly HydratableMember[];
  /** AFILE-04: the re-materialization's MCP config notices; empty otherwise. */
  readonly mcpConfigNotices: readonly McpConfigNotice[];
}

export interface PromotionArgs {
  readonly opts: ResultInstallOptions;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly orchestrated: boolean;
  readonly config: {
    readonly current: ScopeConfig;
    readonly other: ScopeConfig;
    readonly targetIsLocal: boolean;
  };
  readonly capture: InstallFailureCapture;
  readonly transaction: CascadeTransaction;
  /** AFILE-04: receives the re-materialization's notices before the config write. */
  readonly sink: CascadeFailureSink;
  /** D-08-06: the environment the re-materialization stages MCP servers with. */
  readonly env: ClaudeEnv;
  /** D-08-12: the composition-owned removal port for re-materialization. */
  readonly removalOps: RemovalOps;
}

/**
 * D-04-07: promote a recorded dependency the user has now asked for by name.
 * The whole decision lives here so the lock closure gains one condition: the
 * target plugin is absent from the snapshot, or is recorded as a direct
 * install already, and the answer is `undefined` -- the cascade runs and the
 * existing already-installed refusal stands for the second case. Otherwise the
 * record's provenance flips to the direct-install value.
 *
 * A record with its artifacts on disk changes in nothing else: no ledger
 * runs, so version, resources and timestamps stay what the cascade wrote
 * (re-running the ledger with its existing-record allowance would
 * re-materialize the plugin and rewrite all three).
 *
 * A plugin asked for by name is enabled, so a record that was disabled is
 * re-materialized here the way the enable branch re-materializes it, and its
 * declaration carries the `enabled: true` the enable path writes. A bare key
 * would not do: under a `--local` write it leaves a base `{ enabled: false }`
 * in force (LAYER-09), so the next reload would disable what this arm enables
 * on purpose.
 *
 * The match is the exact `plugin` and `marketplace` names the snapshot is
 * keyed by, the same character-for-character comparison the cascade root and
 * reconcile's declared-key set use: no folding, no normalizing, no trimming.
 */
export async function promoteDependencyRecord(
  args: PromotionArgs,
): Promise<PromotionOutcome | undefined> {
  const { marketplace, plugin } = args.opts;
  const marketplaceRecord = ownValue(args.state.marketplaces, marketplace);
  const record = ownValue(marketplaceRecord?.plugins, plugin);
  if (
    marketplaceRecord === undefined ||
    record?.provenance !== "dependency" ||
    refusesPromotion(args.opts, record)
  ) {
    return undefined;
  }

  record.provenance = "explicit";
  if (!isRecordedButDisabled(record)) {
    await declarePromotedPlugin(
      args,
      turnedOnPatch({ ...args.config, key: `${plugin}@${marketplace}` }),
    );
    return {
      version: record.version,
      declaresAgents: needsPiSubagents(
        record.resources.agents.length,
        record.hookEntries,
        record.forkCount ?? 0,
        record,
      ),
      declaresMcp: await readRecordMcpDependency(
        recordedServersSourceFor(args.locations, marketplaceRecord, plugin),
      ),
      declaresWorkflows: record.resources.workflows.length > 0,
      userConfig: recordedUserConfigOf(record),
      materialized: [],
      mcpConfigNotices: [],
    };
  }

  const summary = await materializePromotedRecord(args, record);
  args.sink.mcpConfigNotices = summary.mcpConfigNotices;
  await declarePromotedPlugin(args, { enabled: true });
  return {
    version: summary.version,
    ...(summary.componentNames !== undefined && { componentNames: summary.componentNames }),
    declaresAgents: needsPiSubagents(
      summary.stagedAgentNames.length,
      summary.hookEntries,
      summary.forkCount,
      summary,
    ),
    declaresMcp: mcpDependencyOf(Object.values(summary.resolved.declaredMcpServers), summary),
    declaresWorkflows: summary.stagedWorkflowNames.length > 0,
    userConfig: summary.resolved.declaredUserConfig,
    materialized: [
      {
        key: `${plugin}@${marketplace}`,
        name: plugin,
        marketplace,
        pluginRoot: summary.resolved.pluginRoot,
        hasStagedHooks: summary.resolved.hooksValue !== undefined,
        userConfig: summary.resolved.declaredUserConfig,
      },
    ],
    mcpConfigNotices: summary.mcpConfigNotices,
  };
}

/**
 * D-04-07: the install flags a promotion answers. A version pin asks for a
 * version the promotion cannot deliver -- no ledger resolves one, and `update`
 * and `reinstall` are the verbs that act on versions -- so it refuses, and the
 * already-installed refusal the cascade then raises stands. `--partial` is the
 * consent gate for a record that is only partially installed: promoting it by
 * name means accepting its degraded shape, as any other partial install does,
 * so without the flag the same refusal stands; on a fully-supported record the
 * flag changes nothing.
 */
function refusesPromotion(opts: ResultInstallOptions, record: PluginInstallRecord): boolean {
  return (
    opts.pinVersionOverride !== undefined ||
    (!record.compatibility.installable && opts.partial !== true)
  );
}

/**
 * D-04-02: the user has asked for the plugin by name, so its key now belongs
 * in the desired-state config. The write is the same adopting write the
 * standalone install arm makes for a fresh install -- the promoted key plus
 * the marketplace entry when the merged view does not declare it yet -- and
 * it is SKIPPED in orchestrated mode, as every write arm in this file is
 * (reconcile derives desired state FROM the merged config; writing back would
 * clobber a per-machine override).
 */
async function declarePromotedPlugin(
  args: PromotionArgs,
  pluginPatch: Partial<PluginConfigEntry>,
): Promise<void> {
  if (args.orchestrated) {
    return;
  }

  await writeAdoptingConfigEntries({
    current: args.config.current,
    other: args.config.other,
    state: args.state,
    marketplace: args.opts.marketplace,
    plugin: args.opts.plugin,
    locations: args.locations,
    targetIsLocal: args.config.targetIsLocal,
    pluginPatch,
  });
  // D-CPL5-07: a promotion turns the plugin on, or finds it on.
  if (!args.config.targetIsLocal) {
    await overwriteDisabledMemberEntries({
      locations: args.locations,
      keys: [`${args.opts.plugin}@${args.opts.marketplace}`],
    });
  }
}

/**
 * CR-06, widened by D-CPL5-07, which also amends DFEN-05: every plugin that a
 * typed install or update put on disk or turned on again is on now, so each
 * layer that says `enabled: false` of it gets `true`. `disable` writes such an
 * entry, and so does the uninstall of an optional dependency. Left in place, it
 * would make the next `apply` turn the plugin off again, and with it each
 * plugin that needs it.
 *
 * `overwriteDisabledMemberEntries` overwrites the entry in every layer that
 * holds it, whatever flag the caller typed, so a base-layer entry is found even
 * under `--local`. A plugin the config does not mention stays untouched
 * (D-04-02: the config names only what the user asked for by name). The root,
 * which the user named, follows the flag: under `--local` only the local file
 * speaks for it (`turnedOnPatch`). A root whose `false` the install stamped
 * itself stays off (DFEN-04). Called only when the install's own root
 * write-back also runs (never orchestrated), and at the SAME point in the lock
 * -- a config write is not undone by `runPhases`.
 */
export async function writeTurnedOnConfigEntries(
  locations: ScopedLocations,
  members: readonly CascadeMemberOutcome[],
  root?: {
    readonly key: string;
    readonly stampDisabled: boolean;
    readonly targetIsLocal: boolean;
  },
): Promise<void> {
  const settled =
    root !== undefined && (root.stampDisabled || root.targetIsLocal) ? root.key : undefined;
  await overwriteDisabledMemberEntries({
    locations,
    keys: members.map((member) => member.key).filter((key) => key !== settled),
  });
}

type InstalledLedgerResult = Extract<InstallLedgerResult, { readonly kind: "installed" }>;

/**
 * The promotion found the marketplace and its record in the snapshot it hands
 * the ledger synchronously, and the ledger's sole marketplace-absent producer
 * rereads that same slot, so this path cannot produce the absent arm. Type
 * narrowing only; the invariant is established by the caller.
 */
function assertPromotedLedgerInstalled(
  _result: InstallLedgerResult,
): asserts _result is InstalledLedgerResult {
  // Evidence-backed type narrowing only; the invariant is established by the caller.
}

/**
 * D-04-07 / ENBL-02: re-materialize a promoted record that was disabled, the
 * way the enable branch does -- the guard-free ledger over THIS closure's
 * snapshot. A recorded commit pins both the files and their version. A
 * mutable source gets its version from the files the ledger stages.
 * The record's own availability sets the gate (ENBL-07). A plugin disabled
 * during a partial install keeps that partial state. The ledger writes
 * the enabled record with its new provenance.
 *
 * A ledger throw propagates out of the lock closure before its save, so the
 * provenance flip is discarded with the rest of the snapshot and the install
 * failure row reports the cause with the rollback rows `capture` collected.
 */
async function materializePromotedRecord(
  args: PromotionArgs,
  record: PluginInstallRecord,
): Promise<InstallLedgerSummary> {
  const { opts } = args;
  const result = await runInstallLedger(
    args.state,
    args.locations,
    {
      ctx: opts.ctx,
      run: opts.run,
      scope: opts.scope,
      cwd: opts.cwd,
      marketplace: opts.marketplace,
      plugin: opts.plugin,
      ...(record.resolvedSha !== undefined && {
        pinVersionOverride: record.version,
        ...recordedSourcePin(record),
      }),
      ...(record.resolvedVersion !== undefined && { resolvedVersion: record.resolvedVersion }),
      ...(opts.transportContext !== undefined && { transportContext: opts.transportContext }),
      ...(opts.cloneCacheSeam !== undefined && { cloneCacheSeam: opts.cloneCacheSeam }),
      allowExistingRecord: true,
      partial: !record.compatibility.installable,
      // D-P3-13 / D-MB-06: a promotion re-materializes a kept record, so a
      // switch of MCP implementation never asks for consent.
      consentView: "none",
      removalOps: args.removalOps,
      env: args.env,
      ...(opts.readWorkflowClaims !== undefined && {
        readWorkflowClaims: opts.readWorkflowClaims,
      }),
    },
    args.capture,
    args.transaction,
  );
  assertPromotedLedgerInstalled(result);
  return result.summary;
}

/**
 * D-04-07: emit the promotion row and return the matching outcome. Mirrors
 * `failedRowOutcome`: orchestrated mode returns the outcome and emits nothing.
 * The outcome is an `installed` one stamped `promoted`, whose resources changed
 * only when the promotion re-materialized a disabled record -- otherwise the
 * record was here before and only its provenance moved -- and whose
 * declares-flags read the record's own inventory, so an orchestrated caller
 * describes the promoted plugin as it is rather than as empty. The row stamps
 * the reload hint on the same condition, as the enable verb's fresh row does.
 * D-PO3-02 / D-PO3-03: the row's notification also holds `options`, what the
 * install says about the plugin's options.
 */
export function promotedRowOutcome(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly promotion: PromotionOutcome;
  readonly orchestrated: boolean;
  readonly options: OptionsReport;
  /** D-SG-22: the command's clone notes, by `<plugin>@<marketplace>`. */
  readonly notes?: GitHubCloneNotes | undefined;
  /** D-MF-04: the marketplaces the install added to the target scope. */
  readonly addedMarketplaces?: readonly string[];
  /** D-CPL5-07: what the optional dependencies of the promoted plugin did. */
  readonly optional: OptionalDependencyRows;
}): InstallPluginOutcome {
  const { ctx, run, marketplace, scope, plugin, promotion, orchestrated, optional } = args;
  const enabled = promotion.materialized.length > 0;
  const outcome: InstallPluginOutcome = {
    status: "installed",
    version: promotion.version,
    ...(promotion.componentNames !== undefined && { componentNames: promotion.componentNames }),
    resourcesChanged: enabled,
    declaresAgents: promotion.declaresAgents,
    declaresMcp: promotion.declaresMcp,
    declaresWorkflows: promotion.declaresWorkflows,
    promoted: true,
    ...optionalDependenciesMember(optional),
    ...(optional.postCommitWarnings.length > 0 && {
      postCommitWarnings: optional.postCommitWarnings,
    }),
  };
  if (!orchestrated) {
    notifyWithContext(
      ctx,
      run,
      CASCADE_CONTEXT,
      [
        {
          name: marketplace,
          scope,
          ...marketplaceBlockClone(args.notes, marketplace),
          plugins: composeCascadeMemberRows({
            scope,
            rootKey: `${plugin}@${marketplace}`,
            rootRow: withConfigSaveReason(
              composePromotedRow({
                plugin,
                version: promotion.version,
                ...(promotion.componentNames !== undefined && {
                  componentNames: promotion.componentNames,
                }),
                scope,
                needsReload: enabled,
              }),
              args.options.reason,
            ),
            installed: [],
            alreadyInstalled: [],
            probe: run.softDeps,
            optional,
            notes: args.notes,
          }),
        },
        ...addedMarketplaceBlocks(args.notes, scope, marketplace, args.addedMarketplaces),
      ],
      undefined,
      "single",
      args.options.details,
    );
  }

  return outcome;
}

/**
 * D-19-03 failure routing for a throw out of the state guard. Priority,
 * highest first:
 *
 *   1. Formatted ledger errors -- `formatRollbackError` has already preserved
 *      containment errors or wrapped partial failures and supplied the raw
 *      rollback rows. This function only projects those values.
 *   2. Entity-shape errors (PI-3 / PI-4 / PI-5) -- the classifier's
 *      `status: "failed" | "unavailable"` discriminator is preserved
 *      verbatim.
 *   3. Runtime error -- a git host refusal carries its reason (INS-06), and
 *      any other throw keeps reasons: [] and cause: err; the renderer
 *      suppresses the empty brace per D-15-01.
 */
function handleInstallThrow(args: {
  readonly err: unknown;
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly capture: InstallFailureCapture;
  readonly orchestrated: boolean;
  readonly moved?: readonly MovedDependency[];
  readonly rootKey: string;
  readonly notes: GitHubCloneNotes | undefined;
  readonly addedMarketplaces: readonly string[] | undefined;
  readonly optionDetails: OptionsReport["details"] | undefined;
}): InstallPluginOutcome {
  const { err, ctx, run, marketplace, scope, plugin, capture, orchestrated } = args;
  const rolledBackPartial = capture.rollbackPartials.length > 0;
  const entityErrorRow = classifyEntityShapeError(err, { plugin, marketplace, scope });
  const failureMessage = composeInstallFailureMessage({
    err,
    plugin,
    scope,
    version: capture.version,
    rolledBackPartial,
    rollbackPartials: capture.rollbackPartials,
    entityErrorRow,
    clone: args.notes?.noteFor(args.rootKey),
  });

  if (orchestrated) {
    // The typed Error remains the dispatch surface; `cause` is the formatted
    // text for callers that render it directly.
    return {
      ...classifyInstallFailure(err, formatOrchestratedCause(err), capture.rollbackPartials),
      ...movedMember(args.moved),
    };
  }

  // UPD-DEP-D1 / WR-01: the moves that landed before this failure stay, so
  // their rows report them beside it.
  notifyWithContext(
    ctx,
    run,
    CASCADE_CONTEXT,
    [
      {
        name: marketplace,
        scope,
        ...marketplaceBlockClone(args.notes, marketplace),
        plugins: [failureMessage, ...movedRows(args.moved)],
      },
      ...addedMarketplaceBlocks(args.notes, scope, marketplace, args.addedMarketplaces),
    ],
    undefined,
    "single",
    args.optionDetails,
  );
  // D-PL1-13 / D-PL1-24: only a standalone root failure reaches here; a
  // dependency's failure routes to `handleCascadeThrow`, so the shared
  // capture's warnings never render under the root's name.
  surfaceStagingDiagnostics(ctx, run, [
    { plugin, scope, verb: "install failed", warnings: capture.stagingWarnings ?? [] },
  ]);
  const wrapped = err instanceof Error ? err : new Error(errorMessage(err));
  return {
    status: "failed",
    error: wrapped,
    cause: formatOrchestratedCause(err),
    ...movedMember(args.moved),
  };
}

/**
 * The failure an install's lock closure threw, composed into its failed
 * outcome. RESV-06: a dependency is what failed when the cascade recorded a
 * subject, so the block names it. Otherwise the single-row path reports the
 * requested plugin.
 *
 * GHB-03: an invalid GitHub base override fails the whole command,
 * unless the failed install left something behind that only its failed row
 * reports: a rollback partial, an MCP config rewrite (AFILE-04), or a
 * dependency move that landed (UPD-DEP-D1). Then the row is the report, and
 * its cause line still names the variable.
 */
export function handleCaughtInstallFailure(args: {
  readonly err: unknown;
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly rootKey: string;
  readonly capture: InstallFailureCapture;
  readonly cascadeFailure: CascadeFailureSink;
  readonly orchestrated: boolean;
  /** UPD-DEP-D1: the moves that landed before the failure. */
  readonly moved?: readonly MovedDependency[];
  /**
   * D-SG-22: the command's clone notes, by `<plugin>@<marketplace>`, so the
   * failed row names each attempt of the clone that failed.
   */
  readonly notes?: GitHubCloneNotes | undefined;
  /** D-MF-04: the marketplaces the install added to the target scope. */
  readonly addedMarketplaces?: readonly string[];
  /** D-PO3-02: what the failed row of a plugin that is already installed says of its options. */
  readonly optionDetails?: OptionsReport["details"];
}): InstallPluginOutcome {
  const { err, capture, cascadeFailure, notes, addedMarketplaces, optionDetails, ...target } = args;
  if (
    capture.rollbackPartials.length === 0 &&
    cascadeFailure.mcpConfigNotices.length === 0 &&
    movedMember(args.moved).movedDependencies === undefined
  ) {
    rethrowInvalidGitHubBaseUrl(err);
  }

  const subject = cascadeFailure.subject;
  return subject !== undefined
    ? handleCascadeThrow({ ...target, subject, notes, addedMarketplaces })
    : handleInstallThrow({ ...target, err, capture, notes, addedMarketplaces, optionDetails });
}

/**
 * RESV-06 failure routing for a throw a DEPENDENCY caused.
 *
 * Distinct from `handleInstallThrow` in exactly one respect: the block it emits
 * names the failing dependency as its subject and carries the requesting
 * plugin's own row beside it, instead of reporting the requested plugin alone
 * for something it did not do. The outcome contract is unchanged -- the typed
 * Error stays the dispatch surface and `cause` stays the formatted text -- and
 * an orchestrated caller also gets the failed dependency's rollback partials,
 * as the single-plugin outcome carries its own (REC-06, D-PL6-04).
 */
function handleCascadeThrow(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly rootKey: string;
  readonly subject: CascadeFailureSubject;
  readonly orchestrated: boolean;
  readonly moved?: readonly MovedDependency[];
  readonly notes: GitHubCloneNotes | undefined;
  readonly addedMarketplaces: readonly string[] | undefined;
}): InstallPluginOutcome {
  const { ctx, run, marketplace, scope, plugin, rootKey, subject, orchestrated, notes } = args;
  // Derived from the SUBJECT rather than from the caught value. The subject is
  // recorded only at a throw site that throws exactly this Error, so the two
  // agree by construction -- and reading it here means the outcome's typed
  // `error` needs no `unknown` widening a cascade arm can never produce.
  const error = cascadeFailureCause(subject, rootKey);
  const cause = formatOrchestratedCause(error);
  if (orchestrated) {
    return {
      status: "failed",
      error,
      cause,
      ...memberPartials(subject),
      ...movedMember(args.moved),
    };
  }

  const moved = movedRows(args.moved);
  notifyWithContext(
    ctx,
    run,
    CASCADE_CONTEXT,
    [
      {
        name: marketplace,
        scope,
        ...marketplaceBlockClone(notes, marketplace),
        plugins: [
          ...composeCascadeFailureMessage({
            scope,
            rootKey,
            rootName: plugin,
            subject,
            moved,
            notes,
          }),
          ...moved,
        ],
      },
      ...addedMarketplaceBlocks(notes, scope, marketplace, [
        ...(args.addedMarketplaces ?? []),
        ...failedMemberMarketplace(subject),
      ]),
    ],
    undefined,
    "single",
  );
  return { status: "failed", error, cause, ...movedMember(args.moved) };
}

/**
 * MIM-03 / D-PL6-04: the rollback partials a failed dependency left, present
 * only when its undo could not finish. The causes are raw; each consumer
 * redacts them before a row (D-PL6-12).
 */
function memberPartials(
  subject: CascadeFailureSubject,
): Pick<Extract<InstallPluginOutcome, { readonly status: "failed" }>, "rollbackPartials"> {
  return subject.kind === "member" && subject.rollbackPartials.length > 0
    ? { rollbackPartials: subject.rollbackPartials }
    : {};
}

/**
 * D-SG-22 / D-MF-04: the `clone` member of an install's marketplace block,
 * present when this install added that marketplace to the target scope and
 * the add cloned it over GitHub. The target-scope add keeps its note under
 * the marketplace's name, which no `<plugin>@<marketplace>` subject equals
 * (`resolveTargetScopeMarketplace`).
 */
export function marketplaceBlockClone(
  notes: GitHubCloneNotes | undefined,
  marketplace: string,
): { readonly clone?: CloneTransportNote } {
  const clone = notes?.noteFor(marketplace);
  return clone === undefined ? {} : { clone };
}

/**
 * D-SG-22 / D-MF-04: one bare block per marketplace the install added to the
 * target scope, other than its own `marketplace`, whose add recorded a clone
 * note, in the order of `added`. The note is the one the add kept under the
 * marketplace's name, and the block lists no plugin rows: each dependency row
 * stays under the install's own block, named by its key. The install's own
 * marketplace keeps its add's note on its own block (`marketplaceBlockClone`).
 */
export function addedMarketplaceBlocks(
  notes: GitHubCloneNotes | undefined,
  scope: Scope,
  marketplace: string,
  added: readonly string[] | undefined,
): readonly MarketplaceRows<never>[] {
  return [...new Set(added)].flatMap((name) => {
    const clone = name === marketplace ? undefined : notes?.noteFor(name);
    return clone === undefined ? [] : [{ name, scope, clone, plugins: [] }];
  });
}

/**
 * D-MF-04: the marketplace of a dependency whose own install failed. An add
 * of that marketplace that failed is in no add list, and its note is kept
 * under the marketplace's name all the same.
 */
function failedMemberMarketplace(subject: CascadeFailureSubject): readonly string[] {
  return subject.kind === "member" ? [subject.key.slice(subject.key.lastIndexOf("@") + 1)] : [];
}

/** UPD-DEP-D1: the rows of the dependencies an install moved into range. */
export function movedRows(
  moved: readonly MovedDependency[] | undefined,
): readonly UpdateDependencyRow[] {
  return (moved ?? []).map((entry) => entry.row);
}

/**
 * WR-2: the changes a dependency plan's steps landed, without the pin
 * refresh of a dependency the run after them re-enabled, which reports it.
 */
export function landedMoves(
  moved: readonly MovedDependency[] | undefined,
  members: readonly CascadeInstalledRow[],
): readonly MovedDependency[] | undefined {
  return moved === undefined
    ? undefined
    : supersedePinRefreshes(moved, new Set(members.map((member) => member.key)));
}

/**
 * WR-3: every dependency the run after a dependency plan installed or
 * re-enabled with the plugin, so an orchestrated caller lists each change
 * the install made. Present only after a plan, and only when one landed.
 */
export function dependencyInstallsMember(
  moved: readonly MovedDependency[] | undefined,
  members: readonly CascadeInstalledRow[],
  rootKey: string,
  softDeps: SoftDepStatus,
): { readonly dependencyInstalls?: readonly MovedDependency[] } {
  if (moved === undefined) {
    return {};
  }

  const installs = members
    .filter((member) => member.key !== rootKey)
    .map((member) => movedFromRow(composeCascadeMemberRow(member, softDeps)));
  return installs.length === 0 ? {} : { dependencyInstalls: installs };
}

/** Orders root and member diagnostics by the names used in their cascade rows. */
export function cascadeStagingDiagnostics(
  members: readonly CascadeMemberOutcome[],
  scope: Scope,
  root: {
    readonly key: string;
    readonly name: string;
    readonly discoveryWarnings: readonly DiscoveryWarning[];
  },
): ReadonlyArray<Parameters<typeof surfaceDiscoveryWarnings>[2]> {
  const diagnostics = [
    { rowName: root.name, plugin: root.name, warnings: root.discoveryWarnings },
    ...members.flatMap((member) =>
      member.key === root.key || member.discoveryWarnings === undefined
        ? []
        : [{ rowName: member.key, plugin: member.name, warnings: member.discoveryWarnings }],
    ),
  ];
  diagnostics.sort((a, b) =>
    compareByNameThenScope({ name: a.rowName, scope }, { name: b.rowName, scope }),
  );
  return diagnostics.map(({ plugin, warnings }) => ({
    plugin,
    scope,
    verb: "installed",
    warnings,
  }));
}

/** UPD-DEP-D1: the outcome member naming the moves, present only when one landed (NREG-01). */
export function movedMember(moved: readonly MovedDependency[] | undefined): {
  readonly movedDependencies?: readonly MovedDependency[];
} {
  return moved === undefined || moved.length === 0 ? {} : { movedDependencies: moved };
}

/**
 * FIX-03 / D-MF-02 and LAYER-06 / D-MF-03: only a standalone install is
 * refused, because only it writes a declaration. A reload or an import reads
 * its declarations from the configuration and is never refused.
 */
export function standaloneMarketplaceRefusal(
  opts: Pick<ResultInstallOptions, "notifications" | "marketplace">,
  selection: Parameters<typeof localOnlyMarketplaceRefusal>[0],
  state: ExtensionState,
): Extract<InstallTransactionOutcome, { kind: "refused" }> | undefined {
  if (opts.notifications?.mode === "orchestrated") {
    return undefined;
  }

  const localOnly = localOnlyMarketplaceRefusal(selection, opts.marketplace);
  if (localOnly !== undefined) {
    return { kind: "refused", refusal: localOnly, reason: "marketplace in local layer only" };
  }

  const undeclarable = undeclarableMarketplaceRefusal(selection, state, opts.marketplace);
  return undeclarable === undefined
    ? undefined
    : { kind: "refused", refusal: undeclarable, reason: "unsupported source" };
}

/**
 * LAYER-05 / D-MF-03: the plugin is installed once per scope, and each layer
 * may declare it. A standalone install into one layer of a plugin the user
 * installed by name, while only the other layer declares it, adds the
 * declaration to the target layer and installs nothing. The write also
 * declares the plugin's marketplace in the target layer when that layer lacks
 * it (LAYER-06). A version pin asks for more than a declaration, so it keeps
 * the already-installed failure, as it does for the promotion; a dependency
 * record goes to the promotion instead. No state is saved.
 */
export async function declareInstalledPlugin(args: {
  readonly opts: ResultInstallOptions;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly orchestrated: boolean;
  readonly selection: Extract<TargetLayers, { kind: "loaded" }>;
}): Promise<InstallTransactionOutcome | undefined> {
  const { opts, state, selection } = args;
  const { marketplace, plugin } = opts;
  const marketplaceRecord = ownValue(state.marketplaces, marketplace);
  const record = ownValue(marketplaceRecord?.plugins, plugin);
  if (
    args.orchestrated ||
    marketplaceRecord === undefined ||
    record?.provenance !== "explicit" ||
    opts.pinVersionOverride !== undefined ||
    pluginLayerVerdict({
      target: selection.current,
      other: selection.other,
      targetIsLocal: selection.targetIsLocal,
      marketplace,
      plugin,
    }).kind !== "other-only"
  ) {
    return undefined;
  }

  await writeAdoptingConfigEntries({
    current: selection.current,
    other: selection.other,
    state,
    marketplace,
    plugin,
    locations: args.locations,
    targetIsLocal: selection.targetIsLocal,
    pluginPatch: {},
  });
  return {
    kind: "declared",
    record,
    mcpDependency: await readRecordMcpDependency(
      recordedServersSourceFor(args.locations, marketplaceRecord, plugin),
    ),
    reason: selection.targetIsLocal
      ? "already installed in base layer"
      : "already installed in local layer",
  };
}

/**
 * LAYER-05: the one `(skipped)` row of an install that only added a
 * declaration, at the severity `skipSeverity` gives an idempotent reason. The
 * outcome is the `installed` shape a promotion of a record on disk returns:
 * nothing changed on disk but the target layer. `mcpDependency` is the
 * record's MCP dependency, read from its recorded servers (D-P3-10).
 * D-PO3-02 / D-PO3-03: the notification also holds `options`. The row keeps its
 * one reason when typed values were not saved, and the result is a warning then.
 */
export function declaredRowOutcome(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly record: PluginInstallRecord;
  readonly mcpDependency: McpDependency | false;
  readonly reason: "already installed in base layer" | "already installed in local layer";
  readonly options: OptionsReport;
}): InstallPluginOutcome {
  const { record } = args;
  const reasons: ContentReason[] = [args.reason];
  notifyWithContext(
    args.ctx,
    args.run,
    CASCADE_CONTEXT,
    [
      {
        name: args.marketplace,
        scope: args.scope,
        plugins: [
          {
            status: "skipped",
            name: args.plugin,
            version: record.version,
            reasons,
            severity: args.options.reason === undefined ? skipSeverity(reasons) : "warning",
          },
        ],
      },
    ],
    undefined,
    "single",
    args.options.details,
  );
  return {
    status: "installed",
    version: record.version,
    resourcesChanged: false,
    declaresAgents: needsPiSubagents(
      record.resources.agents.length,
      record.hookEntries,
      record.forkCount ?? 0,
      record,
    ),
    declaresMcp: args.mcpDependency,
    declaresWorkflows: record.resources.workflows.length > 0,
  };
}

/**
 * Outcome of the `withLockedStateTransaction` closure in
 * `installPluginWithTransaction`, mirroring the `SetEnabledOutcome` pattern
 * `enable-disable.ts` uses for its own locked-transaction closure: one typed
 * return instead of several `let`/`const` captures the closure writes to and
 * the post-guard code reads back out, so a forgotten arm is a compile error
 * rather than a runtime `undefined`.
 *
 * - `"invalid-config"` -- WB-01 / CFG-03 / T-56-03-04: the targeted config
 *   (or, on the flagless path, the local config) could not be read.
 *   `configBasename`, set by the closure as a side effect for the same
 *   reason `enable-disable.ts` keeps its own copy of that `let` (T-53-02-02),
 *   carries the file name for the failed row composed after the lock closes.
 * - `"marketplace-absent"` -- ATTR-01 / ATTR-08 / M1: marketplace-existence
 *   is a PRECONDITION, not a plugin-row property. The CMP-2..4 source
 *   resolution missed (the marketplace is absent in the target scope AND the
 *   CMP-3 user fallback also missed), so the failure subject is the
 *   MARKETPLACE, not the plugin -- distinct from M2 (plugin absent from a
 *   PRESENT manifest), which stays `{not in manifest}` on the plugin row.
 * - `"refused"` -- the standalone write could not declare the plugin's
 *   marketplace correctly: FIX-03 / D-MF-02, the plugin would land in
 *   `claude-plugins.json` under a marketplace only `claude-plugins.local.json`
 *   declares; or LAYER-06 / D-MF-03, the target layer lacks the marketplace
 *   and no source is known to declare it there with. Nothing ran and nothing
 *   is saved.
 * - `"declared"` -- LAYER-05: the plugin was already installed by name and
 *   only the other layer declared it, so the target layer gained the
 *   declaration and nothing else ran or was saved.
 * - `"promoted"` -- D-04-07: a recorded dependency the user has now named was
 *   promoted instead of cascaded. State was saved and any hooks hydrated
 *   inside the lock; the row, then any MCP config notice, is the whole report.
 * - `"disable-cascade-failed"` -- D-102-02: the ledger succeeded and landed
 *   disabled (DFEN-04), then the disable cascade itself failed. The shrunken
 *   record is already saved inside the lock; `cause` is the cascade's own
 *   error, surfaced as the existing install failure row.
 * - `"installed"` -- the realized install. `landedDisabled` is the DFEN-04 /
 *   D-102-01 verdict: true when the plugin installed with `enabled: false`
 *   because the caller opted in, both physical config files were silent on
 *   `enabled`, and the plugin's own resolved declaration says false.
 *   `members` and `alreadyInstalled` are the cascade's closure (RESV-06), one
 *   row each in the post-guard block; both are empty for a plugin that
 *   declares nothing, so its block stays the single row it always was.
 */
export type InstallTransactionOutcome =
  | { kind: "invalid-config" }
  | { kind: "dependency-moves" }
  | { kind: "marketplace-absent" }
  | {
      readonly kind: "refused";
      readonly refusal: MarketplaceInLocalLayerOnlyError;
      readonly reason: "marketplace in local layer only";
    }
  | {
      readonly kind: "refused";
      readonly refusal: MarketplaceSourceUndeclarableError;
      readonly reason: "unsupported source";
    }
  | {
      kind: "declared";
      record: PluginInstallRecord;
      /** D-P3-10: the record's MCP dependency, read inside the lock. */
      mcpDependency: McpDependency | false;
      reason: "already installed in base layer" | "already installed in local layer";
    }
  | { kind: "promoted"; promotion: PromotionOutcome }
  | {
      kind: "disable-cascade-failed";
      cause: Error;
      mcpConfigNotices: readonly McpConfigNotice[];
    }
  | {
      kind: "installed";
      installCtx: InstallLedgerSummary;
      landedDisabled: boolean;
      members: readonly CascadeMemberOutcome[];
      alreadyInstalled: readonly CascadeSkippedMember[];
      mcpConfigNotices: readonly McpConfigNotice[];
    };

/**
 * D-CPL5-07: the outcome members for an orchestrated caller's rows, each present
 * only when it says something. The install's own warnings and notices hold those
 * of the step already.
 */
export function optionalDependenciesMember(optional: OptionalDependencyRows): {
  readonly optionalRows?: readonly OptionalDependencyRow[];
  readonly leftOut?: string;
  readonly leftOutKeys?: readonly string[];
} {
  const leftOut = optionalNote(leftOutNote(optional.declined), optional.warning);
  return {
    ...(optional.rows.length > 0 && { optionalRows: optional.rows }),
    ...(leftOut !== undefined && { leftOut }),
    ...(optional.declinedKeys.length > 0 && { leftOutKeys: optional.declinedKeys }),
  };
}
