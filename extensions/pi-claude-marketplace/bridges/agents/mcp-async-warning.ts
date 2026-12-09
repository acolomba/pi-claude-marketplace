// bridges/agents/mcp-async-warning.ts
//
// D-CF6-10: the warning of an agent that runs plugin MCP tools, which always
// launches in the background (D-PG3-02). The sentence is the same for both MCP
// implementations up to its last clause, which names the implementation that
// must have listed the server's tools before a launch can reach them
// (MGRT-01). A stored row keeps the text it was written with, and nothing
// matches it again (RMV-05).

import type { McpImplementationId } from "../../domain/mcp-implementation.ts";

const CORRECTED_WARNING_LEAD =
  "tools include MCP tools, which require a pi-subagents background child -- " +
  "the agent runs in the background (`async: true`); ";
const ADAPTER_SUFFIX = "a launch before pi-mcp-adapter has cached the server's tools still fails";
// pi-subagents resolves a built-in selector against the parent's tools at
// launch, so a launch before Pi's built-in MCP lists them finds none.
const BUILTIN_SUFFIX =
  "a launch before Pi's built-in MCP has listed the server's tools still fails";

const CORRECTED_WARNINGS: Readonly<Record<McpImplementationId, string>> = Object.freeze({
  adapter: `${CORRECTED_WARNING_LEAD}${ADAPTER_SUFFIX}`,
  builtin: `${CORRECTED_WARNING_LEAD}${BUILTIN_SUFFIX}`,
});

/** D-CF6-10: the async warning of an agent rendered for one MCP implementation. */
export function mcpAsyncWarning(id: McpImplementationId): string {
  return CORRECTED_WARNINGS[id];
}
