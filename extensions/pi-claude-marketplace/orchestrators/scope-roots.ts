/**
 * The scope-roots probe (D-SI-01, ISO-01, ISO-03).
 *
 * The edge reaches the relation of the two scope roots through this module,
 * because BLOCK C keeps the edge out of `persistence/`. The probe reads only,
 * and it notes in the debug log why a relation could not be told.
 */

import { scopeRootsRelation } from "../persistence/scope-roots.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { ScopeRootsRelation } from "../persistence/scope-roots.ts";

export type { ScopeRootsRelation } from "../persistence/scope-roots.ts";

/** The relation of the user scope root and the project scope root of `cwd`. */
export async function scopeRootsProbe(
  cwd: string,
  relate: typeof scopeRootsRelation = scopeRootsRelation,
): Promise<ScopeRootsRelation> {
  const relation = await relate(cwd);
  if (relation.kind === "uncertain") {
    hookDebugLog(`scope roots uncertain: ${relation.reason}`, "state");
  }

  return relation;
}

/**
 * ISO-04 / D-SI-01: whether the two scope roots of `cwd` are distinct. The
 * writers that run with no command (the agent grants step, the factory's
 * option hold-back, and the background pass) return before any write unless
 * they are. An uncertain relation counts as not distinct.
 */
export async function scopeRootsDistinct(
  cwd: string,
  relate: typeof scopeRootsRelation = scopeRootsRelation,
): Promise<boolean> {
  return (await scopeRootsProbe(cwd, relate)).kind === "distinct";
}

/**
 * ISO-04 / D-LOC-01: whether a reader takes the project scope of `cwd`: only
 * while Pi trusts the project and the two scope roots are distinct, since the
 * user scope already reads a shared store. An untrusted project computes no
 * relation.
 */
export async function projectScopeLoads(
  cwd: string,
  projectTrusted: boolean,
  relate: typeof scopeRootsRelation = scopeRootsRelation,
): Promise<boolean> {
  return projectTrusted && (await scopeRootsDistinct(cwd, relate));
}
