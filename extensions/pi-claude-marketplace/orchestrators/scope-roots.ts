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
