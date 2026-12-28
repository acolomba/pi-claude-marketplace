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
// This one claims a request only when it has something to judge. It then takes
// the claim of the next extension in the adapter's place and by the adapter's
// rule, so the user's permission extension is still asked. When another
// extension claims first, the adapter asks only that one.

import { AsyncLocalStorage } from "node:async_hooks";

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
    prefixedToolName: Type.Optional(Type.String()),
    origin: Type.String(),
    args: Type.Record(Type.String(), Type.Unknown()),
    claim: Type.Function([Type.Unknown()], Type.Boolean()),
    signal: Type.Optional(Type.Unknown()),
  }),
);

// The origins of a call that a tool call of Pi makes. The other ones are a script
// or another extension, and the page of an MCP app.
const TOOL_CALL_ORIGINS: ReadonlySet<string> = new Set(["direct", "proxy", "resource"]);

type ApprovalHandler = () => unknown;
type Claim = (handler: ApprovalHandler) => boolean;

/** A call that pi-mcp-adapter is about to make. */
export interface McpReachedCall {
  /** The adapter's id of the request. */
  readonly requestId: string;
  /** The name that the adapter knows the server under. */
  readonly server: string;
  /** The tool's own name, as the server gives it. */
  readonly tool: string;
  /** The name that the adapter shows of the tool, which a direct tool has in Pi. */
  readonly shownName?: string;
  readonly args: Record<string, unknown>;
  /** What the adapter says about who makes the call, such as `direct` or `proxy`. */
  readonly origin: string;
  /**
   * Whether a tool call of Pi makes the call, so that the model reads why it is
   * refused.
   */
  readonly isToolCall: boolean;
}

/**
 * Why a call is refused. The model reads the reason in the result of its tool call.
 * Another extension and the page of an MCP app get none, because a reason can quote a
 * hook, and nothing takes a saved secret out of what a page gets (D-PO5-06).
 */
export interface McpCallRefusal {
  readonly reason?: string;
}

/** Judges one call. It gives nothing for a call that may go on. */
export type McpCallCheck = () => Promise<McpCallRefusal | undefined>;

/** A call that no check judged, because the request could not be used. */
export type McpUncheckedCall =
  /** Another extension answered the request first or locked it, and the call has a check. */
  | { readonly cause: "answered"; readonly server: string }
  /**
   * The request has an unknown shape, so nothing tells whether the call has a check.
   * `server` is there when the request gives it.
   */
  | { readonly cause: "unreadable"; readonly server: string | undefined };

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

// The id of the request whose emit this extension last heard.
const heardRequest = new AsyncLocalStorage<string>();

/** What this extension can tell about the emit of a request, when another one claims it. */
interface RequestEmit {
  /** Whether the emit can still run. The adapter takes a claim only while it runs. */
  readonly canRun: () => boolean;
  /** Whether the code that asks belongs to the emit for certain. */
  readonly isAsking: () => boolean;
}

/**
 * Follows the emit of the request `requestId`. The first tick or microtask after it ends
 * it. An earlier listener can have a tick or a microtask before that one, but such code
 * keeps the context from before this listener, so it does not find the id. A listener
 * that is bound to a context of its own does not find it either.
 */
function emitOf(requestId: string): RequestEmit {
  let running = true;
  const end = (): void => {
    running = false;
  };

  heardRequest.enterWith(requestId);
  process.nextTick(end);
  queueMicrotask(end);
  return { canRun: () => running, isAsking: () => heardRequest.getStore() === requestId };
}

// The answer of `handler`, but its permission does not count. The adapter then follows
// its own rules.
async function withoutPermission(handler: ApprovalHandler): Promise<unknown> {
  const answer = await handler();
  return answer === "allow_once" || answer === "allow_for_session" ? "abstain" : answer;
}

// Whether the user stopped the call. The adapter then waits for no answer anymore.
function isStopped({ signal }: { readonly signal?: unknown }): boolean {
  return signal instanceof AbortSignal && signal.aborted;
}

/**
 * Claims `request` for `answer`, and gives `answer` the handler of the next extension
 * that claims it. The next claim must reach this extension, so a request whose `claim`
 * cannot be replaced is not claimed at all: a denial of that extension would be lost.
 * When it is not certain that the adapter would take the claim, a denial counts and a
 * permission does not.
 */
function claimWithNext(
  request: { readonly requestId: string; claim: Claim },
  answer: (next: ApprovalHandler) => Promise<unknown>,
): boolean {
  const { claim } = request;
  const emit = emitOf(request.requestId);
  let next: ApprovalHandler | undefined;
  const claimNext: Claim = (handler) => {
    if (next !== undefined || !emit.canRun()) {
      return false;
    }

    next = emit.isAsking() ? handler : () => withoutPermission(handler);
    return true;
  };

  if (!Reflect.set(request, "claim", claimNext) || request.claim !== claimNext) {
    return false;
  }

  if (claim.call(request, () => answer(() => (next === undefined ? "abstain" : next())))) {
    return true;
  }

  request.claim = claim;
  return false;
}

// Reports the request `request` of an unknown shape. A call of this extension itself
// never has a check.
function reportUnreadable(
  request: unknown,
  onUnchecked: ((call: McpUncheckedCall) => void) | undefined,
): void {
  const { serverName, origin } = (
    typeof request === "object" && request !== null ? request : {}
  ) as { readonly serverName?: unknown; readonly origin?: unknown };
  if (typeof origin !== "string" || !isOwnMcpCall(origin)) {
    onUnchecked?.({
      cause: "unreadable",
      server: typeof serverName === "string" ? serverName : undefined,
    });
  }
}

/**
 * D-PO5-04: asks `checkFor` about every call that pi-mcp-adapter is about to
 * make, except the calls of this extension itself (`callMcpTool`), and refuses
 * a call that its check refuses. A call with no check, and one that its check
 * lets go on, follows the adapter's own rules and the answer of the next
 * extension that claims the request. `onUnchecked` hears of a call whose request
 * could not be used. Such a call goes on.
 */
export function onMcpToolReached(
  events: PiEventSource,
  checkFor: (call: McpReachedCall) => McpCallCheck | undefined,
  onUnchecked?: (call: McpUncheckedCall) => void,
): void {
  events.on(APPROVAL_CHANNEL, (request) => {
    if (!REQUEST_VALIDATOR.Check(request)) {
      hookDebugLog("mcp-approval: a request of an unknown shape is not checked", "mcp");
      reportUnreadable(request, onUnchecked);
      return;
    }

    const { requestId, serverName: server, originalToolName: tool, args, origin } = request;
    const { prefixedToolName: shownName } = request;
    if (isOwnMcpCall(origin)) {
      return;
    }

    const isToolCall = TOOL_CALL_ORIGINS.has(origin);
    const check = checkOrFailure(checkFor, {
      requestId,
      server,
      tool,
      ...(shownName !== undefined && { shownName }),
      args,
      origin,
      isToolCall,
    });
    if (check === undefined) {
      return;
    }

    const claimed = claimWithNext(request, async (next) => {
      const refusal = await refusalOf(check);
      if (refusal === undefined) {
        return isStopped(request) ? "deny" : next();
      }

      const { reason } = refusal;
      return reason === undefined || !isToolCall ? "deny" : { decision: "deny", reason };
    });
    if (!claimed) {
      hookDebugLog(
        `mcp-approval: no hook judges a call to ${server}, because another extension answers its request or locked it`,
        "mcp",
      );
      onUnchecked?.({ cause: "answered", server });
    }
  });
}
