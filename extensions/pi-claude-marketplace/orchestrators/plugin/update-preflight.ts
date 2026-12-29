import { catalogFate, catalogFateNote } from "../../domain/catalog-renames.ts";
import { CLAUDE_CODE_VERSION } from "../../domain/claude-code-version.ts";
import { fromRelease } from "../../domain/dependency-range.ts";
import { earlierReleaseNote } from "../../domain/engine-range.ts";
import { lookupDeclaredPlugin } from "../../domain/manifest-lookup.ts";
import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import {
  requireInstallable,
  requirePartialInstallable,
  resolutionFor,
  resolveStrict,
} from "../../domain/plugin-resolver.ts";
import { parseEntrySource } from "../../domain/source.ts";
import { holdsListedDirectoryPin, withoutTagCommit } from "../../domain/version.ts";
import {
  isRecordedButDisabled,
  loadState,
  rangeVersionOf,
  mcpServerConfigsOf,
  replaceCompatibility,
  replaceUserConfig,
  userConfigFieldsOf,
} from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  errorMessage,
  PluginShapeError,
  rethrowInvalidGitHubBaseUrl,
  StateLockHeldError,
} from "../../shared/errors.ts";
import { classifyGitFailure } from "../../shared/git-failure-classifiers.ts";
import { ownValue } from "../../shared/own-key.ts";
import { narrowResolverNotes, narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import {
  withExistingScopeLock,
  withLockedStateTransaction,
  type LockedStateTransactionDeps,
} from "../../transaction/with-state-guard.ts";
import { authBundleFor } from "../auth-host.ts";
import { pluginCloneTransport } from "../github-transport.ts";
import { defaultPluginTransportContext } from "../marketplace/shared.ts";

import {
  canonicalCloneUrl,
  isPinnedSource,
  materializeMarketplaceTagClone,
  materializeOrRefreshPluginMirror,
  materializePluginClone,
  materializePluginCommitCopy,
  materializeUnpinnedSource,
  networkCloneUrl,
  resolveGitSubdirRoot,
  resolvePluginPin,
} from "./clone-cache.ts";
import { admitResolvedVersion, admitsRange, evaluateCatalogConstraint } from "./constraint-fold.ts";
import { installedCopyReadOptions, readInstalledCopyName } from "./dependency-declaration-read.ts";
import { readReleaseDeclaration } from "./dependency-declaration-read.ts";
import { judgeEngines } from "./engine-check.ts";
import {
  findEarlierRelease,
  MAX_RELEASE_TRIES,
  offersEarlierReleases,
  searchesReleases,
} from "./engine-release-search.ts";
import { newlyDroppedKinds } from "./mcp-verdict.ts";
import { DEFAULT_PACKAGE_INSTALL_OPS, removeInstalledPackages } from "./package-install.ts";
import {
  carriesPrefix,
  isRecordedCandidate,
  isSameRevision,
  resolvePluginVersion,
  resolveTagPinnedPluginVersion,
} from "./shared.ts";
import { evaluateUpdateConstraint } from "./update-constraint-gate.ts";

import type { PluginEntry } from "../../domain/components/plugin.ts";
import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ReleaseTagCandidate } from "../../domain/release-tag.ts";
import type {
  GitPluginRootResult,
  MaterializablePlugin,
  ResolveContext,
  ResolvedPlugin,
} from "../../domain/resolver-types.ts";
import type { GitBackedSource, PathSource } from "../../domain/source.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { RemoteTag } from "../../platform/git.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { EngineRangeError } from "../../shared/errors.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { ContentReason } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { CloneTransport, PluginTransportContext } from "../github-transport.ts";
import type { RenameOps } from "../marketplace/clone-swap.ts";
import type { GitAuthBundle, GitHubSshOps, GitOps } from "../marketplace/shared.ts";
import type {
  PluginUpdateFailedOutcome,
  PluginUpdateSkippedOutcome,
  PluginUpdateUnchangedOutcome,
  UpdateConstraintDisclosure,
} from "../types.ts";
import type { PinnedGitSource } from "./clone-cache.ts";
import type {
  ConstraintRequester,
  UpdateConstraintVerdict,
  UpdateTagPin,
} from "./constraint-fold.ts";
import type { RecordDegradeBaselineReader } from "./mcp-verdict.ts";
import type { UpdateConstraintOptions } from "./update-constraint-gate.ts";

/** Target selected by the three public plugin-update invocation forms. */
export type UpdatePluginsTarget =
  | { readonly kind: "all" }
  | { readonly kind: "marketplace"; readonly marketplace: string }
  | { readonly kind: "plugin"; readonly plugin: string; readonly marketplace: string };

/** Clone-cache operations used while probing one update candidate. */
export interface UpdateCloneCacheSeam {
  readonly resolvePluginPin: typeof resolvePluginPin;
  readonly materializePluginClone: typeof materializePluginClone;
  readonly materializeOrRefreshPluginMirror: typeof materializeOrRefreshPluginMirror;
  readonly materializePluginCommitCopy: typeof materializePluginCommitCopy;
}

/** Direct update request validated and classified by the update flow. */
export interface UpdatePluginsOptions {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly scope?: Scope;
  readonly cwd: string;
  readonly target: UpdatePluginsTarget;
  readonly gitOps?: GitOps;
  /** SG-SSH-02: the ssh probe the marketplace sync plans with; the user's own by default. */
  readonly gitHubSsh?: GitHubSshOps;
  readonly cloneCacheSeam?: UpdateCloneCacheSeam;
  readonly local?: boolean;
  readonly partial?: boolean;
  /**
   * D-SG-19: the command's GitHub transport context, which every plugin clone
   * and `ls-remote` of the command shares. The update root creates one when
   * the caller gives none.
   */
  readonly transportContext?: PluginTransportContext;
  /** D-SG-10: the rename the marketplace sync's swap moves a checkout with. */
  readonly renameOps?: RenameOps;
  /** D-SG-15: the environment the keep variable is read from; the process's by default. */
  readonly environment?: NodeJS.ProcessEnv;
}

/** Candidate state required by the staged update swap. */
export interface PreparedPluginUpdate {
  readonly state: ExtensionState;
  readonly record: ExtensionState["marketplaces"][string]["plugins"][string];
  readonly entry: PluginEntry;
  readonly installable: MaterializablePlugin;
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly resolvedSha?: string;
  /**
   * GV-01: Dependency ranges use the selected tag's version. The display
   * version in `toVersion` also includes the commit.
   */
  readonly resolvedVersion?: string;
  /**
   * D-10-17a: the constraint gate's disclosure, carried from the verdict this
   * preflight already evaluated. REQUIRED-BUT-NULLABLE (never `constraint?:`),
   * so `exactOptionalPropertyTypes` makes an omitting construction site a
   * compile error. This slot has exactly ONE justified consumer --
   * `update-swap.ts`'s `updated`-outcome literal -- because that literal is
   * composed AFTER the swap and this is its only channel back to the
   * preflight's verdict; the `unchanged` rows are built HERE, where the
   * verdict is already in scope, so they read it directly and never this
   * slot. A second consumer re-opens D-10-17a.
   */
  readonly constraint: UpdateConstraintDisclosure | undefined;
  readonly engineNote?: string;
}

/**
 * D-18-04 / D-18-15 / D-23: the four per-verb knobs of the shared
 * materialization path. They are the only behavioral difference between
 * `update`, `reinstall` and `apply`'s catalog convergence inside it.
 */
export interface MaterializationPolicy {
  /**
   * `true` refreshes an unpinned git source's mirror before it reads the
   * mirror's HEAD. `false` reads a present mirror's HEAD with no network and
   * clones only a missing mirror (NFR-5 cache miss).
   */
  readonly refreshSource: boolean;
  /**
   * `true` returns `unchanged` for a candidate at the revision the record
   * holds. `false` re-materializes it, which is how `reinstall` restores
   * deleted artifacts (REI-01 / REI-02).
   */
  readonly skipSameRevision: boolean;
  /**
   * `true` lets the swap's agents commit replace this plugin's own previous
   * agent files whose bytes a user changed, the RINST-01 repair overwrite.
   * `false` keeps `update`'s refusal.
   */
  readonly overwrite: boolean;
  /**
   * D-23: `true` lets a dependent's range pick the highest release tag that
   * satisfies it. `false` judges the range against the candidate the catalog
   * names, with no tag listing, so `apply` takes what `pending` previewed.
   */
  readonly searchReleaseTags: boolean;
  /** Skip the search after an engine mismatch. */
  readonly newestOnly?: true;
}

/**
 * D-18-04 / D-23: `update` refreshes the source, skips the recorded revision,
 * never overwrites, and lets a range pick a release tag. A dependency move
 * runs under it too (UPD-DEP-D1).
 */
const UPDATE_MATERIALIZATION: MaterializationPolicy = {
  refreshSource: true,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: true,
};

/** A background update still resolves dependency ranges but skips the search for an earlier release. */
export function updateMaterialization(run: Pick<NotificationRun, "origin">): MaterializationPolicy {
  return searchesReleases(run)
    ? UPDATE_MATERIALIZATION
    : { ...UPDATE_MATERIALIZATION, newestOnly: true };
}

/** Inputs required to classify and prepare one installed plugin update. */
export interface PreparePluginUpdateOptions {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  /** D-18-04: the calling verb's knobs; required so no caller inherits update's by omission. */
  readonly policy: MaterializationPolicy;
  /** State I/O for the disabled-pin refresh; production callers omit it. */
  readonly stateTransaction?: LockedStateTransactionDeps;
  readonly partial?: boolean;
  /**
   * D-P3-11: the MCP implementation of the calling run. The candidate gate
   * asks for `--partial` against this implementation's view. It is required,
   * so no caller gets a view by leaving it out.
   */
  readonly mcpImplementation: ActiveMcpImplementation;
  /**
   * D-MB-06 / D-P3-13: a cascade never asks because of a switch. When set,
   * the candidate gate also admits, without `--partial`, a candidate that
   * drops nothing the installed record does not drop under
   * `mcpImplementation`, read through this port. A dependency move sets it; a
   * user-run update leaves it out and keeps today's rules (D-P3-12).
   */
  readonly readRecordDegradeBaseline?: RecordDegradeBaselineReader;
  readonly cloneCacheSeam?: UpdateCloneCacheSeam;
  /** Exact clone-cache keys created by the current dependency-planning attempt. */
  readonly cloneCandidates?: Set<string>;
  /**
   * D-10-02 / D-10-19: the constraint gate is composed through this field,
   * defaulted by `policy.searchReleaseTags` to the real
   * `evaluateUpdateConstraint` or the tag-free `evaluateCatalogConstraint`
   * (D-23). The field name is not one the network-free ESLint block in
   * `eslint.config.js` bans, and production omits it.
   */
  readonly constraintGate?: typeof evaluateUpdateConstraint;
  /**
   * D-10-17: materializes a `path`-source pin's marketplace-tag clone,
   * defaulted to the real `materializeMarketplaceTagClone` so the path arm's
   * pin materialization is testable without a real clone.
   */
  readonly pathPinProbe?: typeof materializeMarketplaceTagClone;
  /**
   * D-SG-19: the command's GitHub transport context, whose plan the
   * candidate's clones run over. Every command root passes one; a direct
   * caller that passes none gets a new context made for this preflight
   * (`updateCloneTransport`), with the full skip checks and probe.
   */
  readonly transportContext?: PluginTransportContext;
  /**
   * D-10-18: the run-scoped tag memos an update run allocates once and
   * threads into every target's gate evaluation, so a repository or
   * marketplace clone shared by several targets is listed once.
   */
  readonly constraintTagMemo?: Map<string, readonly RemoteTag[]>;
  readonly constraintMarketplaceTagMemo?: Map<string, readonly ReleaseTagCandidate[]>;
  readonly cleanupClones: (locations: ScopedLocations) => Promise<unknown>;
  /**
   * UPR-03: receives the installed version once the preflight found the
   * record, so a failure thrown before any candidate can show the version it
   * left in place, as a returned preflight failure does.
   */
  readonly onRecord?: (fromVersion: string) => void;
  /**
   * UPD-DEP-D1: the plugins that need this one moved, and the ranges each asks
   * for. The constraint gate folds them in place of their records' declarations.
   */
  readonly requesters?: readonly ConstraintRequester[];
  /**
   * UPD-DEP-D1: the version a dependency plan chose for this move. A candidate
   * at any other version fails the preflight, so a move lands exactly what the
   * plan judged.
   */
  readonly expectVersion?: string;
  /**
   * UPD-DEP-D1 / WR-1: the versions a dependency plan ruled out for this
   * move. The constraint gate folds them out of the range, so the move takes
   * the highest version left.
   */
  readonly excludedVersions?: readonly string[] | undefined;
  /**
   * UPD-DEP-D1: decide the candidate and write nothing, so a caller can judge
   * every dependency move before it makes the first one. A disabled record's
   * pin refresh is the one write the preflight makes, and it is skipped.
   */
  readonly judgeOnly?: true;
}

type PluginStateRecord = PreparedPluginUpdate["record"];

/**
 * NFR-7: a `(failed)` row the preflight itself can reach. It may name the
 * installed version (UPR-03: a failure before any candidate shows the version
 * it left in place) and the error behind it (SRC-01: a source the update could
 * not read or fetch). The four fields only a staged replacement can know stay
 * pinned `never`, so a preflight failure cannot claim a version transition it
 * never attempted, nor a `phaseFailures` aggregate that only phase-3a produces
 * -- the shape `update-flow.ts` narrows on to tell a phase-3a aggregate
 * (already notified, `RECOVERY_PLUGIN_REINSTALL_PREFIX` hint composed from
 * `phaseFailures`) apart from every other failure. Threading any of the four
 * onto a preflight row therefore requires widening this type deliberately, and
 * that widening is what forces the phase-3a narrowing to be revisited
 * alongside it.
 */
export interface PreflightFailedOutcome extends Omit<
  PluginUpdateFailedOutcome,
  "fromCommit" | "phaseFailures" | "reasons" | "toCommit" | "toVersion"
> {
  readonly reasons: readonly ContentReason[];
  readonly fromCommit?: never;
  readonly phaseFailures?: never;
  readonly toCommit?: never;
  readonly toVersion?: never;
}

/**
 * Every verdict the preflight reaches without staging a replacement. A strict
 * subset of the swap stage's `UpdateRunOutcome`, so the update flow returns a
 * preflight verdict straight through to its caller with no cast (NFR-7).
 */
export type UpdatePreflightOutcome =
  PluginUpdateSkippedOutcome | PluginUpdateUnchangedOutcome | PreflightFailedOutcome;

type PartialableUpdateShapeError = PluginShapeError & {
  readonly shape: Extract<PluginShapeError["shape"], { kind: "no-longer-installable" }> & {
    readonly partialable: true;
    readonly unsupportedKinds: readonly string[];
  };
};

interface UpdateCloneProbe {
  readonly probe: (source: GitBackedSource) => Promise<GitPluginRootResult>;
  readonly resolvedSha: () => string | undefined;
  /** The host-bound auth bundle the probe clones with, for the tag copy's fetch too. */
  readonly cloneAuth: (cloneUrl: string, kind: GitBackedSource["kind"]) => GitAuthBundle;
}

/**
 * `cloneAuth` supplies the host-bound auth bundle for both arms below:
 * `authBundleFor` of the clone address. The autoupdate cascade calls this
 * probe with no notification context and gets the same bundle as every other
 * caller, because the bundle depends only on the address (D-3-04).
 *
 * `refreshSource` is the policy knob the unpinned arm passes to the mirror
 * (D-18-04). The pinned arm never fetches a present clone, so it ignores it.
 *
 * D-SG-19: `transportFor` gives both arms the source's clone transport,
 * so a mirror's clone and freshness check and a copy's clone all walk one
 * plan. A pinned source's pin is its sha, so its pin sends nothing.
 */
function makeUpdateCloneProbe(
  seam: UpdateCloneCacheSeam,
  locations: ScopedLocations,
  refreshSource: boolean,
  cloneCandidates: Set<string> | undefined,
  transportFor: (source: GitBackedSource) => CloneTransport,
): UpdateCloneProbe {
  let captured: string | undefined;
  const onCloneCreated = (key: string): void => {
    cloneCandidates?.add(key);
  };

  const cloneAuth = authBundleFor;

  async function probeUnpinned(gitSource: GitBackedSource): Promise<GitPluginRootResult> {
    // GIT-01 / GIT-04 / GIT-03: the shared unpinned step, under the scope's
    // state lock so no `fetch` refreshes the mirror while its commit is read
    // and copied. The preflight runs before the swap takes the lock.
    const result = await withExistingScopeLock(locations, () =>
      materializeUnpinnedSource(seam, {
        locations,
        source: gitSource,
        auth: cloneAuth(canonicalCloneUrl(gitSource), gitSource.kind),
        refresh: refreshSource,
        onCloneCreated,
        transport: transportFor(gitSource),
      }),
    );
    if (result.kind === "materialized") {
      captured = result.resolvedSha;
    }

    return result;
  }

  async function probePinned(gitSource: PinnedGitSource): Promise<GitPluginRootResult> {
    const authBundle = cloneAuth(canonicalCloneUrl(gitSource), gitSource.kind);
    const transport = transportFor(gitSource);
    const pin = await seam.resolvePluginPin({ source: gitSource });
    const cloneRoot = await seam.materializePluginClone({
      locations,
      cloneUrl: pin.cloneUrl,
      pin: pin.pin,
      ...(pin.ref !== undefined && { ref: pin.ref }),
      resolveAuth: () => authBundle,
      onCloneCreated,
      transport,
    });
    if (gitSource.kind === "git-subdir") {
      const subdir = await resolveGitSubdirRoot(cloneRoot, gitSource.path);
      if (subdir.kind !== "materialized") {
        return subdir;
      }

      captured = pin.pin;
      return { ...subdir, resolvedSha: pin.pin };
    }

    captured = pin.pin;
    return { kind: "materialized", pluginRoot: cloneRoot, resolvedSha: pin.pin };
  }

  return {
    probe: (source) => (isPinnedSource(source) ? probePinned(source) : probeUnpinned(source)),
    resolvedSha: () => captured,
    cloneAuth,
  };
}

/**
 * GV-01: a tag-pinned update records the version Claude Code records at the
 * tag, for both source kinds: the declared version with the tag's commit
 * appended, else the commit's own version. The pin itself is what tells
 * "pinned to a release tag" apart from "refreshed to the branch head" or
 * "resolved a `path` source's current copy": a resolved sha is present either
 * way, so the pin travels alongside it rather than being re-derived from it.
 */
async function deriveUpdateToVersion(
  entry: PluginEntry,
  installable: MaterializablePlugin,
  marketplace: Pick<ResolveContext, "marketplaceName" | "marketplaceRoot">,
  resolvedSha: string | undefined,
  pin: UpdateTagPin | undefined,
): Promise<string> {
  if (pin !== undefined) {
    return resolveTagPinnedPluginVersion(entry, installable, marketplace.marketplaceName, pin.oid);
  }

  return resolvePluginVersion(
    entry,
    installable,
    marketplace,
    isGitSourceEntry(entry) ? resolvedSha : undefined,
  );
}

/** Whether `entry` installs from a git source (url / git-subdir / github). */
function isGitSourceEntry(entry: PluginEntry): boolean {
  const kind = parseEntrySource(entry.source).kind;
  return kind === "url" || kind === "git-subdir" || kind === "github";
}

function isPartialableUpdateShapeError(error: unknown): error is PartialableUpdateShapeError {
  return (
    error instanceof PluginShapeError &&
    error.shape.kind === "no-longer-installable" &&
    error.shape.partialable
  );
}

/**
 * What `resolveUpdateCandidate` reaches: a candidate (or a skip or failure
 * verdict), plus a `path`-pin's own resolved sha.
 */
interface UpdateCandidateResolution {
  readonly candidate: MaterializablePlugin | PluginUpdateSkippedOutcome | PreflightFailedOutcome;
  /**
   * The commit a `path`-source pin materialized, when one did. The git arm's
   * own resolved sha is unaffected -- it stays `clone.resolvedSha()`'s own
   * capture, read by the caller exactly as before a pin existed.
   */
  readonly pathResolvedSha: string | undefined;
}

/**
 * D-MB-06 / D-P3-13: whether a candidate the active implementation sees as
 * partially available drops nothing the installed record does not drop
 * under the same implementation, so the gate admits it without `--partial`.
 * Only a caller that passes the baseline reader (a cascade) gets this, and
 * only for a candidate that drops nothing but MCP servers and hooks that the
 * active implementation alone cannot run (D-RG14-04): a drop of any other kind,
 * and of a hook that no implementation runs, keeps the `--partial` rule it had
 * before the MCP implementations split.
 */
async function dropsNothingNew(
  view: ResolvedPlugin,
  neutral: ResolvedPlugin,
  marketplace: ExtensionState["marketplaces"][string],
  gate: {
    readonly plugin: string;
    readonly readRecordDegradeBaseline: RecordDegradeBaselineReader | undefined;
  },
): Promise<boolean> {
  // A partially available view comes only from a resolution that is not
  // unavailable; the second test narrows the type.
  if (
    view.state !== "partially-available" ||
    neutral.state === "unavailable" ||
    gate.readRecordDegradeBaseline === undefined ||
    view.unsupported.some((kind) => kind !== "mcpServers" && neutral.unsupported.includes(kind))
  ) {
    return false;
  }

  const baseline = await gate.readRecordDegradeBaseline(marketplace, gate.plugin);
  return newlyDroppedKinds(view, neutral, baseline).length === 0;
}

async function resolveUpdateCandidate(
  entry: PluginEntry,
  marketplace: ExtensionState["marketplaces"][string],
  clone: Pick<UpdateCloneProbe, "cloneAuth" | "probe">,
  options: {
    readonly plugin: string;
    readonly fromVersion: string;
    readonly partial: boolean;
    readonly mcpImplementation: ActiveMcpImplementation;
    readonly record: PluginStateRecord;
    readonly readRecordDegradeBaseline: RecordDegradeBaselineReader | undefined;
    readonly locations: ScopedLocations;
    readonly pin?: UpdateTagPin;
    readonly pathPinProbe?: typeof materializeMarketplaceTagClone;
    readonly cloneCandidates?: Set<string>;
  },
): Promise<UpdateCandidateResolution> {
  let pathResolvedSha: string | undefined;
  let remoteUrl: string | undefined;
  try {
    const resolved = await resolveStrict(entry, {
      marketplaceRoot: marketplace.marketplaceRoot,
      marketplaceName: marketplace.name,
      marketplaceSource: marketplace.source,
      resolveGitPluginRoot: (gitSource) => {
        remoteUrl = networkCloneUrl(gitSource);
        // D-10-17: overriding `sha` is what routes the EXISTING probe down
        // its already-pinned arm, exactly as an explicitly pinned entry
        // source already does -- no second materialization path exists for
        // a constrained update. `clone.resolvedSha()` (read by the caller
        // after this call returns) already captures whatever this probe
        // resolves to, pinned or not, so nothing here needs to intercept it.
        return clone.probe(
          options.pin === undefined ? gitSource : { ...gitSource, sha: options.pin.oid },
        );
      },
      // D-07-06 / D-10-17: added ONLY when a pin is present, so an
      // unconstrained update's resolver context has exactly the keys it has
      // today (success criterion 3) -- neither field is set at all.
      ...(options.pin !== undefined && {
        pathPluginPin: options.pin.oid,
        resolvePathPluginRoot: async (
          pathSource: PathSource,
          tagPin: string,
        ): Promise<GitPluginRootResult> => {
          // GLK-04 / D-PL7-06: the copy reads the marketplace `.git` that
          // `marketplace update` refreshes under this same scope lock.
          const result = await withExistingScopeLock(options.locations, () =>
            (options.pathPinProbe ?? materializeMarketplaceTagClone)({
              locations: options.locations,
              marketplaceRoot: marketplace.marketplaceRoot,
              marketplaceSource: marketplace.source,
              marketplaceName: marketplace.name,
              pathSource,
              tagOid: tagPin,
              // D-SG-09: a git marketplace's tag copy fetches the tag's
              // commit with the bundle the clone probe builds for its host.
              resolveAuth: clone.cloneAuth,
              onCloneCreated: (key) => options.cloneCandidates?.add(key),
            }),
          );
          if (result.kind === "materialized") {
            pathResolvedSha = result.resolvedSha;
          }

          return result;
        },
      }),
    });
    // D-P3-11: the gate asks for `--partial` against the active
    // implementation's view. The candidate stays the neutral resolution that
    // the swap records. Every implementation blocks what the neutral verdict
    // blocks, so the neutral narrowing below cannot throw once the view passed.
    const view = resolutionFor(resolved, options.mcpImplementation);
    if (options.partial || (await dropsNothingNew(view, resolved, marketplace, options))) {
      requirePartialInstallable(view, "update");
    } else {
      requireInstallable(view, "update");
    }

    requirePartialInstallable(resolved, "update");
    return { candidate: resolved, pathResolvedSha };
  } catch (error: unknown) {
    // GHB-03: an invalid GitHub base override fails the whole command; it never
    // becomes a skipped row.
    rethrowInvalidGitHubBaseUrl(error);
    // GIT-03: `probeUnpinned` takes the state lock; a held lock is the
    // command's own `lock held` failure, never a candidate verdict.
    if (error instanceof StateLockHeldError) {
      throw error;
    }

    return {
      candidate: candidateFailure(error, { ...options, remoteUrl }),
      pathResolvedSha: undefined,
    };
  }
}

/**
 * The verdict for a candidate the resolver could not produce. Only reached
 * after the GHB-03 and GIT-03 rethrows, which fail the whole command.
 *
 * SRC-01: a source the update could not read or fetch fails, as Claude Code's
 * update does. A clone the git host refused reads install's reason for the
 * same answer, and a throw no ladder classifies keeps its cause and no reason
 * -- the source has not stopped being installable. Only the resolver's own
 * refusal skips.
 *
 * `remoteUrl` is the URL of the plugin's git source, unset for a `path`
 * source. When the host answered with an HTTP status, the cause leads with
 * `{status} on {url}`, the status and the URL the clone fetched, as
 * `marketplace update` frames a refused refresh (D-PL7-03, D-PL7-14).
 */
function candidateFailure(
  error: unknown,
  options: {
    readonly plugin: string;
    readonly fromVersion: string;
    readonly remoteUrl: string | undefined;
  },
): PluginUpdateSkippedOutcome | PreflightFailedOutcome {
  const notes = [errorMessage(error)];
  const cause = error instanceof Error ? error : new Error(errorMessage(error));
  const classified = classifyGitFailure(error, { notFound: "source missing" }, options.remoteUrl);
  if (classified !== undefined) {
    const { reason, frame } = classified;
    // Every classified row keeps its cause, the auth row included, so a git
    // failure shows its typed line, its remedy, and git's output, and a cleanup
    // leak its manual-cleanup hint (D-SG-31 amending D-79-03, MA-9, INR-02).
    const rowCause = frame === undefined ? cause : new Error(frame, { cause });
    return failedCandidate(options, notes, [reason], rowCause);
  }

  if (isPartialableUpdateShapeError(error)) {
    return {
      ...skippedCandidate(options, notes, narrowUnsupportedKinds(error.shape.unsupportedKinds)),
      partialUpgradable: true,
    };
  }

  if (error instanceof PluginShapeError && error.shape.kind === "no-longer-installable") {
    // The reason carries a missing directory; the note embeds the absolute
    // path, so no cause rides along.
    const reasons = narrowResolverNotes(error.shape.reasons);
    const reason = reasons.includes("unparseable") ? "unparseable" : "no longer installable";
    return reasons.includes("source missing")
      ? failedCandidate(options, notes, ["source missing"])
      : {
          ...skippedCandidate(options, notes, [reason]),
          ...(error.shape.refusal !== undefined && {
            refusal: redactAbsolutePaths(error.shape.refusal),
          }),
        };
  }

  return failedCandidate(options, notes, [], cause);
}

function skippedCandidate(
  options: { readonly plugin: string; readonly fromVersion: string },
  notes: readonly string[],
  reasons: readonly ContentReason[],
): PluginUpdateSkippedOutcome {
  return {
    partition: "skipped",
    name: options.plugin,
    fromVersion: options.fromVersion,
    notes: [...notes],
    reasons: [...reasons],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };
}

/** UPR-03: a candidate failure names the installed version it left in place. */
function failedCandidate(
  options: { readonly plugin: string; readonly fromVersion: string },
  notes: readonly string[],
  reasons: readonly ContentReason[],
  cause?: Error,
): PreflightFailedOutcome {
  return {
    partition: "failed",
    name: options.plugin,
    fromVersion: options.fromVersion,
    notes: [...notes],
    reasons: [...reasons],
    ...(cause !== undefined && { cause }),
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };
}

/**
 * The slots every static preflight verdict carries, including the version slot
 * only the `skipped` partition ever fills.
 *
 * The version sits here rather than on each arm so the `failed` arm has
 * something to narrow: an absence marker closes a slot the rest of the
 * intersection already declares, while a slot spelled only inside a union arm
 * would be an addition instead.
 */
interface StaticPreflightRowBase {
  readonly plugin: string;
  readonly notes: readonly string[];
  readonly reason: ContentReason;
  readonly fromVersion?: string;
}

/**
 * A static preflight verdict -- one the update reaches without resolving a
 * candidate.
 *
 * `fromVersion` is reachable on the `skipped` partition only. A `failed` row is
 * one for a plugin with no install record (UPR-04), so there is no record to
 * read a version from; pinning the field `never` there keeps a version arrow
 * off a row for a plugin that is not installed.
 */
type StaticPreflightRowOptions =
  | (StaticPreflightRowBase & { readonly partition: "failed"; readonly fromVersion?: never })
  | (StaticPreflightRowBase & { readonly partition: "skipped"; readonly catalogNote?: string });

function staticPreflightRow(
  options: StaticPreflightRowOptions,
): PluginUpdateSkippedOutcome | PreflightFailedOutcome {
  if (options.partition === "failed") {
    return {
      partition: "failed",
      name: options.plugin,
      notes: [...options.notes],
      reasons: [options.reason],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    };
  }

  return {
    partition: "skipped",
    name: options.plugin,
    ...(options.catalogNote !== undefined && { catalogNote: options.catalogNote }),
    ...(options.fromVersion !== undefined && { fromVersion: options.fromVersion }),
    notes: [...options.notes],
    reasons: [options.reason],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };
}

async function triageUpdateMembership(
  plugin: string,
  marketplace: ExtensionState["marketplaces"][string],
): Promise<
  UpdatePreflightOutcome | { readonly record: PluginStateRecord; readonly entry: PluginEntry }
> {
  const record = ownValue(marketplace.plugins, plugin);
  if (record === undefined) {
    // UPR-04: the record is checked before the manifest is read, as Claude
    // Code does, so a plugin with no install record fails as not installed
    // whether the manifest lists it, omits it, or cannot be read -- the row
    // `uninstall` renders. No `fromVersion`: there is no record to read a
    // version from.
    return staticPreflightRow({
      partition: "failed",
      plugin,
      notes: ["not installed"],
      reason: "not installed",
    });
  }

  const document = await loadMarketplaceManifestDocument(marketplace.manifestPath);
  const lookup = lookupDeclaredPlugin(document.manifest, plugin);
  if (lookup.kind === "absent") {
    const catalogNote = catalogFateNote(catalogFate(document, plugin), marketplace.name);
    return staticPreflightRow({
      partition: "skipped",
      plugin,
      ...(catalogNote !== undefined && { catalogNote }),
      notes: ["not in manifest"],
      reason: "not in manifest",
      fromVersion: record.version,
    });
  }

  return { record, entry: lookup.entry };
}

function widensPartialGate(record: PluginStateRecord): boolean {
  return isRecordedButDisabled(record) && !record.compatibility.installable;
}

/**
 * The record fields a disabled-plugin update writes, besides `updatedAt`.
 * MREC-01: the declared MCP servers and the bundle flag are among them, so a
 * declaration-only change writes; every pin holds both, so they change only
 * with the declaration. D-PG10-15: so are the declared options, so a change
 * of them alone writes. `apply` restores the same fields when a deferred
 * enable fails (`reconcile/apply.ts`).
 */
export const DISABLED_PIN_FIELDS = [
  "version",
  "resolvedSource",
  "resolvedSha",
  "resolvedVersion",
  "compatibility",
  "compatibilityBasis",
  "mcpServerConfigs",
  "mcpBundle",
  "userConfig",
] as const satisfies readonly (keyof PluginStateRecord)[];

type DisabledPin = Pick<PluginStateRecord, (typeof DISABLED_PIN_FIELDS)[number]>;

function disabledPinProjection(pin: DisabledPin): string {
  return JSON.stringify([
    pin.version,
    pin.resolvedSource,
    pin.resolvedSha ?? null,
    pin.resolvedVersion ?? null,
    pin.compatibility.installable,
    [...pin.compatibility.notes],
    [...pin.compatibility.supported],
    [...pin.compatibility.unsupported],
    pin.compatibilityBasis,
    pin.mcpServerConfigs,
    pin.mcpBundle,
    pin.userConfig,
  ]);
}

function nextDisabledPin(preflight: PreparedPluginUpdate): {
  readonly compatibility: PluginStateRecord["compatibility"];
  readonly mcpServerConfigs: PluginStateRecord["mcpServerConfigs"];
  readonly mcpBundle: boolean;
  readonly userConfig: Required<Pick<PluginStateRecord, "userConfig">>;
  readonly projection: string;
} {
  const compatibility = {
    installable: preflight.installable.state === "installable",
    notes: [...preflight.installable.notes],
    supported: [...preflight.installable.supported],
    unsupported: [...preflight.installable.unsupported],
  };
  // MREC-01 / D-MB-04: the declared servers of `toVersion`, before
  // substitution.
  const mcpServerConfigs = mcpServerConfigsOf(preflight.installable.declaredMcpServers);
  const mcpBundle = preflight.installable.mcpBundle === true;
  // D-PG10-15: the options `toVersion` declares.
  const userConfig = userConfigFieldsOf(preflight.installable.declaredUserConfig);
  return {
    compatibility,
    mcpServerConfigs,
    mcpBundle,
    userConfig,
    // No `?? shaFallback`: a re-resolution that produced no pin PROJECTS no
    // pin, so a record still carrying one reads as changed and gets it
    // cleared.
    projection: disabledPinProjection({
      version: preflight.toVersion,
      resolvedSource: preflight.installable.pluginRoot,
      ...(preflight.resolvedSha !== undefined && { resolvedSha: preflight.resolvedSha }),
      ...(preflight.resolvedVersion !== undefined && {
        resolvedVersion: preflight.resolvedVersion,
      }),
      compatibility,
      compatibilityBasis: "neutral",
      mcpServerConfigs,
      mcpBundle,
      ...userConfig,
    }),
  };
}

function disabledRefreshWouldWrite(preflight: PreparedPluginUpdate): boolean {
  const next = nextDisabledPin(preflight);
  const current = disabledPinProjection(preflight.record);
  return next.projection !== current;
}

async function refreshDisabledRecord(
  options: PreparePluginUpdateOptions,
  preflight: PreparedPluginUpdate,
): Promise<boolean> {
  return withLockedStateTransaction(
    options.locations,
    async (transaction) => {
      const record = ownValue(
        ownValue(transaction.state.marketplaces, options.marketplace)?.plugins,
        options.plugin,
      );
      if (record === undefined) {
        return false;
      }

      const next = nextDisabledPin(preflight);
      const current = disabledPinProjection(record);
      if (next.projection === current) {
        return false;
      }

      // A disabled update saves its new pin without running the package step.
      // Invalidate our old packages under the lock so enable reads the new lockfile.
      if (
        record.resolvedSource === preflight.installable.pluginRoot &&
        (record.version !== preflight.toVersion || record.resolvedSha !== preflight.resolvedSha)
      ) {
        await removeInstalledPackages(
          DEFAULT_PACKAGE_INSTALL_OPS,
          options.locations,
          record.resolvedSource,
        );
      }

      delete record.heldSha;
      delete record.heldFor;
      record.version = preflight.toVersion;
      record.resolvedSource = preflight.installable.pluginRoot;
      // WR-01: a re-resolution that produced no pin (a `path` source with no
      // satisfying marketplace tag) must not leave the OLD `resolvedSha` on the
      // record -- it would name a commit `resolvedSource` no longer sits at.
      if (preflight.resolvedSha === undefined) {
        delete record.resolvedSha;
      } else {
        record.resolvedSha = preflight.resolvedSha;
      }

      if (preflight.resolvedVersion === undefined) {
        delete record.resolvedVersion;
      } else {
        record.resolvedVersion = preflight.resolvedVersion;
      }

      // MREC-01 / D-P3-02: the refresh writes the neutral verdict.
      replaceCompatibility(record, next.compatibility);
      // MREC-01: the declared MCP servers of the version the record now names.
      record.mcpServerConfigs = next.mcpServerConfigs;
      record.mcpBundle = next.mcpBundle;
      replaceUserConfig(record, next.userConfig);
      record.updatedAt = new Date().toISOString();
      await transaction.save();
      return true;
    },
    options.stateTransaction,
  );
}

async function refreshDisabledPluginUpdate(
  options: PreparePluginUpdateOptions,
  preflight: PreparedPluginUpdate,
  // D-10-13 / D-10-17a: the disabled record refresh runs outside the scope
  // where the gate verdict is local, so the caller passes its OWN
  // `constraintFromVerdict(verdict)` result here -- never
  // `preflight.constraint`, which would make the prepared slot a second
  // consumer and re-open D-10-17a.
  constraint: UpdateConstraintDisclosure | undefined,
): Promise<PluginUpdateSkippedOutcome | PluginUpdateUnchangedOutcome> {
  const wrote = disabledRefreshWouldWrite(preflight)
    ? await refreshDisabledRecord(options, preflight)
    : false;
  // The sweep runs whenever the record's commit identity MOVED -- including
  // to nothing, which is when the old clone stops being referenced at all.
  if (wrote && preflight.resolvedSha !== preflight.record.resolvedSha) {
    try {
      await options.cleanupClones(options.locations);
    } catch (err) {
      // Clone cleanup is hygienic and retries on a later lifecycle operation.
      hookDebugLog(
        `refreshDisabledPluginUpdate: clone cleanup failed for ${options.plugin}: ` +
          errorMessage(err),
      );
    }
  }

  if (
    isSameRevision(preflight.record, preflight.toVersion, preflight.resolvedSha, {
      resolvedVersion: preflight.resolvedVersion,
      searched: options.policy.searchReleaseTags,
    })
  ) {
    return {
      partition: "unchanged",
      name: options.plugin,
      fromVersion: preflight.fromVersion,
      toVersion: preflight.toVersion,
      declaresAgents: false,
      declaresMcp: false,
      constraint,
      declaresWorkflows: false,
    };
  }

  return {
    partition: "skipped",
    name: options.plugin,
    notes: [],
    reasons: ["already disabled"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };
}

/**
 * UPDT-01 / UPDT-02 / D-10-01 stage two: a verdict that admitted with NO
 * pin (a no-tag repository, or a path source that fell back to the
 * marketplace's current copy) has not yet been checked against the
 * intersection -- the tag probe answered nothing. Re-checks the version
 * that actually landed against the SAME range and returns a `skipped`
 * outcome when it is held, or `undefined` to let the caller continue. A
 * pinned verdict skips the check entirely: the tag was already selected
 * FROM the range, so it would always pass.
 */
function rangeHold(
  verdict: UpdateConstraintVerdict,
  offer: ReleaseOffer,
  base: { readonly plugin: string; readonly fromVersion: string },
): PluginUpdateSkippedOutcome | undefined {
  if (verdict.kind !== "admits" || verdict.pin !== undefined) {
    return undefined;
  }

  // GV-01: the range reads the declared version, never the commit a pinned
  // `anthropic-plugin-directory` plugin's recorded version carries.
  const stageTwo = admitResolvedVersion(
    verdict,
    withoutTagCommit(offer.toVersion, offer.resolvedSha),
  );
  return stageTwo.kind === "admitted"
    ? undefined
    : skippedCandidate(base, [stageTwo.cause], ["dependents constrain"]);
}

/**
 * UPD-DEP-D1: a dependency plan judged this move at `expectVersion`; any
 * other candidate is a version the plan never judged, so the move fails.
 */
function unplannedVersion(
  expectVersion: string | undefined,
  toVersion: string,
  base: { readonly plugin: string; readonly fromVersion: string },
): PreflightFailedOutcome | undefined {
  if (expectVersion === undefined || toVersion === expectVersion) {
    return undefined;
  }

  const note = `version ${toVersion} is not version ${expectVersion}, which the dependency plan chose`;
  return failedCandidate(base, [note], [], new Error(note));
}

/**
 * GV-01: Claude Code's update counts a plugin directory plugin up to date when
 * the commit its catalog lists is the one the record holds, with no fetch and
 * before its post-fetch range check (`updatePluginOp`), so a dependent's range
 * its version falls outside does not hold it. Its row names no range.
 * An enabled copy with a new prefix still needs a swap at this commit.
 * `reinstall` re-materializes the recorded revision, so it reads no shortcut.
 */
async function unchangedDirectoryPin(
  options: PreparePluginUpdateOptions,
  marketplaceRoot: string,
  triaged: { readonly record: PluginStateRecord; readonly entry: PluginEntry },
): Promise<PluginUpdateUnchangedOutcome | undefined> {
  const { record } = triaged;
  if (
    !options.policy.skipSameRevision ||
    !holdsListedDirectoryPin(
      parseEntrySource(triaged.entry.source),
      options.marketplace,
      record.resolvedSha,
    )
  ) {
    return undefined;
  }

  if (!isRecordedButDisabled(record)) {
    const manifestName = await readInstalledCopyName(
      installedCopyReadOptions(record, {
        marketplaceRoot,
        pluginClonesDir: options.locations.pluginClonesDir,
      }),
    );
    if (manifestName !== undefined && !carriesPrefix(record, options.plugin, { manifestName })) {
      return undefined;
    }
  }

  return {
    partition: "unchanged",
    name: options.plugin,
    fromVersion: record.version,
    toVersion: record.version,
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  };
}

/**
 * D-SG-19: the clone transport of one update source under the command's
 * context: the plan reads the context's force, checks, and platform, and the
 * note goes to its notes under `<plugin>@<marketplace>`. Every update root
 * passes its context; a direct caller that passes none gets one made for
 * this preflight, so no clone runs without the install's checks.
 */
function updateCloneTransport(
  options: PreparePluginUpdateOptions,
): (source: GitBackedSource) => CloneTransport {
  const context = options.transportContext ?? defaultPluginTransportContext();
  const subject = `${options.plugin}@${options.marketplace}`;
  return (source) => pluginCloneTransport(context, source, subject);
}

/**
 * The `admits` verdict's disclosure, ready for `PreparedPluginUpdate.constraint`
 * (D-10-17a). `undefined` for an unconstrained or held verdict -- held never
 * reaches this call, since `preparePluginUpdate` returns on it earlier, but
 * the type still carries the arm.
 */
function constraintFromVerdict(
  verdict: UpdateConstraintVerdict,
): UpdateConstraintDisclosure | undefined {
  return verdict.kind === "admits"
    ? { disclosure: verdict.disclosure, fellBackToCurrentCopy: verdict.fellBackToCurrentCopy }
    : undefined;
}

/** Shares the requesters, exclusions and tag listings across all offers. */
function constraintGateOptions(
  options: PreparePluginUpdateOptions,
  base: Omit<UpdateConstraintOptions, "marketplaceTagMemo" | "requesters" | "seam" | "tagMemo">,
): UpdateConstraintOptions {
  return {
    ...base,
    ...(options.requesters !== undefined && { requesters: options.requesters }),
    excludedVersions: options.excludedVersions,
    ...(options.constraintTagMemo !== undefined && { tagMemo: options.constraintTagMemo }),
    ...(options.constraintMarketplaceTagMemo !== undefined && {
      marketplaceTagMemo: options.constraintMarketplaceTagMemo,
    }),
  };
}

/** D-23: Use the supplied gate or the one the policy selects. */
function selectConstraintGate(
  options: PreparePluginUpdateOptions,
): typeof evaluateUpdateConstraint {
  if (options.constraintGate !== undefined) {
    return options.constraintGate;
  }

  return options.policy.searchReleaseTags ? evaluateUpdateConstraint : evaluateCatalogConstraint;
}

/** The record and marketplace entry for one update. */
interface UpdateSubject {
  readonly state: ExtensionState;
  readonly marketplace: ExtensionState["marketplaces"][string];
  readonly entry: PluginEntry;
  readonly record: PluginStateRecord;
}

/** One release and its resolved files. */
interface ReleaseOffer {
  readonly candidate: MaterializablePlugin;
  readonly toVersion: string;
  readonly resolvedSha: string | undefined;
  readonly pin: UpdateTagPin | undefined;
}

/** The selected release and the explanation for its row. */
interface SettledOffer {
  readonly offer: ReleaseOffer;
  readonly engineNote?: string;
  /** Set when the release is not the highest that the dependents admit. */
  readonly belowCeiling?: true;
}

function isRecordedOffer(
  options: PreparePluginUpdateOptions,
  record: PluginStateRecord,
  offer: ReleaseOffer,
): boolean {
  return isRecordedCandidate(record, {
    toVersion: offer.toVersion,
    resolvedSha: offer.resolvedSha,
    pluginRoot: offer.candidate.pluginRoot,
    resolvedVersion: offer.pin?.version,
    searchedReleaseTags: options.policy.searchReleaseTags,
  });
}

function heldCommitOf(
  options: PreparePluginUpdateOptions,
  record: PluginStateRecord,
  offer: ReleaseOffer,
): string | undefined {
  return options.policy.skipSameRevision &&
    offer.resolvedSha !== undefined &&
    offer.resolvedSha !== record.resolvedSha &&
    isSameRevision(record, offer.toVersion, offer.resolvedSha, {
      resolvedVersion: offer.pin?.version,
      searched: options.policy.searchReleaseTags,
    }) &&
    (isRecordedButDisabled(record) || carriesPrefix(record, options.plugin, offer.candidate))
    ? offer.resolvedSha
    : undefined;
}

async function settleHeldCommit(
  options: PreparePluginUpdateOptions,
  compared: PluginStateRecord,
  entry: PluginEntry,
  heldSha: string,
  heldFor?: string,
): Promise<void> {
  if (options.judgeOnly === true) {
    return;
  }

  const source = parseEntrySource(entry.source);
  if (
    "sha" in source &&
    isPinnedSource(source) &&
    (compared.heldSha !== heldSha || compared.heldFor !== heldFor)
  ) {
    try {
      await withLockedStateTransaction(
        options.locations,
        async (transaction) => {
          const record = ownValue(
            ownValue(transaction.state.marketplaces, options.marketplace)?.plugins,
            options.plugin,
          );
          if (
            record?.version === compared.version &&
            record.resolvedSha === compared.resolvedSha &&
            (record.heldSha !== heldSha || record.heldFor !== heldFor)
          ) {
            record.heldSha = heldSha;
            if (heldFor === undefined) {
              delete record.heldFor;
            } else {
              record.heldFor = heldFor;
            }

            await transaction.save();
          }
        },
        options.stateTransaction,
      );
    } catch (err) {
      // The next offline plan can offer this pin again.
      hookDebugLog(
        `settleHeldCommit: could not remember the pin for ${options.plugin}: ${errorMessage(err)}`,
      );
    }
  }

  try {
    await options.cleanupClones(options.locations);
  } catch (err) {
    hookDebugLog(
      `settleHeldCommit: clone cleanup failed for ${options.plugin}: ${errorMessage(err)}`,
    );
  }
}

/** Keep the declared ranges but drop the claim that this release is the highest they admit. */
function withoutPin(verdict: UpdateConstraintVerdict): UpdateConstraintVerdict {
  return verdict.kind === "admits" ? admitsRange(verdict.range, verdict.holders) : verdict;
}

/** D-10-17: the release tag a verdict chose, if it chose one. */
function pinOf(verdict: UpdateConstraintVerdict): UpdateTagPin | undefined {
  return verdict.kind === "admits" ? verdict.pin : undefined;
}

/** What the plugin's dependents hold it to, inside `releaseBounds` for a search. */
function judgeRanges(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  releaseBounds?: readonly string[],
): Promise<UpdateConstraintVerdict> {
  return selectConstraintGate(options)(
    constraintGateOptions(options, {
      plugin: options.plugin,
      marketplace: options.marketplace,
      entry: subject.entry,
      marketplaceRoot: subject.marketplace.marketplaceRoot,
      marketplaceSource: subject.marketplace.source,
      state: subject.state,
      locations: options.locations,
      ...(releaseBounds !== undefined && { releaseBounds }),
    }),
  );
}

/** Each offer needs its own clone probe because the probe remembers the commit it reached. */
async function readOffer(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  pin: UpdateTagPin | undefined,
): Promise<ReleaseOffer | PluginUpdateSkippedOutcome | PreflightFailedOutcome> {
  const { entry, marketplace, record } = subject;
  const clone = makeUpdateCloneProbe(
    options.cloneCacheSeam ?? {
      resolvePluginPin,
      materializePluginClone,
      materializeOrRefreshPluginMirror,
      materializePluginCommitCopy,
    },
    options.locations,
    options.policy.refreshSource,
    options.cloneCandidates,
    updateCloneTransport(options),
  );
  const { candidate, pathResolvedSha } = await resolveUpdateCandidate(entry, marketplace, clone, {
    plugin: options.plugin,
    fromVersion: record.version,
    partial: options.partial === true || widensPartialGate(record),
    mcpImplementation: options.mcpImplementation,
    record,
    readRecordDegradeBaseline: options.readRecordDegradeBaseline,
    locations: options.locations,
    ...(options.cloneCandidates !== undefined && { cloneCandidates: options.cloneCandidates }),
    ...(options.pathPinProbe !== undefined && { pathPinProbe: options.pathPinProbe }),
    ...(pin !== undefined && { pin }),
  });
  if ("partition" in candidate) {
    return candidate;
  }

  const resolvedSha = clone.resolvedSha() ?? pathResolvedSha;
  const toVersion = await deriveUpdateToVersion(
    entry,
    candidate,
    { marketplaceName: options.marketplace, marketplaceRoot: marketplace.marketplaceRoot },
    resolvedSha,
    pin,
  );
  return { candidate, toVersion, resolvedSha, pin };
}

function judgeOfferEngines(
  subject: UpdateSubject,
  offer: ReleaseOffer,
): ReturnType<typeof judgeEngines> {
  return judgeEngines({
    entry: subject.entry,
    resolved: offer.candidate,
    marketplace: {
      marketplaceRoot: subject.marketplace.marketplaceRoot,
      marketplaceSource: subject.marketplace.source,
    },
    sourcePin: offer.pin?.oid,
    releaseVersion: offer.pin?.version,
  });
}

/** Skip unusable copies. A download failure ends the search. */
async function takeEarlierOffer(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  pin: UpdateTagPin,
): Promise<ReleaseOffer | undefined> {
  const offer = await readOffer(options, subject, pin);
  if ("partition" in offer) {
    if ("cause" in offer) {
      throw offer.cause;
    }

    return undefined;
  }

  const declared = await readReleaseDeclaration(offer.candidate.pluginRoot, pin.version);
  return declared === undefined || (await judgeOfferEngines(subject, offer)) !== undefined
    ? undefined
    : offer;
}

/** D-CPL5-06: An update must advance. Reinstall also accepts the installed version. */
async function findEarlierOffer(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  newest: EngineRangeError,
): Promise<SettledOffer | undefined> {
  const floor = fromRelease(rangeVersionOf(subject.record), !options.policy.skipSameRevision);
  if (
    floor === undefined ||
    options.policy.newestOnly === true ||
    !options.policy.searchReleaseTags ||
    !offersEarlierReleases(options.marketplace, {
      source: parseEntrySource(subject.entry.source),
      marketplaceSource: subject.marketplace.source,
    })
  ) {
    return undefined;
  }

  const { found } = await findEarlierRelease({
    newest,
    tries: MAX_RELEASE_TRIES,
    pick: async (below) =>
      pinOf(await judgeRanges(options, subject, below === undefined ? [floor] : [floor, below])),
    take: (pin) => takeEarlierOffer(options, subject, pin),
  });
  return found === undefined
    ? undefined
    : {
        offer: found.value,
        engineNote: earlierReleaseNote(found.pin.version, found.passedOver),
        belowCeiling: true,
      };
}

async function settleEngines(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  offer: ReleaseOffer,
): Promise<SettledOffer | PluginUpdateSkippedOutcome> {
  const { record } = subject;
  if (offer.resolvedSha === record.resolvedSha && isRecordedOffer(options, record, offer)) {
    return { offer };
  }

  const answer = await judgeOfferEngines(subject, offer);
  if (answer === undefined) {
    return { offer };
  }

  if (answer.kind === "noted") {
    return { offer, engineNote: answer.note };
  }

  const earlier = await findEarlierOffer(options, subject, answer.error);
  if (earlier !== undefined) {
    return earlier;
  }

  if (offer.resolvedSha !== undefined) {
    await settleHeldCommit(
      options,
      subject.record,
      subject.entry,
      offer.resolvedSha,
      CLAUDE_CODE_VERSION,
    );
  }

  return skippedCandidate(
    { plugin: options.plugin, fromVersion: record.version },
    [answer.error.message],
    ["engines mismatch"],
  );
}

/** The release to go on with, or the row of a plugin that stays as it is. */
async function settleOffer(
  options: PreparePluginUpdateOptions,
  subject: UpdateSubject,
  verdict: UpdateConstraintVerdict,
  first: ReleaseOffer,
): Promise<SettledOffer | UpdatePreflightOutcome> {
  const base = { plugin: options.plugin, fromVersion: subject.record.version };
  const hold = rangeHold(verdict, first, base);
  if (hold !== undefined) {
    return hold;
  }

  const heldSha = heldCommitOf(options, subject.record, first);
  const settled =
    heldSha === undefined ? await settleEngines(options, subject, first) : { offer: first };
  if ("partition" in settled) {
    return settled;
  }

  const unplanned = unplannedVersion(options.expectVersion, settled.offer.toVersion, base);
  if (unplanned !== undefined) {
    return unplanned;
  }

  if (heldSha !== undefined) {
    await settleHeldCommit(options, subject.record, subject.entry, heldSha);
    return unchangedOutcome(options, subject.record, first, verdict);
  }

  const { record } = subject;
  const { offer } = settled;
  if (
    options.policy.skipSameRevision &&
    !isRecordedButDisabled(record) &&
    isRecordedOffer(options, record, offer) &&
    carriesPrefix(record, options.plugin, offer.candidate)
  ) {
    return unchangedOutcome(options, record, offer, verdict);
  }

  return settled;
}

function unchangedOutcome(
  options: PreparePluginUpdateOptions,
  record: PluginStateRecord,
  offer: ReleaseOffer,
  verdict: UpdateConstraintVerdict,
): PluginUpdateUnchangedOutcome {
  return {
    partition: "unchanged",
    name: options.plugin,
    fromVersion: record.version,
    toVersion: offer.toVersion,
    declaresAgents: false,
    declaresMcp: false,
    // D-10-13: the ceiling disclosure, read from the SAME verdict the
    // preflight already holds -- never routed through `prepared`.
    constraint: constraintFromVerdict(verdict),
    declaresWorkflows: false,
  };
}

/** Resolves, validates, and classifies one plugin before any staged replacement. */
export async function preparePluginUpdate(
  input: PreparePluginUpdateOptions,
): Promise<PreparedPluginUpdate | UpdatePreflightOutcome> {
  const options = {
    ...input,
    constraintTagMemo: input.constraintTagMemo ?? new Map<string, readonly RemoteTag[]>(),
    constraintMarketplaceTagMemo:
      input.constraintMarketplaceTagMemo ?? new Map<string, readonly ReleaseTagCandidate[]>(),
  };
  const state = await loadState(options.locations.extensionRoot);
  const marketplace = ownValue(state.marketplaces, options.marketplace);
  if (marketplace === undefined) {
    return staticPreflightRow({
      partition: "skipped",
      plugin: options.plugin,
      notes: [`marketplace "${options.marketplace}" not found in ${options.scope} scope`],
      reason: "not in manifest",
    });
  }

  const triaged = await triageUpdateMembership(options.plugin, marketplace);
  if ("partition" in triaged) {
    return triaged;
  }

  const { record, entry } = triaged;
  const subject = { state, marketplace, record, entry };
  options.onRecord?.(record.version);

  // D-10-03: the gate runs after triage (there must be a record and a
  // manifest entry to constrain) and before candidate resolution (a held
  // verdict must never reach the clone probe). Every other constraint branch
  // stays inside the leaf -- `preparePluginUpdate` is already close to
  // ESLint's cognitive-complexity cap.
  const verdict = await judgeRanges(options, subject);
  if (verdict.kind === "held") {
    return skippedCandidate(
      { plugin: options.plugin, fromVersion: record.version },
      [verdict.cause],
      ["dependents constrain"],
    );
  }

  const listedAtRecord = await unchangedDirectoryPin(options, marketplace.marketplaceRoot, triaged);
  if (listedAtRecord !== undefined) {
    return listedAtRecord;
  }

  const first = await readOffer(options, subject, pinOf(verdict));
  if ("partition" in first) {
    return first;
  }

  const settled = await settleOffer(options, subject, verdict, first);
  if ("partition" in settled) {
    return settled;
  }

  const { offer, engineNote } = settled;
  const constraint = constraintFromVerdict(
    settled.belowCeiling === true ? withoutPin(verdict) : verdict,
  );
  const prepared: PreparedPluginUpdate = {
    state,
    record,
    entry,
    installable: offer.candidate,
    fromVersion: record.version,
    toVersion: offer.toVersion,
    // D-10-17a: the ONE consumer of this slot is `update-swap.ts`'s
    // `updated`-outcome literal -- the prepared update is its only channel
    // back to the verdict this preflight already evaluated.
    constraint,
    ...(offer.resolvedSha !== undefined && { resolvedSha: offer.resolvedSha }),
    ...(offer.pin !== undefined && { resolvedVersion: offer.pin.version }),
    ...(engineNote !== undefined && { engineNote }),
  };
  return isRecordedButDisabled(record) && options.judgeOnly !== true
    ? finishDisabledPreflight(options, prepared, constraint)
    : prepared;
}

/**
 * D-05 / D-18-05: the disabled-record pin refresh is update's alone. A policy
 * that re-materializes the recorded revision (reinstall's) reaches a disabled
 * record only when it was disabled after the verb read it, and skips it as
 * `already disabled` without writing the record.
 */
async function finishDisabledPreflight(
  options: PreparePluginUpdateOptions,
  prepared: PreparedPluginUpdate,
  constraint: UpdateConstraintDisclosure | undefined,
): Promise<PluginUpdateSkippedOutcome | PluginUpdateUnchangedOutcome> {
  if (!options.policy.skipSameRevision) {
    return {
      partition: "skipped",
      name: options.plugin,
      notes: [],
      reasons: ["already disabled"],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    };
  }

  return refreshDisabledPluginUpdate(options, prepared, constraint);
}

/**
 * Discriminates a finished preflight verdict from a candidate ready to swap.
 * Typed on the narrow `UpdatePreflightOutcome` so the flow's verdict arm keeps
 * the four `never` proofs instead of widening to `PluginUpdateOutcome` (NFR-7).
 */
export function isUpdatePreflightOutcome(
  value: PreparedPluginUpdate | UpdatePreflightOutcome,
): value is UpdatePreflightOutcome {
  return "partition" in value;
}
