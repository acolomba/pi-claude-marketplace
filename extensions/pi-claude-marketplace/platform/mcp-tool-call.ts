// platform/mcp-tool-call.ts
//
// D-RG14-01: the client of pi-mcp-adapter's tool call on Pi's shared event bus.
// The adapter is a soft dependency and is never imported, so its channel and
// version are literals here and nowhere else.
//
// The adapter puts a promise on the request object during the emit. A request
// that gets none was not received. The peer can change, so its answer is
// checked against a schema, and nothing it does makes the call reject (NFR-2).
// The text of its errors can quote a server, so only a code leaves this module.

import { AsyncLocalStorage } from "node:async_hooks";

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { PiEventBus } from "./pi-api.ts";

const TOOL_CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const TOOL_CALL_VERSION = 1;

const ANSWER_VALIDATOR = Compile(
  Type.Union([
    Type.Object({
      ok: Type.Literal(true),
      result: Type.Object({
        content: Type.Array(
          Type.Object({ type: Type.String(), text: Type.Optional(Type.String()) }),
        ),
        details: Type.Optional(Type.Unknown()),
      }),
    }),
    Type.Object({ ok: Type.Literal(false), error: Type.Object({ message: Type.String() }) }),
  ]),
);

// D-PO5-04: the call of this extension that the running code belongs to. Work that the
// adapter starts for a call and that goes on after it, such as the server of an MCP
// app's page, still finds the call here. So the call says whether it is `live`.
const ownCall = new AsyncLocalStorage<{ live: boolean }>();

// The origin that the adapter gives every call that came over its event.
const EVENT_CALL_ORIGIN = "script";

/**
 * D-PO5-04: whether a call with the origin `origin` is the one that `callMcpTool`
 * makes, when the adapter asks about it. An `mcp_tool` hook makes such a call, and no
 * hook judges it, so a hook cannot start itself.
 */
export function isOwnMcpCall(origin: string): boolean {
  return origin === EVENT_CALL_ORIGIN && ownCall.getStore()?.live === true;
}

/** How a tool call ended. A `failed` call gives a code and never the peer's text. */
export type McpToolAnswer =
  | {
      readonly kind: "result";
      readonly content: readonly { readonly type: string; readonly text?: string }[];
      readonly details?: unknown;
    }
  | {
      readonly kind: "failed";
      readonly cause: "tool-error" | "not-connected" | "call-failed";
      readonly code: string;
    }
  | { readonly kind: "unanswered" };

const CALL_ERROR = /^MCP tool call failed: ([a-z_]+)$/u;

const NOT_CONNECTED_CODES: ReadonlySet<string> = new Set([
  "server_not_found",
  "server_disabled",
  "server_backoff",
  "connect_failed",
  "auth_required",
]);

const SESSION_ERRORS = [
  { pattern: /^MCP runtime tool calls require an active Pi session$/u, code: "no_session" },
  { pattern: /^MCP initialization is still in progress after \d+ms$/u, code: "still_starting" },
  { pattern: /^MCP is not initialized$/u, code: "not_initialized" },
];

function callFailed(code: string): McpToolAnswer {
  return { kind: "failed", cause: "call-failed", code };
}

function failureOf(message: string): McpToolAnswer {
  const code = CALL_ERROR.exec(message)?.[1];
  if (code === "tool_error") {
    return { kind: "failed", cause: "tool-error", code };
  }

  if (code !== undefined) {
    return NOT_CONNECTED_CODES.has(code)
      ? { kind: "failed", cause: "not-connected", code }
      : callFailed(code);
  }

  const session = SESSION_ERRORS.find(({ pattern }) => pattern.test(message));
  return session === undefined
    ? callFailed("unrecognized_error")
    : { kind: "failed", cause: "not-connected", code: session.code };
}

function readAnswer(answer: unknown): McpToolAnswer {
  try {
    if (!ANSWER_VALIDATOR.Check(answer)) {
      return callFailed("bad_answer");
    }

    return answer.ok ? { ...answer.result, kind: "result" } : failureOf(answer.error.message);
  } catch {
    // A getter of the answer can throw.
    return callFailed("bad_answer");
  }
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  );
}

/**
 * D-RG14-01: calls `tool` of `server`, the name that pi-mcp-adapter knows the
 * server under, with `args`. It never rejects. The adapter takes no cancel
 * signal, so a caller that stops waiting does not stop the server.
 */
export async function callMcpTool(
  bus: PiEventBus,
  call: { readonly server: string; readonly tool: string; readonly args: unknown },
): Promise<McpToolAnswer> {
  const own = { live: true };
  try {
    return await ownCall.run(own, () => emitCall(bus, call));
  } finally {
    own.live = false;
  }
}

async function emitCall(
  bus: PiEventBus,
  {
    server,
    tool,
    args,
  }: { readonly server: string; readonly tool: string; readonly args: unknown },
): Promise<McpToolAnswer> {
  const request: {
    version: number;
    tool: string;
    args: unknown;
    server: string;
    result?: unknown;
  } = { version: TOOL_CALL_VERSION, tool, args, server };
  let pending: PromiseLike<unknown>;
  try {
    bus.emit(TOOL_CALL_CHANNEL, request);
    const { result } = request;
    if (!isPromiseLike(result)) {
      return { kind: "unanswered" };
    }

    pending = result;
  } catch {
    return { kind: "unanswered" };
  }

  let answer: unknown;
  try {
    answer = await pending;
  } catch {
    return callFailed("rejected");
  }

  return readAnswer(answer);
}
