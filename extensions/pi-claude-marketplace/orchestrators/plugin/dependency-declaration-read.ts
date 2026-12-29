// orchestrators/plugin/dependency-declaration-read.ts
//
// One question, one answer: what dependencies does this plugin declare?
//
// D-01-32 fixes the read ORDER. The plugin's OWN manifest outranks the
// marketplace entry wherever that manifest is readable without a network call;
// the entry is the fallback, not the other way round. A readable manifest is
// AUTHORITATIVE even where it declares nothing -- an absent `dependencies` key
// means the plugin declares no dependencies, and the entry's list does not
// reappear behind it.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { valid } from "semver";

import {
  parseDeclaredDependencies,
  parseOptionalDependencies,
  type DeclaredDependency,
} from "../../domain/dependencies.ts";
import { toClosureLookupResult } from "../../domain/dependency-closure.ts";
import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
  sourceManifestBoundary,
} from "../../domain/manifest-containment.ts";
import { manifestNameRefusal } from "../../domain/name.ts";
import { parseEntrySource } from "../../domain/source.ts";

import { makePresenceProbe } from "./git-source-probe.ts";
import {
  offeredManifestBoundary,
  readBoundedManifest,
  readInstalledManifest,
  type InstalledManifestOptions,
  type OwnManifestReader,
} from "./own-manifest-read.ts";

import type { DeclarationLookupResult } from "../../domain/dependency-closure.ts";
import type { ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";

export type DependencyDeclarationReader = OwnManifestReader;

/** Inputs of one declaration read. */
export interface DependencyDeclarationReadOptions {
  /** The root of the marketplace clone whose manifest declares this plugin. */
  readonly marketplaceRoot: string;
  /**
   * The already-loaded marketplace entry. Its `source` decides which directory
   * is opened, and its `dependencies` value is the fallback answer.
   */
  readonly entry: ManifestPluginEntry;
  /**
   * The TARGET scope's locations -- the scope every cascade member installs
   * into (D-03-05), and therefore the scope whose clone cache is probed.
   */
  readonly locations: ScopedLocations;
  /** Filesystem seam; production omits it and reads real disk. */
  readonly reader?: DependencyDeclarationReader;
  /**
   * D-05-07: the dependents index sets this so a present-but-unusable own
   * manifest is answered as the `unusable` arm instead of by the entry. The
   * install cascade omits it and keeps the D-01-07 entry fallback.
   */
  readonly refuseUnusableOwnManifest?: true;
}

/**
 * D-05-07 / REC-05: the `unusable` arm a refused own manifest answers. The
 * `ownManifest` discriminant tells it from a declaration the parser rejected,
 * so a caller can name the fault without reading `detail`.
 */
export interface OwnManifestRefusal {
  readonly kind: "unusable";
  readonly detail: string;
  readonly ownManifest: true;
}

async function isRegularFile(filePath: string): Promise<boolean> {
  return (await stat(filePath)).isFile();
}

/**
 * Named at module scope rather than written as an inline parameter default, so
 * every call that omits `reader` reads this one frozen object instead of
 * allocating a fresh literal per invocation (typescript:S7737).
 */
const REAL_DEPENDENCY_DECLARATION_READER: DependencyDeclarationReader = Object.freeze({
  isRegularFile,
  readTextFile: (filePath: string) => readFile(filePath, "utf8"),
  makePresenceProbe,
});

// T-05-04: a fixed phrase -- no path, no manifest text, no chained cause.
const OWN_MANIFEST_REFUSAL: OwnManifestRefusal = {
  kind: "unusable",
  detail: "its own manifest is present but cannot be read",
  ownManifest: true,
};

/**
 * What this plugin declares, in the D-01-32 read order, mapped onto the closure
 * walk's catalog-read contract: a successful parse is the found arm, a
 * rejection is the unusable arm carrying the parser's reason.
 *
 * RESV-01 / RESV-02: this is the cascade's catalog read, so a dependency
 * declared ONLY in a plugin's own bare manifest reaches the closure exactly
 * like one declared in the marketplace entry.
 *
 * D-05-07: under `refuseUnusableOwnManifest`, a present-but-unusable own
 * manifest is the unusable arm with a fixed detail, and the entry never
 * answers for it.
 *
 * D-PL2-24 / D-PL2-17: a manifest link that leaves the plugin's boundary, or
 * cannot be resolved, is such a present-but-unusable manifest. The boundary is
 * the plugin and marketplace directories for a path source, and the plugin
 * directory for a warm git clone.
 */
export async function readDependencyDeclaration(
  options: DependencyDeclarationReadOptions,
): Promise<DeclarationLookupResult | OwnManifestRefusal> {
  const reader = options.reader ?? REAL_DEPENDENCY_DECLARATION_READER;
  const boundary = await offeredManifestBoundary(reader, {
    marketplaceRoot: options.marketplaceRoot,
    source: parseEntrySource(options.entry.source),
    locations: options.locations,
  });
  const own = boundary === undefined ? undefined : await readBoundedManifest(reader, boundary);
  if (own?.kind === "unusable" && options.refuseUnusableOwnManifest !== undefined) {
    return OWN_MANIFEST_REFUSAL;
  }

  // A readable manifest wins outright, INCLUDING when its `dependencies` key is
  // absent: that means the plugin declares nothing, not that the entry's list
  // should reappear behind it.
  const declared =
    own?.kind === "readable" ? own.manifest.dependencies : options.entry.dependencies;
  return toClosureLookupResult(parseDeclaredDependencies(declared));
}

/**
 * UPD-DEP-D1: what a version an update resolved declares, read from the tree
 * the update lands -- a release tag's copy when a range chose one -- in the
 * D-01-32 order: the tree's own manifest, else the marketplace entry. The
 * catalog read reads the marketplace's head, which can be another version.
 *
 * D-PL2-24 / D-PL2-17: the manifest is read inside the boundary the candidate
 * tree was resolved with: a copy for a git candidate or a tag-pinned one, else
 * in place with its marketplace root. A link that leaves it, or cannot be
 * resolved, is a present-but-unusable manifest, so the entry answers
 * (D-01-07). The update's resolver has already refused such a tree; this read
 * is defence in depth.
 */
export async function readCandidateDeclaration(options: {
  /** The resolved candidate's plugin root. */
  readonly pluginRoot: string;
  readonly entry: ManifestPluginEntry;
  /**
   * The marketplace record the candidate is offered by, which bounds a `path`
   * tree read in place; a candidate with none is read as a copy.
   */
  readonly marketplace: { readonly marketplaceRoot: string } | undefined;
  /** The release tag a range pinned the candidate to, which makes a `path` tree a copy. */
  readonly pin: string | undefined;
  /** Filesystem seam; production omits it and reads real disk. */
  readonly reader?: DependencyDeclarationReader;
}): Promise<DeclarationLookupResult> {
  const reader = options.reader ?? REAL_DEPENDENCY_DECLARATION_READER;
  const boundary =
    options.marketplace === undefined
      ? copyManifestBoundary(options.pluginRoot)
      : sourceManifestBoundary(
          options.entry.source,
          options.pluginRoot,
          options.marketplace.marketplaceRoot,
          options.pin,
        );
  const own = await readBoundedManifest(reader, boundary);
  const declared = own.kind === "readable" ? own.manifest.dependencies : options.entry.dependencies;
  return toClosureLookupResult(parseDeclaredDependencies(declared));
}

/**
 * Whether `target` lies lexically below `root`: the relative path is neither
 * empty nor a climb out. Clone GC keys live clones by the same test.
 */
export function liesUnder(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep);
}

/**
 * NFR-10 / D-PL2-17: how to read a record's installed copy. A per-commit clone
 * under `plugin-clones/` -- every git source, and a tag-pinned path-source
 * dependency -- is a copy bounded by its plugin directory, as Claude Code
 * bounds a cached copy. Every other copy runs the marketplace clone's files in
 * place, bounded by its plugin and marketplace directories.
 *
 * D-PL2-23 (amends D-PL2-12): each record has one owning root, the clone root
 * its copy must sit in. `plugin-clones/` owns a record only when it has
 * `resolvedSha` and its `resolvedSource` lies under `plugin-clones/`; every
 * other record owns its marketplace clone. Records carry no source kind, so
 * where the copy lies is the evidence. A path record that an older version
 * left with a stale `resolvedSha` keeps its files in its marketplace clone,
 * the root NFR-10 names for path sources, and is read there. A copy under
 * neither root still fails closed when it is read (D-PL2-12).
 */
export function installedCopyReadOptions(
  record: { readonly resolvedSource: string; readonly resolvedSha?: string },
  roots: { readonly marketplaceRoot: string; readonly pluginClonesDir: string },
): Pick<InstalledCopyDeclarationReadOptions, "boundary" | "ownerRoot"> {
  return record.resolvedSha !== undefined && liesUnder(roots.pluginClonesDir, record.resolvedSource)
    ? { boundary: copyManifestBoundary(record.resolvedSource), ownerRoot: roots.pluginClonesDir }
    : {
        boundary: inPlaceManifestBoundary(record.resolvedSource, roots.marketplaceRoot),
        ownerRoot: roots.marketplaceRoot,
      };
}

/** Inputs of one read of an installed copy. */
export interface InstalledCopyDeclarationReadOptions extends InstalledManifestOptions {
  /** Filesystem seam; production omits it and reads real disk. */
  readonly reader?: DependencyDeclarationReader;
}

/** No installed copy this read may open, or no manifest in it. */
export interface InstalledCopyAbsent {
  readonly kind: "absent";
}

function installedManifest(options: InstalledCopyDeclarationReadOptions) {
  return readInstalledManifest(options.reader ?? REAL_DEPENDENCY_DECLARATION_READER, options);
}

/** The installed copy's usable manifest name, if it has one. */
export async function readInstalledCopyName(
  options: InstalledCopyDeclarationReadOptions,
): Promise<string | undefined> {
  const own = await installedManifest(options);
  return own.kind === "readable" &&
    typeof own.manifest.name === "string" &&
    manifestNameRefusal(own.manifest.name) === undefined
    ? own.manifest.name
    : undefined;
}

/**
 * DLS-01 / DLS-D1: what an installed plugin declares, read from the copy on
 * disk -- the version actually installed. Pi keeps a plugin its marketplace no
 * longer lists running, so it keeps the dependencies it runs with. There is no
 * entry to fall back on: a copy with no manifest, or a missing copy, answers
 * `absent`, and the caller decides what that means.
 *
 * D-PL2-17: each manifest candidate is read inside the record's boundary from
 * `installedCopyReadOptions`, which is Claude Code's boundary, not the owning
 * root. A link that resolves inside it is read at its target; a dangling link
 * is no manifest. A link that leaves it or cannot be resolved, a
 * present-but-unusable manifest, a copy whose containment check cannot inspect
 * a path segment, and a recorded root outside the owning root (D-PL2-12) all
 * answer the same refusal `refuseUnusableOwnManifest` gives.
 */
export async function readInstalledCopyDeclaration(
  options: InstalledCopyDeclarationReadOptions,
): Promise<DeclarationLookupResult | OwnManifestRefusal | InstalledCopyAbsent> {
  return projectInstalledCopy(options, (manifest) =>
    toClosureLookupResult(parseDeclaredDependencies(manifest.dependencies)),
  );
}

async function projectInstalledCopy<T>(
  options: InstalledCopyDeclarationReadOptions,
  project: (manifest: Readonly<Record<string, unknown>>) => T,
): Promise<T | OwnManifestRefusal | InstalledCopyAbsent> {
  const own = await installedManifest(options);
  switch (own.kind) {
    case "absent":
      return { kind: "absent" };
    case "unusable":
      return OWN_MANIFEST_REFUSAL;
    case "readable":
      return project(own.manifest);
  }
}

/** What an installed copy lists as optional, or why that is not known. */
export type InstalledCopyOptionalRead =
  | { readonly kind: "found"; readonly dependencies: readonly DeclaredDependency[] }
  | OwnManifestRefusal
  | InstalledCopyAbsent;

/**
 * D-CPL5-07: the plugins an installed plugin lists as optional, read from the
 * same copy, inside the same boundary, as `readInstalledCopyDeclaration`.
 * Claude Code reads the field from `plugin.json` only, so no marketplace entry
 * answers for a copy that has none.
 */
export async function readInstalledCopyOptional(
  options: InstalledCopyDeclarationReadOptions,
  marketplace: string,
): Promise<InstalledCopyOptionalRead> {
  return projectInstalledCopy(options, (manifest) => ({
    kind: "found",
    dependencies: parseOptionalDependencies(manifest, marketplace),
  }));
}

/** Reads only the tagged copy's own declaration inside its plugin directory. */
export async function readReleaseDeclaration(
  pluginRoot: string,
  tagVersion: string,
  reader: DependencyDeclarationReader = REAL_DEPENDENCY_DECLARATION_READER,
): Promise<DeclarationLookupResult | undefined> {
  const own = await readBoundedManifest(reader, copyManifestBoundary(pluginRoot));
  if (own.kind !== "readable") {
    return undefined;
  }

  const { version, dependencies } = own.manifest;
  if (version !== undefined && (typeof version !== "string" || valid(version) !== tagVersion)) {
    return undefined;
  }

  const declared = toClosureLookupResult(parseDeclaredDependencies(dependencies));
  return declared.kind === "found" ? declared : undefined;
}
