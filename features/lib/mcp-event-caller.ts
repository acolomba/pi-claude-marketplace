import { writeFile } from "node:fs/promises";
import path from "node:path";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that stands in for another extension that calls an MCP
 * tool over pi-mcp-adapter's event, with no tool call in Pi. Each of its two
 * commands takes the request as JSON, and the adapter's answer goes to the
 * harness directory. The first command calls the tool at once. The second one
 * makes the call when the next call over the event has its answer, from the code
 * that served that call, and the first model call of the turn waits for it.
 */
export const MCP_EVENT_CALLER_EXTENSION = fileURLToPath(import.meta.url);
export const MCP_EVENT_CALL_COMMAND = "call-mcp-tool";
export const MCP_EVENT_CALL_AFTER_COMMAND = "call-mcp-tool-after-next";
export const MCP_EVENT_ANSWER = "mcp-event-answer.json";

const CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";

type EventCall = Readonly<Record<string, unknown>>;

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpEventCaller(pi: ExtensionAPI): void {
  let waiting: EventCall | undefined;
  let later: Promise<void> | undefined;

  const call = async (input: EventCall): Promise<void> => {
    const request: Record<string, unknown> = { ...input, version: 1 };
    pi.events.emit(CALL_CHANNEL, request);
    const file = path.join(harnessDirectory(process.env.HOME ?? ""), MCP_EVENT_ANSWER);
    const answer = (await request.result) as { readonly ok: boolean; readonly error?: Error };
    await writeFile(file, `${JSON.stringify({ ...answer, error: answer.error?.message })}\n`);
  };

  const callAfter = async (input: EventCall, first: { readonly result?: unknown }) => {
    // The adapter sets the result while the event runs, and the caller of the first
    // call reads it before this code goes on.
    await setImmediate();
    await first.result;
    await setImmediate();
    await call(input);
  };

  pi.events.on(CALL_CHANNEL, (request) => {
    const input = waiting;
    waiting = undefined;
    if (input !== undefined) {
      later = callAfter(input, request as { readonly result?: unknown });
    }
  });
  pi.on("before_agent_start", async () => {
    await later;
  });
  pi.registerCommand(MCP_EVENT_CALL_COMMAND, {
    description: "Calls an MCP tool over the event of pi-mcp-adapter",
    handler: (text) => call(JSON.parse(text) as EventCall),
  });
  pi.registerCommand(MCP_EVENT_CALL_AFTER_COMMAND, {
    description: "Calls an MCP tool when the next call over the event has its answer",
    handler: (text) => {
      waiting = JSON.parse(text) as EventCall;
      return Promise.resolve();
    },
  });
}
