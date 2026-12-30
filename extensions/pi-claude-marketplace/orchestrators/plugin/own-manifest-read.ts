// D-CPL5-05 / NFR-5: display and dependency reads use only local files and
// the presence probe. Only a materialized git source supplies a boundary.
// NFR-10: validate the source or installed root before locating each file.
// D-01-06 / D-01-07: only absence allows the next candidate to supply data.

import path from "node:path";

import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
  isAbsenceError,
  locateManifestCandidate,
} from "../../domain/manifest-containment.ts";
import { MANIFEST_CANDIDATES } from "../../domain/manifest-path.ts";
import { isErrnoException } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { ManifestBoundary } from "../../domain/manifest-containment.ts";
import type { GitPluginRootResult } from "../../domain/resolver-types.ts";
import type { GitBackedSource, PathSource, ParsedSource } from "../../domain/source.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { makePresenceProbe } from "./git-source-probe.ts";

export interface OwnManifestReader {
  /** Follows symlinks; true only for a regular file. */
  readonly isRegularFile: (filePath: string) => Promise<boolean>;
  readonly readTextFile: (filePath: string) => Promise<string>;
  readonly makePresenceProbe: typeof makePresenceProbe;
}

export type OwnManifestRead =
  | { readonly kind: "readable"; readonly manifest: Readonly<Record<string, unknown>> }
  | { readonly kind: "absent" }
  | { readonly kind: "unusable" };

const ABSENT: OwnManifestRead = { kind: "absent" };
const UNUSABLE: OwnManifestRead = { kind: "unusable" };

/**
 * A path source's in-place manifest boundary, or `undefined` where containment
 * refuses it. The refusal is a read this module may not perform, which is
 * exactly what the entry fallback covers.
 */
async function derivePathPluginRoot(
  marketplaceRoot: string,
  source: PathSource,
): Promise<ManifestBoundary | undefined> {
  try {
    const pluginRoot = path.resolve(marketplaceRoot, source.raw);
    await assertPathInside(marketplaceRoot, pluginRoot, `dependency source for "${source.raw}"`);
    return inPlaceManifestBoundary(pluginRoot, marketplaceRoot);
  } catch {
    return undefined;
  }
}

/**
 * A git source's root, from the WARM clone cache only. `not-cached`, `escapes`
 * and `missing-subdir` each mean there is no local tree to read, and a probe
 * throw -- a mirror that exists but whose `.git/HEAD` is corrupt or being
 * rewritten -- folds to the same answer rather than failing the cascade.
 */
async function probeGitPluginRoot(
  reader: OwnManifestReader,
  locations: ScopedLocations,
  source: GitBackedSource,
): Promise<ManifestBoundary | undefined> {
  let presence: GitPluginRootResult;
  try {
    presence = await reader.makePresenceProbe(locations)(source);
  } catch {
    return undefined;
  }

  return presence.kind === "materialized" ? copyManifestBoundary(presence.pluginRoot) : undefined;
}

/**
 * The manifest boundary of the plugin root this read may open, WITHOUT a
 * network call (D-PL2-17): a path source is read in place from its
 * marketplace tree, and a warm git clone is a copy. The exhaustive switch
 * keeps a future source kind a compile error rather than silently routing it
 * at one of the arms below.
 */
export async function offeredManifestBoundary(
  reader: OwnManifestReader,
  options: {
    readonly marketplaceRoot: string;
    readonly source: ParsedSource;
    readonly locations: ScopedLocations;
  },
): Promise<ManifestBoundary | undefined> {
  const { source } = options;
  switch (source.kind) {
    case "path":
      return derivePathPluginRoot(options.marketplaceRoot, source);
    case "url":
    case "git-subdir":
    case "github":
      return probeGitPluginRoot(reader, options.locations, source);
    case "npm":
    case "hosted":
    case "unknown":
      return undefined;
  }
}

/** A present file must contain a JSON object. Its fields remain untrusted. */
function parseOwnManifest(raw: string): OwnManifestRead {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return UNUSABLE;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return UNUSABLE;
  }

  return { kind: "readable", manifest: parsed as Record<string, unknown> };
}

/**
 * Reads ONE candidate. `undefined` means ABSENT and is the only answer the walk
 * may continue past; every other answer ENDS the walk (D-01-07).
 *
 * Stat precedes the read so a device node or a FIFO planted at a candidate path
 * cannot supply unbounded bytes or block the install. ENOENT and ENOTDIR mean
 * absence, as does a candidate that is not a regular file; every other failure
 * is a present-but-unusable manifest.
 */
async function readManifestCandidate(
  reader: OwnManifestReader,
  absPath: string,
): Promise<OwnManifestRead | undefined> {
  let raw: string;
  try {
    if (!(await reader.isRegularFile(absPath))) {
      return undefined;
    }

    raw = await reader.readTextFile(absPath);
  } catch (err) {
    return isAbsenceError(err) ? undefined : UNUSABLE;
  }

  return parseOwnManifest(raw);
}

/**
 * D-PL2-24 / D-PL2-17: one candidate, located inside `boundary` before it is
 * read. A link whose target leaves the boundary, or that cannot be resolved,
 * is a present-but-unusable manifest and ends the walk (D-01-07); a dangling
 * link is no manifest.
 */
async function readBoundedCandidate(
  reader: OwnManifestReader,
  boundary: ManifestBoundary,
  candidatePath: string,
): Promise<OwnManifestRead | undefined> {
  const location = await locateManifestCandidate(boundary, candidatePath);
  switch (location.kind) {
    case "open":
      return readManifestCandidate(reader, location.path);
    case "absent":
      return undefined;
    case "escapes":
    case "unresolvable":
      return UNUSABLE;
  }
}

/** Walks the shared candidate ordering under the boundary's plugin root (D-PL2-24). */
export async function readBoundedManifest(
  reader: OwnManifestReader,
  boundary: ManifestBoundary,
): Promise<OwnManifestRead> {
  for (const candidate of MANIFEST_CANDIDATES) {
    // eslint-disable-next-line no-await-in-loop -- the first existing manifest candidate decides the read
    const read = await readBoundedCandidate(
      reader,
      boundary,
      path.join(boundary.pluginRoot, candidate),
    );
    if (read !== undefined) {
      return read;
    }
  }

  return ABSENT;
}

/** NFR-10: the installed copy must lie inside its owning clone root. */
export interface InstalledManifestOptions {
  readonly boundary: ManifestBoundary;
  readonly ownerRoot: string | undefined;
}

/**
 * NFR-10 / D-PL2-12: whether the copy root sits under its owning root. An
 * ENOTDIR from the lstat walk admits it, because the read itself answers that
 * as absence (WR-03); a containment refusal and every other fault of the walk
 * do not.
 */
async function copyRootAdmitted(ownerRoot: string, pluginRoot: string): Promise<boolean> {
  try {
    await assertPathInside(ownerRoot, pluginRoot, "installed plugin copy");
    return true;
  } catch (err) {
    return isErrnoException(err) && err.code === "ENOTDIR";
  }
}

export async function readInstalledManifest(
  reader: OwnManifestReader,
  options: InstalledManifestOptions,
): Promise<OwnManifestRead> {
  return options.ownerRoot !== undefined &&
    (await copyRootAdmitted(options.ownerRoot, options.boundary.pluginRoot))
    ? readBoundedManifest(reader, options.boundary)
    : UNUSABLE;
}

/** D-CPL5-05: an absent or unusable manifest in an offered tree still wins over an older copy. */
export async function readShownManifest(
  reader: OwnManifestReader,
  offered: OwnManifestRead | undefined,
  installed: InstalledManifestOptions | undefined,
): Promise<Readonly<Record<string, unknown>> | undefined> {
  const read =
    offered ??
    (installed === undefined ? undefined : await readInstalledManifest(reader, installed));
  return read?.kind === "readable" ? read.manifest : undefined;
}
