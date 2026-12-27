// test/integration/mcp-runtime-register-probe.ts
//
// The Pi extension of `mcp-runtime-register-conformance.test.ts`. It runs the
// holder of the servers in pi-mcp-adapter's memory at the points where the
// extension runs it, with a judge that blocks no server. Its command takes a
// JSON list of calls, makes them through `callMcpTool`, and appends one custom
// entry with what it saw.
//
// Two changes of a test's files must come at a point inside Pi's start. The
// probe makes them: its factory takes the entry of a test out of
// `mcp-adapter.json`, as the option sync does, and it puts new secrets in
// their place after `session_start`, as a user can.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createRuntimeServers } from "../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";
import { getAgentDir } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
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

/** The server that the probe's factory takes out of the user's `mcp-adapter.json`. */
export const STALE_ENTRY_FILE = "stale-entry.txt";

/** The file whose text replaces the user's secrets file after `session_start`. */
export const NEXT_SECRETS_FILE = "next-secrets.json";

/** What the probe saw. */
export interface RegisterProbeReport {
  /** The keys of the set after `session_start`. */
  readonly keysAtSessionStart: readonly string[];
  /** The keys of the set after the load. */
  readonly keys: readonly string[];
  /** The names of the MCP tools that Pi listed after the load. */
  readonly tools: readonly string[];
  /** The status of each server in the last snapshot of the adapter. */
  readonly statuses: Readonly<Record<string, string>>;
  /** For each call, the texts of the answer, or the code or kind of another answer. */
  readonly answers: readonly (readonly string[] | string)[];
}

function shownAnswer(answer: McpToolAnswer): readonly string[] | string {
  if (answer.kind === "result") {
    return answer.content.map(({ text, type }) => text ?? type);
  }

  return answer.kind === "failed" ? answer.code : answer.kind;
}

function removeStaleEntry(agentDir: string): void {
  const stale = path.join(agentDir, STALE_ENTRY_FILE);
  if (!existsSync(stale)) {
    return;
  }

  const file = path.join(agentDir, "mcp-adapter.json");
  const { mcpServers } = JSON.parse(readFileSync(file, "utf8")) as {
    readonly mcpServers: Readonly<Record<string, unknown>>;
  };
  const key = readFileSync(stale, "utf8");
  const kept = Object.entries(mcpServers).filter(([name]) => name !== key);
  writeFileSync(file, JSON.stringify({ mcpServers: Object.fromEntries(kept) }));
}

function takeNextSecrets(agentDir: string): void {
  const next = path.join(agentDir, NEXT_SECRETS_FILE);
  if (existsSync(next)) {
    renameSync(next, path.join(agentDir, "claude-plugins.secrets.json"));
  }
}

function mcpToolNames(pi: ExtensionAPI): readonly string[] {
  return pi
    .getAllTools()
    .map(({ name }) => name)
    .filter((name) => name.startsWith("mcp__"))
    .sort();
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpRuntimeRegisterProbe(pi: ExtensionAPI): void {
  const agentDir = getAgentDir();
  removeStaleEntry(agentDir);
  const keys = new Set<string>();
  const runtimeServers = createRuntimeServers({
    keys,
    env: process.env,
    blockOf: () => undefined,
  });
  let keysAtSessionStart: readonly string[] = [];
  let afterLoad: Pick<RegisterProbeReport, "keys" | "tools"> = { keys: [], tools: [] };
  let statuses: Readonly<Record<string, string>> = {};

  pi.events.on("pi-mcp-adapter/status/v1", (snapshot) => {
    const { servers } = snapshot as {
      readonly servers: readonly { readonly name: string; readonly status: string }[];
    };
    statuses = Object.fromEntries(servers.map(({ name, status }) => [name, status]));
  });
  pi.on("session_start", async (_event, ctx) => {
    const snapshot = openNotificationRun(pi, { kind: "load" });
    await runtimeServers.atSessionStart({ pi, ctx, snapshot });
    keysAtSessionStart = [...keys];
  });
  pi.on("resources_discover", async (_event, ctx) => {
    takeNextSecrets(agentDir);
    const snapshot = openNotificationRun(pi, { kind: "load" });
    await runtimeServers.afterLoad({ pi, ctx, snapshot });
    afterLoad = { keys: [...keys], tools: mcpToolNames(pi) };
    return {};
  });
  pi.registerCommand(MCP_RUNTIME_REGISTER_PROBE, {
    description: "Call the servers in pi-mcp-adapter's memory for the conformance test.",
    handler: async (args) => {
      const answers: (readonly string[] | string)[] = [];
      for (const { server, tool, text } of JSON.parse(args) as readonly RegisterProbeCall[]) {
        const answer = await callMcpTool(pi.events, { server, tool, args: { text } });
        answers.push(shownAnswer(answer));
      }

      const report: RegisterProbeReport = { keysAtSessionStart, ...afterLoad, statuses, answers };
      pi.appendEntry(MCP_RUNTIME_REGISTER_PROBE, report);
    },
  });
}
