// orchestrators/agent-models/installed-models.ts
//
// D-CPL4-09: the `model` values of the installed agents, from the index of
// each scope. It is a file of its own, because a child without this extension
// compiles the router, and the router needs none of this.

import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { SCOPES } from "../../shared/types.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import type { Scope } from "../../shared/types.ts";

/** Reads the values of one scope. An index that cannot be read gives none and one debug line. */
async function scopeModelValues(scope: Scope, cwd: string): Promise<readonly string[]> {
  try {
    const { agents } = await loadAgentsIndex(locationsFor(scope, cwd));
    return agents.flatMap(({ originalModel }) => originalModel ?? []);
  } catch (error: unknown) {
    hookDebugLog(
      `the models of the ${scope} agents cannot be read: ${errorMessage(error)}`,
      "models",
    );
    return [];
  }
}

/**
 * The `model` values that the installed agents hold. The agents of the project
 * scope count only while Pi trusts the project and the two scope roots are
 * distinct (D-LOC-01, D-SI-01).
 */
export async function installedModelValues(
  cwd: string,
  projectTrusted: boolean,
): Promise<readonly string[]> {
  const loadsProject = await projectScopeLoads(cwd, projectTrusted);
  const scopes = SCOPES.filter((scope) => scope === "user" || loadsProject);
  const values = await Promise.all(scopes.map(async (scope) => scopeModelValues(scope, cwd)));
  return values.flat();
}
