// extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts
//
// PURL-08 / D-78-03 / D-78-04 / NFR-5: the one presence probe for git sources.
// `list-candidate-version.ts` reads a catalog entry through it, for the facts
// of `candidate-facts.ts`. `info`, `fetch`, and the install flow call it where
// they need to know what is on disk before anything is downloaded.
//
// The module reads files only. It has no git seam and never starts git, so a
// module that imports it stays inside BLOCK F in `eslint.config.js` (NFR-5).

import { readFile } from "node:fs/promises";
import path from "node:path";

import { canonicalCloneUrl, pluginCloneKey, pluginMirrorKey } from "../../domain/clone-key.ts";
import { pathExists, resolveGitSubdirRoot } from "../../shared/fs-utils.ts";

import type { GitPluginRootResult } from "../../domain/resolver-types.ts";
import type {
  GitBackedSource,
  GitHubSource,
  GitSubdirSource,
  UrlSource,
} from "../../domain/source.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";

/**
 * MIRR-05: read a git mirror's checked-out HEAD sha fs-only, matching the
 * on-disk ref layout the clone seam writes. Reads `<mirrorDir>/.git/HEAD`:
 *   - A symbolic ref (`ref: refs/heads/<b>`) resolves from the loose ref file
 *     `<mirrorDir>/.git/refs/heads/<b>` when present, else from
 *     `<mirrorDir>/.git/packed-refs` (the packed layout after a repack).
 *   - A detached HEAD (a bare 40-hex sha, no `ref:` prefix) returns directly.
 *
 * Uses only `node:fs/promises` readFile -- it NEVER spawns git nor imports the
 * git seam, so read surfaces (list / completion) stay network-free (NFR-5).
 */
async function readMirrorHeadSha(mirrorDir: string): Promise<string> {
  const gitDir = path.join(mirrorDir, ".git");
  const head = (await readFile(path.join(gitDir, "HEAD"), "utf8")).trim();

  if (!head.startsWith("ref: ")) {
    // Detached HEAD -- the sha is written directly.
    return head;
  }

  const refPath = head.slice("ref: ".length).trim();
  try {
    return (await readFile(path.join(gitDir, refPath), "utf8")).trim();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err;
    }
  }

  // The loose ref is absent -- the sha lives in packed-refs. Each entry is
  // `<sha> <refPath>`; skip `#` comment lines and `^` peeled-tag lines.
  const packed = await readFile(path.join(gitDir, "packed-refs"), "utf8");
  for (const line of packed.split("\n")) {
    if (line.startsWith("#") || line.startsWith("^")) {
      continue;
    }

    const [sha, name] = line.split(/\s+/);
    if (name === refPath && sha !== undefined) {
      return sha;
    }
  }

  throw new Error(`mirror HEAD ref "${refPath}" resolved to no sha in ${mirrorDir}`);
}

/**
 * PURL-03 / NFR-10: applies the git-subdir containment tail to a materialized
 * clone/mirror root and stamps the resolved sha. A git-subdir pluginRoot
 * resolves under the clone root (escapes / missing-subdir arms propagate
 * unchanged); other kinds materialize at the clone root itself. The subdir
 * join shares the clone's commit, so `resolvedSha` is unchanged.
 */
async function anchorSubdir(
  source: GitBackedSource,
  cloneDir: string,
  resolvedSha: string,
): Promise<GitPluginRootResult> {
  if (source.kind === "git-subdir") {
    const subdirResult = await resolveGitSubdirRoot(cloneDir, source.path);
    if (subdirResult.kind !== "materialized") {
      return subdirResult;
    }

    return { kind: "materialized", pluginRoot: subdirResult.pluginRoot, resolvedSha };
  }

  return { kind: "materialized", pluginRoot: cloneDir, resolvedSha };
}

/**
 * MIRR-05: the source's URL-keyed mirror when it is present, materialized
 * with the sha read from its checked-out HEAD, or undefined when it is absent.
 */
async function probeMirror(
  locations: ScopedLocations,
  source: GitBackedSource,
  cloneUrl: string,
): Promise<GitPluginRootResult | undefined> {
  const mirrorDir = await locations.pluginCloneDir(pluginMirrorKey(cloneUrl));
  if (!(await pathExists(mirrorDir))) {
    return undefined;
  }

  return anchorSubdir(source, mirrorDir, await readMirrorHeadSha(mirrorDir));
}

/** The clone keyed on `sha`: materialized when it is present, else `not-cached`. */
async function probeShaClone(
  locations: ScopedLocations,
  source: GitBackedSource,
  cloneUrl: string,
  sha: string,
): Promise<GitPluginRootResult> {
  const cloneDir = await locations.pluginCloneDir(pluginCloneKey(cloneUrl, sha));
  return (await pathExists(cloneDir))
    ? anchorSubdir(source, cloneDir, sha)
    : { kind: "not-cached" };
}

/**
 * PURL-08 / D-78-04 / NFR-5: an fs-only cache-PRESENCE probe for the resolver's
 * `resolveGitPluginRoot` seam. Unlike install's clone-materializing probe, this
 * one NEVER clones and NEVER touches the network -- it reconstructs the clone
 * cache key from the git source's canonical url + pinned sha and returns
 * `materialized` iff the clone dir already exists on disk, else `not-cached`.
 *
 * A `not-cached` result on an upgradable candidate degrades to the plain
 * `(upgradable)` row (identical to the undefined-candidate arm), so a cold
 * cache never regresses an installed git plugin to `(unavailable)` (D-78-04).
 *
 * MIRR-05 / D-79.1-02: an unpinned source (no `sha`) derives its fetched-state
 * from the URL-keyed mirror dir presence, fs-only. A warm mirror resolves
 * `materialized` with the sha read from its checked-out HEAD; a cold one
 * resolves `not-cached`. The probe reads the warm mirror but NEVER refreshes it
 * (read surfaces are network-free), so the pinned and unpinned arms both stay
 * offline.
 *
 * PURL-03 / NFR-10 / D-77-03: a `git-subdir` source anchors its pluginRoot under
 * the clone root via the shared containment helper, at parity with install's
 * clone-cache callback. Whole-repo url / github sources materialize at the clone
 * root itself; a git-subdir whose declared path escapes / is absent folds to the
 * probe's `escapes` / `missing-subdir` arms (resolver -> `unavailable`), never a
 * leaked monorepo-root pluginRoot. This keeps the fs-only classification honest
 * for the dominant claude-plugins-official source kind.
 */
export function makePresenceProbe(
  locations: ScopedLocations,
): (source: UrlSource | GitSubdirSource | GitHubSource) => Promise<GitPluginRootResult> {
  return async (source): Promise<GitPluginRootResult> => {
    // D-77-06: the canonical clone url the cache key is hashed over -- the
    // SAME shared `canonicalCloneUrl` the clone seam keys with (imported from
    // domain/clone-key.ts, not the git seam), so pinned clones and presence
    // probes always address the same directory.
    const cloneUrl = canonicalCloneUrl(source);

    // MIRR-05 / D-79.1-02: an unpinned source derives fetched-state from the
    // URL-keyed mirror dir presence, fs-only. A warm mirror -> materialized with
    // the HEAD sha read off disk; a cold one -> not-cached (the arm rendered
    // `(remote)` downstream). Read surfaces read the mirror but never refresh.
    if (source.sha === undefined) {
      const mirror = await probeMirror(locations, source, cloneUrl);
      return mirror ?? { kind: "not-cached" };
    }

    return probeShaClone(locations, source, cloneUrl, source.sha);
  };
}
