import { isDeepStrictEqual } from "node:util";

import { parsePluginSource } from "../../domain/source.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { writeMarketplaceHeaders } from "../../persistence/secrets-io.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";

import type { ScopedClaudeImportPlan } from "./types.ts";

/** Replaces literal headers with a marker before planning any config or state write. */
export function prepareImportHeaders(
  plan: ScopedClaudeImportPlan,
  cwd: string,
): { safe: ScopedClaudeImportPlan; save: () => Promise<void> } {
  const byUrl = new Map<string, Record<string, string>>();
  const marketplacesToEnsure = plan.marketplacesToEnsure.map((entry) => {
    if (!entry.options?.headers) {
      return entry;
    }

    const source = parsePluginSource(entry.source);
    if (source.kind !== "hosted") {
      throw new Error("Marketplace headers require an HTTPS catalog");
    }

    const { headers, ...rest } = entry.options;
    if (byUrl.has(source.url) && !isDeepStrictEqual(byUrl.get(source.url), headers)) {
      throw new Error("Conflicting headers for the same marketplace URL");
    }

    byUrl.set(source.url, headers);
    return { ...entry, options: { ...rest, useStoredHeaders: true } };
  });
  async function save(): Promise<void> {
    if (byUrl.size > 0) {
      await withLockedStateTransaction(locationsFor("user", cwd), async () =>
        writeMarketplaceHeaders(locationsFor(plan.scope, cwd), byUrl),
      );
    }
  }

  return { safe: { ...plan, marketplacesToEnsure }, save };
}
