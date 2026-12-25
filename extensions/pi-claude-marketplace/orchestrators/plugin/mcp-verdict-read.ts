// orchestrators/plugin/mcp-verdict-read.ts
//
// D-P3-04: the one read of a plugin record's MCP verdict for the active MCP
// implementation. It joins the record's stored servers, read through
// `recordedMcpServers`, with `effectiveMcpCompatibility`. When the servers
// cannot be read, because the record's plugin root is outside its sources,
// they leave the stored verdict as it is (UF-1). The record's MCP tool hooks
// count in the verdict and in the dependency in both cases (D-RG14-04).
//
// The read writes no file and no state, and it reaches no network (NFR-5):
// it reads only the record. This module stays outside BLOCK F's
// NETWORK_SEAMS.

import { effectiveMcpCompatibility } from "../../domain/mcp-implementation.ts";
import {
  recordedServersSourceFor,
  recordedMcpServers,
  type RecordedServersSource,
} from "../mcp/recorded-servers.ts";

import { degradeBaselineOf, recordMcpDependency } from "./mcp-verdict.ts";

import type {
  ActiveMcpImplementation,
  EffectiveMcpCompatibility,
  RecordedMcpServers,
} from "../../domain/mcp-implementation.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { McpDependency } from "../../shared/concerns/soft-dep.ts";
import type { RecordDegradeBaselineReader } from "./mcp-verdict.ts";

/**
 * D-P3-04: the MCP verdict of `source`'s record for the active
 * implementation, read offline from the record's stored servers. The
 * record's plugin root must lie inside a clone root of the source's scope
 * (UF-1). The result also carries the servers the verdict was read from.
 */
export async function readRecordMcpVerdict(
  source: RecordedServersSource,
  active: ActiveMcpImplementation,
): Promise<{
  readonly effective: EffectiveMcpCompatibility;
  readonly recorded: RecordedMcpServers;
}> {
  const recorded = await recordedMcpServers(source);
  return { effective: effectiveMcpCompatibility(source.record, recorded, active), recorded };
}

/**
 * D-P3-13: the degrade baseline reader for `active`, which reads a record's
 * MCP verdict as `readRecordMcpVerdict` does. `locations` are those of the
 * scope whose state file holds the records it reads (UF-1). The source is
 * built from the marketplace record and plugin name the port receives.
 */
export function recordDegradeBaselineReader(
  active: ActiveMcpImplementation,
  locations: ScopedLocations,
): RecordDegradeBaselineReader {
  return async (marketplace, plugin) => {
    const source = recordedServersSourceFor(locations, marketplace, plugin);
    const { effective, recorded } = await readRecordMcpVerdict(source, active);
    return degradeBaselineOf(source.record, effective, recorded);
  };
}

/**
 * D-P3-10 / D-MB-07: the MCP dependency of `source`'s record, read offline
 * from its recorded servers with the same UF-1 check as
 * `readRecordMcpVerdict`, and from its MCP tool hooks (D-RG14-04). An
 * unreadable read keeps the stored adapter reading (P3-DC-24).
 */
export async function readRecordMcpDependency(
  source: RecordedServersSource,
): Promise<McpDependency | false> {
  return recordMcpDependency(await recordedMcpServers(source), source.record);
}
