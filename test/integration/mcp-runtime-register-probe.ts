// test/integration/mcp-runtime-register-probe.ts
//
// The Pi extension of `mcp-runtime-register-conformance.test.ts`. It runs the
// holder of the servers in pi-mcp-adapter's memory at the points where the
// extension runs it, with a judge that blocks no server. Its command takes a
// JSON list of calls, makes them through `callMcpTool`, and appends one custom
// entry with what it saw.

import { createRuntimeServers } from "../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";
import { openNotificationRun } from "../../extensions/pi-claude-marketplace/shared/notification-run.ts";

import type { McpToolAnswer } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The probe's command, which is also the type of the custom entry it appends. */
export const MCP_RUNTIME_REGISTER_PROBE = "mcp-runtime-register-probe";

/** One call that the probe makes. */
export interface RegisterProbeCall {
  readonly server: string;
  readonly tool: string;
  readonly text: string;
}

/** What the probe saw. */
export interface RegisterProbeReport {
  /** The keys of the set after `session_start`. */
  readonly keysAtSessionStart: readonly string[];
  /** The keys of the set when the command ran. */
  readonly keys: readonly string[];
  /** For each call, the texts of the answer, or the code or kind of another answer. */
  readonly answers: readonly (readonly string[] | string)[];
}

function shownAnswer(answer: McpToolAnswer): readonly string[] | string {
  if (answer.kind === "result") {
    return answer.content.map(({ text, type }) => text ?? type);
  }

  return answer.kind === "failed" ? answer.code : answer.kind;
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpRuntimeRegisterProbe(pi: ExtensionAPI): void {
  const keys = new Set<string>();
  const runtimeServers = createRuntimeServers({
    keys,
    env: process.env,
    blockOf: () => undefined,
  });
  let keysAtSessionStart: readonly string[] = [];

  pi.on("session_start", async (_event, ctx) => {
    const snapshot = openNotificationRun(pi, { kind: "load" });
    await runtimeServers.atSessionStart({ pi, ctx, snapshot });
    keysAtSessionStart = [...keys];
  });
  pi.registerCommand(MCP_RUNTIME_REGISTER_PROBE, {
    description: "Call the servers in pi-mcp-adapter's memory for the conformance test.",
    handler: async (args) => {
      const answers: (readonly string[] | string)[] = [];
      for (const { server, tool, text } of JSON.parse(args) as readonly RegisterProbeCall[]) {
        const answer = await callMcpTool(pi.events, { server, tool, args: { text } });
        answers.push(shownAnswer(answer));
      }

      const report: RegisterProbeReport = { keysAtSessionStart, keys: [...keys], answers };
      pi.appendEntry(MCP_RUNTIME_REGISTER_PROBE, report);
    },
  });
}
