import { renderDependentKeys } from "../../domain/dependencies.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import {
  isErrnoException,
  PluginShapeError,
  WorkflowPlacementRefusedError,
} from "../../shared/errors.ts";
import { classifyGitHostFailure } from "../../shared/git-failure-classifiers.ts";
import {
  type PluginDisabledMessage,
  type PluginFailedMessage,
  type PluginInstalledMessage,
  type PluginPartiallyInstalledMessage,
  type PluginSkippedMessage,
  type ContentReason,
} from "../../shared/notification-types.ts";
import { narrowUnsupportedKinds, SOURCE_DIR_MISSING_NOTE } from "../../shared/probe-classifiers.ts";

import { withCloneNote } from "./install.messaging.ts";
import { leftOutNote, optionalNote, withRowNote } from "./update-row.ts";

import type { CommandContext } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";
import type { GitHubCloneNotes } from "../github-transport.ts";
import type { OptionalDependencyRow } from "../types.ts";
import type { OptionalDependencyRows } from "./optional-dependencies.ts";

/**
 * enable's private status set: a fresh `installed` row, a fresh
 * `partially-installed` row (ENBL-07 re-materialized a soft-degraded record
 * through the partial gate), a `skipped` row (already-enabled / not-installed),
 * or a `failed` row. A `disabled` row is an optional dependency that the enable
 * installed and that is off by default (D-CPL5-07).
 */
type EnableStatus = "installed" | "partially-installed" | "disabled" | "skipped" | "failed";

/** enable's row message union. */
export type EnableMsg =
  | PluginInstalledMessage
  | PluginPartiallyInstalledMessage
  | PluginSkippedMessage
  | PluginFailedMessage
  | OptionalDependencyRow;

/**
 * disable's private status set: a fresh `disabled` row, a `skipped` row
 * (already-disabled / not-installed), or a `failed` row.
 */
type DisableStatus = "disabled" | "skipped" | "failed";

/** disable's row message union. */
export type DisableMsg = PluginDisabledMessage | PluginSkippedMessage | PluginFailedMessage;

/** The command label and complete per-status reason policy. */
export const ENABLE_CONTEXT = {
  Messaging: { label: "Plugin enable" },
  rowPolicies: {
    installed: { markers: true, contentReasons: true },
    "partially-installed": { markers: true, contentReasons: true },
    disabled: { markers: false, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<EnableStatus>;

/**
 * EDEP-01 / EDEP-03: one row for one member of the enable cascade's
 * transitive closure. Deliberately NOT `EnableMsg.dependencies` or the
 * `Dependency` union from `shared/concerns/soft-dep.ts` -- that vocabulary
 * names the pi-subagents / pi-mcp-adapter soft-dependency companion
 * extensions, an unrelated concept from a declared PLUGIN dependency. A
 * member resolves through the SAME `ENABLE_CONTEXT` row policies as the root
 * (its `status` selects the policy), so no new policy map is needed -- only
 * the row shape.
 */
export type EnableCascadeMemberRow = PluginInstalledMessage | PluginSkippedMessage;

/**
 * RESV-01 / RESV-06 precedent, applied to the enable cascade: one row per
 * closure member beside the root's own row, sorted through the project's
 * canonical name-then-scope comparator so the root takes its alphabetical
 * place among the members rather than always leading (EDEP-01 ordering
 * edge). Every member of one cascade lands in the root's own scope, so the
 * comparator's scope half is inert here by construction, exactly as it is
 * for the install cascade's block.
 *
 * A one-element sort is a no-op, so a root that declares no dependencies
 * (`members: []`) composes to exactly `[rootRow]`.
 *
 * D-SG-22: with `clones`, the command's notes, the root row names the clone
 * kept under `rootSubject`, its `<plugin>@<marketplace>`, and each member row
 * the clone kept under its own key, which is its name. With `failingMember`,
 * the key of the cascade member whose phase failed the enable, the root's
 * failed row names that member's clone instead, labelled with the key: the
 * failure shows no member row, and the root, whose phase runs after every
 * member's, cloned nothing of its own.
 *
 * D-CPL5-07: `optional` holds the finished rows of the optional dependencies,
 * which join the block, and the ones that stay out by the user's choice, which
 * the row of the plugin that lists them names.
 */
export function composeEnableCascadeRows(args: {
  readonly scope: Scope;
  readonly rootRow: EnableMsg;
  readonly members: readonly EnableCascadeMemberRow[];
  readonly clones?: {
    readonly notes: GitHubCloneNotes;
    readonly rootSubject: string;
    readonly failingMember?: string;
  };
  readonly optional?: Pick<OptionalDependencyRows, "rows" | "declined" | "warning"> & {
    readonly rootKey: string;
  };
}): readonly EnableMsg[] {
  const { clones, optional } = args;
  const rows: EnableMsg[] =
    clones === undefined
      ? [args.rootRow, ...args.members]
      : [
          withRootCloneNote(args.rootRow, clones),
          ...args.members.map((member) => withEnableCloneNote(member, clones.notes, member.name)),
        ];
  return withOptionalRows(rows, optional).sort((a, b) =>
    compareByNameThenScope(
      { name: a.name, scope: args.scope },
      { name: b.name, scope: args.scope },
    ),
  );
}

/** D-CPL5-07: `rows`, the root's first, with the optional dependencies of the enable. */
function withOptionalRows(
  rows: readonly EnableMsg[],
  optional: Parameters<typeof composeEnableCascadeRows>[0]["optional"],
): EnableMsg[] {
  if (optional === undefined) {
    return [...rows];
  }

  const noted = rows.map((row, index) => {
    const key = index === 0 ? optional.rootKey : row.name;
    // A skipped row turned nothing on, so the step read no list of it.
    if (row.status === "skipped") {
      return row;
    }

    const warning = index === 0 ? optional.warning : undefined;
    return withRowNote(row, optionalNote(leftOutNote(optional.declined, key), warning));
  });
  return [...noted, ...optional.rows];
}

/**
 * D-SG-22: `row` with the note `notes` keep for `subject`, the
 * `<plugin>@<marketplace>` whose re-clone the row reports. A skipped row ran
 * no clone, so it is returned unchanged, as is a row whose subject cloned
 * nothing over GitHub.
 */
function withEnableCloneNote(row: EnableMsg, notes: GitHubCloneNotes, subject: string): EnableMsg {
  return row.status === "skipped" ? row : withCloneNote(row, notes, subject);
}

/**
 * D-SG-22: the root `row` with the note of its own clone, or, with
 * `failingMember`, with the failing member's note labelled with that member's
 * key (the `<plugin>: ` prefix and `clone.plugin`), so the note never shows
 * under the root's name.
 */
function withRootCloneNote(
  row: EnableMsg,
  clones: {
    readonly notes: GitHubCloneNotes;
    readonly rootSubject: string;
    readonly failingMember?: string;
  },
): EnableMsg {
  const { notes, rootSubject, failingMember } = clones;
  if (failingMember === undefined) {
    return withEnableCloneNote(row, notes, rootSubject);
  }

  const note = notes.noteFor(failingMember);
  return note === undefined || row.status === "skipped"
    ? row
    : { ...row, clone: { ...note, plugin: failingMember } };
}

/** The command label and complete per-status reason policy. */
export const DISABLE_CONTEXT = {
  Messaging: { label: "Plugin disable" },
  rowPolicies: {
    disabled: { markers: false, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<DisableStatus>;

/**
 * D-08-01: the disable refusal's plain-English instruction. Upstream's
 * template offers a chained command; `disable` accepts exactly one
 * `<plugin>@<marketplace>` target, so this names the target, names the
 * sorted dependents through `renderDependentKeys`, and states the order --
 * disable the dependents first, then the target. T-08-07: composed from
 * `name@marketplace` keys and fixed phrases only, with no `{ cause }`
 * chained behind it, so the renderer's cause-chain walk cannot print a raw
 * underlying message.
 */
export function composeDisableRefusalCause(target: string, dependents: readonly string[]): string {
  return `Disable ${renderDependentKeys(dependents)} first, then ${target}.`;
}

/**
 * The enable refusal's instruction when a dependency in the target's closure
 * is not installed, in the same D-08-01 form as `composeDisableRefusalCause`:
 * install the missing dependencies first, then enable the target. Upstream
 * refuses the same enable as `dependency_missing`.
 */
export function composeEnableMissingDependencyCause(
  target: string,
  missing: readonly string[],
): string {
  return `Install ${renderDependentKeys(missing)} first, then enable ${target}.`;
}

// ───────────────────────────────────────────────────────────────────────────
// Failure -> reasons narrowing for both verbs, moved from enable-disable.ts
// where `staleGateDropped` was reached through a `__test_` re-export. These
// three produce the reason tokens the shared grammar renders, so they
// belong on this side of the line. The private `isErrnoException` copy they
// shared went to shared/errors.ts, which was already holding two identical
// twins of it (FLOW-09).
// ───────────────────────────────────────────────────────────────────────────

/**
 * WR-02 / D-98-03: recognise the STALE-GATE enable failure and name the kinds
 * it dropped. The enable branch derives its ledger gate from the persisted
 * record, so a record that was installable at disable time runs the strict
 * `requireInstallable` gate (op `install` -> shape kind `not-installable`);
 * `partialable` is true only when the live resolution came back
 * `partially-available`, which is exactly the record-versus-manifest
 * disagreement. The kinds are narrowed through the same
 * `narrowUnsupportedKinds` seam the `list (partially-upgradable)` row uses, so
 * the brace is byte-identical across the surfaces, and the caller stamps
 * `partialHint` to point at `update --partial` -- the command that re-pins the
 * record against the current manifest entry.
 *
 * Returns `undefined` for every other cause, which keeps the trailer inert.
 * Mirrors `composeUpdateDeclineRow`'s cause narrowing in `update.ts`.
 */
export function staleGateDropped(cause: Error): readonly ContentReason[] | undefined {
  if (
    cause instanceof PluginShapeError &&
    cause.shape.kind === "not-installable" &&
    cause.shape.partialable
  ) {
    const narrowed = narrowUnsupportedKinds(cause.shape.unsupportedKinds ?? []);
    // WR-05: an EMPTY narrowing names no fact, so it is not a match. The caller
    // writes `staleGate ?? baseReasons`, and `??` treats `[]` as present -- an
    // empty return would therefore discard the base narrowing AND still stamp
    // `partialHint`, producing a brace-less `(failed)` row carrying a
    // remediation trailer. Unreachable today (the resolver builds the
    // `partially-available` arm only for a non-empty kind list, and every kind
    // maps to a reason), which is exactly why the contract is enforced here
    // rather than assumed: `undefined` means leave the row as it was.
    return narrowed.length > 0 ? narrowed : undefined;
  }

  return undefined;
}

/**
 * Narrow an enable-branch failure cause to a closed Reason.
 *
 * A git failure of the re-clone reads the reason install reads for it,
 * through the same plugin-clone classifier (D-PL7-01, D-PL7-11, D-SG-31), so
 * the direct row and `apply`'s row agree with install: `source missing` for a
 * 404, `authentication required` for a refused or missing credential, and the
 * last attempt's reason for a clone that failed over both transports.
 * That rung runs first, because a `git-missing` failure keeps git's spawn
 * error, an ENOENT, as its cause, and the nested-ENOENT rung below would read
 * it as `source missing` where install reads `git missing` (D-SG-07).
 *
 * D-SI-02: a refused workflow placement carries its own reason.
 *
 * An ENOENT on the error or on its cause, and a clone directory the resolver
 * found missing, give `source missing` (ENBL-03). Anything else gives an empty
 * array: the direct row stays brace-less and shows its cause, and
 * `outcomeToTypedResult` reads it as `unreadable`, as `apply`'s install row
 * reads an unclassified failure.
 */
function narrowEnableFailure(cause: Error): readonly ContentReason[] {
  const gitReason = classifyGitHostFailure(cause);
  if (gitReason !== undefined) {
    return [gitReason];
  }

  if (cause instanceof WorkflowPlacementRefusedError) {
    return [cause.reason];
  }

  if (isErrnoException(cause) && cause.code === "ENOENT") {
    return ["source missing"];
  }

  const chained = cause.cause;
  if (chained !== undefined && isErrnoException(chained) && chained.code === "ENOENT") {
    return ["source missing"];
  }

  // PR-2 case 3: the resolver classifies a plugin clone directory that is
  // genuinely absent from disk as a structural `not-installable` shape
  // (`domain/plugin-resolver.ts`'s "source dir does not exist" note), not a
  // raw errno throw -- the two checks above cannot see it. ENBL-03: a cached
  // clone missing between the recorded state and the enable invocation
  // reaches exactly this shape.
  if (
    cause instanceof PluginShapeError &&
    cause.shape.kind === "not-installable" &&
    cause.shape.reasons.some((reason) => reason.startsWith(SOURCE_DIR_MISSING_NOTE))
  ) {
    return ["source missing"];
  }

  // Defensive: an empty reasons array lets the renderer suppress the brace
  // while still surfacing the cause via the 4-space-indent trailer.
  return [];
}

/**
 * The reasons of the root's row for an enable branch that failed with no
 * rollback partial. When a cascade member's phase failed, the root's row
 * reads `dependency failed`, as install's root row does for the same
 * failure: the member's own reason, such as the git reason of its clone,
 * names the member, not the plugin the user asked for (D-PL3-15, D-PL7-01).
 * Otherwise the root's own cause is narrowed.
 */
export function enableFailureReasons(
  cause: Error,
  failingMember: string | undefined,
): readonly ContentReason[] {
  return failingMember === undefined ? narrowEnableFailure(cause) : ["dependency failed"];
}

/**
 * Narrow a disable-branch cascade failure to a closed Reason. Mirrors the
 * uninstall.ts `narrowCascadeFailure` taxonomy (permission denied / source
 * missing / unreadable). The full taxonomy is duplicated locally rather than
 * exported from uninstall.ts because the disable branch is structurally a
 * cascade re-use of uninstall's primitives -- the two should drift together.
 */
export function narrowDisableFailure(cause: Error): readonly ContentReason[] {
  if (isErrnoException(cause)) {
    switch (cause.code) {
      case "EACCES":
      case "EPERM":
        return ["permission denied"];
      case "ENOENT":
        return ["source missing"];
      default:
        break;
    }
  }

  return ["unreadable"];
}
