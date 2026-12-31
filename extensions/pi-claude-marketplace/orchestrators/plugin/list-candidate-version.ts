// orchestrators/plugin/list-candidate-version.ts
//
// The one version rule (VER-01, VER-02) for a manifest entry, resolved
// offline (NFR-5) through the fs-only presence probe, and shared by the
// not-installed and the installed list rows so both read one derivation.

import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
} from "../../domain/manifest-containment.ts";
import { entryDefect, resolveStrict } from "../../domain/plugin-resolver.ts";
import { parseEntrySource, parseSnapshotSource } from "../../domain/source.ts";
import { declaredVersionWithPin, shaVersion } from "../../domain/version.ts";

import { makePresenceProbe } from "./git-source-probe.ts";
import { resolveDeclaredPluginVersion } from "./shared.ts";

import type { ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type { ResolveContext, ResolvedPlugin } from "../../domain/resolver-types.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";

/**
 * A snapshot entry or a git source without a mirror is cold. Other entries
 * report the resolver verdict and, when the tree is materialized, the
 * version an install of it would record.
 */
export type ListCandidate =
  | { readonly kind: "cold" }
  | {
      readonly kind: "resolved";
      readonly resolved: ResolvedPlugin;
      /** VER-01 / VER-02: the declared version of the tree, which replaces the entry's. */
      readonly version?: string;
      /** GIT-01: the commit of a materialized git tree; list rows ignore it. */
      readonly resolvedSha?: string;
    };

type GitPluginSource = Parameters<ReturnType<typeof makePresenceProbe>>[0];

function isGitPluginSource(
  parsedSource: ReturnType<typeof parseEntrySource>,
): parsedSource is GitPluginSource {
  return (
    parsedSource.kind === "url" ||
    parsedSource.kind === "git-subdir" ||
    parsedSource.kind === "github"
  );
}

/** Resolves one manifest entry offline and derives its candidate version. */
export async function resolveListCandidate(
  manifestEntry: ManifestPluginEntry,
  marketplaceContext: Pick<
    ResolveContext,
    "marketplaceRoot" | "marketplaceName" | "marketplaceSource"
  >,
  locations: ScopedLocations,
): Promise<ListCandidate> {
  const snapshot = parseSnapshotSource(manifestEntry);
  if (
    snapshot !== undefined &&
    snapshot.kind !== "invalid" &&
    entryDefect(manifestEntry) === undefined
  ) {
    return { kind: "cold" };
  }

  const parsedSource = parseEntrySource(manifestEntry.source);
  if (!isGitPluginSource(parsedSource)) {
    const resolved = await resolveStrict(manifestEntry, marketplaceContext);
    if (resolved.state === "unavailable") {
      return { kind: "resolved", resolved };
    }

    // VER-02: a path source takes the declared version the same way, read in
    // place within its plugin and marketplace directories (D-PL2-17).
    const version = await resolveDeclaredPluginVersion(
      manifestEntry,
      inPlaceManifestBoundary(resolved.pluginRoot, marketplaceContext.marketplaceRoot),
    );
    return { kind: "resolved", resolved, ...(version !== undefined && { version }) };
  }

  const probe = makePresenceProbe(locations);
  const presence = await probe(parsedSource);
  if (presence.kind === "not-cached") {
    return { kind: "cold" };
  }

  const resolved = await resolveStrict(manifestEntry, {
    ...marketplaceContext,
    resolveGitPluginRoot: probe,
  });
  if (presence.kind !== "materialized") {
    return { kind: "resolved", resolved };
  }

  // VER-01 / GV-01: the version an install of the warm tree records -- the
  // declared version (plugin.json, then the entry), else its commit. The warm
  // tree is a copy, bounded by its plugin directory (D-PL2-17).
  const declared = await resolveDeclaredPluginVersion(
    manifestEntry,
    copyManifestBoundary(presence.pluginRoot),
  );
  const version =
    declared === undefined
      ? shaVersion(presence.resolvedSha, parsedSource)
      : declaredVersionWithPin(declared, parsedSource, marketplaceContext.marketplaceName);
  return { kind: "resolved", resolved, version, resolvedSha: presence.resolvedSha };
}
