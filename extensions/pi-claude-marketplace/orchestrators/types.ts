// orchestrators/types.ts
//
// Cross-orchestrator types (D-06). Sits at the ROOT of
// `orchestrators/` so marketplace/update.ts and plugin/update.ts both
// import from here without an
// orchestrators/marketplace ↔ orchestrators/plugin cycle. Mirrors
// D-01's escalation note about a future BridgeOps<Prep, Target>
// belonging at this same path.

import { type ComponentNames, type ContentReason } from "../shared/notification-types.ts";

import type { ScopedLocations } from "../persistence/locations.ts";
import type { ActiveMcpImplementation, NotificationContext } from "../platform/pi-api.ts";
import type { McpDependency } from "../shared/concerns/soft-dep.ts";
import type { CleanupFailure } from "../shared/errors.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type {
  CloneTransportNote,
  McpConfigNotice,
  PluginDisabledMessage,
  PluginFailedMessage,
  PluginInstalledMessage,
  PluginPartiallyInstalledMessage,
  PluginUpdatedMessage,
  PluginUpdateSkippedMessage,
} from "../shared/notification-types.ts";
import type { DegradeKind } from "../shared/notify-reasons.ts";
import type { DiscoveryWarning, StagingWarning } from "../shared/staging-warnings.ts";
import type { Scope } from "../shared/types.ts";
import type { RollbackPartial } from "../transaction/phase-ledger.ts";
import type { PluginTransportContext } from "./github-transport.ts";
import type { LedgerDegradationSignals } from "./plugin/shared.ts";
import type { otherScopeWorkflowClaims } from "./workflow-claims.ts";

export interface ReinstallOutcomeBase {
  readonly name: string;
  readonly marketplace: string;
  readonly scope: Scope;
}

export interface ReinstallReinstalledOutcome extends ReinstallOutcomeBase {
  readonly partition: "reinstalled";
  readonly componentNames?: ComponentNames;
  readonly version: string;
  /**
   * UPR-03: the version the record held before the reinstall. The row shows
   * the move from it to `version` only when the revision moved (D-18-08 as
   * amended), so a repair at the recorded revision keeps its single version.
   */
  readonly fromVersion: string;
  /**
   * UPR-02: the full sha of the record the reinstall read and of the
   * candidate, each omitted when that side has none (a path source), so a
   * path reinstall's outcome shape is unchanged (NREG-01).
   */
  readonly fromCommit?: string;
  readonly toCommit?: string;
  /**
   * WLIF-06: the reinstall's new source did not re-place at least one workflow
   * envelope the record named, so the command that envelope registered is still
   * live for the session. The row composer turns this into the
   * `{stale workflow command}` token and takes the info -> warning raise.
   *
   * Omitted when nothing was retired, so a clean reinstall's outcome shape --
   * and its rendered bytes -- are unchanged (NREG-01). A boolean rather than
   * the retired names: the remedy is the same reload whichever command it was,
   * and the generated names never reach a rendered row.
   */
  readonly staleWorkflowCommand?: boolean;
  /**
   * D-RG17-17: the user passed `--keep-data`, so the row says `data kept`.
   * Omitted under the deletion default (NREG-01).
   */
  readonly dataKept?: true;
  /** The new version committed but Pi could not remove its saved data. */
  readonly dataCleanupFailed?: true;
  /**
   * D-18-06 / D-18-08: the component kinds the reinstall left out because its
   * source now resolves partially-available, carried from the shared runner's
   * `updated` outcome. `newlyDegraded` is true when the record left nothing
   * out before, which raises the row to `warning`. Omitted for a clean
   * candidate (NREG-01).
   */
  readonly partialDegrade?: {
    readonly kinds: readonly string[];
    readonly newlyDegraded: boolean;
  };
  /**
   * D-18-07: the constraint gate's disclosure when a dependent's range chose
   * what landed, carried from the shared runner's `updated` outcome. The row
   * reads `fellBackToCurrentCopy`, as update's row does. Omitted for an
   * unconstrained reinstall (NREG-01).
   */
  readonly constraint?: UpdateConstraintDisclosure;
  /**
   * D-99-02c: the GENERATED NAMES the reinstall staged. The `Names`
   * suffix keeps them spelled apart from the same-subject presence FLAGS on
   * `LedgerDegradationSignals` (`plugin/shared.ts`), which carry a count
   * verdict only. A name list and a boolean answer different questions --
   * `which resources were written` versus `does the row declare the
   * companion` -- so the two must not be confusable at a producer or a
   * consumer site.
   */
  readonly stagedAgentNames: readonly string[];
  readonly stagedMcpServerNames: readonly string[];
  /**
   * D-PL1-18: mirrors the shared runner's `resourcesChanged`. The reinstall
   * row keeps `needsReload: true` (the byte-pinned D-03/D-06 row), so no
   * renderer reads it.
   */
  readonly resourcesChanged: boolean;
  /**
   * CMC-13: per-row soft-dep predicate inputs. `declaresAgents` and
   * `declaresWorkflows` are `true` iff the plugin's resolved manifest declared
   * the kind AND it was actually staged at reinstall time (the orchestrator
   * already tracks `stagedAgentNames.length > 0` /
   * `resources.workflows.length > 0` per-outcome). D-P3-10: `declaresMcp` is
   * the `McpDependency` the plugin's declared servers give, naming the MCP
   * implementations that run every server, or `false` when none runs one.
   * These fields surface through the typed outcome so cascade rendering
   * (`PluginCascadeRow.declaresAgents` / `.declaresMcp` /
   * `.declaresWorkflows`) consumes the
   * effective-state-at-render-time signal without re-deriving from the
   * staged-name arrays at the renderer site.
   *
   * MSG-SD-3: per-row markers fire on `(reinstalled)` rows only. These
   * flags live ONLY on this reinstalled arm; the `(skipped)` and
   * `(failed)` arms do not declare them at all, because the renderer
   * narrows on the partition discriminator and never reads soft-dep flags
   * for those rows.
   *
   * CMC-13: required fields (not optional) so every reinstalled
   * outcome producer populates the predicate EXPLICITLY rather than
   * relying on `undefined ~= false`. The closed type enforces the contract
   * at compile time; the `tsc --noEmit` gate catches any forgotten emitter
   * on every CI run.
   */
  readonly declaresAgents: boolean;
  readonly declaresMcp: McpDependency | false;
  readonly declaresWorkflows: boolean;
  /**
   * WARN-01 / WR-04 / D-86-03: the component kinds whose SOURCE frontmatter
   * could not be parsed and which re-materialized in degraded form. Without
   * this the reinstall row renders clean over a reinstall that just degraded a
   * component -- the contradiction the install and enable arms already avoid
   * by carrying the same signal. (`apply`'s growth move, which re-materializes
   * a grown plugin, reads the update runner's own `degradedKinds`.) Omitted
   * when nothing degraded, so a clean reinstall's outcome shape is unchanged
   * (NREG-01).
   */
  readonly degradedKinds?: readonly DegradeKind[];
  readonly notes?: readonly string[];
  /**
   * D-141-03 / D-PL1-11: the DISCOVERY half of this reinstall's staging
   * warnings, typed, carried separately from `notes`.
   *
   * `notes` folds the discovery messages and the maintenance warnings behind a
   * `warning: ` prefix for orchestrated consumers, so a reader cannot tell
   * them apart again. The hygiene half is not carried: reinstall takes only
   * the discovery half of the shared runner's `stagingWarnings`.
   * `reinstallPlugins` needs exactly the discovery half to render after its
   * cascade, and the boundary forces the carrier: the warnings originate
   * inside the shared runner while the rows are not rendered until
   * `renderReinstallPartitionAndNotify` at the very end of `reinstallPlugins`,
   * so a diagnostic fired from inside the runner would print the detail
   * BEFORE the row it explains.
   *
   * Populated only on the `render: "none"` arm, the same arm that populates
   * `notes`. The self-rendering `render !== "none"` arm leaves this undefined
   * and surfaces NO discovery diagnostic of its own: no production caller
   * reaches that arm, so its duplicate copy of the `surfaceDiscoveryWarnings`
   * call was deleted rather than maintained against a surface nothing
   * exercises. Anything that makes that arm reachable again has to render the
   * discovery half itself -- do not read this field's absence there as the
   * warnings being handled some other way.
   * Omitted when empty, so a clean reinstall's outcome shape is unchanged
   * (NREG-01).
   */
  readonly discoveryWarnings?: readonly DiscoveryWarning[];
  /**
   * AFILE-04 / AFILE-02: the MCP config file notices from this reinstall's
   * MCP commit. The outcome carries them because the rows render after the
   * shared runner finishes. A consumer routes them through
   * `notifyMcpConfigNotices`. Populated only on the `render: "none"` arm, and
   * omitted when there are none (NREG-01).
   */
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
}

export interface ReinstallSkippedOutcome extends ReinstallOutcomeBase {
  /** What the catalog says about this absent plugin. */
  readonly catalogNote?: string;
  readonly partition: "skipped";
  readonly notes: readonly string[];
  /**
   * D-18-07: the shared runner's typed skip reasons, such as `dependents
   * constrain`, whose holders ride on `notes`. Absent for reinstall's own
   * `already disabled` skip, whose `notes` the messaging narrows. A target
   * the scope does not record is a failure, not a skip (UPR-04).
   */
  readonly reasons?: readonly ContentReason[];
}

export interface ReinstallFailedOutcome extends ReinstallOutcomeBase {
  readonly partition: "failed";
  readonly notes: readonly string[];
  /**
   * UPR-03: whatever the shared runner knew of the move the reinstall
   * attempted -- the record's and the candidate's versions and shas. Each is
   * absent when that side is unknown, as on a failure before any candidate
   * exists (NREG-01).
   */
  readonly fromVersion?: string;
  readonly toVersion?: string;
  readonly fromCommit?: string;
  readonly toCommit?: string;
  /**
   * CMC-16 / CMC-11: structural failure-class tag
   * consumed by `outcomeToCascadePluginMessage`'s closed-set Reason mapping. When the
   * orchestrator catches a `ManualRecoveryError` (thrown by the bridges'
   * leak-on-rollback path), it sets `failureClass: "manual-recovery"` so
   * the cascade row renders `(failed) {rollback partial}` without
   * substring-matching the ES-5 `notes` text. Omitted on
   * non-manual-recovery failures; the cascade renderer falls back to
   * `narrowReason` on `notes` for those.
   */
  readonly failureClass?: "manual-recovery";
  /**
   * pre-narrowed closed-set `Reason[]` produced at
   * the throw/catch site instead of substring-matching the opaque
   * `composeErrorWithCauseChain(err)` text downstream. Mirrors the
   * `PluginUpdateOutcome.reasons` precedent (CR-06 / NFR-7). When
   * present, `outcomeToCascadePluginMessage` prefers `reasons[0]` over
   * `narrowReasons(notes)`; when absent, the substring narrow
   * is used (for fixtures that build outcomes without
   * `reasons`). Populated by `reinstall-record.ts` so an
   * EACCES / EPERM / ENOENT failure renders as the matching closed
   * Reason (`permission denied` / `source missing`) rather than the
   * permissive `not in manifest` default. Typed `ContentReason` (TYPE-02):
   * the structural `marketplace not added` marker is never a per-plugin outcome reason.
   */
  readonly reasons?: readonly ContentReason[];
  /**
   * LAYER-04 / CFG-03: set for a named reinstall's layer refusal. Its
   * message is the row's cause line, built from fixed text and safe names or
   * a file's basename. FLR-01: also set for a held state lock, whose cause
   * line names the lock file the way the uninstall row does (D-01), and for
   * an unreadable dependency walk, whose message names the record it could
   * not read (D-18-17). Every other failure keeps its text in `notes` only,
   * because that text is not prepared for a rendered cause line.
   */
  readonly cause?: Error;
  /**
   * D-18-10: one child per bridge whose commit or finalize failed, as update
   * renders them. Set only for a commit or finalize failure, whose `cause` is
   * the swap's aggregate error.
   */
  readonly rollbackPartial?: readonly {
    readonly phase: UpdatePhaseBridge;
    readonly cause: Error;
  }[];
  /**
   * AFILE-04: the MCP config file notices of a commit or finalize failure
   * that came after the MCP commit had rewritten the file. The swap does not
   * restore that file, so the user still needs to hear what changed in it.
   * Omitted when there are none (NREG-01).
   */
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
  /**
   * D-PL1-11 / D-PL1-14: the DISCOVERY half of the staging warnings the
   * failed reinstall prepared before it failed, rendered after the cascade
   * with `reinstall failed`. Omitted when empty (NREG-01).
   */
  readonly discoveryWarnings?: readonly DiscoveryWarning[];
}

export type ReinstallPluginOutcome =
  ReinstallReinstalledOutcome | ReinstallSkippedOutcome | ReinstallFailedOutcome;

/**
 * D-10-17a: the user-visible residue of the update constraint gate, carried
 * required-but-nullable (never optional, see `constraint` below) by every
 * outcome that can report it. Both fields are REQUIRED inside this
 * sub-object, on the `partialDegrade` precedent (`PluginUpdateUpdatedOutcome`
 * above): the sub-object travels whole or not at all, so no site can produce
 * a disclosure with only one of its two facts filled.
 */
export interface UpdateConstraintDisclosure {
  /** The composed cause line: the effective range and the plugins holding it. */
  readonly disclosure: string;
  /**
   * Whether the tree that landed is the marketplace's CURRENT copy rather
   * than a tag the range selected -- the fact `{dependency current copy}`
   * names on the success row.
   */
  readonly fellBackToCurrentCopy: boolean;
}

/**
 * Bridge identifier for `PluginUpdateFailedOutcome.phaseFailures` on the
 * update path. Promoted to a named type so callers and tests don't repeat
 * the literal union inline. (Distinct from the free-form
 * `PluginFailedMessage.rollbackPartial[].phase` label, which also carries the
 * install path's `phase3a` / `phase3b` tokens.)
 */
export type UpdatePhaseBridge = "skills" | "commands" | "agents" | "hooks" | "mcp" | "workflows";

/**
 * CMC-17 / MSG-RP-1: per-phase rollback-partial child
 * carried on the `(failed)` partition when phase-3a aggregation occurred.
 */
export interface UpdatePhaseFailure {
  readonly phase: UpdatePhaseBridge;
  readonly msg: string;
  readonly cleanupFailures?: readonly CleanupFailure[];
}

/**
 * UPR-02 / UPR-03: the revisions a materialization moves between, read by the
 * row composers. Each commit is optional on its own: a path source records
 * none, and a switch between source kinds has one on one side only.
 */
export interface RevisionMove {
  readonly componentNames?: ComponentNames;
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly fromCommit?: string;
  readonly toCommit?: string;
}

/** One dependency's staging warnings, kept with the row owner that produced them. */
export interface DependencyStagingDiagnostic {
  readonly plugin: string;
  readonly scope: Scope;
  readonly verb: "installed" | "updated" | "update failed";
  readonly warnings: readonly StagingWarning[];
}

export interface PluginUpdateBase {
  readonly name: string;
  /**
   * CMC-13: required on every partition.
   * The renderer narrows on the partition discriminator (`(updated)` is
   * the only partition that emits the soft-dep marker per MSG-SD-3), but
   * the explicit field keeps every producer honest at compile time.
   * D-P3-10: `declaresMcp` is the plugin's `McpDependency`, or `false`.
   */
  readonly declaresAgents: boolean;
  readonly declaresMcp: McpDependency | false;
  readonly declaresWorkflows: boolean;
  /**
   * UPD-DEP-D1: one row per dependency the update installed, enabled or moved
   * for its new version, or the row of the dependency that refused it. They
   * render beside this plugin's row in its marketplace block, named by their
   * full keys as install's cascade rows are. Omitted when there are none
   * (NREG-01).
   */
  readonly dependencyRows?: readonly UpdateDependencyRow[];
  /** D-PL10-16: dependency warnings retain their member identity through an update. */
  readonly dependencyStagingDiagnostics?: readonly DependencyStagingDiagnostic[];
  /**
   * D-SG-22: the transport note of the GitHub clone this update ran, which
   * the autoupdate cascade's row shows under it. Only the autoupdate seam
   * (`PluginUpdateFn`) sets it, from the target's own view of the run's
   * notes; the direct update reads its own notes and leaves it unset. Absent
   * when the update cloned nothing over GitHub (NREG-01).
   */
  readonly clone?: CloneTransportNote;
}

/** UPD-DEP-D1: a dependency a move changed, with the row that reports it. */
export interface MovedDependency {
  readonly key: string;
  readonly name: string;
  readonly marketplace: string;
  readonly row: UpdateDependencyRow;
}

/**
 * D-CPL5-07: a row for an optional dependency of a plugin this run changed:
 * installed, landed off, or left out. Its step moves no installed plugin.
 */
export type OptionalDependencyRow =
  | PluginInstalledMessage
  | PluginPartiallyInstalledMessage
  | PluginDisabledMessage
  | PluginUpdateSkippedMessage
  | PluginFailedMessage;

/**
 * UPD-DEP-D1: a row for a dependency an update or install changed for the
 * plugin it named: installed or enabled, moved, or the one that refused it.
 * The rows of its optional dependencies join them.
 */
export type UpdateDependencyRow = OptionalDependencyRow | PluginUpdatedMessage;

/**
 * `(updated)` partition. `fromVersion` and `toVersion`
 * are REQUIRED here -- the orchestrator transitioned the install record
 * from one to the other. `stagedAgentNames` / `stagedMcpServerNames` are the
 * names of resources that were actually written during the update
 * (WR-04 / RH-5 input).
 *
 * WR-12 / D-99-03: INHERITS `LedgerDegradationSignals` rather than declaring a
 * private `degradedKinds` of its own. `update` stages through the same skills
 * and commands bridges as install, enable and reinstall, so it degrades a
 * component the same way and must report it the same way; inheriting means a
 * signal added to that shape reaches this outcome instead of silently missing
 * from the one verb that redeclared it. Every member arrives OPTIONAL, so a
 * clean update's outcome shape is unchanged (NREG-01).
 *
 * WR-01: inheriting a signal is only half the claim -- the verb has to POPULATE
 * and RENDER it, or the shape promises a reach the rows do not have. Four of
 * the eight are live here (`degradedKinds`, `orphanRewake`, `hookTypeMismatch`,
 * `hookMatcherMismatch`); the other four are pinned `never` below because this outcome already spells
 * the same facts in its own fields, and two spellings of one fact on one type
 * is what D-99-02c's rename set out to remove.
 */
export interface PluginUpdateUpdatedOutcome extends PluginUpdateBase, LedgerDegradationSignals {
  readonly partition: "updated";
  readonly componentNames?: ComponentNames;
  readonly fromVersion: string;
  readonly toVersion: string;
  /**
   * UPR-02: the full sha of the record the preflight read and of the
   * candidate, each omitted when that side has none (a path source), so a
   * path update's outcome shape is unchanged (NREG-01). The row composer
   * decides whether a row shows them.
   */
  readonly fromCommit?: string;
  readonly toCommit?: string;
  /**
   * D-99-02c: generated NAMES, spelled apart from the same-subject presence
   * flags on `LedgerDegradationSignals` (`plugin/shared.ts`). While both
   * shapes spelled these members the same way, a `readonly string[]` member
   * collided with an optional `boolean` one, so this outcome could not
   * extend the signal shape at all.
   */
  readonly stagedAgentNames: readonly string[];
  readonly stagedMcpServerNames: readonly string[];
  /**
   * D-PL1-18: true when the record's inventory before the swap or the staged
   * inventory after it holds any skill, prompt, agent, MCP server or workflow,
   * because a reload must pick those up. Hooks are re-routed in process and do
   * not count.
   */
  readonly resourcesChanged: boolean;
  /**
   * WLIF-06: the update's new version withdrew or renamed at least one workflow
   * the record named, so the command that envelope registered is still live for
   * the session -- the host exposes no unregister call. A FOURTH independent
   * degradation axis on this partition, read by the shared leaf row composer,
   * which turns it into the `{stale workflow command}` token and raises the row
   * to `warning`: the update was carried out, but the desired state is not
   * reached until the reload.
   *
   * The axis travels on the outcome rather than being computed at the row,
   * because both update cascades share one row composer and neither of them
   * holds the pre-update record the difference is taken against.
   *
   * Omitted when nothing was retired, so a clean update's outcome shape is
   * unchanged (NREG-01).
   */
  readonly staleWorkflowCommand?: boolean;
  /**
   * D-CPL5-07: the sentence for the optional dependencies of the new version
   * that stay out because the user removed or turned them off. The row shows
   * it behind its other sentences.
   */
  readonly leftOut?: string;
  /**
   * WR-01: the four inherited signals this verb spells elsewhere, pinned to
   * `never` so a producer cannot populate a second spelling of a fact the
   * outcome already carries. `never` still satisfies the inherited optional
   * `boolean` / `McpDependency` / `string[]`, so the inheritance itself is
   * untouched and a signal ADDED to `LedgerDegradationSignals` tomorrow still
   * lands here unpinned -- which is the property the inheritance exists for.
   *
   *  - the inherited `unsupported` array is `partialDegrade.kinds` here, which
   *    pairs the dropped kinds with the `newlyDegraded` verdict that makes them
   *    actionable.
   *  - `stagedAgents` is the presence half of `stagedAgentNames`, already
   *    reduced to the required `declaresAgents` predicate above, and
   *    `stagedMcpServers` is the plugin's `McpDependency`, already carried by
   *    `declaresMcp` (D-P3-10). The workflows counterpart rides
   *    `declaresWorkflows` for the same reason.
   */
  readonly unsupported?: never;
  readonly stagedAgents?: never;
  readonly stagedMcpServers?: never;
  readonly stagedWorkflows?: never;
  /**
   * FSTAT-07 / D-66-04 / SEV-03 / D-69-01: the partial-degrade signal for a
   * `--partial` update whose candidate re-resolved `partially-available`. Present
   * atomically -- both fields travel together or the whole sub-object is absent
   * -- so a consumer can never see a `newlyDegraded` flag without the `kinds`
   * that make it meaningful. Absent when the candidate resolved fully
   * `installable`; the cascade then renders the normal `(updated)` row.
   *
   * `kinds` are the unsupported component kinds carried on the candidate's
   * `partially-available` resolver arm. Non-empty flips the success row to
   * `(partially-installed)` with the dropped-component detail (the same derived
   * signal the list deriver reads), so a partial update reports its true realized
   * state.
   *
   * `newlyDegraded` is `true` when this partially-degrading update NEWLY degrades a
   * previously-clean plugin -- the plugin's PERSISTED `compatibility.unsupported`
   * was EMPTY before the update applied. Read from the prior install record in
   * `preflightUpdate` (no new tracking, no schema change). The marketplace
   * autoupdate cascade renderer reads it to raise the `(partially-installed)` row to
   * `warning` (a silent auto-update degradation is actionable); an
   * already-degraded re-degrade (prior `partially-available` non-empty) stays `info`.
   * The manual `update --partial` renderer ignores it -- the explicit opt-in stays
   * info unconditionally (SEV-01), so the warning fires ONLY on the autoupdate
   * surface.
   */
  readonly partialDegrade?: {
    readonly kinds: readonly string[];
    readonly newlyDegraded: boolean;
  };
  /**
   * D-PL1-10: the bridge staging warnings this update's prepare produced, both
   * halves, tagged, in bridge order (skills, commands, agents, mcp,
   * workflows). The direct update and reinstall render the discovery half
   * after their rows (D-PL1-07, D-141-03); the cascades render both halves
   * (D-PL1-25).
   *
   * The outcome is the carrier because the update path puts a boundary
   * between a warning and the row it qualifies: the warnings originate inside
   * the three-phase runner, while the direct path renders no row until
   * `renderUpdateCascadeAndNotify` at the very end of `updatePlugins`. A
   * diagnostic fired from inside the runner would print the detail BEFORE
   * that row.
   *
   * Omitted when empty, so a clean update's outcome shape is unchanged
   * (NREG-01).
   */
  readonly stagingWarnings?: readonly StagingWarning[];
  /**
   * PKD-02 / D-PL9-14: the package step's note, which `stagingWarnings` also
   * holds as a discovery warning. Every verb renders it from there (D-PL1-07,
   * D-PL1-25); dependency moves render no staging warnings, so they read this
   * field alone. Omitted when the step had nothing to say (NREG-01).
   */
  readonly packageNote?: string;
  /**
   * D-10-17a: the constraint gate's disclosure, forwarded from the
   * preflight's `PreparedPluginUpdate.constraint` by a plain assignment --
   * `update-swap.ts`'s `updated`-outcome literal is the SINGLE justified
   * consumer of that slot. REQUIRED-BUT-NULLABLE (never `constraint?:`), so
   * under `exactOptionalPropertyTypes` a construction site that forgets this
   * member is a compile error rather than a silent omission -- the
   * `fellBackToCurrentCopy` sub-field on its own only stops a HALF-FILLED
   * disclosure, not an omitted one. `undefined` for an unconstrained update;
   * `{ fellBackToCurrentCopy: true }` names the `{dependency current copy}`
   * row (D-10-15).
   */
  readonly constraint: UpdateConstraintDisclosure | undefined;
  /**
   * AFILE-04 / AFILE-02: the MCP config file notices from this update's MCP
   * commit. The outcome carries them because the rows render after the
   * three-phase runner finishes. A consumer routes them through
   * `notifyMcpConfigNotices`. Omitted when there are none (NREG-01).
   */
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
}

/**
 * `(unchanged)` partition. The resolved version
 * matched the install record version exactly; nothing was written.
 * `fromVersion === toVersion` is documented here on both fields for
 * outcome aggregators that want to display a `vX → vX` slot.
 */
export interface PluginUpdateUnchangedOutcome extends PluginUpdateBase {
  readonly partition: "unchanged";
  readonly fromVersion: string;
  readonly toVersion: string;
  /**
   * D-10-13 / D-10-17a: the ceiling disclosure -- the effective range and its
   * holders, when the plugin is already at the highest version its
   * dependents admit. Built directly at the two `unchanged` construction
   * sites in `update-preflight.ts`, where the gate verdict is already in
   * scope; never read off `PreparedPluginUpdate.constraint`, which has
   * exactly one other consumer. REQUIRED-BUT-NULLABLE (never `constraint?:`)
   * for the same compile-time-omission reason as the `updated` partition's
   * member. `undefined` for an unconstrained up-to-date plugin.
   */
  readonly constraint: UpdateConstraintDisclosure | undefined;
}

/**
 * `(skipped)` partition. `fromVersion` is optional --
 * preflight skipped paths (marketplace-missing / record-missing) have no
 * install record to read a version from; the manifest-skipped paths
 * (entry-missing / entry-invalid / no-longer-installable) do. `reasons`
 * is REQUIRED on skipped and carries the `ContentReason[]` values emitted
 * by the live membership, transport/auth, degradation, installability,
 * disabled, unchanged, and typed/phase-failure producers. `notes` carries
 * the free-form cause-chain text consumed by the notify trailer.
 *
 * XSURF-03: `partialUpgradable` marks the partially-upgradable manual update-decline
 * (the resolver verdict was `partially-available`, so `--partial` could degrade-update
 * it). The projection flips ONLY this arm to the `partially-upgradable` token; the
 * discriminant is a dedicated field, NOT the reason string, so the degrade
 * reason can carry the list-consistent kinds instead of `no longer
 * installable`. A decline that `--partial` cannot help, an `unavailable`
 * verdict, leaves it unset.
 */
export interface PluginUpdateSkippedOutcome extends PluginUpdateBase {
  /** What the catalog says about this absent plugin. */
  readonly catalogNote?: string;
  readonly partition: "skipped";
  readonly fromVersion?: string;
  readonly notes: readonly string[];
  readonly reasons: readonly ContentReason[];
  readonly partialUpgradable?: boolean;
  /** D-CPL5-08: why the plugin can no longer be installed. */
  readonly refusal?: string;
}

/**
 * `(failed)` partition. `fromVersion` / `toVersion`
 * are optional -- catch sites that don't have version context (e.g. a
 * marketplace-not-found cascade catch in `cascadeAutoupdates`) leave
 * them undefined. `notes` is REQUIRED (the composed cause-chain text
 * for the notify trailer). `reasons` and `phaseFailures` are optional
 * structured supplements consumed by the cascade renderer; when
 * neither is set the consumer falls back to the notes
 * substring parse.
 *
 * `cause?: Error` carries the raw thrown error
 * (only populated by the cascadeAutoupdates catch where the error is
 * in scope) so the `outcomeToCascadePluginMessage` mapper can attach
 * it to `PluginFailedMessage.cause` for the per-plugin 4-space-indent
 * cause-chain trailer. Producers that don't have the original
 * Error instance (e.g. failed outcomes built by plugin/update.ts) leave
 * this undefined; the renderer simply omits the trailer.
 */
export interface PluginUpdateFailedOutcome extends PluginUpdateBase {
  readonly partition: "failed";
  readonly fromVersion?: string;
  readonly toVersion?: string;
  /**
   * UPR-03: the full shas of the move a failure after the candidate
   * attempted, each omitted when that side has none (NREG-01).
   */
  readonly fromCommit?: string;
  readonly toCommit?: string;
  readonly notes: readonly string[];
  readonly reasons?: readonly ContentReason[];
  readonly phaseFailures?: readonly UpdatePhaseFailure[];
  readonly cleanupFailures?: readonly CleanupFailure[];
  readonly cause?: Error;
  /**
   * AFILE-04 / AFILE-02: the MCP config file notices from an MCP commit that
   * succeeded before a later bridge or the finalize failed. A consumer routes
   * them through `notifyMcpConfigNotices` after the failure row. Omitted when
   * there are none (NREG-01).
   */
  readonly mcpConfigNotices?: readonly McpConfigNotice[];
  /**
   * D-PL1-10 / D-PL1-14: the tagged staging warnings of the handles the
   * failed update prepared, both halves, in bridge order. The direct update
   * renders the discovery half after the failure row, and the cascades render
   * both halves (D-PL1-25). Omitted when empty (NREG-01).
   */
  readonly stagingWarnings?: readonly StagingWarning[];
}

/**
 * Discriminated union on `partition`. The
 * discriminated union makes partition-specific fields (fromVersion /
 * toVersion on updated; phaseFailures on failed) STRUCTURALLY
 * unreachable on the wrong partition, so the renderer cannot read
 * `outcome.fromVersion!` from a skipped outcome without a narrow.
 *
 * Each partition variant carries `declaresAgents` / `declaresMcp` /
 * `declaresWorkflows` via the shared `PluginUpdateBase` base (CMC-13 required
 * fields; `declaresMcp` is an `McpDependency` or `false`, D-P3-10).
 */
export type PluginUpdateOutcome =
  | PluginUpdateUpdatedOutcome
  | PluginUpdateUnchangedOutcome
  | PluginUpdateSkippedOutcome
  | PluginUpdateFailedOutcome;

/**
 * D-05 function-injection seam. (`marketplace update` with
 * `record.autoupdate === true`) calls this once per installed plugin
 * during the autoupdate cascade. `orchestrators/plugin/update-flow.ts` ships
 * the real composed operation; tests inject a mock. The
 * `index.ts` barrel performs the registration-time wiring.
 */
export type PluginUpdateFn = (
  plugin: string,
  marketplace: string,
  scope: Scope,
) => Promise<PluginUpdateOutcome>;

/**
 * D-PL2-09: a row the missing-dependency step reports after a marketplace
 * add: one `(installed) {dependency installed}` row per materialized member,
 * the `(failed)` row of a refused install (D-PL2-11), or the `state.json`
 * `(failed)` row of a scope read that threw (D-PL2-20).
 */
export type ScopeDependencyInstallRow =
  PluginInstalledMessage | PluginDisabledMessage | PluginUpdateSkippedMessage | PluginFailedMessage;

/** D-PL2-09: one scope's missing-dependency step, as the add that ran it asks for it. */
export interface ScopeDependencyInstallRequest {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  /** The scope the command targeted; the step reads and installs in it only (SC-1, D-29). */
  readonly scope: Scope;
  readonly cwd: string;
  /** Keeps the planned installs the caller serves, such as those of the added marketplace. */
  readonly select: (install: {
    readonly plugin: string;
    readonly marketplace: string;
    readonly declarers: readonly string[];
  }) => boolean;
  /**
   * D-SG-18: the transport context of the command that runs the step, so a
   * command that runs the step for several marketplaces, beside its own
   * plugin updates, probes once. A step whose request carries none makes one
   * of its own.
   */
  readonly transportContext?: PluginTransportContext;
}

/**
 * D-PL2-09: the rows of the installs the step ran, or of its read that threw
 * (D-PL2-20), and the MCP config notices its installs produced.
 */
export interface ScopeDependencyInstallResult {
  readonly rows: readonly ScopeDependencyInstallRow[];
  readonly stagingDiagnostics?: readonly {
    readonly plugin: string;
    readonly scope: Scope;
    readonly verb:
      | "installed"
      | "updated"
      | "reinstalled"
      | "enabled"
      | "install failed"
      | "update failed"
      | "reinstall failed";
    readonly warnings: readonly StagingWarning[];
  }[];
  readonly mcpConfigNotices: readonly McpConfigNotice[];
}

/**
 * D-PL2-09 / D-PL2-10 function-injection seam: `apply`'s missing-dependency
 * step over one scope. `marketplace add`, `bootstrap` and the autoupdate
 * cascade receive it as a parameter, because BLOCK C and the
 * add -> operations -> install-outcome -> add cycle forbid them to import
 * `reconcile/apply.ts`, which ships the real operation. The extension
 * factory (`index.ts`) wires it through `createScopeDependencyInstall`.
 */
export type ScopeDependencyInstallFn = (
  request: ScopeDependencyInstallRequest,
) => Promise<ScopeDependencyInstallResult>;

/**
 * D-26: one catalog move `apply` materializes. `cwd` is explicit, because the
 * project scope is the command's, not the process's. `partial` admits a
 * partially-available candidate, and the caller sets it only for a record
 * already installed partial (`installable: false`).
 */
export interface PluginConvergeTarget {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly cwd: string;
  readonly partial: boolean;
  /**
   * D-P3-13: the MCP implementation of the run `apply` planned the move under,
   * so the runner judges the candidate's MCP servers as the plan did.
   */
  readonly mcpImplementation: ActiveMcpImplementation;
  /**
   * D-10 / D-25: a growth-only move re-materializes the recorded revision, so
   * the runner does not skip a candidate at the recorded revision. A plugin
   * whose supported component set grew gets the components it lacked.
   */
  readonly rematerialize: boolean;
  /**
   * APPLY1-01 / WR-3: what the runner calls to collect clones once a pin
   * moves. `apply` defers the collection for a held-down record until its
   * enable is known, so a failed enable can restore the pin's copy; the
   * runner's own collector applies when absent.
   */
  readonly cleanupClones?: (locations: ScopedLocations) => Promise<unknown>;
  /**
   * D-SG-19: the GitHub transport context of the command that runs the move,
   * so every move of one run follows one probe. Absent, the converge entry
   * makes one for the call.
   */
  readonly transportContext?: PluginTransportContext;
  /**
   * D-SI-02: reads the workflow names the other claimants hold. Absent, the
   * move reads them with `otherScopeWorkflowClaims`.
   */
  readonly readWorkflowClaims?: typeof otherScopeWorkflowClaims;
}

/**
 * D-26: the runner entry `apply` drives for a catalog move. It runs the shared
 * runner `update` uses, never reinstall, which would delete the plugin data
 * directory and overwrite user-edited agents. Like `PluginUpdateFn`, it answers
 * every failure as a `failed` outcome and throws only an invalid GitHub base
 * override (GHB-03).
 */
export type PluginConvergeFn = (target: PluginConvergeTarget) => Promise<PluginUpdateOutcome>;

// ───────────────────────────────────────────────────────────────────────────
// It moved here from the install flow owner to join its three siblings. Leaving it in the
// orchestrator meant install.messaging.ts could not name the type its own
// failure classifier returns without importing back into install-flow.ts, which
// would close a cycle (FLOW-09).
// ───────────────────────────────────────────────────────────────────────────

/**
 * Parsed (plugin, marketplace) options bundle. PI-1 / RH-1 / RH-2 parse is
 * the edge layer's responsibility; this orchestrator entrypoint
 * accepts already-parsed strings + the resolved scope.
 *
 * `run` is REQUIRED -- `notify(ctx, run, message)` reads the command run's
 * soft-dep snapshot (D-05). Resolve composes per-row
 * `{requires pi-subagents}` / `{requires pi-mcp-adapter}` markers from the per-row
 * `dependencies: readonly Dependency[]` declaration combined with that
 * snapshot. Making `run` optional would force a runtime branch the type
 * checker cannot reason about.
 *
 * SNM-04 / D-15-02: the `"installed"` variant carries REQUIRED
 * `dependencies: readonly Dependency[]` (the closed-set
 * `"agents" | McpDependency | "workflows"` per SNM-04). The orchestrator
 * derives the array at the success-return site from
 * `installCtx.stagedAgentNames.length > 0` (-> `"agents"`), the
 * `McpDependency` of the resolution's declared servers (itself, D-P3-10), and
 * `installCtx.stagedWorkflowNames.length > 0` (-> `"workflows"`); the
 * `declaresAgents`/`declaresMcp`/`declaresWorkflows` predicates on
 * `InstallPluginOutcome`
 * remain (consumed by `orchestrators/import/execute.ts` for its
 * cascade-row composition) -- NFR-7's discriminated-outcome contract
 * is unchanged.
 *
 * IN-07 / D-98-01: the `installed` arm INTERSECTS the shared
 * `LedgerDegradationSignals` shape rather than re-declaring the ledger's
 * degradation fields, so the enable branch and this one read ONE vocabulary for
 * the same ledger run. Each field is omitted when empty, so a clean install's
 * outcome shape is unchanged (NREG-01).
 *
 * WR-03: the intersection EXCLUDES the three staged-count verdicts, and every
 * field it keeps is populated below. WR-11: the type operator is an EXCLUSION,
 * so it cannot state that second half on its own -- a signal added to the shared
 * shape would widen this arm with a field nothing here writes. The key set is
 * pinned bidirectionally by `COMPAT-01: the install outcome inherits exactly the
 * signals installPlugin populates` in
 * `test/architecture/compat-01-no-expansion.test.ts`, which stops compiling on
 * either a widening or a narrowing. Each field of the shared shape is optional,
 * so intersecting all six never made a missing one a compile error -- it only
 * advertised `stagedAgents` / `stagedMcpServers` / `stagedWorkflows` that
 * `installPlugin` never writes, which a consumer reads as `undefined` and takes
 * for "no agents staged". Those two facts already ride the REQUIRED `declaresAgents` /
 * `declaresMcp` / `declaresWorkflows` predicates below (consumed by
 * `orchestrators/import/execute.ts`
 * and the reconcile projection), so excluding the optional twins removes a
 * duplicate vocabulary rather than a signal. The dropped-component
 * `unsupported` kind list stays and is populated: an install admitted through
 * the partial gate drops component kinds, and an outcome silent about them would
 * contradict the `(partially-installed)` row `list` renders one command later --
 * the same contradiction the shared shape exists to prevent on the enable side.
 */
export type InstallPluginOutcome =
  | ({
      readonly status: "installed";
      readonly componentNames?: ComponentNames;
      readonly resourcesChanged: boolean;
      readonly declaresAgents: boolean;
      readonly declaresMcp: McpDependency | false;
      readonly declaresWorkflows: boolean;
      /**
       * The resolved install version, as the standalone rows render it. An
       * orchestrated caller has no other way to fill the version slot its own
       * projection carries on every comparable row. Not a
       * `LedgerDegradationSignals` member, so the COMPAT-01 key-set pin is
       * undisturbed.
       */
      readonly version: string;
      /** Post-commit warnings collected in orchestrated mode instead of firing individually. */
      readonly postCommitWarnings?: readonly string[];
      /**
       * DFEN-04: the install ran to completion and then unstaged, because the
       * plugin's own `defaultEnabled` declaration said so -- the record is
       * `enabled: false` and nothing the plugin declares is on disk. Omitted
       * otherwise (NREG-01). The reconcile cascade reads it so its projection
       * can report the truthful disabled row instead of `(installed)` over a
       * disabled record. Not a `LedgerDegradationSignals` member, so the
       * COMPAT-01 key-set pin (which covers only the intersection with that
       * shape) is undisturbed.
       */
      readonly landedDisabled?: true;
      /**
       * D-04-07: the plugin was already recorded as another plugin's
       * dependency, and this install promoted that record to a direct install
       * rather than installing anew. `resourcesChanged` says whether the
       * promotion re-materialized a disabled record. Omitted for a fresh
       * install (NREG-01). An orchestrated caller reads it to describe the row
       * as a promotion, since its own snapshot may pre-date the record: an
       * import whose earlier entry's cascade recorded the dependency sees no
       * record at its call site. Not a `LedgerDegradationSignals` member, so
       * the COMPAT-01 key-set pin is undisturbed.
       */
      readonly promoted?: true;
      /**
       * AFILE-04 / AFILE-02: the MCP config file notices this install raised.
       * A standalone install has already shown them; an orchestrated caller
       * routes them through `notifyMcpConfigNotices`. Omitted when there are
       * none (NREG-01). Not a `LedgerDegradationSignals` member, so the
       * COMPAT-01 key-set pin is undisturbed.
       */
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
      /**
       * UPD-DEP-D1: the recorded dependencies the install moved into range
       * first, and their own closures' rows, each a complete update. An
       * orchestrated caller reports them (`apply` folds them into its rows).
       * Omitted when nothing moved (NREG-01).
       */
      readonly movedDependencies?: readonly MovedDependency[];
      /**
       * UPD-DEP-D1 / WR-3: the dependencies an install after a dependency
       * plan installed or re-enabled together with the plugin, so `import`
       * lists every change the install made. Omitted when the install needed
       * no plan or landed none (NREG-01).
       */
      readonly dependencyInstalls?: readonly MovedDependency[];
      /**
       * D-CPL5-07: the rows of the optional dependencies this install brought or
       * left out, each named by its full key. Omitted when there are none.
       */
      readonly optionalRows?: readonly OptionalDependencyRow[];
      /**
       * D-CPL5-07: the sentence for the optional dependencies that the user
       * removed or turned off, for the plugin's own row. Omitted when there are
       * none.
       */
      readonly leftOut?: string;
      /** All declined optional dependency keys, including those on nested rows, for import. */
      readonly leftOutKeys?: readonly string[];
    } & Omit<LedgerDegradationSignals, "stagedAgents" | "stagedMcpServers" | "stagedWorkflows">)
  | {
      /**
       * Collapsed failure shape. All failure variants (`already-installed`,
       * `unavailable`, `uninstallable`, `unexpected-failure`) map here.
       * `error` is the typed dispatch surface -- consumers narrow on
       * `instanceof PluginShapeError` and `.shape.kind` to recover the
       * specific failure class. `cause` is `error` as text: its message
       * followed by its cause chain, as `formatOrchestratedCause` writes it.
       */
      readonly status: "failed";
      readonly error: Error;
      readonly cause: string;
      /**
       * REC-06: the undo steps the failed install's own ledger could not
       * finish, so an orchestrated caller reports `{rollback partial}` as the
       * standalone row does. Omitted when every undo finished (NREG-01).
       */
      readonly rollbackPartials?: readonly RollbackPartial[];
      /**
       * AFILE-04: the MCP config file notices of the dependencies that
       * committed before a later cascade member failed. Omitted when there
       * are none (NREG-01).
       */
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
      /**
       * UPD-DEP-D1: the recorded dependencies the install moved into range
       * first, and their own closures' rows, each a complete update. An
       * orchestrated caller reports them (`apply` folds them into its rows).
       * Omitted when nothing moved (NREG-01).
       */
      readonly movedDependencies?: readonly MovedDependency[];
    };
