import path from "node:path";

import {
  causeChainTrailer,
  errorMessage,
  InstallMarketplaceAddError,
  PluginShapeError,
  StateLockHeldError,
  WorkflowPlacementRefusedError,
} from "../../shared/errors.ts";
import { classifyGitHostFailure } from "../../shared/git-failure-classifiers.ts";
import {
  type CloneTransportNote,
  type ComponentNames,
  type ContentReason,
  type PluginDisabledMessage,
  type PluginFailedMessage,
  type PluginInstalledMessage,
  type PluginPartiallyAvailableMessage,
  type PluginPartiallyInstalledMessage,
  type PluginUnavailableMessage,
  type StatusToken,
  type UnsetOptionCount,
} from "../../shared/notification-types.ts";
import { afterCorrection } from "../../shared/option-remedies.ts";
import { PathContainmentError } from "../../shared/path-safety.ts";
import {
  MANIFEST_ESCAPE_NOTE,
  narrowKindNotes,
  narrowUnsupportedKinds,
  refusedManifestReason,
  SOURCE_DIR_MISSING_NOTE,
  USER_CONFIG_MALFORMED_NOTE,
} from "../../shared/probe-classifiers.ts";
import {
  redactAbsolutePaths,
  redactCauseChain,
  redactedRollbackPartials,
} from "../../shared/redact-absolute-paths.ts";
import { composeMissingBaseConfigCause } from "../reconcile/reconcile.messaging.ts";

import { unsyncedSentence } from "./configure.messaging.ts";

import type { PluginShapeErrorShape } from "../../shared/errors.ts";
import type { CommandContext } from "../../shared/notify-context.ts";
import type { OptionStoreFile } from "../../shared/option-remedies.ts";
import type { Scope } from "../../shared/types.ts";
import type { RollbackPartial } from "../../transaction/phase-ledger.ts";
import type { GitHubCloneNotes } from "../github-transport.ts";
import type { ConfigWriteRefusal } from "../reconcile/config-setting.ts";
import type { InstallPluginOutcome } from "../types.ts";
import type { OptionSaveAnswer } from "./option-save.ts";

/**
 * install's private status set. A single-target install emits exactly one of
 * these: a success `installed` row, a `failed` row, or -- when the
 * entity-shape classifier narrows a not-installable error -- an `unavailable`
 * row (a structural defect, or no supported component, D-NSC-01) or, per
 * XSURF-01, a `partially-available` row (the partially-available arm,
 * consistent with `list` / `info`).
 *
 * DFEN-04: `disabled` joins for the install that landed disabled because the
 * plugin's own `defaultEnabled` declaration said so. The install ran to
 * completion and then unstaged, so the terminal state -- and therefore the row
 * -- is the one the `disable` verb already renders.
 */
type InstallStatus =
  | "installed"
  | "partially-installed"
  | "failed"
  | "unavailable"
  | "partially-available"
  | "disabled";

/**
 * Entity-shaped non-cascade error line (MSG-NC-1 / CMC-34) -- internal
 * classified-error return shape for `classifyEntityShapeError` and the
 * install-flow.ts error-routing path. It lives here beside `InstallMsg` because
 * it is a message-row shape: `composeInstallFailureMessage` consumes it and
 * returns `InstallMsg`.
 *
 * Examples: `⊘ unknown@claude-plugins-official (failed) {not in manifest}`;
 * `⊘ hookify [user] (unavailable) {unsupported hooks}`.
 */
export interface EntityErrorRow {
  readonly kind: "entity-error";
  readonly name: string;
  readonly marketplace?: string;
  readonly scope?: Scope;
  readonly status: Extract<StatusToken, "failed" | "unavailable">;
  readonly reasons: readonly ContentReason[];
  // SEV-02 / D-69-03: carried from the thrown PluginShapeError's `partialable`
  // discriminant on the `unavailable` arm -- `true` when the resolver verdict
  // is partially-available, so the composed row points at `--partial`.
  readonly partialable?: boolean;
  /** D-CPL5-08: why the plugin is refused, for the cause line of its row. */
  readonly refusal?: string;
}

/**
 * install's row message union -- the subset of the central plugin message
 * shapes whose status install actually emits. `dependencies` stays REQUIRED on
 * the `installed` arm so `resolveRows` can compose its soft-dep markers
 * (D-06 / TYPE-04 / D-12).
 */
export type InstallMsg =
  | PluginInstalledMessage
  | PluginPartiallyInstalledMessage
  | PluginFailedMessage
  | PluginUnavailableMessage
  | PluginPartiallyAvailableMessage
  | PluginDisabledMessage;

/** The command label and complete per-status reason policy. */
export const INSTALL_CONTEXT = {
  Messaging: { label: "Plugin install" },
  rowPolicies: {
    installed: { markers: true, contentReasons: true },
    "partially-installed": { markers: true, contentReasons: true },
    failed: { markers: false, contentReasons: true },
    unavailable: { markers: false, contentReasons: true },
    "partially-available": { markers: false, contentReasons: true },
    disabled: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<InstallStatus>;

/**
 * SEV-02 / D-69-03 / D-70-02 / XSURF-01: build the install-failure row,
 * branching on the three-way `partialable` discriminant the resolver stamped on
 * the throw. BOTH arms render at error severity (so the leading summary line
 * fires) -- an install failure must read as an error, not a benign info row.
 * The partially-available arm surfaces as the resolver-state-driven `partially-available`
 * token (XSURF-01: consistent with how `list` / `info` describe the same
 * plugin) and ALSO carries the `--partial` hint trailer (`--partial` can degrade-install
 * it). The `unavailable` arm keeps its token with NO hint, because `--partial`
 * cannot install a structural defect or a plugin with no supported component
 * (D-NSC-01). The split keys on
 * `entityErrorRow.partialable`, NOT the reason brace -- `{unsupported source}`
 * appears on both arms; only the resolver verdict distinguishes them. An
 * `unavailable` row carries the resolver's refusal text as its cause, with
 * absolute paths redacted (D-CPL5-08, which amends D-15-01).
 */
function composeNotInstallableMessage(
  plugin: string,
  version: string | undefined,
  entityErrorRow: EntityErrorRow,
): PluginUnavailableMessage | PluginPartiallyAvailableMessage {
  if (entityErrorRow.partialable === true) {
    return {
      status: "partially-available",
      name: plugin,
      reasons: entityErrorRow.reasons,
      ...(version !== undefined && version !== "" && { version }),
      severity: "error" as const,
      partialHint: true,
    };
  }

  return {
    status: "unavailable",
    name: plugin,
    reasons: entityErrorRow.reasons,
    ...(version !== undefined && version !== "" && { version }),
    severity: "error" as const,
    ...(entityErrorRow.refusal !== undefined && {
      cause: new Error(redactAbsolutePaths(entityErrorRow.refusal)),
    }),
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Error classification and failure-row composition.
//
// This family lived in the legacy install hub and was reached through four `__test_*`
// re-exports. `EntityErrorRow` above already moved here on the grounds that it
// is a message-row shape; the functions that produce and consume it belong on
// the same side of that line. The orchestrator now calls them across a public
// interface, which is the one the tests use (FLOW-09).
// ───────────────────────────────────────────────────────────────────────────

/**
 * FLR-01 / D-02: the reasons of the runtime-throw row. A held state lock reads
 * `lock held`, as uninstall's row does; a refused workflow placement reads its
 * own reason (D-SI-02); a git host that refused the clone reads its git-host
 * reason; any other throw has none.
 */
function runtimeFailureReasons(
  err: unknown,
  gitReason: ContentReason | undefined,
): readonly ContentReason[] {
  if (err instanceof StateLockHeldError) {
    return ["lock held"];
  }

  if (err instanceof WorkflowPlacementRefusedError) {
    return [err.reason];
  }

  return gitReason !== undefined ? [gitReason] : [];
}

/**
 * D-SG-22: `row` with the clone note `notes` keeps for `subject`, or `row`
 * unchanged when its subject cloned nothing over GitHub. Every install,
 * update, and reinstall row reads its note this way, keyed by
 * `<plugin>@<marketplace>`, so a row never shows another plugin's clone, and
 * it names the clone whatever its status: an up-to-date, held, or
 * dependent-held `skipped` row, a `partially-upgradable` row, and a
 * `manual recovery` row too.
 */
export function withCloneNote<R extends { readonly clone?: CloneTransportNote }>(
  row: R,
  notes: GitHubCloneNotes | undefined,
  subject: string,
): R {
  const clone = notes?.noteFor(subject);
  return clone === undefined ? row : { ...row, clone };
}

/**
 * The row of a failed install. D-SG-22: `clone` is the note of the clone the
 * install made before it failed, so the row names each attempt beside the
 * failure; absent when the install cloned nothing over GitHub.
 */
export function composeInstallFailureMessage(args: {
  readonly err: unknown;
  readonly plugin: string;
  readonly scope: Scope;
  readonly version: string | undefined;
  readonly rolledBackPartial: boolean;
  readonly rollbackPartials: readonly RollbackPartial[];
  readonly entityErrorRow: EntityErrorRow | undefined;
  readonly clone?: CloneTransportNote | undefined;
}): PluginFailedMessage | PluginUnavailableMessage | PluginPartiallyAvailableMessage {
  const row = composeFailureRow(args);
  return args.clone === undefined ? row : { ...row, clone: args.clone };
}

function composeFailureRow(
  args: Parameters<typeof composeInstallFailureMessage>[0],
): ReturnType<typeof composeInstallFailureMessage> {
  const { err, plugin, scope, version, rolledBackPartial, rollbackPartials, entityErrorRow } = args;
  const cause = installDisplayCause(err);
  const isPathContainment = err instanceof PathContainmentError;

  // Branch 1: PI-14 PathContainmentError. Bare failed row with cause
  // trailer; no rollback-partial children, no entity-shape narrowing.
  if (isPathContainment) {
    const failed: PluginFailedMessage = {
      status: "failed",
      name: plugin,
      reasons: [] as const,
      ...(version !== undefined && version !== "" && { version }),
      scope,
      ...(cause !== undefined && { cause }),
      // D-03/D-06: a failed install -> error, no reload (nothing landed).
      severity: "error",
      needsReload: false,
    };
    return failed;
  }

  // Branch 2: rollback-partial. Thread RollbackPartial.cause directly
  // -- no synthesis from the free-form .msg.
  if (rolledBackPartial) {
    const failed: PluginFailedMessage = {
      status: "failed",
      name: plugin,
      reasons: ["rollback partial"] as const,
      ...(version !== undefined && version !== "" && { version }),
      scope,
      ...(cause !== undefined && { cause }),
      // D-03/D-06: a failed install -> error, no reload (nothing landed).
      severity: "error",
      needsReload: false,
      rollbackPartial: redactedRollbackPartials(rollbackPartials),
    };
    return failed;
  }

  // Branch 3: entity-shape error. Preserve the classifier's status
  // discriminator (`failed` | `unavailable`) so the catalog byte forms
  // round-trip. The classifier's reasons array is closed-set Reason[]
  // already; thread it verbatim. The cause of an unavailable row is the
  // resolver's refusal, not the thrown error (D-CPL5-08).
  if (entityErrorRow !== undefined) {
    if (entityErrorRow.status === "unavailable") {
      return composeNotInstallableMessage(plugin, version, entityErrorRow);
    }

    const failed: PluginFailedMessage = {
      status: "failed",
      name: plugin,
      reasons: entityErrorRow.reasons,
      ...(version !== undefined && version !== "" && { version }),
      scope,
      ...(cause !== undefined && { cause }),
      // D-03/D-06: a failed install -> error, no reload (nothing landed).
      severity: "error",
      needsReload: false,
    };
    return failed;
  }

  // Branch 4: runtime throw. A git host that refused the clone maps to the
  // reason `marketplace add` reports for the same answer (ADD-09, INS-06):
  // `source missing`, `network unreachable`, `network error`, or
  // `authentication required`. Every row keeps its cause chain, the auth row
  // included, so a git failure shows its typed line, its remedy, and git's
  // output whatever its reason (D-SG-31, amending D-79-03). A held state lock
  // reads `lock held` and keeps its StateLockHeldError cause chain (FLR-01 /
  // D-02). A throw the ladder leaves unclassified keeps an empty reasons array
  // and rides the cause-chain trailer (the renderer suppresses the `{}` brace
  // per D-15-01).
  const failed: PluginFailedMessage = {
    status: "failed",
    name: plugin,
    reasons: runtimeFailureReasons(err, classifyGitHostFailure(err)),
    ...(version !== undefined && version !== "" && { version }),
    scope,
    ...(cause !== undefined && { cause }),
    // D-03/D-06: a failed install -> error, no reload (nothing landed).
    severity: "error",
    needsReload: false,
  };
  return failed;
}

/**
 * D-04-07: the promotion brace, in reason order. The standalone row
 * (`composePromotedRow`) and import's promoted row both carry it from here, so
 * a promotion reads as one thing whichever command performed it.
 */
export const PROMOTED_ROW_REASONS = [
  "already installed",
  "dependency promoted",
] as const satisfies readonly ContentReason[];

/**
 * D-04-07: the row for a promotion -- the plugin the user named was already
 * recorded as another plugin's dependency, and the command made that record a
 * direct install. It is an `installed` row because the desired state IS
 * reached, and it carries `PROMOTED_ROW_REASONS` because the record was here
 * before and only its provenance changed: `already installed` alone is the
 * refusal row's brace and would report a state change as a failure. Severity
 * is `info` -- the operation was carried out in full.
 * The row declares no companion: a record with its artifacts on disk
 * materialized nothing, and a disabled one re-materialized what it already
 * recorded. The reload hint is the caller's fact, stamped only when that
 * re-materialization happened. Nothing else to compute: the row's facts are
 * the record's name and version, and the promotion itself.
 *
 * Separate from `composeInstallFailureMessage`, which composes refusals and
 * throws; a promotion is neither.
 */
export function composePromotedRow(args: {
  readonly componentNames?: ComponentNames;
  readonly plugin: string;
  readonly version: string;
  readonly scope: Scope;
  /**
   * D-04-07: `true` only when the promotion re-materialized a disabled record
   * -- artifacts reached disk, so the row reloads Pi resources as the enable
   * verb's fresh row does. A record whose artifacts were already on disk
   * stamps `false`: nothing moved.
   */
  readonly needsReload: boolean;
  /** D-SG-22: the note of the clone the re-materialization made, if it made one. */
  readonly clone?: CloneTransportNote | undefined;
}): PluginInstalledMessage {
  return {
    status: "installed",
    name: args.plugin,
    ...(args.componentNames !== undefined && { componentNames: args.componentNames }),
    ...(args.clone !== undefined && { clone: args.clone }),
    version: args.version,
    scope: args.scope,
    dependencies: [],
    reasons: PROMOTED_ROW_REASONS,
    severity: "info",
    needsReload: args.needsReload,
  };
}

/**
 * Format the orchestrated-mode `cause` string for the
 * `InstallPluginOutcome.cause` field. Follows the D-CMC-12 join
 * discipline: `<errorMessage>` plus the depth-5 cause-chain trailer
 * (shared/errors.ts::causeChainTrailer) joined with a blank line when
 * present. Standalone-mode trailers are emitted by `notify()` from
 * the structural `PluginFailedMessage.cause` field; this helper exists
 * solely to preserve the orchestrated-mode string contract.
 */
export function formatOrchestratedCause(err: unknown): string {
  const displayError = installDisplayCause(err) ?? err;
  const head = errorMessage(displayError);
  const trailer = causeChainTrailer(displayError);
  return trailer === "" ? head : `${head}\n\n${trailer}`;
}

/**
 * Redacts install diagnostics while retaining lock paths needed for recovery.
 * A failed enable shows its cause through it too, because an enable installs
 * the plugin again (T-55-02-02).
 */
export function installDisplayCause(err: Error): Error;
export function installDisplayCause(err: unknown): Error | undefined;
export function installDisplayCause(err: unknown): Error | undefined {
  if (!(err instanceof Error)) {
    return undefined;
  }

  if (err instanceof StateLockHeldError) {
    return err;
  }

  const redacted = redactCauseChain(err);
  return errorMessage(redacted) !== errorMessage(err) ||
    causeChainTrailer(redacted) !== causeChainTrailer(err)
    ? redacted
    : err;
}

/**
 * CMC-34 / MSG-NC-1 entity-shape error classifier for the single-plugin
 * install failure surface. Returns an `EntityErrorRow` when the orchestrator's
 * thrown error matches a recognised entity-shape pattern (PI-3 / PI-4 / PI-5);
 * returns `undefined` for generic runtime errors which surface via
 * bare `errorMessage(err)` + the cause-chain trailer.
 *
 * Pattern map (PRD §5.2.1 + catalog §"/claude:plugin install"):
 *   - "not found in marketplace"       -> (failed)      {not in manifest}
 *   - "is already installed"           -> (failed)      {already installed}
 *   - "is not installable: <notes>"    -> (unavailable) {<narrowed reasons from notes>}
 *
 * The `is not installable` notes are split on `; ` and each segment narrowed
 * to a closed `Reason`: manifest field names (`hooks` / `lspServers` etc.)
 * pass verbatim per the MSG-GR-4 manifest-field carve-out; the catch-all
 * is `unsupported source` (closed REASONS member).
 */
export function classifyEntityShapeError(
  err: unknown,
  ctx: { plugin: string; marketplace: string; scope: Scope },
): EntityErrorRow | undefined {
  // WR-04 / LAYER-07: the add a project install ran failed; the row carries
  // the reason `marketplace add` reports for the same failure.
  if (err instanceof InstallMarketplaceAddError) {
    return {
      kind: "entity-error",
      name: ctx.plugin,
      marketplace: ctx.marketplace,
      scope: ctx.scope,
      status: "failed",
      reasons: [err.reason],
    };
  }

  // Dispatch on `instanceof PluginShapeError` + `.shape.kind` rather than
  // substring-matching `.message`. The throw sites carry their structural
  // classification verbatim, so the catch site does not need to reparse text.
  if (!(err instanceof PluginShapeError)) {
    return undefined;
  }

  switch (err.shape.kind) {
    case "already-installed":
      return {
        kind: "entity-error",
        name: ctx.plugin,
        marketplace: ctx.marketplace,
        scope: ctx.scope,
        status: "failed",
        reasons: ["already installed"] as const,
      };
    case "not-in-manifest":
      return {
        kind: "entity-error",
        name: ctx.plugin,
        marketplace: ctx.marketplace,
        scope: ctx.scope,
        status: "failed",
        reasons: ["not in manifest"] as const,
      };
    case "not-installable":
    case "no-longer-installable":
      return {
        kind: "entity-error",
        name: ctx.plugin,
        marketplace: ctx.marketplace,
        scope: ctx.scope,
        status: "unavailable",
        // Resolver `r.notes` are free-form strings; narrow to closed
        // `Reason` members for the renderer. Reading from `err.shape`
        // (the typed discriminated union) means the narrow on
        // `.kind === "not-installable" | "no-longer-installable"`
        // guarantees `.reasons` is present -- no `?? []` fallback
        // needed.
        reasons: narrowNotInstallableReasons(err.shape),
        // SEV-02 / D-69-03: thread the three-way distinction the resolver
        // stamped on the throw so the composer conditions the `--partial` hint.
        partialable: err.shape.partialable,
        ...(err.shape.refusal !== undefined && { refusal: err.shape.refusal }),
      };
  }
}

// Manifest field names detected through the MSG-GR-4 carve-out. The closed
// set holds the BARE camelCase token (`lspServers`) -- the DETECTION key
// sliced from the resolver note, derived from the real `.claude-plugin/
// plugin.json` JSON key. The resolver prefixes the kind with `"contains "`
// when populating `r.notes` (the `addUnsupportedKindNotes` helper pushes
// a `contains ${kind}` note for every UNSUPPORTED_COMPONENT_KINDS member
// it detects).
// The carve-out: `startsWith("contains ")` strips the resolver's prefix,
// then checks the remaining token against the set.
// HOOK-04 / D-58-02: `lspServers` is the SOLE manifest-field
// carve-out. `hooks` is a supported component kind -- it is not a member
// of `UNSUPPORTED_COMPONENT_KINDS` -- so the per-stage resolver notes hold no
// `"contains hooks"` note. The `{unsupported hooks}` reason is a
// normal 2-word REASON sourced through
// `shared/probe-classifiers.ts::narrowResolverNotes` against the
// `parseHooksConfig` prefix tokens, not a manifest-field carve-out
// emitted here. The `contains hooks` and `contains mcpServers` notes that
// `decideResolution` adds for a plugin unavailable only for its kinds are read
// by `narrowKindNotes` in `narrowResolverReasons` (D-90-05).
// New detection tokens added here MUST also have an entry in
// `MANIFEST_FIELD_TO_REASON` below mapping them to a member of the closed
// `Reason` set in `shared/notification-types.ts::REASONS` so the renderer accepts them.
const MANIFEST_FIELD_REASONS: ReadonlySet<string> = new Set(["lspServers"]);
const MANIFEST_FIELD_NOTE_PREFIX = "contains ";

/**
 * Extract the bare manifest-field token from a resolver `"contains <kind>"`
 * note and map it to the emitted closed-set `Reason`. Returns `undefined`
 * when the note does not start with the prefix or the token is not a
 * recognized per-kind unsupported marker.
 *
 * SNM-36 / D-24-04 detection-vs-emission seam: the DETECTION token stays
 * camelCase (matches the resolver note derived from the JSON manifest key);
 * the EMITTED closed-set Reason is the user-rendered value. `lspServers`
 * detects but renders as `lsp`.
 *
 * D-64-02 / RSTATE-05: the token -> Reason mapping is the single shared
 * render helper `narrowUnsupportedKinds`, so the install error surface emits
 * the same per-kind marker `list` and `info` do (SURF-01 cross-surface
 * parity); install carries no per-kind mapping table of its own.
 */
function manifestFieldTokenFromNote(note: string): ContentReason | undefined {
  if (!note.startsWith(MANIFEST_FIELD_NOTE_PREFIX)) {
    return undefined;
  }

  const token = note.slice(MANIFEST_FIELD_NOTE_PREFIX.length);
  // DETECT: gate on the camelCase manifest-field token (STAYS camelCase --
  // it matches the resolver note derived from the JSON manifest key).
  if (!MANIFEST_FIELD_REASONS.has(token)) {
    return undefined;
  }

  // EMIT: map the detected camelCase token to its closed-set Reason via the
  // shared render helper (D-64-02). The detection gate above admits only
  // `lspServers`, so this always resolves to `lsp`.
  return narrowUnsupportedKinds([token])[0];
}

/**
 * Cross-surface parity with `shared/probe-classifiers.ts::narrowResolverNotes`.
 * The resolver emits four `hooks.json`-prefix families when `parseHooksConfig`
 * rejects an on-disk hooks config (HOOK-03 / LIFE-01); both this install-side
 * classifier and the read-only probe classifier MUST emit the same
 * `unsupported hooks` token for the same on-disk condition (SURF-01). Mirrors
 * the probe-side prefix set verbatim -- if a prefix is added or renamed on one
 * side, the other side MUST follow in lockstep (pinned by
 * test/architecture/cross-surface-reason-parity.test.ts).
 */
function isHooksResolverNote(reason: string): boolean {
  return (
    reason.startsWith("hooks.json is not valid JSON:") ||
    reason.startsWith("hooks.json failed schema validation:") ||
    reason.startsWith("unsupported hooks:") ||
    reason.startsWith("malformed hooks.json:")
  );
}

/**
 * Defensive errno-substring fallback for notes already serialised by deeper
 * helpers. The preferred path is typed errno-bearing Errors dispatched at the
 * orchestrator catch site via `.code`, so this only catches what slipped
 * through as prose. Returns undefined when nothing matches.
 */
function errnoReasonFromNote(reason: string): ContentReason | undefined {
  if (reason.includes("EACCES") || reason.includes("EPERM")) {
    return "permission denied";
  }

  if (reason.includes("ENOENT") || reason.includes("ENOTDIR")) {
    return "source missing";
  }

  if (reason.includes("SyntaxError") || reason.includes("Unexpected token")) {
    return "unparseable";
  }

  return undefined;
}

/**
 * Map ONE resolver note to its closed-set reason tokens. Arm order is
 * load-bearing and documented on `narrowResolverReasons`; returns an empty
 * list for a note that classifies to nothing.
 */
function classifyResolverReason(reason: string, partialable: boolean): readonly ContentReason[] {
  if (reason === "") {
    return [];
  }

  const refused = refusedManifestReason(reason);
  if (refused !== undefined) {
    return [refused];
  }

  if (isHooksResolverNote(reason)) {
    return ["unsupported hooks"];
  }

  // The resolver emits `"contains hooks"` / `"contains lspServers"` -- extract
  // the bare token via the typed helper for the MSG-GR-4 carve-out.
  const manifestFieldToken = manifestFieldTokenFromNote(reason);
  if (manifestFieldToken !== undefined) {
    return [manifestFieldToken];
  }

  // SURF-01 / WR-01 / D-64-07: a `contains <kind>` note for a kind OTHER than
  // the `lspServers` carve-out (e.g. `monitors`, `themes`) is arm-dependent.
  // On the partially-available arm it is a per-kind COMPONENT marker, routed
  // through the SAME shared helper `list`/`info` consume so a multi-kind
  // plugin emits a byte-identical marker set on every surface (CR-01 /
  // D-64-02 / D-90-05). On the `unavailable` arm this handler sees such a note
  // only beside a structural note, and there the note stays on the SOURCE
  // axis, mirroring `narrowResolverNotes`'s permissive catch-all (SURF-01,
  // D-64-07). For a plugin that is unavailable only for its kinds,
  // `narrowKindNotes` answers before this handler runs (D-NSC-01).
  if (reason.startsWith(MANIFEST_FIELD_NOTE_PREFIX)) {
    return partialable
      ? narrowUnsupportedKinds([reason.slice(MANIFEST_FIELD_NOTE_PREFIX.length)])
      : ["unsupported source"];
  }

  // MCPR-03 / D-02 / ANAME-07: mirror the shared `classifyResolverNote` arms
  // so a broken `mcpServers` string reference and a server config Claude's
  // schema rejects render `{malformed mcp}` here too. Placed BEFORE the
  // `Unexpected token` arm so a JSON-parse-error reference maps to `malformed
  // mcp` rather than `{unparseable}`, and before the `includes("source")`
  // catch-all, because the server name in a `malformed mcp server ` note is
  // author-controlled.
  if (reason.startsWith("malformed mcp reference") || reason.startsWith("malformed mcp server ")) {
    return ["malformed mcp"];
  }

  // SRC-01: a missing plugin directory, mirroring `classifyResolverNote`.
  // Placed before the `includes("source")` catch-all, which it also matches.
  if (reason.startsWith(SOURCE_DIR_MISSING_NOTE)) {
    return ["source missing"];
  }

  // D-PL2-24: a manifest link that leaves its boundary, mirroring
  // `classifyResolverNote`.
  if (reason.startsWith(MANIFEST_ESCAPE_NOTE)) {
    return ["unreadable manifest"];
  }

  // D-PG10-05: an option key is author text, so the option note runs before
  // the `includes("source")` catch-all.
  if (reason.startsWith(USER_CONFIG_MALFORMED_NOTE)) {
    return ["invalid manifest"];
  }

  if (reason.includes("source")) {
    return ["unsupported source"];
  }

  const errnoReason = errnoReasonFromNote(reason);
  return errnoReason === undefined ? [] : [errnoReason];
}

/**
 * Narrow resolver `r.notes` (free-form strings) to the closed `Reason` set
 * for renderer consumption. Classification order:
 *   00. the conflicting manifests note (D-RG2-03) and the notes about a refused
 *      entry or `plugin.json` (D-CPL5-02 / D-CPL5-08) -> `invalid manifest`, or
 *      `unparseable` for a `plugin.json` with a syntax error
 *      (`refusedManifestReason`); they embed a plugin or a field name, so they
 *      run before every substring arm
 *   0. four `hooks.json` prefix families
 *      (`hooks.json is not valid JSON:` / `hooks.json failed schema validation:` /
 *      `unsupported hooks:` / `malformed hooks.json:`) -> `unsupported hooks`
 *      -- mirrors `shared/probe-classifiers.ts::narrowResolverNotes` for
 *      cross-surface parity (HOOK-03 / LIFE-01 / SURF-01)
 *   1. manifest-field carve-out (`contains lspServers`) -- HOOK-04 / D-58-02
 *      has no `contains hooks` half (hooks is supported)
 *   1b. any other `contains <kind>` note (e.g. `monitors`, `themes`) is arm-
 *      dependent: on the partially-available arm (`partialable`) it routes its
 *      bare token through the shared `narrowUnsupportedKinds` helper so the
 *      install surface emits the same per-kind `unsupported component` marker
 *      set as `list`/`info` (CR-01 / D-64-02 / D-90-05); on the `unavailable`
 *      arm, beside a structural note, it stays on the source axis as
 *      `unsupported source`, mirroring `narrowResolverNotes`'s catch-all
 *      (SURF-01 / WR-01 / D-64-07)
 *   2. the `source dir does not exist` note -> `source missing` (SRC-01);
 *      the `plugin manifest resolves outside the` note -> `unreadable
 *      manifest` (D-PL2-24); the `malformed userConfig` note -> `invalid
 *      manifest` (D-PG10-05); any other "source" substring ->
 *      `unsupported source`
 *   3. errno-like substrings (EACCES / EPERM / ENOENT / SyntaxError)
 *   4. permissive fallback: `unsupported source`
 * Steps 3-4 are defensive for notes already serialised by deeper helpers;
 * the preferred path is typed errno-bearing Errors dispatched at the
 * orchestrator catch site via `.code`.
 *
 * IN-02 / RSTATE-05: `unsupportedKinds` is the resolver's typed `unsupported[]`
 * component-kind list (carried on the thrown `PluginShapeError`). It is narrowed
 * FIRST, through the shared `narrowUnsupportedKinds` helper, so the failure row
 * renders the same per-kind markers `list`/`info` do. This is the ONLY reason
 * source for a `hooks`-only partially-available plugin (which carries no `contains hooks`
 * note), and it is deduped against the note-derived markers (e.g. a `lspServers`
 * plugin yields one `lsp`, sourced from both the note and the typed kind). The
 * permissive `unsupported source` fallback fires only when BOTH sources are empty.
 *
 * SURF-01 / WR-01 / D-64-07: `partialable` is the resolver arm discriminant
 * (`err.shape.partialable`). It defaults to the `unavailable` arm (`false`)
 * and affects only the non-carve-out `contains <kind>` note handler (step 1b):
 * the component-axis token is emitted for such a note on the
 * partially-available arm; beside a structural note the `unavailable` arm
 * keeps it on the source axis (`unsupported source`), agreeing with
 * `narrowResolverNotes`.
 *
 * D-90-05: on the `unavailable` arm, when every note names an unsupported
 * kind, the plugin is unavailable only for its kinds, and the row takes the
 * kind tokens of `narrowKindNotes` before any step above. `list` and `info`
 * take theirs from the same function, so the surfaces cannot differ.
 */
function narrowResolverReasons(
  reasons: readonly string[],
  unsupportedKinds: readonly string[] = [],
  partialable = false,
): readonly ContentReason[] {
  const kindReasons = partialable ? undefined : narrowKindNotes(reasons);
  if (kindReasons !== undefined) {
    return kindReasons;
  }

  const out: ContentReason[] = [...narrowUnsupportedKinds(unsupportedKinds)];
  for (const reason of reasons) {
    out.push(...classifyResolverReason(reason, partialable));
  }

  if (out.length === 0) {
    // Conservative fallback: at least one Reason is required for the
    // EntityErrorRow `reasons` field. `unsupported source` is the
    // documented permissive default for an unclassifiable PI-4 cause.
    out.push("unsupported source");
  }

  // Dedup, preserving first-seen order: a multi-note resolver failure can
  // map several notes to the same closed Reason, and the row must not
  // render a duplicate token.
  return [...new Set(out)];
}

/**
 * IMP-08 / REC-06 / NOTINSTALLMSG-01: the one place where a refused plugin's
 * shape becomes row reasons. Install, apply, and import call it, and it
 * passes every field of the shape to `narrowResolverReasons`. When the
 * resolver wrote no note, `requireInstallable` puts the kind tokens in
 * `reasons`. These tokens narrow to themselves, so the row shows the same
 * reasons.
 */
export function narrowNotInstallableReasons(
  shape: Extract<PluginShapeErrorShape, { kind: "not-installable" | "no-longer-installable" }>,
): readonly ContentReason[] {
  return narrowResolverReasons(shape.reasons, shape.unsupportedKinds, shape.partialable);
}

/** The step to `configure`, after the correction of each file that it cannot read. */
function configureStep(pluginId: string, unread: readonly OptionStoreFile[]): string {
  return afterCorrection(unread, `run /claude:plugin configure ${pluginId} KEY=VALUE`);
}

/**
 * D-PO3-02: the one line that says how many options of the plugin are not set,
 * and which command sets them. It names no option and no value (D-PO1-09).
 * `unread` holds each file of the user that cannot be read (D-PO4-02).
 */
export function unsetOptionsLine(
  pluginId: string,
  { count, required }: UnsetOptionCount,
  unread: readonly OptionStoreFile[],
): string {
  const options = count === 1 ? "option" : "options";
  const ofRequired = required > 0 ? ` (${required} required)` : "";
  return (
    `${count} userConfig ${options} not yet set${ofRequired} -- ` +
    `${configureStep(pluginId, unread)}.`
  );
}

/** The sentence for a file that the user can look at with `pending`. */
function unreadableFileLine(basename: string, scope: Scope): string {
  return (
    `The config file ${basename} of the ${scope} scope cannot be read. ` +
    "Run /claude:plugin pending to see why."
  );
}

/** One sentence for each cause that kept the write of the values from running. */
function writeRefusalLines(refusal: ConfigWriteRefusal): readonly string[] {
  switch (refusal.kind) {
    case "invalid":
      return refusal.files
        .filter(({ result }) => result.status === "invalid")
        .map(({ filePath, scope }) => unreadableFileLine(path.basename(filePath), scope));
    case "state-unreadable":
      return [unreadableFileLine("state.json", "user")];
    case "base-config-missing":
      return [composeMissingBaseConfigCause("user")];
  }
}

/**
 * D-PO3-03: what the result of an install says about its `--config` pairs. A
 * save has one line, which names the reload when the result does not ask for
 * one and an enabled plugin waits for it. When the servers of a scope could not
 * follow, two more lines give the sentence of `configure` and the failure. A
 * refusal, and a save that stopped halfway (D-PO4-03), have the line that says
 * so, and then one line for each reason. No line repeats a value (D-PO1-09).
 * `unread` holds each file of the user that cannot be read (D-PO4-02).
 */
export function configSaveLines(
  pluginId: string,
  answer: OptionSaveAnswer,
  needsReload: boolean,
  unread: readonly OptionStoreFile[],
): readonly string[] {
  if (answer.kind === "saved") {
    const isWaiting = !needsReload && answer.scopes.some(({ enabled }) => enabled);
    return [
      `Configuration saved.${isWaiting ? " Run /reload to use the new values." : ""}`,
      ...answer.scopes.flatMap(({ scope, failure }) =>
        failure === undefined ? [] : [unsyncedSentence(scope), failure.error.message],
      ),
    ];
  }

  if (answer.kind === "partial") {
    return [
      "--config was applied in part. " + `To save the rest, ${configureStep(pluginId, unread)}.`,
      ...answer.sentences,
    ];
  }

  return [
    "--config was not applied, so no option value was saved. " +
      `To save the values, ${configureStep(pluginId, unread)}.`,
    ...(answer.kind === "refused" ? answer.sentences : writeRefusalLines(answer.refusal)),
  ];
}

/**
 * The reason that the row of an installed plugin gets for its `--config` pairs:
 * why a value was not saved, or why the servers of a scope could not follow the
 * values. It is absent when all of it worked (D-PO3-03).
 */
export function configSaveReason(answer: OptionSaveAnswer): ContentReason | undefined {
  switch (answer.kind) {
    case "saved":
      return answer.scopes.find(({ failure }) => failure !== undefined)?.failure?.reason;
    case "refused":
    case "partial":
      return answer.reason;
    case "not-written":
      return "unreadable";
  }
}

/**
 * The row with `reason` after its own reasons, as a warning unless it is an
 * error already, or the same row without a reason.
 */
export function withConfigSaveReason<T extends InstallMsg>(
  row: T,
  reason: ContentReason | undefined,
): T {
  return reason === undefined
    ? row
    : {
        ...row,
        reasons: [...(row.reasons ?? []), reason],
        severity: row.severity === "error" ? "error" : "warning",
      };
}

export function classifyInstallFailure(
  err: unknown,
  formattedCause: string,
  rollbackPartials: readonly RollbackPartial[] = [],
): InstallPluginOutcome {
  // All failure variants collapse to `{ status: "failed"; error; cause }`.
  // `error` is the dispatch surface (narrow on `instanceof PluginShapeError`
  // to recover `.shape.kind`); `cause` is the formatted user-visible text.
  // `ConcurrentInstallError` is preserved as a distinct typed branch (PI-15);
  // non-Error inputs are wrapped so the contract guarantees `error instanceof Error`.
  // REC-06: the rollback partials ride along, so an orchestrated caller can
  // name them as the standalone row does.
  const wrapped = err instanceof Error ? err : new Error(formattedCause);
  return {
    status: "failed",
    error: wrapped,
    cause: formattedCause,
    ...(rollbackPartials.length > 0 && { rollbackPartials }),
  };
}
