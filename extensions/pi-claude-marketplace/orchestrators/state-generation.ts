/**
 * The generation probe (GEN-02, GEN-03).
 *
 * A scope whose `state.json` names a generation this build does not read is of
 * another generation. The probe reads each asked scope through `loadState`,
 * with no migration write, and reports the scopes whose read raises
 * `StateGenerationError`. Every other failure is the caller's own read to
 * report, so the probe ignores it. The probe writes nothing (NFR-2).
 */

import { locationsFor } from "../persistence/locations.ts";
import { loadState } from "../persistence/state-io.ts";
import { StateGenerationError } from "../shared/errors.ts";

import type { Scope } from "../shared/types.ts";

/** A scope of another generation and the generation its `state.json` names. */
export interface OtherGeneration {
  readonly scope: Scope;
  readonly found: string;
}

export interface OtherGenerationOptions {
  /** The scopes to read, in order; project first, then user, by default. */
  readonly scopes?: readonly Scope[];
  /** The read the probe runs per scope: `loadState`'s contract. */
  readonly read?: (
    extensionRoot: string,
    options: { readonly persistMigration: false },
  ) => Promise<unknown>;
}

/** GEN-02 / GEN-03: the asked scopes whose `state.json` is of another generation. */
export async function otherGenerationScopes(
  cwd: string,
  options: OtherGenerationOptions = {},
): Promise<readonly OtherGeneration[]> {
  const { scopes = ["project", "user"], read = loadState } = options;
  const others: OtherGeneration[] = [];
  for (const scope of scopes) {
    try {
      // eslint-disable-next-line no-await-in-loop -- project first, so the warnings and refusals that list these scopes read in a fixed order
      await read(locationsFor(scope, cwd).extensionRoot, { persistMigration: false });
    } catch (error: unknown) {
      if (error instanceof StateGenerationError) {
        others.push({ scope, found: error.found });
      }
    }
  }

  return others;
}
