// platform/mcp-approval.ts
//
// D-PO5-04: the extension's reader of pi-mcp-adapter's approval requests on
// Pi's shared event bus. The adapter sends one just before it calls a server,
// for every call: of a direct tool, through a proxy tool, from another
// extension, and from the page of an MCP app. The request holds the server and
// the tool's own name, which nothing before the call shows for certain.
//
// The adapter is a soft dependency and is never imported, so its channel is a
// literal here and nowhere else. The peer can change, so a request is checked
// against a schema. The listener never throws: Pi's bus prints a throw to
// stderr (IL-2).
//
// The adapter lets one extension answer a request: the first that claims it.
// This one claims a request only when it has something to judge, and it passes
// a later claim on to the adapter's rules, so the user's permission extension
// is still asked. When another extension claims first, the adapter asks only
// that one.

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import { isOwnMcpCall } from "./mcp-tool-call.ts";

import type { PiEventSource } from "./pi-api.ts";

const APPROVAL_CHANNEL = "pi-mcp-adapter:tool-approval-request";

const REQUEST_VALIDATOR = Compile(
  Type.Object({
    requestId: Type.String(),
    serverName: Type.String(),
    originalToolName: Type.String(),
    origin: Type.String(),
    args: Type.Record(Type.String(), Type.Unknown()),
    claim: Type.Function([Type.Unknown()], Type.Boolean()),
  }),
);

// The origins of a call that a tool call of Pi makes. The other ones are a script
// or another extension, and the page of an MCP app.
const TOOL_CALL_ORIGINS: ReadonlySet<string> = new Set(["direct", "proxy", "resource"]);

type ApprovalHandler = () => unknown;

/** A call that pi-mcp-adapter is about to make. */
export interface McpReachedCall {
  /** The adapter's id of the request. */
  readonly requestId: string;
  /** The name that the adapter knows the server under. */
  readonly server: string;
  /** The tool's own name, as the server gives it. */
  readonly tool: string;
  readonly args: Record<string, unknown>;
  /** Whether a tool call of Pi makes the call. */
  readonly isToolCall: boolean;
}

/** Why a call is refused. Without a reason, the adapter says only that it is. */
export interface McpCallRefusal {
  readonly reason?: string;
}

/** Judges one call. It gives nothing for a call that may go on. */
export type McpCallCheck = () => Promise<McpCallRefusal | undefined>;

const FAILED_CHECK: McpCallRefusal = { reason: "The hooks for this call could not be checked." };

// A call whose check fails is refused, as Pi refuses a call whose `tool_call`
// handler throws.
async function refusalOf(check: McpCallCheck): Promise<McpCallRefusal | undefined> {
  try {
    return await check();
  } catch (error: unknown) {
    hookDebugLog(`mcp-approval: a check failed: ${errorMessage(error)}`, "mcp");
    return FAILED_CHECK;
  }
}

function checkOrFailure(
  checkFor: (call: McpReachedCall) => McpCallCheck | undefined,
  call: McpReachedCall,
): McpCallCheck | undefined {
  try {
    return checkFor(call);
  } catch (error: unknown) {
    return () => Promise.reject(new Error(errorMessage(error), { cause: error }));
  }
}

/**
 * D-PO5-04: asks `checkFor` about every call that pi-mcp-adapter is about to
 * make, except the calls of this extension itself (`callMcpTool`), and refuses
 * a call that its check refuses. A call with no check, and one that its check
 * lets go on, follows the adapter's own rules and the answer of the next
 * extension that claims the request.
 */
export function onMcpToolReached(
  events: PiEventSource,
  checkFor: (call: McpReachedCall) => McpCallCheck | undefined,
): void {
  events.on(APPROVAL_CHANNEL, (request) => {
    if (isOwnMcpCall() || !REQUEST_VALIDATOR.Check(request)) {
      return;
    }

    const { requestId, serverName: server, originalToolName: tool, args, origin } = request;
    const isToolCall = TOOL_CALL_ORIGINS.has(origin);
    const check = checkOrFailure(checkFor, { requestId, server, tool, args, isToolCall });
    if (check === undefined) {
      return;
    }

    let accepting = true;
    let next: ApprovalHandler | undefined;
    const claimed = request.claim(async () => {
      accepting = false;
      const refusal = await refusalOf(check);
      if (refusal === undefined) {
        return next === undefined ? "abstain" : next();
      }

      return refusal.reason === undefined ? "deny" : { decision: "deny", reason: refusal.reason };
    });
    if (!claimed) {
      hookDebugLog(`mcp-approval: another extension judges a call to ${server}`, "mcp");
      return;
    }

    (request as { claim: (handler: ApprovalHandler) => boolean }).claim = (handler) => {
      if (!accepting || next !== undefined) {
        return false;
      }

      next = handler;
      return true;
    };
  });
}
