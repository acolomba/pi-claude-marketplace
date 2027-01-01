// orchestrators/reconcile/types.ts
//
// DIFF-01 -- pure type surface for the reconcile planner.
//
// `ReconcilePlan` is the structured result of the bidirectional 9-bucket
// diff that `planReconcile(merged, state, scope, verdict)` produces. The nine
// buckets partition the union of declared marketplaces + plugins (from
// `MergedConfig`) and recorded marketplaces + plugins (from `ExtensionState`)
// into the actions the apply path takes:
//
//   1. `marketplacesToAdd`    -- declared but not recorded
//   2. `marketplacesToRemove` -- recorded but not declared
//   3. `pluginsToInstall`     -- declared+enabled but not recorded
//   4. `pluginsToUninstall`   -- recorded but not declared
//   5. `pluginsToEnable`      -- recorded-but-disabled plugins paired with
//                                a config entry that has `enabled !== false`
//                                (the recorded-but-disabled marker is the
//                                record's explicit `enabled: false` boolean
//                                alone -- see
//                                persistence/state-io.ts::isRecordedButDisabled;
//                                availability is an orthogonal axis)
//   6. `pluginsToDisable`     -- declared with `enabled === false` but
//                                still recorded
//   7. `pluginsToDependencyDisable`
//                             -- recorded plugins the load-time check holds
//                                down because a declared dependency is not
//                                satisfied in the same scope (LOAD-01); the
//                                verdict arrives precomputed (D-06-04)
//   8. `pluginsToDependencyInstall`
//                             -- missing declared dependencies of an eligible
//                                dependent, one entry per dependency key,
//                                deduplicated across declarers (MISS-01,
//                                D-09-01, D-09-02, D-09-05); the verdict
//                                arrives precomputed (D-06-04)
//   9. `sourceMismatches`     -- four per-cause planner diagnostics
//                                (`source-mismatch`, `unknown-stored`,
//                                `dangling-reference`, `malformed-plugin-key`);
//                                each variant carries only the fields its
//                                diagnostic actually renders.
//
// D-CPL5-09: keysToChange lists config-only changes beside the nine buckets.
// Every array field is `readonly` so the planner output is immutable at
// the type level and downstream consumers (notify projection, apply
// orchestrator, write-back orchestrator) cannot retroactively mutate a
// plan.
//
// `emptyReconcilePlan(scope)` is the canonical empty target used by the
// convergence proof: planning a populated state against a merged config that
// declares every marketplace and plugin the state records, each as the state
// holds it, deepEquals `emptyReconcilePlan(scope)`.

import type { MarketplaceOptions } from "../../domain/source.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { ContentReason, McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { MarketRemovalExpectation } from "../marketplace/removal-plan.ts";
import type { GitOps } from "../marketplace/shared.ts";
import type { InstallHooksRouting } from "../plugin/install-disable-cascade.ts";
import type { UninstallPluginOperation } from "../plugin/uninstall.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { CatalogChange } from "./catalog-changes.ts";
import type { ScopeSatisfactionVerdict, UnsatisfiedKind } from "./dependency-verdict.ts";

/** Planned addition of a marketplace declared in config but not recorded. */
export interface PlannedMarketplaceAdd {
  readonly scope: Scope;
  readonly marketplace: string;
  /**
   * Raw verbatim user input source string from `MergedConfigEntry.entry.source`
   * (SP-7). The apply path re-parses this through `parsePluginSource` at the
   * point of physical materialization; the planner does NOT pre-parse it.
   */
  readonly source: string;
  readonly options?: MarketplaceOptions;
  /**
   * Provenance from `MergedConfigEntry.source` so write-back can
   * target the correct physical file (`claude-plugins.json` vs
   * `claude-plugins.local.json`) without replaying the merge.
   */
  readonly configSource: "base" | "local";
}

/** Planned removal of a marketplace recorded in state but not declared. */
export interface PlannedMarketplaceRemove {
  readonly scope: Scope;
  readonly marketplace: string;
  /**
   * Recorded plugin names under this marketplace
   * (`state.marketplaces[mp].plugins` keys). The PENDING projection
   * synthesizes one `will uninstall` child row per name under the
   * marketplace's `will remove` header (D-20). These are deliberately NOT routed
   * through `pluginsToUninstall` -- the apply path cascades them internally, so
   * enumerating them there would double-bill (see `buildUninstallBucket`).
   */
  readonly plugins: readonly string[];
}

/** Planned install of a plugin declared in config but not recorded. */
export interface PlannedPluginInstall {
  readonly replaces?: string;
  /** The old record is gone, but the new name still inherits its config. */
  readonly retryReplacement?: true;
  /** Physical declaration of a replacement that must land disabled. */
  readonly disabledKey?: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
  readonly configSource: "base" | "local";
}

/** Planned uninstall of a plugin recorded in state but not declared. */
export interface PlannedPluginUninstall {
  readonly keepData?: true;
  readonly reasons?: readonly ContentReason[];
  readonly cause?: Error;
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * Planned enable of a plugin declared+enabled but locally disabled in state.
 *
 * ENBL-05: the planner detects a "currently disabled" recorded plugin through
 * `state-io.ts::isRecordedButDisabled`, which reads the explicit `enabled`
 * boolean and NOTHING else. The emptied `resources.*` arrays are a consequence
 * of disabling, never the marker, and `compatibility.installable` is an
 * orthogonal availability axis -- an earlier two-axis marker intersected both
 * and excluded exactly the disabled-partial record (ENBL-04 violation).
 *
 * When such a record is paired with a config entry that has `enabled !== false`,
 * the entry lands in this bucket so the apply path can re-materialize the
 * artifacts from cache (no network, NFR-5).
 */
export interface PlannedPluginEnable {
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * Planned disable of a plugin declared with `enabled === false` but still
 * recorded in state. The apply path removes the materialised artifacts
 * without removing the state record's version pin (D-04 / ENBL-02).
 */
export interface PlannedPluginDisable {
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * LOAD-01: a recorded plugin the load-time check holds down, because one of
 * the dependencies it declares is not satisfied in the same scope.
 *
 * Membership means "held down", not "about to change". The apply step performs
 * the enabled -> disabled transition and stamps the marker only on a record it
 * actually transitions (D-06-02), so a record a previous pass already disabled
 * stays in this bucket -- that is how LOAD-02 keeps it down -- and the step
 * leaves it alone.
 *
 * `dependency`, `kind` and `range` are the row's payload: the first
 * unsatisfied declaration in declaration order, which is the one the remedy
 * names. A declarer with several unsatisfied declarations gets ONE entry, so
 * one held-down plugin renders as one row.
 */
export interface PlannedDependencyDisable {
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
  /** `name@marketplace` of the declared dependency the scope does not satisfy. */
  readonly dependency: string;
  readonly kind: UnsatisfiedKind;
  /**
   * The declared ranges as the verdict rendered them, joined and bounded once
   * (INR-05), present only on the out-of-range kind.
   */
  readonly range?: string;
}

/**
 * MISS-01, D-09-01, D-09-05: a missing declared dependency of an eligible
 * dependent, deduplicated across every declarer that names it.
 *
 * `ranges` carries the raw per-declarer range texts, in verdict order, every
 * eligible declarer's, empty when no declarer constrained it -- the fold is
 * the install cascade's, not the planner's (T-06-10: a fold that fails is
 * unsatisfiable, never no-constraint, and one fold site is what keeps that
 * true). `requiredBy` is the first eligible declarer in verdict order, the
 * key a closure failure on this root names as its dependent. `declarers`
 * retains each eligible source key once in that order for original-edge policy.
 * `requirers` keeps, in the same order, only the declarers that carry a range,
 * which a plugin directory copy outside the ranges names (GV-01); it is
 * absent when no declarer constrained the dependency.
 */
export interface PlannedDependencyInstall {
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
  readonly ranges: readonly string[];
  readonly requiredBy: string;
  readonly declarers: readonly string[];
  readonly requirers?: readonly string[];
}

/**
 * Recorded source diverges from declared source -- four per-cause variants
 * surface distinct planner diagnostics on a single bucket. Each cause
 * carries only the fields its diagnostic actually renders; the prior fused
 * shape was overloading sentinel strings (`"<marketplace not declared>"`,
 * `"<malformed plugin key>"`) onto data fields and punning `marketplace` as
 * a raw config-key carrier. The discriminant-cut variants close those
 * misreads at the type level.
 *
 *   - `"source-mismatch"` -- both shapes are recognised; the declaration
 *      and the record describe different sources. `declaredSource` is the
 *      raw declaration string; `recordedSource` is the recorded source in
 *      stable diagnostic form (via `sourceLogical(parsePluginSource(...))`).
 *   - `"unknown-stored"` -- the stored record is in an unrecognised shape
 *      (e.g. manually edited state.json). `declaredSource` is the raw
 *      declaration string; `recordedSource` is `String(stored)` so the
 *      operator can see what the unrecognised value actually is.
 *   - `"dangling-reference"` -- a plugin entry whose
 *      `${plugin}@${marketplace}` marketplace name is NOT declared in the
 *      merged config. `marketplace` is the undeclared marketplace name and
 *      `plugin` (required) is the plugin component of the offending config
 *      key so N dangling plugins under one undeclared marketplace stay
 *      individually attributable.
 *   - `"malformed-plugin-key"` -- a declared plugin key `parsePluginKey`
 *      rejects (no `@`, leading `@`, trailing `@`). `rawKey` carries the
 *      raw config key as the renderable subject -- the entry surfaces as a
 *      `(failed)` row instead of being silently omitted. The field is
 *      `rawKey`, NOT a punned `marketplace`, so the type system enforces
 *      "this is the user's typo, not a real marketplace name".
 */
/**
 * The pair of source strings a source-disagreement carries. Named once so the
 * planner's own conflict shape and the two mismatch arms that render it share
 * one declaration instead of three spellings of the same detail.
 */
export interface PlannedSourceDetail {
  readonly declaredSource: string;
  readonly recordedSource: string;
}

export interface PlannedSourceMismatchOfSourceMismatch extends PlannedSourceDetail {
  readonly scope: Scope;
  readonly cause: "source-mismatch";
  readonly marketplace: string;
}

export interface PlannedSourceMismatchOfUnknownStored extends PlannedSourceDetail {
  readonly scope: Scope;
  readonly cause: "unknown-stored";
  readonly marketplace: string;
}

export interface PlannedSourceMismatchOfDanglingReference {
  readonly scope: Scope;
  readonly cause: "dangling-reference";
  readonly marketplace: string;
  readonly plugin: string;
}

export interface PlannedSourceMismatchOfMalformedPluginKey {
  readonly scope: Scope;
  readonly cause: "malformed-plugin-key";
  readonly rawKey: string;
}

export type PlannedSourceMismatch =
  | PlannedSourceMismatchOfSourceMismatch
  | PlannedSourceMismatchOfUnknownStored
  | PlannedSourceMismatchOfDanglingReference
  | PlannedSourceMismatchOfMalformedPluginKey;

/**
 * Derive the renderable subject (the `name` keying the
 * `(scope, name)` MarketplaceBlock) from a `PlannedSourceMismatch`. For
 * source-mismatch / unknown-stored / dangling-reference the subject is the
 * marketplace name; for malformed-plugin-key the subject is the raw config
 * key. Keeping this in one place lets the renderers stay byte-identical
 * across the four causes.
 */
export function plannedSourceMismatchSubject(mismatch: PlannedSourceMismatch): string {
  return mismatch.cause === "malformed-plugin-key" ? mismatch.rawKey : mismatch.marketplace;
}

/**
 * DIFF-01 result -- the structured output of `planReconcile`. The nine
 * action buckets are mutually exclusive at the (scope, marketplace,
 * plugin?) tuple level (a single entity is in at most one bucket).
 */
export interface ReconcilePlan {
  readonly keysToChange?: readonly CatalogChange[];
  readonly scope: Scope;
  readonly marketplacesToAdd: readonly PlannedMarketplaceAdd[];
  readonly marketplacesToRemove: readonly PlannedMarketplaceRemove[];
  readonly pluginsToInstall: readonly PlannedPluginInstall[];
  readonly pluginsToUninstall: readonly PlannedPluginUninstall[];
  readonly pluginsToEnable: readonly PlannedPluginEnable[];
  readonly pluginsToDisable: readonly PlannedPluginDisable[];
  readonly pluginsToDependencyDisable: readonly PlannedDependencyDisable[];
  readonly pluginsToDependencyInstall: readonly PlannedDependencyInstall[];
  readonly sourceMismatches: readonly PlannedSourceMismatch[];
}

/**
 * Canonical empty-plan factory. The deferred convergence proof
 * uses this as the `deepEqual` target.
 */
export function emptyReconcilePlan(scope: Scope): ReconcilePlan {
  return {
    scope,
    marketplacesToAdd: [],
    marketplacesToRemove: [],
    pluginsToInstall: [],
    pluginsToUninstall: [],
    pluginsToEnable: [],
    pluginsToDisable: [],
    pluginsToDependencyDisable: [],
    pluginsToDependencyInstall: [],
    sourceMismatches: [],
  };
}

// ───────────────────────────────────────────────────────────────────────────
// The `/claude:plugin apply` options and the step seams its tests inject.
// ───────────────────────────────────────────────────────────────────────────

/**
 * The LOAD-01 marker write, as the dependency-disable step calls it: the
 * records it just flipped, in the scope it flipped them in.
 */
export type DependencyDisableStamp = (
  scope: Scope,
  transitioned: readonly PlannedDependencyDisable[],
) => Promise<void>;

/**
 * Puts a deferred record's pin back to what `before` recorded, in the
 * scope its failed enable left it, for the plugin named `key`.
 */
export type DeferredPinRestore = (
  scope: Scope,
  key: string,
  before: ExtensionState,
) => Promise<void>;

/** An installed plugin that still names a dependency marked for removal. */
export interface RemovalImpact {
  readonly holder: string;
  readonly dependency: string;
  readonly enabled: boolean;
}

/** Pending keeps these identities in memory and sends only the report to Pi. */
export interface PendingReview {
  readonly targets: ReadonlySet<string>;
  readonly affected: readonly RemovalImpact[];
  readonly layers: ReadonlyMap<string, "base" | "local">;
  readonly removals: ReadonlyMap<string, MarketRemovalExpectation>;
}

export interface ApplyReview {
  readonly scopes: ReadonlyMap<Scope, PendingReview>;
  readonly onReviewNeeded: (scope: Scope) => void;
}

/**
 * RECON-01..05 options bundle. When `scope` is omitted, applyReconcile fans
 * out across BOTH scopes project-first (mirrors
 * `pending.ts::pendingReconcile`'s scope fan-out).
 */
export interface ApplyReconcileOptions {
  /** Shared by the marketplace adds of one headless autoapply. */
  readonly marketplaceSignal?: AbortSignal;
  readonly review?: ApplyReview;
  readonly ctx: NotificationContext;
  /**
   * D-05 / D-07: the run the `apply` command, or an autoapply load (AAP-02),
   * opens before the pass. The reconcile-applied cascade renders from its
   * soft-dependency snapshot.
   */
  readonly run: NotificationRun;
  /** Project-scope cwd (ignored for the user scope). */
  readonly cwd: string;
  /** Lifecycle-owned route effects shared with registered hook callbacks. */
  readonly hooksRouting: InstallHooksRouting;
  /** Lifecycle-owned completion cache shared with command completion reads. */
  readonly completionCache: CompletionCache;
  readonly scope?: Scope;
  /**
   * D-12 injection seam threaded into `addMarketplace` for RECON-03 network
   * soft-fail tests. Production callers (index.ts) omit and the default
   * `DEFAULT_GIT_OPS` from `marketplace/shared.ts` applies. The seam is
   * narrow on purpose: only `addMarketplace` touches the network at apply
   * time (NFR-5; the install / uninstall / enable / disable orchestrators
   * are local-only by construction). Tests inject a failing `gitOps.clone`
   * to drive the soft-fail-per-entry proof without real network.
   */
  readonly gitOps?: GitOps;
  /**
   * D-12-style injection seam for the uninstall child. Production callers
   * (index.ts) omit it and `createNodeUninstallPlugin(hooksRouting,
   * completionCache)` applies. A test injects an observing wrapper around the
   * real operation to prove how many passes the D-05-16 retry loop takes: a
   * refused or converged child call touches no other injectable collaborator,
   * so the per-entry invocation count is the only observable that separates
   * one pass from two.
   */
  readonly uninstallPlugin?: UninstallPluginOperation;
  /**
   * D-12-style injection seam for the LOAD-01 marker write. Production callers
   * (index.ts) omit it and `apply.ts::stampDependencyDisabled` applies.
   *
   * The seam exists because the step's EMISSION POINT is a contract a test
   * cannot otherwise reach: each disable row is pushed as its disable commits,
   * BEFORE the stamp the `runScopeIsolated` wrapper can turn into a single
   * `state.json` row. Moving the pushes back below the stamp loses every row of
   * a disable that already happened, and no other observable separates the two
   * orderings -- the stamp and the `setPluginEnabled` write that precedes it
   * take the same lock and write the same file, so an external `chmod` or lock
   * hold fails the disable instead of the stamp.
   */
  readonly stampDependencyDisabled?: DependencyDisableStamp;
  /**
   * D-PG10-25: injection seam for the MCP load step. Production callers
   * (index.ts) omit it and the option hold-back runs; a pi-subagents child's
   * load passes a step that does nothing (D-MB-12). The seam exists because
   * the step's call position is a contract no file layout distinguishes: it
   * runs once per scope after the read pass and before the plan is applied,
   * also when the scope's config is invalid, and never after a read pass that
   * threw. Its NFR-2 isolation is the other contract: a throwing step becomes
   * a failed row in the scope's cascade, naming `mcp-adapter.json` or the
   * `state.json` it read, and never escapes `applyReconcile`.
   */
  readonly mcpLoadStep?: McpLoadStep;
}

/**
 * D-PG10-25: one scope's input to the MCP load step. The step appends the MCP
 * config facts of the files it wrote to `notices`, which collect both scopes
 * and go out through `notifyMcpConfigNotices` (IL-2). The types live here,
 * beside the options that inject the step, so the step's modules and
 * `apply.ts` share them without an import back (FLOW-09).
 */
export interface McpLoadStepInput {
  readonly scope: Scope;
  readonly cwd: string;
  readonly notices: McpConfigNotice[];
}

/** D-PG10-25: the MCP load step of a scope's reconcile pass. */
export type McpLoadStep = (input: McpLoadStepInput) => Promise<void>;

/**
 * Per-scope read-pass result. `plan` is undefined when CFG-03 aborted the
 * scope (the apply path SKIPS the planner for that scope -- invalid input
 * is never coerced to an empty desired-state diff, which would render as a
 * mass-uninstall).
 */
export interface ScopeReadResult {
  readonly reviewNeeded?: true;
  readonly catalogChanges?: readonly CatalogChange[];
  readonly plan: ReconcilePlan | undefined;
  /** CFG-03 + state-load failure rows surfaced from the read pass. */
  readonly invalidOutcomes: readonly PerEntryOutcome[];
  /**
   * DLS-01: the read-pass state snapshot, carried out so the closing step can
   * report a recorded plugin its marketplace no longer lists. Undefined for a
   * pristine scope (no state.json) and for a CFG-03 abort.
   */
  readonly state?: ExtensionState;
  /**
   * LOAD-01: the satisfaction verdict computed inside the locked read pass,
   * over the same snapshot the planner saw. Carried out so the apply pass can
   * report a declarer whose declarations could not be established -- the
   * planner turns that arm into an empty bucket and has nothing left to say
   * about it. Undefined for a pristine scope and for a CFG-03 abort, where no
   * record was walked.
   */
  readonly verdict?: ScopeSatisfactionVerdict;
  /**
   * APPLY1-01: the enables of records held down for a dependency that wait on
   * a catalog move; `plan.pluginsToEnable` leaves them out, and `apply` runs
   * them once the moves they wait on land.
   */
  readonly deferredEnables?: readonly PlannedPluginEnable[];
  /**
   * D-PL2-16: the enables of records that wait on an install the plan
   * schedules. `enable` refuses a record whose closure holds an uninstalled
   * member, so `apply` runs them after its missing-dependency install.
   */
  readonly enablesAfterInstalls?: readonly PlannedPluginEnable[];
}
