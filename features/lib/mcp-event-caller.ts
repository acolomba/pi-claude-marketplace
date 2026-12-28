import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that stands in for another extension that calls an MCP
 * tool over pi-mcp-adapter's event, with no tool call in Pi. Its command takes
 * the request as JSON and writes the adapter's answer to the harness directory.
 */
export const MCP_EVENT_CALLER_EXTENSION = fileURLToPath(import.meta.url);
export const MCP_EVENT_CALL_COMMAND = "call-mcp-tool";
export const MCP_EVENT_ANSWER = "mcp-event-answer.json";

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpEventCaller(pi: ExtensionAPI): void {
  pi.registerCommand(MCP_EVENT_CALL_COMMAND, {
    description: "Calls an MCP tool over the event of pi-mcp-adapter",
    handler: async (text) => {
      const call = JSON.parse(text) as Readonly<Record<string, unknown>>;
      const request: Record<string, unknown> = { ...call, version: 1 };
      pi.events.emit("pi-mcp-adapter:runtime-tool-call:v1", request);
      const file = path.join(harnessDirectory(process.env.HOME ?? ""), MCP_EVENT_ANSWER);
      await writeFile(file, `${JSON.stringify(await request.result)}\n`);
    },
  });
}
