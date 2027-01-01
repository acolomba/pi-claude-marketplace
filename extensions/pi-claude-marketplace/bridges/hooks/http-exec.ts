import { randomUUID } from "node:crypto";

import {
  hookDestination,
  resolvedAddressRefusal,
} from "../../domain/components/hooks/http-address.ts";
import { allowsHttpHook } from "../../domain/components/hooks/http-allowlist.ts";
import { loadHttpHookLists } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { withHookDeadline } from "./abort.ts";
import { capHookContext } from "./context-cap.ts";
import { endedResult, requestFailure } from "./ended-result.ts";
import { redactHttpHookText } from "./hook-labels.ts";
import { saveHookOutput } from "./hook-output-files.ts";
import { buildPayload } from "./hook-payload.ts";
import { httpHookHeaders } from "./http-headers.ts";
import { serializeWithTruncation } from "./spawn-helpers.ts";
import { ceilingBound, collectStreamText } from "./stream-text.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";
import { normalizeClaudeStdout } from "./wire-protocol.ts";

import type { HttpHookLists } from "../../persistence/config-merge.ts";
import type { HttpHookRequest, HttpHookReply } from "../../platform/http-hook-request.ts";
import type {
  AgentBeforeSettleEvent,
  ExtensionAPI,
  ExtensionContext,
} from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HookExitFacts } from "./on-failure.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/** A dispatch can share one settings read without changing the routing entry. */
export interface HookInvocation extends RoutingEntry {
  readonly readHttpLists?: () => Promise<HttpHookLists>;
  /** Only the acting session's prompt can inspect this pre-filter boundary preview. */
  readonly promptHistory?: Readonly<AgentBeforeSettleEvent["context"]["llmMessages"]>;
  /** Holds the provider slot until the result settles, even after the deadline. */
  readonly trackPrompt?: (pending: Promise<unknown>) => void;
  /** Whether the agent may still start or return a verdict for this dispatch. */
  readonly isCurrentRegistration?: () => boolean;
  /** Recheck file ownership, session lifetime and trust after asynchronous preparation. */
  readonly isCurrentFileEvent?: () => boolean;
}

/**
 * Reads the settings for a single HTTP dispatch, including only a trusted
 * project. A foreground child reads the main session's project (D-FCH-02).
 */
export function readHttpPolicy(runtime: HooksRuntime, cwd: string): Promise<HttpHookLists> {
  const projectFolder = runtime.projectFolder(cwd);
  return loadHttpHookLists(
    locationsFor("user", projectFolder),
    runtime.isProjectTrusted(cwd) ? locationsFor("project", projectFolder) : undefined,
  );
}

/** Network operations supplied by the handler router. */
export interface HttpPorts {
  readonly request: (input: HttpHookRequest) => Promise<HttpHookReply>;
  readonly resolve: HttpHookRequest["resolve"];
  readonly proxyEnv: NodeJS.ProcessEnv;
}

function hookBudget(entry: RoutingEntry): number {
  return resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    lane: "blocking",
    handlerType: "http",
  });
}

function responseObject(body: string): object | undefined {
  if (body.trim() === "") {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return undefined;
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return undefined;
  }

  return parsed;
}

function observeOnly(entry: RoutingEntry): boolean {
  const event = entry.claudeEvent;
  return (
    event === "Notification" ||
    event === "InstructionsLoaded" ||
    event === "StopFailure" ||
    event === "SessionEnd"
  );
}

const FAILURE_LIMIT = 200;

// Leave the reason intact when the destination crowds it out of the notice.
function boundedRefusal(message: string, destination: string, url?: URL): string {
  const available = FAILURE_LIMIT - (message.length - destination.length);
  const label = url ? redactHttpHookText(destination, destination) : destination;
  if (label.length <= available) {
    return message;
  }

  const compact = url ? `${url.origin}/` : label;
  return message.replace(destination, () => `${compact.slice(0, available - 1)}…`);
}

function httpFailure(
  entry: RoutingEntry,
  cause: string,
  timedOut = false,
  errorClass?: string,
): HookExecResult {
  const error = redactHttpHookText(cause, entry.handlerDecl.url).slice(0, FAILURE_LIMIT);
  const suffix = errorClass === undefined ? "" : ` (${errorClass})`;
  hookDebugLog(`http: ${error}${suffix}`);
  const failure: HookExecResult = { kind: "noop", failure: { kind: "http", error } };
  const facts = {
    startFailed: true,
    timedOut,
    exitCode: null,
    stdout: "",
    stderr: timedOut ? "" : error,
  };
  return requestFailure(entry, facts, failure);
}

async function withCappedContext(
  entry: RoutingEntry,
  projectFolder: string,
  decision: HookExecResult,
): Promise<HookExecResult> {
  if (decision.additionalContext === undefined) {
    return decision;
  }

  const additionalContext = await capHookContext(
    decision.additionalContext,
    "additionalContext",
    async (text) => {
      try {
        return await saveHookOutput(
          locationsFor(entry.scope, projectFolder),
          randomUUID(),
          "additionalContext",
          text,
        );
      } catch {
        throw new Error("Cannot save HTTP hook output");
      }
    },
  );
  return { ...decision, additionalContext };
}

async function readReply(
  entry: RoutingEntry,
  projectFolder: string,
  reply: HttpHookReply,
  declared: string,
): Promise<HookExecResult> {
  if (reply.status < 200 || reply.status >= 300) {
    return httpFailure(entry, `HTTP ${reply.status} from ${declared}`);
  }

  const parsed = responseObject(reply.body);
  const decision =
    parsed === undefined ? undefined : normalizeClaudeStdout(parsed, entry.claudeEvent);
  if (decision === undefined || (decision.kind === "noop" && decision.failure !== undefined)) {
    return httpFailure(entry, "Invalid HTTP hook response");
  }

  const facts: HookExitFacts = {
    startFailed: false,
    timedOut: false,
    exitCode: 0,
    stdout: reply.body,
    stderr: "",
  };
  const answer: HookExecResult = observeOnly(entry)
    ? { kind: "noop" }
    : await withCappedContext(entry, projectFolder, decision);
  return endedResult(entry, facts, answer, undefined);
}

// A transport error can quote a header value or text chosen by the peer. An
// error code such as ECONNREFUSED holds neither, so the failure can name it.
function requestError(
  error: unknown,
  refusal: string | undefined,
): { cause: string; errorClass?: string } {
  if (error instanceof Error) {
    if (error.message === refusal) {
      return { cause: refusal };
    }

    switch (error.message) {
      case "Invalid HTTP hook proxy configuration":
      case "HTTP hook proxy tunnel failed":
      case "HTTP hook response exceeded the text limit":
      case "socket hang up":
        return { cause: error.message };
      default:
        break;
    }

    if ("code" in error && typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)) {
      return { cause: `HTTP hook request failed (${error.code})` };
    }
  }

  const errorClass = error instanceof Error ? error.constructor.name : typeof error;
  return { cause: "HTTP hook request failed", errorClass };
}

function authorize(entry: HookInvocation, lists: HttpHookLists, env: NodeJS.ProcessEnv) {
  const declared = entry.handlerDecl.url;
  if (typeof declared !== "string" || !URL.canParse(declared)) {
    return httpFailure(entry, "Invalid HTTP hook URL");
  }

  if (lists.status === "unreadable") {
    return httpFailure(entry, `HTTP hook blocked: cannot read ${lists.scope} ${lists.file}`);
  }

  const url = new URL(declared);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return httpFailure(entry, "Unsupported HTTP hook protocol");
  }

  // Node sends port zero requests to the protocol's default port.
  if (url.port === "0") {
    return httpFailure(entry, "HTTP hook blocked: port 0 is not a valid destination");
  }

  if (!allowsHttpHook(url, lists.urls)) {
    const refusal = `HTTP hook blocked: ${declared} does not match any pattern in allowedHttpHookUrls`;
    return httpFailure(entry, boundedRefusal(refusal, declared, url));
  }

  const headers = httpHookHeaders(entry.handlerDecl, lists.envVars, env);
  if (headers === undefined) {
    return httpFailure(entry, "Invalid HTTP hook headers or allowedEnvVars");
  }

  return { url, headers, declared };
}

/** Builds the blocking HTTP executor with an explicit request adapter and resolver. */
export function dispatchHttpHook(ports: HttpPorts) {
  return async (
    entry: HookInvocation,
    event: unknown,
    ctx: ExtensionContext,
    _pi: ExtensionAPI | undefined,
    runtime: HooksRuntime,
  ): Promise<HookExecResult> => {
    // Pi invalidates a context at a reload or a session switch, and then a
    // read of it throws.
    let caller: AbortSignal | undefined;
    let trusted: boolean;
    try {
      caller = ctx.signal;
      trusted = runtime.isProjectTrusted(ctx.cwd);
    } catch {
      return { kind: "noop" };
    }

    const generation = runtime.currentGeneration();
    function stale(): boolean {
      try {
        return (
          caller?.aborted === true ||
          entry.isCurrentFileEvent?.() === false ||
          generation !== runtime.currentGeneration() ||
          trusted !== runtime.isProjectTrusted(ctx.cwd)
        );
      } catch {
        return true;
      }
    }

    let refusal: string | undefined;
    try {
      if (entry.claudeEvent === "SessionStart" || (entry.scope === "project" && !trusted)) {
        return { kind: "noop" };
      }

      const exchange = await withHookDeadline(hookBudget(entry), caller, async (signal) => {
        const lists = await (entry.readHttpLists?.() ?? readHttpPolicy(runtime, ctx.cwd));
        if (signal.aborted || stale()) {
          return { kind: "noop" } as const;
        }

        const target = authorize(entry, lists, ports.proxyEnv);
        if ("kind" in target) {
          return target;
        }

        const { url, headers } = target;
        const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
        const context = buildTranslationContext(
          ctx,
          childHookIdentityOf(identity),
          entry.sessionInput,
        );
        const body = serializeWithTruncation(buildPayload(entry.claudeEvent, event, context));
        const reply = await ports.request({
          url,
          body,
          headers,
          signal,
          proxyEnv: ports.proxyEnv,
          destination: (destination) => {
            const route = hookDestination(destination);
            refusal = route.refusal;
            return route;
          },
          resolve: ports.resolve,
          refusal: (name, address) => {
            const reason = resolvedAddressRefusal(name, address);
            refusal = reason === undefined ? undefined : boundedRefusal(reason, name);
            return refusal;
          },
          collect: collectStreamText,
          limit: ceilingBound("stdout", entry.pluginId).limit,
        });
        return { reply, declared: target.declared };
      });
      if (exchange === "cancelled" || stale()) {
        return { kind: "noop" };
      }

      if (exchange === "timeout") {
        return httpFailure(entry, "Hook cancelled", true);
      }

      if ("kind" in exchange) {
        return exchange;
      }

      const decision = await readReply(
        entry,
        runtime.projectFolder(ctx.cwd),
        exchange.reply,
        exchange.declared,
      );
      return stale() ? { kind: "noop" } : decision;
    } catch (error: unknown) {
      if (stale()) {
        return { kind: "noop" };
      }

      const { cause, errorClass } = requestError(error, refusal);
      return httpFailure(entry, cause, false, errorClass);
    }
  };
}
