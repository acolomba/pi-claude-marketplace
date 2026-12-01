/**
 * @fileoverview The git clones a scope holds.
 *
 * A scope keeps a clone of each git plugin repository it installs from under
 * `plugin-clones/`, and a clone of each git marketplace under `sources/`. A
 * plugin clone's directory name is its key: 12 hex digits of a hash of the
 * clone URL, followed by `-` and the first 12 hex digits of the commit for a
 * clone pinned to a commit (PURL-04, D-77-04), then `-submodules` for a copy
 * whose submodules are filled (D-SG-36) or `-marketplace` for the release-tag
 * copy of a git marketplace (D-SG-39), and alone for the mirror of an
 * unpinned source (MIRR-01). The URL hash covers the git host's random port,
 * so a clone is told apart by the `origin` URL its checkout records instead.
 *
 * Each clone is read with system git, pointed at the clone's own `.git` with
 * `--git-dir`, so a clone without one fails instead of git finding a parent
 * repository (SG-HRN-01). The same git gives a clone the local settings an
 * earlier version's clones carry, and reads them back (SG-MIG-01). It also
 * reads the submodules a mirror's work tree holds, and turns a mirror into the
 * one an earlier version cloned without submodules (D-SG-36). It also makes
 * the release-tag copy of a git marketplace that an earlier version made,
 * with no submodules (D-SG-39).
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";

import { runGit } from "./hermetic-git.ts";

/** One git clone of a scope: a plugin or marketplace clone, its origin URL, and its pin. */
export interface GitClone {
  readonly clone: "plugin" | "marketplace";
  readonly origin: string;
  /** The first 12 hex digits of the commit a plugin clone holds. */
  readonly revision?: string;
}

const MIRROR_KEY = /^[0-9a-f]{12}$/u;
const PINNED_KEY = /^[0-9a-f]{12}-([0-9a-f]{12})(?:-submodules|-marketplace)?$/u;

// The directories `directory` holds; an absent directory holds none. Any
// other entry fails, so a stray file shows up.
async function subdirectories(directory: string): Promise<readonly string[]> {
  if (!existsSync(directory)) {
    return [];
  }

  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    assert.ok(entry.isDirectory(), `${path.join(directory, entry.name)} is not a directory`);
  }

  return entries.map((entry) => entry.name);
}

// Whether `error` is a git that exited with 1, as `git config` does for an unset key.
function exitedWithOne(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === 1;
}

// Runs system git on the repository in the `.git` of `checkout` alone.
function cloneGit(checkout: string, gitHome: string, ...args: string[]): Promise<string> {
  return runGit(checkout, gitHome, `--git-dir=${path.join(checkout, ".git")}`, ...args);
}

// The `origin` URL the clone at `checkout` records.
async function originUrl(checkout: string, gitHome: string): Promise<string> {
  try {
    return await cloneGit(checkout, gitHome, "config", "--get", "remote.origin.url");
  } catch (error) {
    // `git config --get` exits 1 when the key is unset.
    if (exitedWithOne(error)) {
      assert.fail(`${path.join(checkout, ".git", "config")} has no origin url`);
    }

    throw error;
  }
}

// The first 12 hex digits of the commit checked out at `checkout`.
async function headRevision(checkout: string, gitHome: string): Promise<string> {
  return (await cloneGit(checkout, gitHome, "rev-parse", "HEAD")).slice(0, 12);
}

async function pluginClone(
  clonesDirectory: string,
  key: string,
  gitHome: string,
): Promise<GitClone> {
  const checkout = path.join(clonesDirectory, key);
  const origin = await originUrl(checkout, gitHome);
  if (MIRROR_KEY.test(key)) {
    return { clone: "plugin", origin, revision: await headRevision(checkout, gitHome) };
  }

  const pin = PINNED_KEY.exec(key)?.[1];
  if (pin === undefined) {
    assert.fail(`${path.join(clonesDirectory, key)} is not named by a plugin clone key`);
  }

  return { clone: "plugin", origin, revision: pin };
}

/**
 * SG-MIG-01, D-SG-11: the local git settings of a clone that `isomorphic-git`
 * made, as an earlier version of the extension made every clone. System git
 * writes a link that it checks out into such a clone as a text file.
 */
export const EARLIER_VERSION_GIT_SETTINGS: Readonly<Record<string, string>> = {
  "core.symlinks": "false",
  "core.ignorecase": "true",
  "core.filemode": "false",
  "remote.origin.fetch": "+refs/heads/*:refs/remotes/origin/*",
};

// The values the local config of the clone at `checkout` holds for `key`,
// one per line; an unset key holds none.
async function localSetting(checkout: string, gitHome: string, key: string): Promise<string> {
  try {
    return await cloneGit(checkout, gitHome, "config", "--local", "--get-all", key);
  } catch (error) {
    // `git config --get-all` exits 1 when the key is unset.
    if (exitedWithOne(error)) {
      return "";
    }

    throw error;
  }
}

/**
 * Returns the local values the clone at `checkout` holds for each key of
 * `EARLIER_VERSION_GIT_SETTINGS`, an empty text for an unset key. Each git runs
 * with the scratch HOME `gitHome`.
 */
export async function readEarlierVersionGitSettings(
  checkout: string,
  gitHome: string,
): Promise<Record<string, string>> {
  const keys = Object.keys(EARLIER_VERSION_GIT_SETTINGS);
  const values = await Promise.all(keys.map((key) => localSetting(checkout, gitHome, key)));
  return Object.fromEntries(keys.map((key, index) => [key, values[index] ?? ""]));
}

/**
 * Writes `EARLIER_VERSION_GIT_SETTINGS` into the local config of the clone at
 * `checkout`, replacing every value a key had, as an earlier version left a
 * clone it made. Returns the values the clone then holds. Each git runs with
 * the scratch HOME `gitHome`.
 */
export async function giveEarlierVersionGitSettings(
  checkout: string,
  gitHome: string,
): Promise<Record<string, string>> {
  for (const [key, value] of Object.entries(EARLIER_VERSION_GIT_SETTINGS)) {
    // One writer at a time: git config refuses a second while one holds the lock.
    await cloneGit(checkout, gitHome, "config", "--local", "--replace-all", key, value);
  }

  return readEarlierVersionGitSettings(checkout, gitHome);
}

/** One submodule of a clone's work tree, as `git submodule status --recursive` lists it. */
export interface CloneSubmodule {
  readonly path: string;
  readonly state: "checked out" | "not cloned" | "at another commit" | "conflicted";
}

const SUBMODULE_STATES: Readonly<Record<string, CloneSubmodule["state"]>> = {
  " ": "checked out",
  "-": "not cloned",
  "+": "at another commit",
  U: "conflicted",
};

// One line of `git submodule status`: a state character, the commit, the
// path, and an optional description in parentheses. The output is trimmed,
// so the first line loses a leading space.
const SUBMODULE_STATUS_LINE = /^([ +\-U]?)[0-9a-f]{40,64} (.+?)(?: \(.*\))?$/u;

/**
 * D-SG-36: the submodules the work tree of the clone at `checkout` holds,
 * every level that git has cloned, read with `git submodule status
 * --recursive`, which reads the clone's own module stores and reaches no
 * remote. A submodule that git never cloned is listed as `not cloned`, and its
 * own submodules are not listed. Each git runs with the scratch HOME `gitHome`.
 */
export async function readCloneSubmodules(
  checkout: string,
  gitHome: string,
): Promise<CloneSubmodule[]> {
  const status = await runGit(
    checkout,
    gitHome,
    `--git-dir=${path.join(checkout, ".git")}`,
    `--work-tree=${checkout}`,
    "submodule",
    "status",
    "--recursive",
  );
  return status
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [, mark = "", submodulePath = ""] = SUBMODULE_STATUS_LINE.exec(line) ?? [];
      const state = SUBMODULE_STATES[mark === "" ? " " : mark];
      if (state === undefined || submodulePath === "") {
        assert.fail(`git submodule status printed ${JSON.stringify(line)}`);
      }

      return { path: submodulePath, state };
    });
}

// The `submodule.*` keys of the local config of `checkout`, one per line; a
// config with none holds none.
async function submoduleKeys(checkout: string, gitHome: string): Promise<string> {
  try {
    return await cloneGit(
      checkout,
      gitHome,
      "config",
      "--local",
      "--name-only",
      "--get-regexp",
      "^submodule\\.",
    );
  } catch (error) {
    // `git config --get-regexp` exits 1 when no key matches.
    if (exitedWithOne(error)) {
      return "";
    }

    throw error;
  }
}

// The names of the submodule sections in the local config of `checkout`.
async function submoduleSections(checkout: string, gitHome: string): Promise<string[]> {
  const sections = (await submoduleKeys(checkout, gitHome))
    .split("\n")
    .filter((key) => key !== "")
    .map((key) => key.slice(0, key.lastIndexOf(".")));
  return [...new Set(sections)];
}

/**
 * D-SG-36: turns the plugin mirror at `checkout` into the mirror
 * that an earlier version, which cloned with `--no-recurse-submodules`, left:
 * no `.git/modules`, no `submodule.*` section in its local config, and an
 * empty directory at each submodule path of its index. Returns the
 * submodules the mirror then holds. Each git runs with the scratch HOME
 * `gitHome`.
 */
export async function giveEarlierVersionSubmoduleState(
  checkout: string,
  gitHome: string,
): Promise<CloneSubmodule[]> {
  await rm(path.join(checkout, ".git", "modules"), { recursive: true, force: true });
  for (const section of await submoduleSections(checkout, gitHome)) {
    // One writer at a time: git config refuses a second while one holds the lock.
    await cloneGit(checkout, gitHome, "config", "--local", "--remove-section", section);
  }

  const index = await cloneGit(checkout, gitHome, "ls-files", "-s", "-z");
  const gitlinks = index
    .split("\0")
    .filter((line) => line.startsWith("160000 "))
    .map((line) => line.slice(line.indexOf("\t") + 1));
  await Promise.all(
    gitlinks.map(async (gitlink) => {
      const directory = path.join(checkout, gitlink);
      await rm(directory, { recursive: true, force: true });
      await mkdir(directory, { recursive: true });
    }),
  );
  return readCloneSubmodules(checkout, gitHome);
}

/**
 * D-SG-09, D-SG-39: makes the copy of the release-tag commit `commit` of a
 * git marketplace that an earlier version, which ran no submodule step, left
 * under the extension root `extensionRoot`. Its key is the per-commit key of
 * the marketplace's canonical clone URL `canonicalUrl`: 12 hex digits of its
 * SHA-256, `-`, and the first 12 hex digits of the commit. The copy is a
 * checkout of the commit, cloned from `repository` with no submodules, so
 * each submodule directory is empty, and it records `origin`, as the copied
 * marketplace `.git` did. Returns the submodules it then holds. Each git runs
 * with the scratch HOME `gitHome`.
 */
export async function writeEarlierVersionTagCopy(args: {
  readonly extensionRoot: string;
  readonly canonicalUrl: string;
  readonly repository: string;
  readonly commit: string;
  readonly origin: string;
  readonly gitHome: string;
}): Promise<CloneSubmodule[]> {
  const { extensionRoot, canonicalUrl, repository, commit, origin, gitHome } = args;
  const urlHash = createHash("sha256").update(canonicalUrl).digest("hex").slice(0, 12);
  const key = `${urlHash}-${commit.slice(0, 12)}`;
  const clonesDirectory = path.join(extensionRoot, "plugin-clones");
  const copy = path.join(clonesDirectory, key);
  await mkdir(clonesDirectory, { recursive: true });
  await runGit(
    clonesDirectory,
    gitHome,
    "clone",
    "-q",
    "--no-checkout",
    "--no-recurse-submodules",
    repository,
    key,
  );
  await cloneGit(copy, gitHome, "remote", "set-url", "origin", origin);
  await cloneGit(copy, gitHome, `--work-tree=${copy}`, "checkout", "-q", "--detach", commit);
  return readCloneSubmodules(copy, gitHome);
}

/**
 * Returns the URL-keyed mirror under the extension root `extensionRoot` whose
 * checkout records the origin `origin`, failing unless exactly one does. Each
 * git runs with the scratch HOME `gitHome`.
 */
export async function pluginMirrorOf(
  extensionRoot: string,
  origin: string,
  gitHome: string,
): Promise<string> {
  const clonesDirectory = path.join(extensionRoot, "plugin-clones");
  const mirrors = (await subdirectories(clonesDirectory))
    .filter((key) => MIRROR_KEY.test(key))
    .map((key) => path.join(clonesDirectory, key));
  const origins = await Promise.all(mirrors.map((mirror) => originUrl(mirror, gitHome)));
  const matching = mirrors.filter((_mirror, index) => origins[index] === origin);
  assert.strictEqual(matching.length, 1, `mirrors of ${origin}: ${matching.join(", ")}`);
  return matching[0] ?? "";
}

/**
 * Returns the git clones under the extension root `extensionRoot` of a scope:
 * each directory under `plugin-clones/`, which must be named by a clone key,
 * and each directory under `sources/` that holds a `.git` directory. Fails
 * when a clone records no origin URL. Each git runs with the scratch HOME
 * `gitHome`.
 */
export async function readGitClones(extensionRoot: string, gitHome: string): Promise<GitClone[]> {
  const clonesDirectory = path.join(extensionRoot, "plugin-clones");
  const sourcesDirectory = path.join(extensionRoot, "sources");
  const stagingDirectory = path.join(extensionRoot, "sources-staging");
  assert.deepStrictEqual(
    await subdirectories(stagingDirectory),
    [],
    `${stagingDirectory} holds unfinished clone staging directories`,
  );
  const pluginClones = await Promise.all(
    (await subdirectories(clonesDirectory)).map((key) =>
      pluginClone(clonesDirectory, key, gitHome),
    ),
  );
  const marketplaceCheckouts = (await subdirectories(sourcesDirectory)).map((name) =>
    path.join(sourcesDirectory, name),
  );
  const marketplaceClones = await Promise.all(
    marketplaceCheckouts.map(async (checkout): Promise<GitClone> => ({
      clone: "marketplace",
      origin: await originUrl(checkout, gitHome),
    })),
  );
  return [...pluginClones, ...marketplaceClones];
}
