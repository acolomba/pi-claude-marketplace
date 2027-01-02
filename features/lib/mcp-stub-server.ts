/**
 * @fileoverview The stdio MCP server that stands in for a plugin's real one
 * (HAR-04, D-CF1-17).
 *
 * pi-mcp-adapter starts it with Node and talks newline-delimited JSON-RPC
 * over its stdin and stdout. It answers `initialize`, lists one tool named by
 * its optional fourth argument (`echo` by default), and answers a `tools/call`
 * with `<tool>:<text>`, or `<tag>:<tool>:<text>` when its environment sets
 * `STUB_TAG`. When its environment sets `STUB_CALL_ERROR`, it answers each
 * `tools/call` with that text as an error result. When its environment sets `STUB_OTHER_TOOL` to a name, it lists a
 * second tool with that name (D-PO5-04). When its environment sets `STUB_RESOURCE` to a name, it also
 * declares the `resources` capability and offers one static text resource,
 * `stub://<name>` with the text `stub <name>`, through `resources/list` and
 * `resources/read` (D-PG9-10). STUB_DELAY_SECONDS delays a tools/call. Any other request gets an empty result,
 * and a notification gets no reply. When its environment sets
 * `STUB_ENVIRONMENT_FILE` to a file name, it writes its whole environment into
 * that file of the harness directory at its start, one `NAME=value` on a line,
 * so a scenario sees what else the server got (OPTSEC-02). When its
 * environment sets `STUB_REFUSAL`, it writes that text to its error output and
 * exits with code 1 before it answers a message, as a server does that cannot
 * start (D-PO5-06). It appends every message
 * it receives to `<harness dir>/mcp-stub-requests.jsonl`, with the plugin and
 * server names it was started for and the name of the tool it lists, writes
 * its pid to `<harness dir>/mcp-stub-<pid>.pid`, and exits when its stdin
 * closes. The harness directory lies in the sandbox home, which the adapter
 * passes on as `HOME`, so each scenario's stub logs into that scenario's
 * directory, and the profile release finds a stub that outlived Pi by its
 * pid. The module is both the stub and the place the steps read its path and
 * its log from.
 */

import { appendFileSync, rmSync, unwatchFile, watchFile, writeFileSync, writeSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

/** The absolute path of this file, which a fixture runs with Node. */
export const MCP_STUB_SERVER = fileURLToPath(import.meta.url);

const REQUESTS_FILE = "mcp-stub-requests.jsonl";

// The protocol version the stub answers when a client names none.
const FALLBACK_PROTOCOL_VERSION = "2025-06-18";

/** The variable of the stub's environment that names its one text resource. */
export const STUB_RESOURCE_VARIABLE = "STUB_RESOURCE";

/** The variable of the stub's environment that names the second tool it lists. */
export const STUB_OTHER_TOOL_VARIABLE = "STUB_OTHER_TOOL";

/**
 * One message a stub received, as it logged it: the plugin and server it was
 * started for, the tool it lists, whether the message was a notification,
 * and the message's method and params, as sent.
 */
export interface StubRequest {
  readonly plugin: string;
  readonly server: string;
  readonly tool: string;
  readonly notification: boolean;
  readonly method: unknown;
  readonly params: unknown;
}

interface JsonRpcMessage {
  readonly id?: unknown;
  readonly method?: unknown;
  readonly params?: unknown;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkRequest(record: unknown): StubRequest {
  if (
    !isRecord(record) ||
    typeof record.plugin !== "string" ||
    typeof record.server !== "string" ||
    typeof record.tool !== "string" ||
    typeof record.notification !== "boolean"
  ) {
    throw new Error(`invalid MCP stub request record: ${JSON.stringify(record)}`);
  }

  return {
    plugin: record.plugin,
    server: record.server,
    tool: record.tool,
    notification: record.notification,
    method: record.method,
    params: record.params,
  };
}

/**
 * Returns every message the stubs of the harness directory `harness` logged,
 * in the order they arrived, or none when no stub logged one.
 */
export async function readStubRequests(harness: string): Promise<StubRequest[]> {
  let text: string;
  try {
    text = await readFile(path.join(harness, REQUESTS_FILE), "utf8");
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }

  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => checkRequest(JSON.parse(line)));
}

/**
 * Returns the tool of each `tools/list` request among `requests` that the
 * stub started for `plugin` and `server` logged, or none when it logged none.
 */
export function listedTools(
  requests: readonly StubRequest[],
  plugin: string,
  server: string,
): string[] {
  return requests
    .filter(
      (request) =>
        request.plugin === plugin && request.server === server && request.method === "tools/list",
    )
    .map((request) => request.tool);
}

/**
 * Returns the names of the pid files that running stubs keep in the harness
 * directory `harness`, sorted. A stub removes its file when its stdin closes.
 */
export async function stubPidFiles(harness: string): Promise<string[]> {
  return (await readdir(harness)).filter((name) => /^mcp-stub-\d+\.pid$/u.test(name)).sort();
}

interface StubResource {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: string;
  readonly text: string;
}

// The one text resource that a non-empty `STUB_RESOURCE` names, or none.
function stubResource(): StubResource | undefined {
  const name = process.env[STUB_RESOURCE_VARIABLE];
  if (name === undefined || name === "") {
    return undefined;
  }

  return { uri: `stub://${name}`, name, mimeType: "text/plain", text: `stub ${name}` };
}

function initializeResult(params: unknown): unknown {
  const version =
    isRecord(params) && typeof params.protocolVersion === "string"
      ? params.protocolVersion
      : FALLBACK_PROTOCOL_VERSION;
  return {
    protocolVersion: version,
    capabilities: {
      tools: {},
      ...(stubResource() === undefined ? {} : { resources: {} }),
      ...(process.env.STUB_CHANNEL === undefined ? {} : { experimental: { "claude/channel": {} } }),
    },
    serverInfo: { name: "stub", version: "1.0.0" },
  };
}

function resourcesListResult(): unknown {
  const resource = stubResource();
  if (resource === undefined) {
    return {};
  }

  const { uri, name, mimeType } = resource;
  return { resources: [{ uri, name, mimeType }] };
}

function resourcesReadResult(params: unknown): unknown {
  const resource = stubResource();
  if (resource === undefined) {
    return {};
  }

  const { uri, mimeType, text } = resource;
  const read = isRecord(params) && params.uri === uri;
  return { contents: read ? [{ uri, mimeType, text }] : [] };
}

const ECHO_TOOL = {
  name: "echo",
  description: "Echoes the text it is given.",
  inputSchema: {
    type: "object",
    properties: { text: { type: "string" } },
    required: ["text"],
  },
};

// The tools that the stub lists: `tool`, and a second one when a scenario names it.
function toolsListResult(tool: string): unknown {
  const other = process.env[STUB_OTHER_TOOL_VARIABLE];
  const names = other === undefined || other === "" ? [tool] : [tool, other];
  return { tools: names.map((name) => ({ ...ECHO_TOOL, name })) };
}

// A non-empty `STUB_TAG` in the stub's environment prefixes the answer, so a
// scenario sees the value the adapter passed when it started the stub.
function callResult(params: unknown, tool: string): unknown {
  const error = process.env.STUB_CALL_ERROR;
  if (error !== undefined && error !== "") {
    return { content: [{ type: "text", text: error }], isError: true };
  }

  const args = isRecord(params) && isRecord(params.arguments) ? params.arguments : {};
  const text = typeof args.text === "string" ? args.text : "";
  const tag = process.env.STUB_TAG;
  const echoed = tag === undefined || tag === "" ? `${tool}:${text}` : `${tag}:${tool}:${text}`;
  return { content: [{ type: "text", text: echoed }] };
}

// How long `STUB_DELAY_SECONDS` holds back the answer to a `tools/call`.
function callDelaySeconds(): number {
  const seconds = Number(process.env.STUB_DELAY_SECONDS ?? "0");
  if (!Number.isFinite(seconds)) {
    throw new Error("STUB_DELAY_SECONDS is not a number");
  }

  return seconds;
}

function resultFor(method: unknown, params: unknown, tool: string): unknown {
  switch (method) {
    case "initialize":
      return initializeResult(params);
    case "tools/list":
      return toolsListResult(tool);
    case "tools/call":
      return callResult(params, tool);
    case "resources/list":
      return resourcesListResult();
    case "resources/read":
      return resourcesReadResult(params);
    default:
      return {};
  }
}

// Writes the whole environment of the stub, when a scenario asks for it.
function recordEnvironment(harness: string): void {
  const name = process.env.STUB_ENVIRONMENT_FILE;
  if (name === undefined || name === "") {
    return;
  }

  const lines = Object.entries(process.env).map(([variable, value]) => `${variable}=${value}\n`);
  writeFileSync(path.join(harness, name), lines.join(""));
}

// Ends the stub with its refusal, when a scenario gives it one.
function refuse(): void {
  const text = process.env.STUB_REFUSAL;
  if (text === undefined || text === "") {
    return;
  }

  writeSync(process.stderr.fd, `${text}\n`);
  process.exit(1);
}

// The scenario signals a connected server once the model script is ready.
// A receipt after the write lets even a silent channel prove the server sent it.
function armChannel(harness: string, content: string): void {
  const marker = path.join(harness, "send-channel");
  watchFile(marker, { interval: 50 }, (file) => {
    if (file.nlink === 0) {
      return;
    }

    unwatchFile(marker);
    const notification = {
      jsonrpc: "2.0",
      method: "notifications/claude/channel",
      params: { content },
    };
    process.stdout.write(`${JSON.stringify(notification)}\n`, () => {
      appendFileSync(path.join(harness, "channel-sent.jsonl"), `${JSON.stringify(content)}\n`);
    });
  });
}

// The stub: logs each message, answers each one that has an id, and leaves
// when its stdin closes.
function serve(plugin: string, server: string, tool: string): void {
  const home = process.env.HOME;
  if (home === undefined || home === "") {
    throw new Error("the MCP stub needs HOME to find its harness directory");
  }

  const harness = harnessDirectory(home);
  recordEnvironment(harness);
  refuse();
  if (process.env.STUB_CHANNEL !== undefined) {
    armChannel(harness, process.env.STUB_CHANNEL);
  }

  const log = path.join(harness, REQUESTS_FILE);
  const pidFile = path.join(harness, `mcp-stub-${process.pid}.pid`);
  writeFileSync(pidFile, `${process.pid}\n`, { flag: "wx" });
  const lines = createInterface({ input: process.stdin });
  lines.on("line", (line) => {
    if (line.trim() === "") {
      return;
    }

    const message = JSON.parse(line) as JsonRpcMessage;
    const notification = message.id === undefined;
    const record = {
      plugin,
      server,
      tool,
      notification,
      method: message.method,
      params: message.params,
    };
    appendFileSync(log, `${JSON.stringify(record)}\n`);
    if (!notification) {
      const result = resultFor(message.method, message.params, tool);
      const reply = `${JSON.stringify({ jsonrpc: "2.0", id: message.id, result })}\n`;
      const delaySeconds = message.method === "tools/call" ? callDelaySeconds() : 0;
      if (delaySeconds === 0) {
        process.stdout.write(reply);
      } else {
        setTimeout(() => process.stdout.write(reply), delaySeconds * 1000);
      }
    }
  });
  lines.on("close", () => {
    rmSync(pidFile, { force: true });
    process.exit(0);
  });
}

if (process.argv[1] === MCP_STUB_SERVER) {
  const [, , plugin, server, tool = ECHO_TOOL.name] = process.argv;
  if (plugin === undefined || server === undefined) {
    throw new Error("usage: mcp-stub-server.ts <plugin> <server>");
  }

  serve(plugin, server, tool);
}
