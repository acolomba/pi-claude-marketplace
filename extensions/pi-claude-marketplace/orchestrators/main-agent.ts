/** @fileoverview Selects the installed agent whose instructions and tools apply to the session. */

import { lstat, readFile } from "node:fs/promises";
import path from "node:path";

import { readGeneratedAgentGrants } from "../bridges/agents/frontmatter.ts";
import { looksLikeCutAdapterToolName } from "../domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  adapterProxyName,
  fittedAdapterToolName,
  joinedAdapterToolName,
  registeredBuiltinToolName,
} from "../domain/mcp-implementation.ts";
import { loadAgentsIndex } from "../persistence/agents-index-io.ts";
import { locationsFor } from "../persistence/locations.ts";
import { BUILTIN_MCP_SOURCE_PATH } from "../platform/pi-api.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { agentGatewayRefusal } from "./agent-models/agent-start.ts";
import { enabledPlugins } from "./installed-plugins.ts";
import { isAdapterTool, noSuchTool } from "./run-settings/mcp-limits.ts";
import { agentEntries, requestedAgent } from "./run-settings/start-limits.ts";

import type { AgentsIndexRow } from "../persistence/agents-index-io.ts";
import type { ScopedLocations } from "../persistence/locations.ts";
import type { ExtensionAPI, ToolCallEvent, ToolCallEventResult } from "../platform/pi-api.ts";

/** The installed prompt and the limits that apply even to deferred tools. */
export interface MainAgent {
  readonly name: string;
  readonly prompt: string;
  readonly model: string | undefined;
  readonly limits: readonly string[];
  readonly allows: (tool: string) => boolean;
  readonly check: (event: ToolCallEvent) => ToolCallEventResult | undefined;
}

/** Pi's current MCP tools and the commands that identify the adapter. */
export type ToolInventory = Pick<ExtensionAPI, "getAllTools" | "getCommands">;

// Recheck the registration on dispatch. Deferred tools can change after the
// prompt, and two server names can share the same sanitized tool prefix.
function registeredFor(pi: ToolInventory, name: string, server: string, adapter: boolean): boolean {
  try {
    const matches = pi.getAllTools().filter((tool) => tool.name === name);
    const [tool] = matches;
    if (matches.length !== 1 || !tool) {
      return false;
    }

    if (!adapter) {
      return (
        tool.sourceInfo.path === BUILTIN_MCP_SOURCE_PATH && tool.namespace?.aliases?.[0] === server
      );
    }

    if (!isAdapterTool(pi, tool)) {
      return false;
    }

    if (tool.namespace !== undefined) {
      return tool.namespace.name === adapterProxyName(server);
    }

    // Eager adapter tools have no namespace. A second possible split
    // between server and tool makes the registration ambiguous.
    const keyAndTool = name.slice("mcp__".length);
    return (
      name.startsWith(joinedAdapterToolName(server, "")) &&
      keyAndTool.indexOf("__") === keyAndTool.lastIndexOf("__") &&
      !looksLikeCutAdapterToolName(name)
    );
  } catch {
    return false;
  }
}

function grantsTool(grant: string, name: string, adapter: boolean, pi: ToolInventory): boolean {
  if (!grant.startsWith("mcp:")) {
    return grant === name;
  }

  const selector = grant.slice(4);
  const separator = selector.indexOf("/");
  const server = separator < 0 ? selector : selector.slice(0, separator);
  if (!name.startsWith("mcp__") || !registeredFor(pi, name, server, adapter)) {
    return false;
  }

  if (separator < 0) {
    return true;
  }

  const tool = selector.slice(separator + 1);
  return (
    name ===
    (adapter
      ? fittedAdapterToolName(joinedAdapterToolName(server, tool))
      : registeredBuiltinToolName(server, tool))
  );
}

function aliasOf(tool: string): string {
  return tool.startsWith("subagent_") ? "subagent" : tool;
}

// An explicit Agent grant maps to subagent alone. Check each requested
// child before pi-subagents dispatches a batch or chain.
function allowedChildren(event: ToolCallEvent, types: readonly string[]): boolean {
  const names = agentEntries(event.input as Record<string, unknown>).flatMap(
    (entry) => requestedAgent(entry) ?? [],
  );
  return names.length > 0 && names.every((name) => types.includes(name));
}

// A direct tool name alone cannot identify which gateway calls to deny.
// Keep MCP closed on such an older index until the plugin is staged again.
function sessionLimits(
  row: AgentsIndexRow,
  excluded: readonly string[],
  frontmatter: string,
): string[] {
  const limits =
    row.mcpDenials?.slice() ??
    (excluded.some((name) => name.startsWith("mcp__")) ? ["mcp__*"] : []);
  if (/^inheritSkills: false$/m.test(frontmatter)) {
    limits.push("Skill");
  }

  return limits;
}

async function readAgent(
  row: AgentsIndexRow,
  locations: ScopedLocations,
  pi: ToolInventory,
): Promise<MainAgent | undefined> {
  const file = path.join(locations.agentsDir, row.generatedName + ".md");
  await assertPathInside(locations.agentsDir, file, "main agent");
  if (row.targetPath !== file || !(await lstat(file)).isFile()) {
    return undefined;
  }

  const text = await readFile(file, "utf8");
  const adapter = row.mcpImplementation === "adapter";
  const { frontmatter } = row.memoryForm ?? (adapter ? row.mcpForms.adapter : row.mcpForms.builtin);
  if (!text.startsWith(frontmatter)) {
    return undefined;
  }

  const { name, tools, excludeTools } = readGeneratedAgentGrants(frontmatter);
  const marker = `<!-- pi-claude-marketplace:${locations.scope}:${encodeURIComponent(row.generatedName)} -->\n`;
  const body = text.slice(frontmatter.length).trimStart();
  const prompt = body.startsWith(marker) ? body.slice(marker.length) : body;
  const deniedMcpServers = /^deniedMcpServers: (.+)$/mu.exec(frontmatter)?.[1];

  function allows(tool: string): boolean {
    if (
      aliasOf(tool) === "subagent" &&
      row.agentTypes === undefined &&
      tools?.includes("subagent")
    ) {
      return false;
    }

    const excluded = excludeTools.some((entry) =>
      entry.endsWith("*") ? tool.startsWith(entry.slice(0, -1)) : entry === aliasOf(tool),
    );
    return (
      !excluded &&
      (tools === undefined || tools.some((grant) => grantsTool(grant, tool, adapter, pi)))
    );
  }

  return {
    name,
    prompt: prompt.trim(),
    model: row.originalModel,
    limits: sessionLimits(row, excludeTools, frontmatter),
    allows,
    check: (event) => {
      if (!allows(event.toolName)) {
        return noSuchTool(event.toolName);
      }

      if (
        row.agentTypes &&
        aliasOf(event.toolName) === "subagent" &&
        !allowedChildren(event, row.agentTypes)
      ) {
        return { block: true, reason: "The main agent cannot start this type of agent." };
      }

      return agentGatewayRefusal({ deniedMcpServers }, event);
    },
  };
}

/** Loads the explicit choice or the last enabled default, preferring project agents. */
export async function loadMainAgent(
  cwd: string,
  projectLoads: boolean,
  flag: string | boolean | undefined,
  pi: ToolInventory,
): Promise<MainAgent | undefined> {
  const scopes = [locationsFor("user", cwd)];
  if (projectLoads) {
    scopes.push(locationsFor("project", cwd));
  }

  const records = await Promise.all(
    scopes.map(async (locations) => {
      const plugins = await enabledPlugins(locations, undefined);
      return {
        locations,
        plugins,
        names: new Set(plugins.flatMap((plugin) => plugin.resources.agents)),
      };
    }),
  );
  const requested =
    typeof flag === "string"
      ? flag
      : records
          .flatMap((record) => record.plugins)
          .reverse()
          .find((plugin) => plugin.mainAgent !== undefined)?.mainAgent;
  if (!requested) {
    return undefined;
  }

  for (const { locations, names } of records.reverse()) {
    // eslint-disable-next-line no-await-in-loop -- a project match ends the search
    const { agents } = await loadAgentsIndex(locations);
    const installed = agents.filter((row) => names.has(row.generatedName));
    const row =
      installed.find(
        (agent) => agent.declaredName === requested || agent.generatedName === requested,
      ) ?? installed.find((agent) => agent.sourceAgent === requested);
    if (row !== undefined) {
      return readAgent(row, locations, pi);
    }
  }

  return undefined;
}
