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
