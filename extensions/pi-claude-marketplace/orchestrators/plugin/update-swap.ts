// orchestrators/plugin/update-swap.ts
//
// PUP-1..9 + AS-3 (3-phase) + AS-7 (orphan agent index entries) + WR-04 +
// NFR-2 + NFR-3.
//
// Two exported entrypoints (D-09 corollary):
//  1. updateSinglePlugin: PluginUpdateFn -- cascade-safe; NEVER throws
//  2. updatePlugins(opts) -- direct entrypoint; PUP-1 three forms
//
// Both share the per-plugin 3-phase swap implementation (D-03 HAND-ROLLED,
// NOT runPhases -- the heterogeneous-undo flow D-02 precedent):
//
//  (prepare): sequential bridge prepare* into tmp (skills -> commands
//  -> agents -> mcp -> workflows). Any throw triggers abort of
//  already-prepared handles + structured cleanup-failure descriptors.
//
//  (state-guard swap with old-resource snapshot): inside
//  `withStateGuard` re-read the plugin record, ST-9 stale-version check,
//  overwrite resources + version + updatedAt in-memory. Throw on ST-9
//  mismatch; guard does NOT save (ST-7).
//
//  Phase 3a (physical replace, aggregate failures, continue across bridges):
//  call each bridge's commitPrepared* in skills -> commands -> agents -> mcp
//  -> workflows order. D-03 specifies CONTINUE across bridge failures (not
//  fail-fast) so the partial-replace state is fully observed. Failures
//  aggregate into Phase3Failure[].
//
//  Phase 3b (compose recovery hint or success): if any failures, wrap in
//  PluginUpdatePhase3Error with RECOVERY_PLUGIN_REINSTALL_PREFIX hint.
//  Else: success outcome carries WR-04 stagedAgentNames/stagedMcpServerNames.
//
// D-141-03 / D-PL1-10: the five bridges' tagged staging warnings ride the
// `updated` outcome's `stagingWarnings`, both halves, in bridge order, in
// direct and cascade mode alike. Readers split the halves through
// `partitionStagingWarnings`, the classifier install uses (D-PL1-03). The
// direct path and reinstall render the discovery half AFTER the cascade,
// since the runner that produces a warning finishes long before the row it
// qualifies exists. The cascades render both halves (D-PL1-25).
//
// PUP-9 routing:
//  updateSinglePlugin -- cascade path -- catches into partition='failed'
//  updatePlugins -- direct path -- surfaces phase-2-or-earlier throws via
//  a single notify(ctx, run, NotificationMessage) per
//  orchestration arm (cause threaded structurally on a
//  PluginFailedMessage; renderer composes the 4-space
//  cause-chain trailer).
//
// Success and failure notifications are a single
//  notify(opts.ctx, opts.run, { marketplaces: [{..., plugins: [...] }] })
// call per orchestration arm. notify() owns severity, the reload-hint
// trailer, and the cause-chain. The post-success completion-cache-refresh
// warning inside dropPluginCompletionCache is NOT surfaced: the underlying
// dropMarketplaceCache call still runs (correctness preserved), only the
// standalone-mode user-visible warning surface is absent.
//
// D-v1.0-01-11 import boundaries: orchestrators/plugin/ may import named exports
// from orchestrators/marketplace/shared.ts (GitOps, DEFAULT_GIT_OPS,
// resolveScopeFromState). MUST NOT import from
// orchestrators/marketplace/{add,remove,list,update,autoupdate}.ts.

import {
  abortPreparedAgents,
  assertAgentCommitTargets,
  assertAgentTargetsFree,
  commitPreparedAgents,
  prepareStagePluginAgents,
} from "../../bridges/agents/index.ts";
import {
  abortPreparedCommands,
  commitPreparedCommands,
  prepareStageCommands,
} from "../../bridges/commands/index.ts";
import { removeHookConfig, writeHookConfig } from "../../bridges/hooks/index.ts";
import {
  abortPreparedMcp,
  commitPreparedMcp,
  memoryServerKeys,
  prepareStageMcpServers,
} from "../../bridges/mcp/index.ts";
import {
  abortPreparedSkills,
  commitPreparedSkills,
  prepareStageSkills,
} from "../../bridges/skills/index.ts";
import {
  abortPreparedWorkflows,
  commitPreparedWorkflows,
  prepareStageWorkflows,
  unownedWorkflowNames,
} from "../../bridges/workflows/index.ts";
import {
  refusedListedSkillPathMessages,
  shadowedFolderDiscoveryWarnings,
} from "../../domain/component-paths.ts";
import { needsPiSubagents } from "../../domain/components/hooks/pi-subagents-need.ts";
import { hasCommandHook, projectHookSummaryEntries } from "../../domain/components/hooks.ts";
import {
  UPDATE_IN_PROGRESS_NOTE,
  type ActiveMcpImplementation,
} from "../../domain/mcp-implementation.ts";
import { componentPrefix } from "../../domain/name.ts";
import { resolutionFor } from "../../domain/plugin-resolver.ts";
import { asAbsolutePluginRoot } from "../../domain/plugin-root.ts";
import {
  declaredOptions,
  ownedOptions,
  resolveOptions,
  type ResolvedOptions,
} from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import {
  type PluginInstallRecord,
  mcpServerConfigsOf,
  replaceCompatibility,
  replaceUserConfig,
  userConfigFieldsOf,
} from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { WorkflowTargetOccupiedError } from "../../shared/errors-bridges.ts";
import {
  CleanupContextError,
  errorMessage,
  errorWithCleanupFailures,
  PluginUpdateConcurrencyError,
  PluginUpdatePhase3Error,
  WorkflowPlacementRefusedError,
  type CleanupArtifact,
  type CleanupFailure,
  type CleanupLifecycle,
  type Phase3Failure,
} from "../../shared/errors.ts";
import { createRemovalOps, type RemovalOps } from "../../shared/fs-utils.ts";
import { RECOVERY_PLUGIN_REINSTALL_PREFIX } from "../../shared/markers.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import { ownValue } from "../../shared/own-key.ts";
import { discoveryWarning } from "../../shared/staging-warnings.ts";
import {
  withStateGuard,
  type LockedStateTransactionDeps,
} from "../../transaction/with-state-guard.ts";
import { recordedServersSourceFor } from "../mcp/recorded-servers.ts";
import {
  assertSoleWorkflowClaimant,
  assertWorkflowFolderFree,
  workflowHolderOf,
} from "../workflow-claims.ts";

import { discoverGeneratedNames } from "./discover-names.ts";
import { hookNameFacts } from "./hook-names.ts";
import { readRecordMcpVerdict } from "./mcp-verdict-read.ts";
import { degradeBaselineOf, mcpDependencyOf, newlyDroppedKinds } from "./mcp-verdict.ts";
import {
  assertNoCrossPluginConflicts,
  componentNamesMove,
  logHookMatcherMismatches,
  logHookTypeMismatches,
  removePluginRecord,
  retiresWorkflowCommand,
  savedHookOptions,
  stagedHooksPath,
} from "./shared.ts";
import { replaceSnapshot, retireSnapshot } from "./update-preflight.ts";

import type { PreparedAgentsStaging } from "../../bridges/agents/index.ts";
import type { PreparedCommandsStaging } from "../../bridges/commands/index.ts";
import type { PreparedMcpStaging } from "../../bridges/mcp/index.ts";
import type { PreparedSkillsStaging } from "../../bridges/skills/index.ts";
import type { PreparedWorkflowsStaging } from "../../bridges/workflows/index.ts";
import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { MaterializablePlugin } from "../../domain/resolver-types.ts";
import type { InstalledReferenceNames } from "../../domain/skill-tokens.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { workflowDirsRelation } from "../../persistence/workflow-dirs.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { HookSummaryEntry } from "../../shared/concerns/hooks.ts";
import type { WorkflowHolder } from "../../shared/errors-bridges.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { DegradeKind } from "../../shared/notify-reasons.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  PluginUpdateFailedOutcome,
  PluginUpdateOutcome,
  RevisionMove,
  DependencyStagingDiagnostic,
  UpdateDependencyRow,
} from "../types.ts";
import type { otherScopeWorkflowClaims } from "../workflow-claims.ts";
import type { RecordDegradeBaselineReader } from "./mcp-verdict.ts";
import type { UpdateHooksRouting } from "./update-cascade.ts";
import type {
  MaterializationPolicy,
  PreparedPluginUpdate,
  PreparePluginUpdateOptions,
  UpdateCloneCacheSeam,
} from "./update-preflight.ts";

/**
 * UPD-DEP-D1: what settling the dependency closure of an update's new version
 * produced. `settled` carries a row for each dependency it installed, enabled
 * or moved; `refused` carries the row of the dependency that cannot be met,
 * after the rows of any change the settle made before a step failed.
 *
 * D-PL1-16: both arms carry the MCP config notices of the dependencies the
 * settle installed, omitted when there are none (NREG-01).
 */
export type UpdateDependencySettlement =
  | {
      readonly kind: "settled";
      readonly rows: readonly UpdateDependencyRow[];
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
      readonly stagingDiagnostics?: readonly DependencyStagingDiagnostic[];
    }
  | {
      readonly kind: "refused";
      readonly rows: readonly UpdateDependencyRow[];
      readonly cause: Error;
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
      readonly stagingDiagnostics?: readonly DependencyStagingDiagnostic[];
    };

/**
 * UPD-DEP-D1: settles the closure of `prepared`, the version `args` moves its
 * plugin to, so the closure read is the candidate's and not the catalog head's.
 */
export type UpdateDependencySettler = (
  args: ThreePhaseArgs,
  prepared: PreparedPluginUpdate,
) => Promise<UpdateDependencySettlement>;

/**
 * UPD-DEP-D1: the settler an update operation is bound to, before the
 * notification context of the command that runs it is known. Install's flow
 * owns the cascade it runs (`createUpdateDependencyResolver`).
 */
export type UpdateDependencyResolver = (
  args: ThreePhaseArgs,
  prepared: PreparedPluginUpdate,
  notification: { readonly ctx: NotificationContext; readonly run: NotificationRun },
) => Promise<UpdateDependencySettlement>;

/** Common collaborators and identity for one prepared plugin replacement. */
export interface ThreePhaseArgsBase {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly cwd: string;
  readonly locations: ScopedLocations;
  readonly hooksRouting: UpdateHooksRouting;
  readonly completionCache: CompletionCache;
  /** D-08-06: the environment the update stages MCP servers with. */
  readonly env: ClaudeEnv;
  readonly local?: boolean;
  readonly partial?: boolean;
  /** PBL-07: the offer that the user agreed to (`PreparePluginUpdateOptions`). */
  readonly shownOffer?: NonNullable<PreparePluginUpdateOptions["shownOffer"]>;
  /**
   * D-P3-11 / D-P3-12: the MCP implementation of the calling run. The
   * preflight asks for `--partial` against its view, and the outcome reports
   * the kinds it drops. It is required, so no builder leaves it out.
   */
  readonly mcpImplementation: ActiveMcpImplementation;
  /** D-MB-06 / D-P3-13: a cascade's baseline reader (`PreparePluginUpdateOptions`). */
  readonly readRecordDegradeBaseline?: RecordDegradeBaselineReader;
  readonly cloneCacheSeam?: UpdateCloneCacheSeam;
  readonly cloneCandidates?: Set<string>;
  /** D-SG-19: the command's GitHub transport context (`PreparePluginUpdateOptions`). */
  readonly transportContext?: NonNullable<PreparePluginUpdateOptions["transportContext"]>;
  /**
   * D-10-18: the run-scoped tag memos, one per repository URL and one per
   * marketplace root, threaded into every target's preflight so one bulk run
   * or cascade lists a shared repository's or clone's tags once. Typed off
   * `PreparePluginUpdateOptions`'s own fields rather than importing
   * `platform/git.ts`'s `RemoteTag` directly -- this file is one of the
   * network-free-gated owners, and a type-only import from `platform/git`
   * still names the surface the gate greps for.
   */
  readonly constraintTagMemo?: NonNullable<PreparePluginUpdateOptions["constraintTagMemo"]>;
  readonly constraintMarketplaceTagMemo?: NonNullable<
    PreparePluginUpdateOptions["constraintMarketplaceTagMemo"]
  >;
  readonly cleanupClones: (locations: ScopedLocations) => Promise<unknown>;
  /**
   * UPR-03: receives the revisions of the derived candidate, reported once
   * before the swap starts and never for a verdict the preflight returns, so
   * a caller can name the move on a failure the swap throws without wrapping
   * the error. Production callers that render failures set it.
   */
  readonly onCandidate?: (move: RevisionMove) => void;
  /** UPR-03: the installed version, reported before any candidate; see `onCandidate`. */
  readonly onRecord?: NonNullable<PreparePluginUpdateOptions["onRecord"]>;
  /**
   * D-PL1-14: receives the tagged staging warnings of the handles prepared so
   * far, when there are any, so a caller can report them on a failure the
   * swap throws. The swap reports from a failed prepare, or once after a full
   * prepare and before the intent mark.
   */
  readonly onStagingWarnings?: (warnings: readonly StagingWarning[]) => void;
  /** UPD-DEP-D1: the plugins a dependency move is made for (`PreparePluginUpdateOptions`). */
  readonly requesters?: NonNullable<PreparePluginUpdateOptions["requesters"]>;
  /** UPD-DEP-D1: the version the dependency plan chose (`PreparePluginUpdateOptions`). */
  readonly expectVersion?: string;
  /** WR-1: the versions the dependency plan ruled out (`PreparePluginUpdateOptions`). */
  readonly excludedVersions?: PreparePluginUpdateOptions["excludedVersions"];
  /**
   * UPD-DEP-D1: settles the dependency closure of the version the update
   * moves to before the swap, under a policy that resolves it. Absent, the
   * update moves the plugin alone.
   */
  readonly settleDependencies?: UpdateDependencySettler;
  /**
   * State I/O for the intent-mark and finalize guards (and the disabled-pin
   * refresh in preflight). Production callers omit it and get the real state
   * I/O; tests observe or reshape a save deterministically through it.
   */
  readonly stateTransaction?: LockedStateTransactionDeps;
  /** D-SI-02: how the two saved workflow folders relate. Production omits it; tests answer for it. */
  readonly relateWorkflowDirs?: typeof workflowDirsRelation;
  /**
   * D-SI-02: reads the workflow names the other scope claims, as on
   * `InstallLedgerOptions`. The rebuild of a reset passes reset's own reader.
   */
  readonly readWorkflowClaims?: typeof otherScopeWorkflowClaims;
}

/** Direct update replacement owns user notification context. */
export interface DirectThreePhaseArgs extends ThreePhaseArgsBase {
  readonly cascade: false;
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cardinality: "single" | "plural";
  /**
   * Reports a phase-3 failure: the aggregate error, its row reason, and the
   * failures that left a bridge partly replaced, none when the workflows commit
   * refused a taken name and restored what it had moved (D-SI-02).
   */
  readonly notifyPhaseFailure: (
    error: Error,
    reason: ContentReason,
    failures: readonly UpdatePhase3Failure[],
  ) => void;
}

/** Cascade replacement returns its outcome to the marketplace flow. */
export interface CascadeThreePhaseArgs extends ThreePhaseArgsBase {
  readonly cascade: true;
  readonly ctx?: never;
  readonly run?: never;
}

/** Complete mode-specific replacement contract. */
export type ThreePhaseArgs = DirectThreePhaseArgs | CascadeThreePhaseArgs;

interface PrepHandles {
  skills: PreparedSkillsStaging;
  commands: PreparedCommandsStaging;
  agents: PreparedAgentsStaging;
  mcp: PreparedMcpStaging;
  /**
   * WLIF-02: the sixth bridge. Last in prepare order, so first to unwind --
   * see `abortHandles`.
   */
  workflows: PreparedWorkflowsStaging;
}

/** A phase-3 commit failure that keeps the error behind it. */
export interface UpdatePhase3Failure extends Phase3Failure {
  readonly cause: Error;
}

/** Every update outcome except a failed one. */
export type NonFailedUpdateOutcome = Exclude<PluginUpdateOutcome, PluginUpdateFailedOutcome>;

/**
 * A failed update outcome the caller can render directly -- one that carries its
 * own reasons and none of the phase-3 rollback payload. It may name the
 * installed version and the error behind it (the preflight's candidate
 * failures, SRC-01 / UPR-03), never a move.
 *
 * Stated as an intersection rather than as an interface extending an `Omit` of
 * the same keys. Both admit exactly the same values, because every one of
 * those slots is optional on the source; the intersection additionally keeps
 * each absence marker beside the slot it closes, so what the marker narrows is
 * readable from the declaration itself.
 */
export type DirectRenderableFailedOutcome = PluginUpdateFailedOutcome & {
  readonly reasons: readonly ContentReason[];
  readonly fromCommit?: never;
  readonly phaseFailures?: never;
  readonly toCommit?: never;
  readonly toVersion?: never;
};

/** The failed outcome of a phase-3 replace: it carries the per-bridge failures. */
export interface UpdatePhase3FailedOutcome extends Omit<
  PluginUpdateFailedOutcome,
  "cause" | "fromVersion" | "phaseFailures" | "reasons"
> {
  readonly fromVersion: string;
  readonly reasons: readonly ContentReason[];
  readonly phaseFailures: NonNullable<PluginUpdateFailedOutcome["phaseFailures"]>;
  /** D-SI-02: only for a taken workflow name, which a cascade row must name with its holder. */
  readonly cause?: PluginUpdatePhase3Error;
}

/** An outcome the direct path can render without the phase-3 rollback payload. */
export type DirectRenderableOutcome = NonFailedUpdateOutcome | DirectRenderableFailedOutcome;
/** What one plugin's update run returns. */
export type UpdateRunOutcome = DirectRenderableOutcome | UpdatePhase3FailedOutcome;
type NonEmptyUpdatePhase3Failures = readonly [UpdatePhase3Failure, ...UpdatePhase3Failure[]];

type PluginPreflight = PreparedPluginUpdate;

/** The record of the plugin's marketplace in the state that the preflight read. */
function marketplaceRecordOf(
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
): ExtensionState["marketplaces"][string] {
  const marketplace = ownValue(preflight.state.marketplaces, args.marketplace);
  if (marketplace === undefined) {
    throw new PluginUpdateConcurrencyError("marketplace-removed", args.plugin, args.marketplace);
  }

  return marketplace;
}

/**
 * Prepare all five bridges into tmp, in skills -> commands -> agents -> mcp ->
 * workflows order; any throw aborts the handles already prepared and appends
 * their cleanup-leak descriptors.
 *
 * D-141-03 / D-PL1-02: each returned handle carries a tagged
 * `result.warnings` array. A throw here reports the warnings of the handles
 * prepared so far through `reportStagingWarnings` before it rethrows
 * (D-PL1-14); on success the caller reports the full set (D-PL1-24).
 */
async function prepareUpdateHandles(
  ops: RemovalOps,
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  agentsDirs: readonly string[],
  referenceNames: InstalledReferenceNames,
): Promise<PrepHandles> {
  const { plugin, marketplace, cwd, locations } = args;
  const { installable, record } = preflight;
  const pluginDataDir = await locations.pluginDataDir(marketplace, plugin);
  // Skills and commands keep their option references, and each start fills them.
  // The agents and the MCP stage get the values that the user has saved at this
  // moment (D-PO2-01, D-PO1-05).
  const saved = await readSavedOptions(locationsFor("user", cwd));
  const owner = optionOwnerOf(plugin, marketplaceRecordOf(args, preflight));
  const options = declaredOptions(resolveOptions(installable.declaredUserConfig, saved.of(owner)));
  const handles: Partial<PrepHandles> = {};

  try {
    handles.skills = await prepareStageSkills(ops, {
      locations,
      pluginName: plugin,
      pluginRoot: installable.pluginRoot,
      pluginDataDir,
      resolved: installable,
      referenceNames,
      previousSkillNames: record.resources.skills,
      knownWorkflowNames: referenceNames.workflows,
      // SUB-02: project-scope ${CLAUDE_PROJECT_DIR} resolves to the install cwd.
      cwd,
    });
    handles.commands = await prepareStageCommands(ops, {
      locations,
      pluginName: plugin,
      pluginRoot: installable.pluginRoot,
      pluginDataDir,
      resolved: installable,
      referenceNames,
      previousCommandNames: record.resources.prompts,
      // A workflow keeps a name it shares with a command of its plugin.
      workflowNames: referenceNames.workflows,
      // SUB-02: project-scope ${CLAUDE_PROJECT_DIR} resolves to the install cwd.
      cwd,
    });
    handles.agents = await prepareUpdateAgents(ops, args, preflight, {
      pluginDataDir,
      agentsDirs,
      referenceNames,
      skills: handles.skills,
      options,
    });
    handles.mcp = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: marketplace,
      pluginName: plugin,
      prefix: componentPrefix(plugin, installable),
      previousPrefix: componentPrefix(plugin, record),
      servers: installable.mcpServers,
      pluginRoot: installable.pluginRoot,
      pluginData: pluginDataDir,
      sourcePath: `${installable.pluginRoot}#mcpServers`,
      description: installable.description,
      env: args.env,
      // D-PG10-21: a server that names an option with no usable value in the new
      // version is held back.
      options: ownedOptions(options, owner),
    });
    handles.workflows = await prepareStageWorkflows({
      locations,
      pluginName: plugin,
      resolved: installable,
      // WR-01: the RECORDED inventory, never a re-discovery of the pre-update
      // tree. Workflow envelopes are the only artifacts this extension writes
      // outside every scope root, so the install record is the one thing that
      // can name them -- and supplying that list is what makes the bridge's
      // displace-and-restore path and its WR-06 ownership pre-check reachable
      // at all.
      previousWorkflowNames: record.resources.workflows,
    });
  } catch (err) {
    reportStagingWarnings(args, handles);
    throw errorWithCleanupFailures(err, await abortPartialHandles(ops, handles, "prepare"));
  }

  return handles as PrepHandles;
}

/** What the agents staging of an update reads from the handles prepared before it. */
interface UpdateAgentsInputs {
  readonly pluginDataDir: string;
  readonly agentsDirs: readonly string[];
  readonly referenceNames: InstalledReferenceNames;
  readonly skills: PreparedSkillsStaging;
  /** D-PO2-05: the new version's options with the saved values, for the agents' text. */
  readonly options: ResolvedOptions | undefined;
}

/**
 * The agents staging of an update: the new revision's agents, granted the MCP
 * tools of the servers it writes in the form of the active implementation,
 * with both forms recorded on each agent's index row (MGRT-01).
 */
async function prepareUpdateAgents(
  ops: RemovalOps,
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  inputs: UpdateAgentsInputs,
): Promise<PreparedAgentsStaging> {
  const { installable } = preflight;
  return prepareStagePluginAgents(ops, {
    locations: args.locations,
    marketplaceName: args.marketplace,
    pluginName: args.plugin,
    prefix: componentPrefix(args.plugin, installable),
    pluginRoot: installable.pluginRoot,
    pluginDataDir: inputs.pluginDataDir,
    agentsDirs: inputs.agentsDirs,
    boundary: installable.boundary,
    knownSkills: inputs.skills.result.recorded.map((record) => record.generatedName),
    skillSources: inputs.skills.result.recorded,
    referenceNames: inputs.referenceNames,
    mcpGrantForms: {
      // MGRT-01 / D-MB-03: the grant form of the implementation the arguments
      // name, which every producer sets from its own run, so a direct update,
      // a reinstall, a dependency move, the autoupdate cascade, and `apply`'s
      // convergence each stage the form of the run that carries them.
      // ANAME-02: each form maps the declared servers its implementation runs.
      active: args.mcpImplementation,
      declaredMcpServers: installable.declaredMcpServers,
      // D-PO5-04: the servers that this update writes no entry for.
      memoryServers: memoryServerKeys({
        pluginName: componentPrefix(args.plugin, installable),
        servers: Object.entries(installable.mcpServers),
        options: inputs.options,
        env: args.env,
      }),
    },
    // SUB-02: project-scope ${CLAUDE_PROJECT_DIR} resolves to the install cwd.
    cwd: args.cwd,
    options: inputs.options,
  });
}

/**
 * D-PL1-14 / D-PL1-24: hand the prepared handles' warnings to the caller's
 * holder; a holder hears nothing when there are none (NREG-01).
 */
function reportStagingWarnings(args: ThreePhaseArgsBase, handles: Partial<PrepHandles>): void {
  const warnings = collectUpdateWarnings(handles);
  if (warnings.length > 0) {
    args.onStagingWarnings?.(warnings);
  }
}

/**
 * D-PL1-10: the five bridges' tagged staging warnings for the `updated`
 * outcome, both halves, in bridge order (skills, commands, agents, mcp,
 * workflows). No mode seam: each reader takes the half it renders.
 *
 * D-PL1-14: it also reads a partial set, the handles a failed prepare had
 * already prepared.
 *
 * Its own function rather than a few lines inside the finalize window:
 * `prepareUpdateHandles` and that window already sit near the fallow
 * `maxCognitive: 15` ceiling.
 */
function collectUpdateWarnings(handles: Partial<PrepHandles>): readonly StagingWarning[] {
  const ordered = [
    handles.skills,
    handles.commands,
    handles.agents,
    handles.mcp,
    handles.workflows,
  ];
  return Object.freeze(ordered.flatMap((handle) => handle?.result.warnings ?? []));
}

async function abortPartialHandles(
  ops: RemovalOps,
  handles: Partial<PrepHandles>,
  phase: Extract<CleanupLifecycle, "prepare">,
): Promise<readonly CleanupFailure[]> {
  const failures: CleanupFailure[] = [];
  if (handles.agents !== undefined) {
    appendCleanupFailure(
      failures,
      phase,
      "agents",
      agentsCleanupPath(handles.agents),
      await abortPreparedAgents(ops, handles.agents),
    );
  }

  if (handles.commands !== undefined) {
    appendCleanupFailure(
      failures,
      phase,
      "commands",
      commandsCleanupPath(handles.commands),
      await abortPreparedCommands(ops, handles.commands),
    );
  }

  if (handles.skills !== undefined) {
    appendCleanupFailure(
      failures,
      phase,
      "skills",
      skillsCleanupPath(handles.skills),
      await abortPreparedSkills(ops, handles.skills),
    );
  }

  return Object.freeze(failures);
}

async function abortHandles(
  ops: RemovalOps,
  handles: PrepHandles,
): Promise<readonly CleanupFailure[]> {
  const failures: CleanupFailure[] = [];
  // WLIF-02: unwind in the REVERSE of the prepare order -- workflows, mcp,
  // agents, commands, skills.
  appendCleanupFailure(
    failures,
    "abort",
    "workflows",
    workflowsCleanupPath(handles.workflows),
    await abortPreparedWorkflows(handles.workflows),
  );
  abortPreparedMcp(handles.mcp);
  appendCleanupFailure(
    failures,
    "abort",
    "agents",
    agentsCleanupPath(handles.agents),
    await abortPreparedAgents(ops, handles.agents),
  );
  appendCleanupFailure(
    failures,
    "abort",
    "commands",
    commandsCleanupPath(handles.commands),
    await abortPreparedCommands(ops, handles.commands),
  );
  appendCleanupFailure(
    failures,
    "abort",
    "skills",
    skillsCleanupPath(handles.skills),
    await abortPreparedSkills(ops, handles.skills),
  );
  return Object.freeze(failures);
}

function skillsCleanupPath(handle: PreparedSkillsStaging): string {
  return handle.kind === "staged" ? handle.stagingRoot : "skills staging";
}

function commandsCleanupPath(handle: PreparedCommandsStaging): string {
  return handle.kind === "staged" ? handle.stagingRoot : "commands staging";
}

function agentsCleanupPath(handle: PreparedAgentsStaging): string {
  return handle.kind === "staged" ? handle.stagingDir : "agents staging";
}

function workflowsCleanupPath(handle: PreparedWorkflowsStaging): string {
  return handle.kind === "staged" ? handle.stagingRoot : "workflows staging";
}

function appendCleanupFailure(
  failures: CleanupFailure[],
  phase: CleanupLifecycle,
  artifact: CleanupArtifact,
  cleanupPath: string,
  diagnostic: string | undefined,
): void {
  if (diagnostic === undefined) {
    return;
  }

  failures.push(
    Object.freeze({
      phase,
      artifact,
      path: cleanupPath,
      cause: new Error(diagnostic),
    }),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TR-04: intent-mark + finalize helpers.
//
// Module-level constants:
//  - UPDATE_IN_PROGRESS_NOTE: the load-bearing marker text written into
//    `compatibility.notes` during the intent-mark window. A static string
//    keeps the cross-process contract simple to grep + assert; a future GC
//    sweeper can use `sRecord.updatedAt` (already in the schema) for
//    staleness.
//  - PHASE3_FAILURE_PHASES + Phase3Phase: closed-set tuple for the per-bridge
//    finalize gating. `Phase3Failure.phase` is already declared as the closed
//    union `"skills" | "commands" | "agents" | "hooks" | "mcp" | "workflows"`
//    in shared/errors.ts, so the tuple here is a runtime mirror of the type for
//    explicit Set<Phase3Phase> construction inside `finalizeUpdateRecord`.
//
//    WLIF-02: the `workflows` member is produced by `commitUpdateWorkflows`
//    and read by `applyPerBridgeResources`, which narrows
//    `resources.workflows` on the commit's own verdict rather than on this
//    set (WR-01) -- the set gates the FIVE other bridges' inventories.
//
// The intent-mark marker is internal-only: shared/notification-grammar.ts and
// shared/notification-summary.ts do not read `compatibility.notes`; the only
// extension consumer is reinstall.ts
// (record copy, not rendering), so no notify-rendering test is at risk.
// ─────────────────────────────────────────────────────────────────────────────

// D-63-01: hooks slot lands between agents and mcp -- mirrors install-outcome.ts
// runPhases literal-array order.
const PHASE3_FAILURE_PHASES = [
  "skills",
  "commands",
  "agents",
  "hooks",
  "mcp",
  "workflows",
] as const;
type Phase3Phase = (typeof PHASE3_FAILURE_PHASES)[number];

// D-PL7-08: the stamp is strictly later than the one it replaces, even within
// one millisecond, so a rival run that read the replaced stamp fails ST-9. A
// stamp that does not parse, or that is the largest time a Date holds, is
// replaced by the current time, which still differs from it.
function nextUpdateStamp(previous: string): string {
  const now = Date.now();
  const later = new Date(Math.max(now, Date.parse(previous) + 1));
  return (Number.isNaN(later.getTime()) ? new Date(now) : later).toISOString();
}

/**
 * TR-04: pre-commit intent-mark.
 *
 * Runs INSIDE a `withStateGuard` BEFORE phase-3a commits begin. Re-reads
 * the per-marketplace per-plugin state record, performs the ST-9
 * stale-version check, and writes the intent-mark
 * `compatibility = { installable: false,
 * notes: [UPDATE_IN_PROGRESS_NOTE], supported: <carry-forward>,
 * unsupported: <carry-forward> }`.
 *
 * Cross-process contract: a SECOND process observing
 * `installable: false` + `notes: [UPDATE_IN_PROGRESS_NOTE]` MUST treat
 * this plugin as in-flight; the next `update` call from any process is
 * the recovery path. ST-9 lives here; `finalizeUpdateRecord` does NOT
 * re-check ST-9: a finalize-time ST-9 check would over-fire on the
 * legitimate same-process intent-mark -> commits -> finalize sequence
 * because intent-mark does not bump the version.
 *
 * `compatibility.supported` and `compatibility.unsupported` carry forward
 * UNCHANGED from the pre-update sRecord. They are the
 * truthful current view during the intent-mark window; `finalizeUpdateRecord`
 * rewrites them on the all-success branch.
 *
 * No mutation to `sRecord.version` or `sRecord.resolvedSource` -- those are
 * the finalize step's responsibility. `sRecord.updatedAt` is restamped here,
 * strictly later than the stamp it replaces, so the ST-9 check sees an
 * overlapping run even when the version and the sha stay the same, and
 * `sRecord.resources.workflows` is widened, as CR-02 below says.
 *
 * D-SI-02: first of all, under the lock, it repeats the `assertWorkflowFolderFree`
 * check of `assertNamesFree` for `workflows`, the candidate's names, because the
 * folders can become one while the swap prepares. WISO-04: before it changes the
 * record, it also repeats the `assertOwnWorkflowsFree` check, over the record
 * the guard holds, because the other scope can claim a name meanwhile. A refusal
 * here leaves the record as it was.
 */
async function markUpdateInProgress(
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  handles: PrepHandles,
  workflows: readonly string[],
): Promise<void> {
  const { plugin, marketplace, locations } = args;
  const { fromVersion } = preflight;
  await withStateGuard(
    locations,
    async (s) => {
      await assertCandidateWorkflowFolderFree(args, workflows);

      const sMp = ownValue(s.marketplaces, marketplace);
      if (sMp === undefined) {
        throw new PluginUpdateConcurrencyError("marketplace-removed", plugin, marketplace);
      }

      const sRecord = ownValue(sMp.plugins, plugin);
      if (sRecord === undefined) {
        throw new PluginUpdateConcurrencyError("plugin-uninstalled", plugin, marketplace);
      }

      // ST-9: stale-version check. Two git revisions can share a declared
      // version on reinstall (D-16-09, D-CPL5-12), so check the commit too.
      // A same-revision run (every reinstall, D-18-04) moves neither, so the
      // write stamp must not have moved too: the stamp below is what a second
      // process that read the record before this mark then fails on.
      if (
        sRecord.version !== fromVersion ||
        sRecord.resolvedSha !== preflight.record.resolvedSha ||
        sRecord.snapshot?.key !== preflight.record.snapshot?.key ||
        sRecord.updatedAt !== preflight.record.updatedAt
      ) {
        throw new PluginUpdateConcurrencyError("plugin-updated", plugin, marketplace, {
          expectedVersion: fromVersion,
          actualVersion: sRecord.version,
        });
      }

      await assertOwnWorkflowsFree(args, sRecord);

      sRecord.updatedAt = nextUpdateStamp(sRecord.updatedAt);

      // MREC-01 / D-P3-02: the intent mark changes only the notes of the
      // verdict it carries forward, and the record keeps its neutral basis.
      replaceCompatibility(sRecord, {
        installable: false,
        notes: [UPDATE_IN_PROGRESS_NOTE],
        // Carry forward from EXISTING sRecord, NOT from
        // preflight.installable -- the pre-update arrays are the truthful
        // view during the intent-mark window.
        supported: [...sRecord.compatibility.supported],
        unsupported: [...sRecord.compatibility.unsupported],
      });

      // CR-02: `resources.workflows` is the ONE inventory this window widens, to
      // the union of the names already recorded and the names about to be
      // committed. Every other inventory names artifacts under a scope root,
      // where a later sweep can still find one the record forgot; workflow
      // envelopes live outside every scope root, so this array is the only thing
      // that can name them at all.
      //
      // Over-naming is the safe direction FOR A NAME THIS PLUGIN OWNS, and that
      // is why the union is written BEFORE the commit rather than after it:
      // removal and re-staging are both ENOENT-tolerant (NFR-3), so an owned name
      // that never landed costs a no-op, while a name that landed unrecorded
      // costs the file -- permanently.
      //
      // CR-01: it is NOT the safe direction for a name whose target already holds
      // content this plugin does not own. The record is the sole ownership claim
      // on an envelope: `unstagePluginWorkflows` unlinks by recorded name with no
      // content check, and `displacePreviousTargets` moves every recorded name
      // aside BEFORE `assertTargetsUnoccupied` runs, so a recorded name is never
      // ownership-checked again. `assertNewWorkflowNamesFree` refuses such a name
      // before this mark. A target occupied after that check is still refused by
      // the commit, and the failure exit then drops its name; only a crash
      // between this write and finalize leaves it recorded.
      sRecord.resources.workflows = [
        ...new Set([...sRecord.resources.workflows, ...handles.workflows.result.stagedNames]),
      ];
    },
    args.stateTransaction,
  );
}

/** The persisted per-plugin install record the finalize window mutates. */
type PluginStateRecord = PluginPreflight["record"];

/** The facts that each of the two bridges with hooks owns in the record. */
const HOOK_FACTS = {
  hooks: ["agentHook", "mcpToolHook"],
  skills: ["skillAgentHook", "skillMcpToolHook"],
} as const;

function addHookFacts(
  record: PluginStateRecord,
  bridge: keyof typeof HOOK_FACTS,
  installable: MaterializablePlugin,
): void {
  for (const fact of HOOK_FACTS[bridge]) {
    if (installable[fact] === true) {
      record[fact] = true;
    }
  }
}

/** A successful bridge replaces only its own facts, including on removal. */
function replaceHookFacts(
  record: PluginStateRecord,
  bridge: keyof typeof HOOK_FACTS,
  installable: MaterializablePlugin,
  stagedCount: number,
): void {
  if (bridge === "hooks") {
    delete record.agentHook;
    delete record.mcpToolHook;
    if (installable.hooksValue === undefined) {
      delete record.commandHook;
    } else {
      record.commandHook = hasCommandHook(installable.hooksValue);
    }
  } else {
    delete record.skillAgentHook;
    delete record.skillMcpToolHook;
  }

  if (stagedCount > 0) {
    addHookFacts(record, bridge, installable);
  }
}

/** D-RG6-07: how many staged skills and commands of the new staging fork. */
function stagedForkCount(handles: Pick<PrepHandles, "skills" | "commands">): number {
  return (handles.skills.result.forkCount ?? 0) + (handles.commands.result.forkCount ?? 0);
}

/**
 * SC#2 per-bridge orthogonality: each successful bridge writes its new
 * generated names INDEPENDENTLY of every other bridge's outcome, so one
 * failed slot never rolls back a sibling's inventory. The commands ->
 * prompts asymmetry is per TR-03.
 *
 * LIFE-01 / WR-03: the hooks slug is gated the same way, on the hooks
 * commit's own verdict: `hookEntries` is undefined exactly when that commit
 * threw, which is also the one place a hooks failure is recorded. On hooks
 * success the slug follows version B's declaration (present when
 * `hooksValue !== undefined`, empty when version B dropped hooks); on
 * hooks failure neither the slug nor the description moves, because the
 * truthful view is "we did not complete the swap".
 *
 * D-100-01 / ENBL-10: the record's hook description moves with the slug,
 * under the same guard and in the same direction, so the record never names
 * hooks the current version no longer declares, and an empty list records a
 * version B that declares none (GEN-05).
 */
function applyPerBridgeResources(
  sRecord: PluginStateRecord,
  args: {
    readonly plugin: string;
    readonly handles: PrepHandles;
    readonly failedPhases: ReadonlySet<Phase3Phase>;
    readonly installable: MaterializablePlugin;
    /** The hooks commit's entries, or undefined when that commit threw. */
    readonly hookEntries: readonly HookSummaryEntry[] | undefined;
    /**
     * CR-03: the PRE-update inventory, read off `preflight.record`. The record
     * this function mutates was already widened to the intent-mark union, so it
     * cannot supply this.
     */
    readonly previousWorkflowNames: readonly string[];
    /** CR-03 / WR-01: what the workflows commit reported. */
    readonly workflows: WorkflowsCommitReport;
  },
): void {
  const { plugin, handles, failedPhases, installable, hookEntries } = args;

  if (!failedPhases.has("skills")) {
    sRecord.resources.skills = handles.skills.result.recorded.map((r) => r.generatedName);
    replaceHookFacts(sRecord, "skills", installable, sRecord.resources.skills.length);
  } else if (handles.skills.result.recorded.length > 0) {
    // A failed commit can leave new skill files live, as for the fork count below.
    addHookFacts(sRecord, "skills", installable);
  }

  if (!failedPhases.has("commands")) {
    sRecord.resources.prompts = handles.commands.result.recorded.map((r) => r.generatedName);
  }

  // D-RG6-07: the fork count follows the new staging once both of its bridges
  // committed, and goes when nothing staged forks (GEN-01). When either commit
  // failed, the live skills and commands can mix old and new files: a commit
  // that threw can leave part of its new staging in place, and a cleanup leak
  // fails a commit after every file moved. So the count adds the new
  // staging's forks to the count the record had. That can count too high, but
  // never reads as "no fork" while a live file forks, and a count too high
  // only shows a `{requires pi-subagents}` marker too many. The next update
  // whose two commits succeed makes the count exact again.
  const failedForkBridge = failedPhases.has("skills") || failedPhases.has("commands");
  const forkCount = (failedForkBridge ? (sRecord.forkCount ?? 0) : 0) + stagedForkCount(handles);
  if (forkCount > 0) {
    sRecord.forkCount = forkCount;
  } else {
    delete sRecord.forkCount;
  }

  if (!failedPhases.has("agents")) {
    sRecord.resources.agents = handles.agents.result.recorded.map((r) => r.generatedName);
  }

  if (!failedPhases.has("mcp")) {
    sRecord.resources.mcpServers = handles.mcp.result.recorded.map((r) => r.generatedName);
  }

  if (hookEntries !== undefined) {
    sRecord.resources.hooks = installable.hooksValue === undefined ? [] : [plugin];
    sRecord.hookEntries = [...hookEntries];
    replaceHookFacts(sRecord, "hooks", installable, hookEntries.length);
  }

  // CR-03: the ONE arm whose failure branch is not a no-op, and the narrow half
  // of the two-window policy CR-02 opened.
  //
  // On a commit that ran, the truth is exactly what it staged. On a commit that
  // threw it is the PRE-update inventory plus whatever the commit reported
  // placing -- never the prepared names, which name targets a refusal never
  // reached. Leaving the intent-mark union standing instead is not acceptable
  // either: it would keep naming envelopes the commit never wrote.
  //
  // WR-01: the discriminant is the commit's OWN verdict, not
  // `failedPhases.has("workflows")`. The two disagree on exactly one path -- a
  // staging-cleanup leak, which is a recorded failure over a commit that fully
  // succeeded. Reading the failure set there would re-record every previous
  // name the commit just retired, and those envelopes are in the leaked
  // `.previous/` tree rather than at their targets, so the record would name
  // files that are not there: `retiresWorkflowCommand` stamps a false
  // `{stale workflow command}` on the next update, and `info` lists the phantom
  // entries verbatim.
  sRecord.resources.workflows = args.workflows.committed
    ? [...handles.workflows.result.stagedNames]
    : [...new Set([...args.previousWorkflowNames, ...args.workflows.placedNames])];
}

/**
 * SC#2 all-or-nothing: the version bump, the `compatibility` block and
 * `resolvedSource` happen ONLY when every bridge succeeded. On failure the
 * intent-mark `compatibility` set by `markUpdateInProgress` carries forward,
 * which is the truthful "we did not complete the swap" view.
 *
 * `installable` is the same derived flag install writes: a
 * `partially-available` candidate records `false` beside its dropped kinds,
 * because enable, install and backfill read that flag as the partial-consent
 * marker (D-18-06).
 */
function applyAllSuccessRecordFields(sRecord: PluginStateRecord, preflight: PluginPreflight): void {
  const { installable, toVersion, resolvedSha } = preflight;
  delete sRecord.heldSha;
  sRecord.version = toVersion;
  // MREC-01 / D-P3-02: the swap records the neutral verdict for `toVersion`.
  replaceCompatibility(sRecord, {
    installable: installable.state === "installable",
    notes: [...installable.notes],
    supported: [...installable.supported],
    unsupported: [...installable.unsupported],
  });
  // MREC-01 / D-MB-04: the declared MCP servers of `toVersion`, written
  // beside `compatibility` so a failed update keeps the previous servers next
  // to the intent mark.
  sRecord.mcpServerConfigs = mcpServerConfigsOf(installable.declaredMcpServers);
  // D-PG10-15: the options `toVersion` declares, written beside it too.
  replaceUserConfig(sRecord, userConfigFieldsOf(installable.declaredUserConfig));
  sRecord.mcpBundle = installable.mcpBundle === true;

  sRecord.resolvedSource = installable.pluginRoot;
  replaceSnapshot(sRecord, preflight.snapshot);
  if (installable.manifestName === undefined) {
    delete sRecord.manifestName;
  } else {
    sRecord.manifestName = installable.manifestName;
  }

  // PURL-06 / D-78-01: write the git-source commit identity so the
  // post-commit GC and the next update read the swapped sha. Undefined for
  // an unpinned source (no clone to protect). WR-01: also clear a STALE
  // `resolvedSha` a prior update or install left on the record -- otherwise
  // a `path` source whose re-resolution does not pin a tag would keep
  // naming a commit `resolvedSource` does not sit at.
  if (resolvedSha === undefined) {
    delete sRecord.resolvedSha;
  } else {
    sRecord.resolvedSha = resolvedSha;
  }

  // GV-01: the tag's semver when the dependents' range selected a tag, else
  // none, as Claude Code writes `resolvedVersion` on an update.
  if (preflight.resolvedVersion === undefined) {
    delete sRecord.resolvedVersion;
  } else {
    sRecord.resolvedVersion = preflight.resolvedVersion;
  }
}

/**
 * WR-06 + WR-03 + D-60-05: update does NOT delegate to install/uninstall, so
 * without an explicit cache+rebuild step the parsed-config cache would still
 * hold the PRE-update hooks config and dispatch would fire the old command
 * paths until `/reload`. Mirrors the install / uninstall pattern inside the
 * existing per-plugin lock: remove the old routes before awaiting the
 * staged copy `<hooksDir>/<plugin>/hooks.json`, then publish the replacement
 * when the new version has hooks (HSRC-05).
 *
 * Runs on the all-success arm only; an aggregated phase-3 failure leaves the
 * OLD config in place, mirroring the SC#2 compatibility/resolvedSource
 * decision.
 *
 * Called AFTER `finalizeUpdateRecord`'s `withStateGuard` has already
 * committed the new record, so a throw here is post-commit hygiene, not a
 * finalize failure: state.json is already truthful. The old routes go first,
 * so a later throw leaves the plugin with no routed hooks. Mirrors `uninstall.ts::dropCachedHooks` --
 * self-contained try/catch, debug-only log, never propagates -- so the
 * caller cannot mistake this for a `state finalize failed` outcome.
 */
async function refreshHooksCacheAfterUpdate(
  record: PluginInstallRecord,
  args: ThreePhaseArgs,
  installable: MaterializablePlugin,
): Promise<void> {
  const { plugin, marketplace } = args;
  try {
    args.hooksRouting.removePluginConfigFromCache(args.scope, marketplace, plugin);
    args.hooksRouting.rebuildRoutingTables();
    if (installable.hooksValue !== undefined) {
      const optionsOf = await savedHookOptions({ scope: args.scope, cwd: args.cwd });
      await args.hooksRouting.readAndCachePluginHooks({
        ...hookNameFacts(plugin, record),
        scope: args.scope,
        marketplace,
        plugin,
        resolvedSource: asAbsolutePluginRoot(installable.pluginRoot),
        hooksJsonPath: await stagedHooksPath(args.locations, plugin),
        cwd: args.cwd,
        logPrefix: "update",
        options: optionsOf(marketplace, plugin, installable.declaredUserConfig),
      });
      args.hooksRouting.rebuildRoutingTables();
    }
  } catch (cacheErr) {
    hookDebugLog(
      `update: post-finalize cache/routing mutation failed for ${plugin}@${marketplace}: ${errorMessage(cacheErr)} -- hooks for this plugin may not run until /reload rebuilds routing from state.json`,
    );
  }
}

/**
 * TR-04: post-commit finalize.
 *
 * Runs INSIDE a SECOND `withStateGuard` AFTER phase-3a. Mutation policy
 * has TWO distinct failure semantics:
 *
 * 1. PER-BRIDGE (independent across bridges): for each of skills /
 *    commands / agents / mcp, if `!failedPhases.has(bridge)` then write
 *    `sRecord.resources.<schemaField> = handles.<bridge>.result.recorded
 *    .map(r => r.generatedName)`. Hooks gates on the hooks commit's own
 *    verdict, `hookEntries !== undefined`, which fails exactly when
 *    `failedPhases.has("hooks")` holds, and writes `sRecord.resources.hooks`
 *    and `sRecord.hookEntries` from `installable.hooksValue` /
 *    `hookEntries` instead (see `applyPerBridgeResources`). SC#2: do NOT
 *    gate per-bridge writes on `phase3aFailures.length === 0`; the
 *    independent per-bridge gate is the load-bearing structural contract.
 *
 *    Bridge -> schema-field mapping (locked, per TR-03):
 *      skills    -> resources.skills, skillAgentHook, skillMcpToolHook
 *      commands  -> resources.prompts   (asymmetric, schema-locked)
 *      agents    -> resources.agents
 *      hooks     -> resources.hooks, hookEntries, agentHook, mcpToolHook
 *      mcp       -> resources.mcpServers
 *      workflows -> resources.workflows (keyed on the commit's own verdict)
 *
 * 2. ALL-OR-NOTHING (version bump + installable flip + resolvedSource):
 *    only when `phase3aFailures.length === 0`. On any failure the
 *    `compatibility` block stays at the intent-mark values
 *    (`installable: false`, `notes: [UPDATE_IN_PROGRESS_NOTE]`),
 *    `version` stays at `fromVersion`, and `resolvedSource` stays at
 *    the pre-update install path.
 *
 * `sRecord.updatedAt` is set on BOTH branches, strictly later than the
 * intent mark's stamp: even a failed finalize is a truthful "we touched this
 * record" stamp.
 *
 * LAYER-04 / D-MF-03: finalize changes the installation record only. An update
 * never writes a layer config, so a dependency it updates stays undeclared.
 */
async function finalizeUpdateRecord(
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  handles: PrepHandles,
  phase3aFailures: readonly Phase3Failure[],
  hookEntries: readonly HookSummaryEntry[] | undefined,
  workflows: WorkflowsCommitReport,
): Promise<PluginStateRecord> {
  const { plugin, marketplace, locations } = args;
  const { installable } = preflight;
  const allSucceeded = phase3aFailures.length === 0;

  const committed = await withStateGuard(
    locations,
    (s) => {
      const sMp = ownValue(s.marketplaces, marketplace);
      if (sMp === undefined) {
        throw new PluginUpdateConcurrencyError("marketplace-removed", plugin, marketplace, {
          lifecycle: "finalize",
        });
      }

      const sRecord = ownValue(sMp.plugins, plugin);
      if (sRecord === undefined) {
        throw new PluginUpdateConcurrencyError("plugin-uninstalled", plugin, marketplace, {
          lifecycle: "finalize",
        });
      }

      // Anchor the per-bridge gating against the runtime tuple of known
      // phases, so a future seventh phase forces an explicit tuple update
      // before landing here.
      const failedPhases = new Set<Phase3Phase>(
        phase3aFailures.map((f) => f.phase).filter((p) => PHASE3_FAILURE_PHASES.includes(p)),
      );

      applyPerBridgeResources(sRecord, {
        plugin,
        handles,
        failedPhases,
        installable,
        hookEntries,
        previousWorkflowNames: preflight.record.resources.workflows,
        workflows,
      });

      if (allSucceeded) {
        applyAllSuccessRecordFields(sRecord, preflight);
      }

      // D-PL7-08: a run that read the record during this run's window checks
      // ST-9 against this stamp, so it must differ from the mark's stamp.
      sRecord.updatedAt = nextUpdateStamp(sRecord.updatedAt);
      return sRecord;
    },
    args.stateTransaction,
  );

  // Route visibility follows the state guard's durable auto-save. A failed
  // state write therefore leaves the lifecycle runtime untouched.
  if (allSucceeded) {
    await refreshHooksCacheAfterUpdate(committed, args, installable);
  }

  return committed;
}

/**
 * LIFE-01 / D-63-01 hooks slot of phase 3a. The hooks bridge has NO staging
 * dir (D-63-02) so the prepare/commit split does not apply --
 * `writeHookConfig` IS the atomic write.
 *
 * WR-01: `removeHookConfig()` (version B drops hooks) is non-atomic --
 * `rm({recursive, force})` can throw partway and leave the hooks subtree
 * partially deleted. The hooks guard at finalize (`hookEntries` undefined)
 * preserves the OLD `resources.hooks` inventory in state.json, keeping the
 * truthful "swap incomplete" view. The /reload routing table points at the
 * partially-deleted file until the user runs reinstall
 * (RECOVERY_PLUGIN_REINSTALL_PREFIX hint).
 *
 * HSRC-05: the staged copy is the resolver's composed value, so update and
 * reinstall stage what install stages, with no second read of the plugin.
 *
 * Returns the supported hook entries version B materialized (D-100-01 /
 * ENBL-10); an empty list means version B declares no hooks (GEN-05).
 */
async function commitUpdateHooks(
  args: ThreePhaseArgs,
  installable: PluginPreflight["installable"],
): Promise<readonly HookSummaryEntry[]> {
  // HTYP-01: before the early return, because a version whose only hooks are
  // of the third result stages no hooks file.
  logHookTypeMismatches(args.plugin, installable.hookTypeMismatches);
  logHookMatcherMismatches(args.plugin, installable.hookMatcherMismatches);
  if (installable.hooksValue === undefined) {
    // Version B has no hooks: remove any stale file from version A.
    await removeHookConfig({ locations: args.locations, pluginName: args.plugin });
    return [];
  }

  await writeHookConfig({
    locations: args.locations,
    pluginName: args.plugin,
    pluginRoot: installable.pluginRoot,
    hooksValue: installable.hooksValue,
    boundary: installable.boundary,
    namedFiles: installable.hooksNamedFiles ?? [],
  });
  // D-100-02 / ENBL-11: `hooksValue` is the supported subset already.
  return projectHookSummaryEntries(installable.hooksValue);
}

/**
 * CR-03 / WR-01: what the workflows commit reported, in the two terms the
 * record write is built from.
 *
 * `committed` and "no failure was recorded" are deliberately separate: a
 * staging-cleanup leak is recorded as a `phase: "workflows"` failure -- it is
 * a real leak and the row must say so -- yet the commit itself succeeded and
 * every envelope is at its target. Keying the record off the failure set would
 * conflate the two and re-record the previous names the commit just retired.
 */
interface WorkflowsCommitReport {
  readonly committed: boolean;
  /**
   * The names sitting at their target path as a result of THIS commit, as the
   * bridge reported them -- never the prepared names.
   */
  readonly placedNames: readonly string[];
}

/**
 * WLIF-02 / CR-03: the workflows slot of phase 3a.
 *
 * Its own function because it answers TWO questions no other arm has to: did
 * the commit fail, and which names did it leave at their targets. The
 * placed-name answer comes from the bridge's `onPlaced` callback, which fires
 * exactly once -- on the success path AND before the throw on every failure
 * path. A refusal, an inspection failure inside the occupancy check, and a
 * fully-reversed rollback all place NOTHING, so a caller deriving the record
 * from the PREPARED names would name an envelope that is not there -- and on
 * the refusal path would name the foreign file the commit declined to replace.
 *
 * Returns an `UpdatePhase3Failure` rather than throwing: the commit RETURNS a
 * staging-cleanup leak instead of throwing it, and this arm is not one of the
 * `RemovalOps`-ported bridges, so its leak is wrapped directly in a plain
 * `Error` rather than folded into a `CleanupFailure`.
 *
 * D-SI-02: `assertNewWorkflowNamesFree` refuses a name that was taken before the
 * intent mark, so the commit meets only a name taken after it.
 */
async function commitUpdateWorkflows(
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  prepared: PreparedWorkflowsStaging,
): Promise<{
  readonly failure: UpdatePhase3Failure | undefined;
  /**
   * WR-01: whether the COMMIT itself completed -- false only when it threw.
   * A staging-cleanup leak is a recorded failure and still leaves every
   * envelope at its target, so `failure !== undefined` and `!committed` are
   * different questions and the record write reads this one.
   */
  readonly committed: boolean;
  readonly placedNames: readonly string[];
}> {
  let placedNames: readonly string[] = [];
  try {
    const leak = await commitPreparedWorkflows(prepared, {
      // One assignment that cannot throw. The commit invokes this on its
      // failure paths too, so anything raising here would mask the real cause.
      onPlaced: (names) => {
        placedNames = names;
      },
      holderOf: (workflow) => newWorkflowHolderOf(workflow, args, preflight),
    });
    if (leak === undefined) {
      return { failure: undefined, committed: true, placedNames };
    }

    return {
      failure: {
        phase: "workflows",
        msg: `workflows staging cleanup leak: ${leak}`,
        cause: new Error(leak),
      },
      committed: true,
      placedNames,
    };
  } catch (err) {
    return {
      failure: { phase: "workflows", msg: errorMessage(err), cause: err as Error },
      committed: false,
      placedNames,
    };
  }
}

/**
 * D-SI-02: says who holds `workflow`, a name the new version adds. This plugin's
 * own record is left out, because a plugin does not hold a name against itself.
 */
function newWorkflowHolderOf(
  workflow: string,
  args: NamesFreeArgs,
  preflight: Pick<PreparedPluginUpdate, "state">,
): Promise<WorkflowHolder> {
  return workflowHolderOf(workflow, {
    cwd: args.cwd,
    scope: args.scope,
    state: removePluginRecord(preflight.state, args.marketplace, args.plugin),
    relate: args.relateWorkflowDirs,
    readClaims: args.readWorkflowClaims,
  });
}

/**
 * D-SI-02: refuses a new version that has one of `unownedNames`, the workflow
 * names whose files are another's. `assertUpdateNamesFree` asks before any
 * dependency moves, and the swap asks again about what it staged, before
 * anything of the plugin changes. The workflows commit refuses a name that is
 * taken later.
 */
async function assertNewWorkflowNamesFree(
  args: NamesFreeArgs,
  preflight: Pick<PreparedPluginUpdate, "state">,
  unownedNames: readonly string[],
): Promise<void> {
  const [taken] = unownedNames;
  if (taken !== undefined) {
    throw new WorkflowTargetOccupiedError(taken, await newWorkflowHolderOf(taken, args, preflight));
  }
}

/**
 * Phase 3a: physical replace, aggregating failures across bridges.
 *
 * D-03 discipline: CONTINUE across bridge-commit failures (not fail-fast) so
 * the partial-replace state is fully observed. `Phase3Failure` entries carry
 * per-bridge cause references; the caller wraps them in the aggregate error.
 *
 * The six commits run in skills -> commands -> agents -> hooks -> mcp ->
 * workflows order, matching install's PI-9 ledger order. Each commit is
 * independently atomic at the OS level (rename for skills/commands/agents,
 * link or rename for workflows, atomicWriteJson for mcp, write-or-remove for
 * hooks).
 *
 * RMV-03: the MCP commit writes `mcp-adapter.json` alone and never the
 * scope's `mcp.json`, where only `reset` removes what earlier releases left.
 *
 * D-18-15: `overwrite` reaches the agents commit only, as RINST-01 shipped.
 * Skills and commands already replace a stray target; the workflows commit
 * keeps its WR-06 refusal and MCP its ANAME-03 collision refusal.
 */
async function commitUpdatePhase3a(
  ops: RemovalOps,
  args: ThreePhaseArgs,
  preflight: PluginPreflight,
  handles: PrepHandles,
  overwrite: boolean,
): Promise<{
  readonly failures: UpdatePhase3Failure[];
  /** The hooks commit's entries, or undefined when that commit threw. */
  readonly hookEntries: readonly HookSummaryEntry[] | undefined;
  /**
   * CR-03 / WR-01: what the workflows commit reported. The record write is the
   * only consumer.
   */
  readonly workflows: WorkflowsCommitReport;
  /**
   * AFILE-04: the MCP commit's file notices; empty when the commit threw.
   */
  readonly mcpConfigNotices: readonly McpConfigNotice[];
}> {
  const failures: UpdatePhase3Failure[] = [];

  try {
    const leak = await commitPreparedSkills(ops, handles.skills);
    if (leak !== undefined) {
      const cleanupFailure = commitCleanupFailure(
        "skills",
        skillsCleanupPath(handles.skills),
        leak,
      );
      failures.push({
        phase: "skills",
        msg: `skills staging cleanup leak: ${leak}`,
        cause: cleanupFailureCause(cleanupFailure),
        cleanupFailures: Object.freeze([cleanupFailure]),
      });
    }
  } catch (err) {
    failures.push({ phase: "skills", msg: errorMessage(err), cause: err as Error });
  }

  try {
    const leak = await commitPreparedCommands(ops, handles.commands);
    if (leak !== undefined) {
      const cleanupFailure = commitCleanupFailure(
        "commands",
        commandsCleanupPath(handles.commands),
        leak,
      );
      failures.push({
        phase: "commands",
        msg: `commands staging cleanup leak: ${leak}`,
        cause: cleanupFailureCause(cleanupFailure),
        cleanupFailures: Object.freeze([cleanupFailure]),
      });
    }
  } catch (err) {
    failures.push({ phase: "commands", msg: errorMessage(err), cause: err as Error });
  }

  // AFILE-04 / D-PO5-04: a notice describes a write, so each commit adds its
  // notices only once it has returned.
  const mcpConfigNotices: McpConfigNotice[] = [];
  try {
    const leak = await commitPreparedAgents(ops, handles.agents, { force: overwrite });
    mcpConfigNotices.push(...handles.agents.result.notices);
    if (leak !== undefined) {
      const cleanupFailure = commitCleanupFailure(
        "agents",
        agentsCleanupPath(handles.agents),
        leak,
      );
      failures.push({
        phase: "agents",
        msg: `agents staging cleanup leak: ${leak}`,
        cause: cleanupFailureCause(cleanupFailure),
        cleanupFailures: Object.freeze([cleanupFailure]),
      });
    }
  } catch (err) {
    failures.push({ phase: "agents", msg: errorMessage(err), cause: err as Error });
  }

  let hookEntries: readonly HookSummaryEntry[] | undefined;
  try {
    hookEntries = await commitUpdateHooks(args, preflight.installable);
  } catch (err) {
    failures.push({ phase: "hooks", msg: errorMessage(err), cause: err as Error });
  }

  try {
    await commitPreparedMcp(handles.mcp);
    mcpConfigNotices.push(...handles.mcp.result.notices);
  } catch (err) {
    failures.push({ phase: "mcp", msg: errorMessage(err), cause: err as Error });
  }

  const workflows = await commitUpdateWorkflows(args, preflight, handles.workflows);
  if (workflows.failure !== undefined) {
    failures.push(workflows.failure);
  }

  return {
    failures,
    hookEntries,
    workflows: { committed: workflows.committed, placedNames: workflows.placedNames },
    mcpConfigNotices,
  };
}

function commitCleanupFailure(
  artifact: Extract<CleanupArtifact, "skills" | "commands" | "agents">,
  cleanupPath: string,
  diagnostic: string,
): CleanupFailure {
  return Object.freeze({
    phase: "commit",
    artifact,
    path: cleanupPath,
    cause: new Error(diagnostic),
  });
}

function cleanupFailureCause(failure: CleanupFailure): CleanupContextError {
  return new CleanupContextError(new Error(`${failure.artifact} commit cleanup failed`), [failure]);
}

function hasUpdatePhase3Failures(
  failures: readonly UpdatePhase3Failure[],
): failures is NonEmptyUpdatePhase3Failures {
  return failures.length > 0;
}

/**
 * D-SI-02: the refusal behind a phase-3 failure that is only a workflow name
 * taken after the intent mark. The workflows commit wraps the refusal in the leaks of its undo, so a
 * bare one means the undo restored everything it had moved.
 */
function placementRefusalOf(
  failures: NonEmptyUpdatePhase3Failures,
): WorkflowPlacementRefusedError | undefined {
  const [{ cause }, ...others] = failures;
  return others.length === 0 && cause instanceof WorkflowPlacementRefusedError ? cause : undefined;
}

/**
 * Phase 3b aggregate error path. Composes the typed aggregate, emits the
 * direct-path failure row, and returns the cascade-shaped failed outcome.
 *
 * PUP-9: the direct path surfaces one notify with a synthetic
 * PluginFailedMessage carrying the typed cause; the renderer composes the
 * 4-space cause-chain trailer beneath the failed plugin row. The cascade is
 * NOT re-rendered here -- aborting before the cascade walk means there is
 * exactly one row to surface.
 *
 * AFILE-04: `mcpConfigNotices` are the MCP commit's notices. A bridge after
 * it, or the finalize, can fail once the file is already rewritten, so the
 * failed outcome carries them for the caller to show after this row.
 *
 * D-SI-02: the row reads `{rollback partial}`, except for a taken workflow name
 * whose commit restored everything, which reads the reason of the refusal. Its
 * recovery hint stays: the other bridges may hold the new version already, and
 * the record keeps its intent mark.
 */
function composePhase3FailureOutcome(
  args: ThreePhaseArgs,
  failures: NonEmptyUpdatePhase3Failures,
  move: RevisionMove,
  mcpConfigNotices: readonly McpConfigNotice[],
  stagingWarnings: readonly StagingWarning[],
  declaresAgents: boolean,
): UpdatePhase3FailedOutcome {
  const { plugin, marketplace } = args;
  // D-18-10: running `reinstall` again repairs a partial replace for either
  // verb, so `update` and `reinstall` share this hint, and the failure text
  // names no verb.
  const recoveryHint = `${RECOVERY_PLUGIN_REINSTALL_PREFIX} ${plugin}@${marketplace} --keep-data to repair it.`;
  const aggregateMsg = `Plugin "${plugin}" failed during physical replace. ${recoveryHint}`;
  // CR-01: phase-3 failure text is NOT path-redacted, in `msg` or along the
  // `cause` chain. These strings ARE the manual-recovery instructions: the
  // workflows commit deliberately leaves the only copy of a displaced envelope
  // on disk under a random staging UUID and names both endpoints so an operator
  // can move it back by hand (`bridges/workflows/stage.ts`). A target and its
  // displaced copy share a basename by construction, so collapsing paths to
  // basenames renders the two endpoints as the same file name and the
  // instruction unactionable -- and the staging-leak line degrades to a bare
  // UUID with no parent.
  const aggregate = new PluginUpdatePhase3Error(aggregateMsg, failures, {
    cause: failures[0].cause,
  });

  const refusal = placementRefusalOf(failures);
  const reason: ContentReason = refusal?.reason ?? "rollback partial";
  if (isDirectUpdate(args)) {
    args.notifyPhaseFailure(aggregate, reason, refusal === undefined ? failures : []);
  }

  // CMC-17 / MSG-RP-1: surface phaseFailures structurally so the cascade
  // renderer can build the rollback-partial parent plus indented children
  // block. notes[] is retained for outcome-level text aggregation.
  return {
    partition: "failed",
    name: plugin,
    // UPR-03: the versions, and the commits when a side has one.
    ...move,
    notes: [aggregateMsg, ...failures.map((f) => `${f.phase}: ${f.msg}`)],
    // Pre-narrowed: the direct entrypoint emits these inline and filters them
    // before its local mapper; the marketplace cascade consumer reads
    // `reasons[0]` directly.
    reasons: [reason],
    ...(refusal !== undefined && { cause: aggregate }),
    phaseFailures: failures.map((f) => ({
      phase: f.phase,
      msg: f.msg,
      ...(f.cleanupFailures !== undefined && { cleanupFailures: f.cleanupFailures }),
    })),
    // A failed row hides markers even when the saved files require pi-subagents.
    declaresAgents,
    declaresMcp: false,
    declaresWorkflows: false,
    // NREG-01: absent when the MCP commit threw or reported nothing.
    ...(mcpConfigNotices.length > 0 && { mcpConfigNotices }),
    // D-PL1-14: every prepared handle's warnings; NREG-01, absent when none.
    ...(stagingWarnings.length > 0 && { stagingWarnings }),
  };
}

/** What the name and workflow folder checks read of a replacement's arguments. */
type NamesFreeArgs = Pick<
  ThreePhaseArgsBase,
  "cwd" | "marketplace" | "plugin" | "readWorkflowClaims" | "relateWorkflowDirs" | "scope"
>;

/** WISO-01: refuses `workflows`, the candidate's names, in the user's workflow folder. */
async function assertCandidateWorkflowFolderFree(
  args: NamesFreeArgs,
  workflows: readonly string[],
): Promise<void> {
  const { cwd, scope, plugin, marketplace, relateWorkflowDirs, readWorkflowClaims } = args;
  await assertWorkflowFolderFree(
    { cwd, scope, plugin: `${plugin}@${marketplace}`, state: "installed", workflows },
    relateWorkflowDirs,
    readWorkflowClaims,
  );
}

/**
 * WISO-04: refuses a replacement of `record` while the other scope claims one of
 * its workflows too, because the swap would replace or retire the file they
 * share. A disabled record keeps its names (ENBL-18) but claims none.
 */
async function assertOwnWorkflowsFree(
  args: NamesFreeArgs,
  record: PluginStateRecord,
): Promise<void> {
  const { cwd, scope, relateWorkflowDirs, readWorkflowClaims } = args;
  await assertSoleWorkflowClaimant(
    { cwd, scope, workflows: record.enabled ? record.resources.workflows : [] },
    relateWorkflowDirs,
    readWorkflowClaims,
  );
}

/**
 * PI-6: discovers the candidate's generated names and refuses one another
 * plugin of the scope already owns, checked against `preflight.state` without
 * the plugin's own record, so an update never conflicts with itself (a plugin
 * moving its skill names from {a,b} to {a,c} would otherwise conflict on
 * "a"). WISO-01: then refuses a project candidate with workflows while the
 * project's workflow folder is the user's, or may be. WISO-04: last, refuses a
 * record that shares a workflow with the other scope. Writes nothing. The swap
 * runs it over the scope the moves left; `assertUpdateNamesFree` runs it, with
 * the target checks, before any dependency moves.
 */
async function assertNamesFree(
  args: NamesFreeArgs,
  preflight: Pick<PreparedPluginUpdate, "installable" | "record" | "state">,
): Promise<Awaited<ReturnType<typeof discoverGeneratedNames>>> {
  const generatedNames = await discoverGeneratedNames(args.plugin, preflight.installable);
  assertNoCrossPluginConflicts(
    args.scope,
    generatedNames,
    removePluginRecord(preflight.state, args.marketplace, args.plugin),
  );
  await assertCandidateWorkflowFolderFree(args, generatedNames.workflows);
  await assertOwnWorkflowsFree(args, preflight.record);
  return generatedNames;
}

/**
 * PI-6, then D-PL4-04 and D-SI-02: the name check, then a refusal of a new
 * agent or workflow target that holds a file the commit would not replace. It
 * writes nothing. The move judge and the update's WR-C check run it, so an
 * occupied target refuses before anything lands. It returns nothing, because
 * only the swap reads the names, through `assertNamesFree`.
 */
export async function assertUpdateNamesFree(
  args: Pick<
    ThreePhaseArgsBase,
    | "cwd"
    | "locations"
    | "marketplace"
    | "plugin"
    | "readWorkflowClaims"
    | "relateWorkflowDirs"
    | "scope"
  >,
  preflight: Pick<PreparedPluginUpdate, "installable" | "record" | "state">,
): Promise<void> {
  const names = await assertNamesFree(args, preflight);
  await assertAgentTargetsFree(args.locations, args, names.agents);
  await assertNewWorkflowNamesFree(
    args,
    preflight,
    await unownedWorkflowNames(
      args.locations,
      names.workflows,
      preflight.record.resources.workflows,
    ),
  );
}

/**
 * Runs the three-phase update body: preflight, the D-UPD disabled-record fast
 * path, prepare-handles, the intent-mark window, phase-3a per-bridge commits,
 * finalize, and the phase-3b aggregate error path. The per-phase save-vs-throw
 * discipline stays visible here; the phase bodies themselves are extracted
 * above. `policy` is the calling verb's; its `overwrite` reaches the agents
 * commit.
 */
export async function swapPluginUpdate(
  args: ThreePhaseArgs,
  preflight: PreparedPluginUpdate,
  policy: MaterializationPolicy,
): Promise<UpdateRunOutcome> {
  const { plugin, marketplace } = args;
  const { installable } = preflight;
  // D-P3-12: read before the swap replaces the record it compares with.
  const partialDegrade = await partialDegradeOf(args, preflight);

  // ─── Prepare into tmp ──────────────────────────────────────────────────────
  //
  // Bridge prepare* writes only under <extensionRoot>/<bridge>-staging/<uuid>/.
  // Sequential ordering -- skills -> commands -> agents -> mcp -> workflows --
  // matches D-03 PU-1 order, but mcp's "prepare" is in-memory only (it
  // materializes the merged doc; commit writes mcp-adapter.json atomically).
  //
  // PI-6 cross-plugin guard: re-check generated names against the SAME-SCOPE
  // state EXCLUDING this plugin's currently-recorded resources.

  // The swap checks names only, so a forced reinstall (RINST-01, D-18-15) can
  // overwrite a user-edited agent of its own. `assertAgentCommitTargets` below
  // still refuses a file that appeared since the plan.
  const generatedNames = await assertNamesFree(args, preflight);
  // D-08-12: this verb owns the swap lifecycle, so it constructs the removal
  // operations once and every prepare, commit, and abort step below performs its
  // cleanup through that one collaborator.
  const removalOps = createRemovalOps();
  const handles = await prepareUpdateHandles(
    removalOps,
    args,
    preflight,
    generatedNames.agentsDirs,
    generatedNames,
  );
  // D-PL1-24: reported before the intent-mark window, so its throws carry them.
  reportStagingWarnings(args, handles);

  // ─── Phase 2a: pre-commit intent-mark (TR-04) ─────────────────────────────
  //
  // The intent-mark window writes `compatibility.installable = false` +
  // `notes: [UPDATE_IN_PROGRESS_NOTE]` BEFORE phase-3a commits. ST-9
  // stale-version detection lives here. The intent-mark survives a process
  // crash mid-commit
  // so the next `/reload` + retry sees the truthful prior version and the
  // `RECOVERY_PLUGIN_REINSTALL_PREFIX` recovery hint is structurally mirrored
  // on disk.
  //
  // No version/resources/resolvedSource mutation in this window -- those
  // are the post-phase-3a `finalizeUpdateRecord` step's responsibility.

  try {
    // NFR-3 / PI-6: the agents commit's target refusals run here first, so an
    // occupied target refuses before the intent mark and changes nothing. The
    // commit repeats them for a file that appears in between. D-SI-02: so does
    // the refusal of a taken workflow name.
    await assertAgentCommitTargets(handles.agents, { force: policy.overwrite });
    await assertNewWorkflowNamesFree(args, preflight, handles.workflows.result.unownedNames);
    await markUpdateInProgress(args, preflight, handles, generatedNames.workflows);
  } catch (err) {
    // A target refusal or an intent-mark failure (typically ST-9
    // stale-version, or a refused workflow placement): abort all prep handles +
    // rethrow.
    throw errorWithCleanupFailures(err, await abortHandles(removalOps, handles));
  }

  // ─── Phase 3a: physical replace; aggregate failures across bridges ────────

  const {
    failures: phase3aFailures,
    hookEntries,
    workflows: workflowsCommit,
    mcpConfigNotices,
  } = await commitUpdatePhase3a(removalOps, args, preflight, handles, policy.overwrite);

  // ─── Phase 2b: finalize state (TR-04) ─────────────────────────────────────
  //
  // The finalize window writes per-bridge resource updates for every
  // bridge whose commit succeeded (independent of other bridges' outcomes),
  // and bumps `version` + the `compatibility` block + `resolvedSource` ONLY
  // when every bridge succeeded.
  //
  // Order discipline: finalize MUST run BEFORE the phase-3b recovery-hint
  // emission. If finalize ran AFTER the recovery-hint emission on a success
  // path that flips to finalize-failure, the user would see a success
  // notification then a stale state -- worst of both worlds. The synthetic
  // 'mcp' push inside the finalize catch (below) trips the phase-3b branch
  // so the recovery hint fires.
  //
  // A finalize throw routes through `phase3aFailures` as a synthetic
  // `phase: "mcp"` entry so the existing
  // `notifyDirectFailure` recovery-hint pipeline fires unchanged. The
  // `msg` field carries the explicit `state finalize failed:` text so
  // operator diagnostics see the truthful cause. A dedicated
  // `phase: "finalize"` Phase3Failure member is deferred.
  let effectiveRecord = preflight.record;
  try {
    effectiveRecord = await finalizeUpdateRecord(
      args,
      preflight,
      handles,
      phase3aFailures,
      hookEntries,
      workflowsCommit,
    );
  } catch (finalizeErr) {
    phase3aFailures.push({
      phase: "mcp",
      msg: `state finalize failed: ${errorMessage(finalizeErr)}`,
      cause: finalizeErr as Error,
    });
  }

  // ─── Phase 3b: aggregate error path with recovery hint, OR success ────────

  const declaresAgents = needsPiSubagents(
    effectiveRecord.resources.agents.length,
    effectiveRecord.hookEntries,
    effectiveRecord.forkCount ?? 0,
    effectiveRecord,
  );
  if (hasUpdatePhase3Failures(phase3aFailures)) {
    return composePhase3FailureOutcome(
      args,
      phase3aFailures,
      preflightMove(preflight),
      mcpConfigNotices,
      collectUpdateWarnings(handles),
      declaresAgents,
    );
  }

  // PURL-06 / D-78-01: GC-after-swap. The finalize withStateGuard has committed
  // the new resolvedSha, so the OLD clone is now unreferenced iff no surviving
  // record maps to it; `garbageCollectPluginClones` derives live clone keys from
  // the persisted records and deletes the rest. Runs POST-commit (NFR-3
  // fail-clean: a crash between commit and delete just leaves an orphan the next
  // idempotent pass removes). Gated on the record's commit identity having
  // MOVED -- including to nothing, which is when a path-source record's own
  // clone stops being referenced at all and most needs the sweep. Leaks are
  // swallowed (D-19-01): hygienic cleanup never becomes the primary path.
  try {
    await retireSnapshot(args.locations, preflight);
    if (preflight.resolvedSha !== preflight.record.resolvedSha) {
      await args.cleanupClones(args.locations);
    }
  } catch (err) {
    // D-19-01: a GC failure never fails the update; the next pass retries.
    hookDebugLog(`update: clone GC failed for ${plugin}@${marketplace}: ${errorMessage(err)}`);
  }

  // Success: WR-04 fields populated for cascade-side RH-5 composition.
  // CMC-13: declaresAgents / declaresWorkflows reflect what was actually
  // staged, matching reinstall's effective-state contract. HMAT-01: a hook that
  // this update committed and that runs only with pi-subagents declares agents
  // too; a hooks commit that did not run committed no entry. D-P3-10:
  // declaresMcp is the MCP dependency of the candidate's declared servers.
  // resolveRows composes `{requires pi-subagents}`, `{requires pi-mcp-adapter}`,
  // and `{requires pi-dynamic-workflows}` from the command run's snapshot under
  // the context's marker policy (D-05, D-12), iff (declares AND unloaded).
  const stagedAgentNames = handles.agents.result.recorded.map((r) => r.generatedName);
  const stagedMcpServerNames = handles.mcp.result.recorded.map((r) => r.generatedName);
  // WARN-01 / WR-12 / D-99-03: the same per-kind degrade collection install and
  // reinstall make off their ledger handles, read here off the handles the
  // bridges returned. A component whose SOURCE frontmatter would not parse is
  // written in synthesized form rather than failing the ledger, so the row
  // reporting the transition has to be able to name it -- otherwise `list`
  // renders the record's degraded state one command later over a row that
  // claimed a clean update.
  const degradedKinds = collectDegradedKinds(handles);
  // WLIF-06: the retirement gate, computed here beside the other outcome
  // signals rather than at the shared row composer -- the composer is called by
  // both update cascades and neither of them holds `preflight.record`, which is
  // the pre-update inventory the difference is taken against. `stagedNames` is
  // what this re-stage PREPARED, which is what it placed at this point: the
  // phase-3 failure guard above has already returned, so a commit that placed
  // any less never reaches here. A version that withdrew or renamed a workflow
  // leaves its old generated name in the difference.
  const staleWorkflowCommand = retiresWorkflowCommand(
    preflight.record.resources.workflows,
    handles.workflows.result.stagedNames,
  );
  // PG-SEC-01 and PG-WF-02: the workflow agent notes, for an agent type that
  // restricts its tools and for one the plugin does not install, join the
  // folder warnings here and nowhere else in this file, so an update, a
  // reinstall, and an apply move each print a note once, and so do the
  // D-PG4-01 refused listed skills paths.
  const stagingWarnings = [
    ...shadowedFolderDiscoveryWarnings(installable.shadowedFolders),
    ...refusedListedSkillPathMessages(installable.refusedListedSkillPaths).map(discoveryWarning),
    ...generatedNames.workflowAgentNotes.map(discoveryWarning),
    ...collectUpdateWarnings(handles),
  ];
  await dropPluginCompletionCache(args);

  return {
    partition: "updated",
    name: plugin,
    ...preflightMove(preflight),
    stagedAgentNames,
    stagedMcpServerNames,
    declaresAgents,
    declaresMcp: mcpDependencyOf(Object.values(installable.declaredMcpServers), effectiveRecord),
    // D-10-17a: forwarded from the preflight by a plain assignment, never a
    // conditional spread -- the member is required, so its ABSENCE is
    // spelled `undefined`, not an omitted key. This literal is the SINGLE
    // justified consumer of `PreparedPluginUpdate.constraint`.
    constraint: preflight.constraint,
    declaresWorkflows: handles.workflows.result.stagedNames.length > 0,
    resourcesChanged: stagedResourcesChanged(preflight.record.resources, [
      handles.skills.result.stagedNames,
      handles.commands.result.stagedNames,
      stagedAgentNames,
      stagedMcpServerNames,
      handles.workflows.result.stagedNames,
    ]),
    // Spread only when non-empty: a clean update's outcome keeps the key ABSENT
    // rather than present-and-empty, so its shape is unchanged (NREG-01).
    ...(degradedKinds.length > 0 && { degradedKinds }),
    // WLIF-06: same NREG-01 spread rule -- an update that retired nothing keeps
    // the key absent, so its row renders the bytes it rendered before.
    ...(staleWorkflowCommand && { staleWorkflowCommand: true }),
    // SURF-05 / D-63-08 / WR-01: the update re-materializes `hooks/hooks.json`,
    // so it can introduce a handler declaring `rewakeMessage` / `rewakeSummary`
    // without `asyncRewake: true` exactly as install, enable and backfill can.
    // Read off the re-resolved candidate, the same source `enable-disable.ts`
    // reads. Without this the one verb that INHERITS the signal was the one
    // verb whose row could never carry it. HTYP-01: a hook whose type Claude
    // Code does not run on its event rides the same way, and so does a
    // PostModelSwitch matcher that matches no Claude Code model name (HEVT-02).
    ...(installable.orphanRewake === true && { orphanRewake: true }),
    ...(installable.hookTypeMismatches !== undefined &&
      installable.hookTypeMismatches.length > 0 && { hookTypeMismatch: true }),
    ...(installable.hookMatcherMismatches !== undefined &&
      installable.hookMatcherMismatches.length > 0 && { hookMatcherMismatch: true }),
    // FSTAT-07 / D-66-04: same NREG-01 spread rule; `partialDegradeOf` says
    // when a candidate degrades the plugin.
    ...(partialDegrade !== undefined && { partialDegrade }),
    // D-PL1-10: same NREG-01 spread rule as `degradedKinds` -- a clean
    // update's outcome keeps the key absent.
    ...(stagingWarnings.length > 0 && { stagingWarnings }),
    // AFILE-04: same NREG-01 spread rule; the caller that renders the row
    // routes these through `notifyMcpConfigNotices`.
    ...(mcpConfigNotices.length > 0 && { mcpConfigNotices }),
  };
}

/**
 * UPR-02 / UPR-03: the revisions a prepared update moves between -- the
 * versions, and the record's and the candidate's commits, each commit key
 * present exactly when its side has a sha (NREG-01). The one place both shas
 * are read: the success outcome, the phase-3 failure outcome, and the
 * runner's candidate report all take it from here.
 */
export function preflightMove(preflight: PreparedPluginUpdate): RevisionMove {
  const fromCommit = preflight.record.resolvedSha;
  const componentNames = componentNamesMove(
    preflight.record,
    preflight.entry.name,
    preflight.installable,
  );
  const toCommit = preflight.resolvedSha;
  return {
    fromVersion: preflight.fromVersion,
    toVersion: preflight.toVersion,
    ...(componentNames !== undefined && { componentNames }),
    ...(fromCommit !== undefined && { fromCommit }),
    ...(toCommit !== undefined && { toCommit }),
  };
}

/**
 * FSTAT-07 / D-66-04 / D-P3-11: a candidate that the run's MCP implementation
 * sees as partially available degrades the plugin. The outcome carries the
 * kinds that implementation drops, so the cascade renders
 * `(partially-installed)` instead of `(updated)`. A candidate the
 * implementation runs whole carries nothing (FSTAT-03).
 *
 * SEV-03 / D-69-01 / D-P3-12: `newlyDegraded` is true when the installed
 * record, read under the same implementation, dropped nothing and the
 * candidate drops a kind it does not. The autoupdate cascade raises such a row
 * to `warning`; the manual `update --partial` row ignores it. A record that
 * only a switch of implementation made partial is already degraded, so its
 * row stays `info`; so does a record whose servers cannot be read when the
 * candidate drops `mcpServers` or `hooks` only under the active implementation,
 * unless the record's stored verdict is that implementation's own (D-MB-06,
 * D-RG14-04).
 */
async function partialDegradeOf(
  args: ThreePhaseArgs,
  preflight: PreparedPluginUpdate,
): Promise<{ readonly kinds: readonly string[]; readonly newlyDegraded: boolean } | undefined> {
  const view = resolutionFor(preflight.installable, args.mcpImplementation);
  if (view.state === "installable") {
    return undefined;
  }

  const { effective, recorded } = await readRecordMcpVerdict(
    recordedServersSourceFor(args.locations, marketplaceRecordOf(args, preflight), args.plugin),
    args.mcpImplementation,
  );
  const newlyDropped = newlyDroppedKinds(
    view,
    preflight.installable,
    degradeBaselineOf(preflight.record, effective, recorded),
  );
  return {
    kinds: [...view.unsupported],
    newlyDegraded: effective.unsupported.length === 0 && newlyDropped.length > 0,
  };
}

/**
 * WARN-01 / WR-12 / D-99-03: the component kinds this update staged in degraded
 * form. Extracted from the success-outcome body so that body stays under the
 * cognitive-complexity ceiling. Collection order is skill before command, the
 * same order `malformedReasonsForKinds` enforces on emit.
 */
function collectDegradedKinds(handles: PrepHandles): readonly DegradeKind[] {
  return Array.from(
    new Set<DegradeKind>([
      ...(handles.skills.result.degraded.length > 0 ? ["skill" as const] : []),
      ...(handles.commands.result.degraded.length > 0 ? ["command" as const] : []),
    ]),
  );
}

/**
 * D-PL1-18: whether the update touched a resource a reload must pick up -- a
 * skill, prompt, agent, MCP server or workflow, in the record's inventory
 * before the swap or among the names it staged. Hooks are re-routed in
 * process, so the record's hooks inventory is not read.
 */
function stagedResourcesChanged(
  before: {
    readonly skills: readonly string[];
    readonly prompts: readonly string[];
    readonly agents: readonly string[];
    readonly mcpServers: readonly string[];
    readonly workflows: readonly string[];
  },
  staged: readonly (readonly string[])[],
): boolean {
  return [
    before.skills,
    before.prompts,
    before.agents,
    before.mcpServers,
    before.workflows,
    ...staged,
  ].some((names) => names.length > 0);
}

async function dropPluginCompletionCache(args: ThreePhaseArgs): Promise<void> {
  try {
    await args.completionCache.dropMarketplaceCache(
      await args.locations.pluginCacheFile(args.marketplace),
    );
  } catch (err) {
    // Per D-19-01 direct-path completion-cache-refresh warnings are
    // swallowed silently. The cache-refresh side effect still fires
    // above; only the user-visible standalone-mode warning surface is
    // gone. The cascade path is unaffected (no separate warning emission
    // in cascade mode).
    hookDebugLog(
      `update: completion-cache drop failed for ${args.plugin}@${args.marketplace}: ${errorMessage(err)}`,
    );
  }
}

function isDirectUpdate(args: ThreePhaseArgs): args is DirectThreePhaseArgs {
  return !args.cascade;
}
