// orchestrators/submodule-check.ts
//
// D-SG-36, upstream `o9e`: the submodule commit check. A recursive clone, or a
// filled per-commit copy, is used only when each submodule it holds is
// checked out at the commit its parent repository records. The check is
// always on, as Claude Code's is. It walks the gitlinks of the clone and of
// each submodule in turn, and refuses:
//   - a submodule path that is, or sits under, a symlink or a file;
//   - a submodule directory that holds files but has no `.git` entry;
//   - a submodule whose HEAD differs from the commit its parent records
//     (`SubmoduleCommitMismatchError`);
//   - a listing or a commit that git cannot read.
// An empty or missing submodule directory is a submodule nobody filled, so it
// is skipped, and a clone with no `.git/modules` has no filled submodule, so
// it is not checked at all.
//
// NFR-10: each populated submodule path must also resolve inside the clone
// root (`assertPathInside`), which refuses every symlink segment. A refusal
// other than a mismatch is a `SubmoduleCheckError`, and its detail goes to the
// debug log, which redacts each line (D-SG-35).
//
// Gate placement: this module takes the git port (`GitOps`), so it is listed
// in `NETWORK_SEAMS` of BLOCK F in `eslint.config.js`. Every git command it
// runs is a local-lane read, `ls-files` and `rev-parse`, each with its own
// time limit (D-SG-13), so it reaches no network.

import { lstat, readdir } from "node:fs/promises";
import path from "node:path";

import { compactOutput } from "../shared/child-output.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import {
  errorMessage,
  SubmoduleCheckError,
  SubmoduleCommitMismatchError,
} from "../shared/errors.ts";
import { assertPathInside, PathContainmentError } from "../shared/path-safety.ts";

import type { GitOps } from "./marketplace/shared.ts";
import type { Stats } from "node:fs";

/** git's mode of a gitlink, the index entry of a submodule. */
const GITLINK_MODE = "160000";

/** The errno codes of a path that is not there, as upstream reads them. */
const MISSING_CODES = new Set(["ENOENT", "ENOTDIR"]);

/** What the work tree holds at a submodule path (upstream `sPs`). */
type SubmoduleState = "absent" | "blocked" | "repository" | "untracked";

/**
 * D-SG-36, upstream `o9e`: refuse the clone at `cloneRoot` unless each
 * submodule it holds, at every level, is checked out at the commit its parent
 * records and resolves inside `cloneRoot` (NFR-10). A clone with no
 * `.git/modules` runs no git. Throws `SubmoduleCommitMismatchError` for a
 * submodule at another commit and `SubmoduleCheckError` for any other
 * refusal, after a debug line that names the detail.
 */
export async function checkSubmoduleCommits(gitOps: GitOps, cloneRoot: string): Promise<void> {
  if (!(await holdsModuleStores(cloneRoot))) {
    return;
  }

  await checkLevel(gitOps, cloneRoot, cloneRoot, "");
}

/**
 * Whether the clone has a `.git/modules` entry. A path that is not there
 * means no filled submodule; any other read failure runs the check, which
 * then reads the clone itself.
 */
async function holdsModuleStores(cloneRoot: string): Promise<boolean> {
  try {
    await lstat(path.join(cloneRoot, ".git", "modules"));
    return true;
  } catch (err) {
    return !isMissing(err);
  }
}

/**
 * Check each gitlink of the repository at `dir`, whose path from the clone
 * root is `prefix` (empty for the clone itself, else ending with `/`), in
 * git's order. The first refusal ends the check.
 */
async function checkLevel(
  gitOps: GitOps,
  cloneRoot: string,
  dir: string,
  prefix: string,
): Promise<void> {
  const entries = await gitOps.listIndexEntries({ dir }).catch((err: unknown) => {
    throw listingRefusal(prefix, err);
  });
  for (const entry of entries.filter(({ mode }) => mode === GITLINK_MODE)) {
    // eslint-disable-next-line no-await-in-loop -- upstream order: the first refused submodule ends the check
    await checkSubmodule(gitOps, cloneRoot, dir, prefix, entry.path);
  }
}

/** The refusal of a submodule list git could not read. */
function listingRefusal(prefix: string, err: unknown): SubmoduleCheckError {
  const owner = prefix.slice(0, -1);
  return refusal(
    "unreadable",
    owner,
    owner === ""
      ? `the submodule list of the repository could not be read: ${errorMessage(err)}`
      : `submodule ${compactOutput(owner)} could not be read: ${errorMessage(err)}`,
    err,
  );
}

/**
 * Check the submodule at `entryPath` of the repository at `dir`: its state
 * in the work tree, its commit against the one `dir` records, its
 * containment, and then its own submodules.
 */
async function checkSubmodule(
  gitOps: GitOps,
  cloneRoot: string,
  dir: string,
  prefix: string,
  entryPath: string,
): Promise<void> {
  const shown = `${prefix}${entryPath}`;
  const state = await submoduleState(dir, entryPath).catch((err: unknown) => {
    throw unreadable(shown, errorMessage(err), err);
  });
  if (state === "absent") {
    return;
  }

  if (state === "blocked") {
    throw refusal(
      "blocked",
      shown,
      `submodule ${compactOutput(shown)} is, or is under, a symlink or a file`,
    );
  }

  if (state === "untracked") {
    throw refusal(
      "untracked",
      shown,
      `submodule ${compactOutput(shown)} holds files but has no .git entry`,
    );
  }

  const submoduleDir = path.join(dir, entryPath);
  const recorded = await readCommit(
    () => gitOps.readGitlinkCommit({ dir, path: entryPath }),
    shown,
    "its parent repository records no commit for it",
  );
  const actual = await readCommit(
    () => gitOps.resolveRef({ dir: submoduleDir, ref: "HEAD" }),
    shown,
    "it has no checked-out commit",
  );
  if (actual !== recorded) {
    throw new SubmoduleCommitMismatchError(shown, actual, recorded);
  }

  await assertPathInside(cloneRoot, submoduleDir, "submodule path").catch((err: unknown) => {
    throw refusal(
      "blocked",
      shown,
      `submodule ${compactOutput(shown)} ${containmentDetail(err)}: ${errorMessage(err)}`,
      err,
    );
  });
  await checkLevel(gitOps, cloneRoot, submoduleDir, `${shown}/`);
}

/** The debug detail of a refused submodule path: a link or file only for a containment refusal. */
function containmentDetail(err: unknown): string {
  return err instanceof PathContainmentError
    ? "is, or is under, a symlink or a file"
    : "could not be checked for containment";
}

/**
 * A commit `read` answers for the submodule `shown`. A read that fails, or
 * that answers no commit (`missing`), refuses the clone as unreadable.
 */
async function readCommit(
  read: () => Promise<string | undefined>,
  shown: string,
  missing: string,
): Promise<string> {
  const commit = await read().catch((err: unknown) => {
    throw unreadable(shown, errorMessage(err), err);
  });
  if (commit === undefined) {
    throw unreadable(shown, missing);
  }

  return commit;
}

/**
 * Upstream `sPs`: walk the components of `entryPath` under `dir` without
 * following a link. A component that is not there, or an empty directory at
 * the end, is `absent`; a component that is not a directory is `blocked`; a
 * directory with a `.git` entry is a `repository`; any other directory with
 * entries is `untracked`. A read that fails for another reason throws.
 */
async function submoduleState(dir: string, entryPath: string): Promise<SubmoduleState> {
  let current = dir;
  for (const segment of entryPath.split("/")) {
    current = path.join(current, segment);
    // eslint-disable-next-line no-await-in-loop -- each component is read before the next one under it
    const stats = await lstatIfPresent(current);
    if (stats === undefined) {
      return "absent";
    }

    if (!stats.isDirectory()) {
      return "blocked";
    }
  }

  if ((await lstatIfPresent(path.join(current, ".git"))) !== undefined) {
    return "repository";
  }

  return (await readdir(current)).length === 0 ? "absent" : "untracked";
}

/** The link-free stats of `target`, or undefined when it is not there. */
async function lstatIfPresent(target: string): Promise<Stats | undefined> {
  try {
    return await lstat(target);
  } catch (err) {
    if (isMissing(err)) {
      return undefined;
    }

    throw err;
  }
}

/** Whether `err` is the errno of a path that is not there. */
function isMissing(err: unknown): boolean {
  return MISSING_CODES.has(String((err as NodeJS.ErrnoException).code));
}

/** The unreadable refusal of the submodule `shown`, with `reason` in its debug line. */
function unreadable(shown: string, reason: string, cause?: unknown): SubmoduleCheckError {
  return refusal(
    "unreadable",
    shown,
    `submodule ${compactOutput(shown)} could not be read: ${reason}`,
    cause,
  );
}

/**
 * A refusal of the submodule at `shown`, after the debug line that names
 * `detailLine` (D-SG-33). `cause` is the failed read, when there is one.
 */
function refusal(
  detail: SubmoduleCheckError["detail"],
  shown: string,
  detailLine: string,
  cause?: unknown,
): SubmoduleCheckError {
  hookDebugLog(`could not check the submodules of a clone: ${detailLine}`, "git");
  return new SubmoduleCheckError(detail, shown, cause === undefined ? undefined : { cause });
}
