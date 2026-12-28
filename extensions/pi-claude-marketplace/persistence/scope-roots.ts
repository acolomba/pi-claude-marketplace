// persistence/scope-roots.ts
//
// D-SI-01, ISO-01: whether the user scope root (Pi's agent folder) and the
// project scope root (this project's `.pi` folder) are one folder. Each scope
// keeps one record store per root, so when both roots are one folder a
// project command would change the user's installations and the reverse.
//
// The check is asynchronous and reads only, so it stays out of the synchronous
// `locationsFor`, which has hundreds of callers. A caller computes it once per
// command, from the command's own working folder, and never keeps it.

import path from "node:path";

import { directoryIdentity, directoryRelation } from "../platform/directory-identity.ts";

import { locationsFor } from "./locations.ts";

import type { DirectoryIdentity, DirectoryRelation } from "../platform/directory-identity.ts";
import type { Scope } from "../shared/types.ts";
import type { ScopedLocations } from "./locations.ts";

/** How the two scope roots relate. */
export type ScopeRootsRelation = DirectoryRelation;

/**
 * Compares the user scope root with the project scope root of `cwd`. Never
 * throws: a failure of either identity is `uncertain`.
 *
 * Pi takes a relative `PI_CODING_AGENT_DIR` as spelled, and every file call
 * resolves it against the process's working folder, so each root is resolved
 * against that folder before it is identified (D-SI-01, ISO-06).
 */
export async function scopeRootsRelation(
  cwd: string,
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<ScopeRootsRelation> {
  return directoryRelation(
    () => ({
      user: path.resolve(locationsFor("user", cwd).scopeRoot),
      project: path.resolve(locationsFor("project", cwd).scopeRoot),
    }),
    { user: "user scope root", project: "project scope root" },
    identify,
  );
}

/**
 * D-SI-01: the locations that a marketplace record of the store at `locations`
 * was written with, or `undefined` when the record does not belong there.
 *
 * A record belongs to the store whose scope it names. While the two scope roots
 * are one folder, the store is read once, as the user scope, and it can hold
 * records that a project command wrote before. Such a record belongs to it too,
 * and its paths are spelled with the project's `.pi` folder. A relation that
 * cannot be told admits no such record, because the store can then be a copy or
 * another project's.
 */
export async function recordLocations(
  locations: ScopedLocations,
  recordScope: Scope,
  relate: (cwd: string) => Promise<ScopeRootsRelation> = scopeRootsRelation,
): Promise<ScopedLocations | undefined> {
  if (recordScope === locations.scope) {
    return locations;
  }

  return locations.scope === "user" && (await relate(locations.cwd)).kind === "shared"
    ? locationsFor(recordScope, locations.cwd)
    : undefined;
}
