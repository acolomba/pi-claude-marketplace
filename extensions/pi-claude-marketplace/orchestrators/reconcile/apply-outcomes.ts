// orchestrators/reconcile/apply-outcomes.ts
//
// RECON-04: the per-entry outcome discriminated union
// consumed by `buildReconcileAppliedCascade`. Each variant captures one
// orchestrator call's structured result (success or failure) so the
// projection helper can fold N outcomes into one
// `ReconcileAppliedCascadeMessage` body without touching the orchestrators
// themselves.
//
// The variants split on { entity-kind, success | failed }:
//   - marketplace: add / remove
//   - plugin:      install / uninstall / enable / disable
//   - plugin:      converged (a catalog move, held move or declined move)
//   - planner-only:    source-mismatch (report-only)
//   - planner-only:    invalid-block (CFG-03 from the read pass)
//   - planner-only:    layer-marketplace-gap (LAYER-06 from the read pass)
//
// Failure variants carry `reason: Reason` (broader than ContentReason so the
// structural `"marketplace not added"` sentinel can flow through; mirrors the orchestrator
// outcome shapes). Success variants carry the minimum fields the projection
// renders.
//
// T-55-02-02 mitigation contract: this file's failure variants carry ONLY
// the closed-set `reason: Reason`. Callers MUST NOT include raw
// `error.message` in the projection input -- `outcome.reason` is the sole
// field the renderer reads.

import { isRenderablePluginKey } from "../../domain/dependencies.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import {
  DependencyCascadeError,
  DirectoryPinUnsatisfiedError,
  InstallMarketplaceAddError,
  PluginShapeError,
  StateLockHeldError,
  withoutCleanupLeaks,
  WorkflowPlacementRefusedError,
} from "../../shared/errors.ts";
import { classifyGitHostFailure } from "../../shared/git-failure-classifiers.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import { type Reason } from "../../shared/notification-types.ts";
import { narrowProbeError } from "../../shared/probe-classifiers.ts";
import {
  redactAbsolutePaths,
  redactCauseChain,
  redactedGitFailure,
  redactedRollbackPartials,
  splitDependencyPartials,
} from "../../shared/redact-absolute-paths.ts";
import { cloneNoteOf } from "../github-transport.ts";
import { narrowNotInstallableReasons } from "../plugin/install.messaging.ts";

import {
  DEPENDENCY_UNSATISFIED_ROW_REASONS,
  DEPENDENCY_VERSION_UNSATISFIED_ROW_REASONS,
} from "./reconcile.messaging.ts";

import type { Dependency } from "../../shared/concerns/soft-dep.ts";
import type {
  CloneTransportNote,
  ComponentNames,
  McpConfigNotice,
} from "../../shared/notification-types.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { Scope } from "../../shared/types.ts";
import type { CloneNoted, GitHubCloneNotes } from "../github-transport.ts";
import type { DeclarerReadFailure } from "../plugin/dependency-index.ts";
import type { EnableDegradationSignals } from "../plugin/enable-disable.ts";
import type { StagingDiagnostic } from "../plugin/staging-diagnostics.ts";
import type { UninstallRefusedError } from "../plugin/uninstall.ts";
import type { UnsatisfiedKind } from "./dependency-verdict.ts";
import type { ReconcileAppliedMsg } from "./reconcile.messaging.ts";
import type { ReconcilePlan } from "./types.ts";

export interface OutcomeBase {
  readonly scope: Scope;
  readonly marketplace: string;
  /**
   * AFILE-04: the MCP config notices the orchestrated operation behind this
   * row returned. `apply.ts` gathers them from every outcome into the one
   * notice call after the applied cascade (RECON-04). Set only when non-empty
   * (NREG-01).
   */
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
}

export interface PluginOutcomeBase extends OutcomeBase {
  readonly plugin: string;
  /** Reset with --keep-data and catalog removals preserve the data folder. */
  readonly dataKept?: true;
  /**
   * D-SI-02 / WISO-04: set by `apply`'s uninstall, marketplace remove, and
   * disable, and by reset, when the removal left a workflow file of this plugin
   * in place, because another scope claims it too. The row then says
   * `workflow kept` last. Present only when true (NREG-01).
   */
  readonly workflowKept?: true;
}

/** Marketplace add success outcome. */
export interface MpAddedOutcome extends OutcomeBase, CloneNoted {
  readonly kind: "mp-added";
}

/** Marketplace add failure outcome. */
export interface MpAddFailedOutcome extends OutcomeBase, CloneNoted {
  readonly kind: "mp-add-failed";
  readonly reason: Reason;
  /**
   * D-SG-31: the redacted chain of an add that failed on a git command, so the
   * row shows the remedy and git's output that the direct `marketplace add`
   * row shows. Omitted for any other failure (NREG-01).
   */
  readonly cause?: Error;
}

/** Marketplace remove success outcome. */
export interface MpRemovedOutcome extends OutcomeBase {
  readonly kind: "mp-removed";
}

/** Marketplace remove failure outcome. */
export interface MpRemoveFailedOutcome extends OutcomeBase {
  readonly kind: "mp-remove-failed";
  readonly reason: Reason;
}

/**
 * I1 / PR #51: orchestrated partial-cascade marketplace-remove outcome. The
 * cascade unstaged some plugins AND failed others; per-plugin children carry
 * the granular reasons (rendered as indented `⊘ <plugin> (failed) {<reason>}`
 * rows), so the marketplace header stays bare `(failed)` (mirrors the
 * standalone CMC-31 PARTIAL byte form). Distinct from `mp-remove-failed`
 * which carries an mp-level reasons brace because no plugin children attach.
 */
export interface MpRemovePartialOutcome extends OutcomeBase {
  readonly kind: "mp-remove-partial";
}

/**
 * Plugin install success outcome. `version` mirrors the resolved install
 * version (when known); `dependencies` is the closed-set `Dependency[]`
 * derived from `InstallPluginOutcome.declaresAgents` / `declaresMcp` (the
 * `McpDependency` itself, D-P3-10) / `declaresWorkflows` so the renderer's
 * `PluginInstalledMessage` arm fires soft-dep markers correctly when companion
 * extensions are unloaded.
 *
 * WR-04: the ledger-degradation signals are INHERITED from the shared shape
 * rather than re-declared here, so all three ledger-driven arms (install,
 * enable, backfill) read one vocabulary and none can be given a signal the
 * others silently lack. `orphanRewake` pushes one `orphan rewake` token onto the
 * row -- one per plugin regardless of N orphan handlers -- and moves no severity
 * channel; `hookTypeMismatch` pushes one `hook type mismatch` token the same way
 * (HTYP-01, D-RG1-02), and `hookMatcherMismatch` one `hook matcher mismatch`
 * token after it (HEVT-02, D-RG3-02); `degradedKinds` pushes one `malformed skill` /
 * `malformed command` token per kind and raises the row from `info` to
 * `warning`. A
 * degraded-but-installed component keeps the `(installed)` row: NOT
 * `(partially-installed)`, which is for DROPPED supported components.
 */
export interface PluginInstalledOutcome
  extends
    PluginOutcomeBase,
    CloneNoted,
    Pick<
      EnableDegradationSignals,
      "orphanRewake" | "hookTypeMismatch" | "hookMatcherMismatch" | "degradedKinds"
    > {
  readonly kind: "plugin-installed";
  readonly componentNames?: ComponentNames;
  readonly version?: string;
  readonly dependencies: readonly Dependency[];
  /**
   * MISS-01 / D-09-09: present only when the reload's dependency-install step
   * materialized this row's plugin to satisfy a declaration (`provenance:
   * "dependency"`); omitted otherwise (NREG-01). The reconcile projection
   * reads it to push the `dependency installed` token -- `notify.ts` composes
   * no vocabulary of its own.
   */
  readonly dependencyInstalled?: true;
  /**
   * TAGS-02: present only when this row's member fell back to its
   * current copy (`CascadeMemberOutcome.fellBackToCurrentCopy`) because no
   * release tag satisfied the closure's constraints; omitted otherwise
   * (NREG-01). Mirrors the standalone cascade's own `{dependency current
   * copy}` marker (`install-cascade.messaging.ts`) so the reload row names
   * the same fact.
   */
  readonly dependencyCurrentCopy?: true;
  /**
   * S2 / PR #51: orchestrated-mode `InstallPluginOutcome.postCommitWarnings`
   * propagated through to the reconcile cascade caller. Mirrors the
   * `import/execute.ts::installOnePlannedPlugin` pattern -- post-commit hygiene warnings
   * (data-dir mkdir deferred, agent-foreign-content preserved,
   * bridge-side soft warnings) are surfaced to the operator instead of
   * silently dropped. Standalone-mode installs swallow these per D-19-01;
   * orchestrated mode is the supported surfacing channel.
   */
  readonly postCommitWarnings?: readonly string[];
  readonly stagingWarnings?: readonly StagingWarning[];
  /** D-CPL5-07: the sentence for the optional dependencies that the user turned off. */
  readonly leftOut?: string;
}

/**
 * Plugin re-materialized in place by `apply`'s growth move (BFILL-01, D-08,
 * D-10). A recorded plugin -- any enabled one, not only a partially-installed
 * one (WCONV-01) -- whose supported set grew is re-materialized at its recorded
 * revision through the update runner (D-25, D-26); this outcome folds the
 * promotion into the single applied cascade (D-68-04 / RECON-04). `version`
 * mirrors the unchanged recorded version (a promotion is NOT an upgrade);
 * `dependencies` drives the soft-dep markers like the install arm. The required
 * `installable` is the RE-RESOLVED installability: `true` selects the
 * `(installed)` row (unsupported set now empty -> fully promoted), `false`
 * selects the `(partially-installed)` row (partial re-materialize, still degraded).
 *
 * WR-04: the growth move runs the same class of ledger the install and enable
 * arms run, so it INHERITS the same ledger-degradation signals rather than
 * declaring a narrower vocabulary of its own. Without them, a promotion of a
 * plugin whose `hooks.json` declares `rewakeMessage` without `asyncRewake: true`
 * -- or whose skill frontmatter is unparseable -- would render a clean row
 * naming neither fact, which is the contradiction the shared shape exists to
 * prevent. The dropped-kind list is NOT inherited: this arm carries the
 * `unsupported` kind list below, read off the runner's partial-degrade result.
 */
export interface PluginBackfilledOutcome
  extends
    PluginOutcomeBase,
    CloneNoted,
    Pick<
      EnableDegradationSignals,
      "orphanRewake" | "hookTypeMismatch" | "hookMatcherMismatch" | "degradedKinds"
    > {
  readonly kind: "plugin-backfilled";
  readonly componentNames?: ComponentNames;
  readonly version?: string;
  /**
   * D-PL1-09: the staging warnings of the materialization behind this row,
   * both halves; `apply` renders both halves (D-PL1-25). Set only when
   * non-empty (NREG-01).
   */
  readonly stagingWarnings?: readonly StagingWarning[];
  readonly dependencies: readonly Dependency[];
  readonly installable: boolean;
  /**
   * SEV-05 / D-69-04: the re-resolved dropped-component kinds (the
   * `partially-available` arm's component list) so the `(partially-installed)` projection
   * can populate a factual `{reasons}` brace through the shared
   * `narrowUnsupportedKinds` seam -- exactly as the `install` success row does.
   * Empty on a fully-promoted (`installable`) backfill, where the row takes the
   * `(installed)` projection and its brace carries the WCONV-03 convergence
   * marker alone.
   */
  readonly unsupported: readonly string[];
}

/** Plugin install failure outcome. */
export interface PluginInstallFailedOutcome extends PluginOutcomeBase, CloneNoted {
  readonly kind: "plugin-install-failed";
  readonly reason: Reason;
  /**
   * REC-06: the row's brace when it differs from `reason` alone: the reasons
   * `install` narrows a plugin that cannot be installed to. `reason` stays the
   * summary token (`no longer installable`). Omitted otherwise (NREG-01).
   */
  readonly reasons?: readonly ContentReason[];
  /**
   * The row's cause-chain trailer, mirroring `plugin-uninstall-failed.cause`
   * (D-05-16). RESV-06 sets it when the failure is attributable to a
   * DEPENDENCY (`reason === "dependency failed"`). MIM-03 also sets it, as a
   * redacted rebuild of the install error, when the failed install left
   * rollback partials. D-SG-31 sets it for a git failure, as the redacted
   * chain that keeps each git link, so the row shows the remedy and git's
   * output the direct install row shows, and for the install's own failed
   * marketplace add (D-MF-04), as the add's redacted chain. Every other
   * failed install leaves it unset.
   *
   * Redacted at the apply.ts push site (T-55-02-02 / T-53-02-02, D-PL6-12):
   * the closure/constraint arms build their message from `name@marketplace`
   * keys and version constraints (never a path), but a ledger failure can
   * carry one anywhere in its cause chain. `apply.ts`'s
   * `redactedDependencyCascadeError` and `shared/redact-absolute-paths.ts`'s
   * `redactCauseChain` rebuild the value's message AND its full nested cause
   * chain with every link redacted, since the renderer's depth-5
   * `causeChainTrailer` walker (`shared/errors.ts`) does not redact on its
   * own.
   *
   * GV-01: a plugin directory dependency whose listed copy falls outside its
   * dependents' ranges carries Claude Code's refusal (`version conflict`),
   * built from names, ranges and a version, never a path.
   */
  readonly cause?: Error;
  /**
   * MIM-03 / D-PL6-05: the undo steps the failed install could not finish,
   * shaped as `PluginFailedMessage.rollbackPartial`, so the row shows
   * install's per-phase rows. Each phase cause is redacted at the apply.ts
   * push site (D-PL6-12), and the raw ledger `msg` never reaches it. Omitted
   * when every undo finished (NREG-01).
   */
  readonly rollbackPartials?: readonly {
    readonly phase: string;
    readonly cause?: Error;
  }[];
}

/** Plugin uninstall success outcome. */
export interface PluginUninstalledOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-uninstalled";
  readonly reasons?: readonly ContentReason[];
  readonly cause?: Error;
  readonly version?: string;
}

/** A catalog removed a config key for a plugin that was never installed. */
export interface PluginKeyChangedOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-key-changed";
  readonly reasons: readonly ContentReason[];
  readonly cause?: Error;
}

/** Plugin uninstall failure outcome. */
export interface PluginUninstallFailedOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-uninstall-failed";
  readonly reason: Reason;
  /**
   * D-05-16: set ONLY for a REFUSED uninstall: some other record's
   * declarations could not be established (D-05-07), or the claims on the
   * plugin's workflows could not be read (D-SI-02). The projection surfaces it as the row's cause-chain
   * trailer, so a config-driven uninstall reports the same `cause:` line the
   * typed command does, naming which record could not be read. Every other
   * failed uninstall leaves it unset.
   *
   * The field OUTLIVED the dependents refusal it was introduced beside: a
   * target other plugins still declare is now removed rather than refused, and
   * the fail-closed unreadable refusal it also served still happens, so the
   * carriage is live rather than dead.
   *
   * No `redactAbsolutePaths` pass is applied here, on purpose: the refusal's
   * message is composed from `name@marketplace` keys, field paths and fixed
   * phrases, and it chains no `cause` behind it, so there is no path left for
   * the depth-5 cause-chain walker to print. The message of a refused workflow
   * removal names no path either.
   */
  readonly cause?: UninstallRefusedError | WorkflowPlacementRefusedError;
}

/**
 * Plugin enable success outcome. The setPluginEnabled enable branch re-
 * materializes the plugin via installPlugin's runInstallLedger; the
 * orchestrated outcome is `{ status: "enabled", name, version? }` plus the
 * ledger's degradation signals. The projection emits an `(installed)` plugin
 * row since `enabled` is NOT a member of `PLUGIN_STATUSES` -- the cascade
 * reuses the existing transition token because an enable IS a re-install.
 *
 * ENBL-07 / SURF-05 / WARN-01: the degradation signals are inherited from
 * `EnableDegradationSignals` rather than re-declared, so the orchestrated
 * projection cannot drift from the standalone verb -- a signal added to that
 * shape cannot be silently dropped here. Each field is omitted when empty, so
 * a clean enable adds nothing to its row (NREG-01).
 *
 * SEV-01 / D-98-02: the inherited signals include the ledger's staged-agent and
 * staged-MCP verdicts, from which `enabledRowFromOutcome` derives the row's
 * `dependencies` list -- the same derivation the standalone enable row runs. The
 * row carries no `dependencies` field of its own for that reason: the list is
 * derived from the signals, never passed in beside them.
 */
export interface PluginEnabledOutcome
  extends PluginOutcomeBase, CloneNoted, EnableDegradationSignals {
  readonly kind: "plugin-enabled";
  readonly componentNames?: ComponentNames;
  readonly version?: string;
  /**
   * D-PL1-09: the staging warnings of the materialization behind this row,
   * both halves; `apply` renders both halves (D-PL1-25). Set only when
   * non-empty (NREG-01).
   */
  readonly stagingWarnings?: readonly StagingWarning[];
}

/** Plugin enable failure outcome. */
export interface PluginEnableFailedOutcome extends PluginOutcomeBase, CloneNoted {
  readonly kind: "plugin-enable-failed";
  readonly reason: Reason;
  /**
   * The redacted failure chain when an enable leaves work to recover manually,
   * or when its re-clone failed on a git command, so the row shows the remedy
   * and git's output (D-SG-31), or a refused workflow placement, which names
   * the way out (D-SI-02).
   */
  readonly cause?: Error;
  /** Failed undo steps, with every cause redacted at the apply boundary. */
  readonly rollbackPartials?: readonly { readonly phase: string; readonly cause?: Error }[];
}

/**
 * Plugin disable success outcome. Two producers share it: the toggle path (a
 * user-declared `enabled: false` over a materialized record) and the
 * install-disabled cascade (DFEN-04 -- the install ran whole and then unstaged
 * because the plugin's own `defaultEnabled` said so). The three optional fields
 * below are what tell the two apart on the rendered row; the toggle path omits
 * all three. D-SG-22: the install-disabled cascade also carries the note of
 * the GitHub clone its install ran; a toggle disable clones nothing.
 */
export interface PluginDisabledOutcome extends PluginOutcomeBase, CloneNoted {
  readonly kind: "plugin-disabled";
  readonly version?: string;
  /**
   * DFEN-04 / OUT-01: the author-declared cause, named exactly as the
   * standalone install-disabled row names it. Without it the unattended row --
   * the COMMON one, since a hand-added bare entry is how most plugins reach
   * this path -- renders identically to a user-requested disable and says
   * nothing about why the plugin arrived inert.
   */
  readonly reasons?: readonly ContentReason[];
  /**
   * OUT-04 / D-102-10: request the trailer naming the `enable` verb. Set
   * by the install-disabled cascade for the same reason the standalone install
   * row sets it -- the user did not ask for a disable, so the row has to name
   * the remedy. The toggle path omits it: a user who declared `enabled: false`
   * does not need to be told how to undo it.
   */
  readonly enableHint?: true;
  /**
   * S2 / PR #51: orchestrated-mode `InstallPluginOutcome.postCommitWarnings`,
   * propagated exactly as the sibling `plugin-installed` arm propagates them.
   * `installPlugin` collects these AFTER the state commit and gates none of
   * them on the disabled verdict, so a permission error on `pluginDataDir` or a
   * preserved foreign agent file is just as real here -- the data dir and the
   * foreign file are both still on disk.
   */
  readonly postCommitWarnings?: readonly string[];
  /** D-CPL5-07: the sentence for the optional dependencies that the user turned off. */
  readonly leftOut?: string;
}

/**
 * LOAD-01: the load-time check disabled this plugin, because a dependency it
 * declares is not satisfied in the same scope.
 *
 * It is a separate arm from `plugin-disabled` rather than three more optional
 * fields on it, because the two report different facts. A toggle disable
 * carried out what the user declared and reaches the desired state; this one
 * carried out a consequence the user did not ask for and leaves the desired
 * state unreached, so it renders at warning severity with a remedy the toggle
 * row has nothing to say about.
 *
 * `dependency`, `unsatisfied` and `range` are the remedy's inputs. The
 * discriminant is named `unsatisfied` because `kind` already discriminates the
 * outcome union itself.
 */
export interface PluginDependencyDisabledOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-dependency-disabled";
  readonly version?: string;
  /**
   * The row's brace, stamped by the producer rather than named in the renderer
   * (`notify.ts` maps an arm to a row and composes no vocabulary of its own).
   */
  readonly reasons: readonly ContentReason[];
  /**
   * The remedy, naming the dependency and the dependent. It is built here, at
   * production time, for the same reason `plugin-uninstall-failed` carries its
   * refusal: the row renders a sentence the orchestrator composed, and the
   * renderer composes none.
   *
   * T-06-01: every key the message interpolates is cleared by `remedyParty`
   * first, and it chains NO nested cause, so the renderer's chain walk -- which
   * does not redact on its own -- has no raw message behind it to print.
   */
  readonly cause: Error;
}

/**
 * One party of a remedy sentence: the key in quotes when it is renderable, and
 * the caller's key-less noun phrase when it is not.
 *
 * T-06-02: both keys reach the sentence from a STATE record, so neither is
 * token-validated by arrival alone. The dependent is
 * `${plugin}@${marketplace}` of the recorded declarer. The dependency is the
 * declared name -- token-validated -- joined to a marketplace that is the
 * declaration's own only when the declaration named one; a declaration that
 * named none inherits the DECLARING RECORD's marketplace name
 * (`dependency-index.ts::readRecordDeclarations`), which is bounded only by
 * `assertSafeName`. `assertSafeName` admits `"`, `,`, spaces and bidi
 * controls, so an unchecked key could close a quote and forge the rest of the
 * line, which the cause-chain renderer neither redacts nor escapes.
 */
function remedyParty(key: string, keyless: string): string {
  return isRenderablePluginKey(key) ? `"${key}"` : keyless;
}

/**
 * The remedy sentence for one unsatisfied declaration, in the three shapes
 * LOAD-01 pins, transcribed from the upstream wording rather than paraphrased.
 *
 * Each party is quoted only after `remedyParty` clears it. The row's own
 * subject already names the held-down plugin, so the key-less form stays
 * actionable. T-06-05: the verdict already bounded the declared ranges once,
 * so the range is printed verbatim; a second bound would cut the bounded text
 * and replace its true overflow count.
 */
function dependencyRemedy(held: {
  readonly marketplace: string;
  readonly plugin: string;
  readonly dependency: string;
  readonly kind: UnsatisfiedKind;
  readonly range?: string;
}): string {
  const dependency = remedyParty(held.dependency, "the declared dependency");
  const dependent = remedyParty(`${held.plugin}@${held.marketplace}`, "this plugin");
  switch (held.kind) {
    case "missing":
      return `Install ${dependency} or uninstall ${dependent}`;
    case "disabled":
      return `Enable ${dependency} or uninstall ${dependent}`;
    case "out-of-range":
      // The verdict carries a range on this kind. One that arrives without it
      // still names the remedy's two parties, rather than rendering an empty
      // constraint the operator cannot act on.
      return held.range === undefined
        ? `Update ${dependency} or uninstall ${dependent}`
        : `Update ${dependency} to satisfy ${held.range}, or uninstall ${dependent}`;
  }
}

/**
 * The row's brace for one unsatisfied kind.
 *
 * The version arm carries its own token because its remedy is a different kind
 * of instruction -- move an existing plugin's version, rather than install or
 * enable a missing one -- and the two upstream error codes it mirrors are
 * likewise a pair. The missing and disabled arms share the first token: both
 * name a dependency that is not usable at all.
 */
function dependencyRowReasons(kind: UnsatisfiedKind): readonly ContentReason[] {
  return kind === "out-of-range"
    ? DEPENDENCY_VERSION_UNSATISFIED_ROW_REASONS
    : DEPENDENCY_UNSATISFIED_ROW_REASONS;
}

/**
 * Build the load-time disable outcome for one held-down plugin.
 *
 * It lives beside the shape rather than inside the apply step, on the
 * `dependenciesFromInstall` precedent: which optional fields a given
 * unsatisfied kind carries is the arm's own contract, so the one place that
 * fills them sits next to the interface that declares them.
 *
 * The parameter is the planned entry's shape structurally rather than by name:
 * `types.ts` already imports this module for `PerEntryOutcome`, so naming
 * `PlannedDependencyDisable` here would close an import cycle.
 */
export function dependencyDisabledOutcome(
  held: {
    readonly scope: Scope;
    readonly marketplace: string;
    readonly plugin: string;
    readonly dependency: string;
    readonly kind: UnsatisfiedKind;
    readonly range?: string;
  },
  version: string | undefined,
): PluginDependencyDisabledOutcome {
  return {
    kind: "plugin-dependency-disabled",
    scope: held.scope,
    marketplace: held.marketplace,
    plugin: held.plugin,
    ...(version !== undefined && { version }),
    reasons: dependencyRowReasons(held.kind),
    cause: new Error(dependencyRemedy(held)),
  };
}

/**
 * APPLY1-01: the disable `apply` makes after its catalog cascade, when a move
 * that did not land leaves a plugin's range unmet. The remedy names the move
 * that failed: the plugin's own (`own-move`), or the dependency's, which also
 * takes `{dependency failed}` (`dependency-failed`). A move that landed and
 * still leaves the range unmet is an ordinary LOAD-01 disable.
 */
export function cascadeDisabledOutcome(
  held: Parameters<typeof dependencyDisabledOutcome>[0],
  version: string | undefined,
  failed: "own-move" | "dependency-failed",
): PluginDependencyDisabledOutcome {
  const dependent = remedyParty(`${held.plugin}@${held.marketplace}`, "this plugin");
  const dependency = remedyParty(held.dependency, "the declared dependency");
  return {
    ...dependencyDisabledOutcome(held, version),
    ...(failed === "own-move"
      ? {
          cause: new Error(
            `The update of ${dependent} did not install; run apply again once it can, or uninstall ${dependent}`,
          ),
        }
      : {
          reasons: ["dependency failed"],
          cause: new Error(
            `${dependency} did not update; run apply again once it can, or uninstall ${dependent}`,
          ),
        }),
  };
}

/** Plugin disable failure outcome. */
export interface PluginDisableFailedOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-disable-failed";
  readonly reason: Reason;
  /**
   * D-SI-02: set only when the disable was refused because the claims on the
   * plugin's workflows could not be read. The message names no path.
   */
  readonly cause?: Error;
}

/**
 * REC-05: a recorded plugin whose declarations could not be established, so the
 * load-time dependency check did not run for the scope (D-05-07). The plugin
 * stays installed and loading; `reason` names the fault and `cause` is the
 * walk's fixed-phrase line (T-05-04).
 *
 * DLS-01: the same row reports an enabled plugin its marketplace no longer
 * lists, with `not in manifest` and upstream's `plugin-not-found` words as the
 * cause (`delisted-plugins.ts`), whether or not the walk could read it.
 *
 * D-PG10-25 / D-PO1-08: the same row reports an enabled plugin whose recorded
 * options do not parse or whose saved values cannot be read, with `unreadable`,
 * and one with a saved value that does not fit its option, with `invalid
 * options`. No cause holds a saved value.
 */
export interface PluginDeclarerUnreadableOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-declarer-unreadable";
  readonly reason: DeclarerReadFailure | "invalid options";
  readonly cause: Error;
}

/**
 * D-08 / D-12 / D-13: one catalog move's row in `apply`'s report -- `(updated)`
 * for a realized move, the `(skipped) {dependents constrain}` and
 * `(partially-upgradable)` warning rows for a blocked one, and `(failed)` with
 * its closed-set reason for a move that failed to materialize. The row is
 * composed where the move's verdict is read (`notify.ts`), so the blocked rows
 * share their bytes with the rows `pending` lists; the projection pushes it
 * as is.
 */
export interface PluginConvergedOutcome extends PluginOutcomeBase {
  readonly kind: "plugin-converged";
  readonly row: ReconcileAppliedMsg;
  /**
   * D-PL1-09: the staging warnings of the materialization behind this row,
   * both halves; `apply` renders both halves (D-PL1-25). Set only when
   * non-empty (NREG-01).
   */
  readonly stagingWarnings?: readonly StagingWarning[];
}

/**
 * Source-mismatch outcome from `planReconcile`. Report-only: apply.ts does
 * NOT drive an orchestrator for these; the planner surfaces them on the
 * cascade as a `(failed) {source mismatch}` mp row with an optional plugin
 * child carrying the offending plugin name (mirrors the pending projection).
 *
 * The four per-cause variants mirror `PlannedSourceMismatch`: each carries
 * only the fields its diagnostic renders. The `marketplace` field on the
 * first three variants is the renderable mp-name subject; on
 * `malformed-plugin-key` the subject is `rawKey` instead, NOT a punned
 * `marketplace` (preserves the type-level "this is the user's typo, not a
 * real marketplace name" contract).
 */
export type SourceMismatchOutcome =
  | {
      readonly kind: "source-mismatch";
      readonly cause: "source-mismatch";
      readonly scope: Scope;
      readonly marketplace: string;
    }
  | {
      readonly kind: "source-mismatch";
      readonly cause: "unknown-stored";
      readonly scope: Scope;
      readonly marketplace: string;
    }
  | {
      readonly kind: "source-mismatch";
      readonly cause: "dangling-reference";
      readonly scope: Scope;
      readonly marketplace: string;
      readonly plugin: string;
    }
  | {
      readonly kind: "source-mismatch";
      readonly cause: "malformed-plugin-key";
      readonly scope: Scope;
      readonly rawKey: string;
    };

/**
 * Derive the renderable subject (the marketplace-block key name) from a
 * `SourceMismatchOutcome`. For source-mismatch / unknown-stored /
 * dangling-reference the subject is `marketplace`; for malformed-plugin-key
 * the subject is `rawKey`. Centralising the derivation here gives the
 * renderers one subject rule across the four causes.
 */
export function sourceMismatchOutcomeSubject(outcome: SourceMismatchOutcome): string {
  return outcome.cause === "malformed-plugin-key" ? outcome.rawKey : outcome.marketplace;
}

/**
 * Source-mismatch and dangling-reference rows from the planner are NOT
 * actionable at apply time -- they surface as `(failed) {source mismatch}`
 * marketplace rows (with an optional plugin child for dangling references).
 * Routing them through the same per-entry outcome accumulator keeps the
 * projection a single seam. Each planner cause lifts its renderable fields
 * onto the matching `SourceMismatchOutcome` arm; the renderer derives the
 * subject through `sourceMismatchOutcomeSubject`.
 */
export function sourceMismatchOutcomes(plan: ReconcilePlan): PerEntryOutcome[] {
  return plan.sourceMismatches.map((m): SourceMismatchOutcome => {
    switch (m.cause) {
      case "source-mismatch":
        return {
          kind: "source-mismatch",
          cause: "source-mismatch",
          scope: m.scope,
          marketplace: m.marketplace,
        };
      case "unknown-stored":
        return {
          kind: "source-mismatch",
          cause: "unknown-stored",
          scope: m.scope,
          marketplace: m.marketplace,
        };
      case "dangling-reference":
        return {
          kind: "source-mismatch",
          cause: "dangling-reference",
          scope: m.scope,
          marketplace: m.marketplace,
          plugin: m.plugin,
        };
      case "malformed-plugin-key":
        return {
          kind: "source-mismatch",
          cause: "malformed-plugin-key",
          scope: m.scope,
          rawKey: m.rawKey,
        };
    }
  });
}

/**
 * Invalid-config outcome from the per-scope read pass (CFG-03). Carries
 * the file BASENAME in `basename` so the projection renders
 * `⊘ <basename> [<scope>] (failed) {invalid manifest}` -- the absolute
 * path is NEVER in the outcome (T-55-02-01 / T-53-02-02). The field is
 * `basename`, not the punned `marketplace` used by mp-level outcomes, so
 * the type system makes the "this is a file name, not a marketplace name"
 * contract explicit.
 */
export interface InvalidBlockOutcome {
  readonly kind: "invalid-block";
  readonly scope: Scope;
  readonly basename: string;
  /**
   * Closed-set reason. The CFG-03 read-pass arm hard-codes the literal
   * `"invalid manifest"`; the state-load throw arm passes the value through
   * `classifyReadPassThrow` (apply.ts) which yields `"lock held"`,
   * `"unparseable"`, or another `narrowProbeError` token.
   */
  readonly reason: ContentReason;
  /**
   * I5 / PR #51: optional path-redacted diagnostic. When set, the projection
   * surfaces it as a synthetic plugin-row cause-chain trailer (depth-5 walker)
   * so the operator sees WHY the file is invalid (EACCES vs JSON-parse vs
   * specific schema key) instead of bare `{invalid manifest}`. Absolute
   * paths MUST already be stripped via `redactAbsolutePaths` BEFORE wrapping
   * into this Error -- T-53-02-02 / T-55-02-01 information-disclosure
   * mitigation.
   */
  readonly cause?: Error;
}

/**
 * LAYER-06 / D-MF-03: a layer that declares a plugin whose marketplace only the
 * other layer declares, from the per-scope read pass. It stops the scope's
 * reload as an invalid layer config does. `basename` is the layer config's
 * BASENAME (T-55-02-01), and `cause` names the plugins and the repair. The
 * projection renders the file as a block header with no status and one failed
 * row under it, so the tally counts the one error once, as `pending` does.
 */
export interface LayerMarketplaceGapOutcome {
  readonly kind: "layer-marketplace-gap";
  readonly scope: Scope;
  readonly basename: string;
  readonly cause: Error;
}

/**
 * RST-06: the base config that the reset wrote from an earlier release's state
 * before its rebuild. `basename` names the file and never a path (T-55-02-01).
 * The cascade renders it as the file's block header with the status `added`,
 * which the success tally counts once.
 */
export interface ConfigWrittenOutcome {
  readonly kind: "config-written";
  readonly scope: Scope;
  readonly basename: string;
}

/**
 * RECON-04: the per-entry outcome union consumed by
 * `buildReconcileAppliedCascade`. Single source of truth for the apply-time
 * outcomes the projection knows how to fold.
 */
export type PerEntryOutcome =
  | MpAddedOutcome
  | MpAddFailedOutcome
  | MpRemovedOutcome
  | MpRemoveFailedOutcome
  | MpRemovePartialOutcome
  | PluginInstalledOutcome
  | PluginBackfilledOutcome
  | PluginInstallFailedOutcome
  | PluginKeyChangedOutcome
  | PluginUninstalledOutcome
  | PluginUninstallFailedOutcome
  | PluginEnabledOutcome
  | PluginEnableFailedOutcome
  | PluginDisabledOutcome
  | PluginDependencyDisabledOutcome
  | PluginDisableFailedOutcome
  | PluginDeclarerUnreadableOutcome
  | PluginConvergedOutcome
  | SourceMismatchOutcome
  | InvalidBlockOutcome
  | LayerMarketplaceGapOutcome
  | ConfigWrittenOutcome;

// ───────────────────────────────────────────────────────────────────────────
// Throw classification and the install-outcome dependency derivation, moved
// from apply.ts. The apply pass and the read pass narrow throws into the same
// closed set, so the classifiers sit beside the outcome shapes they feed
// rather than inside one of their callers (FLOW-09).
// ───────────────────────────────────────────────────────────────────────────

/**
 * I6 / PR #51: closed-set reason for an unexpected orchestrator throw.
 *
 * Narrows on the typed marketplace/plugin errors BEFORE falling through to
 * the generic FS/JSON probe classifier so a `StateLockHeldError` surfaces as
 * `{lock held}` and a `PluginShapeError` surfaces as its kind-mapped catalog
 * token (`not in manifest` / `already installed` / `no longer installable`)
 * instead of flattening to the misleading `{unreadable}` fallback. Mirrors
 * the instanceof ladder in `import/execute.ts::dispatchFailedOutcome`; the
 * `not-installable` and `no-longer-installable` shape kinds collapse to the
 * single `no longer installable` token. Import instead narrows them to the
 * resolver reasons `install` renders (IMP-08).
 *
 * RESV-06: a `DependencyCascadeError` is checked FIRST -- an install failure
 * attributable to one of the plugin's dependencies otherwise falls through to
 * `{unreadable}`, losing the closure/constraint arms' `name@marketplace`
 * cause entirely.
 *
 * INR-01: a git host that refused a clone reads the reason a direct install
 * reads (`classifyGitHostFailure`) before the probe fallback, which would call
 * it `{unreadable}`, and a failed marketplace add or a refused workflow
 * placement (D-SI-02) reads the reason it carries.
 * The probe fallback classifies the error behind a cleanup leak (INR-02).
 *
 * Exported for direct unit-test exercise of the closed-set mapping
 * (the function is otherwise module-private).
 */
export function classifyOrchestratorThrow(err: unknown): ContentReason {
  if (err instanceof DependencyCascadeError) {
    return "dependency failed";
  }

  if (err instanceof StateLockHeldError) {
    return "lock held";
  }

  if (err instanceof DirectoryPinUnsatisfiedError) {
    return "version conflict";
  }

  if (err instanceof InstallMarketplaceAddError || err instanceof WorkflowPlacementRefusedError) {
    return err.reason;
  }

  if (err instanceof PluginShapeError) {
    switch (err.shape.kind) {
      case "not-in-manifest":
        return "not in manifest";
      case "already-installed":
        return "already installed";
      case "not-installable":
      case "no-longer-installable":
        return "no longer installable";
    }
  }

  return classifyGitHostFailure(err) ?? narrowProbeError(withoutCleanupLeaks(err));
}

/**
 * REC-06: the reason fields of a failed install's row. A plugin that cannot be
 * installed reads the reasons `install` and `import` narrow it to
 * (`narrowNotInstallableReasons`); every other throw reads its one classified
 * reason.
 * A reason the caller already holds (a dependency's `cross-marketplace`) wins.
 */
function installFailureReasonFields(
  err: unknown,
  known?: ContentReason,
): {
  readonly reason: ContentReason;
  readonly reasons?: readonly ContentReason[];
} {
  if (known !== undefined) {
    return { reason: known };
  }

  const reason = classifyOrchestratorThrow(err);
  if (
    err instanceof PluginShapeError &&
    (err.shape.kind === "not-installable" || err.shape.kind === "no-longer-installable")
  ) {
    return {
      reason,
      reasons: narrowNotInstallableReasons(err.shape),
    };
  }

  return { reason };
}

/**
 * WR-01: closed-set reason for a per-scope read-pass throw. A concurrent
 * process holding the scope lock surfaces as `lock held`; a corrupt
 * state.json surfaces as `unparseable` (loadState wraps the JSON.parse
 * SyntaxError one level deep in `Error.cause`, so unwrap before falling back
 * to the generic probe classifier).
 */
export function classifyReadPassThrow(err: unknown): ContentReason {
  if (err instanceof StateLockHeldError) {
    return "lock held";
  }

  if (err instanceof Error && err.cause instanceof SyntaxError) {
    return "unparseable";
  }

  return narrowProbeError(err);
}

/**
 * AFILE-04: lift an orchestrated outcome's MCP config notices onto the reconcile
 * outcome built from it. The orchestrated outcomes set the member only when
 * non-empty, so an absent member stays absent (NREG-01).
 */
export function carriedMcpConfigNotices(carrier: {
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
}): Pick<OutcomeBase, "mcpConfigNotices"> {
  return carrier.mcpConfigNotices === undefined
    ? {}
    : { mcpConfigNotices: carrier.mcpConfigNotices };
}

/**
 * RESV-06 / T-55-02-02 / T-53-02-02: rebuild a dependency-cascade failure's
 * message AND its nested cause chain with every absolute path redacted, so
 * the reconcile row's cause-chain trailer (`causeChainTrailer`, which walks
 * `.cause` WITHOUT redacting) never surfaces a leaked path from a
 * dependency's own ledger failure. `key` rides along unchanged so the
 * rebuilt value is the same error, not a new one.
 */
function redactedDependencyCascadeError(error: DependencyCascadeError): DependencyCascadeError {
  const message = redactAbsolutePaths(error.message);
  const cause = redactCauseChain(error.cause);
  return cause === undefined
    ? new DependencyCascadeError(message, error.key)
    : new DependencyCascadeError(message, error.key, { cause });
}

/**
 * The cause the row of a failed install with no rollback partials carries:
 * a dependency-cascade failure's redacted rebuild (RESV-06), a directory pin's
 * refusal, built from names and ranges alone (GV-01), a refused workflow
 * placement, built from names alone (D-SI-02), the install's own failed
 * marketplace add's redacted chain (D-MF-04, D-SG-31), and otherwise a git
 * failure's redacted chain (D-SG-31). Any other failure has none.
 *
 * The add's chain shows whatever the add's reason, as the direct install row
 * shows it: the add's redacted chain is the cause this error was built with.
 */
function installFailureCause(error: Error): Error | undefined {
  if (error instanceof DependencyCascadeError) {
    return redactedDependencyCascadeError(error);
  }

  if (
    error instanceof DirectoryPinUnsatisfiedError ||
    error instanceof WorkflowPlacementRefusedError
  ) {
    return error;
  }

  if (error instanceof InstallMarketplaceAddError) {
    return redactCauseChain(error);
  }

  return redactedGitFailure(error);
}

/** `{ cause }` when `cause` is set, so an absent cause stays absent (NREG-01). */
function withCause(cause: Error | undefined): { readonly cause?: Error } {
  return cause === undefined ? {} : { cause };
}

/** The failed arm of an orchestrated install, as `installFailedOutcomes` reads it. */
export type FailedPluginInstall = Parameters<typeof carriedMcpConfigNotices>[0] & {
  readonly error: Error;
  readonly reason?: "cross-marketplace";
  readonly rollbackPartials?: readonly { readonly phase: string; readonly cause?: Error }[];
};

/**
 * MIM-03 / D-PL6-05: the row of a dependency whose undo could not finish,
 * under the dependency's own marketplace and by its bare name, as apply's
 * other dependency rows read. The key splits at its last `@`, as a plugin key
 * does (T-06-12). D-SG-22: the row names the dependency's own clone, the note
 * `notes` keeps for its key.
 */
function dependencyRollbackOutcome(
  scope: Scope,
  error: DependencyCascadeError,
  rollbackPartials: NonNullable<FailedPluginInstall["rollbackPartials"]>,
  notes: GitHubCloneNotes,
): PluginInstallFailedOutcome {
  const at = error.key.lastIndexOf("@");
  return {
    kind: "plugin-install-failed",
    scope,
    marketplace: error.key.slice(at + 1),
    plugin: error.key.slice(0, at),
    ...cloneNoteOf(notes, error.key),
    reason: "rollback partial",
    cause: redactedDependencyCascadeError(error),
    rollbackPartials,
  };
}

/** Whether `outcome` is a failed-install row of `dependency` that lists its rollback phases. */
function showsFailedDependency(
  outcome: PerEntryOutcome,
  dependency: PluginInstallFailedOutcome,
): boolean {
  return (
    outcome.kind === "plugin-install-failed" &&
    outcome.rollbackPartials !== undefined &&
    outcome.scope === dependency.scope &&
    outcome.marketplace === dependency.marketplace &&
    outcome.plugin === dependency.plugin
  );
}

/**
 * The rows of one failed install in `applyPluginInstalls` and
 * `applyDependencyInstalls`.
 *
 * MIM-03 / D-PL6-05: an install whose undo could not finish reads `(failed)
 * {rollback partial}` with the per-phase rows, as `install` does, and its
 * cause is the install error rebuilt with every link redacted (D-PL6-12).
 * When the undo that could not finish was a dependency's, the dependency gets
 * that row of its own, and the requested plugin's row reads `{dependency
 * failed}` with no cause, as `install`'s does.
 *
 * RESV-06 / D-SG-31: otherwise the row carries the cause
 * `installFailureCause` gives: a dependency-cascade failure's, a directory
 * pin's refusal (GV-01), a refused workflow placement's (D-SI-02), the
 * install's own failed marketplace add's (D-MF-04), or a git failure's, and no
 * other. Redact defensively (T-55-02-02 /
 * T-53-02-02) -- the closure/constraint arms build their message from keys and
 * version constraints alone, but a dependency's own ledger failure or a git
 * failure can carry a path anywhere in its cause chain. `causeChainTrailer`
 * walks `.cause` without redacting, so `redactedDependencyCascadeError`,
 * `redactCauseChain`, and `redactedGitFailure` rebuild the FULL chain with
 * every link redacted, instead of dropping it.
 *
 * Two installs can fail on the same dependency, so the dependency's row is
 * left out when `outcomes` already holds one that carries its rollback phases.
 * An earlier row for it without phases (its own planned install failed) does
 * not count, so this row still shows the phases.
 *
 * The undo steps of the other members the cascade had materialized ride the
 * requested plugin's row, because they belong to those members and not to the
 * dependency that failed.
 *
 * D-PL6-15: the requested plugin's row and the dependency's row are ordered by
 * name, as `install` and import order them. The order shows only when the
 * dependency comes from the requested plugin's marketplace, because rows of
 * other marketplaces go to their own blocks.
 *
 * AFILE-04: dependencies that committed before the failure rewrote the MCP
 * config, so their notices ride the requested plugin's failed row.
 *
 * D-SG-22: `notes` is the install call's own view of the run's clone notes.
 * The requested plugin's row names the clone it tried, the note kept for its
 * `<plugin>@<marketplace>`; a dependency's own row names the dependency's.
 */
export function installFailedOutcomes(
  op: { readonly scope: Scope; readonly marketplace: string; readonly plugin: string },
  result: FailedPluginInstall,
  outcomes: readonly PerEntryOutcome[],
  notes: GitHubCloneNotes,
): PluginInstallFailedOutcome[] {
  const { error, rollbackPartials = [] } = result;
  const subject = {
    kind: "plugin-install-failed",
    scope: op.scope,
    marketplace: op.marketplace,
    plugin: op.plugin,
    ...cloneNoteOf(notes, `${op.plugin}@${op.marketplace}`),
  } as const;
  if (rollbackPartials.length === 0) {
    return [
      {
        ...subject,
        ...installFailureReasonFields(error, result.reason),
        ...withCause(installFailureCause(error)),
        ...carriedMcpConfigNotices(result),
      },
    ];
  }

  if (error instanceof DependencyCascadeError) {
    const { dependency: own, others } = splitDependencyPartials(error.key, rollbackPartials);
    const requested: PluginInstallFailedOutcome = {
      ...subject,
      reason: "dependency failed",
      ...(others.length > 0 && { rollbackPartials: redactedRollbackPartials(others) }),
      ...carriedMcpConfigNotices(result),
    };
    if (own.length === 0) {
      return [requested];
    }

    const dependency = dependencyRollbackOutcome(
      op.scope,
      error,
      redactedRollbackPartials(own),
      notes,
    );
    if (outcomes.some((outcome) => showsFailedDependency(outcome, dependency))) {
      return [requested];
    }

    return [requested, dependency].sort((a, b) =>
      compareByNameThenScope(
        { name: a.plugin, scope: a.scope },
        { name: b.plugin, scope: b.scope },
      ),
    );
  }

  const phases = redactedRollbackPartials(rollbackPartials);
  const cause = redactCauseChain(error);
  return [
    {
      ...subject,
      reason: "rollback partial",
      cause,
      rollbackPartials: phases,
      ...carriedMcpConfigNotices(result),
    },
  ];
}

/**
 * D-PL1-09: lift an orchestrated outcome's staging warnings onto the reconcile
 * outcome built from it, as `carriedMcpConfigNotices` does for the notices.
 * The orchestrated outcomes set the member only when non-empty, so an absent
 * member stays absent (NREG-01).
 */
export function carriedStagingWarnings(carrier: {
  readonly stagingWarnings?: readonly StagingWarning[];
}): Pick<PluginEnabledOutcome, "stagingWarnings"> {
  return carrier.stagingWarnings === undefined ? {} : { stagingWarnings: carrier.stagingWarnings };
}

/**
 * D-SG-22: a catalog move's outcomes with the move's clone note on each row
 * that can show one and shows none yet: an installed, updated,
 * partially-installed, or failed row, and a backfill. A row that already
 * names a clone, such as the one an enable after the move ran, keeps its own.
 */
export function withMoveClone(
  outcomes: readonly PerEntryOutcome[],
  noted: CloneNoted,
): PerEntryOutcome[] {
  const clone = noted.clone;
  if (clone === undefined) {
    return [...outcomes];
  }

  return outcomes.map((outcome) => {
    if (outcome.kind === "plugin-backfilled") {
      return { clone, ...outcome };
    }

    return outcome.kind === "plugin-converged"
      ? { ...outcome, row: rowWithClone(outcome.row, clone) }
      : outcome;
  });
}

// The row with `clone` when its kind can show a clone and it names none yet.
function rowWithClone(row: ReconcileAppliedMsg, clone: CloneTransportNote): ReconcileAppliedMsg {
  switch (row.status) {
    case "installed":
    case "updated":
    case "partially-installed":
    case "failed":
      return { clone, ...row };
    case "uninstalled":
    case "disabled":
    case "skipped":
    case "partially-upgradable":
      return row;
  }
}

/**
 * D-PL1-20: the staging diagnostic of every catalog move and enable `apply`
 * made. A converged move renders under `updated`, or `update failed` when its
 * row failed; a backfill under `updated`; an enable under `enabled`. Every
 * other outcome staged nothing of its own here.
 *
 * D-PL1-07: the diagnostics follow the rows. `buildReconcileAppliedCascade`
 * orders its marketplace blocks by `compareByNameThenScope` and keeps outcome
 * order inside a block, so a stable sort on the same key gives the row order.
 */
export function stagingDiagnosticsOf(outcomes: readonly PerEntryOutcome[]): StagingDiagnostic[] {
  return outcomes
    .filter(isStagingOutcome)
    .sort((left, right) =>
      compareByNameThenScope(
        { name: left.marketplace, scope: left.scope },
        { name: right.marketplace, scope: right.scope },
      ),
    )
    .map(stagingDiagnosticOf);
}

type StagingOutcome =
  PluginInstalledOutcome | PluginConvergedOutcome | PluginBackfilledOutcome | PluginEnabledOutcome;

function isStagingOutcome(outcome: PerEntryOutcome): outcome is StagingOutcome {
  return (
    outcome.kind === "plugin-installed" ||
    outcome.kind === "plugin-converged" ||
    outcome.kind === "plugin-backfilled" ||
    outcome.kind === "plugin-enabled"
  );
}

function stagingDiagnosticOf(outcome: StagingOutcome): StagingDiagnostic {
  return {
    plugin: outcome.plugin,
    scope: outcome.scope,
    verb: stagingVerbOf(outcome),
    warnings: outcome.stagingWarnings ?? [],
  };
}

/** D-CPL5-07: a converged row that says `installed` or `disabled` is an optional dependency's. */
function convergedVerbOf(status: ReconcileAppliedMsg["status"]): StagingDiagnostic["verb"] {
  if (status === "installed" || status === "disabled") {
    return "installed";
  }

  return status === "failed" ? "update failed" : "updated";
}

function stagingVerbOf(outcome: StagingOutcome): StagingDiagnostic["verb"] {
  switch (outcome.kind) {
    case "plugin-installed":
      return "installed";
    case "plugin-converged":
      return convergedVerbOf(outcome.row.status);
    case "plugin-backfilled":
      return "updated";
    case "plugin-enabled":
      return "enabled";
  }
}
