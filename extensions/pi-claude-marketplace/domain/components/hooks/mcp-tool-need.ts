import type { McpToolHookFlags } from "../../mcp-implementation.ts";
import type { HooksConfig } from "./schema.ts";

function hasMcpToolHandler(config: HooksConfig | undefined): boolean {
  return Object.values(config ?? {})
    .flat()
    .some((group) => group.hooks.some((handler) => handler.type === "mcp_tool"));
}

/** D-RG14-04: records an MCP tool hook in the fact of its source. */
export function recordMcpToolHook(
  resolution: { mcpToolHookFlags?: McpToolHookFlags },
  config: HooksConfig | undefined,
  source: keyof McpToolHookFlags,
): void {
  if (hasMcpToolHandler(config)) {
    const flags = resolution.mcpToolHookFlags ?? {};
    resolution.mcpToolHookFlags = { ...flags, [source]: true };
  }
}
