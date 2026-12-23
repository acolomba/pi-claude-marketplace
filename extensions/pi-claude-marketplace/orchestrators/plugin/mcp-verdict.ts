// orchestrators/plugin/mcp-verdict.ts
//
// D-P3-06 / D-P3-10: a plugin's MCP dependency, computed from its declared or
// recorded server configs and its MCP tool hooks. R is the servers at least one
// MCP implementation runs, and one more part when the plugin has an MCP tool
// hook. I is the implementations that run every part of R. No dependency exists
// when R is empty.
//
// D-RG14-04: only the adapter runs an MCP tool hook, because an extension
// cannot call a tool of Pi's built-in MCP.
//
// P3-DC-24: a record whose servers cannot be read keeps the stored adapter
// reading: its staged servers, which only the adapter was asked to run. Its MCP
// tool hooks need the adapter too, so either one gives that reading.
//
// Pure: it does no I/O.

import { hasMcpToolHook, profileFor } from "../../domain/mcp-implementation.ts";

import type {
  McpImplementationId,
  McpToolHookFlags,
  RecordedMcpServers,
} from "../../domain/mcp-implementation.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { McpDependency, RunEvery } from "../../shared/concerns/soft-dep.ts";

// The order in which the implementation profiles are asked about a server.
const IMPLEMENTATIONS: readonly McpImplementationId[] = ["adapter", "builtin"];

// The implementations that run an MCP tool hook (D-RG14-04).
const MCP_TOOL_HOOK_RUNS: readonly McpImplementationId[] = ["adapter"];

function implementationsRunning(config: unknown): readonly McpImplementationId[] {
  return IMPLEMENTATIONS.filter((id) => profileFor(id).classify(config).kind === "supported");
}

/**
 * D-P3-10 / D-MB-07: the `runEvery` state of R, from the implementations that
 * run each part of R.
 */
function runEveryOf(runs: readonly (readonly McpImplementationId[])[]): RunEvery {
  const adapterRunsAll = runs.every((ids) => ids.includes("adapter"));
  const builtinRunsAll = runs.every((ids) => ids.includes("builtin"));
  if (adapterRunsAll && builtinRunsAll) {
    return "both";
  }

  if (adapterRunsAll) {
    return "adapter";
  }

  return builtinRunsAll ? "builtin" : "split";
}

/**
 * D-P3-06 / D-RG14-04: the MCP dependency of a plugin's server configs and of
 * its MCP tool hooks. A server both implementations block, or a malformed one,
 * is left out of R; `false` when R is empty. `flags` is required, so that no
 * caller can leave the hooks out unseen.
 */
export function mcpDependencyOf(
  configs: readonly unknown[],
  flags: McpToolHookFlags,
): McpDependency | false {
  const runs = configs.map(implementationsRunning).filter((ids) => ids.length > 0);
  if (hasMcpToolHook(flags)) {
    runs.push(MCP_TOOL_HOOK_RUNS);
  }

  return runs.length === 0 ? false : { kind: "mcp", runEvery: runEveryOf(runs) };
}

/**
 * D-P3-10 / P3-DC-24: the MCP dependency of a record from its recorded
 * servers and its MCP tool hooks. An unreadable read falls back to the stored
 * adapter reading: the adapter alone when the record staged a server or has an
 * MCP tool hook (D-RG14-04), else no dependency.
 */
export function recordMcpDependency(
  recorded: RecordedMcpServers,
  record: Pick<PluginInstallRecord, "resources" | "mcpToolHook" | "skillMcpToolHook">,
): McpDependency | false {
  if (recorded.kind === "unreadable") {
    return record.resources.mcpServers.length > 0 || hasMcpToolHook(record)
      ? { kind: "mcp", runEvery: "adapter" }
      : false;
  }

  return mcpDependencyOf(
    recorded.servers.map((server) => server.config),
    record,
  );
}

/**
 * D-P3-12 / D-P3-13: what a candidate's drops are weighed against: the
 * installed record's effective unsupported kinds under the active
 * implementation, the kinds the record itself stores, which no implementation
 * runs, and whether its MCP servers could be read.
 */
export interface RecordDegradeBaseline {
  readonly unsupported: readonly string[];
  readonly stored: readonly string[];
  readonly readable: boolean;
}

/**
 * D-P3-13: reads the degrade baseline of `plugin`'s record in `marketplace`
 * under one implementation, offline. The update preflight takes it as a port.
 */
export type RecordDegradeBaselineReader = (
  marketplace: ExtensionState["marketplaces"][string],
  plugin: string,
) => Promise<RecordDegradeBaseline>;

/**
 * The baseline of a record and its effective verdict, read from the servers
 * `recorded` holds. It is readable when the servers could be read.
 */
export function degradeBaselineOf(
  record: Pick<PluginInstallRecord, "compatibility">,
  effective: { readonly unsupported: readonly string[] },
  recorded: Pick<RecordedMcpServers, "kind">,
): RecordDegradeBaseline {
  return {
    unsupported: effective.unsupported,
    stored: record.compatibility.unsupported,
    readable: recorded.kind !== "unreadable",
  };
}

/**
 * D-P3-12 / D-P3-13 / D-MB-06: the kinds a candidate drops that the installed
 * record does not, both read under the active implementation. `view` is the
 * candidate's view under that implementation and `neutral` its neutral
 * resolution. A kind that `neutral` lacks comes from the active implementation
 * alone: `mcpServers`, or `hooks` for an MCP tool hook (D-RG14-04). It is new
 * only for a record whose servers could be read. A record whose servers cannot
 * be read, because its plugin root is outside its sources, keeps its stored
 * verdict (UF-1), which is neutral and does not say what the active
 * implementation drops. So a switch of implementation alone never makes a new
 * degrade.
 */
export function newlyDroppedKinds(
  view: { readonly unsupported: readonly string[] },
  neutral: { readonly unsupported: readonly string[] },
  baseline: RecordDegradeBaseline,
): readonly string[] {
  return view.unsupported.filter((kind) => {
    if (!neutral.unsupported.includes(kind)) {
      return baseline.readable && !baseline.unsupported.includes(kind);
    }

    // D-RG14-04: under Pi's built-in MCP, an MCP tool hook alone puts `hooks`
    // among the record's effective kinds. So only a stored `hooks` says that
    // the user accepted a hook that no implementation runs.
    const accepted = kind === "hooks" ? baseline.stored : baseline.unsupported;
    return !accepted.includes(kind);
  });
}
