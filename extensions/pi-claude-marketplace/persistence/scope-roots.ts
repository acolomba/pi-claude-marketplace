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

import { directoryIdentity, sameDirectory } from "../platform/directory-identity.ts";
import { errorMessage } from "../shared/errors.ts";

import { locationsFor } from "./locations.ts";

import type { DirectoryIdentity } from "../platform/directory-identity.ts";

/**
 * How the two scope roots relate: two folders, one folder, or a relation
 * that cannot be told, with the reason why.
 */
export type ScopeRootsRelation =
  | { readonly kind: "distinct" }
  | { readonly kind: "shared" }
  | { readonly kind: "uncertain"; readonly reason: string };

function relationOf(user: DirectoryIdentity, project: DirectoryIdentity): ScopeRootsRelation {
  if (user.kind === "uncertain") {
    return { kind: "uncertain", reason: `user scope root: ${user.reason}` };
  }

  if (project.kind === "uncertain") {
    return { kind: "uncertain", reason: `project scope root: ${project.reason}` };
  }

  return sameDirectory(user, project) === "same" ? { kind: "shared" } : { kind: "distinct" };
}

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
  try {
    const [user, project] = await Promise.all([
      identify(path.resolve(locationsFor("user", cwd).scopeRoot)),
      identify(path.resolve(locationsFor("project", cwd).scopeRoot)),
    ]);
    return relationOf(user, project);
  } catch (error: unknown) {
    return { kind: "uncertain", reason: errorMessage(error) };
  }
}
