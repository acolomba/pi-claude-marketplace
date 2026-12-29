import { locationsFor } from "../../persistence/locations.ts";

import { writeCatalogChanges } from "./catalog-changes.ts";
import { readPassFailureOutcome } from "./read-pass.ts";

import type { Scope } from "../../shared/types.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { ScopeReadResult } from "./types.ts";

/** An unsuccessful config write stops the scope before any uninstall. */
export async function settleCatalogChanges(
  cwd: string,
  scope: Scope,
  readResult: ScopeReadResult,
  outcomes: PerEntryOutcome[],
): Promise<ScopeReadResult> {
  const { plan, catalogChanges } = readResult;
  if (!plan || !catalogChanges) {
    return readResult;
  }

  const failure = await writeCatalogChanges(locationsFor(scope, cwd), catalogChanges);
  if (failure) {
    outcomes.push(readPassFailureOutcome(scope, failure.error, failure.basename));
    return { ...readResult, plan: undefined };
  }

  for (const { marketplace, from, reasons, cause } of plan.keysToChange ?? []) {
    outcomes.push({
      kind: "plugin-key-changed",
      scope,
      marketplace,
      plugin: from,
      reasons,
      ...(cause && { cause }),
    });
  }

  return readResult;
}
