import {
  engineMisfit,
  engineRangeError,
  localFolderEngineNote,
} from "../../domain/engine-range.ts";
import { sourceManifestBoundary } from "../../domain/manifest-containment.ts";
import { parseEntrySource, parsePluginSource } from "../../domain/source.ts";

import { resolveDeclaredPluginVersion } from "./shared.ts";

import type { PluginEntry } from "../../domain/components/plugin.ts";
import type { MaterializablePlugin, ResolveContext } from "../../domain/resolver-types.ts";
import type { EngineRangeError } from "../../shared/errors.ts";

/** Identifies the copy and the boundary for reading its version. */
export interface EngineCandidate {
  readonly entry: PluginEntry;
  readonly resolved: Pick<MaterializablePlugin, "manifestEngines" | "pluginRoot">;
  readonly marketplace: Pick<ResolveContext, "marketplaceRoot" | "marketplaceSource">;
  readonly sourcePin?: string | undefined;
  readonly releaseVersion?: string | undefined;
}

/** Distinguishes an install refusal from a note for a local folder. */
export type EngineAnswer =
  | { readonly kind: "refused"; readonly error: EngineRangeError }
  | { readonly kind: "noted"; readonly note: string };

/** D-CPL5-06: checks the copy before installation and reads its version only for a mismatch. */
export async function judgeEngines(candidate: EngineCandidate): Promise<EngineAnswer | undefined> {
  const { entry, resolved, marketplace } = candidate;
  const misfit = engineMisfit(resolved.manifestEngines, entry.engines);
  if (misfit === undefined) {
    return undefined;
  }

  const version =
    candidate.releaseVersion ??
    (await resolveDeclaredPluginVersion(
      entry,
      sourceManifestBoundary(
        entry.source,
        resolved.pluginRoot,
        marketplace.marketplaceRoot,
        candidate.sourcePin,
      ),
    ));
  const localFolder =
    parseEntrySource(entry.source).kind === "path" &&
    parsePluginSource(marketplace.marketplaceSource).kind === "path";
  return localFolder
    ? { kind: "noted", note: localFolderEngineNote(entry.name, version, misfit) }
    : { kind: "refused", error: engineRangeError(entry.name, version, misfit) };
}
