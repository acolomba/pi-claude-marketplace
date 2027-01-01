// orchestrators/marketplace/submodule-step.ts
//
// D-SG-39, upstream `H1o`: a marketplace clone fetches only the submodules
// that hold its plugin files, as Claude Code does. After the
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
// over 5 MiB) select every submodule. The same index listing names the
// tracked links. Once the manifest reads, the step checks with `lstat` that
// every folder above each link is a real folder, and reads each link's
// target with `readlink`, never following it: a folder that is not real, or
// a target it cannot read, selects every submodule, and a tracked link that
// the work tree holds as a regular file adds nothing. For a root plugin, the
// step also checks
// for a `SKILL.md` at the clone root with `lstat` only, reads each
// `plugin.json` and config file the rule names under the same guards and at
// most 1 MiB each, as upstream reads them, and gives the rule an index search
// through `gitOps.grepCached`, which reads the index on the local lane. A
// file that is missing, or that sits under a file, is absent; any other file
// the guards refuse is unreadable. After a fill, the submodule commit check
// (`checkSubmoduleCommits`, upstream `o9e`) runs.
//
// A failed fill or a refused check throws, so the clone attempt fails: an add
// records nothing and leaves no checkout, and an update keeps the checkout it
// had (D-SG-10, D-SG-26). Nothing continues with a warning.
//
// As in Claude Code, a sparse checkout fetches no submodules.
//
// Each git command takes its own D-SG-13 limit. The debug lines name counts
// and the link note only, and the debug log redacts every line (D-SG-35).
//
// Gate placement: this module calls the injected `gitOps` itself, and its fill
// reaches each submodule's remote, so it is listed in `NETWORK_SEAMS` of BLOCK
// F in `eslint.config.js`.

import { constants, lstat, open, readlink } from "node:fs/promises";
import path from "node:path";

import { selectMarketplaceSubmodules } from "../../domain/submodule-selection.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage, GitCommandError } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { checkSubmoduleCommits } from "../submodule-check.ts";

import type { MarketplaceCheckoutOptions } from "../../domain/source.ts";
import type {
  RootPluginFileRead,
  RootPluginReads,
  SubmoduleSelection,
  TrackedLink,
} from "../../domain/submodule-selection.ts";
import type { GitAuthBundle, GitOps } from "./shared.ts";

/** The inputs of the step: the clone to fill and the attempt's auth bundle. */
export interface MarketplaceSubmoduleStepInput {
  /** The clone the attempt just made. */
  readonly dir: string;
  readonly source?: MarketplaceCheckoutOptions;
  /** The auth bundle of an HTTPS attempt. */
  readonly auth?: GitAuthBundle;
}

/** git's mode of a gitlink, the index entry of a submodule. */
const GITLINK_MODE = "160000";

/** git's mode of a tracked symbolic link. */
const LINK_MODE = "120000";

/** The candidate submodules of a clone and the paths of the links its index tracks. */
interface IndexCandidates {
  readonly submodules: readonly string[];
  readonly links: readonly string[];
}

/** Default manifest path for a checkout with no custom catalog. */
const MANIFEST_PATH = ".claude-plugin/marketplace.json";

/** Upstream's ceiling on a manifest read, in bytes (5 MiB). */
const MANIFEST_READ_LIMIT = 5 * 1024 * 1024;

/** Upstream's ceiling on a read of a root plugin's file, in bytes (1 MiB). */
const PLUGIN_FILE_READ_LIMIT = 1024 * 1024;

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
  const { dir, auth, source } = input;
  if (source?.sparsePaths !== undefined) {
    return;
  }

  const recorded = await recordedPaths(gitOps, dir);
  if (recorded !== "unknown" && recorded.length === 0) {
    return;
  }

  const index = recorded === "unknown" ? undefined : await indexCandidates(gitOps, dir, recorded);
  const selection =
    index === undefined
      ? "all"
      : await selectionOf(gitOps, dir, index, source?.path ?? MANIFEST_PATH);
  hookDebugLog(
    `marketplace clone: ${index?.submodules.length ?? "an unknown number of"} submodules recorded, fetching ${fetchedCount(selection)}`,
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
  const entry = await lstat(path.join(dir, ".gitmodules")).catch((err: unknown) => {
    if (isMissing(err)) {
      return null;
    }

    logSwallowed("the .gitmodules of the marketplace clone could not be inspected", err);
    return undefined;
  });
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
 * gitlink, in their recorded order, and the paths of the links the index
 * tracks (upstream `Ovi`'s listing), or undefined when the index cannot be
 * listed.
 */
async function indexCandidates(
  gitOps: GitOps,
  dir: string,
  recorded: readonly string[],
): Promise<IndexCandidates | undefined> {
  const entries = await gitOps.listIndexEntries({ dir }).catch(answerUndefinedOnGitFailure);
  if (entries === undefined) {
    return undefined;
  }

  const gitlinks = new Set(
    entries.filter((entry) => entry.mode === GITLINK_MODE).map((entry) => entry.path),
  );
  return {
    submodules: recorded.filter((recordedPath) => gitlinks.has(recordedPath)),
    links: entries.filter((entry) => entry.mode === LINK_MODE).map((entry) => entry.path),
  };
}

/** The pure rule's selection among the candidate submodules, reading the manifest only when one exists. */
async function selectionOf(
  gitOps: GitOps,
  dir: string,
  index: IndexCandidates,
  manifestPath: string,
): Promise<SubmoduleSelection> {
  const manifest =
    index.submodules.length === 0 ? undefined : await manifestText(dir, manifestPath);
  return selectMarketplaceSubmodules({
    submodules: index.submodules,
    manifest,
    trackedLinks: () => trackedLinks(dir, index.links),
    rootPlugin: rootPluginReads(dir),
    searchIndex: (patterns, files) => gitOps.grepCached({ dir, patterns, files }),
  });
}

/**
 * T-07-27, upstream `Ovi`: the targets of the tracked links `links` of the
 * clone `dir`, read as text and never followed, or undefined when a folder
 * above a link is not a real folder, which the debug log notes, or a target
 * cannot be read. A tracked link that the work tree holds as another kind of
 * file adds nothing.
 */
async function trackedLinks(
  dir: string,
  links: readonly string[],
): Promise<readonly TrackedLink[] | undefined> {
  if (!(await underRealFolders(dir, links))) {
    hookDebugLog(
      "a tracked link in the marketplace clone is not under real directories, fetching every submodule",
      "git",
    );
    return undefined;
  }

  try {
    const targets = await Promise.all(links.map((link) => linkTarget(inClone(dir, link))));
    return links.flatMap((link, index) => {
      const target = targets[index];
      return target === undefined ? [] : [{ path: link, target }];
    });
  } catch (err) {
    // An unreadable link or folder makes the whole read undefined, as the doc above says.
    logSwallowed("a tracked link of the marketplace clone could not be read", err);
    return undefined;
  }
}

/** Whether every folder above each of `links` inside `dir` is a folder and no link. */
async function underRealFolders(dir: string, links: readonly string[]): Promise<boolean> {
  const folders = new Set(links.flatMap((link) => foldersAbove(link)));
  const real = await Promise.all(
    [...folders].map((folder) =>
      lstat(inClone(dir, folder)).then(
        (stats) => stats.isDirectory(),
        () => false,
      ),
    ),
  );
  return real.every(Boolean);
}

/** The POSIX paths of the folders above `link`, outermost first. */
function foldersAbove(link: string): readonly string[] {
  const segments = link.split("/").slice(0, -1);
  return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
}

/** The target of the link `file`, or undefined when `file` is no link. */
async function linkTarget(file: string): Promise<string | undefined> {
  return readlink(file).catch((err: unknown) => {
    if ((err as NodeJS.ErrnoException | undefined)?.code === "EINVAL") {
      return undefined;
    }

    throw err;
  });
}

/** The path inside the clone `dir` of the POSIX path `file`. */
function inClone(dir: string, file: string): string {
  return path.join(dir, ...file.split("/"));
}

/** The reads of the clone `dir` that the rule makes for a root plugin. */
function rootPluginReads(dir: string): RootPluginReads {
  return {
    holdsSkill: () => holdsEntry(path.join(dir, "SKILL.md")),
    readFile: (file) => guardedRead(dir, file, PLUGIN_FILE_READ_LIMIT),
  };
}

/** Whether something is at `file`, read with `lstat` only: anything but a missing path counts. */
async function holdsEntry(file: string): Promise<boolean> {
  return lstat(file).then(
    () => true,
    (err: unknown) => !isMissing(err),
  );
}

/** T-07-24: the text of the clone's manifest, or undefined when it cannot be read safely. */
async function manifestText(dir: string, manifestPath: string): Promise<string | undefined> {
  const read = await guardedRead(dir, manifestPath, MANIFEST_READ_LIMIT);
  return typeof read === "string" ? undefined : read.text;
}

/**
 * T-07-24, T-07-27: the file at the POSIX path `file` inside `dir`, read
 * safely. The path must stay inside `dir` with no link on the way
 * (`assertPathInside` refuses a link), and the file must be a regular file
 * of at most `limit` bytes, opened without following a link. A missing path,
 * or one through a file, is absent; any other refusal is unreadable.
 */
async function guardedRead(dir: string, file: string, limit: number): Promise<RootPluginFileRead> {
  const target = inClone(dir, file);
  try {
    await assertPathInside(dir, target, "marketplace clone file");
    const text = await readBoundedFile(target, limit);
    return text === undefined ? "unreadable" : { text };
  } catch (err) {
    return isMissing(err) ? "absent" : "unreadable";
  }
}

/**
 * The text of the regular file `file`, or undefined when it is not one or is
 * over `limit` bytes.
 */
async function readBoundedFile(file: string, limit: number): Promise<string | undefined> {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stats = await handle.stat();
    if (!stats.isFile() || stats.size > limit) {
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
    logSwallowed("the .gitmodules paths of the marketplace clone could not be read", err);
    return "unknown";
  }

  throw err;
}

/** A failed git read answers undefined; any other error propagates. */
function answerUndefinedOnGitFailure(err: unknown): undefined {
  if (err instanceof GitCommandError) {
    logSwallowed("the index of the marketplace clone could not be listed", err);
    return undefined;
  }

  throw err;
}

/** Debug-log a failure the step answers by fetching every submodule (fail-open by design). */
function logSwallowed(what: string, err: unknown): void {
  const reason =
    err instanceof GitCommandError
      ? `git ${err.operation} failed (${err.kind})`
      : errorMessage(err);
  hookDebugLog(`${what}, fetching every submodule: ${reason}`, "git");
}
