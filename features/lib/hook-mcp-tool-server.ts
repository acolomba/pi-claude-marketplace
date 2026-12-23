/**
 * @fileoverview The stdio MCP server that stands in for a server a user
 * configured in Pi's `mcp.json`, with one tool whose name it is given
 * (D-P5-09).
 *
 * Pi's built-in MCP starts it with Node and the tool name as its one
 * argument, and talks newline-delimited JSON-RPC over its stdin and stdout.
 * It answers `initialize` with the client's protocol version, lists the one
 * tool, which takes a string `text`, and answers a `tools/call` with
 * `<tool>:<text>`. Calls for `redact`, `image`, and `fail` return distinct
 * fixture payloads. When started for a plugin, it writes the same request and
 * process records as the plugin stub, each request record naming its tool,
 * so listing waits and cleanup remain deterministic. A direct Pi server needs
 * neither record. The server exits when Pi closes its stdin.
 *
 * A server started for a plugin can also give scripted answers. A scenario
 * writes them with `writeStubAnswers` to `<harness dir>/mcp-stub-answers.json`,
 * which holds one list for each `<plugin>/<server>`. The nth `tools/call` of
 * the server gets the nth answer of its list, and the last answer repeats. The
 * server counts the calls in the request records, so a restarted server goes
 * on where the last one stopped. A server of the user takes part when its
 * launch names `user` as the plugin.
 */

import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

/** The absolute path of this file, which Pi's `mcp.json` runs with Node. */
export const HOOK_MCP_TOOL_SERVER = fileURLToPath(import.meta.url);

// The protocol version the server answers when a client names none.
const DEFAULT_PROTOCOL = "2025-06-18";
const TINY_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQI12P4z8DwHwAFAAH/cpxSZwAAAABJRU5ErkJggg==";

const REQUESTS_FILE = "mcp-stub-requests.jsonl";
const ANSWERS_FILE = "mcp-stub-answers.json";

/** One scripted answer of the hooks' stub MCP server to a `tools/call`. */
export interface StubAnswer {
  /** The whole text of the answer. */
  readonly text?: string;
  /** The length of a text of `x` characters that stands in for `text`. */
  readonly characters?: number;
  /** The whole result of the tool call, in place of one text part. */
  readonly result?: Readonly<Record<string, unknown>>;
  /** Whether the answer is an error result. */
  readonly error?: boolean;
  /** How long the server waits before it sends this answer. */
  readonly delaySeconds?: number;
}

type StubAnswers = Readonly<Record<string, readonly StubAnswer[]>>;

// The server's plugin and name, and the harness directory of its records.
interface Recording {
  readonly harness: string;
  readonly plugin: string;
  readonly server: string;
}

type Fields = Readonly<Record<string, unknown>>;

// Answers one request to the server whose tool is `tool`.
type Handler = (tool: string, params: Fields) => unknown;

// The members of a JSON object, or none for any other value.
function fieldsOf(value: unknown): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(Object.entries(value));
}

const HANDLERS = new Map<string, Handler>([
  [
    "initialize",
    (_tool, params) => ({
      protocolVersion:
        typeof params.protocolVersion === "string" ? params.protocolVersion : DEFAULT_PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: "hook-mcp-tool-server", version: "1.0.0" },
    }),
  ],
  [
    "tools/list",
    (tool) => ({
      tools: [
        {
          name: tool,
          description: "Answers with its own name and the text it is given.",
          inputSchema: {
            type: "object",
            properties: { text: { type: "string" } },
            required: ["text"],
          },
        },
      ],
    }),
  ],
  [
    "tools/call",
    (tool, params) => {
      const { text } = fieldsOf(params.arguments);
      if (text === "redact") {
        return {
          content: [{ type: "text", text: "CONTENT_SECRET" }],
          structuredContent: { secret: "STRUCTURED_SECRET" },
        };
      }

      if (text === "image") {
        return {
          content: [
            { type: "text", text: "ORIGINAL_IMAGE_TEXT" },
            { type: "image", data: TINY_PNG, mimeType: "image/png" },
          ],
          structuredContent: { secret: "ORIGINAL_IMAGE_SECRET" },
        };
      }

      if (text === "fail") {
        return { content: [{ type: "text", text: "echo:fail" }], isError: true };
      }

      return {
        content: [{ type: "text", text: `${tool}:${typeof text === "string" ? text : ""}` }],
      };
    },
  ],
]);

// The answers of `<harness>/mcp-stub-answers.json`, which only
// `writeStubAnswers` writes, or none when no scenario scripted one.
function readStubAnswers(harness: string): StubAnswers {
  const file = path.join(harness, ANSWERS_FILE);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as StubAnswers) : {};
}

/**
 * Scripts the answers of the server `server` of the plugin `plugin` in the
 * harness directory `harness`: the nth `tools/call` that the server receives
 * gets the nth of `answers`, and the last one repeats. The answers of every
 * other server stay as they were.
 */
export async function writeStubAnswers(
  harness: string,
  plugin: string,
  server: string,
  answers: readonly StubAnswer[],
): Promise<void> {
  const scripted = { ...readStubAnswers(harness), [`${plugin}/${server}`]: answers };
  await writeFile(path.join(harness, ANSWERS_FILE), `${JSON.stringify(scripted)}\n`);
}

// Appends the request record of `message`, which the tool `tool` received.
function recordRequest(
  { harness, plugin, server }: Recording,
  tool: string,
  message: Fields,
): void {
  const record = {
    plugin,
    server,
    tool,
    notification: !Object.hasOwn(message, "id"),
    method: message.method,
    params: message.params,
  };
  appendFileSync(path.join(harness, REQUESTS_FILE), `${JSON.stringify(record)}\n`);
}

// The scripted answer to the latest recorded `tools/call` of the server, or
// undefined when no scenario scripted its answers.
function scriptedAnswer({ harness, plugin, server }: Recording): StubAnswer | undefined {
  const answers = readStubAnswers(harness)[`${plugin}/${server}`];
  if (answers === undefined) {
    return undefined;
  }

  const calls = readFileSync(path.join(harness, REQUESTS_FILE), "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => fieldsOf(JSON.parse(line)))
    .filter(
      (request) =>
        request.plugin === plugin && request.server === server && request.method === "tools/call",
    ).length;
  return answers[calls - 1] ?? answers.at(-1);
}

function answerResult(answer: StubAnswer): Fields {
  if (answer.result !== undefined) {
    return answer.result;
  }

  const text = answer.text ?? "x".repeat(answer.characters ?? 0);
  return {
    content: [{ type: "text", text }],
    ...(answer.error === true ? { isError: true } : {}),
  };
}

// Sends the reply to one message, after the delay of its scripted answer. A
// notification, which has no id, gets no reply.
function answerMessage(tool: string, message: Fields, recording?: Recording): void {
  if (!Object.hasOwn(message, "id")) {
    return;
  }

  const answer =
    recording !== undefined && message.method === "tools/call"
      ? scriptedAnswer(recording)
      : undefined;
  const handler = typeof message.method === "string" ? HANDLERS.get(message.method) : undefined;
  const result =
    answer === undefined ? (handler?.(tool, fieldsOf(message.params)) ?? {}) : answerResult(answer);
  const reply = `${JSON.stringify({ jsonrpc: "2.0", id: message.id, result })}\n`;
  if (answer?.delaySeconds === undefined) {
    process.stdout.write(reply);
    return;
  }

  setTimeout(() => process.stdout.write(reply), answer.delaySeconds * 1000);
}

// Splits stdin into lines across chunk borders, answers each message that
// has an id, and exits when stdin ends.
function serve(tool: string, plugin?: string, server?: string): void {
  const home = process.env.HOME;
  const recording =
    home === undefined || plugin === undefined || server === undefined
      ? undefined
      : { harness: harnessDirectory(home), plugin, server };
  const pidFile =
    recording === undefined
      ? undefined
      : path.join(recording.harness, `mcp-stub-${process.pid}.pid`);
  if (pidFile !== undefined) {
    writeFileSync(pidFile, `${process.pid}\n`, { flag: "wx" });
  }

  let partial = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk: string) => {
    const lines = `${partial}${chunk}`.split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines.filter((item) => item.trim() !== "")) {
      const message = fieldsOf(JSON.parse(line));
      if (recording !== undefined) {
        recordRequest(recording, tool, message);
      }

      answerMessage(tool, message, recording);
    }
  });
  process.stdin.on("end", () => {
    if (pidFile !== undefined) {
      rmSync(pidFile, { force: true });
    }

    process.exit(0);
  });
}

if (process.argv[1] === HOOK_MCP_TOOL_SERVER) {
  const [tool, plugin, server] = process.argv.slice(2);
  if (tool === undefined) {
    throw new Error("usage: hook-mcp-tool-server.ts <tool> [plugin server]");
  }

  serve(tool, plugin, server);
}
