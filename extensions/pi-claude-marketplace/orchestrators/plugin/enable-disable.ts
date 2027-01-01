// orchestrators/plugin/enable-disable.ts
//
// D-54-01 / ENBL-01 / ENBL-02 / ENBL-03 / ENBL-04.
//
// Single orchestrator parameterized by `enable: boolean`. Mirrors the
// `setMarketplaceAutoupdate` shape: composes `resolveCrossScopePluginTarget`
// + `withLockedStateTransaction` (CFG-03 abort + cascadeUnstagePlugin OR the
// guard-free install ledger) + `saveConfig` + a single terminal `notify()`
// per IL-2.
//
// Locking model: exactly ONE per-scope lock owns the
// whole critical section. The enable branch calls `runInstallLedger` (the
// guard-FREE ledger body exported by install-outcome.ts) against THIS transaction's
// state snapshot -- calling `installPlugin` here would nest a second
// `withStateGuard` on the same `stateLockFile`, and `proper-lockfile`
// (`retries: 0`) is not re-entrant, so every fresh enable would self-deadlock
// (ELOCKED -> StateLockHeldError). The single snapshot also guarantees the
// ledger's state mutation is what gets saved (no outer stale-snapshot
// clobber; ST-7 / D-06 single-writer preserved).
//
// Save discipline: `tx.save()` fires ONLY on the
// `fresh` arms. The `invalid-config` / `idempotent` / `not-recorded` /
// `*-failed` arms return without saving, so state.json's mtime is UNCHANGED
// on every abort/no-op -- exactly what the catalog's CFG-03 states claim.
//
// NFR-5 (no network): this file MUST NOT import platform/git or DEFAULT_GIT_OPS.
// It is not in `NETWORK_SEAMS`, so BLOCK F in `eslint.config.js` rejects any
// forbidden surface here, and adding one fails `npm run lint`.
//
// `loadConfig(targetConfigPath)` runs INSIDE the locked transaction so
// a concurrent flip from another process either fails fast at lock
// acquisition or retries against the fresh post-flip state.
//
// ENBL-02 version pin: the enable branch passes
// `pinVersionOverride: installed.version` to `runInstallLedger` so the
// install ledger does NOT call `resolvePluginVersion` (which could bump the
// version if `plugin.json` or the marketplace entry drifted between disable
// and enable). The cached marketplace manifest read happens inside the
// ledger via `loadMarketplaceManifest` -- the cached PI-2 read, never the
// network.
//
// --local config isolation: when `opts.local === true`,
// `targetConfigPath = locations.localConfigJsonPath` UNCONDITIONALLY -- the
// orchestrator NEVER falls back to the base config on ENOENT (`loadConfig`'s
// absent arm yields an empty starting shape that `saveConfig` writes back to
// the local config, creating it fresh).
//
// LAYER-04 / D-MF-03: the flag alone picks the layer -- the base layer
// without `--local`, the local layer with it. A standalone call whose plugin
// only the other layer declares is refused and changes nothing
// (`refuseOtherLayerDeclaration`). Both layers are read INSIDE the lock -- see
// `loadTargetLayers`.
//
// T-53-02-02 / T-54-02-02 information disclosure mitigation: the CFG-03
// abort row carries `path.basename(targetConfigPath)` -- never the absolute
// path -- reusing the dry-run preview pattern.

import path from "node:path";

import { needsPiSubagents } from "../../domain/components/hooks/pi-subagents-need.ts";
import { resolveDependencyClosure } from "../../domain/dependency-closure.ts";
import { findDependents } from "../../domain/dependency-orphans.ts";
import { componentPrefix } from "../../domain/name.ts";
import { asAbsolutePluginRoot } from "../../domain/plugin-root.ts";
import { isDeclaredEnabled } from "../../persistence/config-io.ts";
import { mergeScopeConfigs } from "../../persistence/config-merge.ts";
import {
  deletePluginConfigEntry,
  writePluginConfigEntry,
} from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import {
  projectDisables,
  readProjectDisables,
  withProjectDisables,
} from "../../persistence/project-disables.ts";
import { isRecordedButDisabled, loadState, toDisabledRecord } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  errorMessage,
  rethrowInvalidGitHubBaseUrl,
  StateLockHeldError,
  WorkflowPlacementRefusedError,
} from "../../shared/errors.ts";
import { createRemovalOps } from "../../shared/fs-utils.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import { type PluginFailedMessage, type Reason } from "../../shared/notification-types.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { companionSeverity, malformedReasonsForKinds } from "../../shared/notify-reasons.ts";
import { ownValue, setOwn } from "../../shared/own-key.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { runPhases } from "../../transaction/phase-ledger.ts";
import {
  defaultPluginTransportContext,
  foldUnstageNotices,
  mcpConfigNoticesMember,
} from "../marketplace/shared.ts";
import { planWorkflowUndo } from "../workflow-claims.ts";

import {
  buildScopeDeclarationIndex,
  readInstalledRecordDeclarations,
  withoutDisabledHolders,
} from "./dependency-index.ts";
import {
  composeDisableRefusalCause,
  composeEnableCascadeRows,
  composeEnableMissingDependencyCause,
  DISABLE_CONTEXT,
  ENABLE_CONTEXT,
  enableFailureReasons,
  narrowDisableFailure,
  staleGateDropped,
  type DisableMsg,
  type EnableCascadeMemberRow,
  type EnableMsg,
} from "./enable-disable.messaging.ts";
import { savedHookNameFacts } from "./hook-names.ts";
import { installDisplayCause, withCloneNote } from "./install.messaging.ts";
import { mcpDependencyOf } from "./mcp-verdict.ts";
import { optionSourceCheck } from "./option-list.ts";
import { installOptionalDependencies } from "./optional-dependencies.ts";
import {
  absentTargetReasons,
  applyPartialCascadeFold,
  recordedSourcePin,
  emitMarketplaceNotAdded,
  missIsNotInstalled,
  enableRowDependencies,
  ledgerHookReasons,
  localOnlyMarketplaceRefusal,
  overwriteDisabledMemberEntries,
  pluginLayerVerdict,
  resolveCrossScopePluginTarget,
  retiresWorkflowCommand,
  savedHookOptions,
  stagedHooksPath,
  undeclarableMarketplaceRefusal,
  type CrossScopePluginResolution,
  type LedgerDegradationSignals,
  type loadTargetLayers,
  type TargetLayers,
  type writeAdoptingConfigEntries,
} from "./shared.ts";
import { surfaceStagingDiagnostics } from "./staging-diagnostics.ts";

import type { HooksRouting } from "../../bridges/hooks/index.ts";
import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type {
  ClosureLookup,
  ClosureMember,
  DependencyClosureResult,
} from "../../domain/dependency-closure.ts";
import type { UserConfigSchema } from "../../domain/user-config.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { DisabledPluginRecord, ExtensionState } from "../../persistence/state-io.ts";
import type { NotificationContext, SoftDepStatus } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { ComponentNames, McpConfigNotice } from "../../shared/notification-types.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { Scope } from "../../shared/types.ts";
import type { Phase, RollbackPartial, RunPhasesResult } from "../../transaction/phase-ledger.ts";
import type { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import type { GitHubCloneNotes, PluginTransportContext } from "../github-transport.ts";
import type { cascadeUnstagePlugin } from "../marketplace/shared.ts";
import type { UnstageOutcome } from "../marketplace/shared.ts";
import type { otherScopeWorkflowClaims } from "../workflow-claims.ts";
import type { RecordDeclarations } from "./dependency-index.ts";
import type {
  InstallFailureCapture,
  InstallLedgerResult,
  InstallLedgerSummary,
  runInstallLedger,
} from "./install-outcome.ts";
import type { OptionalDependencyArgs, OptionalDependencyRows } from "./optional-dependencies.ts";

/**
 * RECON-03: controls how `setPluginEnabled` surfaces
 * notifications. Mirrors `AddMarketplaceNotifications`.
 *
 * - `"standalone"` (default when option is omitted): matches standalone behavior.
 * - `"orchestrated"`: suppresses every `ctx.ui.notify` call and returns the
 *   typed `EnableDisablePluginOutcome` for `applyReconcile`.
 */
export type EnableDisablePluginNotifications =
  { readonly mode: "standalone" } | { readonly mode: "orchestrated" };

type InstalledEnableLedgerResult = Extract<InstallLedgerResult, { readonly kind: "installed" }>;

/**
 * The surrounding transaction already found the marketplace and plugin in
 * `state`, then passes that same state object synchronously to the ledger.
 * Its sole marketplace-absent producer rereads that identical marketplace
 * slot, so this enable-only call path cannot produce the absent arm.
 */
function assertRecordedStateLedgerInstalled(
  _result: InstallLedgerResult,
): asserts _result is InstalledEnableLedgerResult {
  // Evidence-backed type narrowing only; the invariant is established by the caller.
}

/**
 * The degradation signals a re-enable's ledger run produces. An alias of the
 * shared `LedgerDegradationSignals` shape, kept under the enable-side name its
 * consumers already import (`reconcile/apply-outcomes.ts`, `reconcile/apply.ts`).
 *
 * The shape itself lives in `./shared.ts` because the install outcome owner
 * intersects it too. Keeping the shared shape below both consumers preserves
 * the one-way module graph (IN-07 / D-98-01).
 */
export type EnableDegradationSignals = LedgerDegradationSignals;

/**
 * RECON-03: discriminated outcome returned by `setPluginEnabled` in
 * orchestrated mode.
 *
 * - `"enabled"` -- the enable branch re-materialized the plugin.
 * - `"disabled"` -- the disable branch cascaded-unstaged the artifacts and
 *   reset `resources.*` while preserving the state record.
 * - `"skipped"` -- the idempotent already-enabled / already-disabled arm, or
 *   the `not-recorded` arm reported as `reason: "not installed"`. The
 *   `reason` carries the standalone benign Reason for parity with the
 *   standalone rendering token set.
 * - `"failed"` -- enable / disable / invalid-config / marketplace-not-added
 *   paths. `reason` typed `Reason` so the structural `"marketplace not
 *   added"` sentinel can flow through the same field.
 *
 * AFILE-04: `"enabled"`, `"disabled"` and `"failed"` carry the MCP config
 * file notices of the rewrites the call made, omitted when there are none.
 * A failed call reports them too, because the file is already rewritten.
 */
export type EnableDisablePluginOutcome =
  | ({
      readonly status: "enabled";
      readonly componentNames?: ComponentNames;
      readonly version?: string;
      /**
       * D-PL1-12: both halves of the enable root's staging warnings, for an
       * orchestrated caller to render; `apply` renders both halves (D-PL1-09,
       * D-PL1-25). Omitted when empty (NREG-01).
       */
      readonly stagingWarnings?: readonly StagingWarning[];
    } & EnableDisableSubject &
      EnableDegradationSignals &
      McpConfigNoticesCarrier)
  | ({
      readonly status: "disabled";
      readonly version?: string;
      /**
       * D-SI-02 / WISO-04: the disable left a workflow file in place, because
       * another scope claims it too. Omitted when it kept none (NREG-01).
       */
      readonly workflowKept?: true;
    } & EnableDisableSubject &
      McpConfigNoticesCarrier)
  | ({
      readonly status: "skipped";
      readonly reason: "already enabled" | "already disabled" | "not installed";
    } & EnableDisableSubject)
  | ({
      readonly status: "failed";
      readonly reason: Reason;
      readonly error: Error;
      readonly cause: string;
      /**
       * MIM-03 / D-PL6-11: the undo steps a failed re-materialization could
       * not finish, with their raw causes. Omitted when every undo finished.
       */
      readonly rollbackPartials?: readonly RollbackPartial[];
    } & McpConfigNoticesCarrier);

/** AFILE-04: the MCP config file notices an outcome carries, when any. */
export interface McpConfigNoticesCarrier {
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
}

/**
 * AFILE-04: the MCP config file notices of every rewrite made inside the
 * lock. Each branch sets it as soon as its rewrite returns, before the config
 * write and the save, so a later throw still reports a file it rewrote.
 *
 * D-PL1-12: it also carries the enable root's staging warnings, both halves,
 * set as soon as the root's ledger returns.
 */
interface McpConfigNoticeSink {
  mcpConfigNotices: readonly McpConfigNotice[];
  stagingWarnings?: readonly StagingWarning[];
}

/**
 * The plugin every non-failed arm names. Declared once so a reader of any arm
 * credits the same slot -- the failed arm carries no subject, which is why the
 * base is intersected rather than hoisted over the whole union.
 */
export interface EnableDisableSubject {
  readonly name: string;
}

/**
 * D-54-01 options bundle for `setPluginEnabled`. Mirrors
 * `UninstallPluginOptions` + `enable: boolean` + an opt-in `local?: boolean`
 * that targets the local config.
 */
export interface EnableDisablePluginOptions {
  readonly ctx: NotificationContext & { readonly isProjectTrusted?: () => boolean };
  /**
   * The command run. D-05: its one soft-dep snapshot stamps the row severity
   * and composes the `{requires pi-...}` markers.
   */
  readonly run: NotificationRun;
  /** Project-scope cwd (ignored for user scope; see locationsFor). */
  readonly cwd: string;
  readonly marketplace: string;
  readonly plugin: string;
  /** true -> enable; false -> disable. */
  readonly enable: boolean;
  /** When undefined, resolves the scope via project-then-user precedence (CMP-5). */
  readonly scope?: Scope;
  /**
   * When true, target the local config (`claude-plugins.local.json`) instead
   * of the base config (`claude-plugins.json`). The base config is NEVER
   * touched on the --local path.
   */
  readonly local?: boolean;
  /**
   * RECON-03: notification mode selector. Omitted
   * (undefined) === `{ mode: "standalone" }` -- matches standalone behavior.
   */
  readonly notifications?: EnableDisablePluginNotifications;
  /** Reports a completed standalone root enable after the transaction releases its lock. */
  readonly onEnabled?: (scope: Scope, ownsOptions: ReturnType<typeof optionSourceCheck>) => void;
  /**
   * D-SG-19: the run's GitHub transport context, which `apply` and `import`
   * pass so one run probes once. Omitted, the enable makes one for the
   * command. An enable re-clones a git plugin whose clone is gone, and the
   * root and every re-enabled member clone over this one context. A disable
   * clones nothing and reads it nowhere.
   */
  readonly transportContext?: PluginTransportContext;
  /** D-SI-02: reads the other claimants' records, as on `InstallLedgerOptions`. */
  readonly readWorkflowClaims?: typeof otherScopeWorkflowClaims;
}

/**
 * The options a `createSetPluginEnabled` operation runs with: the caller's
 * options plus the environment its factory was built with. D-08-06: the
 * enable branch stages MCP servers with `env`. D-SG-19: `transportContext`
 * is the caller's, or the one the entry made for the command.
 */
interface SetEnabledRunOptions extends EnableDisablePluginOptions {
  readonly env: ClaudeEnv;
  readonly transportContext: PluginTransportContext;
  /** D-CPL5-07: installs one missing optional dependency; absent, an enable installs none. */
  readonly installMissing: OptionalDependencyArgs["install"] | undefined;
}

/** Owns only the semantic transaction steps composed by enable and disable. */
export interface EnableDisableTransaction {
  readonly cascadeUnstagePlugin: typeof cascadeUnstagePlugin;
  readonly runInstallLedger: typeof runInstallLedger;
  readonly loadTargetLayers: typeof loadTargetLayers;
  readonly withLockedStateTransaction: typeof withLockedStateTransaction;
  readonly writeConfigEntries: typeof writeAdoptingConfigEntries;
}

/** Hook route effects required by enable and disable after durable state changes. */
export type EnableDisableHooksRouting = Pick<
  HooksRouting,
  "readAndCachePluginHooks" | "rebuildRoutingTables" | "removePluginConfigFromCache"
>;

/**
 * HSRC-05: the hooks of a fresh enable that the router reads after the save,
 * from the plugin's staged copy. Present exactly when the hooks phase staged
 * one.
 */
interface EnableRouteEffect {
  readonly resolvedSource: ReturnType<typeof asAbsolutePluginRoot>;
  /** D-PG10-10: the `userConfig` that the resolution the enable materialized declares. */
  readonly userConfig: UserConfigSchema | undefined;
}

/** Outcome sentinel populated by the withStateGuard closure. */
type SetEnabledOutcome =
  | { kind: "idempotent" }
  | ({
      kind: "fresh";
      readonly projectOverride?: true;
      readonly componentNames?: ComponentNames;
      addRoutesAfterSave?: EnableRouteEffect;
      version?: string;
      /**
       * WLIF-06: at least one workflow the record named is not on disk any more
       * while the command it registered is still live for the session. Both
       * branches reach this arm and both set it from their own operand -- enable
       * from the pre-enable inventory minus what the ledger re-placed, disable
       * from what the cascade reported dropping.
       *
       * Absent means nothing was retired on this arm, which is also the state of
       * the config-write-back arm: it stages nothing and removes nothing, so a
       * plain write-back has no retirement to report and its row keeps the bytes
       * it always rendered.
       *
       * Deliberately module-private and deliberately NOT a member of the
       * exported `EnableDisablePluginOutcome`: the load-time reconcile caller
       * consumes that union, and a lingering command is a fact about the running
       * host that a reload is what clears -- so the path that runs ON a reload
       * must have no way to claim it.
       */
      staleWorkflowCommand?: boolean;
      /**
       * D-SI-02 / WISO-04: the disable left a workflow file in place, because
       * another scope claims it too. The enable branch never sets it.
       */
      workflowKept?: true;
    } & EnableDegradationSignals)
  | { kind: "invalid-config" }
  /**
   * SCOPE-01: `notInstalledAt` is set ONLY on the cross-scope arm -- the scope
   * the operator named, whose marketplace container is registered one scope
   * over. The in-scope arm (container here, plugin row absent) omits it, and
   * the two arms then render different braces for their different remedies.
   */
  | { kind: "not-recorded"; notInstalledAt?: Scope }
  | {
      kind: "enable-failed";
      cause: Error;
      recordedVersion?: string;
      rollbackPartials?: readonly RollbackPartial[];
      /**
       * D-SG-22: the key of the cascade member whose phase failed, whose clone
       * the root's failed row names, labelled with this key. Absent when the
       * root's own phase or the config phase failed, and on every path that
       * runs no cascade. Module-private: the typed result an orchestrated
       * caller gets has no such member.
       */
      failingMember?: string;
    }
  | {
      kind: "disable-failed";
      cause: Error;
      recordedVersion?: string;
      /**
       * WLIF-06: envelopes the partial cascade removed BEFORE it threw. The
       * failure row names both facts -- why the disable did not finish, and that
       * the commands behind the envelopes it did remove are still registered.
       */
      staleWorkflowCommand?: boolean;
    };

/**
 * CR-03: the ledger call + `SetEnabledOutcome` "fresh" arm construction
 * shared by the ordinary enable branch (`runEnableBranch`, used for
 * `disable` and for an orchestrated enable, neither of which runs a
 * cascade) and the cascade's own merged root phase
 * (`buildEnableRootPhase`). THROWS on ledger failure; callers decide
 * whether to catch it (`runEnableBranch`, which reports `enable-failed` as
 * a value) or let it propagate (`buildEnableRootPhase`, whose `do` must
 * throw so `runPhases` unwinds the cascade's members too).
 *
 * Invokes the guard-FREE `runInstallLedger` against the OUTER transaction's
 * state snapshot with the pinned version override (so the disabled record's
 * `version` is preserved across the re-materialization) and
 * `allowExistingRecord: true` (the disabled record is deliberately KEPT per
 * ENBL-02, so the PI-15 "already installed" sanity throw must not fire for
 * the re-materialization).
 *
 * `installPlugin` MUST NOT be called here -- it opens its own
 * `withStateGuard` on the same `stateLockFile`, and `proper-lockfile`
 * (`retries: 0`) is not re-entrant, so the nested acquisition would throw
 * `StateLockHeldError` and every fresh enable would fail.
 */
async function materializeEnableRoot(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  installed: InstalledPluginRecord,
  capture: InstallFailureCapture,
): Promise<MaterializedEnableRoot> {
  const recordedVersion = installed.version;
  // ENBL-07 / NFR-7: derive the ledger's gate from the record's OWN
  // availability discriminant. A record disabled while soft-degraded
  // (`installable: false`) must re-materialize in place, so it resolves
  // through `requirePartialInstallable` -- the same partial-capable stance
  // reinstall takes for a record installed partial (BFILL-01 / D-18-06). The structurally
  // `unavailable` arm is still rejected by that gate, and a record that was
  // fully installable keeps the strict gate.
  //
  // FORCE-05 / D-69-01: this is a DELIBERATE departure from the "--partial is an
  // explicit opt-in" rule, and it applies to the load-time reconcile enable
  // too (no command typed). The precedent is the autoupdate cascade
  // (`update.ts` -> `updateSinglePlugin`, SEV-03 / D-69-01), which likewise
  // takes the partial path automatically: re-materializing the record's own
  // already-degraded shape is a repair, not a new degradation the user must
  // consent to, and `requirePartialInstallable` still blocks a structurally
  // `unavailable` candidate either way. What the precedent also requires is
  // that the degrade be SIGNALLED -- hence the `(partially-installed)` row
  // with the dropped kinds on both the standalone and the orchestrated arm.
  //
  // WR-02 / D-98-03: reading the PERSISTED record makes this gate stale
  // whenever the manifest entry gained an unsupported kind after the disable,
  // so the strict arm rejects a plugin `update --partial` could still re-pin --
  // `staleGateDropped` recognises that rejection and the row names the remedy.
  const partial = !installed.compatibility.installable;
  const result = await transaction.runInstallLedger(
    state,
    locations,
    {
      ctx: opts.ctx,
      run: opts.run,
      scope,
      cwd: opts.cwd,
      marketplace: opts.marketplace,
      plugin: opts.plugin,
      pinVersionOverride: recordedVersion,
      ...recordedSourcePin(installed),
      allowExistingRecord: true,
      partial,
      // D-P3-13 / D-MB-06: enable re-materializes a kept record, so a switch
      // of MCP implementation never asks for `--partial`; `partial` reads the
      // stored neutral verdict.
      consentView: "none",
      // D-08-12: the enable branch reaches the ledger without going through
      // `install-flow.ts`, so it is the second composition root that supplies
      // the required removal port.
      removalOps: createRemovalOps(),
      env: opts.env,
      // D-SG-19: a clone that is gone re-clones over the command's context.
      transportContext: opts.transportContext,
      ...(opts.readWorkflowClaims !== undefined && {
        readWorkflowClaims: opts.readWorkflowClaims,
      }),
    },
    capture,
  );
  assertRecordedStateLedgerInstalled(result);

  // ENBL-07 / FSTAT-07 / D-66-04 / SURF-05 / WARN-01: thread the LIVE
  // degradation signals out of the ledger. The enable branch runs the SAME
  // `runInstallLedger` over the SAME bridges as `install`, so all three
  // signals `install-flow.ts` composes off the ledger summary are carried on
  // the returned summary and all three are read here -- a row that named only
  // one of them would contradict the ledger that produced it just as surely
  // as an `(installed)` row over a `partially-available` resolution does.
  //
  // The `unsupported` kind list reads the ledger's OWN resolution, never the persisted
  // `compatibility` block the enable gate was derived from: the record the
  // state phase just wrote carries `installable: false` plus that same
  // non-empty kind list, so a bare `(installed)` row here would contradict
  // the `(partially-installed)` row `list` renders one command later.
  const summary = result.summary;
  const resolved = summary.resolved;
  const degradedKinds = Array.from(new Set(summary.frontmatterDegradations.map((d) => d.kind)));
  const outcome: MaterializedEnableRoot["outcome"] = {
    kind: "fresh",
    ...(resolved.hooksValue !== undefined && {
      addRoutesAfterSave: {
        resolvedSource: asAbsolutePluginRoot(resolved.pluginRoot),
        userConfig: resolved.declaredUserConfig,
      },
    }),
    version: recordedVersion,
    ...(summary.componentNames !== undefined && { componentNames: summary.componentNames }),
    ...(resolved.state === "partially-available" && {
      unsupported: [...resolved.unsupported],
    }),
    ...(resolved.orphanRewake === true && { orphanRewake: true }),
    ...(resolved.hookTypeMismatches !== undefined &&
      resolved.hookTypeMismatches.length > 0 && { hookTypeMismatch: true }),
    ...(resolved.hookMatcherMismatches !== undefined &&
      resolved.hookMatcherMismatches.length > 0 && { hookMatcherMismatch: true }),
    ...(degradedKinds.length > 0 && { degradedKinds }),
    // SEV-01 / D-98-02: the LENGTH of the staged-name arrays only. The names
    // themselves must never reach a rendered row -- the row needs the
    // declaration verdict, nothing more. HMAT-01: a staged hook that runs only
    // with pi-subagents declares the agents dependency too. D-P3-10 /
    // D-RG14-04: the MCP signal is the dependency of the declared servers and of
    // the MCP tool hooks.
    ...(needsPiSubagents(
      summary.stagedAgentNames.length,
      summary.hookEntries,
      summary.forkCount,
      summary,
    ) && {
      stagedAgents: true,
    }),
    ...stagedMcpSignal(summary),
    ...(summary.stagedWorkflowNames.length > 0 && { stagedWorkflows: true }),
    // WLIF-05 / WLIF-06: the retirement gate, computed here because this is
    // the only place both operands exist. `installed` is the PRE-enable record
    // -- captured before the ledger rewrote it, which is why it is a parameter
    // -- and `summary.stagedWorkflowNames` is what this run re-placed. A
    // source that dropped or renamed a workflow while the plugin was disabled
    // leaves the old generated name in the difference.
    //
    // Spread only when something was retired, so a clean re-enable's sentinel
    // shape, and the row derived from it, are unchanged (NREG-01).
    ...(retiresWorkflowCommand(installed.resources.workflows, summary.stagedWorkflowNames) && {
      staleWorkflowCommand: true,
    }),
  };
  return {
    outcome,
    mcpConfigNotices: summary.mcpConfigNotices,
    stagingWarnings: [...summary.discoveryWarnings, ...summary.bridgeWarnings],
  };
}

/**
 * The root's fresh enable and its ledger's MCP config file notices (AFILE-04).
 * A ledger that throws restores the file's bytes, so only a completed
 * materialization has notices to report.
 *
 * D-PL1-12: `stagingWarnings` holds both halves of the root's own staging
 * warnings, discovery first.
 */
interface MaterializedEnableRoot {
  readonly outcome: Extract<SetEnabledOutcome, { kind: "fresh" }>;
  readonly mcpConfigNotices: readonly McpConfigNotice[];
  readonly stagingWarnings: readonly StagingWarning[];
}

/**
 * Run the enable branch for `disable` and for an orchestrated enable --
 * neither runs a cascade, so the root materializes alone in its own
 * try/catch. `enable`'s standalone, non-orchestrated path runs
 * `buildEnableRootPhase` instead, as the LAST phase of the cascade's own
 * ledger (CR-03).
 */
async function runEnableBranch(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  installed: InstalledPluginRecord,
  sink: McpConfigNoticeSink,
): Promise<SetEnabledOutcome> {
  const recordedVersion = installed.version;
  // I4: thread an InstallFailureCapture so a rollback-partial enable failure
  // surfaces the per-phase rollback children in the (failed) row, matching
  // the install/uninstall cascade rendering. The ledger populates this BEFORE
  // it rethrows (D-02 PI-14 bypass preserves the raw error).
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  try {
    const materialized = await materializeEnableRoot(
      transaction,
      opts,
      scope,
      locations,
      state,
      installed,
      capture,
    );
    sink.mcpConfigNotices = materialized.mcpConfigNotices;
    sink.stagingWarnings = materialized.stagingWarnings;
    return materialized.outcome;
  } catch (err) {
    return {
      kind: "enable-failed",
      cause: err instanceof Error ? err : new Error(errorMessage(err)),
      recordedVersion,
      ...(capture.rollbackPartials.length > 0 && { rollbackPartials: capture.rollbackPartials }),
    };
  }
}

/**
 * EDEP-01 / EDEP-02 / D-05-07 precedent: an enable or a disable was REFUSED
 * inside the locked transaction before anything left disk. On the enable
 * cascade (EDEP-01), the closure could not be resolved -- either some other
 * record's declarations could not be established, or the declared graph
 * closes on itself -- or a member of it is not installed in the scope
 * (upstream's `dependency_missing`). On the disable branch (EDEP-02, `readEnabledDependents`),
 * an installed and ENABLED plugin in the same scope still declares the
 * target. On either branch (`refuseMarketplaceDeclarationWrite`), a
 * standalone call would write its flag into `claude-plugins.json` under a
 * marketplace only `claude-plugins.local.json` declares (FIX-03), or into a
 * layer that cannot declare the marketplace (LAYER-06). Mirrors
 * `uninstall.ts::UninstallRefusedError` exactly: the reason is a closed-set
 * token and `message` IS the rendered cause line, so it
 * carries only `name@marketplace` keys, field paths or already-redacted
 * text -- never an absolute path -- with no `{ cause }` chained behind it.
 * Widened for the disable guard rather than paired with a second class,
 * since both refusals share the same carrier shape and the same catch site.
 *
 * Thrown from inside the locked transaction closure and left to propagate to
 * `setPluginEnabledWithTransaction`'s own outer catch -- the same catch that
 * already classifies a `StateLockHeldError` or any other transaction throw --
 * so no dedicated catch site is needed for it.
 */
class EnableRefusedError extends Error {
  readonly reason: ContentReason;
  constructor(reason: ContentReason, message: string) {
    super(message);
    this.name = "EnableRefusedError";
    this.reason = reason;
  }
}

/**
 * EDEP-01: the classification of one non-root closure member against the
 * LIVE locked snapshot.
 *
 * - `"re-enabled"`: the member's record is present and disabled
 *   (`isRecordedButDisabled`); it is re-materialized through its own record.
 * - `"already-enabled"`: the member's record is present and already enabled;
 *   D-08-03's full-closure report still gives it a row.
 *
 * A member the scope records nothing for has no disposition: it refuses the
 * whole enable (`resolveEnableCascade`).
 */
type EnableCascadeDisposition = "re-enabled" | "already-enabled";

/**
 * One non-root member of the enable cascade's transitive closure, classified
 * against the live locked snapshot, with the record it was classified from.
 */
interface EnableCascadeMember {
  readonly key: string;
  readonly name: string;
  readonly marketplace: string;
  readonly disposition: EnableCascadeDisposition;
  readonly record: InstalledPluginRecord;
}

/** The enable cascade's closure resolution: every non-root member, classified. */
interface EnableCascadeResolution {
  readonly members: readonly EnableCascadeMember[];
}

/**
 * WR-03 / ATTR-08 / DLS-01: the record's entry is absent from a readable
 * manifest -- read from its installed copy, or failed closed because that copy
 * cannot answer. Every other read failure (the manifest failed to load, a
 * declaration parses as unusable) is not this case.
 */
function isDelistedRead(read: RecordDeclarations): boolean {
  return read.ok ? read.delisted === true : read.reason === "not in manifest";
}

/**
 * WR-03: reads ONE record's declarations as the walk visits it, so an
 * unreadable record OUTSIDE the closure never blocks the enable. D-05-07
 * fail-closed still applies, but scoped to records the walk actually
 * reaches. A record the scope never installed (or whose marketplace the
 * scope never added) answers "found, declares nothing" -- NOT `{ kind:
 * "absent" }`: the question is "is there a record here to turn on", and
 * "absent" would reach the walk's `not-found` arm, whose refusal names no
 * remedy. `resolveEnableCascade` finds such a member afterwards, as one with
 * no record, and refuses with the install-first cause itself.
 *
 * `knownMarketplaces` is a MUTABLE set this function GROWS as each record's
 * declarations are read -- see `resolveEnableCascade`'s own seed comment.
 *
 * Throws `EnableRefusedError("unreadable", ...)` on a genuinely unreadable
 * declarer, fail-closed (D-05-07) -- EXCEPT for the root itself when its
 * manifest is readable and its own entry is simply absent (ATTR-08 "not in
 * manifest"), whether or not its installed copy can be read (DLS-01): the
 * ENBL-07 "not in manifest" refusal is rendered by the ledger's own PI-3
 * lookup, so this cascade treats an entry-absent ROOT as declaring nothing
 * rather than refusing on a dependency or `{unreadable}` axis the user cannot
 * act on either way.
 */
function enableCascadeLookup(
  state: ExtensionState,
  locations: ScopedLocations,
  knownMarketplaces: Set<string>,
  rootKey: string,
): ClosureLookup {
  return async (subject) => {
    const marketplace = ownValue(state.marketplaces, subject.marketplace);
    const record = ownValue(marketplace?.plugins, subject.name);
    if (marketplace === undefined || record === undefined) {
      return { kind: "found", dependencies: [] };
    }

    // D-PL2-06: the closure follows what each installed copy declares.
    const read = await readInstalledRecordDeclarations(
      { state, locations },
      marketplace,
      subject.name,
    );
    if (subject.key === rootKey && isDelistedRead(read)) {
      return { kind: "found", dependencies: [] };
    }

    if (!read.ok) {
      throw new EnableRefusedError("unreadable", read.cause.message);
    }

    for (const dependency of read.declared) {
      knownMarketplaces.add(dependency.marketplace);
    }

    return { kind: "found", dependencies: read.declared };
  };
}

/**
 * Seeded with every marketplace already added to the scope;
 * `enableCascadeLookup` GROWS it as each record's own declarations are read
 * -- WR-03's lazy per-key reads mean the full set can only be known as reads
 * happen, not upfront. D-03-08's guard must never refuse for this cascade --
 * it installs nothing, so membership in the enabled closure is decided by
 * the record classification instead.
 */
function enableCascadeKnownMarketplaces(state: ExtensionState): Set<string> {
  return new Set(Object.keys(state.marketplaces));
}

type ClosureFailure = Extract<DependencyClosureResult, { readonly ok: false }>;
type ClosureUnusableDeclarationFailure = Extract<
  ClosureFailure,
  { readonly reason: "unusable-declaration" }
>;

/**
 * Once `failure.reason !== "cycle"` is known, `unusable-declaration` is the
 * ONLY remaining reachable arm for this walk's lookup and known-marketplaces
 * pairing: `not-found` needs an `"absent"` lookup result and
 * `enableCascadeLookup` always answers `"found"` (`walkEdge`'s
 * `looked.kind === "absent"` branch); `marketplace-not-added` needs a child
 * edge's marketplace that `knownMarketplaces` does not already hold at check
 * time, and `enableCascadeLookup` GROWS that same mutable set with every
 * marketplace a declaring record's own read names, BEFORE the walk ever
 * checks one of that record's own children (`walkEdge` calls `lookup`
 * before `walkChildren` builds and checks each child edge) -- the same
 * value `buildChildEdge` computes for the edge (`AddressedDependency.marketplace`
 * is never `undefined`, so `buildChildEdge`'s `??` fallback never applies).
 *
 * An unconditional assertion, not a branch inside a switch: `not-found` and
 * `marketplace-not-added` need no runtime representation of their own here,
 * because nothing this walk's construction produces can EVER hold either
 * reason once `cycle` is excluded -- a dead switch arm for either would be
 * code no test could reach without violating an invariant the walk itself
 * establishes. Evidence-backed type narrowing only, mirroring
 * `assertRecordedStateLedgerInstalled` above; the invariant is established
 * by `resolveEnableCascade`'s lookup and `knownMarketplaces` construction,
 * not by a runtime check here.
 */
function assertUnusableDeclarationIsOnlyRemainingArm(
  _failure: Exclude<ClosureFailure, { readonly reason: "cycle" }>,
): asserts _failure is ClosureUnusableDeclarationFailure {
  // Evidence-backed type narrowing only; the invariant is established by the caller.
}

/**
 * The `EnableRefusedError` a closure failure resolves to. `cycle` mirrors
 * `install-cascade.messaging.ts::closureFailureFacts`'s cycle arm.
 * `unusable-declaration` is reachable here even though `enableCascadeLookup`
 * never reports `"unusable"`: `buildChildEdge` returns it directly for a
 * declared `sha` (D-03-36) or an unrenderable marketplace, before any lookup
 * runs. It carries `closureFailureFacts`'s own token and cause shape for that
 * arm.
 */
function enableCascadeClosureFailure(failure: ClosureFailure): EnableRefusedError {
  if (failure.reason === "cycle") {
    return new EnableRefusedError(
      "dependency cycle",
      `Dependency cycle: ${failure.chain.join(" -> ")}.`,
    );
  }

  assertUnusableDeclarationIsOnlyRemainingArm(failure);
  return new EnableRefusedError(
    "invalid manifest",
    `Plugin "${failure.key}" declares an unusable dependency (${failure.detail}).`,
  );
}

/**
 * Classify one non-root closure member against the live locked snapshot, or
 * return `undefined` when the scope records nothing under its exact key.
 */
function classifyEnableCascadeMember(
  state: ExtensionState,
  member: ClosureMember,
): EnableCascadeMember | undefined {
  const record = ownValue(ownValue(state.marketplaces, member.marketplace)?.plugins, member.name);
  if (record === undefined) {
    return undefined;
  }

  return {
    key: member.key,
    name: member.name,
    marketplace: member.marketplace,
    disposition: isRecordedButDisabled(record) ? "re-enabled" : "already-enabled",
    record,
  };
}

/**
 * EDEP-01: resolve `plugin`'s declared dependency closure transitively in the
 * same scope, and classify every non-root member against the live locked
 * snapshot. Called INSIDE the locked transaction, before the root's own
 * idempotency is decided (D-08-03), so a dependency that is disabled still
 * turns on even when the root itself is already enabled.
 *
 * WR-03: reads lazily, one record at a time, as the walk visits it
 * (`enableCascadeLookup`) -- rather than the whole scope upfront -- so an
 * unreadable record OUTSIDE the closure never blocks an unrelated enable.
 * `readInstalledRecordDeclarations` is the same offline, fail-closed
 * (D-05-07) read `buildInstalledScopeDeclarationDetail` composes from, and is
 * already covered by the network-free gate.
 *
 * Throws `EnableRefusedError` when the closure cannot be resolved -- an
 * unreadable declarer reached by the walk, or a cycle -- and, when
 * `refuseMissing` is set, when a member is not installed in the scope.
 * Upstream refuses that enable as `dependency_missing` and enables nothing,
 * so the root never turns on with a dependency it cannot load. Upstream
 * answers an already-enabled root as already enabled before it looks at the
 * closure, so the caller clears `refuseMissing` for one, and a missing member
 * then has no row.
 */
async function resolveEnableCascade(
  state: ExtensionState,
  locations: ScopedLocations,
  rootKey: string,
  refuseMissing: boolean,
): Promise<EnableCascadeResolution> {
  const knownMarketplaces = enableCascadeKnownMarketplaces(state);
  const closure = await resolveDependencyClosure({
    rootKey,
    lookup: enableCascadeLookup(state, locations, knownMarketplaces, rootKey),
    // EDEP-01: EMPTY on purpose. `walkDependencyEdge` returns WITHOUT
    // recursing on an `installedKeys` hit, so any non-empty set would
    // truncate the walk at the first installed dependency and make EDEP-01's
    // word "transitively" false. Being already installed is the
    // PRECONDITION for being enabled here, not a reason to stop walking.
    installedKeys: new Set<string>(),
    knownMarketplaces,
  });
  if (!closure.ok) {
    throw enableCascadeClosureFailure(closure);
  }

  const members: EnableCascadeMember[] = [];
  const missing: string[] = [];
  for (const member of closure.closure) {
    if (member.key === rootKey) {
      continue;
    }

    const classified = classifyEnableCascadeMember(state, member);
    if (classified === undefined) {
      missing.push(member.key);
    } else {
      members.push(classified);
    }
  }

  if (refuseMissing && missing.length > 0) {
    throw new EnableRefusedError(
      "dependency unsatisfied",
      composeEnableMissingDependencyCause(rootKey, missing),
    );
  }

  return { members };
}

/** Mutable accumulator threaded through the cascade members' `runPhases` run. */
interface EnableCascadeRun {
  readonly rows: EnableCascadeMemberRow[];
  readonly materialized: Set<string>;
  readonly hydratable: EnableCascadeHydratableMember[];
  /**
   * WR-01: rollback partials from a member's OWN ledger `InstallFailureCapture`
   * (populated by `runInstallLedger` before it rethrows), which `runPhases`'s
   * own aggregated `RunPhasesResult.rollbackPartials` does not carry -- that
   * one covers only OTHER members' `undo` calls the failure unwound.
   */
  readonly rollbackPartials: RollbackPartial[];
  /**
   * CR-03: the root's own materialized outcome, set by `buildEnableRootPhase`
   * when it is the ledger's last phase. `undefined` until that phase's `do`
   * completes -- the sentinel its `undo` gates on (a `Phase.undo` cannot
   * assume its `do` ran to completion).
   */
  root: Extract<SetEnabledOutcome, { kind: "fresh" }> | undefined;
  /**
   * AFILE-04: the MCP config file notices of every completed ledger, in phase
   * order, then those of each undo. An undo unstages from the rewritten file
   * rather than restoring its bytes, so removed comments stay removed.
   */
  readonly mcpConfigNotices: McpConfigNotice[];
  /**
   * D-PL1-12: the root's own staging warnings, set by `buildEnableRootPhase`
   * beside `root`. A member's warnings never land here.
   */
  rootStagingWarnings?: readonly StagingWarning[];
  /**
   * D-SG-22: the key of the member whose phase threw, set by that phase's
   * catch before it rethrows. `runPhases` reports the error and not the phase,
   * so the run is the one place that knows it. Unset when the root's or the
   * config phase threw, or when nothing did.
   */
  failingMember?: string;
}

/**
 * WR-02: what hydrating a re-enabled member's hooks into the routing cache
 * needs to know about it, mirroring `install-flow.ts::HydratableMember`.
 */
interface EnableCascadeHydratableMember {
  readonly key: string;
  readonly name: string;
  readonly marketplace: string;
  readonly pluginRoot: string;
  /** HSRC-05: whether the member's hooks phase staged a copy of its hooks. */
  readonly hasStagedHooks: boolean;
  /** D-PG10-10: the `userConfig` that the resolution the member re-enabled from declares. */
  readonly userConfig: UserConfigSchema | undefined;
}

/**
 * CR-03 / WR-01: unstage a record back to disabled, folding what DID drop
 * (NFR-3 -- state must never claim artifacts still on disk) and RETHROWING
 * an unfinished unstage, mirroring
 * `install-cascade.ts::buildReEnableMemberPhase`'s own undo (D-03-07). A
 * swallowed failure here would report a clean unwind while artifacts
 * survived on disk. Shared by the cascade's own member undo
 * (`buildEnableCascadeMemberPhase`) and the merged root phase's undo
 * (`buildEnableRootPhase`) -- both put a re-materialized record back to
 * disabled the identical way.
 */
async function unstageBackToDisabled(
  transaction: EnableDisableTransaction,
  opts: Pick<EnableDisablePluginOptions, "cwd" | "readWorkflowClaims">,
  locations: ScopedLocations,
  state: ExtensionState,
  marketplace: string,
  plugin: string,
  mcpConfigNotices: McpConfigNotice[],
): Promise<void> {
  const marketplaceRecord = ownValue(state.marketplaces, marketplace);
  const installedNow = ownValue(marketplaceRecord?.plugins, plugin);
  if (marketplaceRecord === undefined || installedNow === undefined) {
    return;
  }

  const outcome = await transaction.cascadeUnstagePlugin(
    plugin,
    marketplace,
    locations,
    installedNow,
    opts.cwd,
    planWorkflowUndo,
    opts.readWorkflowClaims,
  );
  // AFILE-04: kept even when a later slot fails, because the MCP slot already
  // rewrote the file. AVAR-04: the variable notices of the removed servers go.
  foldUnstageNotices(mcpConfigNotices, {
    scope: locations.scope,
    plugin,
    prefix: componentPrefix(plugin, installedNow),
    droppedServers: outcome.dropped.mcpServers,
    notices: outcome.mcpConfigNotices ?? [],
  });
  if (!outcome.ok) {
    applyPartialCascadeFold(installedNow, outcome.dropped);
    throw outcome.cause ?? new Error(`Rollback of "${plugin}@${marketplace}" did not complete.`);
  }

  setOwn(
    marketplaceRecord.plugins,
    plugin,
    toDisabledRecord(installedNow, new Date().toISOString()),
  );
}

/**
 * One `"re-enabled"` member's phase. `do` calls `runInstallLedger` on the
 * OUTER transaction's state snapshot with the exact argument set
 * `runEnableBranch` already passes, now per member: `pinVersionOverride` set
 * to the member's own recorded version, `allowExistingRecord: true`, and
 * `partial` derived from the member record's own `compatibility.installable`.
 * `undo` puts the member BACK to disabled via `cascadeUnstagePlugin` +
 * `toDisabledRecord`, the pair `runDisableBranch` already composes; it must
 * NOT delete the record, because the record is what owns those artifacts.
 *
 * The state phase inside `runInstallLedger` rebuilds the record from a fresh
 * object literal that writes `dependencyDisabled: false` (LOAD-02 / D-06-02),
 * so a member re-enabled through this phase has the LOAD-02 consequence
 * marker (`dependencyDisabled`) cleared in the same write with no code of its
 * own needed here.
 */
function buildEnableCascadeMemberPhase(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  member: EnableCascadeMember,
): Phase<EnableCascadeRun> {
  const { record } = member;
  const partial = !record.compatibility.installable;
  return {
    name: member.key,
    do: async (run) => {
      const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
      let result: InstallLedgerResult;
      try {
        result = await transaction.runInstallLedger(
          state,
          locations,
          {
            ctx: opts.ctx,
            run: opts.run,
            scope,
            cwd: opts.cwd,
            marketplace: member.marketplace,
            plugin: member.name,
            pinVersionOverride: record.version,
            ...recordedSourcePin(record),
            allowExistingRecord: true,
            partial,
            // D-P3-13 / D-MB-06: a re-enabled member re-materializes its kept
            // record, so a switch of MCP implementation never asks for consent.
            consentView: "none",
            removalOps: createRemovalOps(),
            env: opts.env,
            // D-SG-19: the member shares the root's transport context.
            transportContext: opts.transportContext,
            ...(opts.readWorkflowClaims !== undefined && {
              readWorkflowClaims: opts.readWorkflowClaims,
            }),
          },
          capture,
        );
      } catch (err) {
        // WR-01: the ledger populates `capture.rollbackPartials` BEFORE it
        // rethrows (mirrors `runEnableBranch`'s own I4 comment) -- carry it
        // into the run so the caller can thread it into the failed outcome.
        run.rollbackPartials.push(...capture.rollbackPartials);
        // D-SG-22: the root's failed row names this member's clone.
        run.failingMember = member.key;
        throw err;
      }

      assertRecordedStateLedgerInstalled(result);
      run.materialized.add(member.key);
      const summary = result.summary;
      run.mcpConfigNotices.push(...summary.mcpConfigNotices);
      run.hydratable.push({
        key: member.key,
        name: member.name,
        marketplace: member.marketplace,
        pluginRoot: summary.resolved.pluginRoot,
        hasStagedHooks: summary.resolved.hooksValue !== undefined,
        userConfig: summary.resolved.declaredUserConfig,
      });
      run.rows.push({
        status: "installed",
        name: member.key,
        version: summary.version,
        ...(summary.componentNames !== undefined && { componentNames: summary.componentNames }),
        dependencies: enableRowDependencies({
          stagedAgents: needsPiSubagents(
            summary.stagedAgentNames.length,
            summary.hookEntries,
            summary.forkCount,
            summary,
          ),
          ...stagedMcpSignal(summary),
        }),
        reasons: ["dependency enabled"],
        severity: "info",
        needsReload: true,
      });
    },
    undo: async (run) => {
      if (!run.materialized.has(member.key)) {
        return;
      }

      await unstageBackToDisabled(
        transaction,
        opts,
        locations,
        state,
        member.marketplace,
        member.name,
        run.mcpConfigNotices,
      );
    },
  };
}

/**
 * CR-03: the root's own fresh enable is the LAST phase of the SAME
 * `runPhases` ledger the cascade's members run in, so a failure in either
 * direction unwinds both: a root failure unwinds the members too, and a
 * member failure unwinds a root that already committed --
 * `runPhases`'s reverse-order undo covers both directions because both are
 * phases of the same array (NFR-3: a materialized member's artifacts never
 * survive on disk with no matching state.json entry).
 *
 * `do` calls `materializeEnableRoot` -- the same call `runEnableBranch`
 * makes for `disable` and for an orchestrated enable -- but does NOT catch
 * its throw: the throw IS this phase's failure signal, and `runPhases`
 * reads it to unwind every phase before this one.
 *
 * WR-08: `undo` puts the root back to disabled, gated on `run.root` (the
 * sentinel `do` sets only once materialization completes -- a `Phase.undo`
 * cannot assume its `do` ran to completion). `runEnableCascadeWithRoot`
 * pushes the config phase after this one, so a throw from THAT phase
 * reaches back here through `runPhases`'s reverse-order undo, and the
 * root's own materialized install unwinds exactly like a member's.
 */
function buildEnableRootPhase(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  installed: InstalledPluginRecord,
  rootKey: string,
): Phase<EnableCascadeRun> {
  return {
    name: rootKey,
    do: async (run) => {
      const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
      try {
        const materialized = await materializeEnableRoot(
          transaction,
          opts,
          scope,
          locations,
          state,
          installed,
          capture,
        );
        run.root = materialized.outcome;
        run.rootStagingWarnings = materialized.stagingWarnings;
        run.mcpConfigNotices.push(...materialized.mcpConfigNotices);
      } catch (err) {
        run.rollbackPartials.push(...capture.rollbackPartials);
        throw err;
      }
    },
    undo: async (run) => {
      if (run.root === undefined) {
        return;
      }

      await unstageBackToDisabled(
        transaction,
        opts,
        locations,
        state,
        opts.marketplace,
        opts.plugin,
        run.mcpConfigNotices,
      );
    },
  };
}

/** An already-enabled member's row: nothing is materialized for it. */
function enableCascadeSkipRow(member: EnableCascadeMember): EnableCascadeMemberRow {
  return {
    status: "skipped",
    name: member.key,
    version: member.record.version,
    reasons: ["already enabled"],
    severity: "info",
    needsReload: false,
  };
}

/**
 * Build every `"re-enabled"` member's phase and the skip rows for the
 * `"already-enabled"` ones, WITHOUT running them -- shared by
 * `runEnableCascadeMembers` (the root-idempotent path, members alone) and
 * `runEnableCascadeWithRoot` (CR-03's merged path, members plus the root in
 * one ledger).
 */
function buildEnableCascadeMemberPhases(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  members: readonly EnableCascadeMember[],
): { readonly run: EnableCascadeRun; readonly phases: Phase<EnableCascadeRun>[] } {
  const run: EnableCascadeRun = {
    rows: [],
    materialized: new Set(),
    hydratable: [],
    rollbackPartials: [],
    root: undefined,
    mcpConfigNotices: [],
  };
  const phases: Phase<EnableCascadeRun>[] = [];
  for (const member of members) {
    if (member.disposition === "re-enabled") {
      phases.push(
        buildEnableCascadeMemberPhase(transaction, opts, scope, locations, state, member),
      );
    } else {
      run.rows.push(enableCascadeSkipRow(member));
    }
  }

  return { run, phases };
}

/**
 * `runPhases`'s failure translation shared by `runEnableCascadeMembers` and
 * `runEnableCascadeWithRoot`: the failing phase's OWN ledger capture
 * (`run.rollbackPartials`) and `runPhases`'s own aggregate over every OTHER
 * phase's `undo` (`result.rollbackPartials`) are two different sources --
 * neither subsumes the other (WR-01).
 */
function enableCascadeRollbackPartials(
  run: EnableCascadeRun,
  result: RunPhasesResult,
): readonly RollbackPartial[] {
  return [...run.rollbackPartials, ...result.rollbackPartials];
}

/**
 * The `ok: false` result of an enable cascade ledger that `runPhases`
 * reported failed. D-SG-22: `failingMember` is the member whose phase threw,
 * absent when the root's or the config phase did.
 */
interface EnableCascadeFailure {
  readonly ok: false;
  readonly error: Error;
  readonly rollbackPartials: readonly RollbackPartial[];
  readonly mcpConfigNotices: readonly McpConfigNotice[];
  readonly failingMember?: string;
}

/** The `ok: false` result of `run`'s failed ledger `result`. */
function enableCascadeFailure(
  run: EnableCascadeRun,
  result: RunPhasesResult & { readonly error: Error },
): EnableCascadeFailure {
  return {
    ok: false,
    error: result.error,
    rollbackPartials: enableCascadeRollbackPartials(run, result),
    mcpConfigNotices: run.mcpConfigNotices,
    ...(run.failingMember !== undefined && { failingMember: run.failingMember }),
  };
}

/**
 * The `enable-failed` outcome of an enable cascade ledger that failed, for
 * the root `installed`. D-SG-22: it carries the failing member, whose clone
 * the root's failed row names.
 */
function enableCascadeFailedOutcome(
  failure: EnableCascadeFailure,
  installed: InstalledPluginRecord,
): SetEnabledOutcome {
  return {
    kind: "enable-failed",
    cause: failure.error,
    recordedVersion: installed.version,
    ...(failure.rollbackPartials.length > 0 && { rollbackPartials: failure.rollbackPartials }),
    ...(failure.failingMember !== undefined && { failingMember: failure.failingMember }),
  };
}

/**
 * WR-08: the config write(s) that overwrite a member's -- and, on the
 * fresh-root path, the root's own -- stale `enabled: false` entry, as the
 * FINAL phase of the SAME ledger the cascade's members (and, on that path,
 * the root) already ran in. As the ledger's final phase, a throw from either
 * write (an EACCES on the config file, for instance) unwinds every phase
 * before it through `runPhases`'s reverse-order undo (NFR-3), so no member's
 * -- or the root's -- artifacts stay materialized on disk with no state save
 * to record them. `undo` is omitted: a throw from a config write leaves no
 * partial write this module can observe to unwind, so there is nothing for
 * `runPhases`'s catch to call back into for this phase.
 */
function buildEnableCascadeConfigPhase(
  transaction: EnableDisableTransaction,
  locations: ScopedLocations,
  state: ExtensionState,
  rootWrite?: {
    readonly write: EnabledFlagWriteTarget;
    readonly selection: LoadedTargetLayers;
  },
): Phase<EnableCascadeRun> {
  return {
    name: "config",
    do: async (run) => {
      if (rootWrite !== undefined) {
        await writeEnabledFlagBack(transaction, rootWrite.write, rootWrite.selection, state);
      }

      const reEnabledMemberKeys = run.rows
        .filter((row) => row.status === "installed")
        .map((row) => row.name);
      await writeReEnabledMemberConfigEntries(locations, reEnabledMemberKeys);
    },
  };
}

/**
 * Materialize every `"re-enabled"` member through its own record, all or
 * nothing: driven through `runPhases` so a member failure unwinds every
 * member this command already turned on -- the same all-or-nothing stance
 * D-03-07 gives the install cascade, and the reason a half-enabled graph
 * never reaches disk (NFR-3). Used ONLY for the root-idempotent path, where
 * the root has no materialization of its own to merge in
 * (`runEnableCascadeWithRoot` handles the root-fresh path, CR-03).
 */
async function runEnableCascadeMembers(
  transaction: EnableDisableTransaction,
  opts: SetEnabledRunOptions,
  scope: Scope,
  locations: ScopedLocations,
  state: ExtensionState,
  members: readonly EnableCascadeMember[],
): Promise<
  | {
      readonly ok: true;
      readonly rows: readonly EnableCascadeMemberRow[];
      readonly wrote: boolean;
      readonly hydratable: readonly EnableCascadeHydratableMember[];
      readonly mcpConfigNotices: readonly McpConfigNotice[];
    }
  | EnableCascadeFailure
> {
  const { run, phases } = buildEnableCascadeMemberPhases(
    transaction,
    opts,
    scope,
    locations,
    state,
    members,
  );
  const wrote = phases.length > 0;
  if (wrote) {
    phases.push(buildEnableCascadeConfigPhase(transaction, locations, state));
  }

  const result = await runPhases(phases, run);
  if (!result.ok) {
    assertFailedPhasesHasError(result);
    return enableCascadeFailure(run, result);
  }

  return {
    ok: true,
    rows: run.rows,
    wrote,
    hydratable: run.hydratable,
    mcpConfigNotices: run.mcpConfigNotices,
  };
}

/**
 * CR-03: materialize the cascade's re-enable members AND the root's own
 * fresh enable in ONE `runPhases` ledger -- the root's phase runs LAST, and
 * WR-08's config phase (the root's own flag flip plus every member's stale
 * entry) runs LAST OF ALL, so a failure anywhere unwinds every phase before
 * it, members and root alike.
 */
async function runEnableCascadeWithRoot(args: {
  readonly transaction: EnableDisableTransaction;
  readonly opts: SetEnabledRunOptions;
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  readonly state: ExtensionState;
  readonly installed: InstalledPluginRecord;
  readonly members: readonly EnableCascadeMember[];
  readonly rootKey: string;
  readonly write: EnabledFlagWriteTarget;
  readonly selection: LoadedTargetLayers;
}): Promise<
  | {
      readonly ok: true;
      readonly rows: readonly EnableCascadeMemberRow[];
      readonly hydratable: readonly EnableCascadeHydratableMember[];
      readonly root: Extract<SetEnabledOutcome, { kind: "fresh" }>;
      readonly mcpConfigNotices: readonly McpConfigNotice[];
      readonly rootStagingWarnings: readonly StagingWarning[];
    }
  | EnableCascadeFailure
> {
  const {
    transaction,
    opts,
    scope,
    locations,
    state,
    installed,
    members,
    rootKey,
    write,
    selection,
  } = args;
  const { run, phases } = buildEnableCascadeMemberPhases(
    transaction,
    opts,
    scope,
    locations,
    state,
    members,
  );
  phases.push(
    buildEnableRootPhase(transaction, opts, scope, locations, state, installed, rootKey),
    buildEnableCascadeConfigPhase(transaction, locations, state, { write, selection }),
  );
  const result = await runPhases(phases, run);
  if (!result.ok) {
    assertFailedPhasesHasError(result);
    return enableCascadeFailure(run, result);
  }

  assertRootMaterialized(run);
  return {
    ok: true,
    rows: run.rows,
    hydratable: run.hydratable,
    root: run.root,
    mcpConfigNotices: run.mcpConfigNotices,
    rootStagingWarnings: run.rootStagingWarnings,
  };
}

/**
 * `buildEnableRootPhase` is always the LAST phase in
 * `runEnableCascadeWithRoot`'s array, and a clean `runPhases` result means
 * every phase's `do` completed -- so `run.root` is always set on the `ok`
 * arm, and with it the root's staging warnings (D-PL1-12). Evidence-backed
 * type narrowing only; the invariant is established by the caller.
 */
function assertRootMaterialized(_run: EnableCascadeRun): asserts _run is EnableCascadeRun & {
  root: Extract<SetEnabledOutcome, { kind: "fresh" }>;
  rootStagingWarnings: readonly StagingWarning[];
} {
  // Evidence-backed type narrowing only; the invariant is established by the caller.
}

/**
 * `runPhases`'s sole `ok: false` producer always sets `error`
 * (`transaction/phase-ledger.ts`'s catch normalizes any throw to an `Error`
 * before returning it). Evidence-backed type narrowing only, mirroring
 * `assertRecordedStateLedgerInstalled` above; the invariant is established
 * by that producer, not by a runtime check here.
 */
function assertFailedPhasesHasError(
  _result: RunPhasesResult,
): asserts _result is RunPhasesResult & { readonly error: Error } {
  // Evidence-backed type narrowing only; the invariant is established by the callee.
}

/**
 * CR-01 / CR-06: a re-enabled member whose key the target-scope config
 * ALREADY declares with `enabled: false` is the same divergence D-04-07
 * corrects for the root. The disable verb writes exactly that entry, and
 * EDEP-02 mandates `disable A` (the dependent) then `disable B` (the
 * dependency), so both writes land; leaving `B`'s entry at `enabled: false`
 * after `enable A` re-enables `B` through its record hands the reload the
 * row asks for a `disable B` to plan (`plan.ts::classifyDeclaredPlugin`
 * reads the config truth). `overwriteDisabledMemberEntries` overwrites the
 * entry in every layer that holds it, whatever flag the caller typed for the
 * root, so a base-layer entry is found even under `--local`. Called only
 * once BOTH the members' ledger AND the root's own branch have succeeded,
 * alongside the root's own `writeEnabledFlagBack` -- a config write is not
 * undone by `runPhases`, so patching it any earlier would leave the file
 * changed under a state.json the root's own failure then leaves unsaved.
 */
async function writeReEnabledMemberConfigEntries(
  locations: ScopedLocations,
  reEnabledKeys: readonly string[],
): Promise<void> {
  await overwriteDisabledMemberEntries({ locations, keys: reEnabledKeys });
}

/** The EDEP-01 cascade step's outcome, for the transaction closure to act on. */
type EnableCascadeResolutionStep =
  | { readonly kind: "skipped" }
  | { readonly kind: "resolved"; readonly members: readonly EnableCascadeMember[] };

/**
 * EDEP-01: resolve (never materialize) the enable cascade, extracted from
 * the transaction closure to keep its cognitive complexity within the
 * project's lint budget. Scoped to standalone `enable` calls only -- a
 * reconcile-driven (orchestrated) call is a different call site with its own
 * dependency handling in `orchestrators/reconcile/dependency-verdict.ts`, and
 * `disable` keeps its own short-circuit exactly where it was.
 *
 * CR-03: materialization is decided by the CALLER, once it knows whether the
 * root itself is idempotent (`runEnableCascadeMembers`, members alone) or
 * fresh (`runEnableCascadeWithRoot`, members and the root in one ledger) --
 * a decision this function's own resolution step cannot make on its own.
 */
async function resolveEnableCascadeStep(args: {
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly opts: EnableDisablePluginOptions;
  readonly enable: boolean;
  readonly orchestrated: boolean;
  readonly installed: InstalledPluginRecord;
}): Promise<EnableCascadeResolutionStep> {
  const { state, locations, opts, enable, orchestrated, installed } = args;
  if (!enable || orchestrated) {
    return { kind: "skipped" };
  }

  const cascade = await resolveEnableCascade(
    state,
    locations,
    `${opts.plugin}@${opts.marketplace}`,
    isRecordedButDisabled(installed),
  );
  return { kind: "resolved", members: cascade.members };
}

/** Either a terminal outcome to return immediately, or the branch's own outcome to continue post-processing. */
type BranchDispatchResult =
  | { readonly kind: "terminal"; readonly outcome: SetEnabledOutcome }
  | {
      readonly kind: "continue";
      readonly branchOutcome: SetEnabledOutcome;
      readonly removeRoutesAfterSave: boolean;
    };

/**
 * Dispatch to the enable or disable branch and fold the disable branch's
 * partial-cascade save-and-return arm, extracted from the transaction
 * closure to keep its cognitive complexity within the project's lint budget.
 */
async function dispatchBranch(args: {
  readonly transaction: EnableDisableTransaction;
  readonly hooksRouting: EnableDisableHooksRouting;
  readonly opts: SetEnabledRunOptions;
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  readonly state: ExtensionState;
  readonly mp: ExtensionState["marketplaces"][string];
  readonly plugin: string;
  readonly installed: InstalledPluginRecord;
  readonly enable: boolean;
  readonly tx: { readonly save: () => Promise<void> };
  readonly sink: McpConfigNoticeSink;
}): Promise<BranchDispatchResult> {
  const {
    transaction,
    hooksRouting,
    opts,
    scope,
    locations,
    state,
    mp,
    plugin,
    installed,
    enable,
    tx,
    sink,
  } = args;
  if (enable) {
    const branchOutcome = await runEnableBranch(
      transaction,
      opts,
      scope,
      locations,
      state,
      installed,
      sink,
    );
    return { kind: "continue", branchOutcome, removeRoutesAfterSave: false };
  }

  const disableResult = await runDisableBranch(transaction, opts, locations, installed);
  sink.mcpConfigNotices = disableResult.mcpConfigNotices;
  // ENBL-02: on a clean disable, replace the map slot with the branded
  // `DisabledPluginRecord` the branch built via `toDisabledRecord` (rather
  // than mutating `installed` in place). The terminal `tx.save()` -- here on
  // the partial-cascade arm, or the caller's own on the clean arm --
  // persists `tx.state` with the replaced slot.
  if (disableResult.disabled !== undefined) {
    setOwn(mp.plugins, plugin, disableResult.disabled);
  }

  // I3: a partial disable cascade mutated `installed.resources.*` in place to
  // drop the artifacts already removed before the throw. Persist the
  // shrunken record so state.json never claims artifacts gone from disk
  // (NFR-3 fail-clean), THEN surface the failed row as a terminal outcome.
  if (disableResult.saveShrunken) {
    await tx.save();
    dropCachedHooksAfterSave(
      hooksRouting,
      opts,
      scope,
      disableResult.removeRoutesAfterSave,
      "partial-cascade ",
      false,
    );
    return { kind: "terminal", outcome: disableResult.outcome };
  }

  return {
    kind: "continue",
    branchOutcome: disableResult.outcome,
    removeRoutesAfterSave: disableResult.removeRoutesAfterSave,
  };
}

/**
 * EDEP-02: the disable branch's dependents guard, extracted so
 * `setPluginEnabledWithTransaction` gains one statement rather than an
 * inline branch. Called unconditionally from the closure; it is a no-op for
 * `enable`, for a target that is already disabled -- that arm has nothing to
 * refuse, so the idempotent short-circuit below keeps winning there -- and
 * for an orchestrated (reconcile-driven) call, which is a different call
 * site with its own dependency handling in
 * `orchestrators/reconcile/dependency-verdict.ts` (the EDEP-01 enable
 * cascade's own precedent: `runEnableCascadeStep` skips identically). A
 * reconcile pass disables a dependency chain in dependents-before-
 * dependencies order precisely BECAUSE the dependents still declare what it
 * is unwinding; refusing that here would deadlock the propagation this
 * guard must not interfere with. It only reads and refuses a STANDALONE
 * call that is about to actually move the target from enabled to disabled,
 * before `dispatchBranch`/`runDisableBranch` is reached.
 *
 * Mirrors `uninstall.ts::readDeclarers`'s composition:
 * `buildScopeDeclarationIndex({ state, locations, exclude: key })` then
 * `findDependents(key, result.index)`. Fail-closed (D-05-07): the `ok: false`
 * arm throws the refusal carrier with `"unreadable"` and `result.cause.message`
 * before the disable can proceed, so a record with no usable answer is never
 * read as "declares nothing".
 *
 * D-05-04: `buildScopeDeclarationIndex` indexes disabled declarers too,
 * because holding a declaration does not depend on being active. EDEP-02
 * asks about an enabled installed plugin, so `withoutDisabledHolders` applies
 * the shared config-enabled rule before `findDependents` reads the index.
 */
async function readEnabledDependents(args: {
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly enable: boolean;
  readonly orchestrated: boolean;
  readonly installed: InstalledPluginRecord;
  readonly key: string;
}): Promise<void> {
  const { state, locations, enable, orchestrated, installed, key } = args;
  if (enable || orchestrated || isRecordedButDisabled(installed)) {
    return;
  }

  const result = await buildScopeDeclarationIndex({ state, locations, exclude: key });
  if (!result.ok) {
    throw new EnableRefusedError("unreadable", result.cause.message);
  }

  const dependents = findDependents(key, withoutDisabledHolders(result.index, result.candidates));
  if (dependents.length > 0) {
    throw new EnableRefusedError("dependents remain", composeDisableRefusalCause(key, dependents));
  }
}

/**
 * LAYER-04 / D-MF-03: refuse a standalone enable or disable whose plugin only
 * the other layer declares, before anything is resolved, materialized, or
 * saved. It refuses an idempotent call too, because the user named a layer
 * that does not declare the plugin. A plugin no layer declares is a dependency
 * and is acted on (LAYER-08). An orchestrated call reads its input from the
 * configuration and is never refused (WR-09).
 *
 * When both layers declare the plugin and the command targets the base
 * layer, the local layer's own `enabled` is checked too (`refuseLocalOverride`).
 */
function refuseOtherLayerDeclaration(
  selection: LoadedTargetLayers,
  write: EnabledFlagWriteTarget,
): void {
  if (write.orchestrated) {
    return;
  }

  const verdict = pluginLayerVerdict({
    target: selection.current,
    other: selection.other,
    targetIsLocal: selection.targetIsLocal,
    marketplace: write.marketplace,
    plugin: write.plugin,
  });
  if (verdict.kind === "other-only") {
    throw new EnableRefusedError(verdict.reason, verdict.refusal.message);
  }

  if (verdict.kind === "both" && !selection.targetIsLocal) {
    refuseLocalOverride(selection.other, write);
  }
}

/**
 * LAYER-04 / D-MF-03: refuse a write to the base layer that the local
 * layer's opposite `enabled` overrides. The local value wins the field merge,
 * so the next load would undo the write. Claude Code refuses the same write as
 * governed by another settings file. The refusal applies even when the record
 * already matches the request, because the write still loses at the next load.
 * A local entry that sets no `enabled` leaves the base value in force, so it
 * is not refused.
 */
function refuseLocalOverride(
  local: LoadedTargetLayers["other"],
  write: EnabledFlagWriteTarget,
): void {
  const localEnabled = ownValue(local.plugins, `${write.plugin}@${write.marketplace}`)?.enabled;
  if (localEnabled !== !write.enable) {
    return;
  }

  throw write.enable
    ? new EnableRefusedError(
        "disabled in local layer",
        "Run the command again with --local to enable it.",
      )
    : new EnableRefusedError(
        "enabled in local layer",
        "Run the command again with --local to disable it.",
      );
}

/**
 * Refuse a standalone enable or disable whose flag write cannot declare the
 * plugin's marketplace correctly. It runs before anything is resolved,
 * materialized, or saved. An orchestrated call reads its input from the
 * configuration and is never refused. D-06 scopes the refusal to a call that
 * would write: an idempotent call that writes no flag (`idempotentWritesFlag`)
 * is not refused and keeps its `(skipped)` row.
 *
 * - FIX-03 / D-MF-02: the flag would land in the base config
 *   (`claude-plugins.json`) while only the local config
 *   (`claude-plugins.local.json`) declares the marketplace, so a teammate who
 *   reads the base config cannot resolve it.
 * - LAYER-06 / D-MF-03: the target layer lacks the marketplace and no source
 *   is known to declare it there with.
 */
function refuseMarketplaceDeclarationWrite(args: {
  readonly selection: LoadedTargetLayers;
  readonly write: EnabledFlagWriteTarget;
  readonly installed: InstalledPluginRecord;
  readonly state: ExtensionState;
}): void {
  const { selection, write, installed } = args;
  const idempotent = isRecordedButDisabled(installed) === !write.enable;
  if (write.orchestrated || (idempotent && !idempotentWritesFlag(write, selection))) {
    return;
  }

  const refusal = localOnlyMarketplaceRefusal(selection, write.marketplace);
  if (refusal !== undefined) {
    throw new EnableRefusedError("marketplace in local layer only", refusal.message);
  }

  const undeclarable = undeclarableMarketplaceRefusal(selection, args.state, write.marketplace);
  if (undeclarable !== undefined) {
    throw new EnableRefusedError("unsupported source", undeclarable.message);
  }
}

/**
 * Run the disable branch: cascade-unstage every artifact via the existing
 * `cascadeUnstagePlugin` primitive, then flip the record to its disabled form
 * (ENBL-02 / ENBL-18: `enabled: false` plus a fresh `updatedAt`, everything
 * else -- `version` / `resolvedSource` / `compatibility` / `installedAt` /
 * `resources` -- preserved). Returns the outcome sentinel.
 *
 * Parameters carry the REAL types (`ScopedLocations` and the state
 * record shape) so the `cascadeUnstagePlugin` call type-checks without
 * casts -- an argument-order swap or a schema field rename is a COMPILE
 * error here, not a runtime corruption.
 */
async function runDisableBranch(
  transaction: EnableDisableTransaction,
  opts: EnableDisablePluginOptions,
  locations: ScopedLocations,
  installed: InstalledPluginRecord,
): Promise<{
  outcome: SetEnabledOutcome;
  saveShrunken: boolean;
  removeRoutesAfterSave: boolean;
  disabled?: DisabledPluginRecord;
  mcpConfigNotices: readonly McpConfigNotice[];
}> {
  const recordedVersion = installed.version;
  const cascade = await transaction.cascadeUnstagePlugin(
    opts.plugin,
    opts.marketplace,
    locations,
    installed,
    opts.cwd,
    undefined,
    opts.readWorkflowClaims,
  );
  // AFILE-04: both arms keep the cascade's notices, because a later slot can
  // fail after the MCP slot rewrote the file.
  const mcpConfigNotices = cascade.mcpConfigNotices ?? [];
  if (isFailedUnstageOutcome(cascade)) {
    // D-SI-02: a refused removal changed nothing on disk, so the record stays
    // as it is and nothing is saved.
    if (cascade.cause instanceof WorkflowPlacementRefusedError) {
      return {
        outcome: { kind: "disable-failed", cause: cascade.cause, recordedVersion },
        saveShrunken: false,
        removeRoutesAfterSave: false,
        mcpConfigNotices,
      };
    }

    // I3: cascade.dropped lists artifacts already unstaged before the throw.
    // Fold them into the record so state.json never claims artifacts gone
    // from disk (NFR-3 fail-clean). Uses the shared applyPartialCascadeFold
    // helper (TR-03 path); the caller saves the shrunken record before
    // surfacing the failure.
    applyPartialCascadeFold(installed, cascade.dropped);
    installed.updatedAt = new Date().toISOString();
    // When the partial cascade DID succeed in unstaging the
    // on-disk hooks.json (cascade.dropped.hooks is non-empty), drop the
    // parsed-config cache entry and rebuild the routing table in lockstep
    // so dispatch does not try to spawn a now-deleted handler. Mirrors
    // the uninstall.ts cache-mutation invariant.
    return {
      outcome: {
        kind: "disable-failed",
        cause: cascade.cause,
        recordedVersion,
        // WLIF-06: a cascade that removed two envelopes and then failed on a
        // third leaves three commands registered. Reporting none of them would
        // tell the operator nothing changed, which is the opposite of what
        // happened, so the partial arm reads the SAME reported-removal operand
        // the clean arm reads.
        ...(cascade.dropped.workflows.length > 0 && { staleWorkflowCommand: true }),
      },
      saveShrunken: true,
      removeRoutesAfterSave: cascade.dropped.hooks.length > 0,
      mcpConfigNotices,
    };
  }

  // SET enabled: false; BUMP updatedAt; PRESERVE everything else.
  // ENBL-13 / D-100-04: artifact removal stays symmetric across all six
  // kinds -- the cascade above physically unstages hooks via removeHookConfig
  // and workflows via unstagePluginWorkflows alongside skills, commands,
  // agents and mcp.
  // ENBL-18 / D-100-10: what the record retains is its DESCRIPTION of the
  // installation, not the artifacts. The record answers "what does this plugin
  // contain", which stays true while the plugin is disabled and stays
  // answerable after the marketplace manifest drops the entry; it was never a
  // mirror of the current disk contents. Nothing reads emptiness as the
  // disabled marker -- `isRecordedButDisabled` reads the boolean alone.
  // ENBL-02: `toDisabledRecord` is the sole sanctioned producer of the disabled
  // shape -- its `resources: R` passthrough makes changing the inventory a
  // compile error there. The caller replaces the map slot with the returned
  // record (rather than mutating in place) so the type survives to the
  // assignment.
  const disabled = toDisabledRecord(installed, new Date().toISOString());

  // The cascade unstaged the on-disk hooks.json via removeHookConfig;
  // drop the parsed-config cache entry and rebuild the routing table in
  // lockstep so subsequent dispatch events bypass the now-disabled plugin
  // without requiring /reload (NFR-2). Mirrors the uninstall.ts invariant.
  return {
    outcome: {
      kind: "fresh",
      version: recordedVersion,
      // WLIF-06: what the cascade REPORTED removing, never the length of
      // `installed.resources.workflows` -- ENBL-18 deliberately keeps that array
      // populated across a disable, so its length says what the plugin contains
      // and not what just came off disk.
      ...(cascade.dropped.workflows.length > 0 && { staleWorkflowCommand: true }),
      ...(cascade.keptWorkflows !== undefined && { workflowKept: true as const }),
    },
    saveShrunken: false,
    removeRoutesAfterSave: true,
    disabled,
    mcpConfigNotices,
  };
}

type FailedUnstageOutcome = UnstageOutcome & {
  readonly ok: false;
  readonly cause: Error;
};

/** `cascadeUnstagePlugin` normalizes every `ok: false` result to an Error cause. */
function isFailedUnstageOutcome(outcome: UnstageOutcome): outcome is FailedUnstageOutcome {
  return !outcome.ok;
}

type NonEmptyContentReasons = readonly [ContentReason, ...ContentReason[]];

/** `narrowDisableFailure` returns one singleton reason from every control-flow arm. */
function assertDisableFailureReasonsNonEmpty(
  _reasons: readonly ContentReason[],
): asserts _reasons is NonEmptyContentReasons {
  // Evidence-backed type narrowing only; the producer is total and nonempty.
}

function primaryDisableFailureReason(cause: Error): ContentReason {
  const reasons = narrowDisableFailure(cause);
  assertDisableFailureReasonsNonEmpty(reasons);
  return reasons[0];
}

/**
 * Drop the parsed-config cache entry for a disabled plugin and
 * rebuild the routing table in lockstep. Wrapped in try/catch so a cache
 * mutation throw cannot escalate a successful disable into a failure --
 * the cache is rebuilt from state.json on the next /reload's factory-time
 * hydrate (D-59-02). The `logPrefix` distinguishes the partial-cascade
 * branch from the clean-disable branch in debug logs.
 *
 * `unexpected` marks the clean-disable path, where the cascade fully
 * succeeded and a routing-rebuild failure is NOT anticipated: the failure
 * message names the consequence (the disabled plugin's hooks stay live in
 * the running process) and the remedy (the disable's own `/reload` trailer
 * already instructs the user, and that reload rebuilds the routing table
 * from state.json). On the partial-cascade path a rebuild failure is an
 * expected secondary symptom of the cascade throw, so it stays terse.
 */
function dropCachedHooks(
  hooksRouting: EnableDisableHooksRouting,
  scope: Scope,
  marketplace: string,
  plugin: string,
  logPrefix: string,
  unexpected: boolean,
): void {
  try {
    hooksRouting.removePluginConfigFromCache(scope, marketplace, plugin);
    hooksRouting.rebuildRoutingTables();
  } catch (cacheErr) {
    const consequence = unexpected
      ? " -- hooks for this plugin remain active in the running process until the disable's /reload rebuilds the routing table from state.json"
      : "";
    hookDebugLog(
      `disable: ${logPrefix}cache/routing mutation failed for ${plugin}@${marketplace}: ${errorMessage(cacheErr)}${consequence}`,
    );
  }
}

function dropCachedHooksAfterSave(
  hooksRouting: EnableDisableHooksRouting,
  opts: EnableDisablePluginOptions,
  scope: Scope,
  shouldRemove: boolean,
  logPrefix: string,
  unexpected: boolean,
): void {
  if (!shouldRemove) {
    return;
  }

  dropCachedHooks(hooksRouting, scope, opts.marketplace, opts.plugin, logPrefix, unexpected);
}

/** Publish one freshly enabled hooks config after state and config are durable. */
async function addCachedHooks(
  state: ExtensionState,
  hooksRouting: EnableDisableHooksRouting,
  opts: EnableDisablePluginOptions,
  scope: Scope,
  effect: EnableRouteEffect,
): Promise<void> {
  try {
    const optionsOf = await savedHookOptions({ scope, cwd: opts.cwd });
    await hooksRouting.readAndCachePluginHooks({
      ...savedHookNameFacts(state, opts.marketplace, opts.plugin),
      cwd: opts.cwd,
      hooksJsonPath: await stagedHooksPath(locationsFor(scope, opts.cwd), opts.plugin),
      logPrefix: "enable",
      marketplace: opts.marketplace,
      plugin: opts.plugin,
      resolvedSource: effect.resolvedSource,
      scope,
      options: optionsOf(opts.marketplace, opts.plugin, effect.userConfig),
    });
    hooksRouting.rebuildRoutingTables();
  } catch (cacheErr) {
    hookDebugLog(
      `enable: post-save cache/routing mutation failed for ${opts.plugin}@${opts.marketplace}: ${errorMessage(cacheErr)}`,
    );
  }
}

async function addCachedHooksAfterSave(
  state: ExtensionState,
  hooksRouting: EnableDisableHooksRouting,
  opts: EnableDisablePluginOptions,
  scope: Scope,
  outcome: Extract<SetEnabledOutcome, { kind: "fresh" }>,
): Promise<void> {
  if (outcome.addRoutesAfterSave === undefined) {
    return;
  }

  await addCachedHooks(state, hooksRouting, opts, scope, outcome.addRoutesAfterSave);
}

/**
 * WR-02 / HSRC-05: publish every re-enabled cascade member's staged hooks
 * copy into the routing cache after state and config are durable, mirroring
 * `install-flow.ts::hydrateInstalledHooks` for every install cascade member.
 * A member re-enabled through `buildEnableCascadeMemberPhase` has its
 * `hooks.json` on disk and no routing entry until the next `/reload`
 * otherwise -- the enable cascade is the one cascade whose re-enabled
 * members did not already reach this. Every mutation is non-fatal
 * (state.json already records the enable as successful), so a throw routes
 * through `hookDebugLog` rather than surfacing as `(failed)`.
 */
async function hydrateReEnabledMemberHooks(
  state: ExtensionState,
  hooksRouting: EnableDisableHooksRouting,
  opts: EnableDisablePluginOptions,
  scope: Scope,
  members: readonly EnableCascadeHydratableMember[],
): Promise<void> {
  const withHooks = members.filter((member) => member.hasStagedHooks);
  if (withHooks.length === 0) {
    return;
  }

  const locations = locationsFor(scope, opts.cwd);
  let optionsOf: Awaited<ReturnType<typeof savedHookOptions>>;
  try {
    optionsOf = await savedHookOptions({ scope, cwd: opts.cwd });
  } catch (stateErr) {
    hookDebugLog(
      `enable: the hooks wait for the next /reload, because the committed state cannot be read: ${errorMessage(stateErr)}`,
    );
    return;
  }

  for (const member of withHooks) {
    try {
      // eslint-disable-next-line no-await-in-loop -- hydrates one member at a time, as /reload does
      const hooksJsonPath = await stagedHooksPath(locations, member.name);
      // eslint-disable-next-line no-await-in-loop -- hydrates one member at a time, as /reload does
      await hooksRouting.readAndCachePluginHooks({
        ...savedHookNameFacts(state, member.marketplace, member.name),
        cwd: opts.cwd,
        hooksJsonPath,
        logPrefix: "enable",
        marketplace: member.marketplace,
        plugin: member.name,
        resolvedSource: asAbsolutePluginRoot(member.pluginRoot),
        scope,
        options: optionsOf(member.marketplace, member.name, member.userConfig),
      });
    } catch (cacheErr) {
      hookDebugLog(
        `enable: post-save cache/routing mutation failed for ${member.key}: ${errorMessage(cacheErr)}`,
      );
    }
  }

  try {
    hooksRouting.rebuildRoutingTables();
  } catch (cacheErr) {
    hookDebugLog(`enable: post-save routing rebuild failed: ${errorMessage(cacheErr)}`);
  }
}

/**
 * The REAL state-record shape (the exact type
 * `cascadeUnstagePlugin` requires), aliased for readability. No local
 * structural mirror -- a schema field rename surfaces as a compile error in
 * this module instead of being silenced by an `as never` cast.
 */
type InstalledPluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];
/**
 * The plugin identity a config write-back needs, resolved once before the lock
 * so the write helpers stay pure module functions rather than closures over the
 * orchestrator body. The FILES are not part of it: LAYER-04 chooses those
 * inside the lock, and both parses travel together in the selection.
 */
interface EnabledFlagWriteTarget {
  readonly marketplace: string;
  readonly plugin: string;
  readonly enable: boolean;
  readonly orchestrated: boolean;
  readonly locations: ScopedLocations;
}

/** LAYER-04: the loaded arm, both layers' parses with the target marked. */
type LoadedTargetLayers = Extract<TargetLayers, { kind: "loaded" }>;

/**
 * Write the plugin's `enabled` flag back through the SOLE sanctioned
 * saveConfig seam (SPLIT-02).
 *
 * CMP-3 / LAYER-06: when the target layer does not declare the marketplace
 * (clone-adoption legacy, a hand-pruned config, or a marketplace only the
 * other layer declares), declare it in the SAME batched patch. A layer that
 * declares a plugin also declares its marketplace (D-MF-03); a bare plugin key
 * would otherwise be a dangling declaration the planner converts into a
 * marketplace removal plus a perpetual failed row. Both parses arrive from
 * the caller's in-lock selection, so no arm here re-reads a file another arm
 * already read.
 *
 * A marketplace that no known source can declare is refused before this
 * write (`refuseMarketplaceDeclarationWrite`), so the plugin key never lands
 * without its marketplace.
 */
async function writeEnabledFlagBack(
  transaction: EnableDisableTransaction,
  write: EnabledFlagWriteTarget,
  selection: LoadedTargetLayers,
  state: ExtensionState,
): Promise<void> {
  await transaction.writeConfigEntries({
    current: selection.current,
    other: selection.other,
    state,
    marketplace: write.marketplace,
    plugin: write.plugin,
    locations: write.locations,
    targetIsLocal: selection.targetIsLocal,
    pluginPatch: { enabled: write.enable },
  });
}

// Restoring a user installation changes only its own project override.
// The project must restore its required dependencies first.
async function requireVisibleDependencies(
  state: ExtensionState,
  locations: ScopedLocations,
  key: string,
): Promise<void> {
  const { members } = await resolveEnableCascade(state, locations, key, /* refuseMissing= */ true);
  const blocked = members.find((member) => member.disposition === "re-enabled");
  if (blocked) {
    throw new EnableRefusedError(
      "dependency unsatisfied",
      `Enable ${blocked.key} first, then ${key}.`,
    );
  }
}

// A project can hide a user's installation without adopting the marketplace.
// Removing that one entry on enable lets the user setting apply again. Writing
// true instead would ask apply to install a second copy.
async function changeUserPluginVisibility(
  write: EnabledFlagWriteTarget,
  selection: LoadedTargetLayers,
): Promise<SetEnabledOutcome> {
  const { locations, marketplace, plugin, enable } = write;
  if (locations.scope !== "project" || write.orchestrated) {
    return { kind: "not-recorded" };
  }

  const userLocations = locationsFor("user", locations.cwd);
  const user = await loadState(userLocations.extensionRoot);
  const record = ownValue(ownValue(user.marketplaces, marketplace)?.plugins, plugin);
  if (!record || isRecordedButDisabled(record)) {
    return { kind: "not-recorded" };
  }

  refuseOtherLayerDeclaration(selection, write);
  const { current, targetConfigPath } = selection;
  const declaration = ownValue(current.plugins, `${plugin}@${marketplace}`);
  const hidden = declaration !== undefined && !isDeclaredEnabled(declaration);
  if (enable !== hidden) {
    return { kind: "idempotent" };
  }

  const merged = selection.targetIsLocal
    ? mergeScopeConfigs(selection.other, current)
    : mergeScopeConfigs(current, selection.other);
  const state = withProjectDisables(user, projectDisables(merged));
  const key = `${plugin}@${marketplace}`;
  if (hidden) {
    if (Object.keys(declaration).length > 1) {
      throw new EnableRefusedError(
        "requires config",
        `The project entry for ${plugin}@${marketplace} has other settings. Review them before removing the override in ${path.basename(targetConfigPath)}.`,
      );
    }

    if (
      selection.targetIsLocal &&
      !isDeclaredEnabled(ownValue(selection.other.plugins, key) ?? {})
    ) {
      throw new EnableRefusedError(
        "requires config",
        `Both project layers disable ${key}. Remove the override from one file before enabling it in the other.`,
      );
    }

    await requireVisibleDependencies(state, userLocations, key);
    await deletePluginConfigEntry(
      current,
      targetConfigPath,
      locations.scopeRoot,
      plugin,
      marketplace,
    );
  } else {
    await readEnabledDependents({
      state,
      locations: userLocations,
      enable,
      orchestrated: write.orchestrated,
      installed: record,
      key,
    });
    await writePluginConfigEntry(
      current,
      targetConfigPath,
      locations.scopeRoot,
      plugin,
      marketplace,
      { enabled: false },
    );
  }

  return { kind: "fresh", version: record.version, projectOverride: true };
}

/**
 * ENBL-05 idempotency resolution, reached once the state side already matches
 * the requested value.
 *
 * State-side truth alone is not enough. When the targeted config carries the
 * OPPOSITE EXPLICIT `enabled` value (hand-edited config, or base/local
 * divergence pending reconcile), skipping here would leave the config
 * diverged, and the next reconcile would apply the config side and INVERT the
 * user's explicit command. This mirrors autoupdate's `reclassifyByConfigTruth`
 * promotion: the flip is fresh for the CONFIG write even though the state
 * side already matches, so state stays untouched (no tx.save(), mtime
 * stable). A MISSING entry or a missing `enabled` field keeps the state-side
 * classification as-is, exactly like the autoupdate analog.
 */
async function resolveIdempotentOutcome(
  transaction: EnableDisableTransaction,
  write: EnabledFlagWriteTarget,
  selection: LoadedTargetLayers,
  state: ExtensionState,
  installed: { readonly version: string },
): Promise<SetEnabledOutcome> {
  if (write.orchestrated || !idempotentWritesFlag(write, selection)) {
    return { kind: "idempotent" };
  }

  await writeEnabledFlagBack(transaction, write, selection, state);
  return { kind: "fresh", version: installed.version };
}

/**
 * ENBL-05: whether an idempotent call still writes its flag, because the
 * targeted config carries the OPPOSITE explicit `enabled` value.
 */
function idempotentWritesFlag(
  write: EnabledFlagWriteTarget,
  selection: LoadedTargetLayers,
): boolean {
  const key = `${write.plugin}@${write.marketplace}`;
  const configEnabled = ownValue(selection.current.plugins, key)?.enabled;
  return configEnabled !== undefined && configEnabled !== write.enable;
}

/**
 * SCOPE-01: render the miss for a target that did not resolve. Extracted from
 * `setPluginEnabled` so its cognitive complexity stays under the ceiling.
 *
 * Two claims, two rows. When the container sits one scope over, nothing is
 * installed at the scope the operator named, so the PLUGIN is the subject and
 * the row is the same `(skipped) {not installed}` an in-scope marketplace with
 * no record yields. When the container is absent from BOTH scopes the
 * marketplace row stands, so a typo'd marketplace name is not disguised as a
 * plugin that merely is not installed.
 */
async function emitUnresolvedTarget(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly marketplace: string;
  readonly plugin: string;
  readonly enable: boolean;
  readonly orchestrated: boolean;
  readonly resolution: Exclude<CrossScopePluginResolution, { kind: "resolved" }>;
}): Promise<EnableDisablePluginOutcome> {
  const { ctx, run, cwd, marketplace, plugin, enable, orchestrated, resolution } = args;

  const notInstalledAt = await missIsNotInstalled({ cwd, marketplace, resolution });
  if (notInstalledAt === undefined) {
    return emitMarketplaceNotAdded({
      ctx,
      run,
      marketplace,
      requestedScope: resolution.requestedScope,
      orchestrated,
    });
  }

  if (!orchestrated) {
    dispatchOutcome({
      ctx,
      run,
      marketplace,
      scope: notInstalledAt,
      plugin,
      enable,
      // Only the `invalid-config` arm reads this, and `not-recorded` is not it.
      configBasename: "",
      outcome: { kind: "not-recorded", notInstalledAt },
      cascadeRows: [],
    });
  }

  return { status: "skipped", name: plugin, reason: "not installed" };
}

/** The idempotent-root branch's result: the outcome to return, plus the cascade rows for the standalone renderer. */
interface IdempotentEnableCascadeResult {
  readonly outcome: SetEnabledOutcome;
  readonly rows: readonly EnableCascadeMemberRow[];
}

/**
 * EDEP-01: the root is a no-op (idempotent), but its cascade may still have
 * members to materialize -- through their OWN ledger, since the root has
 * nothing for CR-03's merged ledger to add here. Extracted to keep
 * `setPluginEnabledWithTransaction`'s closure within the project's
 * cognitive-complexity ceiling.
 */
async function settleIdempotentEnableCascade(args: {
  readonly transaction: EnableDisableTransaction;
  readonly hooksRouting: EnableDisableHooksRouting;
  readonly opts: SetEnabledRunOptions;
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  readonly state: ExtensionState;
  readonly installed: InstalledPluginRecord;
  readonly write: EnabledFlagWriteTarget;
  readonly selection: LoadedTargetLayers;
  readonly cascadeMembers: readonly EnableCascadeMember[];
  readonly tx: { readonly save: () => Promise<void> };
  readonly sink: McpConfigNoticeSink;
}): Promise<IdempotentEnableCascadeResult> {
  const {
    transaction,
    hooksRouting,
    opts,
    scope,
    locations,
    state,
    installed,
    write,
    selection,
    cascadeMembers,
    tx,
    sink,
  } = args;
  const idempotentOutcome = await resolveIdempotentOutcome(
    transaction,
    write,
    selection,
    state,
    installed,
  );
  const materialized = await runEnableCascadeMembers(
    transaction,
    opts,
    scope,
    locations,
    state,
    cascadeMembers,
  );
  sink.mcpConfigNotices = materialized.mcpConfigNotices;
  if (!materialized.ok) {
    return { rows: [], outcome: enableCascadeFailedOutcome(materialized, installed) };
  }

  if (materialized.wrote) {
    // EDEP-01 / WR-08: the root is a no-op, but the cascade materialized real
    // state for at least one dependency -- persist it (NFR-3): a materialized
    // member's artifacts must not survive on disk with no matching
    // state.json entry. `runEnableCascadeMembers` already ran the member
    // config write-back as the ledger's own final phase, so only the save and
    // the hook hydration remain. Only ever reached here for a standalone
    // call: `resolveEnableCascadeStep` skips the cascade entirely for
    // `orchestrated`.
    await tx.save();
    await hydrateReEnabledMemberHooks(state, hooksRouting, opts, scope, materialized.hydratable);
  }

  return { rows: materialized.rows, outcome: idempotentOutcome };
}

/**
 * CR-03: the root is NOT idempotent, so a standalone (never orchestrated --
 * that path has no cascade members and keeps going through
 * `dispatchBranch`/`runEnableBranch`) enable materializes its cascade
 * members AND its own fresh enable in ONE `runPhases` ledger. A root
 * failure now unwinds the members too, and a member failure unwinds a root
 * that already committed -- both are phases of the same array. Extracted to
 * keep `setPluginEnabledWithTransaction`'s closure within the project's
 * cognitive-complexity ceiling.
 */
async function runFreshEnableCascadeWithRoot(args: {
  readonly transaction: EnableDisableTransaction;
  readonly hooksRouting: EnableDisableHooksRouting;
  readonly opts: SetEnabledRunOptions;
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  readonly state: ExtensionState;
  readonly installed: InstalledPluginRecord;
  readonly write: EnabledFlagWriteTarget;
  readonly selection: LoadedTargetLayers;
  readonly cascadeMembers: readonly EnableCascadeMember[];
  readonly rootKey: string;
  readonly tx: { readonly save: () => Promise<void> };
  readonly sink: McpConfigNoticeSink;
}): Promise<IdempotentEnableCascadeResult> {
  const {
    transaction,
    hooksRouting,
    opts,
    scope,
    locations,
    state,
    installed,
    write,
    selection,
    cascadeMembers,
    rootKey,
    tx,
    sink,
  } = args;
  const merged = await runEnableCascadeWithRoot({
    transaction,
    opts,
    scope,
    locations,
    state,
    installed,
    members: cascadeMembers,
    rootKey,
    write,
    selection,
  });
  sink.mcpConfigNotices = merged.mcpConfigNotices;
  if (!merged.ok) {
    return { rows: [], outcome: enableCascadeFailedOutcome(merged, installed) };
  }

  // D-PL1-12: only a merged ledger that completed reports the root's
  // warnings; a failed one unwound the components they name.
  sink.stagingWarnings = merged.rootStagingWarnings;
  // WR-08: `runEnableCascadeWithRoot` already ran both config writes --
  // the root's own flag flip and every member's stale entry -- as the
  // ledger's own final phase, so only the save and the post-save hook work
  // remain.
  await tx.save();
  await addCachedHooksAfterSave(state, hooksRouting, opts, scope, merged.root);
  await hydrateReEnabledMemberHooks(state, hooksRouting, opts, scope, merged.hydratable);

  return { rows: merged.rows, outcome: merged.root };
}

/**
 * D-54-01 entrypoint. Never re-throws -- every failure surfaces through a
 * single `notify()` call per IL-2 (standalone) OR a typed outcome per
 * RECON-03 (orchestrated). GHB-03: the one exception is an enable that fails
 * on an `InvalidGitHubBaseUrlError`, which it rethrows in both modes so the
 * whole command fails, unless the failure left a rollback partial or an MCP
 * config rewrite (AFILE-04). Then it is this plugin's failed outcome, whose
 * cause names the variable.
 *
 * Y3 (PR #51): overload pair so the orchestrated-mode return is narrowed to
 * `Promise<EnableDisablePluginOutcome>` (no `| undefined`) at the call site.
 * Mirrors the `AddMarketplaceNotifications` discriminant pattern. The
 * standalone arm keeps `| undefined` because it fires its own `notify()` and
 * the caller has nothing to consume. In the reconcile cascade
 * (`applyPluginToggles`), an absent-outcome guard (`if (result === undefined)
 * continue`) would silently drop the row -- the overload makes that branch a
 * compile error so the cascade always materialises a row (closes S6's fourth
 * loop).
 *
 * WR-01: the overload is backed by a compile-time check, not by an assertion.
 * The body lives in `runSetEnabledOutcome`, whose DECLARED return type is
 * `Promise<EnableDisablePluginOutcome>`, so TypeScript checks every return
 * statement and the fall-off-the-end path in it: an arm that yielded `undefined`
 * is a compile error there. A narrower overload return alone would not give that
 * -- TypeScript checks an overload signature against the implementation only
 * loosely, and accepts a narrowed return with no diagnostic even when the
 * implementation demonstrably returns the excluded value. This entrypoint is the
 * thin mode switch that reintroduces `undefined` for the standalone arm and for
 * that arm only, so the narrow overload can never outrun the body.
 */
async function setPluginEnabledWithTransaction(
  transaction: EnableDisableTransaction,
  hooksRouting: EnableDisableHooksRouting,
  opts: SetEnabledRunOptions,
): Promise<EnableDisablePluginOutcome | undefined> {
  const orchestrated = opts.notifications?.mode === "orchestrated";
  const outcome = await runSetEnabledOutcome(transaction, hooksRouting, opts, orchestrated);

  return orchestrated ? outcome : undefined;
}

async function resolveEnableTarget(
  opts: SetEnabledRunOptions,
  orchestrated: boolean,
): Promise<CrossScopePluginResolution> {
  const resolution = await resolveCrossScopePluginTarget({
    cwd: opts.cwd,
    marketplace: opts.marketplace,
    plugin: opts.plugin,
    ...(opts.scope !== undefined && { explicitScope: opts.scope }),
  });
  const projectOverride =
    opts.scope === undefined &&
    resolution.kind === "resolved" &&
    resolution.scope === "user" &&
    (await readProjectDisables(opts.cwd, opts.ctx.isProjectTrusted?.() === true)).has(
      `${opts.plugin}@${opts.marketplace}`,
    );
  if (
    !orchestrated &&
    (projectOverride || (resolution.kind === "other-scope" && opts.scope === "project"))
  ) {
    return { kind: "resolved", scope: "project", locations: locationsFor("project", opts.cwd) };
  }

  return resolution;
}

/**
 * The whole enable/disable body, always answering with a typed
 * `EnableDisablePluginOutcome`. Standalone mode emits its notify() rows on the
 * way through and its outcome is discarded by the entrypoint above; the declared
 * return type is what proves the orchestrated arms never yield `undefined`
 * (WR-01).
 */
async function runSetEnabledOutcome(
  transaction: EnableDisableTransaction,
  hooksRouting: EnableDisableHooksRouting,
  opts: SetEnabledRunOptions,
  orchestrated: boolean,
): Promise<EnableDisablePluginOutcome> {
  const { ctx, run, cwd, marketplace, plugin, enable } = opts;

  // C1: `resolveCrossScopePluginTarget` calls `loadState`, which throws on a
  // corrupt/unparseable state.json in either scope. The throw must NOT escape
  // setPluginEnabled (the doc above promises "never re-throws", except for an
  // invalid GitHub base override, GHB-03) -- route it
  // through the same classifyTransactionThrow taxonomy the lower try/catch
  // uses. Mirrors the read-only `listPlugins` containment in pending.ts.
  let resolution;
  try {
    // SCOPE-01 / ATTR-04: resolve the cross-scope target.
    resolution = await resolveEnableTarget(opts, orchestrated);
  } catch (err) {
    return emitResolutionFailure({
      ctx,
      run,
      marketplace,
      plugin,
      requestedScope: opts.scope,
      cause: err instanceof Error ? err : new Error(errorMessage(err)),
      enable,
      orchestrated,
    });
  }

  // SCOPE-01: the two misses make DIFFERENT claims and must not share a row.
  // `other-scope` means the marketplace exists, just not at the requested
  // scope -- so no install record can exist there either, and the truthful
  // complaint is about the PLUGIN. It renders the SAME `(skipped)
  // {not installed}` row an in-scope marketplace with no plugin record yields
  // (`not-recorded`), because that is the identical underlying fact: nothing
  // is installed at the scope the operator named.
  if (resolution.kind !== "resolved") {
    return await emitUnresolvedTarget({
      ctx,
      run,
      cwd,
      marketplace,
      plugin,
      enable,
      orchestrated,
      resolution,
    });
  }

  const { scope, locations } = resolution;
  // T-53-02-02: the CFG-03 abort row carries the basename of the layer that
  // could not be read, and the row is rendered after the lock closes, so the
  // basename escapes the closure through this `let`. It starts at the base
  // layer's basename, the target the no-flag call selects, so the type stays
  // definite.
  let configBasename = path.basename(locations.baseConfigJsonPath);
  // EDEP-01: the enable cascade's classified member rows, threaded out of the
  // locked closure below for the standalone renderer. Stays empty for
  // `disable`, for orchestrated mode (a reconcile-driven enable is a
  // different call site with its own dependency handling in
  // `orchestrators/reconcile/dependency-verdict.ts`), and for a root that
  // declares no dependencies -- so `dispatchOutcome`'s row array is exactly
  // the single root row (EDEP-01 empty edge).
  let enableCascadeRows: readonly EnableCascadeMemberRow[] = [];
  const sink: McpConfigNoticeSink = { mcpConfigNotices: [] };

  let outcome: SetEnabledOutcome;
  let completed: (() => void) | undefined;
  const write: EnabledFlagWriteTarget = {
    marketplace,
    plugin,
    enable,
    orchestrated,
    locations,
  };

  try {
    // A single per-scope lock owns the whole critical section. The closure
    // sequences the LAYER-04 write-target selection, ENBL-02 idempotency, the
    // enable/disable branch dispatch, the I3 shrunken-record save, and the
    // config write-back; keeping that order visible here is what makes
    // the save-vs-throw discipline auditable.
    outcome = await transaction.withLockedStateTransaction(
      locations,
      async (tx): Promise<SetEnabledOutcome> => {
        // LAYER-04: ONE selection, made before anything reads a config path, so
        // the ordinary write-back and the config-truth promotion below cannot
        // drift onto different files. It reads both layers inside the lock --
        // the WB-01 discipline that reads of the other layer happen fresh under
        // the lock the write also holds.
        const selection = await transaction.loadTargetLayers({
          locations,
          local: opts.local,
        });

        const state = tx.state;
        // CFG-03: either layer being unreadable stops the command, because the
        // other layer may declare the plugin. The row names the file that could
        // not be read.
        if (selection.kind === "unreadable") {
          configBasename = path.basename(selection.filePath);
          return { kind: "invalid-config" };
        }

        // Both layers were parsed ONCE by the selector, and the whole selection
        // travels to the checks and write arms below: the target config steers
        // every write, the other layer serves the layer verdict and the FIX-03
        // check, and no two decisions in this closure rest on different bytes
        // of the same file.
        configBasename = path.basename(selection.targetConfigPath);

        const mp = ownValue(state.marketplaces, marketplace);
        const installed = ownValue(mp?.plugins, plugin);
        if (mp === undefined || installed === undefined) {
          return changeUserPluginVisibility(write, selection);
        }

        const { onEnabled } = opts;
        if (onEnabled) {
          const ownsOptions = optionSourceCheck(mp);
          completed = () => {
            onEnabled(scope, ownsOptions);
          };
        }

        refuseOtherLayerDeclaration(selection, write);
        refuseMarketplaceDeclarationWrite({ selection, write, installed, state });

        // EDEP-01 / EDEP-03: resolve (never materialize yet) the enable
        // cascade BEFORE the root's own idempotency is decided (D-08-03), so
        // a dependency that is disabled still turns on even when the root
        // itself is already enabled. CR-03: materialization is decided
        // below, once idempotency is known.
        const cascadeResolution = await resolveEnableCascadeStep({
          state,
          locations,
          opts,
          enable,
          orchestrated,
          installed,
        });
        const cascadeMembers =
          cascadeResolution.kind === "resolved" ? cascadeResolution.members : [];

        // EDEP-02: refuse a disable while an installed and ENABLED plugin in
        // the same scope still declares the target, before the idempotency
        // short-circuit below is allowed to return and before
        // `dispatchBranch`/`runDisableBranch` is reached.
        await readEnabledDependents({
          state,
          locations,
          enable,
          orchestrated,
          installed,
          key: `${plugin}@${marketplace}`,
        });

        // ENBL-05 idempotency: the explicit `enabled: false` marker, read
        // through the single predicate. Availability is not consulted, so a
        // disabled PARTIAL record is idempotent on `disable` and re-materializes
        // on `enable`, at parity with the canonical disabled record.
        if (isRecordedButDisabled(installed) === !enable) {
          const idempotent = await settleIdempotentEnableCascade({
            transaction,
            hooksRouting,
            opts,
            scope,
            locations,
            state,
            installed,
            write,
            selection,
            cascadeMembers,
            tx,
            sink,
          });
          enableCascadeRows = idempotent.rows;
          return idempotent.outcome;
        }

        // CR-03: the root is NOT idempotent, so a standalone (never
        // orchestrated -- that path has no cascade members and keeps going
        // through `dispatchBranch`/`runEnableBranch` below) enable
        // materializes its cascade members AND its own fresh enable in ONE
        // `runPhases` ledger. A root failure now unwinds the members too,
        // and a member failure unwinds a root that already committed --
        // both are phases of the same array.
        if (enable && !orchestrated) {
          const fresh = await runFreshEnableCascadeWithRoot({
            transaction,
            hooksRouting,
            opts,
            scope,
            locations,
            state,
            installed,
            write,
            selection,
            cascadeMembers,
            rootKey: `${plugin}@${marketplace}`,
            tx,
            sink,
          });
          enableCascadeRows = fresh.rows;
          return fresh.outcome;
        }

        const dispatch = await dispatchBranch({
          transaction,
          hooksRouting,
          opts,
          scope,
          locations,
          state,
          mp,
          plugin,
          installed,
          enable,
          tx,
          sink,
        });
        if (dispatch.kind === "terminal") {
          return dispatch.outcome;
        }

        const { branchOutcome, removeRoutesAfterSave } = dispatch;
        if (branchOutcome.kind !== "fresh") {
          return branchOutcome;
        }

        // RECON-03: the write-back is SKIPPED in orchestrated mode. A
        // reconcile-driven call derives the desired state FROM the merged
        // config (base + local), so the declaration already exists by
        // construction -- possibly ONLY in the local config
        // (`claude-plugins.local.json`). Writing it back here would copy the
        // local override's `enabled` flag into the base config and clobber a
        // user-authored base declaration. The config is the reconcile's INPUT;
        // only standalone commands author declarations. This arm is reached
        // only by `disable` or an orchestrated enable -- the standalone,
        // non-orchestrated enable returns above through CR-03's merged path.
        if (!orchestrated) {
          await writeEnabledFlagBack(transaction, write, selection, state);
        }

        await tx.save();
        await addCachedHooksAfterSave(state, hooksRouting, opts, scope, branchOutcome);
        dropCachedHooksAfterSave(hooksRouting, opts, scope, removeRoutesAfterSave, "", true);

        return branchOutcome;
      },
    );
  } catch (err) {
    const cause = err instanceof Error ? err : new Error(errorMessage(err));
    if (!orchestrated) {
      // D-04: the `failed` row's bytes are identical across both verbs; emit it
      // through the active verb's CommandContext for naming consistency.
      // EDEP-01 / EDEP-02 / FIX-03: an `EnableRefusedError` (cycle, unreadable
      // declarer, missing dependency, enabled dependents, or a local-only
      // marketplace) carries the reason that names the fact its cause line
      // states. FLR-01 / D-02: a held state lock reads `lock held`. Every other
      // transaction throw keeps the brace-less `(failed)` row.
      //
      // D-SG-22: an enable that threw after its ledger re-cloned the root (a
      // failed save, for instance) names that clone, read under the root's
      // key. A throw before the ledger finds no note, and a disable clones
      // nothing, so both rows keep their bytes.
      emitEnableDisableFailedRow({
        ctx,
        run,
        enable,
        marketplace,
        scope,
        row: withCloneNote<PluginFailedMessage>(
          {
            status: "failed",
            name: plugin,
            reasons: standaloneTransactionThrowReasons(cause),
            cause,
            // D-03/D-06: a transaction-throw enable/disable failure -> error, no
            // reload.
            severity: "error",
            needsReload: false,
          },
          enable ? opts.transportContext.notes : undefined,
          `${plugin}@${marketplace}`,
        ),
      });
      // AFILE-04: a throw after a rewrite (a config write or the save) still
      // reports the comments that rewrite removed.
      notifyMcpConfigNotices(ctx, run, sink.mcpConfigNotices);
    }

    return {
      status: "failed",
      reason: classifyTransactionThrow(cause),
      error: cause,
      cause: errorMessage(cause),
      ...mcpConfigNoticesMember(sink.mcpConfigNotices),
    };
  }

  rethrowInvalidGitHubBaseUrlUnlessLeftBehind(outcome, sink.mcpConfigNotices);
  if (!orchestrated) {
    await reportTypedOutcome({
      opts,
      scope,
      configBasename,
      outcome,
      cascadeRows: enableCascadeRows,
      sink,
    });
    reportCompletedEnable(opts, completed, outcome);
  }

  return outcomeToTypedResult({
    plugin,
    enable,
    outcome,
    configBasename,
    mcpConfigNotices: sink.mcpConfigNotices,
    stagingWarnings: sink.stagingWarnings ?? [],
  });
}

/**
 * D-CPL5-07: the missing optional dependencies of what a typed enable turned
 * on, the plugin and each dependency it enabled with it. An enable that found
 * the plugin on, or that failed, turned nothing on.
 */
async function installEnabledOptional(
  opts: SetEnabledRunOptions,
  scope: Scope,
  outcome: SetEnabledOutcome,
  cascadeRows: readonly EnableCascadeMemberRow[],
): Promise<OptionalDependencyRows | undefined> {
  const { ctx, run, cwd, installMissing, readWorkflowClaims, transportContext } = opts;
  if (
    installMissing === undefined ||
    !opts.enable ||
    outcome.kind !== "fresh" ||
    outcome.projectOverride
  ) {
    return undefined;
  }

  return installOptionalDependencies({
    parents: [
      `${opts.plugin}@${opts.marketplace}`,
      ...cascadeRows.filter((row) => row.status === "installed").map((row) => row.name),
    ],
    install: installMissing,
    shared: {
      ctx,
      run,
      scope,
      cwd,
      transportContext,
      ...(readWorkflowClaims !== undefined && { readWorkflowClaims }),
    },
  });
}

/**
 * The report of a typed enable or disable: the one notification with every row,
 * and then the discovery warnings and the MCP config notices. The optional
 * dependencies are installed before it, so their rows stand in the same block.
 */
async function reportTypedOutcome(args: {
  readonly opts: SetEnabledRunOptions;
  readonly scope: Scope;
  readonly configBasename: string;
  readonly outcome: SetEnabledOutcome;
  readonly cascadeRows: readonly EnableCascadeMemberRow[];
  readonly sink: McpConfigNoticeSink;
}): Promise<void> {
  const { opts, scope, configBasename, outcome, cascadeRows, sink } = args;
  const { ctx, run, marketplace, plugin, enable } = opts;
  const optional = await installEnabledOptional(opts, scope, outcome, cascadeRows);
  dispatchOutcome({
    ctx,
    run,
    marketplace,
    scope,
    plugin,
    enable,
    configBasename,
    outcome,
    cascadeRows,
    optional,
    notes: opts.transportContext.notes,
  });
  surfaceEnableStagingWarnings({ ctx, run, plugin, scope, enable, outcome, sink });
  surfaceStagingDiagnostics(ctx, run, optional?.stagingDiagnostics ?? []);
  // AFILE-04: the notices follow the rows, on success and on failure.
  notifyMcpConfigNotices(ctx, run, [
    ...sink.mcpConfigNotices,
    ...(optional?.mcpConfigNotices ?? []),
  ]);
}

/** Only the root's outcome counts, even if a cascade member succeeded. */
function reportCompletedEnable(
  opts: EnableDisablePluginOptions,
  completed: (() => void) | undefined,
  outcome: SetEnabledOutcome,
): void {
  if (opts.enable && (outcome.kind === "fresh" || outcome.kind === "idempotent")) {
    completed?.();
  }
}

/** Bind enable/disable orchestration to one required semantic transaction owner. */
export interface SetPluginEnabledOperation {
  (
    opts: EnableDisablePluginOptions & { notifications: { mode: "orchestrated" } },
  ): Promise<EnableDisablePluginOutcome>;
  (opts: EnableDisablePluginOptions): Promise<EnableDisablePluginOutcome | undefined>;
}

/**
 * D-08-06: `env` is the environment the enable branch stages MCP servers with.
 * It defaults to Pi's process environment here, at the entry point, the way
 * `createGetPluginInfo` binds it. D-SG-19: `newTransportContext` makes the
 * command's one transport context when the caller gives none. D-CPL5-07:
 * `installMissing` installs one missing optional dependency of what a typed
 * enable turned on.
 */
export function createSetPluginEnabled(
  transaction: EnableDisableTransaction,
  hooksRouting: EnableDisableHooksRouting,
  env: ClaudeEnv = process.env,
  newTransportContext: () => PluginTransportContext = defaultPluginTransportContext,
  installMissing?: OptionalDependencyArgs["install"],
): SetPluginEnabledOperation {
  function configuredSetPluginEnabled(
    opts: EnableDisablePluginOptions & { notifications: { mode: "orchestrated" } },
  ): Promise<EnableDisablePluginOutcome>;
  function configuredSetPluginEnabled(
    opts: EnableDisablePluginOptions,
  ): Promise<EnableDisablePluginOutcome | undefined>;
  function configuredSetPluginEnabled(
    opts: EnableDisablePluginOptions,
  ): Promise<EnableDisablePluginOutcome | undefined> {
    return setPluginEnabledWithTransaction(transaction, hooksRouting, {
      ...opts,
      env,
      transportContext: opts.transportContext ?? newTransportContext(),
      installMissing,
    });
  }

  return configuredSetPluginEnabled;
}

/**
 * Closed-set reason for an orchestrated transaction
 * throw. The transaction body also runs loadConfig, writeConfigEntry /
 * saveConfig, and tx.save() -- an EACCES on the config write or a disk-full
 * on state save is NOT a lock conflict. Only a genuine StateLockHeldError
 * may render `{lock held}`; other throws narrow through the same errno
 * ladder the standalone disable arm uses (permission denied / source
 * missing / unreadable).
 */
function classifyTransactionThrow(cause: Error): ContentReason {
  return cause instanceof StateLockHeldError ? "lock held" : primaryDisableFailureReason(cause);
}

/**
 * The reasons of the standalone transaction-throw row. It stays off
 * `classifyTransactionThrow`'s errno ladder, so only a refusal and a held
 * state lock (FLR-01 / D-02) fill the brace.
 */
function standaloneTransactionThrowReasons(cause: Error): readonly ContentReason[] {
  if (cause instanceof EnableRefusedError) {
    return [cause.reason];
  }

  return cause instanceof StateLockHeldError ? ["lock held"] : [];
}

/**
 * C1: route a pre-lock `resolveCrossScopePluginTarget` throw (corrupt
 * state.json -> `loadState` throw) through the same closed-set Reason
 * taxonomy the transaction catch uses. Renders a `(failed)` plugin row.
 *
 * T-53-02-02 information-disclosure mitigation: `loadState`'s error message
 * embeds the absolute state.json path. We compose a basename-only Error so
 * the rendered cause-chain trailer leaks only `state.json`, not the absolute
 * scopeRoot path. The `requestedScope` (when known) chooses the mp-row scope
 * bracket; the bare form picks the requested scope or "user" so the failed
 * row always carries a scope token (no ambiguous bareheader).
 */
function emitResolutionFailure(args: {
  ctx: NotificationContext;
  run: NotificationRun;
  marketplace: string;
  plugin: string;
  requestedScope: Scope | undefined;
  cause: Error;
  enable: boolean;
  orchestrated: boolean;
}): EnableDisablePluginOutcome {
  const { ctx, run, marketplace, plugin, requestedScope, cause, enable, orchestrated } = args;
  const sanitized = sanitizeStateLoadError(cause);
  const reason = classifyTransactionThrow(sanitized);
  const outcome: EnableDisablePluginOutcome = {
    status: "failed",
    reason,
    error: sanitized,
    cause: errorMessage(sanitized),
  };
  if (!orchestrated) {
    const scope: Scope = requestedScope ?? "user";
    // D-04: the `failed` row's bytes are identical across both verbs; emit it
    // through the active verb's CommandContext for naming consistency.
    emitEnableDisableFailedRow({
      ctx,
      run,
      enable,
      marketplace,
      scope,
      row: {
        status: "failed",
        name: plugin,
        reasons: [reason],
        cause: sanitized,
        // D-03/D-06: a pre-lock resolution failure -> error, no reload.
        severity: "error",
        needsReload: false,
      },
    });
  }

  return outcome;
}

/**
 * D-04: emit a single `(failed)` cascade row through the active verb's
 * CommandContext. The `failed` arm is byte-identical in `ENABLE_CONTEXT` and
 * `DISABLE_CONTEXT`, so this helper only selects which context's
 * `Messaging.label` owns the row; it exists to keep the verb-branch confined to
 * a single concrete (non-union) `notifyWithContext` call per arm so each context
 * keeps its own `Status` / `Msg` instantiation.
 */
function emitEnableDisableFailedRow(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly enable: boolean;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly row: PluginFailedMessage;
}): void {
  const { ctx, run, enable, marketplace, scope, row } = args;
  if (enable) {
    notifyWithContext(
      ctx,
      run,
      ENABLE_CONTEXT,
      [{ name: marketplace, scope, plugins: [row] }],
      undefined,
      "single",
    );
  } else {
    notifyWithContext(
      ctx,
      run,
      DISABLE_CONTEXT,
      [{ name: marketplace, scope, plugins: [row] }],
      undefined,
      "single",
    );
  }
}

/**
 * T-53-02-02: rewrite a `loadState` Error so its message carries the basename
 * of the failing path instead of the absolute path. The chained `cause` is
 * intentionally dropped -- the renderer's 4-space-indent trailer surfaces the
 * top-level message only, so there is nothing downstream that would read it.
 */
function sanitizeStateLoadError(err: Error): Error {
  const original = errorMessage(err);
  // loadState formats messages as "Failed to read <abs>:" / "state.json at
  // <abs> is not valid JSON:" / "state.json at <abs> failed schema validation:"
  // The absolute path is the only PII; collapse it to the basename through
  // the shared redactAbsolutePaths seam (T-55-02-02), so paths under
  // <scopeRoot>/pi-claude-marketplace/state.json collapse to "state.json".
  const sanitized = redactAbsolutePaths(original);
  if (sanitized === original) {
    return err;
  }

  const wrapped = new Error(sanitized);
  wrapped.name = err.name;
  return wrapped;
}

/**
 * The `fresh` arm of the typed-outcome mapping -- the realized enable or
 * disable transition.
 *
 * ENBL-07 / SURF-05 / WARN-01: the LIVE degradation signals propagate so the
 * orchestrated (reconcile) caller renders the same row the standalone verb
 * renders. SEV-01 / D-98-02: the staged-count verdicts cross the boundary too,
 * so the reconcile projection derives the SAME dependency list. Every field is
 * omitted when empty, which keeps a clean re-enable byte-identical in the
 * cascade (NREG-01).
 */
function freshOutcomeToTypedResult(
  plugin: string,
  enable: boolean,
  outcome: Extract<SetEnabledOutcome, { kind: "fresh" }>,
  stagingWarnings: readonly StagingWarning[],
): EnableDisablePluginOutcome {
  // WLIF-06: `outcome.staleWorkflowCommand` is deliberately NOT forwarded, on
  // either arm. The exported union is what the load-time reconcile caller
  // consumes, and a reload is exactly what CLEARS a lingering command -- a row
  // rendered from the reload path claiming the reload remedy would contradict
  // itself. Keeping the fact off this union is what makes that structural rather
  // than a convention a later edit could forget; read this omission as the
  // decision it is, not as an oversight.
  const version = outcome.version !== undefined && { version: outcome.version };
  if (!enable) {
    // D-SI-02: a kept workflow IS forwarded. A reload clears a lingering
    // command, but it does not change the file that stayed in the shared folder.
    return {
      status: "disabled",
      name: plugin,
      ...version,
      ...(outcome.workflowKept === true && { workflowKept: true as const }),
    };
  }

  return {
    status: "enabled",
    name: plugin,
    ...version,
    ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
    ...(outcome.unsupported !== undefined &&
      outcome.unsupported.length > 0 && { unsupported: outcome.unsupported }),
    ...(outcome.orphanRewake === true && { orphanRewake: true }),
    ...(outcome.hookTypeMismatch === true && { hookTypeMismatch: true }),
    ...(outcome.hookMatcherMismatch === true && { hookMatcherMismatch: true }),
    ...(outcome.degradedKinds !== undefined &&
      outcome.degradedKinds.length > 0 && { degradedKinds: outcome.degradedKinds }),
    ...(outcome.stagedAgents === true && { stagedAgents: true }),
    ...(outcome.stagedMcpServers !== undefined && { stagedMcpServers: outcome.stagedMcpServers }),
    ...(outcome.stagedWorkflows === true && { stagedWorkflows: true }),
    ...stagingWarningsMember(stagingWarnings),
  };
}

/**
 * D-P3-10 / D-RG14-04: the MCP dependency of a ledger's declared servers and
 * staged MCP tool hooks as the optional degradation signal, omitted when no MCP
 * implementation runs any of them.
 */
function stagedMcpSignal(
  summary: InstallLedgerSummary,
): Pick<LedgerDegradationSignals, "stagedMcpServers"> {
  const dependency = mcpDependencyOf(Object.values(summary.resolved.declaredMcpServers), summary);
  return dependency === false ? {} : { stagedMcpServers: dependency };
}

/** D-PL1-12 / NREG-01: the `stagingWarnings` member, omitted when empty. */
function stagingWarningsMember(warnings: readonly StagingWarning[]): {
  readonly stagingWarnings?: readonly StagingWarning[];
} {
  return warnings.length > 0 ? { stagingWarnings: warnings } : {};
}

/**
 * D-PL1-12 / D-PL1-07: a standalone enable shows the discovery half of its
 * root's staging warnings after its rows and before its MCP config notices.
 * Only a realized enable renders; the header verb union has no `enable failed`,
 * so an `enable-failed` outcome renders nothing even when the sink holds warnings.
 */
function surfaceEnableStagingWarnings(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly plugin: string;
  readonly scope: Scope;
  readonly enable: boolean;
  readonly outcome: SetEnabledOutcome;
  readonly sink: McpConfigNoticeSink;
}): void {
  const { ctx, run, plugin, scope, enable, outcome, sink } = args;
  if (!enable || outcome.kind !== "fresh") {
    return;
  }

  surfaceStagingDiagnostics(ctx, run, [
    { plugin, scope, verb: "enabled", warnings: sink.stagingWarnings ?? [] },
  ]);
}

/**
 * GHB-03: an enable that failed on an invalid GitHub base override
 * fails the whole command, unless it left something behind that only its
 * failed row reports: a rollback partial, or an MCP config rewrite
 * (AFILE-04). Then the row is the report, and its cause line still names the
 * variable.
 */
function rethrowInvalidGitHubBaseUrlUnlessLeftBehind(
  outcome: SetEnabledOutcome,
  mcpConfigNotices: readonly McpConfigNotice[],
): void {
  if (
    outcome.kind === "enable-failed" &&
    (outcome.rollbackPartials ?? []).length === 0 &&
    mcpConfigNotices.length === 0
  ) {
    rethrowInvalidGitHubBaseUrl(outcome.cause);
  }
}

/**
 * RECON-03: map the internal `SetEnabledOutcome` sentinel to the typed
 * `EnableDisablePluginOutcome` for orchestrated callers. Mirrors the
 * standalone `composeOutcomeRow` taxonomy.
 */
function outcomeToTypedResult(args: {
  plugin: string;
  enable: boolean;
  configBasename: string;
  outcome: SetEnabledOutcome;
  /** AFILE-04: carried on the realized and the failed arms, omitted when empty. */
  mcpConfigNotices: readonly McpConfigNotice[];
  /** D-PL1-12: carried on the `enabled` arm only, omitted when empty. */
  stagingWarnings: readonly StagingWarning[];
}): EnableDisablePluginOutcome {
  const { plugin, enable, configBasename, outcome } = args;
  const notices = mcpConfigNoticesMember(args.mcpConfigNotices);
  switch (outcome.kind) {
    case "invalid-config": {
      const err = new Error(`Config file "${configBasename}" failed schema validation.`);
      return { status: "failed", reason: "invalid manifest", error: err, cause: errorMessage(err) };
    }

    case "not-recorded": {
      return { status: "skipped", name: plugin, reason: "not installed" };
    }

    case "idempotent": {
      return {
        status: "skipped",
        name: plugin,
        reason: enable ? "already enabled" : "already disabled",
      };
    }

    case "enable-failed": {
      // MIM-03 / D-PL6-03: orchestrated callers get the partials on the outcome
      // and render the per-phase rows themselves (import does), redacting each
      // cause first (D-PL6-12). The `rollback partial` reason still selects
      // the catalog `(failed) {rollback partial}` brace.
      const partials = outcome.rollbackPartials ?? [];
      const reason: ContentReason =
        partials.length > 0
          ? "rollback partial"
          : (enableFailureReasons(outcome.cause, outcome.failingMember)[0] ?? "unreadable");
      return {
        status: "failed",
        reason,
        error: outcome.cause,
        cause: errorMessage(installDisplayCause(outcome.cause)),
        ...(partials.length > 0 ? { rollbackPartials: partials } : {}),
        ...notices,
      };
    }

    case "disable-failed": {
      return {
        status: "failed",
        reason: primaryDisableFailureReason(outcome.cause),
        error: outcome.cause,
        cause: errorMessage(outcome.cause),
        ...notices,
      };
    }

    case "fresh": {
      return {
        ...freshOutcomeToTypedResult(plugin, enable, outcome, args.stagingWarnings),
        ...notices,
      };
    }
  }
}

/**
 * Compose the per-outcome `PluginNotificationMessage` and emit a single
 * `notify()` per IL-2. Extracted from `setPluginEnabled` to keep the main
 * orchestrator's cognitive complexity within the project's lint budget.
 */
function dispatchOutcome(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly enable: boolean;
  readonly configBasename: string;
  readonly outcome: SetEnabledOutcome;
  /** EDEP-01: the enable cascade's classified member rows; empty for `disable`. */
  readonly cascadeRows: readonly EnableCascadeMemberRow[];
  /** D-CPL5-07: the optional dependencies that a typed enable brought or left out. */
  readonly optional?: OptionalDependencyRows | undefined;
  /**
   * D-SG-22: the command's clone notes, which the enable rows read by subject;
   * absent where the command reached no plugin.
   */
  readonly notes?: GitHubCloneNotes;
}): void {
  const {
    ctx,
    run,
    marketplace,
    scope,
    plugin,
    enable,
    configBasename,
    outcome,
    cascadeRows,
    optional,
    notes,
  } = args;
  // SEV-01 / D-05: the row composer stamps severity from the run's snapshot,
  // the same one `notifyWithContext` composes the `{requires pi-...}` markers
  // from. The composer holds no Pi reference of its own.
  const row = composeOutcomeRow({
    plugin,
    enable,
    configBasename,
    outcome,
    probe: run.softDeps,
  });
  // RLD-05 / D-07: the disable verb does not thread a distinguishing cascade
  // kind. The fresh `(disabled)` row stamps `needsReload: true` directly (its
  // artifacts were unstaged -- SNM-33), so the `/reload to pick up changes`
  // trailer fires via the RLD-02 OR-reduce of the per-row stamps. The disable
  // verb's non-fresh arms (idempotent / failed / not-recorded) stamp
  // `needsReload: false`; the enable verb's `(installed)` /
  // `(partially-installed)` fresh rows stamp `true`.
  //
  // D-04 / D-10: the verb selects its OWN CommandContext -- ENABLE_CONTEXT
  // renders the fresh `(installed)` / `(partially-installed)` row,
  // DISABLE_CONTEXT the fresh `(disabled)` row; both share byte-identical
  // `skipped` / `failed` arms.
  if (enable) {
    // D-10: `composeOutcomeRow` returns `EnableMsg | DisableMsg`; the `enable`
    // branch only ever yields an `EnableMsg` (its `fresh` arm emits `installed`
    // or `partially-installed`, never `disabled`), so narrowing to the
    // ENABLE_CONTEXT row type is sound.
    const enableRow = row;
    // EDEP-01 / D-08-03: the full closure's rows ride the SAME single
    // notification -- root plus every classified member, sorted. A
    // one-element sort is a no-op, so a root with no members composes to
    // `[enableRow]` alone (pinned by the `enable-fresh` catalog state).
    //
    // D-SG-22: the root row names the root's own clone, or, when a cascade
    // member's phase failed, that member's clone, labelled with its key.
    const failingMember = outcome.kind === "enable-failed" ? outcome.failingMember : undefined;
    const rows = composeEnableCascadeRows({
      scope,
      rootRow: enableRow,
      members: cascadeRows,
      ...(optional !== undefined && {
        optional: { ...optional, rootKey: `${plugin}@${marketplace}` },
      }),
      ...(notes !== undefined && {
        clones: {
          notes,
          rootSubject: `${plugin}@${marketplace}`,
          ...(failingMember !== undefined && { failingMember }),
        },
      }),
    });
    notifyWithContext(
      ctx,
      run,
      ENABLE_CONTEXT,
      [{ name: marketplace, scope, plugins: rows }],
      undefined,
      "single",
    );
  } else {
    // D-10: the `!enable` branch only ever yields a `DisableMsg` (its `fresh`
    // arm emits `disabled`, never `installed`), so narrowing to the
    // DISABLE_CONTEXT row type is sound.
    const disableRow = row as DisableMsg;
    notifyWithContext(
      ctx,
      run,
      DISABLE_CONTEXT,
      [{ name: marketplace, scope, plugins: [disableRow] }],
      undefined,
      "single",
    );
  }
}

/**
 * ENBL-07 / FSTAT-07 / D-66-04: build the fresh-ENABLE row. A re-enable that
 * re-materialized through the partial gate dropped one or more component kinds,
 * so it renders `(partially-installed)` with the dropped kinds through the
 * shared `narrowUnsupportedKinds` seam -- the SAME token, glyph and brace the
 * `install` success cascade and the `list` inventory row use for the record the
 * ledger just wrote. A clean re-enable keeps the `(installed)` row byte-for-byte
 * (NREG-01).
 *
 * SURF-05 / WARN-01: the row also carries the ledger's other two degradation
 * signals in `install-flow.ts`'s emit order -- `{orphan rewake}` first, then
 * `{hook type mismatch}` (HTYP-01), then `{hook matcher mismatch}` (HEVT-02), then
 * the per-kind `{malformed skill}` / `{malformed command}` tokens, then the
 * dropped kinds -- so the brace stays byte-comparable across the two verbs that
 * share the ledger. Neither hook mismatch moves a severity (D-RG1-02).
 *
 * Severity: `info` for a dropped-kind-only re-enable per SEV-03 -- the partial
 * shortfall predates the enable (the record was already degraded when it was
 * disabled), so the requested enable was fully carried out and the desired
 * state was reached, the same stance the `install --partial` success row and
 * the still-degraded `plugin-backfilled` arm take. A MALFORMED component is a
 * different fact: it is a degrade the ledger just produced, not a pre-existing
 * shortfall, so it takes the same `warning` raise `install-flow.ts::composeInstalledRow`
 * applies (WARN-01 / D-86-03) on whichever verb materialized it.
 *
 * SEV-01 / D-98-02: a MISSING companion is the second, independent raise. The
 * two compose -- the stronger wins -- so neither rule can silently replace the
 * other: a malformed degrade is `warning` whatever the probe reports, and an
 * unloaded declared companion is `warning` whatever degraded.
 */
function freshEnableRow(
  plugin: string,
  outcome: Extract<SetEnabledOutcome, { kind: "fresh" }>,
  probe: SoftDepStatus,
): EnableMsg {
  const unsupported = outcome.unsupported ?? [];
  const malformed = malformedReasonsForKinds(outcome.degradedKinds);
  const reasons: ContentReason[] = [...ledgerHookReasons(outcome), ...malformed];
  // WLIF-06: the tail token, in the same position the update composer gives it,
  // so a reader scanning a column of rows meets it in the same place whichever
  // verb produced them. One token per plugin however many names were retired.
  const stale: readonly ContentReason[] =
    outcome.staleWorkflowCommand === true ? (["stale workflow command"] as const) : [];
  // SEV-01: the enable row derives the SAME dependency list `install-flow.ts` derives
  // for the same ledger run, so the `{requires pi-...}` markers fire on a
  // re-enable exactly as on an install.
  const dependencies = enableRowDependencies(outcome);
  // SEV-01 / WLIF-06: a retired command is the THIRD raise, and it composes with
  // the other two the same way they compose with each other -- the stronger
  // wins, so none can silently replace another.
  const severity =
    malformed.length > 0 || stale.length > 0
      ? "warning"
      : companionSeverity(
          {
            declaresAgents: outcome.stagedAgents === true,
            declaresMcp: outcome.stagedMcpServers ?? false,
            declaresWorkflows: outcome.stagedWorkflows === true,
          },
          probe,
        );
  if (unsupported.length > 0) {
    return {
      status: "partially-installed",
      name: plugin,
      ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
      dependencies,
      ...(outcome.version !== undefined && { version: outcome.version }),
      reasons: [...reasons, ...narrowUnsupportedKinds(unsupported), ...stale],
      severity,
      needsReload: true,
    };
  }

  const cleanFormReasons: readonly ContentReason[] = [...reasons, ...stale];
  return {
    status: "installed",
    name: plugin,
    dependencies,
    ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
    ...(outcome.version !== undefined && { version: outcome.version }),
    ...(cleanFormReasons.length > 0 && { reasons: cleanFormReasons }),
    // D-03/D-06: a realized re-enable re-materializes artifacts -> reloads Pi
    // resources.
    severity,
    needsReload: true,
  };
}

/** Internal: build the plugin row for the outcome (bare mp header -- UAT-04). */
/**
 * The `(failed)` row for an enable that threw.
 *
 * I4: a non-empty `rollbackPartials` capture means the install ledger unwound
 * a partial commit before rethrowing, so the row renders the catalog
 * `rollback partial` reason plus per-phase child rows (MSG-RP-1) and the
 * operator sees which phases needed recovery -- matching the standalone
 * install/uninstall path (`composeInstallFailureMessage`).
 *
 * WR-02 / D-98-03: a rollback-partial failure KEEPS the `rollback partial`
 * reason. The ledger got far enough to commit and unwind, which is a
 * different fact than the pre-ledger stale-gate rejection, so the stale-gate
 * narrowing is consulted only when no partial was captured.
 *
 * T-55-02-02: the cause shows as install shows it, with every absolute path
 * cut to its last segment, such as an author's hooks path or the plugin root
 * in a resolver note.
 */
function enableFailedRow(
  plugin: string,
  outcome: Extract<SetEnabledOutcome, { kind: "enable-failed" }>,
): PluginFailedMessage {
  const partials = outcome.rollbackPartials ?? [];
  // A member's failure is the member's fact, so the root's stale gate is not
  // read from it: the root's row reads `dependency failed` (D-PL3-15).
  const staleGate =
    partials.length > 0 || outcome.failingMember !== undefined
      ? undefined
      : staleGateDropped(outcome.cause);
  const baseReasons =
    partials.length > 0
      ? (["rollback partial"] as const)
      : enableFailureReasons(outcome.cause, outcome.failingMember);
  return {
    status: "failed",
    name: plugin,
    reasons: staleGate ?? baseReasons,
    ...(outcome.recordedVersion !== undefined && { version: outcome.recordedVersion }),
    ...(staleGate !== undefined && { partialHint: true }),
    cause: installDisplayCause(outcome.cause),
    // D-03/D-06: a failed enable -> error, no reload.
    severity: "error",
    needsReload: false,
    ...(partials.length > 0 && {
      rollbackPartial: partials.map((p) => ({
        phase: p.phase,
        ...(p.cause !== undefined && { cause: p.cause }),
      })),
    }),
  };
}

/**
 * The `reasons` member of a realized disable's row: the command that lingers
 * until a reload (WLIF-06), then the workflow file that the disable left in
 * place (D-SI-02 / WISO-04). Omitted when neither holds.
 */
function disabledReasonsMember(outcome: Extract<SetEnabledOutcome, { kind: "fresh" }>): {
  readonly reasons?: readonly ContentReason[];
} {
  const reasons: readonly ContentReason[] = [
    ...(outcome.staleWorkflowCommand === true ? (["stale workflow command"] as const) : []),
    ...(outcome.workflowKept === true ? (["workflow kept"] as const) : []),
  ];
  return reasons.length > 0 ? { reasons } : {};
}

function composeOutcomeRow(args: {
  readonly plugin: string;
  readonly enable: boolean;
  readonly configBasename: string;
  readonly outcome: SetEnabledOutcome;
  /**
   * SEV-01 / D-05: the command run's soft-dep snapshot, the same one the
   * markers are composed from. This composer is pure.
   */
  readonly probe: SoftDepStatus;
}): EnableMsg | DisableMsg {
  const { plugin, enable, configBasename, outcome, probe } = args;
  switch (outcome.kind) {
    case "invalid-config":
      return {
        status: "failed",
        name: plugin,
        reasons: ["invalid manifest"] as const,
        cause: new Error(`Config file "${configBasename}" failed schema validation.`),
        // D-03/D-06: invalid-config abort -> error, no reload.
        severity: "error",
        needsReload: false,
      };
    case "not-recorded":
      // ATTR-08: the plugin row is absent from state.json (never installed, or
      // concurrently uninstalled). The established taxonomy (ATTR-08,
      // reinstall/update precedent) reserves `{not in manifest}` for "plugin
      // absent from a PRESENT manifest" and uses `(skipped) {not installed}`
      // for "plugin not installed". SCOPE-01: when the container sits one scope
      // over, the brace additionally names where it is.
      return {
        status: "skipped",
        name: plugin,
        reasons: absentTargetReasons(outcome.notInstalledAt),
        // D-01: an absent target means nothing was enabled or disabled, so the
        // operation was NOT carried out -> error. Severity is the tri-state
        // axis (info = desired state reached, warning = carried out but short,
        // error = not carried out), and `(skipped)` is the status token, not a
        // severity: `uninstall`, `update`, and `reinstall` stamp the same
        // `["not installed"]` set `error` on their `(failed)` rows. No reload.
        severity: "error",
        needsReload: false,
      };
    case "idempotent": {
      const reason: ContentReason = enable ? "already enabled" : "already disabled";
      return {
        status: "skipped",
        name: plugin,
        reasons: [reason],
        // D-03/D-06: `already enabled`/`already disabled` is benign -> info,
        // no reload.
        severity: "info",
        needsReload: false,
      };
    }

    case "enable-failed":
      return enableFailedRow(plugin, outcome);

    case "disable-failed":
      return {
        status: "failed",
        name: plugin,
        // WLIF-06: the stale-command token joins the failure reason at the tail
        // rather than replacing it. The two state different facts -- why the
        // disable stopped, and what its partial progress left registered -- and
        // a reader needs both. Severity stays `error`: the disable was NOT
        // carried out, which outranks the warning band the token carries alone.
        reasons: [
          ...narrowDisableFailure(outcome.cause),
          ...(outcome.staleWorkflowCommand === true ? (["stale workflow command"] as const) : []),
        ],
        ...(outcome.recordedVersion !== undefined && { version: outcome.recordedVersion }),
        cause: outcome.cause,
        // D-03/D-06: a failed disable -> error, no reload.
        severity: "error",
        needsReload: false,
      };
    case "fresh":
      // UAT-04: the fresh-enable header is the BARE always-marketplace-header
      // form. It carries no `(added)` token -- that header belongs to
      // `marketplace add`. UAT-03: the fresh-disable row carries
      // the closed-set `(disabled)` token -- same glyph + token as the
      // disabled-inventory row, version slot kept -- instead of
      // `(uninstalled)`. RLD-05 / D-07: the reload-hint fires via the
      // per-row `needsReload: true` stamp (RLD-02 OR-reduce), not a cascade
      // kind.
      return enable
        ? freshEnableRow(plugin, outcome, probe)
        : {
            // D-06/RLD-02: a realized fresh disable unstages Pi-visible
            // artifacts, so it stamps needsReload directly -- this is what lets
            // the reload trailer fire via the OR-reduce instead of the
            // kind-based `disable-cascade` straddle. List/info `disabled`
            // inventory rows stamp needsReload:false, so the trailer stays
            // scoped to the realized transition.
            status: "disabled",
            name: plugin,
            ...(outcome.version !== undefined && { version: outcome.version }),
            // WLIF-06: the disable took the envelopes off disk, so the commands
            // they registered stay live until a reload. `PluginDisabledMessage`
            // already admits `reasons`; an unaffected disable keeps the key
            // absent and renders the brace-less row it always rendered.
            ...disabledReasonsMember(outcome),
            // The transition happened, so `info` -- unless a retired command
            // lingers, which is the middle band of the severity model: carried
            // out, but short of the desired state until the reload. A kept
            // workflow does not move the channel: the file belongs to the other
            // scope's record.
            severity: outcome.staleWorkflowCommand === true ? "warning" : "info",
            needsReload: true,
          };
  }
}
