// bridges/hooks/mcp-tool-view.ts
//
// The tool of a tool event as the hooks see it (MHK-01, D-P5-01, D-P5-02).
// Pi's built-in MCP folds `-` in a server's name to `_` in its tool names,
// while Claude Code keeps `-`. Pi's tool list keeps the registered server
// name as the namespace alias of each tool its built-in MCP serves, so the
// view reads that list when a tool event's hooks are about to run and names
// the server of the tool. `claudeFormToolName` then gives the hooks the tool
// under Claude's server segment.
//
// The view reads nothing when it is created, so a bridge generation can make
// one at registration (MSEL-01), and nothing for a tool whose name is not an
// MCP name. For a server that this session registered with pi-mcp-adapter in
// memory, the view names the key that it was registered under, from the tool's
// namespace (D-PO5-04). It reads the keys at each call, because a server can be
// registered after the view was made. It keeps no tool cache across events: a
// server that reconnects registers its tools again. It keeps one answer for
// its generation: whether pi-mcp-adapter's proxy rule applies. That answer
// comes from the first probe whose reads all succeed (MHK-02, D-P5-06, D-P5-07,
// HOOKTOOLREAD-01).
//
// The view also answers whether a tool named `subagent` or `subagent_<name>`
// is pi-subagents' own, from the tool's source (D-RG4-01, D-RG4-02). It reads
// the tool list for those names, and its source proof keeps one answer
// for each source path. It proves in the same way that a tool named `workflow`
// or `workflow_control` is pi-dynamic-workflows' own (D-RG5-04).

import { SUBAGENT_TOOL_NAME } from "../../domain/components/hooks/agent-call.ts";
import {
  MCP_TOOL_PREFIX,
  memoryProxyKey,
  SEGMENT_SEPARATOR,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { adapterProxyName } from "../../domain/mcp-implementation.ts";
import { BUILTIN_MCP_SOURCE_PATH } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { openNotificationSnapshot } from "../../shared/notification-run.ts";

import { createAgentToolSource, createWorkflowToolSource } from "./agent-tool-source.ts";
import { gatewayServers } from "./gateway-servers.ts";

import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ExtensionAPI, PiInventory } from "../../platform/pi-api.ts";
import type { AgentToolProof, AgentToolSource, ToolSourceProof } from "./agent-tool-source.ts";
import type { GatewayServers } from "./gateway-servers.ts";

type PiTool = ReturnType<ExtensionAPI["getAllTools"]>[number];

/**
 * The name of the tool that pi-subagents calls before it starts each child of
 * a workflow, a `tasks`, or a `chain` call (D-RG4-02).
 */
export const SUBAGENT_LAUNCH_TOOL_NAME = "subagent_launch";

// Whether pi-subagents gives one of its own tools a name of this form.
function isSubagentToolName(piName: string): boolean {
  return piName === SUBAGENT_TOOL_NAME || piName.startsWith(`${SUBAGENT_TOOL_NAME}_`);
}

/** The tool of pi-dynamic-workflows that runs a workflow script (D-RG5-04). */
export const WORKFLOW_TOOL_NAME = "workflow";

/**
 * The tool of pi-dynamic-workflows that lists, pauses, stops, and resumes
 * its runs (D-RG5-04).
 */
export const WORKFLOW_CONTROL_TOOL_NAME = "workflow_control";

function isWorkflowToolName(piName: string): boolean {
  return piName === WORKFLOW_TOOL_NAME || piName === WORKFLOW_CONTROL_TOOL_NAME;
}

/** The dispatch-time view of the tools Pi lists. */
export interface HookToolView {
  readonly stagedSkillName?: HookToolViewSources["stagedSkillName"];
  /**
   * D-PO5-04: the keys of the servers that this session registered with
   * pi-mcp-adapter in memory. The set is live.
   */
  readonly memoryServers: ReadonlySet<string>;
  /** The tool the event names `piName`, read from Pi's tool list once per call. */
  identify(piName: string): McpToolIdentity;
  /**
   * D-PO5-04: the servers of `memoryServers` that pi-mcp-adapter can reach for
   * `spelling`, a tool that a call of its gateway names without a server. It
   * reads Pi's tool list only while a server runs in memory. A read that throws
   * rules no server out, and no server is certain then.
   */
  gatewayServers(spelling: string): GatewayServers;
  /**
   * MHK-02, D-P5-06: whether pi-mcp-adapter is the active MCP implementation,
   * so that its proxy rule (D-CF5-12) applies. Under Pi's built-in MCP, or
   * with none, there is no proxy and the answer is false.
   */
  proxyRuleApplies(): boolean;
  /**
   * D-RG4-01: whether the tool the event names `piName` is pi-subagents' own
   * `subagent` or `subagent_<name>` tool, proved by its source and never by
   * its name alone.
   */
  agentTool(piName: string): Promise<boolean>;
  /**
   * D-RG5-04: what the source of the tool the event names `piName` proves. A
   * name other than `subagent` and `subagent_<name>`, and a tool Pi does not
   * list, are foreign; a read of Pi's tools that throws proves nothing.
   */
  agentToolProof(piName: string): Promise<AgentToolProof>;
  /**
   * D-RG5-04: what the source of the tool the event names `piName` proves
   * about pi-dynamic-workflows, read as `agentToolProof` reads it. A name
   * other than `workflow` and `workflow_control`, and a tool Pi does not
   * list, are foreign.
   */
  workflowToolProof(piName: string): Promise<AgentToolProof>;
}

function asPiNames(piName: string): McpToolIdentity {
  return { piName, builtinServer: undefined };
}

// D-PO5-04: the registered key of the server of `piName`: the key whose
// namespace Pi lists the tool in, or, for a tool with no namespace, the longest
// key whose namespace starts the name. A server's own proxy tool is no tool of
// that server.
function memoryServerFor(
  piName: string,
  tool: PiTool | undefined,
  memoryServers: ReadonlySet<string>,
): string | undefined {
  if (memoryProxyKey(piName, memoryServers) !== undefined) {
    return undefined;
  }

  const namespace = tool?.namespace?.name;
  if (namespace !== undefined) {
    return memoryProxyKey(namespace, memoryServers);
  }

  return [...memoryServers]
    .filter((key) => piName.startsWith(`${adapterProxyName(key)}${SEGMENT_SEPARATOR}`))
    .sort((first, second) => second.length - first.length)[0];
}

// D-P5-01: a tool counts as a tool of Pi's built-in MCP only when Pi's own
// loader registered it and its namespace keeps the server's registered name.
function hookToolFor(
  piName: string,
  tool: PiTool | undefined,
  memoryServers: ReadonlySet<string>,
): McpToolIdentity {
  const server = tool?.namespace?.aliases?.[0];
  if (tool?.sourceInfo.path === BUILTIN_MCP_SOURCE_PATH && server !== undefined) {
    return { piName, builtinServer: server };
  }

  const memoryServer = memoryServerFor(piName, tool, memoryServers);
  if (
    memoryServer === undefined &&
    tool?.namespace &&
    (tool.sourceInfo.source === "npm:pi-mcp-adapter" ||
      /[/\\]pi-mcp-adapter[/\\]/u.test(tool.sourceInfo.path))
  ) {
    return { piName, builtinServer: undefined, adapterNamespace: tool.namespace.name };
  }

  return memoryServer === undefined
    ? asPiNames(piName)
    : { piName, builtinServer: undefined, memoryServer };
}

// HOOKTOOLREAD-01: Pi's own reads, with each read that throws recorded in
// `failures` and thrown again, so the snapshot handles it as Pi's own throw.
function watchedInventory(pi: PiInventory, failures: unknown[]): PiInventory {
  const watch = <T>(read: () => T): T => {
    try {
      return read();
    } catch (error: unknown) {
      failures.push(error);
      throw error;
    }
  };

  return {
    getAllTools: () => watch(() => pi.getAllTools()),
    getCommands: () => watch(() => pi.getCommands()),
  };
}

// HOOKTOOLREAD-01, OBS-01: writes one debug line for the first failed read it
// gets and nothing for the later ones.
function createReadFailureReporter(): (error: unknown) => void {
  let reported = false;
  return (error) => {
    if (reported) {
      return;
    }

    reported = true;
    hookDebugLog(
      `mcp-tool-view: a read of Pi's tools or commands failed (logged once per bridge load): ${errorMessage(error)}`,
      "mcp",
    );
  };
}

/** What a view asks beside Pi. */
export interface HookToolViewSources {
  readonly stagedSkillName?:
    | ((request: {
        readonly commands: ReturnType<ExtensionAPI["getCommands"]>;
        readonly file: string;
        readonly cwd: string;
      }) => string | undefined)
    | undefined;
  /** Proves pi-subagents' own tools (D-RG4-01). */
  readonly agentSource?: AgentToolSource;
  /** Proves pi-dynamic-workflows' own tools (D-RG5-04). */
  readonly workflowSource?: ToolSourceProof;
  /**
   * D-PO5-04: the live set of the keys that this session registered in memory.
   * A child in Pi's own process has no MCP server and passes none.
   */
  readonly memoryServers?: ReadonlySet<string> | undefined;
}

/**
 * D-P5-01: the view over the tools `pi` lists. `identify` reads nothing when
 * there is no Pi API or the name is not an MCP name; otherwise it reads the
 * tool list once. A read that throws names no built-in server, so the hooks
 * see Pi's name, and it never fails the event.
 *
 * D-P5-07: `proxyRuleApplies` takes the run snapshot and keeps the answer of
 * the first probe whose reads all succeed. The set of loaded extensions
 * changes only on `/reload` or in a new Pi, and each one registers a new
 * bridge generation with a new view. The snapshot is the notification run's
 * (D-JO-01), so the view makes the same reads as every other soft-dependency
 * check and never throws. HOOKTOOLREAD-01: a probe in which a read of Pi's
 * tools or commands threw keeps no answer. It answers that one call, and the
 * next call probes again. At `tool_call` time the session is bound, so these
 * reads are not expected to throw.
 *
 * D-RG4-01: `agentTool` and `agentToolProof` read nothing for a name other
 * than `subagent` and `subagent_<name>`, or when there is no Pi API.
 * Otherwise they read the tool list once and ask `agentSource` about the
 * tool's source path. A tool Pi does not list is foreign, and a read that
 * throws proves nothing (D-RG5-04); `agentTool` answers false for both, so
 * the tool keeps its name.
 *
 * D-RG5-04: `workflowToolProof` does the same for the names `workflow` and
 * `workflow_control`, asking `workflowSource` whether the tool is
 * pi-dynamic-workflows' own.
 *
 * OBS-01: the first failed read of a generation, in `identify`, in
 * `gatewayServers`, in `agentTool`, or in a probe, writes one `mcp` debug line.
 * Nothing reaches the user.
 */
export function createHookToolView(
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands"> | undefined,
  {
    stagedSkillName,
    agentSource = createAgentToolSource(),
    workflowSource = createWorkflowToolSource(),
    memoryServers = new Set(),
  }: HookToolViewSources = {},
): HookToolView {
  const reportReadFailure = createReadFailureReporter();
  let proxyRule: boolean | undefined;
  const sourceProof =
    (isKnownName: (piName: string) => boolean, proofOf: ToolSourceProof) =>
    async (piName: string): Promise<AgentToolProof> => {
      if (pi === undefined || !isKnownName(piName)) {
        return "foreign";
      }

      let tool: PiTool | undefined;
      try {
        tool = pi.getAllTools().find((listed) => listed.name === piName);
      } catch (error: unknown) {
        reportReadFailure(error);
        return "unknown";
      }

      return tool === undefined ? "foreign" : proofOf(tool.sourceInfo.path);
    };

  const agentToolProof = sourceProof(isSubagentToolName, (sourcePath) =>
    agentSource.proofOf(sourcePath),
  );

  return {
    memoryServers,
    stagedSkillName,
    proxyRuleApplies() {
      if (proxyRule !== undefined) {
        return proxyRule;
      }

      if (pi === undefined) {
        proxyRule = false;
        return proxyRule;
      }

      const failures: unknown[] = [];
      const answer =
        openNotificationSnapshot(watchedInventory(pi, failures)).softDeps.mcpImplementation ===
        "adapter";
      if (failures.length > 0) {
        reportReadFailure(failures[0]);
        return answer;
      }

      proxyRule = answer;
      return proxyRule;
    },
    identify(piName) {
      if (pi === undefined || !piName.startsWith(MCP_TOOL_PREFIX)) {
        return asPiNames(piName);
      }

      try {
        return hookToolFor(
          piName,
          pi.getAllTools().find((tool) => tool.name === piName),
          memoryServers,
        );
      } catch (error: unknown) {
        reportReadFailure(error);
        return asPiNames(piName);
      }
    },
    gatewayServers(spelling) {
      const keys = [...memoryServers];
      if (pi === undefined || keys.length === 0) {
        return { keys, certain: false };
      }

      try {
        return gatewayServers(spelling, keys, pi.getAllTools());
      } catch (error: unknown) {
        reportReadFailure(error);
        return { keys, certain: false };
      }
    },
    agentTool: async (piName) => (await agentToolProof(piName)) === "own",
    agentToolProof,
    workflowToolProof: sourceProof(isWorkflowToolName, workflowSource),
  };
}
