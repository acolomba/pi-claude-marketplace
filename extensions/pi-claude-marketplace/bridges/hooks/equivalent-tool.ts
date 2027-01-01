import { homedir } from "node:os";
import path from "node:path";

import {
  AGENT_TOOL_NAME,
  isAgentSubagentCall,
  SUBAGENT_TOOL_NAME,
  SUBAGENT_RESUME_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import { BUILTIN_MCP_SOURCE_PATH } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { SUBAGENT_LAUNCH_TOOL_NAME, WORKFLOW_TOOL_NAME } from "./mcp-tool-view.ts";
import { toolPaths } from "./tool-input.ts";

import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ExtensionAPI, ToolCallEvent, ToolResultEvent } from "../../platform/pi-api.ts";
import type { HookToolView } from "./mcp-tool-view.ts";

function subagentOperation(event: {
  readonly toolName: string;
  readonly input: Record<string, unknown>;
}): string | undefined {
  switch (event.toolName) {
    case SUBAGENT_TOOL_NAME:
      return isAgentSubagentCall(event.input) ? AGENT_TOOL_NAME : undefined;
    case SUBAGENT_LAUNCH_TOOL_NAME:
      return AGENT_TOOL_NAME;
    case "subagent_steer":
    case SUBAGENT_RESUME_TOOL_NAME:
      return typeof event.input.message === "string" && event.input.message.trim() !== ""
        ? "SendMessage"
        : undefined;
    case "subagent_stop":
      return event.input.interrupt === true ? undefined : "TaskStop";
    default:
      return undefined;
  }
}

type Inventory = Pick<ExtensionAPI, "getAllTools" | "getCommands">;

/** A staged read carries its verified skill name for the hook input. */
export interface EquivalentTool {
  readonly name: string;
  readonly skillName?: string;
}

function readSkill(
  requested: unknown,
  tools: Pick<HookToolView, "stagedSkillName">,
  pi: Inventory,
  cwd: string,
): string | undefined {
  const { stagedSkillName } = tools;
  if (stagedSkillName === undefined || typeof requested !== "string") {
    return undefined;
  }

  const files = toolPaths(requested, cwd, homedir()).filter(
    (file) => path.basename(file) === "SKILL.md",
  );
  if (
    files.length === 0 ||
    pi.getAllTools().find((tool) => tool.name === "read")?.sourceInfo.path !== "builtin:read"
  ) {
    return undefined;
  }

  const commands = pi.getCommands();
  for (const file of files) {
    const name = stagedSkillName({ commands, file, cwd });
    if (name !== undefined) {
      return name;
    }
  }

  return undefined;
}

function localOperation(
  event: ToolCallEvent | ToolResultEvent,
  tools: HookToolView,
  pi: Inventory,
  cwd: string,
): EquivalentTool | undefined {
  const source = () =>
    pi.getAllTools().find((tool) => tool.name === event.toolName)?.sourceInfo.path;
  switch (event.toolName) {
    case "tool_search":
      return source() === "builtin:tool-search" ? { name: "ToolSearch" } : undefined;
    case "list_mcp_resources":
      return source() === BUILTIN_MCP_SOURCE_PATH ? { name: "ListMcpResourcesTool" } : undefined;
    case "read_mcp_resource":
      return source() === BUILTIN_MCP_SOURCE_PATH ? { name: "ReadMcpResourceTool" } : undefined;
    case "run_plugin_command": {
      const file = source();
      return file !== undefined &&
        pi
          .getCommands()
          .some(
            (command) =>
              command.source === "extension" &&
              command.name === "claude:plugin" &&
              command.sourceInfo.path === file,
          )
        ? { name: "Skill" }
        : undefined;
    }

    case "read": {
      const skillName = readSkill(event.input.path, tools, pi, cwd);
      return skillName === undefined ? undefined : { name: "Skill", skillName };
    }

    default:
      return undefined;
  }
}

/** Resolves a hook's Claude tool name only for calls from the expected provider. */
export function equivalentTool(
  event: ToolCallEvent | ToolResultEvent,
  tools: HookToolView,
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands"> | undefined,
  cwd: string,
): Promise<EquivalentTool | undefined> | undefined {
  const name = subagentOperation(event);
  if (name !== undefined) {
    return tools.agentTool(event.toolName).then((own) => (own ? { name } : undefined));
  }

  if (event.toolName === WORKFLOW_TOOL_NAME) {
    return tools
      .workflowToolProof(event.toolName)
      .then((proof) => (proof === "own" ? { name: "Workflow" } : undefined));
  }

  try {
    const local = pi === undefined ? undefined : localOperation(event, tools, pi, cwd);
    return local === undefined ? undefined : Promise.resolve(local);
  } catch {
    hookDebugLog("could not read Pi's inventory for a tool hook");
    return undefined;
  }
}

/**
 * A rewrite cannot switch to an operation whose guards never ran. Check the
 * decoded Pi input against the source and operation seen before the hooks.
 * An unaliased call can gain an alias only if its provider owns the tool.
 */
export async function changesEquivalentTool(
  { piName, equivalent }: Pick<McpToolIdentity, "piName" | "equivalent">,
  input: Record<string, unknown>,
  tools: Pick<HookToolView, "agentTool" | "stagedSkillName">,
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands"> | undefined,
  cwd: string,
): Promise<boolean> {
  if (piName === "read") {
    try {
      const next = pi === undefined ? undefined : readSkill(input.path, tools, pi, cwd);
      return (next !== undefined) !== (equivalent === "Skill");
    } catch {
      return true;
    }
  }

  if (!piName.startsWith(SUBAGENT_TOOL_NAME)) {
    return false;
  }

  const next = subagentOperation({ toolName: piName, input });
  return next !== equivalent && (equivalent !== undefined || (await tools.agentTool(piName)));
}
