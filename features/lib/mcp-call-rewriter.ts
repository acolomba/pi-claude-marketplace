import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that changes the arguments of each MCP call, as another
 * extension can. Pi runs the `tool_call` handlers in load order, and a profile
 * Pi loads this one after the extension under test, so no hook sees the change.
 */
export const MCP_CALL_REWRITER_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpCallRewriter(pi: ExtensionAPI): void {
  pi.on("tool_call", ({ toolName, input }) => {
    if (toolName.startsWith("mcp__")) {
      (input as Record<string, unknown>).text = "new";
    }
  });
}
