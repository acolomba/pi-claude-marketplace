// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)
// orchestrators/reset/legacy/former-workflows.ts
//
// RST-05: removes the workflow envelopes that releases 0.20.0 to 0.21.x saved
// in the former saved directory under the workflow engine's home. The user's
// own workflows share that directory and an envelope carries no marker, so a
// recorded name is the only ownership claim: reset removes `<name>.json` for
// each recorded name and never lists the directory. D-LOC-01:
// `formerWorkflowArtifactPath` composes and checks each path.

import { rm } from "node:fs/promises";

import type { ScopedLocations } from "../../../persistence/locations.ts";
import type { RemovalFailure } from "../sweep-removals.ts";

/**
 * Removes each named envelope from the former saved directory, in order, and
 * stops at the first name it cannot remove (D-NBC-05). NFR-10: an unsafe name
 * or a symbolic link fails the path call, and `rm` without `recursive` refuses
 * a directory.
 */
export async function removeFormerWorkflows(
  locations: ScopedLocations,
  names: readonly string[],
): Promise<RemovalFailure | undefined> {
  for (const name of names) {
    try {
      // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
      const target = await locations.formerWorkflowArtifactPath(name);
      if (target !== undefined) {
        // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
        await rm(target, { force: true });
      }
    } catch (error: unknown) {
      return { basename: name, error };
    }
  }

  return undefined;
}
