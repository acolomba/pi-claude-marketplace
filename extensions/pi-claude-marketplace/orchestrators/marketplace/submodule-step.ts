// orchestrators/marketplace/submodule-step.ts
//
// D-SG-39, upstream `H1o`: a marketplace clone fetches only the submodules
// that hold its plugin files, as Claude Code 2.1.295 and later do. After the
// clone, the step reads the paths that the committed `.gitmodules` records
// and the gitlinks of the index, keeps the paths both record, and asks the
// pure rule (`domain/submodule-selection.ts`) which of them the manifest's
// plugin paths touch. It then runs one `submodule update --init --recursive
// --depth 1` on the network lane for the selected paths, after `--` and as
// literal pathspecs, or with `-c submodule.active=.` and no path for every
// submodule. A clone with no `.gitmodules`, or no candidate or no selected
// submodule, runs no submodule command. A `.gitmodules` that is not a regular
// file, a failed read of it or of the index, and a manifest that cannot be
// read (missing, not a regular file, reached through a link or a file, or
// over 5 MiB) select every submodule. After a fill, the submodule commit
// check (`checkSubmoduleCommits`, upstream `o9e`) runs.
//
// A failed fill or a refused check throws, so the clone attempt fails: an add
// records nothing and leaves no checkout, and an update keeps the checkout it
// had (D-SG-10, D-SG-26). Nothing continues with a warning.
//
// Claude Code fetches no submodule for a sparse marketplace. Pi exposes no
// sparse checkout (`platform/git.ts`), so there is no sparse case here.
//
// Each git command takes its own D-SG-13 limit. The one debug line names
// counts only, and the debug log redacts every line (D-SG-35).
//
// Gate placement: this module calls the injected `gitOps` itself, and its fill
// reaches each submodule's remote, so it is listed in `NETWORK_SEAMS` of BLOCK
// F in `eslint.config.js`.

import { constants, lstat, open } from "node:fs/promises";
import path from "node:path";

import { selectMarketplaceSubmodules } from "../../domain/submodule-selection.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { GitCommandError } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { checkSubmoduleCommits } from "../submodule-check.ts";

import type { SubmoduleSelection } from "../../domain/submodule-selection.ts";
import type { GitAuthBundle, GitOps } from "./shared.ts";

/** The inputs of the step: the clone to fill and the attempt's auth bundle. */
export interface MarketplaceSubmoduleStepInput {
  /** The clone the attempt just made. */
  readonly dir: string;
  /** The auth bundle of an HTTPS attempt. */
  readonly auth?: GitAuthBundle;
}

/** git's mode of a gitlink, the index entry of a submodule. */
const GITLINK_MODE = "160000";

/**
 * The one manifest path Pi reads, as `MARKETPLACE_MANIFEST_MARKER` of
 * `clone-swap.ts` names it; that module reaches this one, so it is spelled
 * here.
 */
const MANIFEST_PATH = path.join(".claude-plugin", "marketplace.json");

/** Upstream's ceiling on a manifest read, in bytes (5 MiB). */
const MANIFEST_READ_LIMIT = 5 * 1024 * 1024;

/** The errno codes of a path that is not there. */
const MISSING_CODES = new Set(["ENOENT", "ENOTDIR"]);

/** The `.gitmodules` paths of a clone: none, these, or unknown after a failed read. */
type RecordedPaths = readonly string[] | "unknown";

/**
 * D-SG-39: fill the submodules of the marketplace clone `dir` that hold its
 * plugin files, then check every filled submodule's commit. Runs no git when
 * the clone has no `.gitmodules` or it records no path, and no fill when no
 * candidate is selected.
 */
export async function runMarketplaceSubmoduleStep(
  gitOps: GitOps,
  input: MarketplaceSubmoduleStepInput,
): Promise<void> {
  const { dir, auth } = input;
  const recorded = await recordedPaths(gitOps, dir);
  if (recorded !== "unknown" && recorded.length === 0) {
    return;
  }

  const candidates = recorded === "unknown" ? undefined : await gitlinkPaths(gitOps, dir, recorded);
  const selection = candidates === undefined ? "all" : await selectionOf(dir, candidates);
  hookDebugLog(
    `marketplace clone: ${candidates?.length ?? "an unknown number of"} submodules recorded, fetching ${fetchedCount(selection)}`,
    "git",
  );
  if (selection !== "all" && selection.length === 0) {
    return;
  }

  await gitOps.updateSubmodules({
    dir,
    lane: "network",
    select: selection,
    ...(auth !== undefined && { auth }),
  });
  await checkSubmoduleCommits(gitOps, dir);
}

/** The selection as the debug line counts it. */
function fetchedCount(selection: SubmoduleSelection): string {
  return selection === "all" ? "all" : String(selection.length);
}

/**
 * Upstream `bVi`: the submodule paths the committed `.gitmodules` of `dir`
 * records, `[]` when the work tree has none, or `"unknown"` when it is not a
 * regular file or a read fails.
 */
async function recordedPaths(gitOps: GitOps, dir: string): Promise<RecordedPaths> {
  const entry = await lstat(path.join(dir, ".gitmodules")).catch((err: unknown) =>
    isMissing(err) ? null : undefined,
  );
  if (entry === null) {
    return [];
  }

  if (entry?.isFile() !== true) {
    return "unknown";
  }

  return gitOps.readSubmodulePaths({ dir }).catch(answerUnknownOnGitFailure);
}

/**
 * Upstream `nqt`: the `recorded` paths that the index of `dir` holds as a
 * gitlink, in their recorded order, or undefined when the index cannot be
 * listed.
 */
async function gitlinkPaths(
  gitOps: GitOps,
  dir: string,
  recorded: readonly string[],
): Promise<readonly string[] | undefined> {
  const entries = await gitOps.listIndexEntries({ dir }).catch(answerUndefinedOnGitFailure);
  if (entries === undefined) {
    return undefined;
  }

  const gitlinks = new Set(
    entries.filter((entry) => entry.mode === GITLINK_MODE).map((entry) => entry.path),
  );
  return recorded.filter((recordedPath) => gitlinks.has(recordedPath));
}

/** The pure rule's selection among `candidates`, reading the manifest only when one exists. */
async function selectionOf(
  dir: string,
  candidates: readonly string[],
): Promise<SubmoduleSelection> {
  const manifest = candidates.length === 0 ? undefined : await manifestText(dir);
  return selectMarketplaceSubmodules({ submodules: candidates, manifest });
}

/**
 * T-07-24: the text of the clone's manifest, or undefined when it cannot be
 * read safely. The path must stay inside `dir` with no link or file on the
 * way (`assertPathInside` refuses a link and fails on a path through a
 * file), and the file must be a regular file of at most 5 MiB, opened
 * without following a link.
 */
async function manifestText(dir: string): Promise<string | undefined> {
  const manifest = path.join(dir, MANIFEST_PATH);
  try {
    await assertPathInside(dir, manifest, "marketplace manifest");
    return await readBoundedFile(manifest);
  } catch {
    return undefined;
  }
}

/**
 * The text of the regular file `file`, or undefined when it is not one or is
 * over the limit.
 */
async function readBoundedFile(file: string): Promise<string | undefined> {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stats = await handle.stat();
    if (!stats.isFile() || stats.size > MANIFEST_READ_LIMIT) {
      return undefined;
    }

    // At most the size the open file reported, so a file that grows since
    // is still read within the limit.
    const bytes = Buffer.alloc(stats.size);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    return bytes.subarray(0, bytesRead).toString("utf8");
  } finally {
    await handle.close();
  }
}

/** Whether `err` names a path that is not there. */
function isMissing(err: unknown): boolean {
  return MISSING_CODES.has(String((err as NodeJS.ErrnoException | undefined)?.code));
}

/** A failed git read answers `"unknown"`; any other error propagates. */
function answerUnknownOnGitFailure(err: unknown): "unknown" {
  if (err instanceof GitCommandError) {
    return "unknown";
  }

  throw err;
}

/** A failed git read answers undefined; any other error propagates. */
function answerUndefinedOnGitFailure(err: unknown): undefined {
  if (err instanceof GitCommandError) {
    return undefined;
  }

  throw err;
}
