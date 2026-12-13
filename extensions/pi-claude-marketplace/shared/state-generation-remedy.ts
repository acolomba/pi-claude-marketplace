/**
 * shared/state-generation-remedy.ts -- the remedy for a `state.json` of
 * another generation.
 *
 * GEN-02, GEN-03, D-NBC-05: the load warning, the command refusal, the LLM
 * tools, and `StateGenerationError` all name the same way out. Reset's reader
 * rebuilds a scope that an earlier release wrote, and refuses a newer or
 * unknown generation, so for those the remedy first moves `state.json` aside.
 * Reset's reader asks `isEarlierReleaseGeneration` too, so the remedy cannot
 * name a reset that refuses. The remedy names `--keep-data`, so a user who
 * follows it keeps every plugin's data (D-NBC-02).
 *
 * Leaf module: it imports nothing but a type, because `shared/errors.ts`
 * imports it.
 */

import type { Scope } from "./types.ts";

// The generations earlier releases wrote, as the state reader renders them:
// `none` for the earliest files, which have no `schemaVersion`, then 1 to 3.
const EARLIER_RELEASE_GENERATIONS: ReadonlySet<string> = new Set(["none", "1", "2", "3"]);

/** Whether `found` is a generation that an earlier release wrote. */
export function isEarlierReleaseGeneration(found: string): boolean {
  return EARLIER_RELEASE_GENERATIONS.has(found);
}

/**
 * The remedy for a `state.json` of generation `found`. With no `scope`, it
 * names a reset with no `--scope`, which runs on every scope of another
 * generation (D-NBC-01). Only the file name `state.json` is shown,
 * as reset's own refusal shows it, so the text holds no absolute path.
 */
export function stateGenerationRemedy(found: string, scope?: Scope): string {
  const reset =
    scope === undefined
      ? "/claude:plugin reset --keep-data"
      : `/claude:plugin reset --scope ${scope} --keep-data`;
  return isEarlierReleaseGeneration(found)
    ? `Run ${reset} to rebuild it.`
    : `A newer or unknown release wrote it: move state.json aside, then run ${reset} to rebuild it.`;
}
