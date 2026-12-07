// orchestrators/reset/legacy/former-workflows.ts
//
// RST-05: removes the workflow envelopes that releases 0.20.0 to 0.21.x saved
// in the former saved directory under the workflow engine's home. The user's
// own workflows share that directory and an envelope carries no marker, so a
// recorded name is the only ownership claim: reset removes `<name>.json` for
// each recorded name and never lists the directory. D-LOC-01: this module
// composes the directory, `<workflow home>/projects/<key>/saved/`, and checks
// each path it joins below it. Only a project scope has one.

import { rm } from "node:fs/promises";
import path from "node:path";

import { assertSafeName } from "../../../domain/name.ts";
import { workflowHomeDir } from "../../../platform/workflow-home.ts";
import { assertPathInside } from "../../../shared/path-safety.ts";

import { workflowProjectKey } from "./workflow-project-key.ts";

import type { ScopedLocations } from "../../../persistence/locations.ts";
import type { RemovalFailure } from "../sweep-removals.ts";

/**
 * The project's former saved directory. `<key>` is the engine's key for the
 * project directory, the parent of the scope root `<cwd>/.pi`.
 */
function formerWorkflowsSavedDir(engineHomeDir: string, locations: ScopedLocations): string {
  const projectDirectory = path.dirname(locations.scopeRoot);
  return path.join(engineHomeDir, "projects", workflowProjectKey(projectDirectory), "saved");
}

/**
 * `<savedDir>/<generatedName>.json`, after `assertSafeName` and an
 * `assertPathInside` walk from the engine's home (NFR-10).
 */
async function formerWorkflowArtifactPath(
  engineHomeDir: string,
  savedDir: string,
  generatedName: string,
): Promise<string> {
  assertSafeName(generatedName, `formerWorkflowArtifactPath workflow name "${generatedName}"`);
  const candidate = path.join(savedDir, `${generatedName}.json`);
  await assertPathInside(engineHomeDir, candidate, `formerWorkflowArtifactPath(${generatedName})`);
  return candidate;
}

/**
 * Removes each named envelope from the former saved directory of a project
 * scope, in order, and stops at the first name it cannot remove (D-NBC-05). A
 * user scope has no former directory, so it removes nothing. NFR-10: an unsafe
 * name or a symbolic link fails the path call, and `rm` without `recursive`
 * refuses a directory.
 */
export async function removeFormerWorkflows(
  locations: ScopedLocations,
  names: readonly string[],
): Promise<RemovalFailure | undefined> {
  if (locations.scope === "user") {
    return undefined;
  }

  const engineHomeDir = workflowHomeDir();
  const savedDir = formerWorkflowsSavedDir(engineHomeDir, locations);
  for (const name of names) {
    try {
      // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
      const target = await formerWorkflowArtifactPath(engineHomeDir, savedDir, name);
      // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
      await rm(target, { force: true });
    } catch (error: unknown) {
      return { basename: name, error };
    }
  }

  return undefined;
}
