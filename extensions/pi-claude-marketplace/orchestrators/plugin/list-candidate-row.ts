import { rowClaimsInstallDisabled } from "../../domain/unsupported-components.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";

import { rowTextsOf } from "./candidate-facts.ts";
import { classifyManifestEntry } from "./plugin-state-classifier.ts";

import type { ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type { PluginFact } from "../../shared/completion-cache.ts";
import type { ContentReason } from "../../shared/notification-types.ts";
import type {
  PluginAvailableMessage,
  PluginPartiallyAvailableMessage,
  PluginRemoteMessage,
  PluginUnavailableMessage,
} from "../../shared/notification-types.ts";

/** The resolver-state bucket consumed by plugin-list filtering. */
export type FilterBucket =
  "installed-inventory" | "available" | "partially-available" | "unavailable" | "remote";

/** The exact row and filter bucket produced for one not-installed candidate. */
export interface CandidateRow {
  readonly message:
    | PluginRemoteMessage
    | PluginAvailableMessage
    | PluginPartiallyAvailableMessage
    | PluginUnavailableMessage;
  readonly bucket: FilterBucket;
}

interface CandidateRowFields {
  readonly name: string;
  readonly version?: string;
  readonly displayName?: string;
  readonly description?: string;
}

function candidateRowFields(
  manifestEntry: ManifestPluginEntry,
  fact: PluginFact,
): CandidateRowFields {
  const version =
    fact.kind === "resolved" ? (fact.version ?? manifestEntry.version) : manifestEntry.version;
  return {
    name: manifestEntry.name,
    ...(version !== undefined && { version }),
    ...rowTextsOf(manifestEntry, fact),
  };
}

function installsDisabledField(claimsInstallDisabled: boolean): {
  readonly reasons?: readonly ContentReason[];
} {
  return claimsInstallDisabled ? { reasons: ["installs disabled"] } : {};
}

function partialCandidateReasons(
  unsupported: Parameters<typeof narrowUnsupportedKinds>[0],
  claimsInstallDisabled: boolean,
): ContentReason[] {
  return [
    ...narrowUnsupportedKinds(unsupported),
    ...(claimsInstallDisabled ? (["installs disabled"] as const) : []),
  ];
}

function resolvedCandidateRow(
  fields: CandidateRowFields,
  resolved: Extract<PluginFact, { kind: "resolved" }>,
  claimsInstallDisabled: boolean,
): CandidateRow {
  const bucket = classifyManifestEntry(resolved);

  switch (resolved.state) {
    case "installable":
      return {
        message: {
          status: "available",
          ...fields,
          ...installsDisabledField(claimsInstallDisabled),
        },
        bucket,
      };
    case "partially-available":
      return {
        message: {
          status: "partially-available",
          ...fields,
          reasons: partialCandidateReasons(resolved.unsupported, claimsInstallDisabled),
        },
        bucket,
      };
    case "unavailable":
      return {
        message: {
          status: "unavailable",
          ...fields,
          reasons: resolved.reasons,
        },
        bucket,
      };
  }
}

/**
 * Composes one not-installed list row from the entry's fact alone, with no file
 * read. The fact already holds the view of the active MCP implementation
 * (MREC-03, D-P3-03), so the row and its `--partial` bucket follow it. A cold,
 * an available, and a partially available row say when an install would be
 * disabled; an unavailable row does not.
 */
export function availableRowMessage(
  manifestEntry: ManifestPluginEntry,
  fact: PluginFact,
  declaredEnabled: boolean | undefined,
): CandidateRow {
  const claimsInstallDisabled = rowClaimsInstallDisabled(manifestEntry, declaredEnabled);

  switch (fact.kind) {
    case "cold":
      return {
        message: {
          status: "remote",
          ...candidateRowFields(manifestEntry, fact),
          ...installsDisabledField(claimsInstallDisabled),
        },
        bucket: "remote",
      };
    case "failed":
      return {
        message: {
          status: "unavailable",
          ...candidateRowFields(manifestEntry, fact),
          reasons: [fact.reason],
        },
        bucket: "unavailable",
      };
    case "resolved":
      return resolvedCandidateRow(
        candidateRowFields(manifestEntry, fact),
        fact,
        claimsInstallDisabled,
      );
  }
}
