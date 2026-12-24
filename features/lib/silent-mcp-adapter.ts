/**
 * @fileoverview A Pi extension that stands in for a pi-mcp-adapter that is
 * loaded and answers no tool call of a hook (D-RG17-13). The command's name
 * is how the extension under test sees that the adapter is loaded (ADET-02).
 */

import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that stands in for a silent adapter. */
export const SILENT_MCP_ADAPTER_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function silentMcpAdapter(pi: ExtensionAPI): void {
  pi.registerCommand("mcp-adapter", {
    description: "Stands in for pi-mcp-adapter.",
    handler: () => Promise.resolve(),
  });
}
