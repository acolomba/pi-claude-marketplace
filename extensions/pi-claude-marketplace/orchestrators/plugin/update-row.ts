// orchestrators/plugin/update-row.ts
//
// The shared row-fact leaf for BOTH update cascades: the `(updated)`
// partition's row composer, and the constraint cause-line carrier the
// `skipped` and `unchanged` rows read (UPDT-02, D-10-13). A LEAF module: it
// imports the outcome type from `../types.ts` plus the shared notify
// vocabulary, and nothing from either update ledger.
//
// D-05 / D-06 / D-v1.0-01-11: the composer is shared by `plugin/update-cascade.ts` (the
// manual update cascade) and `marketplace/update.ts` (the autoupdate cascade),
// so it cannot live in either of them. Importing it from `plugin/update.ts` gave
// `marketplace/update.ts` a static edge onto the plugin-update LEDGER -- the
// module graph the injected `pluginUpdate` seam exists to keep it out of, and
// the `orchestrators/marketplace` -> `orchestrators/plugin` direction
// `../types.ts` was created to avoid. A leaf with no back-edges cannot close
// that cycle whatever either ledger grows into next -- which is exactly why
// the constraint cause-line carrier lives here rather than in the constraint
// gate leaf: the autoupdate cascade must not gain a static edge onto a
// module that imports the declaration index and the tag probes.

import { renderDependentKeys } from "../../domain/dependencies.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import {
  type PluginPartiallyInstalledMessage,
  type PluginUpdatedMessage,
  type RevisionMoveFields,
  type VersionCommits,
} from "../../shared/notification-types.ts";
import { malformedReasonsForKinds } from "../../shared/notify-reasons.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";

import type { Dependency, McpDependency } from "../../shared/concerns/soft-dep.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  PluginUpdateSkippedOutcome,
  PluginUpdateUnchangedOutcome,
  PluginUpdateUpdatedOutcome,
  RevisionMove,
  UpdateConstraintDisclosure,
} from "../types.ts";

/**
 * The caller's own success-severity policy for the `updated` partition, one
 * entry per row form the partition can take. The two cascade surfaces set them
 * differently and deliberately, so the composer takes the policy rather than
 * deriving it:
 *
 *  - the manual update cascade raises the clean row on an absent declared
 *    companion (SEV-01) and applies that same stamp to the dropped-kind row,
 *    because a `--partial` degrade is an explicit opt-in (it never raises on
 *    the drop itself);
 *  - the autoupdate cascade stays `info` for an absent companion (WR-01 -- a
 *    background operation must not warn about a companion the user is not
 *    present to install) but DOES raise the dropped-kind row when the degrade
 *    is new (SEV-03 / D-69-01).
 */
export interface UpdatedRowSeverity {
  /** Base for the clean `(updated)` row. */
  readonly updated: "info" | "warning";
  /** Base for the dropped-kind `(partially-installed)` row. */
  readonly partiallyInstalled: "info" | "warning";
}

/**
 * Compose the success row for one updated plugin, in whichever form the
 * outcome's signals select. The SOLE composer for that partition: the manual
 * update cascade and the marketplace autoupdate cascade both call it, so the
 * two surfaces cannot report the same ledger run differently (the WR-09 lesson,
 * one verb over), and BOTH row forms are composed here so a signal cannot be
 * threaded onto one form while a caller short-circuits past it on the other
 * (CR-01).
 *
 * The partition carries seven INDEPENDENT degradation axes and the row names
 * whichever are present:
 *
 *  - D-10-15, the CURRENT-COPY axis: a constrained path source with no
 *    satisfying marketplace tag fell back to the marketplace's current copy,
 *    and it landed in range. Reuses the install cascade's existing
 *    `{dependency current copy}` token -- same fact, same phrase: no tag
 *    pinned this, the marketplace's current copy is what landed. Named FIRST
 *    in the brace: it says where the tree came from, which precedes anything
 *    the staging then did with it. Moves NO severity channel -- the update
 *    was carried out in full.
 *  - FSTAT-07 / D-66-04, the DROPPED-kind axis: a `--partial` update whose
 *    candidate re-resolved `partially-available` dropped the unsupported kinds,
 *    so the row reports `(partially-installed)` with the dropped-component
 *    detail instead of `(updated)`. This reads the LIVE candidate resolution of
 *    the just-completed update -- NOT the persisted `compatibility.unsupported`
 *    the `list` / non-path `info` derivers read; they agree here only because
 *    the update just wrote that record. A clean candidate keeps `(updated)`
 *    (FSTAT-03 -- no lingering partial state).
 *  - WARN-01 / WR-12 / D-99-03, the MALFORMED-component axis: a component whose
 *    source frontmatter would not parse is WRITTEN in degraded form, not
 *    dropped, so it names its kind and takes the info -> warning raise exactly
 *    as on the install, enable and reinstall arms.
 *  - SURF-05 / D-63-08 / WR-01, the ORPHAN-REWAKE axis: the re-materialized
 *    `hooks/hooks.json` declares `rewakeMessage` / `rewakeSummary` on a handler
 *    without `asyncRewake: true`. One token per plugin regardless of N orphan
 *    handlers, and it moves NO severity channel -- the config bug names itself
 *    in the brace while the update itself was carried out in full.
 *  - HTYP-01 / D-RG1-02, the HOOK-TYPE axis: the new version declares a hook
 *    whose type Claude Code does not run on its event. One token per plugin
 *    regardless of N such hooks, and it moves NO severity channel, as the
 *    orphan rewake does.
 *  - HEVT-02 / D-RG3-02, the HOOK-MATCHER axis: the new version declares a
 *    hook whose matcher matches no Claude Code name. One token per plugin
 *    regardless of N such hooks, and it moves NO severity channel.
 *  - WLIF-06, the STALE-COMMAND axis: the new version withdrew or renamed a
 *    workflow the record named, and the host exposes no unregister call, so the
 *    command that envelope registered stays live until a reload. One token per
 *    plugin regardless of how many names were retired, and it sits LAST inside
 *    the brace on both row forms -- the tail position the closed set itself
 *    gives it -- so a reader meets it in the same place on every surface.
 *
 * An update can do all seven at once, and the row then carries every token in
 * ONE brace in the install row's established emit order -- current copy, then
 * orphan rewake, then hook type mismatch, then hook matcher mismatch, then
 * malformed kinds, then dropped kinds (`docs/output-catalog.md`,
 * `enable-orphan-rewake`), then the stale-command token. A clean update composes
 * no reasons and keeps the caller's severity unless component names change.
 *
 * CMC-13 / MSG-SD-3: `dependencies` carries the declared kinds that drive the
 * `{requires pi-subagents}` / `{requires pi-mcp-adapter}` /
 * `{requires pi-dynamic-workflows}` markers on BOTH forms (WR-03); resolveRows
 * composes them from that membership and the command run's snapshot under the
 * context's marker policy (D-05, D-12).
 *
 * D-10-13 / D-10-17a: both forms carry the constraint gate's disclosure as
 * their cause line when a dependent's range chose what landed, read through
 * `constraintCauseFor` as the `unchanged` and held `skipped` rows read it, so a
 * partial update discloses the range a partial reinstall does. Upstream
 * discloses the range on its updated message too. The
 * `{dependency current copy}` token keeps its first place and still moves no
 * severity.
 *
 * D-03/D-06: a realized update transition always reloads Pi resources, and
 * `partially-installed` is a realized transition too.
 */
export function updatedRowFromOutcome(
  outcome: PluginUpdateUpdatedOutcome,
  rowScope: Scope,
  baseSeverity: UpdatedRowSeverity,
): PluginUpdatedMessage | PluginPartiallyInstalledMessage {
  const malformed = malformedReasonsForKinds(outcome.degradedKinds);
  // Emit order, shared by both row forms below: current copy, then orphan
  // rewake, then hook type mismatch, then hook matcher mismatch, then the
  // malformed kinds, then whatever the dropped-kind form appends.
  const written: readonly ContentReason[] = [
    ...(outcome.constraint?.fellBackToCurrentCopy === true
      ? (["dependency current copy"] as const)
      : []),
    ...(outcome.orphanRewake === true ? (["orphan rewake"] as const) : []),
    ...(outcome.hookTypeMismatch === true ? (["hook type mismatch"] as const) : []),
    ...(outcome.hookMatcherMismatch === true ? (["hook matcher mismatch"] as const) : []),
    ...malformed,
  ];
  // WLIF-06: the tail token on both row forms, and one condition that raises
  // the severity channel. Computed by the producing verb, never here -- the
  // composer holds no pre-update record to take a difference against.
  const stale: readonly ContentReason[] =
    outcome.staleWorkflowCommand === true ? (["stale workflow command"] as const) : [];
  const raised = malformed.length > 0 || stale.length > 0 || outcome.componentNames !== undefined;
  const dependencies = outcomeDependencies(
    outcome.declaresAgents,
    outcome.declaresMcp,
    outcome.declaresWorkflows,
  );
  const cause = withRowNote(
    updateCause(
      constraintCauseFor(outcome),
      outcome.componentNames === undefined
        ? undefined
        : "Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.",
    ),
    outcome.leftOut,
  );
  const dropped = outcome.partialDegrade;
  const names =
    outcome.componentNames === undefined ? {} : { componentNames: outcome.componentNames };
  if (dropped !== undefined && dropped.kinds.length > 0) {
    return {
      status: "partially-installed",
      ...names,
      name: outcome.name,
      scope: rowScope,
      ...revisionVersionSlot(outcome),
      dependencies,
      reasons: [...written, ...narrowUnsupportedKinds(dropped.kinds), ...stale],
      ...cause,
      severity: raised ? "warning" : baseSeverity.partiallyInstalled,
      needsReload: true,
    };
  }

  const cleanFormReasons: readonly ContentReason[] = [...written, ...stale];
  return {
    status: "updated",
    ...names,
    name: outcome.name,
    scope: rowScope,
    from: outcome.fromVersion,
    to: outcome.toVersion,
    ...withCommits(revisionCommits(outcome)),
    dependencies,
    // Optional spread, not a required key: an unaffected row renders the legacy
    // brace-less bytes because the key is ABSENT, not `undefined` (NREG-01).
    ...(cleanFormReasons.length > 0 && { reasons: cleanFormReasons }),
    ...cause,
    // A prefix change breaks references to the old component names. The
    // MALFORMED axis names a component the update wrote in degraded form; the
    // STALE-COMMAND axis names a shortfall in what the update achieved -- it was
    // carried out, but the desired state is not reached until the reload. An
    // orphan rewake and a hook type or matcher mismatch move nothing: each is a config
    // bug the row names, not a shortfall in what the update carried out.
    severity: raised ? "warning" : baseSeverity.updated,
    needsReload: true,
  };
}

/**
 * UPR-02: the commits a row names, or `undefined` when its arrow stays plain.
 * A row names them only when the version did not move, both sides carry a
 * commit, and the commits differ -- the one case where the version arrow alone
 * reads as a no-op. Consequences:
 *
 *  - a path source records no commit, so its row never names one;
 *  - a switch between a git and a path source has a commit on one side only
 *    and names none;
 *  - equal commit versions come from one commit prefix, and different ones
 *    already differ in the version, so a commit-version row never names a
 *    second sha.
 */
export function revisionCommits(move: RevisionMove): VersionCommits | undefined {
  const { fromVersion, toVersion, fromCommit, toCommit } = move;
  if (
    fromVersion !== toVersion ||
    fromCommit === undefined ||
    toCommit === undefined ||
    fromCommit === toCommit
  ) {
    return undefined;
  }

  return { from: fromCommit, to: toCommit };
}

/**
 * UPR-03: the version fields of a row that can show a move, from whatever
 * revisions its producer knows. One rule for every such row:
 *
 *  - no version known: no version fields;
 *  - one side known, or the same version without two different commits to
 *    tell the sides apart (no commits, the same commit, or a commit on one
 *    side only, D-07): that version alone;
 *  - the revision moved: `version` (the to side) and `from`, plus `commits`
 *    under the `revisionCommits` rule (UPR-02).
 *
 * An empty version counts as unknown, so it never produces a version or an
 * arrow. Every key is absent rather than `undefined` (NREG-01).
 */
export function revisionVersionSlot(
  known: Partial<RevisionMove>,
): { readonly version?: string } & RevisionMoveFields {
  const from = knownVersion(known.fromVersion);
  const to = knownVersion(known.toVersion);
  if (from === undefined || to === undefined) {
    const single = to ?? from;
    return single === undefined ? {} : { version: single };
  }

  const commits = revisionCommits({ ...known, fromVersion: from, toVersion: to });
  if (from === to && commits === undefined) {
    return { version: to };
  }

  return { version: to, from, ...withCommits(commits) };
}

function knownVersion(version: string | undefined): string | undefined {
  return version === "" ? undefined : version;
}

// NREG-01: an arrow without commits keeps the key absent, not `undefined`.
/** The `commits` field a row carries, absent when its arrow stays plain. */
export function withCommits(commits: VersionCommits | undefined): {
  readonly commits?: VersionCommits;
} {
  return commits === undefined ? {} : { commits };
}

/**
 * Derive the v2 Dependency[] tuple from the outcome's declared kinds; the MCP
 * entry is the outcome's `McpDependency` (D-P3-10). File-private: both row
 * forms take it from the one composer above, so no caller can hand-derive a
 * third spelling of the same tuple (IN-05).
 *
 * WDEP-02: `workflows` spreads LAST, so an update that declares agents and mcp
 * renders the same two-marker brace whether or not it also declares workflows.
 */
function outcomeDependencies(
  declaresAgents: boolean,
  declaresMcp: McpDependency | false,
  declaresWorkflows: boolean,
): readonly Dependency[] {
  return [
    ...(declaresAgents ? (["agents"] as const) : []),
    ...(declaresMcp === false ? [] : [declaresMcp]),
    ...(declaresWorkflows ? (["workflows"] as const) : []),
  ];
}

/**
 * UPDT-02 / D-10-11 / D-10-13: the constraint gate's cause line, read off
 * whichever partition carries it. The `skipped` arm carries the held-update
 * cause for dependents on `notes`; the `unchanged` and `updated` arms carry the gate's
 * disclosure on `constraint` (D-10-17a). A skipped plugin that can no longer be
 * installed carries the text that says why on `refusal` (D-CPL5-08).
 * `undefined` for every other outcome, so its row carries no cause line.
 */
export function constraintCauseFor(
  outcome: PluginUpdateSkippedOutcome | PluginUpdateUnchangedOutcome | PluginUpdateUpdatedOutcome,
): Error | undefined {
  if (outcome.partition !== "skipped") {
    return disclosureCause(outcome.constraint);
  }

  if (outcome.refusal !== undefined) {
    return new Error(outcome.refusal);
  }

  return skippedCause(outcome.reasons, outcome.notes, outcome.catalogNote);
}

/** Carries a catalog note or dependent constraint on a skipped row. */
export function skippedCause(
  reasons: readonly ContentReason[],
  notes: readonly string[],
  catalogNote?: string,
): Error | undefined {
  if (catalogNote !== undefined) {
    return new Error(catalogNote);
  }

  if (!reasons.includes("dependents constrain") || notes.length === 0) {
    return undefined;
  }

  return new Error(notes.join(" "));
}

/**
 * D-10-13 / D-10-17a: the constraint gate's disclosure as a cause line, or
 * `undefined` for an unconstrained outcome. Update's rows and reinstall's
 * `reinstalled` row both read it, so the two verbs cannot word it differently.
 */
export function disclosureCause(
  constraint: UpdateConstraintDisclosure | undefined,
): Error | undefined {
  return constraint === undefined ? undefined : new Error(constraint.disclosure);
}

/** Places a component name warning after any disclosure of a dependent's range. */
function updateCause(
  disclosure: Error | undefined,
  note: string | undefined,
): { readonly cause?: Error } {
  if (disclosure === undefined) {
    return noteCause(note);
  }

  return { cause: note === undefined ? disclosure : appendCause(disclosure, note) };
}

/** Appends a note to a successful row, whose causes carry only messages. */
export function appendCause(cause: Error | undefined, note: string): Error {
  if (cause === undefined) {
    return new Error(note);
  }

  return new Error(cause.message, {
    cause: appendCause(cause.cause instanceof Error ? cause.cause : undefined, note),
  });
}

/** The cause line of a row that succeeded, one link for each sentence, or none. */
export function noteCause(...notes: readonly (string | undefined)[]): { readonly cause?: Error } {
  const cause = notes.reduce<Error | undefined>(
    (chain, note) => (note === undefined ? chain : appendCause(chain, note)),
    undefined,
  );
  return cause === undefined ? {} : { cause };
}

/** `row` with `note` behind the other sentences of its cause line, if there is a note. */
export function withRowNote<R extends { readonly cause?: Error }>(
  row: R,
  note: string | undefined,
): R {
  return note === undefined ? row : { ...row, cause: appendCause(row.cause, note) };
}

/** One optional dependency that the user turned off, with the plugin that lists it. */
export interface DeclinedDependency {
  readonly key: string;
  readonly declarer: string;
}

/** Appends one safe warning after any declined dependency note. */
export function optionalNote(
  note: string | undefined,
  warning: string | undefined,
): string | undefined {
  if (note === undefined) {
    return warning;
  }

  return warning === undefined ? note : `${note}. ${warning}`;
}

/**
 * D-CPL5-07: the sentence for the optional dependencies that the user removed or
 * turned off, or `undefined` when there is none. It stands on the row of the
 * plugin that lists them, `declarer`; a caller with one row for a whole install
 * leaves `declarer` out. It is the user's own choice and no warning.
 */
export function leftOutNote(
  declined: readonly DeclinedDependency[],
  declarer?: string,
): string | undefined {
  const keys = [
    ...new Set(
      declined
        .filter((entry) => declarer === undefined || entry.declarer === declarer)
        .map((entry) => entry.key),
    ),
  ];
  if (keys.length === 0) {
    return undefined;
  }

  const it = keys.length === 1 ? "it" : "them";
  return `left out: ${renderDependentKeys(keys)}, uninstalled or turned off earlier; install ${it} by name to get ${it} back`;
}
