import { AsyncLocalStorage } from "node:async_hooks";
import * as fs from "node:fs";
import * as path from "node:path";

import { hookDebugLog } from "../shared/debug-log.ts";
import {
  errorMessage,
  FetchedUrlCause,
  GitCommandError,
  StoredCredentialRejectedError,
} from "../shared/errors.ts";
import {
  GITHUB_HOST,
  gitHubAddressOf,
  gitHubInsteadOfPairs,
  gitHubSubmoduleInsteadOfPairs,
  gitHubWireUrl,
} from "../shared/github-base-url.ts";
import { redactAbsolutePaths, redactShownText } from "../shared/redact-absolute-paths.ts";

import { failedRemoteUrl } from "./git-failure-kind.ts";
import { configValues, NODE_GIT_PROCESS, SSH_CONFIG_READ } from "./git-process.ts";
import { gitTimeoutMs } from "./git-timeout.ts";

import type { GitProcess, GitRequest, GitResult, SshRun, SystemGitProcess } from "./git-process.ts";

/**
 * platform/git.ts -- the git surface of the extension (D-18, D-19, D-20).
 *
 * SG-TRN-01, D-SG-01 (reverses D-21): every operation runs system git
 * through `platform/git-process.ts`, the one git transport. The network
 * verbs `clone`, `fetchCommit`, `resolveRemoteRef`, and `listRemoteTags`,
 * the fetch and the tree write of `checkoutPinnedCommit` (D-SG-40),
 * `checkout` with `lazyFetch` (D-SG-40), and `updateSubmodules` on the network
 * lane (D-SG-36, D-SG-39), send their requests through `runRemote`, the one network request path of
 * this module: the network lane, the D-SG-13 limit, the D-PL8-24 abort
 * signal, the D-SG-16 `insteadOf` pair, and the GAUTH-04 failure mapping. A
 * request runs once (D-SG-27). With no usable git on PATH they reject with
 * the git process module's `git-missing` GitCommandError before a request
 * goes out (SG-PRC-06). `checkout` without `lazyFetch`,
 * `resolveRef`, `listLocalTags`, and `listRemotes` run on the local lane,
 * which reaches no transport. `resolveRef` answers undefined for a ref that
 * names no commit, and `resolveRemoteRef` for a ref the remote does not
 * advertise. Each function takes the git process as a defaulted last
 * parameter, and every request it sends takes its limit from
 * `gitTimeoutMs()` (D-SG-13). SG-SSH-02: `probeGitHubSsh` runs Claude Code's
 * ssh probe of GitHub through the same git process, with its own fixed limit.
 * D-SG-18: `userSshOverride`, `sshUrlRewritten`, and `sshShowsDirectGitHub`
 * are the checks that keep a GitHub plugin clone on SSH; each reads the user's
 * own settings only. SG-SSH-05: `sshShowsDirectGitHubThroughGit` is the
 * Windows form of the last check, through git.
 *
 * D-SG-36, D-SG-39: submodules come only when a caller asks. A clone passes
 * `--no-recurse-submodules` (C5) unless it asks for `recurseSubmodules`, and
 * `updateSubmodules` fills a clone's submodules on the local lane, from the
 * module stores its git directory already holds, or on the network lane
 * through `runRemote`. `readSubmodulePaths` and `grepCached` are the two
 * local-lane reads of upstream's marketplace submodule selection.
 *
 * NOT exposed:
 *   - an auth surface beyond the optional `opts.auth` bundle, the
 *     `GitAuthBundle` declared in this module. git asks the user's
 *     credential helpers itself; the bundle decides what an auth failure
 *     leads to, and an omitted bundle is the public-only path.
 *
 * D-PL8-24: `runWithGitAbortSignal` runs a call inside an abort scope. Each
 * network request the call sends carries the scope's signal, so an abort
 * stops the git command in flight.
 */

/**
 * The auth bundle a git network request carries (GAUTH-03, D-1-03): the host
 * whose stored credential a request to it uses. git asks the user's own
 * credential helpers for it, and the extension hands git no credential
 * (D-SG-27). A refused credential maps to `StoredCredentialRejectedError` only
 * for a request to this host (GAUTH-04). An omitted bundle is the public-only
 * path.
 */
export interface GitAuthBundle {
  readonly host: string;
}

export interface CloneOptions {
  /**
   * Working-tree directory. Must be on the same filesystem as its destination
   * parent if the caller plans to atomic-rename a clone into place.
   */
  dir: string;
  /**
   * Remote URL. Any `https://` git URL is accepted, already derived by
   * `domain/clone-key.ts::networkCloneUrl`: github sources reconstruct their
   * suffixed canonical `https://github.com/<owner>/<repo>.git` form, while
   * url and git-subdir sources supply the verbatim form the user typed. The
   * stored identity form is `.git`-stripped; the wire form is not. Callers
   * pass a host-keyed `opts.auth` bundle (GAUTH-03); a public clone never
   * challenges, so the bundle is not consulted.
   *
   * Under the GitHub base override git fetches from the base through the
   * D-SG-16 `insteadOf` pair; the clone's recorded origin stays this value.
   */
  url: string;
  /**
   * Optional branch or tag to clone (`--branch=<ref>`). If omitted, the
   * default branch. A commit id is no branch name: a pinned clone passes no
   * ref and fetches its commit afterwards (C5).
   */
  ref?: string;
  /** Pass `--single-branch`; a depth-1 clone fetches one branch either way. */
  singleBranch?: boolean;
  /**
   * SG-TRN-02: pass `--no-checkout`, so the clone writes no work tree file and
   * the pin ladder checks its commit out afterwards.
   */
  noCheckout?: boolean;
  /** Set the cone before git writes the first work tree. */
  sparsePaths?: readonly string[];
  /**
   * D-SG-36, upstream `GHi`: pass `--recurse-submodules --shallow-submodules`
   * in place of `--no-recurse-submodules`, so the clone also fills every
   * submodule level, each at depth 1.
   */
  recurseSubmodules?: true;
  /**
   * D-SG-40, upstream `bqo`: clone the whole history with no work tree, as
   * Claude Code clones a marketplace whose `ref` is a commit id, so
   * `checkoutPinnedCommit` can check the commit out afterwards. With it,
   * `ref`, `singleBranch`, `noCheckout`, and `recurseSubmodules` do not
   * apply.
   */
  commitPin?: CommitPinClone;
  /**
   * Optional auth bundle. git asks the user's credential helpers itself; the
   * bundle decides what an auth failure of the clone leads to (GAUTH-04).
   * A public clone never fails on auth, so the bundle is not
   * consulted.
   */
  auth?: GitAuthBundle;
}

/** D-SG-40: the shape of a commit-pinned clone. */
export interface CommitPinClone {
  /**
   * Pass `--filter=blob:none`, so the clone downloads no file contents and
   * the tree write fetches those it needs.
   */
  blobFilter: boolean;
}

export interface FetchCommitOptions {
  /** The clone to fetch into. */
  dir: string;
  /** The full id of the commit to fetch. */
  sha: string;
  /**
   * The ref the source names. The `--unshallow` rung fetches it as well,
   * because a depth-1 clone's fetch refspec names only the branch it cloned.
   */
  ref?: string;
  /**
   * D-SG-09: false skips the `--unshallow` rung, so the fetch asks the remote
   * for the one commit only and the first rung's failure is the one thrown.
   * Omitted, a shallow clone falls back to it, as Claude Code's pin ladder
   * does.
   */
  unshallow?: boolean;
  /**
   * Optional auth bundle. git asks the user's credential helpers itself; the
   * bundle decides what an auth failure of a rung leads to (GAUTH-04).
   */
  auth?: GitAuthBundle;
}

export interface CheckoutOptions {
  dir: string;
  /** Branch, tag, or SHA. */
  ref: string;
  /**
   * D-SG-11, SG-MIG-01: set true when `dir/.git` is a copy of another clone's
   * git directory. The checkout then first unsets `core.symlinks`,
   * `core.ignorecase`, and `core.filemode` in the copy's config, the keys a
   * clone made by an earlier version of this extension carries, so git decides
   * them for this machine as it does for a fresh clone. No key is written
   * (D-SG-12).
   */
  fromCopiedGitDir?: boolean;
  /**
   * D-SG-40: set for the checkout of a clone made with a
   * blob filter, which lacks the files of every commit it has not checked
   * out. The checkout then runs on the network lane with lazy fetch allowed,
   * so git downloads those files from the clone's recorded origin. Every
   * other checkout runs on the local lane, where lazy fetch stays off.
   */
  lazyFetch?: true;
  /**
   * The auth bundle of a `lazyFetch` checkout, which decides what an auth
   * failure of its download leads to (GAUTH-04). A local checkout sends none.
   */
  auth?: GitAuthBundle;
}

export interface ResolveRefOptions {
  dir: string;
  ref: string;
}

export interface CheckoutPinnedCommitOptions {
  /** A clone made with `CloneOptions.commitPin`. */
  dir: string;
  /** The commit id the marketplace's `ref` names: 40 or 64 lower-case hex digits. */
  sha: string;
  /**
   * Optional auth bundle. Same shape as `CloneOptions.auth`; it maps an auth
   * failure of the fetch or the tree write (GAUTH-04).
   */
  auth?: GitAuthBundle;
}

/**
 * D-SG-40: what `checkoutPinnedCommit` did.
 *   - `checked-out`: HEAD is detached at the commit and the work tree holds
 *     its files.
 *   - `not-contained`: no branch or tag holds the commit, or git cannot read
 *     the id as an object of this repository.
 *   - `head-refused`: git would not point HEAD at the id, such as the id of an
 *     annotated tag object, with git's error as `cause`; or HEAD then read as
 *     another value, with no cause.
 */
export type PinnedCommitCheckout =
  | { readonly kind: "checked-out" }
  | { readonly kind: "not-contained" }
  | { readonly kind: "head-refused"; readonly cause?: GitCommandError };

export interface ResolveRemoteRefOptions {
  /** Remote URL. */
  url: string;
  /**
   * Optional ref (branch or tag) to resolve. When omitted, the remote HEAD
   * (default branch) is resolved. Matches `refs/heads/<ref>`, `refs/tags/<ref>`,
   * a peeled annotated-tag target, or a bare `<ref>` name.
   */
  ref?: string;
  /**
   * Optional auth bundle. Same shape as `CloneOptions.auth`. git asks the
   * user's credential helpers itself; the bundle decides what an auth failure
   * of the request leads to (PROV-03).
   */
  auth?: GitAuthBundle;
}

export interface ListRemoteTagsOptions {
  /** Remote URL. */
  url: string;
  /**
   * Optional auth bundle. Same shape as `CloneOptions.auth`; it maps an auth
   * failure of the listing as it does for `resolveRemoteRef` (RESV-03).
   */
  auth?: GitAuthBundle;
}

/** One advertised tag, resolved to the object the tag names. */
export interface RemoteTag {
  /** The advertised ref with its `refs/tags/` prefix removed. */
  name: string;
  /**
   * The object id the tag resolves to. For an annotated tag this is the commit
   * the tag points at, not the tag object.
   */
  oid: string;
}

export interface ListLocalTagsOptions {
  /** Working-tree directory of a local repository. */
  dir: string;
}

export interface ListRemotesOptions {
  dir: string;
}

/**
 * D-3-03 / MA-12 / MA-13: whether `dir` holds a readable git clone and, if so,
 * what its `origin` remote names. Five arms:
 *   - `origin`: a readable repo whose `origin` remote records exactly one
 *     url; `url` is that value, verbatim.
 *   - `no-origin`: a readable repo whose `origin` remote records no url or
 *     more than one.
 *   - `not-a-repo`: `dir` has no `.git/config` (ENOENT/ENOTDIR).
 *   - `permission-denied`: the process may not read `dir/.git/config`
 *     (EACCES/EPERM).
 *   - `unreadable`: reading `dir/.git/config` failed with any other error.
 */
export type ListRemotesResult =
  | { readonly kind: "origin"; readonly url: string }
  | { readonly kind: "no-origin" }
  | { readonly kind: "not-a-repo" }
  | { readonly kind: "permission-denied" }
  | { readonly kind: "unreadable" };

/** D-PL8-24: the abort signal of the call that runs in the current async context. */
const gitAbortScope = new AsyncLocalStorage<AbortSignal>();

/**
 * D-PL8-24: runs `run` in an abort scope. Each network request that `run`
 * sends through this module carries `signal`, so once it aborts the git
 * command in flight stops and the request fails as aborted.
 */
export function runWithGitAbortSignal<T>(signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  return gitAbortScope.run(signal, run);
}

/**
 * GHB-01: runs one network call. When the call sends `wireUrl` in place of the
 * caller's `url` and fails with an error that has no cause, the error gains a
 * `FetchedUrlCause` naming `wireUrl`, so a wrong base shows in the failure
 * output. A refused stored credential (`StoredCredentialRejectedError`) has no
 * cause either, so it gains the link too. The code-bearing error stays at depth 0 for the failure classifiers.
 * An unrewritten call runs with no `try` and its failure is unchanged (GHB-04).
 * A `git-missing` failure fetched nothing, so it gains no cause (SG-PRC-06).
 */
async function withFetchedUrlCause<T>(
  wireUrl: string,
  url: string,
  call: () => Promise<T>,
): Promise<T> {
  if (wireUrl === url) {
    return call();
  }

  try {
    return await call();
  } catch (error: unknown) {
    // A rejection that is not a writable Error passes through unchanged.
    if (
      error instanceof Error &&
      error.cause === undefined &&
      Object.isExtensible(error) &&
      !isGitMissing(error)
    ) {
      error.cause = new FetchedUrlCause(wireUrl);
    }

    throw error;
  }
}

/** Whether `error` is the git process module's report that it found no git. */
function isGitMissing(error: Error): boolean {
  return error instanceof GitCommandError && error.kind === "git-missing";
}

/** A remote request as `runRemote` built it: its config pairs are always present. */
type RemoteGitRequest = GitRequest & { readonly config: readonly string[] };

/** One remote request that `runRemote` sends with system git. */
interface RemoteRequest {
  readonly subcommand: "clone" | "fetch" | "ls-remote" | "read-tree" | "checkout" | "submodule";
  /** Pi-owned flags; the first one names the operation in a failure (`operationOf`). */
  readonly options: readonly string[];
  readonly operands: readonly string[];
  /** Pi-owned `-c` pairs of this request, after the D-SG-16 pairs. */
  readonly config?: readonly string[];
  /**
   * D-SG-21: git fetches submodules for this request, from URLs it reads
   * from `.gitmodules`, so the request also carries the base's pairs for
   * every spelling GitHub shows.
   */
  readonly fetchesSubmodules?: true;
  /** The clone the command runs in; omitted, git runs in the neutral directory. */
  readonly cwd?: string;
  /**
   * The canonical URL the request reaches: the URL operand, or the clone's
   * recorded origin. It alone decides the D-SG-16 pair and the GHB-01 cause.
   */
  readonly url: string;
  /** The caller's auth bundle, which decides what an auth failure leads to. */
  readonly auth?: GitAuthBundle | undefined;
  /** D-SG-40: let git fetch the objects a partial clone lacks. */
  readonly lazyFetch?: true;
}

/**
 * SG-TRN-01: the one network request path. It runs `remote` once on the
 * network lane, and that run finds git itself: a missing git fails it as
 * `git-missing` with no cause (SG-PRC-06), and no separate lookup runs first
 * (IN-01). The run has the limit of
 * `gitTimeoutMs()` read for this command (D-SG-13), the signal of the abort
 * scope it runs in (D-PL8-24), and the D-SG-16 pair of
 * `gitHubInsteadOfPairs(remote.url)`, which throws `InvalidGitHubBaseUrlError`
 * before anything starts. A request that fetches submodules then carries the
 * pairs of `gitHubSubmoduleInsteadOfPairs(remote.url)` that the first pair
 * does not repeat (D-SG-21), which an invalid base gives none outside GitHub
 * (GHB-04), and every request then its own pairs. An auth failure goes to `runWithAuthBundle`. A
 * failure of a request the base rewrote gains the `FetchedUrlCause` of the URL
 * git fetched (GHB-01).
 *
 * The request carries the remote git sends to: the wire URL after the
 * D-SG-16 rewrite, and whether `gitHubAddressOf` reads it as a GitHub address
 * (D-SG-23). The git process module removes that URL's spellings that carry a
 * secret from git's stderr (D-SG-35), and a remedy names the host from it
 * (D-SG-33).
 */
async function runRemote(remote: RemoteRequest, gitProcess: GitProcess): Promise<GitResult> {
  const ownPairs = gitHubInsteadOfPairs(remote.url);
  const submodulePairs =
    remote.fetchesSubmodules === true
      ? gitHubSubmoduleInsteadOfPairs(remote.url).filter((pair) => !ownPairs.includes(pair))
      : [];
  const config = [...ownPairs, ...submodulePairs, ...(remote.config ?? [])];
  const signal = gitAbortScope.getStore();
  const wireUrl = gitHubWireUrl(remote.url);
  const request: RemoteGitRequest = {
    subcommand: remote.subcommand,
    lane: "network",
    options: remote.options,
    operands: remote.operands,
    config,
    ...(remote.cwd !== undefined && { cwd: remote.cwd }),
    ...(remote.lazyFetch !== undefined && { lazyFetch: remote.lazyFetch }),
    timeoutMs: gitTimeoutMs(),
    ...(signal !== undefined && { signal }),
    remote: { url: wireUrl, gitHub: gitHubAddressOf(wireUrl) !== undefined },
  };
  return withFetchedUrlCause(wireUrl, remote.url, () =>
    runWithAuthBundle(request, wireUrl, remote.auth, gitProcess, remote.fetchesSubmodules === true),
  );
}

/** `text` without the slashes it ends with. */
function trimmed(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === "/") {
    end -= 1;
  }

  return text.slice(0, end);
}

/**
 * Whether git's failure line names `named`, a repository other than the one
 * at `wireUrl`: another scheme or host, or another path on the same host. A
 * URL with no path, such as the `https://<host>` of a credential read, names
 * only its host.
 */
function namesOtherRepository(named: string, wireUrl: string): boolean {
  if (!URL.canParse(named) || !URL.canParse(wireUrl)) {
    return trimmed(named) !== trimmed(wireUrl);
  }

  const failed = new URL(named);
  const requested = new URL(wireUrl);
  const failedPath = trimmed(failed.pathname);
  return (
    failed.protocol !== requested.protocol ||
    failed.host !== requested.host ||
    (failedPath !== "" && failedPath !== trimmed(requested.pathname))
  );
}

/**
 * D-SG-36, D-SG-39: a failure of a request that fetches submodules, with the
 * remote of the submodule that failed when git's failure line names another
 * repository than the request's, so the remedy, the status frame, and the
 * stored credential mapping never blame the request's own repository for a
 * submodule's host. Any other failure is returned as it is.
 */
function submoduleFailure(error: unknown, wireUrl: string): unknown {
  if (!(error instanceof GitCommandError)) {
    return error;
  }

  const named = failedRemoteUrl(error.stderr);
  if (named === undefined || !namesOtherRepository(named, wireUrl)) {
    return error;
  }

  return new GitCommandError(
    error.failure,
    {
      operation: error.operation,
      ...(error.exitCode !== null && { exitCode: error.exitCode }),
      stderr: error.stderr,
      remote: { url: named, gitHub: gitHubAddressOf(named) !== undefined, submodule: true },
    },
    error.cause === undefined ? undefined : { cause: error.cause },
  );
}

/**
 * D-1-03, T-79-04: the origin git contacts for `wireUrl`, when that is an
 * https URL of `host`, else undefined. A bundle is bound to one host, so it
 * maps only the failure of a request to that host.
 */
function bundleOrigin(wireUrl: string, host: string): string | undefined {
  if (!URL.canParse(wireUrl)) {
    return undefined;
  }

  const url = new URL(wireUrl);
  return url.protocol === "https:" && url.host === host ? url.origin : undefined;
}

/**
 * Runs `request` once and maps an `https-auth` failure by the bundle, reading
 * only the failure's kind and detail (SG-PRC-05). git asked the user's
 * credential helpers itself, so the bundle never answers a challenge, and no
 * failure runs the request a second time (D-SG-27). The bundle maps only a
 * failure of a request to its own host, `wireUrl` after the D-SG-16 rewrite
 * (D-1-03, T-79-04):
 *   - `rejected`: the host refused the credential a helper gave, the GAUTH-04
 *     `StoredCredentialRejectedError`: the git failure itself, with its
 *     typed line and no cause link, so `runRemote` adds the GHB-01
 *     `FetchedUrlCause` to it as to any other failure of a rewritten request.
 *   - anything else, a missing bundle, a helper miss, and a request to
 *     another host included, is thrown as it failed. The extension erases no
 *     stored credential (git's own helpers may, as under Claude Code).
 *
 * D-SG-36, D-SG-39: a request that fetches submodules first takes the
 * remote of the submodule that failed (`submoduleFailure`), so the bundle
 * maps a refusal only when the host that refused is its own.
 */
async function runWithAuthBundle(
  request: RemoteGitRequest,
  wireUrl: string,
  auth: GitAuthBundle | undefined,
  gitProcess: GitProcess,
  fetchesSubmodules: boolean,
): Promise<GitResult> {
  try {
    return await gitProcess.run(request);
  } catch (error_: unknown) {
    const error = fetchesSubmodules ? submoduleFailure(error_, wireUrl) : error_;
    if (auth !== undefined && isRefusedByHost(error, wireUrl, auth.host)) {
      throw new StoredCredentialRejectedError(auth.host, error);
    }

    throw error;
  }
}

/**
 * Whether `error` is a credential refusal by `host`: the host of `wireUrl`,
 * or of the submodule remote that `submoduleFailure` gave the error.
 */
function isRefusedByHost(error: unknown, wireUrl: string, host: string): error is GitCommandError {
  if (
    !(error instanceof GitCommandError) ||
    error.failure.kind !== "https-auth" ||
    error.failure.detail !== "rejected"
  ) {
    return false;
  }

  const refusedUrl = error.remote?.submodule === true ? error.remote.url : wireUrl;
  return bundleOrigin(refusedUrl, host) !== undefined;
}

/**
 * The refs an `ls-remote` printed, each name mapped to its object id. git
 * prints one `<oid> TAB <name>` line per ref, and `<name>^{}` for the commit
 * an annotated tag peels to.
 */
function advertisedRefs(stdout: string): Map<string, string> {
  const refs = new Map<string, string>();
  for (const line of stdout.split("\n")) {
    const tab = line.indexOf("\t");
    if (tab !== -1) {
      refs.set(line.slice(tab + 1), line.slice(0, tab));
    }
  }

  return refs;
}

/**
 * SG-TRN-01, SG-TRN-02, C5: clones `opts.url` into `opts.dir` with system git
 * in Claude Code's shape, `clone --depth 1 --no-recurse-submodules
 * [--no-checkout] [--branch=<ref>] [--single-branch] --end-of-options <url>
 * <dir>`, through `runRemote`, so the clone has the D-SG-13 limit, the
 * scope's abort signal, the D-SG-16 `insteadOf` pair, and the GAUTH-04 mapping.
 * `--depth` comes first, so a failure names the operation `clone --depth`.
 * `--branch=<ref>` is one argv word, so git never reads the ref as an option
 * of its own (SG-PRC-01).
 *
 * D-SG-40: a clone with `commitPin` takes Claude Code's commit-pin shape
 * instead, `clone --no-checkout --no-recurse-submodules --origin origin
 * [--filter=blob:none] --end-of-options <url> <dir>`, with the whole history
 * and no branch, so its failure names the operation `clone --no-checkout`.
 *
 * D-SG-36, upstream `GHi`: a clone with `recurseSubmodules` passes
 * `--recurse-submodules --shallow-submodules` in place of
 * `--no-recurse-submodules`, after `--depth 1`, so git also clones every
 * submodule level at depth 1. D-SG-21: it carries the base's pairs for every
 * spelling GitHub shows, so a GitHub submodule reaches the base however its
 * parent is spelled.
 *
 * D-SG-16: git records the URL it was given as the clone's origin, so a
 * github.com clone keeps its canonical identity under the base override and
 * needs no second config write. A clone whose own fetch fails removes the
 * directory git made, or empties one that already existed, so a clone into
 * the same target starts from an empty one. A
 * recursive clone whose submodule fails also exits non-zero, but it keeps the
 * superproject it cloned, so the caller removes its staging directory.
 */
export async function clone(
  opts: CloneOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<void> {
  await runRemote(
    {
      subcommand: "clone",
      options:
        opts.commitPin === undefined ? shallowCloneOptions(opts) : commitPinOptions(opts.commitPin),
      operands: [opts.url, opts.dir],
      url: opts.url,
      auth: opts.auth,
      ...(opts.commitPin === undefined &&
        opts.recurseSubmodules === true && { fetchesSubmodules: true }),
    },
    gitProcess,
  );
  if (opts.sparsePaths !== undefined) {
    await gitProcess.run({
      subcommand: "sparse-checkout",
      lane: "local",
      cwd: opts.dir,
      options: ["set", "--cone"],
      operands: opts.sparsePaths,
      timeoutMs: gitTimeoutMs(),
    });
    // A pinned clone writes its tree only after checking the commit.
    if (opts.commitPin === undefined) {
      await gitProcess.run({
        subcommand: "read-tree",
        lane: "local",
        cwd: opts.dir,
        options: ["-u", "--reset"],
        operands: ["HEAD"],
        timeoutMs: gitTimeoutMs(),
      });
    }
  }
}

/** C5, D-SG-36: the options of a depth-1 clone. */
function shallowCloneOptions(opts: CloneOptions): readonly string[] {
  return [
    "--depth",
    "1",
    ...(opts.recurseSubmodules === true
      ? ["--recurse-submodules", "--shallow-submodules"]
      : ["--no-recurse-submodules"]),
    ...(opts.noCheckout === true || opts.sparsePaths !== undefined ? ["--no-checkout"] : []),
    ...(opts.ref === undefined ? [] : [`--branch=${opts.ref}`]),
    ...(opts.singleBranch === true ? ["--single-branch"] : []),
  ];
}

/** D-SG-40: the options of a commit-pinned clone. */
function commitPinOptions(pin: CommitPinClone): readonly string[] {
  return [
    "--no-checkout",
    "--no-recurse-submodules",
    "--origin",
    "origin",
    ...(pin.blobFilter ? ["--filter=blob:none"] : []),
  ];
}

/** `git config --get` and `--get-all` exit 1 when the key has no value. */
const CONFIG_VALUE_ABSENT = 1;

/** The config key of the url the `origin` remote records. */
const ORIGIN_URL_KEY = "remote.origin.url";

/**
 * SG-TRN-02, C5: fetches the commit `opts.sha` into the clone `opts.dir`, as
 * Claude Code's pin ladder does. The first rung is `fetch --depth 1 origin
 * <sha>`. When it fails for a reason other than an abort, and only when
 * `rev-parse --is-shallow-repository` prints `true`, the second rung is
 * `fetch --unshallow origin [<ref>]`, and its failure is the one thrown. A
 * complete clone skips that rung, because git refuses `--unshallow` on one,
 * and the first rung's error is thrown. So does a request with `unshallow:
 * false` (D-SG-09). Each rung runs through `runRemote`,
 * so it reads its own limit and carries the scope's abort signal.
 *
 * D-SG-16: the clone records its canonical origin, so a `fetch origin` with no
 * pair would go to the real github.com. The recorded origin is read first,
 * with `config --local --get` of `ORIGIN_URL_KEY` on the local lane, and decides
 * the pair of both rungs. A clone with no origin url sends no pair, and git
 * then refuses the fetch itself.
 */
export async function fetchCommit(
  opts: FetchCommitOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<void> {
  const url = await recordedOriginUrl(opts.dir, gitProcess);
  const fetchRung = (options: readonly string[], operands: readonly string[]): RemoteRequest => ({
    subcommand: "fetch",
    cwd: opts.dir,
    options,
    operands,
    url,
    auth: opts.auth,
  });
  try {
    await runRemote(fetchRung(["--depth", "1"], ["origin", opts.sha]), gitProcess);
    return;
  } catch (error: unknown) {
    const aborted = error instanceof GitCommandError && error.kind === "aborted";
    if (aborted || opts.unshallow === false || !(await isShallowClone(opts.dir, gitProcess))) {
      throw error;
    }
  }

  await runRemote(
    fetchRung(["--unshallow"], opts.ref === undefined ? ["origin"] : ["origin", opts.ref]),
    gitProcess,
  );
}

/** The url `origin` records in the clone `dir`, or the empty string when it records none. */
async function recordedOriginUrl(dir: string, gitProcess: GitProcess): Promise<string> {
  const read = await gitProcess.run({
    subcommand: "config",
    lane: "local",
    cwd: dir,
    options: ["--local", "--get"],
    operands: [ORIGIN_URL_KEY],
    allowExit: [CONFIG_VALUE_ABSENT],
    timeoutMs: gitTimeoutMs(),
  });
  return read.stdout.trim();
}

/**
 * Whether the clone in `dir` is shallow. A read that fails counts as a
 * complete clone, so the caller throws the error it already holds.
 */
async function isShallowClone(dir: string, gitProcess: GitProcess): Promise<boolean> {
  const read = await gitProcess
    .run({
      subcommand: "rev-parse",
      lane: "local",
      cwd: dir,
      options: ["--is-shallow-repository"],
      timeoutMs: gitTimeoutMs(),
    })
    .catch(() => undefined);
  return read?.stdout.trim() === "true";
}

/**
 * D-SG-11, SG-MIG-01: the keys a clone made by an earlier version of this
 * extension wrote into `.git/config`. A copy that keeps `core.symlinks=false`
 * would check a symlink out as a text file.
 */
const COPIED_CLONE_KEYS = ["core.symlinks", "core.ignorecase", "core.filemode"] as const;

/** `git config --unset-all` exits 5 when the key is not set. */
const CONFIG_KEY_ABSENT = 5;

/** `checkout`'s options on both lanes: force the target's files, print nothing. */
const CHECKOUT_OPTIONS = ["-f", "--quiet"] as const;

/**
 * SG-TRN-01: checks `opts.ref` out in `opts.dir` with `checkout -f`, so the
 * work tree gets the target commit's files even when the current branch's ref
 * moved under it. A SHA or a tag leaves HEAD detached. The operand rule puts
 * the ref before `--` and refuses one that starts with `-`.
 *
 * With `fromCopiedGitDir`, the D-SG-11 keys are unset first, one command per
 * key, because each `git config` write takes the config file's lock. A key
 * that is not set is no failure, so a second run of the same copy succeeds.
 *
 * D-SG-40: with `lazyFetch`, the recorded origin is read, and the checkout
 * runs through `runRemote` with lazy fetch allowed, the D-SG-16 pair of that
 * origin, and `opts.auth`, so a blob-filtered clone downloads the files the
 * commit needs. Without it, the checkout runs on the local lane.
 */
export async function checkout(
  opts: CheckoutOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<void> {
  if (opts.fromCopiedGitDir === true) {
    for (const key of COPIED_CLONE_KEYS) {
      // eslint-disable-next-line no-await-in-loop -- each git config write takes the config file's lock
      await gitProcess.run({
        subcommand: "config",
        lane: "local",
        cwd: opts.dir,
        options: ["--local", "--unset-all"],
        operands: [key],
        allowExit: [CONFIG_KEY_ABSENT],
        timeoutMs: gitTimeoutMs(),
      });
    }
  }

  if (opts.lazyFetch === true) {
    const url = await recordedOriginUrl(opts.dir, gitProcess);
    await runRemote(
      {
        subcommand: "checkout",
        cwd: opts.dir,
        options: CHECKOUT_OPTIONS,
        operands: [opts.ref],
        url,
        auth: opts.auth,
        lazyFetch: true,
      },
      gitProcess,
    );
    return;
  }

  await gitProcess.run({
    subcommand: "checkout",
    lane: "local",
    cwd: opts.dir,
    options: CHECKOUT_OPTIONS,
    operands: [opts.ref],
    timeoutMs: gitTimeoutMs(),
  });
}

/** `submodule update`'s options shared by both lanes. */
const SUBMODULE_UPDATE = ["update", "--init", "--recursive"] as const;

/**
 * D-SG-36, D-SG-39: a submodule fill of the clone `opts.dir`.
 *   - `local`: from the module stores the clone's git directory holds, with
 *     no request to any host.
 *   - `network`: from each submodule's remote, at depth 1. `select` omitted
 *     passes no path; `"all"` fills every submodule `.gitmodules` names, as
 *     upstream's selected form does; a path list fills those paths only, and
 *     an empty list fills nothing.
 */
export type UpdateSubmodulesOptions =
  | { readonly dir: string; readonly lane: "local" }
  | {
      readonly dir: string;
      readonly lane: "network";
      readonly select?: "all" | readonly string[];
      /**
       * Optional auth bundle. Same shape as `CloneOptions.auth`; it maps an
       * auth failure of the fill (GAUTH-04).
       */
      readonly auth?: GitAuthBundle;
    };

/**
 * D-SG-36: fills the submodules of the clone `opts.dir`, every level, in the
 * order Claude Code's plugin clone tries: first `submodule update --init
 * --recursive` on the local lane, which reaches no transport, so it succeeds
 * only when the copied module stores hold every commit the parents record and
 * fails as `protocol-refused` when one lacks a commit; then, as the fallback,
 * `submodule update --init --recursive --depth 1` on the network lane. The
 * caller chooses the lane.
 *
 * The network fill reads the clone's recorded origin first, as `fetchCommit`
 * does, and runs through `runRemote`, so it has the D-SG-13 limit, the
 * scope's abort signal, the D-SG-16 pair of that origin, the D-SG-21 pairs
 * of a request that fetches submodules, and the GAUTH-04 mapping. git
 * resolves a relative submodule URL against that origin.
 *
 * D-SG-39, upstream `H1o`: `select: "all"` adds the request pair
 * `submodule.active=.` and passes no path; a path list passes the paths after
 * `--`, where the git process module's literal pathspecs keep each one a
 * plain path; an empty list runs nothing, because a fill with no path would
 * fill them all. Each command reads its own `gitTimeoutMs()`.
 */
export async function updateSubmodules(
  opts: UpdateSubmodulesOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<void> {
  if (opts.lane === "local") {
    await gitProcess.run({
      subcommand: "submodule",
      lane: "local",
      cwd: opts.dir,
      options: SUBMODULE_UPDATE,
      timeoutMs: gitTimeoutMs(),
    });
    return;
  }

  const { select } = opts;
  if (select !== undefined && select !== "all" && select.length === 0) {
    return;
  }

  const url = await recordedOriginUrl(opts.dir, gitProcess);
  await runRemote(
    {
      subcommand: "submodule",
      cwd: opts.dir,
      options: [...SUBMODULE_UPDATE, "--depth", "1"],
      operands: select === undefined || select === "all" ? [] : select,
      config: select === "all" ? ["submodule.active=."] : [],
      url,
      auth: opts.auth,
      fetchesSubmodules: true,
    },
    gitProcess,
  );
}

/** `rev-parse --verify --quiet` exits 1, printing nothing, for a name that names no object. */
const REF_ABSENT = 1;

/**
 * SG-TRN-01: the commit `opts.ref` names in `opts.dir`, or undefined when it
 * names none: no such ref, or a ref or tag that names a tree or a blob.
 * `^{commit}` peels an annotated tag, a tag of a tag included, to its commit.
 * The ref follows `--end-of-options`, so git never reads it as an option.
 */
export async function resolveRef(
  opts: ResolveRefOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<string | undefined> {
  const read = await gitProcess.run({
    subcommand: "rev-parse",
    lane: "local",
    cwd: opts.dir,
    options: ["--verify", "--quiet"],
    operands: [`${opts.ref}^{commit}`],
    allowExit: [REF_ABSENT],
    timeoutMs: gitTimeoutMs(),
  });
  return read.exitCode === REF_ABSENT ? undefined : read.stdout.trim();
}

/** Reads a snapshot for a child prompt without refreshing the index or fetching history. */
export async function gitStatus(
  cwd: string,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<{ branch: string; mainBranch: string; files: string; recent: string }> {
  const local = { lane: "local", cwd, timeoutMs: gitTimeoutMs() } as const;
  const { stdout } = await gitProcess.run({
    ...local,
    subcommand: "status",
    options: ["--porcelain=v1", "--branch", "--ignore-submodules=all", "--untracked-files=normal"],
  });
  // A checkout can have neither a recorded origin HEAD nor any commits.
  const [origin, history] = await Promise.all([
    gitProcess
      .run({
        ...local,
        subcommand: "symbolic-ref",
        options: ["--quiet", "refs/remotes/origin/HEAD"],
      })
      .catch(() => undefined),
    gitProcess
      .run({
        ...local,
        subcommand: "log",
        options: ["-5", "--no-show-signature", "--no-decorate", "--no-color", "--format=%h %s"],
      })
      .catch(() => undefined),
  ]);

  // The first porcelain line starts with "## " and can name the upstream
  // after three dots. A leading space on the next line is a status column.
  const end = stdout.indexOf("\n");
  const branch = stdout.slice(3, end).replace(/^(?:No commits yet on |Initial commit on )/u, "");
  const upstream = branch.indexOf("...");
  return {
    branch: upstream === -1 ? branch : branch.slice(0, upstream),
    mainBranch: origin?.stdout.trim().replace(/^refs\/remotes\/origin\//u, "") ?? "main",
    files: stdout.slice(end + 1).trimEnd(),
    recent: history?.stdout.trimEnd() ?? "",
  };
}

/** One entry of a clone's index. */
export interface IndexEntry {
  /** git's octal mode: `160000` for a gitlink, `120000` for a link, `100644` for a file. */
  readonly mode: string;
  /** The object id the entry records; for a gitlink, the submodule's commit. */
  readonly oid: string;
  /** The entry's path, as git wrote it. */
  readonly path: string;
}

/** One `ls-files -s` record: `<mode> <oid> <stage>`, a tab, and the path. */
const INDEX_RECORD = /^([0-7]{6}) ([0-9a-f]{40}|[0-9a-f]{64}) [0-3]\t([\s\S]+)$/;

/**
 * D-SG-36, D-SG-39, upstream `nqt`: the entries of the index of the clone
 * `opts.dir`, in git's order, from one `ls-files -s -z` on the local lane.
 * `-z` ends each record with NUL and writes each path as it is, so a path
 * that holds a newline or a quote stays one path. A record that does not
 * read as mode, id, stage, and path fails the read, and so does an answer
 * that outgrows the git process module's stdout capture (WR-04).
 */
export async function listIndexEntries(
  opts: { readonly dir: string },
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<IndexEntry[]> {
  const listed = await gitProcess.run({
    subcommand: "ls-files",
    lane: "local",
    cwd: opts.dir,
    options: ["-s", "-z"],
    timeoutMs: gitTimeoutMs(),
  });
  const records = listed.stdout.split("\0");
  // Every record ends with NUL, so the text after the last one is empty.
  const fields = records.pop() === "" ? records.map((record) => INDEX_RECORD.exec(record)) : [null];
  return fields.map((field) => {
    if (field === null) {
      throw new GitCommandError(
        { kind: "failed" },
        { operation: "ls-files -s" },
        { cause: new SyntaxError("git printed an index entry that does not read as one") },
      );
    }

    const [, mode = "", oid = "", entryPath = ""] = field;
    return { mode, oid, path: entryPath };
  });
}

/**
 * D-SG-36, upstream `o9e`: the commit the parent clone `opts.dir` records at
 * the gitlink `opts.path`, read as `rev-parse --verify --quiet HEAD:<path>`
 * on the local lane, or undefined when HEAD holds no entry there. It never
 * goes through `resolveRef`: its `^{commit}` would ask the parent's object
 * store for the submodule's commit, which the parent does not hold. For a
 * path that is no gitlink it answers that entry's object id.
 */
export async function readGitlinkCommit(
  opts: { readonly dir: string; readonly path: string },
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<string | undefined> {
  const read = await gitProcess.run({
    subcommand: "rev-parse",
    lane: "local",
    cwd: opts.dir,
    options: ["--verify", "--quiet"],
    operands: [`HEAD:${opts.path}`],
    allowExit: [REF_ABSENT],
    timeoutMs: gitTimeoutMs(),
  });
  return read.exitCode === REF_ABSENT ? undefined : read.stdout.trim();
}

/** `config --get-regexp` exits 1, printing nothing, when no key matches. */
const NO_KEY_MATCHES = 1;

/** The operation a failed submodule path read names (AUTH-09). */
const SUBMODULE_PATHS_READ = "config --blob=HEAD:.gitmodules";

/** A submodule path read whose answer does not read as NUL-ended records. */
function unreadableSubmodulePaths(): GitCommandError {
  return new GitCommandError(
    { kind: "failed" },
    { operation: SUBMODULE_PATHS_READ },
    { cause: new SyntaxError("git printed a submodule path record that does not read as one") },
  );
}

/**
 * D-SG-39, upstream `bVi`: the `submodule.<name>.path` values of the
 * `.gitmodules` that HEAD of the clone `opts.dir` holds, one per record in
 * file order, from one `config --blob=HEAD:.gitmodules --no-includes -z
 * --get-regexp` on the local lane. `--blob` reads the committed file, never a
 * work-tree path, and `--no-includes` follows no `[include]` section of it.
 * git's stdin stays closed (D-SG-27), so the file never goes through
 * `config --file -` as upstream sends it. Every record is kept: two records
 * with one value give that value twice, and an empty value stays. No `path`
 * record answers `[]`. A record with no value, or a HEAD that holds no
 * `.gitmodules`, fails the read, which the marketplace step reads as "every
 * submodule", as upstream reads its `unreadable`. git also exits 1 for a blob
 * it cannot resolve, so an exit 1 that printed to stderr fails with
 * what git printed.
 */
export async function readSubmodulePaths(
  opts: { readonly dir: string },
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<readonly string[]> {
  const read = await gitProcess.run({
    subcommand: "config",
    lane: "local",
    cwd: opts.dir,
    options: ["--blob=HEAD:.gitmodules", "--no-includes", "-z", "--get-regexp"],
    operands: [String.raw`^submodule\..*\.path$`],
    allowExit: [NO_KEY_MATCHES],
    timeoutMs: gitTimeoutMs(),
  });
  if (read.exitCode === NO_KEY_MATCHES && read.stderr !== "") {
    throw new GitCommandError(
      { kind: "failed" },
      {
        operation: SUBMODULE_PATHS_READ,
        exitCode: NO_KEY_MATCHES,
        stderr: redactShownText(read.stderr),
      },
    );
  }

  const records = read.stdout.split("\0");
  // Every record ends with NUL, so the text after the last one is empty.
  if (records.pop() !== "") {
    throw unreadableSubmodulePaths();
  }

  return records.map((record) => {
    const newline = record.indexOf("\n");
    if (newline === -1) {
      throw unreadableSubmodulePaths();
    }

    return record.slice(newline + 1);
  });
}

/** Upstream `Mvi`'s ceiling on its index search, in milliseconds. */
const GREP_LIMIT_MS = 10_000;

/** `grep -q` exits 1 when no file holds a pattern. */
const NO_MATCH = 1;

/**
 * D-SG-39, upstream `Mvi`: whether a file of the index of the clone
 * `opts.dir`, among `opts.files`, holds one of `opts.patterns`, as `grep
 * --cached -q -a -i -F` on the local lane: a fixed string, in any case, in
 * any file, binary ones included. Each pattern follows its own `-e`, and each
 * file follows `--` with explicit `:(literal,icase)` magic, under pathspec
 * variables that are all `0`. The limit is the D-SG-13 limit, capped at
 * upstream's 10 seconds. A hit answers true and a clean miss false. Like
 * `listRemotes`, it answers instead of rejecting: any `GitCommandError`
 * answers undefined, because upstream reads every failure of this search as
 * "fetch every submodule", which the caller decides.
 */
export async function grepCached(
  opts: {
    readonly dir: string;
    readonly patterns: readonly string[];
    readonly files: readonly string[];
  },
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<boolean | undefined> {
  try {
    const search = await gitProcess.run({
      subcommand: "grep",
      lane: "local",
      cwd: opts.dir,
      options: ["--cached", "-q", "-a", "-i", "-F"],
      patterns: opts.patterns,
      operands: opts.files.map((file) => `:(literal,icase)${file}`),
      allowExit: [NO_MATCH],
      timeoutMs: Math.min(gitTimeoutMs(), GREP_LIMIT_MS),
    });
    return search.exitCode !== NO_MATCH;
  } catch (error) {
    if (error instanceof GitCommandError) {
      return undefined;
    }

    throw error;
  }
}

/** D-SG-40: a full commit id, as Claude Code checks a marketplace `ref`. */
const PINNED_COMMIT_ID_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** `for-each-ref --contains` exits 129 for an id git cannot read as a commit. */
const CONTAINS_UNREADABLE = 129;

/**
 * D-SG-40, upstream `Bxn`: checks the commit `opts.sha` out in `opts.dir`, a
 * clone made with `CloneOptions.commitPin`, in Claude Code's steps:
 *   1. a `sha` that is not 40 or 64 lower-case hex digits fails as
 *      `refused-input` before any git runs, so `--contains=<sha>` below is one
 *      Pi-checked word;
 *   2. `fetch --upload-pack=git-upload-pack --no-tags --no-recurse-submodules
 *      origin` of every branch and tag into `refs/marketplace-pin/`, through
 *      `runRemote` with the recorded origin as its URL, so the D-SG-16 pair
 *      and GAUTH-04 apply. `--upload-pack` keeps a repository's own
 *      `remote.origin.uploadpack` from running another program;
 *   3. `for-each-ref --count=1 --contains=<sha>` of those refs, on the local
 *      lane. No ref, or exit 129, which git gives for an id it cannot read as
 *      a commit of this repository, answers `not-contained`: here 129 is that
 *      answer, never `git-too-old`;
 *   4. `update-ref --no-deref HEAD <sha>`, whose exit with an error code
 *      answers `head-refused` with git's error, then `rev-parse --verify
 *      --quiet` of HEAD, which must read `sha`;
 *   5. `read-tree -u --reset HEAD` through `runRemote` with lazy fetch
 *      allowed, so a blob-filtered clone downloads the files it lacks.
 * Each step reads its own `gitTimeoutMs()` (D-SG-13). Any other failure, such
 * as one of the fetch or of the tree write, propagates as git reported it.
 */
export async function checkoutPinnedCommit(
  opts: CheckoutPinnedCommitOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<PinnedCommitCheckout> {
  if (!PINNED_COMMIT_ID_RE.test(opts.sha)) {
    throw new GitCommandError({ kind: "refused-input" }, { operation: "for-each-ref --count=1" });
  }

  const url = await recordedOriginUrl(opts.dir, gitProcess);
  await runRemote(
    {
      subcommand: "fetch",
      cwd: opts.dir,
      options: ["--upload-pack=git-upload-pack", "--no-tags", "--no-recurse-submodules"],
      operands: [
        "origin",
        "+refs/heads/*:refs/marketplace-pin/heads/*",
        "+refs/tags/*:refs/marketplace-pin/tags/*",
      ],
      url,
      auth: opts.auth,
    },
    gitProcess,
  );
  if (!(await pinRefsContain(opts.dir, opts.sha, gitProcess))) {
    return { kind: "not-contained" };
  }

  const head = await detachHead(opts.dir, opts.sha, gitProcess);
  if (head.kind !== "checked-out") {
    return head;
  }

  await runRemote(
    {
      subcommand: "read-tree",
      cwd: opts.dir,
      options: ["-u", "--reset"],
      operands: ["HEAD"],
      url,
      auth: opts.auth,
      lazyFetch: true,
    },
    gitProcess,
  );
  return head;
}

/** D-SG-40: whether a branch or tag under `refs/marketplace-pin/` holds `sha`. */
async function pinRefsContain(dir: string, sha: string, gitProcess: GitProcess): Promise<boolean> {
  const read = await gitProcess.run({
    subcommand: "for-each-ref",
    lane: "local",
    cwd: dir,
    options: ["--count=1", `--contains=${sha}`],
    operands: ["refs/marketplace-pin/"],
    allowExit: [CONTAINS_UNREADABLE],
    timeoutMs: gitTimeoutMs(),
  });
  return read.exitCode !== CONTAINS_UNREADABLE && read.stdout.trim() !== "";
}

/**
 * D-SG-40: points HEAD at `sha` with no branch and confirms it. `checked-out`
 * here means HEAD reads `sha`; the caller then writes the tree.
 */
async function detachHead(
  dir: string,
  sha: string,
  gitProcess: GitProcess,
): Promise<PinnedCommitCheckout> {
  try {
    await gitProcess.run({
      subcommand: "update-ref",
      lane: "local",
      cwd: dir,
      options: ["--no-deref"],
      operands: ["HEAD", sha],
      timeoutMs: gitTimeoutMs(),
    });
  } catch (error: unknown) {
    // Only git's own refusal of the update (`failed`, exit 128) is an answer
    // about the id. A timeout, an abort, a missing or too old git, and any
    // other kind of failure is no answer about the id, so it propagates with
    // its own remedy.
    if (error instanceof GitCommandError && error.failure.kind === "failed") {
      return { kind: "head-refused", cause: error };
    }

    throw error;
  }

  const read = await gitProcess.run({
    subcommand: "rev-parse",
    lane: "local",
    cwd: dir,
    options: ["--verify", "--quiet"],
    operands: ["HEAD"],
    allowExit: [REF_ABSENT],
    timeoutMs: gitTimeoutMs(),
  });
  return read.stdout.trim() === sha ? { kind: "checked-out" } : { kind: "head-refused" };
}

/**
 * D-77-05 / PURL-09, SG-TRN-01: resolves a remote ref, or the remote HEAD, to
 * the commit it names WITHOUT a clone, so the install clone-cache seam can pin
 * an unpinned source at install time. It runs `ls-remote <url> <names...>`
 * through `runRemote`, which sends the same `GET info/refs` and one
 * `POST git-upload-pack` as a protocol version 2 ref listing.
 *
 * Ref selection, by exact name, whatever order git prints the lines in:
 *   - `opts.ref` undefined: the `HEAD` line (the default branch's commit), or
 *     undefined when the remote advertises no HEAD.
 *   - `opts.ref` given: `refs/heads/<ref>`, then the commit an annotated
 *     `refs/tags/<ref>` peels to (`refs/tags/<ref>^{}`), then
 *     `refs/tags/<ref>` itself (a lightweight tag), then a ref named exactly
 *     `<ref>`, such as `HEAD`. A branch therefore wins over a tag of the same
 *     name. Undefined when the remote advertises none of them.
 *
 * The names are also the `ls-remote` patterns. git matches a pattern against
 * the end of each ref name and prints a peeled line only for a pattern that
 * names it, so the `^{}` name must be one of them. The extra lines a tail
 * match brings, such as `refs/heads/x/<ref>`, never match a name.
 *
 * The optional `opts.auth` bundle maps an auth failure (PROV-03, GAUTH-04).
 * GHB-01: under the base override, a failure names the URL fetched.
 */
export async function resolveRemoteRef(
  opts: ResolveRemoteRefOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<string | undefined> {
  const names =
    opts.ref === undefined
      ? ["HEAD"]
      : [`refs/heads/${opts.ref}`, `refs/tags/${opts.ref}^{}`, `refs/tags/${opts.ref}`, opts.ref];
  const listed = await runRemote(
    {
      subcommand: "ls-remote",
      options: [],
      operands: [opts.url, ...names],
      url: opts.url,
      auth: opts.auth,
    },
    gitProcess,
  );
  const refs = advertisedRefs(listed.stdout);
  return names.map((name) => refs.get(name)).find((oid) => oid !== undefined);
}

/** The ref namespace of a tag. */
const TAG_REF_PREFIX = "refs/tags/";

/** The suffix of the line that names the commit an annotated tag peels to. */
const PEELED_REF_SUFFIX = "^{}";

/**
 * RESV-03 / D-03-02.2, SG-TRN-01: reads a remote's tag list WITHOUT a clone,
 * so a dependency carrying a version constraint can be pinned to whichever
 * release tag satisfies it. It runs `ls-remote --tags <url>` through
 * `runRemote`, which sends the same `GET info/refs` and one
 * `POST git-upload-pack` as a protocol version 2 listing with a
 * `refs/tags/` prefix.
 *
 * D-03-03 amends NFR-5 for exactly this read: resolving a constrained
 * dependency may query its source repository's tags even when a cached or
 * otherwise resolvable copy of that dependency already exists, because the
 * constraint can demand a different tag than the cached one.
 *
 * git prints a lightweight tag as one `refs/tags/<name>` line, and an
 * annotated tag as that line, naming the tag object, plus a
 * `refs/tags/<name>^{}` line naming the commit it peels to, a tag of a tag
 * peeled all the way. Each tag is one entry, in the order git first prints
 * it, and the peeled line wins, so an annotated tag resolves to a commit
 * rather than to the tag object.
 *
 * A remote that advertises no tags yields an empty array rather than
 * throwing. A failed listing propagates as the git process threw it:
 * classifying what it means belongs to the caller that knows which operation
 * it was serving.
 *
 * The optional `opts.auth` bundle maps an auth failure as `resolveRemoteRef`'s
 * does, so a private source repository needs no second credential path.
 * GHB-01: under the base override, a failure names the URL fetched.
 */
export async function listRemoteTags(
  opts: ListRemoteTagsOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<RemoteTag[]> {
  const listed = await runRemote(
    {
      subcommand: "ls-remote",
      options: ["--tags"],
      operands: [opts.url],
      url: opts.url,
      auth: opts.auth,
    },
    gitProcess,
  );

  const tags = new Map<string, string>();
  for (const [ref, oid] of advertisedRefs(listed.stdout)) {
    const peeled = ref.endsWith(PEELED_REF_SUFFIX);
    const tagRef = peeled ? ref.slice(0, -PEELED_REF_SUFFIX.length) : ref;
    const name = tagRef.slice(TAG_REF_PREFIX.length);
    if (peeled || !tags.has(name)) {
      tags.set(name, oid);
    }
  }

  return [...tags].map(([name, oid]) => ({ name, oid }));
}

/**
 * The `for-each-ref` format of one local tag: its name, the type and id of
 * the object the ref names, and the type and id that object peels to one
 * level down. A ref name holds no space (`git check-ref-format`), so the
 * fields split on a space. A lightweight tag leaves the peeled fields empty.
 */
const LOCAL_TAG_FORMAT =
  "--format=%(refname:strip=2) %(objecttype) %(objectname) %(*objecttype) %(*objectname)";

/**
 * D-SG-09, D-07-05: the tags a local repository holds, each with the commit
 * it names, in one `for-each-ref refs/tags` on the local lane, so a directory
 * marketplace's release tags are read with no network call. The local
 * counterpart of `listRemoteTags`, and it answers the same shape.
 *
 * A lightweight tag of a commit names it directly, and an annotated tag of a
 * commit names it in the peeled fields. `%(*objectname)` peels one level
 * only, so a tag of a tag is read again with `resolveRef`, whose `^{commit}`
 * peels it all the way. A tag whose object is no commit, such as a tree or a
 * blob, is dropped: it is no candidate a checkout can use (WR-06). Tags come
 * in `for-each-ref`'s refname order.
 */
export async function listLocalTags(
  opts: ListLocalTagsOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<RemoteTag[]> {
  const listed = await gitProcess.run({
    subcommand: "for-each-ref",
    lane: "local",
    cwd: opts.dir,
    options: [LOCAL_TAG_FORMAT],
    operands: ["refs/tags"],
    timeoutMs: gitTimeoutMs(),
  });

  const lines = listed.stdout.split("\n").filter((line) => line !== "");
  const peeled = await Promise.all(
    lines.map(async (line) => {
      const [name = "", type, oid = "", peeledType, peeledOid = ""] = line.split(" ");
      const commit = await localTagCommit(opts.dir, gitProcess, {
        name,
        type,
        oid,
        peeledType,
        peeledOid,
      });
      return commit === undefined ? [] : [{ name, oid: commit }];
    }),
  );
  return peeled.flat();
}

/** One `for-each-ref` line of `LOCAL_TAG_FORMAT`, split into its fields. */
interface LocalTagLine {
  readonly name: string;
  readonly type: string | undefined;
  readonly oid: string;
  readonly peeledType: string | undefined;
  readonly peeledOid: string;
}

/** The commit one listed tag names, or undefined when it names none. */
async function localTagCommit(
  dir: string,
  gitProcess: GitProcess,
  line: LocalTagLine,
): Promise<string | undefined> {
  if (line.type === "commit") {
    return line.oid;
  }

  if (line.type !== "tag") {
    return undefined;
  }

  if (line.peeledType === "commit") {
    return line.peeledOid;
  }

  return line.peeledType === "tag"
    ? resolveRef({ dir, ref: `${TAG_REF_PREFIX}${line.name}` }, gitProcess)
    : undefined;
}

/**
 * D-3-03 / MA-12 / MA-13: report whether `dir` is a readable git clone and,
 * if so, what its `origin` remote names -- WITHOUT throwing. A caller here
 * (`marketplace add`'s leftover-clone recognition) must tell "this is
 * definitely a foreign or unreadable tree" apart from "I could not look at
 * all", and a catch block collapses that distinction.
 *
 * The function reads `<dir>/.git/config` itself first, and that read alone
 * chooses among the `not-a-repo` and `permission-denied` arms and the
 * `unreadable` arm of a filesystem error. The probe read doubles as the
 * existence check, so no separate `stat` is needed.
 *
 * SG-TRN-01: system git then reads every origin url value, in file
 * order, across every `[remote "origin"]` section, with `config --local
 * --null --get-all` on the local lane. git folds the section name's case, so
 * a capitalized `Remote` section names the origin remote. git fetches from
 * the FIRST `url` under `origin`, so the function reports `origin` only for
 * exactly one value, an empty one included. No value (exit 1) and two or more
 * values report `no-origin`, which the caller refuses (D-3-03, MA-13). Any
 * other failure of that read, such as a config git cannot parse, is
 * `unreadable`.
 *
 * The returned `url`, when present, is the wire form stored on disk,
 * verbatim. This tier may not import `domain/` (the `platform` zone's
 * `.fallowrc.json` boundary allows only `shared`), so the identity
 * comparison against `canonicalCloneUrl` belongs to the caller.
 */
export async function listRemotes(
  opts: ListRemotesOptions,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<ListRemotesResult> {
  try {
    await fs.promises.readFile(path.join(opts.dir, ".git", "config"));
  } catch (err) {
    // `readFile` rejects only with a `NodeJS.ErrnoException`.
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return { kind: "not-a-repo" };
    }

    if (code === "EACCES" || code === "EPERM") {
      return { kind: "permission-denied" };
    }

    return { kind: "unreadable" };
  }

  let read: GitResult;
  try {
    read = await gitProcess.run({
      subcommand: "config",
      lane: "local",
      cwd: opts.dir,
      options: ["--local", "--null", "--get-all"],
      operands: [ORIGIN_URL_KEY],
      allowExit: [CONFIG_VALUE_ABSENT],
      timeoutMs: gitTimeoutMs(),
    });
  } catch {
    // The git process rejects only with a GitCommandError: a config git
    // cannot parse, for example.
    return { kind: "unreadable" };
  }

  // `--null` ends every value with NUL, so a value that holds a newline stays
  // one value.
  const urls = read.stdout.split("\0").slice(0, -1);
  const [url] = urls;
  return urls.length === 1 && url !== undefined ? { kind: "origin", url } : { kind: "no-origin" };
}

/**
 * SG-SSH-02: what Claude Code's ssh probe of GitHub found. `configured`: the
 * user's ssh authenticated. `not-configured`: GitHub refused every key, the
 * host key is not known, or there is no ssh. `unknown`: anything else, such as
 * a probe that did not answer in time.
 */
export type SshProbeResult = "configured" | "not-configured" | "unknown";

// Claude Code's words in ssh's answers, read in stdout and stderr together.
const SSH_AUTHENTICATED = "successfully authenticated";
const SSH_REFUSALS = ["Permission denied (publickey", "Host key verification failed"] as const;

// The exit codes of ssh: 1 is GitHub's own after it authenticated, because
// it gives no shell; 255 is ssh's own failure.
const GITHUB_SHELL_REFUSED = 1;
const SSH_FAILED = 255;

function probeVerdict(run: SshRun): SshProbeResult {
  if (run.kind === "missing") {
    return "not-configured";
  }

  if (run.exitCode === GITHUB_SHELL_REFUSED && run.output.includes(SSH_AUTHENTICATED)) {
    return "configured";
  }

  if (run.timedOut) {
    return "unknown";
  }

  return run.exitCode === SSH_FAILED && SSH_REFUSALS.some((text) => run.output.includes(text))
    ? "not-configured"
    : "unknown";
}

/**
 * SG-SSH-02: Claude Code's probe of whether the user's ssh authenticates to
 * GitHub, `ssh -T` in batch mode with strict host keys, a 2-second connect
 * limit, and a 3-second run limit. Each run writes its exit code and whether
 * ssh authenticated to the debug log. A launch that throws is `unknown`, and
 * the debug log gets its message with absolute paths removed. Nothing is
 * kept between calls.
 */
export async function probeGitHubSsh(
  gitProcess: SystemGitProcess = NODE_GIT_PROCESS,
): Promise<SshProbeResult> {
  let run: SshRun;
  try {
    run = await gitProcess.ssh("github-probe");
  } catch (error: unknown) {
    hookDebugLog(
      `SSH configuration check failed: ${redactAbsolutePaths(errorMessage(error))}`,
      "git",
    );
    return "unknown";
  }

  const verdict = probeVerdict(run);
  if (run.kind === "ran") {
    hookDebugLog(
      `SSH config check: code=${run.exitCode} configured=${verdict === "configured"}`,
      "git",
    );
  }

  return verdict;
}

// D-SG-18: the variables whose presence means the user chose the ssh command.
const SSH_COMMAND_VARIABLES = ["GIT_SSH_COMMAND", "GIT_SSH"] as const;

// Claude Code's limit of each check of the user's ssh settings.
const SSH_CHECK_TIMEOUT_MS = 5_000;

// Whether `env` holds `name`, an empty value included, as Claude Code reads
// presence. On Windows a spelling in another case counts too.
function hasVariable(env: NodeJS.ProcessEnv, name: string, platform: NodeJS.Platform): boolean {
  if (env[name] !== undefined) {
    return true;
  }

  return (
    platform === "win32" &&
    Object.entries(env).some(([key, value]) => key.toUpperCase() === name && value !== undefined)
  );
}

/**
 * D-SG-18, upstream `Qmt`: whether the user chose the command git runs for
 * ssh. `GIT_SSH_COMMAND` or `GIT_SSH` in `user.env` counts when present, an
 * empty value included. So does `core.sshCommand` in the user's
 * git config, read as the git process reads the user's ssh choice. `user.env`
 * is the environment Pi started with, never a git child's, which holds Pi's
 * own wrapper (D-SG-05). A config read that fails reads as no setting and
 * writes a debug line, as Claude Code goes on without the user's ssh settings.
 */
export async function userSshOverride(
  user: { readonly env: NodeJS.ProcessEnv; readonly platform?: NodeJS.Platform },
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<boolean> {
  const platform = user.platform ?? process.platform;
  if (SSH_COMMAND_VARIABLES.some((name) => hasVariable(user.env, name, platform))) {
    return true;
  }

  let read: GitResult;
  try {
    read = await gitProcess.run({ ...SSH_CONFIG_READ, timeoutMs: gitTimeoutMs() });
  } catch (error: unknown) {
    hookDebugLog(
      `could not read the user's git ssh settings: ${redactAbsolutePaths(errorMessage(error))}`,
      "git",
    );
    return false;
  }

  return configValues(read.stdout).has("core.sshcommand");
}

/**
 * D-SG-18, upstream `Qmt`: whether the user's git config rewrites `sshUrl`,
 * as git's own URL read of `ls-remote` answers it on the local lane, with no
 * Pi request pair (D-SG-16, D-SG-21) and a 5-second limit. Only an exit 0 that
 * prints `sshUrl` unchanged reads as not rewritten; any other answer, a failed
 * read included, reads as rewritten. `exitCode` is the read's exit code, or
 * null when git gave none.
 */
export async function sshUrlRewritten(
  sshUrl: string,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<{ readonly rewritten: boolean; readonly exitCode: number | null }> {
  try {
    const read = await gitProcess.run({
      subcommand: "ls-remote",
      lane: "local",
      options: ["--get-url"],
      operands: [sshUrl],
      timeoutMs: SSH_CHECK_TIMEOUT_MS,
    });
    return { rewritten: read.stdout.trim() !== sshUrl, exitCode: read.exitCode };
  } catch (error: unknown) {
    return { rewritten: true, exitCode: error instanceof GitCommandError ? error.exitCode : null };
  }
}

// The keys of an `ssh -G` line that send a connection through another host.
const PROXY_KEYS = ["proxycommand", "proxyjump"] as const;

// Upstream `Xxn`'s proxy test of one trimmed, lower-cased line: a line that
// starts with a proxy key, unless the key is followed by ` none` alone.
function isProxyLine(line: string): boolean {
  const key = PROXY_KEYS.find((name) => line.startsWith(name));
  return key !== undefined && line.slice(key.length) !== " none";
}

// Upstream `Xxn`: whether `ssh -G`'s output resolves github.com straight to
// github.com, with no proxy.
function showsDirectGitHub(output: string): boolean {
  const lines = output.split("\n").map((line) => line.trim().toLowerCase());
  return lines.includes(`hostname ${GITHUB_HOST}`) && !lines.some(isProxyLine);
}

/**
 * D-SG-18, upstream `Qmt`: whether the user's ssh would reach github.com
 * straight, as `ssh -G git@github.com` prints its config. `missing` means no
 * ssh was found, so nothing ran. Otherwise `direct` is true only for an exit 0
 * whose output holds a `hostname github.com` line and no proxy line other
 * than `none`; a launch that throws is not direct. The output is read and
 * dropped (T-04-22).
 */
export async function sshShowsDirectGitHub(
  gitProcess: SystemGitProcess = NODE_GIT_PROCESS,
): Promise<
  | { readonly kind: "missing" }
  | { readonly kind: "ran"; readonly direct: boolean; readonly exitCode: number | null }
> {
  let run: SshRun;
  try {
    run = await gitProcess.ssh("github-config");
  } catch (error: unknown) {
    hookDebugLog(
      `could not read the user's ssh settings: ${redactAbsolutePaths(errorMessage(error))}`,
      "git",
    );
    return { kind: "ran", direct: false, exitCode: null };
  }

  if (run.kind === "missing") {
    return run;
  }

  return {
    kind: "ran",
    direct: run.exitCode === 0 && showsDirectGitHub(run.output),
    exitCode: run.exitCode,
  };
}

/**
 * SG-SSH-05, upstream `Qmt`'s Windows pass: whether the ssh git starts for
 * `sshUrl` would reach github.com straight. It runs `ls-remote` on the network
 * lane with the `print-config` tail (`platform/git-process.ts`), so git
 * starts Pi's own wrapper of the user's ssh with `-G`, which prints its config
 * to stderr and connects to nothing, and the run's stderr is read as
 * `sshShowsDirectGitHub` reads ssh's output, whatever git's exit code. The
 * limit is 5 seconds and the run carries the abort scope's signal. A run that
 * timed out, or a failure with no stderr of git, is not direct. The stderr is
 * read and dropped (T-04-22).
 */
export async function sshShowsDirectGitHubThroughGit(
  sshUrl: string,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<boolean> {
  const signal = gitAbortScope.getStore();
  let stderr: string;
  try {
    const run = await gitProcess.run({
      subcommand: "ls-remote",
      lane: "network",
      operands: [sshUrl],
      sshTail: "print-config",
      timeoutMs: SSH_CHECK_TIMEOUT_MS,
      ...(signal !== undefined && { signal }),
    });
    ({ stderr } = run);
  } catch (error: unknown) {
    if (!(error instanceof GitCommandError) || error.kind === "timeout") {
      hookDebugLog(
        `could not read the ssh settings through git, treating them as not direct: ${redactAbsolutePaths(errorMessage(error))}`,
        "git",
      );
      return false;
    }

    ({ stderr } = error);
  }

  return showsDirectGitHub(stderr);
}

/** The tracked and unignored working files for a Bash hook snapshot. */
export async function workingFiles(
  cwd: string,
  gitProcess: GitProcess = NODE_GIT_PROCESS,
): Promise<string[]> {
  const { stdout } = await gitProcess.run({
    lane: "local",
    cwd,
    subcommand: "ls-files",
    options: ["-z", "--cached", "--others", "--exclude-standard"],
    timeoutMs: gitTimeoutMs(),
  });
  const names = stdout.split("\0");
  if (
    names.pop() !== "" ||
    names.some((name) => path.isAbsolute(name) || name.split("/").includes(".."))
  ) {
    throw new Error("Incomplete working tree list");
  }

  return names;
}
