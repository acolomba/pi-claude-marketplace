// orchestrators/marketplace/add.ts
//
// MA-1..6, MA-8..11. D-21 set MA-7 (git not found on PATH) aside; under
// the system git transport a missing git fails as `git missing` (D-SG-01,
// D-SG-07).
//
// Flow (D-04 outer guard wraps the ENTIRE flow including network IO):
//
//   parsePluginSource(rawSource) -> path | github | url | hosted | unknown
//   if unknown: throw new Error(parsed.reason)  // MA-10
//
//   withStateGuard(locations, async (state) => {
//     if standalone and exactly one record has the typed source:  // LAYER-01
//       declare it in the target layer; no clone, no state write
//
//     if (github) or (url):  // MURL-01: url mirrors the github clone path
//       gitOps.clone(stagingDir)                            // network -- gated by NFR-5
//       write <staging>/.git/pi-claude-marketplace.json     // ownership marker
//       read + MARKETPLACE_VALIDATOR.Check(<staging>/.claude-plugin/marketplace.json)
//       MA-8  duplicate-name check on state.marketplaces[<derivedName>]
//       MA-6/MA-12/MA-13  recognize-remove-rename on sources/<derivedName>/:
//             a tree carrying the marker whose `origin` names the source is
//             removed; every other outcome throws
//       fs.rename(stagingDir, finalDir)                     // atomic, same-FS by D-09
//       setOwn(state.marketplaces, derivedName, { ... })
//
//     if (hosted):  // D-PL5-06: stored like a clone, through the same tail
//       download <staging>/.claude-plugin/marketplace.json  // network -- D-PL5-07
//       write <staging>/.pi-claude-marketplace-hosted.json  // ownership marker
//       then the github / url steps from the manifest read on
//
//     if (path):
//       resolve manifest path on disk per MA-3
//       read + MARKETPLACE_VALIDATOR.Check(manifest.json)
//       MA-8 duplicate-name check on state.marketplaces[<derivedName>]
//       setOwn(state.marketplaces, derivedName, { ... })     // NFR-5: NO gitOps calls
//   })
//
//   // The success notification is a single
//   //   notify(opts.ctx, opts.run, { marketplaces: [{ status: "added", ... }] })
//   // call. Both github and path source kinds collapse to the same
//   // payload (the `<autoupdate>` marker lives on the list-surface header
//   // per D-17.1-01 / D-18-04). The `/reload to pick up changes` trailer
//   // is computed by `notify()` (mp.status `"added"` is state-changing);
//   // callers MUST NOT append it. See the construction recipe block-comment
//   // above the notify() call site for the full mirror template.
//
// Staging via D-09, GitOps injection via D-12, follow-upstream-blindly via
// D-14.
//
// WR-05: a standalone add matches the typed source against the scope's
// records before any clone, so a same-source duplicate costs no clone. A
// different source whose manifest declares a recorded name still clones
// first: the marketplace name comes from the manifest's `name` field, which
// exists only inside the cloned tree, and reading it without a clone would
// need a manifest probe outside the GitOps surface (D-12/D-13).

import { randomUUID } from "node:crypto";
import { mkdir, rename, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { canonicalCloneUrl, networkCloneUrl, originMatchesSource } from "../../domain/clone-key.ts";
import { isCommitIdRef } from "../../domain/commit-pin.ts";
import { isScpGitAddress } from "../../domain/git-url.ts";
import { planMarketplaceClone } from "../../domain/github-transport.ts";
import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import { addedMarketplaceNameRefusal, isReservedRecordKey } from "../../domain/name.ts";
import {
  isMarketplaceOptions,
  optionFields,
  type MarketplaceOptions,
  parsePluginSource,
  samePlannedSource,
} from "../../domain/source.ts";
import { loadConfig } from "../../persistence/config-io.ts";
import { writeMarketplaceConfigEntry } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  FetchedUrlCause,
  GitCommandError,
  GitHubTransportsFailedError,
  HostedManifestFetchError,
  InvalidMarketplaceManifestError,
  MarketplaceDuplicateNameError,
  RepositoryRefusedError,
  ReservedMarketplaceNameError,
  StaleSourceCloneError,
  StateLockHeldError,
  UnreadableSourceCloneError,
  UnremovableLeftoverCloneError,
  UnsupportedSourceError,
  appendLeakToError,
  errorMessage,
  hasFetchedUrlCause,
  rethrowInvalidGitHubBaseUrl,
  withoutCleanupLeaks,
} from "../../shared/errors.ts";
import {
  cleanupStaging,
  createRemovalOps,
  pathExists,
  type RemovalOps,
} from "../../shared/fs-utils.ts";
import {
  classifyGitSourceAccessFailure,
  hostedFetchFailureReason,
  hostHttpFailureFrame,
} from "../../shared/git-failure-classifiers.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { composeLeftoverRemovalAdvisories } from "../../shared/notification-summary.ts";
import {
  type CloneTransportNote,
  type ContentReason,
  type PluginFailedMessage,
  type Reason,
} from "../../shared/notification-types.ts";
import {
  notifyWithContext,
  type MarketplaceRows,
  type Single,
} from "../../shared/notify-context.ts";
import { ownValue, setOwn } from "../../shared/own-key.ts";
import { narrowProbeError } from "../../shared/probe-classifiers.ts";
import { redactedGitFailure } from "../../shared/redact-absolute-paths.ts";
import { redactRequestUrl } from "../../shared/redact-credentials.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import { authBundleFor } from "../auth-host.ts";
import {
  cloneOverGitHubTransports,
  createGitHubCloneNotes,
  transportForce,
  type GitHubCloneNotes,
} from "../github-transport.ts";
import { seedSameRepoPluginMirrors } from "../plugin/clone-cache.ts";
import { surfaceCascadeStagingDiagnostics } from "../plugin/staging-diagnostics.ts";

import { ADD_CONTEXT } from "./add.messaging.ts";
import { cloneMarketplaceCheckout } from "./clone-shape.ts";
import {
  MARKETPLACE_MANIFEST_MARKER,
  ownershipMarkerPath,
  writeOwnershipMarker,
} from "./clone-swap.ts";
import {
  DEFAULT_HOSTED_MANIFEST_FETCH,
  downloadHostedCatalog,
  recognizeHostedLeftover,
  type CatalogRequest,
  type HostedManifestFetch,
  type MarketplaceContext,
} from "./hosted-catalog.ts";
import {
  DEFAULT_GIT_OPS,
  DEFAULT_GITHUB_SSH_OPS,
  fsErrnoReason,
  marketplaceFailureRows,
  recordedManifestPath,
  type GitAuthBundle,
  type GitHubSshOps,
  type GitOps,
} from "./shared.ts";

import type {
  GitHubSource,
  HostedManifestSource,
  ParsedSource,
  PathSource,
  UrlSource,
} from "../../domain/source.ts";
import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  ScopeDependencyInstallFn,
  ScopeDependencyInstallResult,
  ScopeDependencyInstallRow,
} from "../types.ts";

/**
 * RECON-03: controls how `addMarketplace` surfaces
 * notifications. Mirrors the `InstallPluginNotifications` precedent.
 *
 * - `"standalone"` (default when option is omitted): the orchestrator fires
 *   one `notify(ctx, run, ...)` per outcome arm with the per-variant
 *   `MarketplaceNotificationMessage` / `MarketplaceNotAddedMessage` payload.
 *   Byte-identical to today; every existing caller (edge handler, bootstrap
 *   composer, catalog UAT) observes zero output drift.
 * - `"orchestrated"`: suppresses every `ctx.ui.notify` call and returns the
 *   typed `AddMarketplaceOutcome` instead. Consumed by `applyReconcile`
 *   which aggregates per-entry outcomes into ONE notify() per load (IL-2).
 *   The orchestrated caller is contractually required to render the outcome
 *   itself.
 */
export type AddMarketplaceNotifications =
  { readonly mode: "standalone" } | { readonly mode: "orchestrated" };

/**
 * RECON-03: discriminated outcome returned by `addMarketplace` in
 * orchestrated mode. Standalone mode returns `void` for back-compat.
 *
 * `success` (status: "added") carries the `name` of the newly recorded
 * marketplace so the apply cascade can render the row.
 *
 * `failed` collapses every classified precondition failure
 * (`classifyAddError` recognized: duplicate name / stale clone / permission
 * denied / unreadable / unparseable or invalid manifest (MPA-02) /
 * unsupported source / source missing / source mismatch / network
 * unreachable / network error) plus the catastrophic fallback. D-PL5-16: the
 * fallback reads the token `narrowProbeError` gives the failure, as every
 * other `apply` operation's fallback does: `unreadable`, or its errno token.
 * So `unparseable` means a malformed-JSON manifest only. Consumers narrow on
 * `instanceof MarketplaceDuplicateNameError` etc. via `outcome.error` to
 * recover the specific failure class.
 *
 * `cause` carries the formatted user-visible text for orchestrated callers
 * that surface it directly.
 *
 * D-SG-22: `clone` on the `added` and `failed` arms is the transport note of
 * the GitHub clone the add ran, so `apply` and `import` name it on the
 * marketplace's block as the standalone add does. Omitted when the add cloned
 * nothing from GitHub.
 *
 * `reason` is typed as `Reason` (not `ContentReason`) so the `applyReconcile`
 * caller can dispatch on the broader closed set, including the
 * structural `"marketplace not added"` sentinel surfaced by the `remove` sibling. This
 * adopts a broader-than-the-plan type to keep the orchestrated outcome
 * dispatchable end-to-end without a separate marker field.
 */
export type AddMarketplaceOutcome =
  | { readonly status: "added"; readonly name: string; readonly clone?: CloneTransportNote }
  | { readonly status: "unchanged"; readonly name: string }
  | {
      readonly status: "failed";
      readonly reason: Reason;
      readonly error: Error;
      readonly cause: string;
      readonly clone?: CloneTransportNote;
    };

/** What the add committed, or found already in its target configuration. */
export interface AddFact {
  readonly kind: "added" | "declared" | "repaired" | "unchanged";
  readonly name: string;
}

/** Inputs to `addMarketplace`: the notification context, scope, source, and injected ports. */
export interface AddMarketplaceOptions {
  readonly declaredName?: string;
  readonly ctx: MarketplaceContext;
  /**
   * D-05 / D-07: the command's run, or the composer's run when bootstrap,
   * import, or reconcile drives the add. Every emission renders from its
   * soft-dependency snapshot.
   */
  readonly run: NotificationRun;
  /** SC-5: the edge layer defaults this to "user"; orchestrator receives a fully resolved Scope. */
  readonly scope: Scope;
  /** Locates the Project store, also checked by browser Bootstrap when it targets User. */
  readonly cwd: string;
  /** The user-supplied source string (`owner/repo`, `https://...`, `~/path`, `./path`, etc.). */
  readonly rawSource: string;
  readonly options?: MarketplaceOptions;
  /** Lifecycle-owned completion cache shared with the registered read path. */
  readonly completionCache: CompletionCache;
  /** D-12 injection seam. Defaults to DEFAULT_GIT_OPS (which wraps platform/git.ts). */
  readonly gitOps?: GitOps;
  /**
   * SG-SSH-02 injection seam: the ssh probe that orders a GitHub clone's
   * transports. Defaults to DEFAULT_GITHUB_SSH_OPS, the user's own ssh.
   */
  readonly gitHubSsh?: GitHubSshOps;
  /**
   * D-PL5-07 injection seam that downloads a hosted catalog. Defaults to
   * DEFAULT_HOSTED_MANIFEST_FETCH, which wraps platform/hosted-manifest-fetch.ts.
   */
  readonly hostedManifestFetch?: HostedManifestFetch;
  /**
   * Composition seam for `bootstrapClaudePlugin` (ATTR-07). When `true`, the
   * enumerated precondition errors are re-thrown (typed) instead of being
   * routed through `notify` as a `(failed) {<reason>}` row. Bootstrap catches
   * the error to skip its autoupdate step, then renders it with
   * `notifyAddFailure`. The public `marketplace add` command path omits this
   * flag and gets the ATTR-07 structured failed row. Omitted (undefined) =>
   * route through notify.
   */
  readonly rethrowPreconditionErrors?: boolean;
  /**
   * RECON-03: notification mode selector. Omitted
   * (undefined) === `{ mode: "standalone" }` -- byte-identical to today.
   * Orchestrated mode suppresses notify() and returns a typed outcome.
   */
  readonly notifications?: AddMarketplaceNotifications;
  /**
   * WB-01: when true, target the local config (`claude-plugins.local.json`)
   * instead of the base config (`claude-plugins.json`). The base config is
   * NEVER touched on the --local path; loadConfig's `absent` arm
   * yields an empty starting shape that saveConfig writes back to the local
   * path.
   */
  readonly local?: boolean;
  /**
   * D-PL2-09: `apply`'s missing-dependency step over one scope. After a
   * standalone add that recorded the marketplace, the add's scope installs
   * the missing dependencies the added marketplace offers, as Claude Code
   * resolves missing dependencies after a marketplace add. Only the
   * `marketplace add` command and `bootstrap` pass it; `apply`, `import` and
   * the install-time add omit it, because they run their own steps.
   */
  readonly installMissingDependencies?: ScopeDependencyInstallFn;
  /**
   * D-PL6-19: the recorded marketplace this add replaces in place. The new
   * source is recorded under the same name, the record's plugins are kept, and
   * a github or url clone it replaced is removed once the state is saved.
   * Import sets it for a settings entry whose name the scope records with
   * another source. A source whose manifest names another marketplace fails
   * as `invalid manifest` and changes nothing.
   */
  readonly replaceRecorded?: string;
  /**
   * D-SG-17 [Address forms]: the source was typed on the `marketplace add`
   * command line, whose parser refuses the URL-scheme ssh forms and every
   * other non-http(s) scheme as Claude Code's does. Only the edge handler of
   * `marketplace add` sets it; `apply`, `import`, `bootstrap`, and the
   * install-time add record a config or manifest string and accept every form
   * the git address validator accepts.
   */
  readonly commandLine?: true;
  /**
   * D-SG-22: a collector that also receives the note of the add's clone, made
   * with `createAddCloneNotes`. Bootstrap passes one, and the same options to
   * `notifyAddFailure`, so its failed block names the clone the add ran. Every
   * other caller omits it: the add keeps its note in its own collector.
   */
  readonly cloneNotes?: AddCloneNotes;
  /** Browser Bootstrap skips this name if either scope already holds it. */
  readonly skipIfRecorded?: string;
  /** Reports the saved result before installing missing dependencies. */
  readonly onOutcome?: (fact: AddFact) => void;
}

/**
 * Resolve the typed add-precondition error from a thrown value, unwrapping ONE
 * level of `Error.cause`. The github guard's MA-9 catch wraps a precondition
 * error via `appendLeakToError` when `cleanupStaging` itself leaks -- that
 * produces a generic `Error` whose `.cause` is the original typed error. Both
 * the unwrapped (no-leak) and wrapped (leak) shapes must classify identically,
 * so ATTR-07 routing survives a cleanup leak. Single level only --
 * a deeper chain is not an add-precondition shape this orchestrator produces.
 *
 * GHB-01: a clone failure whose cause is a `FetchedUrlCause` is the failure
 * itself, so it is not unwrapped; its code stays readable to the classifier.
 * A `HostedManifestFetchError` carries the connection error as its cause, so
 * it is returned as it is too (D-PL5-10). A `GitCommandError` is the failure
 * itself, and its cause (a spawn error, an abort reason) must not replace it
 * (SG-PRC-05). So is a `RepositoryRefusedError`, a clone this extension
 * refused to use, whose cause is git's refusal (D-SG-40).
 */
function unwrapAddError(err: unknown): unknown {
  if (
    err instanceof MarketplaceDuplicateNameError ||
    err instanceof StaleSourceCloneError ||
    err instanceof UnreadableSourceCloneError ||
    err instanceof InvalidMarketplaceManifestError ||
    err instanceof UnsupportedSourceError ||
    err instanceof ManifestReadDeniedError ||
    err instanceof HostedManifestFetchError ||
    err instanceof GitCommandError ||
    err instanceof GitHubTransportsFailedError ||
    err instanceof RepositoryRefusedError
  ) {
    return err;
  }

  if (err instanceof Error && err.cause !== undefined && !(err.cause instanceof FetchedUrlCause)) {
    return err.cause;
  }

  return err;
}

/**
 * MA-14: join the leftover-removal leak and the cleanup leak into ONE value for
 * the MA-9 catch's `appendLeakToError` call (IN-04: both of its arms). A second
 * independent `appendLeakToError` call would build a two-level `Error.cause`
 * chain that `unwrapAddError` cannot see through, silently breaking the
 * `{stale clone}` classification -- so a double fault reads as one leak line
 * instead.
 */
function joinLeaks(a: string | undefined, b: string | undefined): string | undefined {
  if (a === undefined) {
    return b;
  }

  if (b === undefined) {
    return a;
  }

  return `${a}; ${b}`;
}

/**
 * ATTR-07: map an `addMarketplace` precondition error to its
 * closed-set `ContentReason`. Fully `instanceof`-driven (D-48-C) so the
 * catch-all returns `undefined` -- a non-enumerated error (an unforeseen
 * catastrophic failure) re-throws at the entrypoint rather than being silently
 * mislabeled. No substring matching. `handleAddFailure` reports a
 * `StateLockHeldError` before it calls this classifier (FLR-02).
 */
export function classifyAddError(rawErr: unknown): ContentReason | undefined {
  const err = unwrapAddError(rawErr);
  if (err instanceof MarketplaceDuplicateNameError) {
    return "duplicate name";
  }

  if (err instanceof StaleSourceCloneError) {
    return "stale clone";
  }

  if (err instanceof UnreadableSourceCloneError) {
    return err.failure === "permission-denied" ? "permission denied" : "unreadable";
  }

  // MPA-02 / D-11: a manifest fault reads the token `list` and `info` use, so
  // malformed JSON is `unparseable` and a schema-invalid manifest is
  // `invalid manifest`.
  if (err instanceof InvalidMarketplaceManifestError) {
    return narrowProbeError(err);
  }

  if (err instanceof UnsupportedSourceError) {
    return "unsupported source";
  }

  if (err instanceof ManifestReadDeniedError) {
    return "permission denied";
  }

  if (err instanceof RecordedNameMismatchError) {
    return "source mismatch";
  }

  // D-PL5-10: a hosted download that got no answer is `network unreachable`;
  // an answer it refuses (too large, a refused redirect, a URL with userinfo)
  // is `unreadable`. Its HTTP statuses take the git host ladder below.
  if (err instanceof HostedManifestFetchError) {
    return hostedFetchFailureReason(err.failure);
  }

  return err instanceof Error ? errorAddReason(err) : undefined;
}

/**
 * The `classifyAddError` reason of an errno-bearing or git clone error.
 *
 * D-PL5-18: the errno half is `fsErrnoReason`, the mapping `list` and `info`
 * read, so a manifest path that is a directory reads `unreadable`. Its
 * `permission denied` result is dropped here: MPA-02 confines that token to
 * the manifest read (`ManifestReadDeniedError`), so a refused state or config
 * write keeps its own error.
 */
function errorAddReason(err: Error): ContentReason | undefined {
  const errnoReason = fsErrnoReason((err as NodeJS.ErrnoException).code);
  if (errnoReason === "source missing" || errnoReason === "unreadable") {
    return errnoReason;
  }

  // GAUTH-02 / D-76-09: delegate git clone errors to the source-access
  // classifier. It includes the shared auth/network ladder and adds
  // repository-missing and host HTTP statuses for this source-access
  // boundary. The opt-in layer keeps other callers' fallthrough semantics
  // unchanged. The clone catch only cleans staging and rethrows, so this
  // boundary must classify the error before Pi renders a raw exception.
  return classifyGitSourceAccessFailure(err);
}

/**
 * MPA-02: a manifest read refused with EACCES or EPERM, classified as
 * `permission denied` as `list` and `info` read it. Raised only where the add
 * reads the source's manifest, so a refused state or config write keeps its
 * own error.
 */
class ManifestReadDeniedError extends Error {
  constructor(manifestPath: string, cause: Error) {
    super(`cannot read the marketplace manifest ${manifestPath}`, { cause });
    this.name = "ManifestReadDeniedError";
  }
}

/**
 * Reads the manifest, typing a read `narrowProbeError` calls `permission
 * denied` (EACCES or EPERM) as `ManifestReadDeniedError`.
 */
async function readManifestDocument(
  manifestPath: string,
): ReturnType<typeof loadMarketplaceManifestDocument> {
  try {
    return await loadMarketplaceManifestDocument(manifestPath);
  } catch (err) {
    if (err instanceof Error && narrowProbeError(err) === "permission denied") {
      throw new ManifestReadDeniedError(manifestPath, err);
    }

    throw err;
  }
}

/**
 * D-PL5-17: a re-materialized checkout of a recorded marketplace declares
 * another name than the record it repairs. Raised before the rename, so the
 * record and `sources/` stay untouched.
 */
class RecordedNameMismatchError extends Error {
  readonly expectedName: string;
  readonly declaredName: string;
  constructor(expectedName: string, declaredName: string) {
    super(
      `the marketplace "${expectedName}" now declares the name "${declaredName}" at its source`,
    );
    this.name = "RecordedNameMismatchError";
    this.expectedName = expectedName;
    this.declaredName = declaredName;
  }
}

/**
 * Reads the manifest at `manifestPath` and returns the marketplace name it
 * declares. A `__proto__` name fails as `invalid manifest` (D-08-07), a name
 * Claude Code refuses fails with Claude Code's sentence (MKT-01 / D-PL5-28),
 * and a name the scope already holds fails as a duplicate (MA-8), all before
 * any state mutation and on every add caller.
 *
 * D-PL5-17: a repair passes the name of the record it re-materializes. The
 * manifest must declare that name, and the MA-8 check is skipped for it,
 * because the scope holds it by design.
 */
async function newMarketplaceName(
  manifestPath: string,
  marketplaces: ExtensionState["marketplaces"],
  scope: Scope,
  source: ParsedSource,
  expectedName?: string,
): Promise<{ name: string; comparisonJson: string }> {
  const {
    manifest: { name },
    comparisonJson,
  } = await readManifestDocument(manifestPath);
  if (isReservedRecordKey(name)) {
    throw new InvalidMarketplaceManifestError(
      `marketplace.json schema invalid: name "${name}" is reserved`,
    );
  }

  const refusal = addedMarketplaceNameRefusal(name, source, {
    repairedName: expectedName,
    recorded: ownValue(marketplaces, name) !== undefined,
  });
  if (refusal !== undefined) {
    throw new ReservedMarketplaceNameError(refusal);
  }

  if (expectedName !== undefined && name !== expectedName) {
    throw new RecordedNameMismatchError(expectedName, name);
  }

  if (name !== expectedName && ownValue(marketplaces, name) !== undefined) {
    throw new MarketplaceDuplicateNameError(name, scope);
  }

  return { name, comparisonJson };
}

/**
 * ATTR-07: the marketplace subject name for a failed-add row.
 * Post-manifest failures know the derived marketplace name
 * (`MarketplaceDuplicateNameError` carries `mpName`; `StaleSourceCloneError`
 * and `UnreadableSourceCloneError` carry the derived `mpName`), so the row
 * renders on the real subject. Pre-clone/pre-manifest failures (unsupported
 * source, source missing, invalid manifest) have no derived name, so the
 * user-typed `rawSource` is the subject.
 */
function addSubjectName(rawErr: unknown, rawSource: string): string {
  const err = unwrapAddError(rawErr);
  if (err instanceof MarketplaceDuplicateNameError) {
    return err.mpName;
  }

  if (err instanceof StaleSourceCloneError && err.mpName !== undefined) {
    return err.mpName;
  }

  if (err instanceof UnreadableSourceCloneError) {
    return err.mpName;
  }

  return rawSource.startsWith("https://") ? redactRequestUrl(rawSource) : rawSource;
}

/**
 * WR-06: a typed path source names the recorded marketplace only when it
 * resolves, as the add resolves it (`~` expanded, relative to the command's
 * directory), to the record's root or its recorded manifest. The same
 * spelling typed in another directory names another directory, which the add
 * must read. Other kinds match on `samePlannedSource` alone.
 */
export function resolvesToRecord(
  record: ExtensionState["marketplaces"][string],
  rawSource: string,
  cwd: string,
): boolean {
  const typed = parsePluginSource(rawSource);
  if (typed.kind !== "path") {
    return true;
  }

  const onDisk = resolvePathSource(typed.logical, cwd);
  return onDisk === record.marketplaceRoot || onDisk === recordedManifestPath(record);
}

/**
 * LAYER-01 / D-MF-03: the same marketplace may be declared in both config
 * layers of a scope. When exactly one record of the scope has the typed
 * source, a standalone add declares that marketplace in the target layer and
 * reuses the record and its clone: no clone, no git call, no state write. The
 * match is `samePlannedSource`, the reconcile planner's own identity rule, so
 * the declared source never reads as a source mismatch on reload, and for a
 * path source also `resolvesToRecord` (WR-06). A path spelled another way
 * (`~/tools` for `/home/me/tools`) is therefore not a match even when it names
 * the same directory: declaring it would make the planner report a source
 * mismatch on every reload.
 *
 * MPA-01: a target layer that already declares the name with a source that
 * plans the same is the marketplace already added, so the add writes nothing
 * (Claude Code: "already added; nothing changed"). A target layer that
 * declares the name with another source refuses as a duplicate.
 *
 * D-PL5-17: a matched record whose files are gone is not already added.
 * See `repairableSource`.
 *
 * Returns what the add does with the matched record, or `undefined` when no
 * single record matches. Only a standalone add runs this step: reconcile and
 * import never write a config back (WR-09). The reuse arms create no clone,
 * so the caller returns them before the MA-9 / WR-07 cleanup; a repair
 * clones, so the caller runs it under that cleanup as it runs a fresh add.
 */
async function redeclareRecordedSource(
  args: RecordedSourceArgs,
): Promise<RecordedSourceAction | undefined> {
  return recordedSourceAction(args, true);
}

/** Match an orchestrated add to an intact record without writing its source config. */
async function reuseRecordedSource(
  args: RecordedSourceArgs,
): Promise<RecordedSourceAction | undefined> {
  return recordedSourceAction(args, false);
}

/** Resolve an add against the one record that already owns its typed source. */
async function recordedSourceAction(
  args: RecordedSourceArgs,
  declareMissing: boolean,
): Promise<RecordedSourceAction | undefined> {
  const { current, locations, rawSource } = args;
  const [match, ...others] = Object.entries(args.marketplaces).filter(
    ([, record]) =>
      samePlannedSource(record.source, rawSource, args.options) === "same" &&
      resolvesToRecord(record, rawSource, args.cwd),
  );
  if (match === undefined || others.length > 0) {
    return undefined;
  }

  const [name, record] = match;
  const declared = ownValue(current.marketplaces, name);
  if (
    declared !== undefined &&
    samePlannedSource(record.source, declared.source, declared.options) !== "same"
  ) {
    throw new MarketplaceDuplicateNameError(name, locations.scope);
  }

  const source = await repairableSource(record);
  if (source !== undefined) {
    if (!declareMissing) {
      return undefined;
    }

    return { kind: "repair", record, source, declare: declared === undefined };
  }

  if (declared !== undefined || !declareMissing) {
    return { kind: "reuse", added: { status: "unchanged", name } };
  }

  await writeMarketplaceConfigEntry(current, args.targetConfigPath, locations.scopeRoot, name, {
    source: rawSource,
    ...optionFields(args.options),
  });
  return { kind: "reuse", added: { status: "added", name, kind: "declared" } };
}

/** The inputs of the standalone step that matches the typed source to a record. */
interface RecordedSourceArgs {
  readonly marketplaces: ExtensionState["marketplaces"];
  readonly current: ScopeConfig;
  readonly targetConfigPath: string;
  readonly locations: ScopedLocations;
  readonly rawSource: string;
  readonly options?: MarketplaceOptions;
  readonly cwd: string;
}

/** Standalone adds may declare or repair a record. Orchestrated adds only read it. */
type RecordedSourceStep = (args: RecordedSourceArgs) => Promise<RecordedSourceAction | undefined>;

/** A recorded marketplace. */
type MarketplaceRecord = ExtensionState["marketplaces"][string];

/**
 * What a standalone add does with the one record of its typed source: reuse
 * it (MPA-01, LAYER-01) or re-materialize its checkout (D-PL5-17). A repair
 * declares the marketplace in the target layer only when that layer lacks it.
 */
type RecordedSourceAction =
  | { readonly kind: "reuse"; readonly added: UnchangedAdd | SavedAdd }
  | {
      readonly kind: "repair";
      readonly record: MarketplaceRecord;
      readonly source: GitHubSource | UrlSource | HostedManifestSource;
      readonly declare: boolean;
    };

/** The browser checks the same repair condition before retrying an Add. */
export async function missingMarketplaceDownload(
  record: ExtensionState["marketplaces"][string],
): Promise<GitHubSource | UrlSource | HostedManifestSource | undefined> {
  // ST-6 revalidated the stored source when the state loaded.
  const source = record.source as ParsedSource;
  if (source.kind === "github" || source.kind === "url" || source.kind === "hosted") {
    return (await pathExists(record.marketplaceRoot)) ? undefined : source;
  }

  return undefined;
}

/**
 * D-PL5-17: Claude Code re-fetches a registered marketplace whose cache is
 * gone. A github, url, or hosted record whose checkout under `sources/<name>/`
 * is gone returns the source to re-clone or download it from. A path record
 * whose recorded manifest is gone throws an ENOENT error, which reads `source
 * missing`: the add cannot rebuild a directory the user owns. Any other record
 * is intact and returns `undefined`.
 */
async function repairableSource(
  record: MarketplaceRecord,
): Promise<GitHubSource | UrlSource | HostedManifestSource | undefined> {
  const source = record.source as ParsedSource;
  const manifestPath = recordedManifestPath(record);
  if (source.kind === "path" && !(await pathExists(manifestPath))) {
    const missing: NodeJS.ErrnoException = new Error(
      `the recorded marketplace manifest ${manifestPath} no longer exists`,
    );
    missing.code = "ENOENT";
    throw missing;
  }

  return missingMarketplaceDownload(record);
}

/** The marketplace an add recorded, or declared in the target layer. */
type SavedAdd = AddedMarketplace & { readonly kind: "added" | "declared" | "repaired" };
type AddedMarketplace = Extract<AddMarketplaceOutcome, { readonly status: "added" }>;

/** An add that failed with a typed reason. */
type FailedAdd = Extract<AddMarketplaceOutcome, { readonly status: "failed" }>;

/** A marketplace add whose typed source already belongs to an intact record. */
type UnchangedAdd = Extract<AddMarketplaceOutcome, { readonly status: "unchanged" }>;

/**
 * WB-01 mitigation: a CFG-03 invalid-config arm aborts the
 * command BEFORE any state mutation or network call. Thrown so the
 * entrypoint catch routes through `classifyAddError` -> `invalid manifest`
 * with a basename-only cause (T-56-02-05 information disclosure mitigation).
 */
class ConfigInvalidError extends InvalidMarketplaceManifestError {
  constructor(configBasename: string) {
    super(`Config file "${configBasename}" failed schema validation.`);
    this.name = "ConfigInvalidError";
  }
}

/**
 * SG-TRN-02: whether `ref` looks like a commit id with capital letters: it is
 * not a lower-case commit id, but it is one once lower-cased. Claude Code
 * refuses such a marketplace ref before its clone (`wCn`), because git would
 * read it as a branch name that can move. A lower-case id takes the
 * commit-pinned path (D-SG-40).
 */
function isCapitalLetterCommitRef(ref: string | undefined): ref is string {
  return ref !== undefined && !isCommitIdRef(ref) && isCommitIdRef(ref.toLowerCase());
}

/**
 * SG-TRN-02: the refusal of a marketplace ref that looks like a commit id with
 * capital letters. It is an unsupported source, so `classifyAddError` reports
 * `unsupported source`; its own class lets `showsAddCause` show the cause
 * line, which names the ref and the fix, as Claude Code's refusal does.
 */
class CapitalLetterCommitRefError extends UnsupportedSourceError {
  readonly ref: string;
  constructor(rawSource: string, ref: string) {
    super(
      `Cannot add marketplace from "${rawSource}": the ref "${ref}" looks like a commit id ` +
        "with capital letters, which git would read as a branch name that can move; write " +
        "the id in lower case",
    );
    this.name = "CapitalLetterCommitRefError";
    this.ref = ref;
  }
}

/** Claude Code's refusal of a source its `marketplace add` command line cannot read (`g4r`). */
const INVALID_SOURCE_FORMAT =
  "Invalid marketplace source format. Try: owner/repo, https://..., or ./path";

/** A URL whose `scheme://` prefix names its scheme. */
const SCHEME_URL = /^[a-z][a-z0-9+.-]*:\/\//i;

/** The spellings Claude Code's add parser reads as a local path. */
const PATH_PREFIXES = ["./", "../", "/", "~"] as const;

/**
 * D-SG-17 [Address forms]: whether the command line refuses `rawSource`
 * before it parses: a `scheme://` URL whose scheme is not `http` or `https`,
 * as `ssh://`, `git+ssh://`, `ssh+git://`, `git://`, and `file://` are, and
 * any other input that holds both `:` and `/` and is not the scp form or a
 * path, as `file:/x` and `ssh:/h/x` are. Claude Code's add parser (`$Ce`)
 * reads only `http://` and `https://` URLs, the scp form, paths, and
 * `owner/repo`, case-sensitively, and refuses the rest.
 */
function isCommandLineRefusal(rawSource: string): boolean {
  if (rawSource.startsWith("http://") || rawSource.startsWith("https://")) {
    return false;
  }

  if (SCHEME_URL.test(rawSource)) {
    return true;
  }

  return (
    rawSource.includes(":") &&
    rawSource.includes("/") &&
    !isScpGitAddress(rawSource) &&
    !PATH_PREFIXES.some((prefix) => rawSource.startsWith(prefix))
  );
}

/**
 * S5a / S5b / S5c (MA-10): parse the raw source and refuse every kind or ref
 * `marketplace add` cannot record, before any lock, disk, or git access. The
 * refusal is an `UnsupportedSourceError`, classified as `unsupported source`
 * (D-48-C).
 *
 * D-SG-17: `form` `"command-line"` reads a source the user typed on the
 * `marketplace add` command line, which refuses the URL-scheme ssh forms with
 * Claude Code's text before the parser reads them. Without it, the source is
 * a recorded config or manifest string, and every form the git address
 * validator accepts parses.
 */
export function parseAddableSource(
  rawSource: string,
  form?: "command-line",
  options: MarketplaceOptions = {},
): GitHubSource | UrlSource | PathSource | HostedManifestSource {
  if (form === "command-line" && isCommandLineRefusal(rawSource)) {
    throw new UnsupportedSourceError(
      `Cannot add marketplace from "${rawSource}": ${INVALID_SOURCE_FORMAT}`,
    );
  }

  const source = parsePluginSource(rawSource);

  // S5a: the parser produced an unknown kind with a reason, surfaced verbatim
  // on the cause.
  if (source.kind === "unknown") {
    throw new UnsupportedSourceError(
      `Cannot add marketplace from "${rawSource}": ${source.reason}`,
    );
  }

  // S5b: valid-but-unsupported kinds. MURL-01 / D-76-05: `url` is admitted,
  // and MKT-02 / D-PL5-04 admits `hosted`; only `git-subdir` and `npm`
  // (marketplace-level) stay rejected.
  if (source.kind === "git-subdir" || source.kind === "npm") {
    throw new UnsupportedSourceError(
      `Cannot add marketplace from "${rawSource}": unsupported source kind ${source.kind}`,
    );
  }

  // S5c (SG-TRN-02): a github or url ref that looks like a commit id with
  // capital letters, refused as Claude Code refuses it (`wCn`), with the
  // `unsupported source` reason. A lower-case commit id takes the
  // commit-pinned path (SG-PIN-01, D-SG-40).
  if ((source.kind === "github" || source.kind === "url") && isCapitalLetterCommitRef(source.ref)) {
    throw new CapitalLetterCommitRefError(rawSource, source.ref);
  }

  const allowed =
    source.kind === "hosted"
      ? ["settings", "headersHelper", "useStoredHeaders"]
      : ["path", "sparsePaths"];
  if (
    !isMarketplaceOptions(options) ||
    (source.kind === "path" && Object.keys(options).length > 0) ||
    Object.keys(options).some((key) => !allowed.includes(key))
  ) {
    throw new UnsupportedSourceError("Invalid marketplace source options");
  }

  return { ...source, ...options };
}

/**
 * LAYER-07 / D-MF-04: the lock-free add body. It records the marketplace `source` names in
 * `state` and, for a github, url, or hosted source, stages it into
 * `sources/<name>/` with the MA-6 / MA-12 / MA-13 leftover handling and the
 * MA-9 staging cleanup: a git source is cloned, and a hosted source has its
 * catalog downloaded (D-PL5-06). It returns the recorded name and, for every
 * kind but a path source, the final directory. A github or url add also
 * returns the notes of its clone (D-SG-22).
 *
 * LAYER-07 / D-MF-04: a project-scope install that needs a marketplace only
 * the user scope records runs this body inside its own lock, so the project
 * gets the record and the clone or download an explicit `marketplace add
 * --scope project` gives it (D-PL5-20).
 *
 * Locking contract: the caller holds the scope's state lock and owns the
 * config write-back and the save. `proper-lockfile` (`retries: 0`) is not
 * re-entrant, so this body takes no lock of its own. When the caller's
 * transaction does not save, the caller removes the returned `cloneDir`
 * (WR-07), as `runAddInGuard` does for itself. A failure inside this body
 * cleans its own staging (MA-9).
 */
export async function addMarketplaceToState(args: {
  readonly declaredName?: string | undefined;
  readonly ctx?: MarketplaceContext;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly source: ReturnType<typeof parseAddableSource>;
  readonly cwd: string;
  readonly removalOps: RemovalOps;
  readonly gitOps?: GitOps | undefined;
  /** SG-SSH-02: the ssh probe of a GitHub clone. Defaults to DEFAULT_GITHUB_SSH_OPS. */
  readonly gitHubSsh?: GitHubSshOps | undefined;
  /**
   * D-SG-22: the collector the clone's note goes to, so a caller that reports
   * the add can read it after a failure too. Omitted, the body makes its own.
   */
  readonly cloneNotes?: GitHubCloneNotes | undefined;
  /** D-PL5-07: downloads a hosted catalog. Defaults to DEFAULT_HOSTED_MANIFEST_FETCH. */
  readonly hostedManifestFetch?: HostedManifestFetch | undefined;
  /**
   * D-PL5-17: the record whose checkout a repair re-materializes. The clone
   * or download must declare its name, and the record keeps its source and
   * plugins. A path source is never repaired, so its body ignores this.
   */
  readonly previous?: ExtensionState["marketplaces"][string] | undefined;
  /** D-PL6-19: the plugins the new record starts with. Omitted, it starts with none. */
  readonly plugins?: ExtensionState["marketplaces"][string]["plugins"] | undefined;
  /**
   * D-PL6-19: runs once the new source is fetched and its manifest validated,
   * with the name it declares, right before the new clone takes its place.
   */
  readonly beforePlace?: ((name: string) => Promise<void>) | undefined;
}): Promise<{
  readonly name: string;
  readonly cloneDir?: string;
  readonly cloneNotes?: GitHubCloneNotes;
}> {
  const { state, locations, source, cwd, removalOps, beforePlace } = args;
  const gitOps = args.gitOps ?? DEFAULT_GIT_OPS;
  const fetchCatalog = args.hostedManifestFetch ?? DEFAULT_HOSTED_MANIFEST_FETCH;
  const plugins = args.plugins ?? {};
  if (source.kind === "path") {
    return { name: await addPathInGuard({ state, locations, source, cwd, plugins, beforePlace }) };
  }

  const steps =
    source.kind === "hosted"
      ? hostedStagingSteps(
          {
            source,
            fetchCatalog,
            locations,
            ctx: args.ctx,
            name: args.previous?.name ?? args.declaredName,
          },
          removalOps,
        )
      : gitStagingSteps(source, gitOps, args);
  const name = await addStagedInGuard({
    state,
    locations,
    source,
    cwd,
    removalOps,
    previous: args.previous,
    plugins,
    beforePlace,
    steps,
  });
  const cloneDir = await locations.sourceCloneDir(name);
  const { cloneNotes } = steps;
  return cloneNotes === undefined ? { name, cloneDir } : { name, cloneDir, cloneNotes };
}

/** The inputs of `addMarketplaceToState`. */
type AddToStateArgs = Parameters<typeof addMarketplaceToState>[0];

/**
 * How one staged source kind fills its staging tree and recognizes a leftover
 * of its own at the destination. The rest of the add is the shared tail in
 * `addStagedInGuard`.
 */
interface StagingSteps {
  /** Fills the staging tree and writes the kind's ownership marker into it. */
  readonly stage: (stagingDir: string) => Promise<void>;
  /**
   * MA-12 / MA-13: removes the leftover at `finalDir` when it is this
   * extension's own for the same source, and throws for any other tree.
   * Returns the removal leak, or `undefined`.
   */
  readonly recognize: (finalDir: string, derivedName: string) => Promise<string | undefined>;
  /** D-SG-22: the notes of the clones `stage` ran, for a git source. */
  readonly cloneNotes?: GitHubCloneNotes;
}

/**
 * The steps of a github or url add: clone into staging (NFR-5: only these
 * kinds reach `gitOps.clone`), then write the ownership marker before
 * anything can rename the clone into place.
 *
 * D-SG-40: each transport attempt clones in the shape the source's ref asks
 * for (`cloneMarketplaceCheckout`), so a commit-id ref runs the commit-pinned
 * steps inside the attempt the transport loop retries.
 *
 * MURL-01 / D-76-06: source.url is the stored canonical identity; the wire
 * url derives from the source via `networkCloneUrl` (D-2-01, D-2-03), or, for
 * an `owner/repo` source whose ssh probe found the user's ssh authenticated,
 * is the SSH URL (SG-SSH-02). The probe runs on every clone, and nothing
 * keeps its answer. The plan's note goes to the steps'
 * `cloneNotes` under the typed source (D-SG-22). Every host carries the
 * auth bundle of the source's address, which an HTTPS attempt passes on.
 */
function gitStagingSteps(
  source: GitHubSource | UrlSource,
  gitOps: GitOps,
  args: AddToStateArgs,
): StagingSteps {
  const { removalOps } = args;
  const cloneNotes = args.cloneNotes ?? createGitHubCloneNotes();
  const gitHubSsh = args.gitHubSsh ?? DEFAULT_GITHUB_SSH_OPS;
  const auth = cloneAuthFor(source);
  return {
    async stage(stagingDir) {
      // GHB-04: a url source never reads the GitHub base, so an invalid base
      // cannot fail the add of a marketplace outside GitHub.
      const plan = await planMarketplaceClone({
        source,
        force: source.kind === "github" ? transportForce(process.env) : undefined,
        probe: () => gitHubSsh.probe(),
      });
      await cloneOverGitHubTransports({
        plan,
        notes: cloneNotes,
        subject: source.raw,
        surface: "marketplace",
        beforeRetry: () => clearStagingDir(removalOps, stagingDir),
        attempt: (attempt) =>
          cloneMarketplaceCheckout({
            source,
            gitOps,
            dir: stagingDir,
            url: attempt.url,
            ...(source.ref !== undefined && { ref: source.ref }),
            ...(attempt.transport === "https" && { auth }),
          }),
      });
      await writeOwnershipMarker(stagingDir);
    },
    recognize: (finalDir, derivedName) =>
      recognizeLeftover({ finalDir, derivedName, source, gitOps, removalOps }),
    cloneNotes,
  };
}

/**
 * SG-SSH-02, NFR-1, NFR-3: removes the staging directory before a clone's
 * second transport runs, through the add's removal ops, so the retry starts
 * where the first attempt did, with no directory, and a failed add leaves
 * nothing behind. git removes what a failed clone made; the
 * directory is removed anyway. A removal that fails throws; the clone run
 * then throws the first attempt's failure with the removal's added, and the
 * add's own cleanup runs.
 */
async function clearStagingDir(removalOps: RemovalOps, stagingDir: string): Promise<void> {
  await removalOps.rm(stagingDir, { recursive: true, force: true });
}

/**
 * D-PL5-06 / D-PL5-07: the steps of a hosted add: download the catalog into
 * staging with one GET of `source.url`, then mark the tree with that URL. A
 * leftover is ours when its hosted marker records the same URL.
 */
function hostedStagingSteps(request: CatalogRequest, removalOps: RemovalOps): StagingSteps {
  const { source } = request;
  return {
    stage: (stagingDir) => downloadHostedCatalog({ ...request, stagingDir }),
    recognize: (finalDir, derivedName) =>
      recognizeHostedLeftover({ finalDir, derivedName, url: source.url, removalOps }),
  };
}

type RecordedPlugins = ExtensionState["marketplaces"][string]["plugins"];

/**
 * What an add recorded: the name, the new clone of a github, url, or hosted
 * source with the clone notes of the add (D-SG-22), and, for a replace
 * (D-PL6-19), the replaced clone it set aside.
 */
interface AddedToState {
  readonly name: string;
  readonly cloneDir?: string;
  readonly cloneNotes?: GitHubCloneNotes;
  readonly setAside?: string;
}

/**
 * D-PL6-19: move the managed directory of the replaced github, url or hosted
 * marketplace into `sources-staging/`, the same filesystem (D-09), so the new
 * source can take its place. Both getters enforce containment (NFR-10). A
 * path source's directory is the user's own and is never moved. Returns where
 * the directory went, or `undefined` when nothing was moved.
 */
async function setAsideReplacedClone(
  locations: ScopedLocations,
  name: string,
  source: unknown,
): Promise<string | undefined> {
  const kind = parsePluginSource(source).kind;
  const cloneDir = await locations.sourceCloneDir(name);
  if ((kind !== "github" && kind !== "url" && kind !== "hosted") || !(await pathExists(cloneDir))) {
    return undefined;
  }

  const setAside = await locations.sourcesStagingDir(randomUUID());
  await mkdir(path.dirname(setAside), { recursive: true });
  await rename(cloneDir, setAside);
  return setAside;
}

/**
 * D-PL6-19: rename a set-aside clone back to `sources/<name>/`. Returns a leak
 * message when the rename fails, so the caller appends it to its error
 * (MA-9).
 */
async function restoreReplacedClone(
  locations: ScopedLocations,
  name: string,
  setAside: string | undefined,
): Promise<string | undefined> {
  if (setAside === undefined) {
    return undefined;
  }

  const cloneDir = await locations.sourceCloneDir(name);
  try {
    await rename(setAside, cloneDir);
    return undefined;
  } catch (err) {
    return `failed to restore marketplace clone ${setAside} to ${cloneDir}: ${errorMessage(err)}`;
  }
}

async function discardNewClone(
  removalOps: RemovalOps,
  cloneDir: string | undefined,
): Promise<string | undefined> {
  return cloneDir === undefined
    ? undefined
    : cleanupStaging(removalOps, cloneDir, `marketplace final clone ${cloneDir}`);
}

/**
 * D-PL6-19: the lock-free replace body. The caller holds the scope's state
 * lock, as for `addMarketplaceToState`, and saves nothing on a throw. The
 * replaced record leaves the working state and the add runs with its plugins.
 * The replaced clone is set aside only after the new source is fetched and its
 * manifest names the replaced marketplace, so the clone is missing for two
 * renames and the save, not for the fetch. A failed add puts the clone and the
 * record back and throws. A replaced name the scope no longer records gets a
 * plain add.
 */
async function replaceMarketplaceInState(
  args: AddToStateArgs,
  replaced: string,
): Promise<AddedToState> {
  const { state, locations } = args;
  const record = ownValue(state.marketplaces, replaced);
  if (record === undefined) {
    return addMarketplaceToState(args);
  }

  let setAside: string | undefined;
  const beforePlace = async (name: string): Promise<void> => {
    if (name !== replaced) {
      throw new InvalidMarketplaceManifestError(
        `marketplace.json names the marketplace "${name}", not "${replaced}", which it replaces`,
      );
    }

    setAside = await setAsideReplacedClone(locations, replaced, record.source);
  };

  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- state.marketplaces is a dynamic-key Record<string, ...>.
  delete state.marketplaces[replaced];
  let added: AddedToState;
  try {
    added = await addMarketplaceToState({ ...args, plugins: record.plugins, beforePlace });
  } catch (err) {
    setOwn(state.marketplaces, replaced, record);
    throw appendLeakToError(err, await restoreReplacedClone(locations, replaced, setAside));
  }

  return setAside === undefined ? added : { ...added, setAside };
}

/** D-SG-17: the parser form an add reads its source in, from where the source came from. */
function addSourceForm(opts: AddMarketplaceOptions): "command-line" | undefined {
  return opts.commandLine === true ? "command-line" : undefined;
}

/**
 * The source-kind precondition plus the in-guard add. Extracted so the
 * entrypoint try/catch (ATTR-07) wraps BOTH the synchronous source-kind refusal
 * (S5a/S5b -> UnsupportedSourceError) and the guard body uniformly.
 *
 * WB-01 / WR-09: config write-back happens inside the SAME per-scope lock as
 * the state mutation. The config write-back fires only in standalone mode
 * (orchestrated/reconcile-driven calls derive desired state FROM the merged
 * config; writing back would clobber a per-machine override).
 */
async function runAddInGuard(args: {
  opts: AddMarketplaceOptions;
  removalOps: RemovalOps;
  locations: ScopedLocations;
  recordedSource: RecordedSourceStep;
  cloneNotes: GitHubCloneNotes;
}): Promise<UnchangedAdd | SavedAdd> {
  const { opts, locations, recordedSource, removalOps, cloneNotes } = args;
  const source = parseAddableSource(opts.rawSource, addSourceForm(opts), opts.options);

  // WB-01: target-path selection happens ONCE before the lock so
  // the orchestrator NEVER falls back to the base config on ENOENT.
  const targetConfigPath =
    opts.local === true ? locations.localConfigJsonPath : locations.baseConfigJsonPath;
  const configBasename = path.basename(targetConfigPath);

  return withLockedStateTransaction(locations, async (tx) => {
    const state = tx.state;

    const name = opts.skipIfRecorded;
    if (name !== undefined && (await bootstrapRecorded(state, opts.cwd, name))) {
      return { status: "unchanged", name };
    }

    // CFG-03 (T-56-02-05): abort BEFORE any state mutation. The
    // basename-only error message prevents an absolute-path information leak.
    const cfg = await loadConfig(targetConfigPath);
    if (cfg.status === "invalid") {
      throw new ConfigInvalidError(configBasename);
    }

    const current: ScopeConfig = cfg.status === "valid" ? cfg.config : { schemaVersion: 1 };
    const action = await recordedSource({
      marketplaces: state.marketplaces,
      current,
      targetConfigPath,
      locations,
      rawSource: opts.rawSource,
      ...optionFields(opts.options),
      cwd: opts.cwd,
    });
    if (action?.kind === "reuse") {
      return action.added;
    }

    // D-PL5-17: a repair re-materializes through the body a fresh add runs.
    const addArgs: AddToStateArgs = {
      ctx: opts.ctx,
      state,
      locations,
      source: action?.source ?? source,
      cwd: opts.cwd,
      removalOps,
      gitOps: opts.gitOps,
      gitHubSsh: opts.gitHubSsh,
      cloneNotes,
      hostedManifestFetch: opts.hostedManifestFetch,
      previous: action?.record,
      declaredName: opts.declaredName,
    };
    const added: AddedToState =
      opts.replaceRecorded === undefined
        ? await addMarketplaceToState(addArgs)
        : await replaceMarketplaceInState(addArgs, opts.replaceRecorded);

    // WB-01 / WR-09: write-back the marketplace entry to the user-authored
    // config. SKIPPED in orchestrated mode (reconcile derives desired state
    // FROM the config; writing back would clobber a per-machine override), and
    // for a repair whose target layer already declares it.
    await saveAddedMarketplace({
      save: () => tx.save(),
      declare: action?.declare ?? opts.notifications?.mode !== "orchestrated",
      current,
      targetConfigPath,
      locations,
      rawSource: opts.rawSource,
      ...optionFields(opts.options),
      added,
      removalOps,
    });
    return { status: "added", name: added.name, kind: action ? "repaired" : "added" };
  });
}

/** A Project add can finish after Retry refreshes its list but before the User lock. */
async function bootstrapRecorded(
  user: ExtensionState,
  cwd: string,
  name: string,
): Promise<boolean> {
  if (ownValue(user.marketplaces, name) !== undefined) {
    return true;
  }

  const project = await loadState(locationsFor("project", cwd).extensionRoot);
  return ownValue(project.marketplaces, name) !== undefined;
}

/**
 * Writes the config declaration when `declare` is set, then saves the state.
 * The declared `source` is the typed source VERBATIM so the reconcile
 * planner's `samePlannedSource` comparison stays a no-op on the next load.
 *
 * WR-07: by this point a github or url add has ALREADY renamed the clone
 * into its final `sources/<name>/` path, and the body's own MA-9 cleanup
 * catch is out of scope. If the config write-back or the save throws (disk
 * full, EACCES on claude-plugins.json), the state snapshot is discarded (no
 * save) but the clone would be orphaned -- making every retry fail MA-6
 * `{stale clone}` until the user manually deletes the directory (NFR-3
 * violation). Mirror the MA-9 discipline: remove the committed final clone
 * and append any cleanup leak to the rethrown error. A path source has no
 * clone directory. D-PL6-19: a replace puts back the clone it set aside, and
 * after a successful save removes it.
 */
async function saveAddedMarketplace(args: {
  save: () => Promise<void>;
  declare: boolean;
  current: ScopeConfig;
  targetConfigPath: string;
  locations: ScopedLocations;
  rawSource: string;
  options?: MarketplaceOptions;
  added: AddedToState;
  removalOps: RemovalOps;
}): Promise<void> {
  const { added, removalOps } = args;
  try {
    if (args.declare) {
      await writeMarketplaceConfigEntry(
        args.current,
        args.targetConfigPath,
        args.locations.scopeRoot,
        added.name,
        { source: args.rawSource, ...optionFields(args.options) },
      );
    }

    await args.save();
  } catch (err) {
    throw await unwindUnsavedAdd(err, added, removalOps, args.locations);
  }

  await removeSetAsideClone(removalOps, added.setAside);
}

/**
 * D-PL6-19: the error of an add whose save failed, after removing its
 * new clone and putting back any clone a replace set aside, with the cleanup
 * leaks appended (MA-9).
 */
async function unwindUnsavedAdd(
  err: unknown,
  added: AddedToState,
  removalOps: RemovalOps,
  locations: ScopedLocations,
): Promise<Error> {
  let wrapped: unknown = err;
  if (added.cloneDir !== undefined || added.setAside !== undefined) {
    const leak = joinLeaks(
      await discardNewClone(removalOps, added.cloneDir),
      await restoreReplacedClone(locations, added.name, added.setAside),
    );
    wrapped = appendLeakToError(wrapped, leak);
  }

  return wrapped instanceof Error ? wrapped : new Error(errorMessage(wrapped));
}

/**
 * D-PL6-19: once the state is saved, remove the clone a replace set aside.
 * Best-effort post-commit hygiene, as D-18-01 treats remove's cleanup: a leak
 * is only logged, because the replace already succeeded.
 */
async function removeSetAsideClone(
  removalOps: RemovalOps,
  setAside: string | undefined,
): Promise<void> {
  if (setAside === undefined) {
    return;
  }

  const leak = await cleanupStaging(removalOps, setAside, "replaced marketplace clone");
  if (leak !== undefined) {
    hookDebugLog(`post-replace clone cleanup failed: ${leak}`);
  }
}

/**
 * The post-commit settle of one added marketplace: the D-03-INV completion
 * cache invalidation and the D-SEED-01 mirror seeding. Run it only after the
 * state save that recorded the marketplace. Each step is best effort and
 * swallows its own failure, so neither can roll back the committed add
 * (NFR-3).
 */
export async function settleAddedMarketplace(args: {
  readonly locations: ScopedLocations;
  readonly name: string;
  readonly completionCache: CompletionCache;
  readonly gitOps?: GitOps | undefined;
}): Promise<void> {
  const { locations, name, completionCache } = args;

  // D-03-INV: a cache file of an earlier marketplace with this name is stale.
  try {
    await completionCache.dropMarketplaceCache(await locations.pluginCacheFile(name));
  } catch (err) {
    // Cache-refresh failures are swallowed: there is no clean notification
    // shape for "cache failure after a successful state mutation" and
    // emitting a second notify() would double severity routing. The state
    // mutation already succeeded, and each read checks the cache (D-PS-14).
    hookDebugLog(`completion-cache invalidation after add failed: ${errorMessage(err)}`);
  }

  // D-SEED-01 / SEED-01..06: seed same-repo git plugin mirrors from the local
  // marketplace checkout, network-free. Both standalone and reconcile-driven
  // adds seed; seeding touches no network, so it is load-time safe (NFR-5).
  try {
    await seedSameRepoPluginMirrors({
      locations,
      marketplaceName: name,
      gitOps: args.gitOps ?? DEFAULT_GIT_OPS,
    });
  } catch (err) {
    // Seeding is best-effort; the add already committed.
    hookDebugLog(`plugin-mirror seeding after add failed: ${errorMessage(err)}`);
  }
}

/**
 * WR-02 / MA-14 / NFR-9: the advisory line naming a leftover clone the add
 * recognized but could not remove. The presentation layer formats the leak.
 * Undefined for every other failure.
 */
function removalAdvisories(err: unknown): readonly string[] | undefined {
  const cause = unwrapAddError(err);
  return cause instanceof UnremovableLeftoverCloneError
    ? composeLeftoverRemovalAdvisories(cause.removalLeak)
    : undefined;
}

/**
 * The standalone failed-add row, `(failed) {<reason>}` with no child row.
 *
 * GHB-01 / GHB-04: a marketplace row carries no cause (SNM-10). When the GitHub
 * base override rewrote the URL the add fetched, the reason moves to one
 * synthetic failed child row whose cause line ends with the fetched URL, the
 * same shape `marketplace update` renders for a failed refresh. A failure the
 * override did not rewrite keeps the bare row.
 *
 * ADD-10 / UPD-11: a `network error` takes the same child row, and its cause
 * line opens with the `{status} on {url}` frame (`hostFrame`), as on update.
 *
 * ADD-10: the child names the source, not a plugin, so its JSON id is that
 * source alone.
 *
 * MKT-01 / D-PL5-02: a reserved marketplace name takes the same child row, so
 * Claude Code's refusal sentence is its cause line.
 *
 * D-PL5-10: a hosted download that failed without an HTTP status takes it
 * too. Its `unreadable` covers a body over the cap, too many redirects, a
 * refused redirect, and a URL with a user name or password, so the cause line
 * says which. The presentation layer masks the user name and password in the
 * subject and the cause (PMOD-04).
 *
 * D-SG-31: a failure on any git command takes it too, so the cause line shows
 * the typed line, the remedy of its class, and git's output (`showsAddCause`).
 * A `git-missing` failure names the git requirement there (D-SG-07, SG-PRC-06).
 * A failure that is not a git failure, and that no rule here names, keeps the
 * bare row.
 *
 * SG-TRN-02: so does a ref that looks like a commit id with capital letters,
 * so the cause line names the ref and says to write it in lower case.
 *
 * D-SG-22: either shape carries the note of the clone the add ran, with each
 * retry, so a failure after the clone or over both transports names the
 * attempts it made.
 */
function failedAddRow(
  subject: string,
  scope: Scope,
  reason: ContentReason,
  error: Error,
  hostFrame: string | undefined,
  cloneNote: CloneTransportNote | undefined,
): MarketplaceRows<PluginFailedMessage> {
  // NFR-9 / SG-ERR-02: a git failure's chain can end in git's spawn error,
  // which names the absolute path of the git that was found, so the row shows
  // the chain with every path cut, as the apply, import, and install rows
  // show it. The checks below still read the raw `error`.
  const shown = redactedGitFailure(error) ?? error;
  const cause = hostFrame === undefined ? shown : new Error(hostFrame, { cause: shown });
  const unwrapped = unwrapAddError(error);
  if (hostFrame === undefined && !hasFetchedUrlCause(error) && !showsAddCause(unwrapped)) {
    // D-03: a failed marketplace add -> error.
    return {
      name: subject,
      scope,
      status: "failed",
      reasons: [reason],
      severity: "error",
      ...(cloneNote !== undefined && { clone: cloneNote }),
      plugins: [],
    };
  }

  const fetchedRow: PluginFailedMessage = {
    status: "failed",
    name: subject,
    reasons: [reason],
    cause,
    marketplaceSubject: true,
    // D-03/D-06: a failed marketplace add -> error, no reload.
    severity: "error",
    needsReload: false,
  };
  return {
    name: subject,
    scope,
    status: "failed",
    severity: "error",
    ...(cloneNote !== undefined && { clone: cloneNote }),
    plugins: [fetchedRow],
  };
}

/**
 * Whether the unwrapped failure of an add is one whose cause line the user
 * must read: Claude Code's reserved-name refusal (MKT-01), a hosted download
 * that failed without an HTTP status (D-PL5-10), a ref that looks like a
 * commit id with capital letters, whose cause names the ref and the fix
 * (SG-TRN-02), a GitHub clone that failed over both transports, whose cause
 * names both attempts (D-SG-22, upstream `wqo`), or a failure on any git
 * command, `StoredCredentialRejectedError` included, whose cause shows the
 * typed line, the remedy of its class, and git's output (D-SG-31). A
 * `git-missing` failure is one of these, and its cause names the git
 * requirement (D-SG-07, SG-PRC-06). So is a clone this extension refused to
 * use (`RepositoryRefusedError`), whose cause line names the refusal and,
 * when git refused a step, then shows git's typed line and output (D-SG-40,
 * D-SG-31, D-SG-32).
 */
function showsAddCause(unwrapped: unknown): boolean {
  return (
    unwrapped instanceof ReservedMarketplaceNameError ||
    unwrapped instanceof HostedManifestFetchError ||
    unwrapped instanceof CapitalLetterCommitRefError ||
    unwrapped instanceof GitHubTransportsFailedError ||
    unwrapped instanceof GitCommandError ||
    unwrapped instanceof RepositoryRefusedError
  );
}

/**
 * ADD-10: the `{status} on {url}` frame of a clone or a hosted download the
 * host answered with an HTTP status, for a `network error` row. An
 * unsupported source never parsed, and a path source requests nothing, so
 * neither has a frame.
 */
function hostErrorFrame(
  err: unknown,
  opts: AddMarketplaceOptions,
  reason: ContentReason,
): string | undefined {
  if (reason === "unsupported source") {
    return undefined;
  }

  const remoteUrl = remoteUrlOf(parseAddableSource(opts.rawSource, addSourceForm(opts)));
  const frame =
    remoteUrl === undefined ? undefined : hostHttpFailureFrame(unwrapAddError(err), remoteUrl);
  return reason === "network error" ? frame : undefined;
}

/**
 * The URL an add of `source` requests: the clone URL of a github or url
 * source, or the catalog URL of a hosted source (D-PL5-10). A path source
 * requests nothing.
 */
function remoteUrlOf(source: ReturnType<typeof parseAddableSource>): string | undefined {
  switch (source.kind) {
    case "path":
      return undefined;
    case "hosted":
      return source.url;
    case "github":
    case "url":
      return networkCloneUrl(source);
  }
}

/**
 * FLR-02: an add that another process's state lock stopped fails with the
 * row `marketplace update` shows for a held lock: the failed header and one
 * failed child carrying `lock held` and the lock error as its cause. The add
 * takes the lock before it reads a manifest, so the row names the marketplace
 * by the typed source, as every failure before the manifest read does
 * (ATTR-07). Its child names that source, not a plugin, so the child's
 * JSON id is the source alone, as on every failed add (ADD-10). The caller
 * tests the raw error: `unwrapAddError` would read its ELOCKED cause instead.
 */
function surfaceLockHeldAdd(
  opts: AddMarketplaceOptions,
  err: StateLockHeldError,
  orchestrated: boolean,
): FailedAdd {
  if (!orchestrated) {
    notifyWithContext(
      opts.ctx,
      opts.run,
      ADD_CONTEXT,
      marketplaceFailureRows(opts.rawSource, opts.scope, "lock held", err),
      undefined,
      "single",
    );
  }

  return { status: "failed", reason: "lock held", error: err, cause: errorMessage(err) };
}

/**
 * RECON-03: route the catch arm of `addMarketplace` to a typed
 * `AddMarketplaceOutcome`, emitting the standalone notify() row first when the
 * caller is not orchestrated. The outcome is returned on BOTH paths; the
 * standalone entrypoint discards it, and returning it unconditionally is what
 * lets `runAddOutcome` declare a `Promise<AddMarketplaceOutcome>` return the
 * compiler can check (WR-01).
 *
 * D-PL5-16: the non-enumerated catastrophic branch in orchestrated mode reads
 * the token `narrowProbeError` gives the failure behind any cleanup leak, the
 * fallback `classifyOrchestratorThrow` uses for every other `apply`
 * operation: `unreadable`, or its errno token. A malformed-JSON manifest
 * alone reads `"unparseable"` (MPA-02), so `apply` and `import` can tell it
 * from a crash; `outcome.error` keeps the typed error.
 * GHB-03: an `InvalidGitHubBaseUrlError` is the exception. Both modes rethrow
 * it, so an invalid variable fails the whole command.
 *
 * FLR-02: a held state lock fails the add as `lock held` in both modes (see
 * `surfaceLockHeldAdd`).
 *
 * WR-02 / MA-14: the standalone row of a leftover the add could not remove
 * carries one advisory line naming the cleanup failure; the orchestrated
 * outcome carries the same leak in `cause`.
 *
 * GHB-01: the standalone row names the URL actually fetched when the GitHub base
 * override rewrote it (see `failedAddRow`).
 */
function handleAddFailure(
  opts: AddMarketplaceOptions,
  err: unknown,
  orchestrated: boolean,
  cloneNote?: CloneTransportNote,
): FailedAdd {
  if (err instanceof StateLockHeldError) {
    return surfaceLockHeldAdd(opts, err, orchestrated);
  }

  const reason = classifyAddError(err);
  const wrapped = err instanceof Error ? err : new Error(errorMessage(err));
  if (reason === undefined) {
    rethrowInvalidGitHubBaseUrl(err);
    if (!orchestrated) {
      // Not an enumerated add precondition (an unforeseen catastrophic error)
      // -- never swallow it in standalone mode.
      throw err;
    }

    return {
      status: "failed",
      reason: narrowProbeError(withoutCleanupLeaks(err)),
      error: wrapped,
      cause: errorMessage(err),
    };
  }

  if (!orchestrated) {
    // OUT-07 / D-12: `marketplace add` is a single-target op -> Single 1-tuple.
    // The `(failed) {<reason>}` header, or under the GitHub base override a bare
    // `(failed)` header with a failed child row (see `failedAddRow`), renders via
    // the central renderMpHeader seam; ADD_CONTEXT carries the add vocabulary.
    const failedRows: Single<MarketplaceRows<PluginFailedMessage>> = [
      failedAddRow(
        addSubjectName(err, opts.rawSource),
        opts.scope,
        reason,
        wrapped,
        hostErrorFrame(err, opts, reason),
        cloneNote,
      ),
    ];
    const advisories = removalAdvisories(err);
    notifyWithContext(opts.ctx, opts.run, ADD_CONTEXT, failedRows, undefined, "single", {
      ...(advisories !== undefined && { advisories }),
    });
  }

  return { status: "failed", reason, error: wrapped, cause: errorMessage(err) };
}

/**
 * Renders a failed add exactly as the public `marketplace add` command does,
 * for a composer that passed `rethrowPreconditionErrors` and caught the error
 * (bootstrap). An error that is not an add precondition is rethrown. D-SG-22:
 * the block names the clone the add ran, read from the collector in `opts`.
 */
export function notifyAddFailure(opts: AddMarketplaceOptions, err: unknown): void {
  handleAddFailure(opts, err, false, opts.cloneNotes?.note());
}

/**
 * RECON-03: returns `AddMarketplaceOutcome` in orchestrated mode and
 * `undefined` in standalone mode after firing the standalone notification.
 *
 * D-115-10: the overload pair narrows the orchestrated-mode return to
 * `Promise<AddMarketplaceOutcome>`, mirroring `setPluginEnabled`. A reconcile
 * cascade that dropped the row on an absent outcome is now a compile error.
 *
 * WR-01: the overload is backed by a compile-time check, not by an assertion.
 * The orchestrated body is `runOrchestratedAdd`, whose DECLARED return type is
 * `Promise<AddMarketplaceOutcome>`, so TypeScript checks every return statement
 * and the fall-off-the-end path in it: an arm that yielded `undefined`, or the
 * narrower overload return alone would not give that -- TypeScript checks an
 * overload signature against the implementation only loosely.
 */
export function addMarketplace(
  opts: AddMarketplaceOptions & { notifications: { mode: "orchestrated" } },
): Promise<AddMarketplaceOutcome>;
export function addMarketplace(
  opts: AddMarketplaceOptions,
): Promise<AddMarketplaceOutcome | undefined>;
export async function addMarketplace(
  opts: AddMarketplaceOptions,
): Promise<AddMarketplaceOutcome | undefined> {
  // RECON-03: orchestrated mode suppresses every notify() call and returns the
  // typed outcome instead. Standalone (default/omitted) preserves byte-identity.
  if (opts.notifications?.mode === "orchestrated") {
    return runOrchestratedAdd(opts);
  }

  await runAddOutcome(opts, redeclareRecordedSource);
  return undefined;
}

/**
 * The orchestrated add: the add body with a read-only recorded-source step, so
 * a concurrent identical add is an explicit no-op without config write-back.
 * The declared return type is the WR-01 proof.
 */
function runOrchestratedAdd(opts: AddMarketplaceOptions): Promise<AddMarketplaceOutcome> {
  return runAddOutcome(opts, reuseRecordedSource);
}

/**
 * The whole add body. Standalone mode passes the recorded-source step and
 * emits its notify() rows on the way through; the entrypoint above discards
 * its result. The orchestrated step can reuse an intact existing record but
 * never writes the source config or repairs a missing clone.
 */
async function runAddOutcome(
  opts: AddMarketplaceOptions,
  recordedSource: RecordedSourceStep,
): Promise<AddMarketplaceOutcome> {
  const orchestrated = opts.notifications?.mode === "orchestrated";
  // D-08-12: this verb owns a staging lifecycle, so it is the composition root
  // that constructs the removal operations its in-guard helpers perform their
  // cleanup through. The port is required with no default, so there is nothing
  // to fall back to and no way for a new cleanup site to go uninjected.
  const removalOps = createRemovalOps();
  const locations = locationsFor(opts.scope, opts.cwd);
  const clone = createAddCloneNotes(opts.cloneNotes);

  // ATTR-07: route every enumerated precondition failure through notify as a
  // structured `⊘ <subject> [<scope>] (failed) {<reason>}` row on the
  // marketplace subject (D-48-A reasons brace) instead of throwing raw past the
  // orchestrator. Genuinely unexpected/catastrophic errors re-throw -- only the
  // closed-set add preconditions are caught here. The github guard's own catch
  // (cleanupStaging + appendLeakToError) runs FIRST and re-throws; this catch
  // sees the already-cleaned error, so no staging dir leaks.
  let recorded: UnchangedAdd | SavedAdd;
  try {
    recorded = await runAddInGuard({
      opts,
      locations,
      removalOps,
      recordedSource,
      cloneNotes: clone.notes,
    });
  } catch (err) {
    // rethrowPreconditionErrors short-circuits BEFORE the mode branch so the
    // bootstrap composer contract is preserved in BOTH standalone and
    // orchestrated modes (the typed precondition flows past the orchestrator).
    if (opts.rethrowPreconditionErrors === true) {
      // Composition seam (bootstrap): re-throw the typed precondition so the
      // caller can make a control-flow decision (e.g. skip a later step)
      // instead of emitting a structured failed row.
      throw err;
    }

    return withAddClone(handleAddFailure(opts, err, orchestrated, clone.note()), clone.note());
  }

  const recordedName = recorded.name;
  opts.onOutcome?.({
    name: recordedName,
    kind: recorded.status === "unchanged" ? "unchanged" : recorded.kind,
  });
  if (recorded.status === "unchanged") {
    // MPA-01 / D-PL5-19: standalone reports the no-op exactly as before;
    // orchestrated callers consume the typed arm. Nothing changed, so there is
    // nothing to settle.
    if (!orchestrated) {
      const skippedRows: Single<MarketplaceRows<never>> = [
        {
          name: recordedName,
          scope: opts.scope,
          status: "skipped",
          reasons: ["already added"],
          plugins: [],
        },
      ];
      notifyWithContext(opts.ctx, opts.run, ADD_CONTEXT, skippedRows, undefined, "single");
    }

    return recorded;
  }

  // D-03-INV / D-SEED-01: the settle runs after the state commit and before
  // the orchestrated return, so both standalone and reconcile-driven adds
  // settle.
  await settleAddedMarketplace({
    locations,
    name: recordedName,
    completionCache: opts.completionCache,
    gitOps: opts.gitOps,
  });

  if (!orchestrated) {
    await notifyAdded(opts, recordedName, clone.note());
  }

  return withAddClone({ status: "added", name: recordedName }, clone.note());
}

/**
 * D-SG-22: an added or failed outcome with the note of the add's clone, when
 * the add ran a GitHub clone.
 */
function withAddClone<O extends AddedMarketplace | FailedAdd>(
  outcome: O,
  note: CloneTransportNote | undefined,
): O {
  return note === undefined ? outcome : { ...outcome, clone: note };
}

/** D-SG-22: the clone notes of one add, and the note of its clone. */
export interface AddCloneNotes {
  readonly notes: GitHubCloneNotes;
  readonly note: () => CloneTransportNote | undefined;
}

/**
 * D-SG-22: a new collector of an add's clone notes. An add clones at most one
 * source, and the runner keeps that clone's note under the source it cloned:
 * the typed one, or the recorded one for a repair (D-PL5-17). So the add's
 * note is the one kept for the subject recorded last. A reused record, a path
 * source, a hosted catalog, and a clone of a host that is not GitHub record
 * none. Each note is also recorded in `forward`, the caller's collector, which
 * keeps the same rule, so the add's own failure and the caller's report of it
 * name the same clone.
 */
export function createAddCloneNotes(forward?: AddCloneNotes): AddCloneNotes {
  const notes = createGitHubCloneNotes();
  let subject: string | undefined;
  return {
    notes: {
      record: (recorded, note) => {
        subject = recorded;
        notes.record(recorded, note);
        forward?.notes.record(recorded, note);
      },
      noteFor: notes.noteFor,
    },
    note: () => (subject === undefined ? undefined : notes.noteFor(subject)),
  };
}

const NO_DEPENDENCY_INSTALLS: ScopeDependencyInstallResult = {
  rows: [],
  stagingDiagnostics: [],
  mcpConfigNotices: [],
};

/**
 * The standalone `(added)` notification. D-PL2-09: the missing-dependency
 * step runs first, outside the add's lock (CR-01), in the add's scope and
 * only for dependencies the added marketplace offers (SC-1, D-29), and its
 * rows render under the `(added)` header. A step that throws still lets the
 * committed add report before the throw reaches the caller. The block carries
 * the note of the add's clone (D-SG-22).
 */
async function notifyAdded(
  opts: AddMarketplaceOptions,
  recordedName: string,
  cloneNote: CloneTransportNote | undefined,
): Promise<void> {
  let installs = NO_DEPENDENCY_INSTALLS;
  try {
    installs =
      (await opts.installMissingDependencies?.({
        ctx: opts.ctx,
        run: opts.run,
        scope: opts.scope,
        cwd: opts.cwd,
        select: (install) => install.marketplace === recordedName,
      })) ?? NO_DEPENDENCY_INSTALLS;
  } finally {
    // Emit one MarketplaceNotificationMessage per outcome. Severity and
    // reload-hint are computed by the shared seam; callers MUST NOT compose them.
    // Catalog: `path-source` + `github-source` fixtures in catalog-uat.test.ts.
    // OUT-07 / D-12: single-target op -> Single 1-tuple. The `(added)` header
    // renders via the central renderMpHeader seam the spine reuses.
    const addedRows: Single<MarketplaceRows<ScopeDependencyInstallRow>> = [
      {
        name: recordedName,
        scope: opts.scope,
        status: "added",
        ...(cloneNote !== undefined && { clone: cloneNote }),
        plugins: installs.rows,
      },
    ];
    notifyWithContext(opts.ctx, opts.run, ADD_CONTEXT, addedRows, undefined, "single");
    surfaceCascadeStagingDiagnostics(opts.ctx, opts.run, installs.stagingDiagnostics ?? []);
    // AFILE-04: the notices of the step's installs follow the rows they explain.
    notifyMcpConfigNotices(opts.ctx, opts.run, installs.mcpConfigNotices);
  }
}

/**
 * MA-12/MA-13 (D-3-01, D-3-02): recognize whether `finalDir` is the
 * extension's own leftover clone of `source` and, if so, remove it so the
 * caller's atomic rename can proceed. A leftover is recognized only when it
 * carries the ownership marker and its `origin` names the source through
 * `originMatchesSource`. Throws `StaleSourceCloneError` for any
 * other tree, and `UnreadableSourceCloneError` when the tree's `.git/config`
 * cannot be read, so the row names the read failure instead of calling the
 * tree stale. Recognition is the only authority for removal (D-3-02).
 *
 * @returns the leak message from removing a recognized leftover, or
 *   `undefined` when the removal left nothing behind or the destination no
 *   longer exists (IN-06). The caller throws `UnremovableLeftoverCloneError`
 *   for a non-undefined leak, because a partially-removed tree must not be
 *   renamed over (MA-14).
 */
async function recognizeLeftover(args: {
  finalDir: string;
  derivedName: string;
  source: GitHubSource | UrlSource;
  gitOps: GitOps;
  removalOps: RemovalOps;
}): Promise<string | undefined> {
  const { finalDir, derivedName, source, gitOps, removalOps } = args;
  const remotes = await gitOps.listRemotes({ dir: finalDir });
  switch (remotes.kind) {
    case "origin":
      if (
        !originMatchesSource(remotes.url, source) ||
        !(await pathExists(ownershipMarkerPath(finalDir)))
      ) {
        // Carry the derived name so the ATTR-07 entrypoint catch renders the
        // `(failed) {stale clone}` row on the marketplace SUBJECT.
        throw new StaleSourceCloneError(finalDir, derivedName);
      }

      return cleanupStaging(removalOps, finalDir, "marketplace leftover clone");
    case "no-origin":
      throw new StaleSourceCloneError(finalDir, derivedName);
    case "not-a-repo":
      // IN-06: a destination removed since the caller's existence check
      // leaves nothing to recognize, so the rename proceeds.
      if (await pathExists(finalDir)) {
        throw new StaleSourceCloneError(finalDir, derivedName);
      }

      return undefined;
    case "permission-denied":
    case "unreadable":
      throw new UnreadableSourceCloneError(finalDir, derivedName, remotes.kind);
  }
}

/**
 * The shared add body for every staged marketplace source (github, url, and
 * hosted). Owns everything from staging-dir creation through the kind's
 * `stage` step, manifest read, MA-8 duplicate check, MA-6/MA-12/MA-13
 * leftover recognition through the kind's `recognize` step, atomic rename,
 * state mutation, and the MA-9 append-leak-not-mask cleanup catch. The kinds
 * differ only in their steps, so that subtle MA-9 discipline lives in exactly
 * one place.
 *
 * MURL-01 / GAUTH-03: every git-cloned source carries a host-keyed `auth`
 * bundle, so the clone consults the user's git credential helper when the
 * server challenges. A public clone never challenges, so nothing is consulted.
 */
async function addStagedInGuard(args: {
  state: ExtensionState;
  removalOps: RemovalOps;
  locations: ScopedLocations;
  source: GitHubSource | UrlSource | HostedManifestSource;
  cwd: string;
  previous: MarketplaceRecord | undefined;
  steps: StagingSteps;
  plugins: RecordedPlugins;
  beforePlace: ((name: string) => Promise<void>) | undefined;
}): Promise<string> {
  const { state, locations, source, cwd, removalOps, previous, plugins, beforePlace, steps } = args;
  const stagingDir = await locations.sourcesStagingDir(randomUUID());

  let stagedAtFinal = false;
  let finalDir: string | undefined;
  let leftoverLeak: string | undefined;
  try {
    // 1-2. Fill staging and mark it as this extension's own (D-PL5-06).
    await steps.stage(stagingDir);

    // 3-4. Read + validate manifest; MA-8: duplicate name in this scope.
    const catalog =
      source.kind === "hosted"
        ? MARKETPLACE_MANIFEST_MARKER
        : (source.path ?? MARKETPLACE_MANIFEST_MARKER);
    const manifestPath = path.join(stagingDir, catalog);
    const { name: derivedName, comparisonJson } = await newMarketplaceName(
      manifestPath,
      state.marketplaces,
      locations.scope,
      source,
      previous?.name,
    );

    // D-PL6-19: a replace sets the replaced clone aside here, after the clone
    // and the manifest have succeeded and before the destination is probed.
    await beforePlace?.(derivedName);

    // 5. MA-6/MA-12/MA-13: recognize-remove-rename on the final destination.
    // A leftover is the extension's own when it carries the kind's ownership
    // marker for the same source (D-3-01, D-PL5-06). Such a tree
    // is removed so a partial tree cannot leak into installed state (D-3-02);
    // every other outcome throws (MA-13). `sourceCloneDir` has already refused
    // a symlinked destination (PS-1), so recognition and removal act on one
    // directory.
    finalDir = await locations.sourceCloneDir(derivedName);
    if (await pathExists(finalDir)) {
      leftoverLeak = await steps.recognize(finalDir, derivedName);
      if (leftoverLeak !== undefined) {
        // A partially-removed tree must not be renamed over (MA-14).
        throw new UnremovableLeftoverCloneError(finalDir, derivedName, leftoverLeak);
      }
    }

    // 6. Atomic rename -- same FS by D-09 (sources-staging/ and sources/
    //    are siblings under extensionRoot). Ensure the parent (sources/)
    //    exists; on a fresh scope it has not been created yet.
    await mkdir(path.dirname(finalDir), { recursive: true });
    await rename(stagingDir, finalDir);
    stagedAtFinal = true;

    // 7. Mutate state. D-PL5-17: a repair keeps the record's source, cwd,
    // and plugins, and replaces only what the new checkout determines.
    setOwn(state.marketplaces, derivedName, {
      name: derivedName,
      scope: locations.scope,
      source,
      addedFromCwd: cwd,
      plugins,
      ...previous,
      manifestPath: path.join(finalDir, catalog),
      marketplaceRoot: finalDir,
      lastUpdatedAt: new Date().toISOString(),
      lastSuccessfulManifest: comparisonJson,
    });
    return derivedName;
  } catch (err) {
    // MA-9: append leaks rather than mask original error.
    let wrapped: unknown = err;
    if (!stagedAtFinal) {
      const leak = await cleanupStaging(removalOps, stagingDir, "marketplace clone staging");
      wrapped = appendLeakToError(wrapped, joinLeaks(leftoverLeak, leak));
    } else if (finalDir !== undefined) {
      const leak = await cleanupStaging(
        removalOps,
        finalDir,
        `marketplace final clone ${finalDir}`,
      );
      wrapped = appendLeakToError(wrapped, joinLeaks(leftoverLeak, leak));
    }

    throw wrapped instanceof Error ? wrapped : new Error(errorMessage(wrapped));
  }
}

/**
 * The auth bundle a github or url add clones with: `authBundleFor` of the
 * source's canonical address and kind (GAUTH-03, GHB-02). A github source
 * binds github.com, or the override host while
 * PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL is set. A url source binds the host
 * of `source.url`, the canonical identity form (MURL-01 / D-76-06); the url
 * actually cloned derives from `source.raw` via `networkCloneUrl` (D-2-01,
 * D-2-03). git asks the user's helpers for the host of the URL it requests,
 * and the bundle acts only on a failed request to its own host
 * (`platform/git.ts`, D-1-03, T-79-04).
 */
function cloneAuthFor(source: GitHubSource | UrlSource): GitAuthBundle {
  return authBundleFor(canonicalCloneUrl(source), source.kind);
}

async function addPathInGuard(args: {
  state: ExtensionState;
  locations: ScopedLocations;
  source: PathSource;
  cwd: string;
  plugins: RecordedPlugins;
  beforePlace: ((name: string) => Promise<void>) | undefined;
}): Promise<string> {
  const { state, locations, source, cwd, beforePlace } = args;

  // MA-3: source.resolved may point at a directory OR directly at a
  // marketplace.json file. Probe and dispatch.
  //
  // Note: domain/source.ts PathSource exposes `raw` and `logical` (no
  // `resolved` field). We use `source.logical` here since it equals `raw`
  // verbatim (SP-7) and is the on-disk lookup key for path-source `add`.
  //
  // CR-02 (SP-7 / MA-4): Node's fs APIs do NOT perform shell tilde
  // expansion -- stat("~/...") returns ENOENT against a literal "~"
  // directory. Expand "~" and "~/..." against os.homedir() before
  // probing on disk. The stored `source.raw` keeps the verbatim "~"
  // form (SP-7); only the on-disk lookup is rewritten.
  const onDiskPath = resolvePathSource(source.logical, cwd);
  const probe = await stat(onDiskPath);
  let manifestPath: string;
  let marketplaceRoot: string;
  if (probe.isDirectory()) {
    marketplaceRoot = onDiskPath;
    manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  } else if (probe.isFile()) {
    manifestPath = onDiskPath;
    // Walk up two levels: <root>/.claude-plugin/marketplace.json -> <root>
    marketplaceRoot = path.dirname(path.dirname(manifestPath));
  } else {
    // ATTR-07 (S5e): a path that exists but is neither a regular file nor a
    // directory (e.g. a socket / fifo) is an unusable source. Tag it ENOTDIR so
    // classifyAddError routes it structurally to `source missing` alongside the
    // ENOENT (path absent) case -- no substring matching.
    const notUsable = new Error(
      `Local marketplace path is neither a file nor a directory: ${onDiskPath}`,
    ) as NodeJS.ErrnoException;
    notUsable.code = "ENOTDIR";
    throw notUsable;
  }

  // Read + validate manifest; MA-8: duplicate name in scope.
  const { name: derivedName, comparisonJson } = await newMarketplaceName(
    manifestPath,
    state.marketplaces,
    locations.scope,
    source,
  );
  await beforePlace?.(derivedName);

  // MA-4: source already preserves the user-typed `~` verbatim
  // (ParsedSource.raw) via pathSource() factory. We store the parsed
  // source object directly -- ST-6 funnel re-validates on next load.
  setOwn(state.marketplaces, derivedName, {
    name: derivedName,
    scope: locations.scope,
    source,
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot,
    lastUpdatedAt: new Date().toISOString(),
    lastSuccessfulManifest: comparisonJson,
    plugins: args.plugins,
  });
  return derivedName;
}

/**
 * SP-7 / MA-4: the directory or manifest a path source names, as the add
 * reads it: `~` expanded, then resolved against the command's directory.
 */
export function resolvePathSource(logical: string, cwd: string): string {
  return path.resolve(cwd, expandTildePath(logical));
}

function expandTildePath(sourcePath: string): string {
  if (sourcePath === "~") {
    return os.homedir();
  }

  return sourcePath.startsWith("~/") ? path.join(os.homedir(), sourcePath.slice(2)) : sourcePath;
}
