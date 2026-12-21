import {
  hookDestination,
  resolvedAddressRefusal,
} from "../../domain/components/hooks/http-address.ts";
import { allowsHttpHook } from "../../domain/components/hooks/http-allowlist.ts";
import { loadHttpHookLists } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { withHookDeadline } from "./abort.ts";
import { redactHttpHookText } from "./hook-labels.ts";
import { buildPayload } from "./hook-payload.ts";
import { httpHookHeaders } from "./http-headers.ts";
import { serializeWithTruncation } from "./spawn-helpers.ts";
import { ceilingBound, collectStreamText } from "./stream-text.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";
import { normalizeClaudeStdout } from "./wire-protocol.ts";

import type { HttpHookLists } from "../../persistence/config-merge.ts";
import type { HttpHookRequest, HttpHookReply } from "../../platform/http-hook-request.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/** A dispatch can share one settings read without changing the routing entry. */
export interface HookInvocation extends RoutingEntry {
  readonly readHttpLists?: () => Promise<HttpHookLists>;
}

/** Reads the settings for a single HTTP dispatch, including only a trusted project. */
export function readHttpPolicy(runtime: HooksRuntime, cwd: string): Promise<HttpHookLists> {
  return loadHttpHookLists(
    locationsFor("user", cwd),
    runtime.isProjectTrusted(cwd) ? locationsFor("project", cwd) : undefined,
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

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    ("continue" in parsed && typeof parsed.continue !== "boolean")
  ) {
    return undefined;
  }

  return parsed;
}

function policyFailure(error: string): HookExecResult {
  hookDebugLog(`http: ${error}`);
  return { kind: "noop", failure: { kind: "http", error } };
}

// A transport error can quote a header value or text chosen by the peer.
function requestError(error: unknown): string {
  if (error instanceof Error) {
    switch (error.message) {
      case "Invalid HTTP hook proxy configuration":
      case "HTTP hook proxy tunnel failed":
      case "HTTP hook response exceeded the text limit":
      case "socket hang up":
        return error.message;
      default:
        break;
    }
  }

  return "HTTP hook request failed";
}

function authorize(entry: HookInvocation, lists: HttpHookLists, env: NodeJS.ProcessEnv) {
  const declared = entry.handlerDecl.url;
  if (typeof declared !== "string" || !URL.canParse(declared)) {
    return policyFailure("Invalid HTTP hook URL");
  }

  if (lists.status === "unreadable") {
    return policyFailure(`HTTP hook blocked: cannot read ${lists.scope} ${lists.file}`);
  }

  const url = new URL(declared);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return policyFailure("Unsupported HTTP hook protocol");
  }

  if (!allowsHttpHook(url, lists.urls)) {
    const refusal = `HTTP hook blocked: ${declared} does not match any pattern in allowedHttpHookUrls`;
    return policyFailure(redactHttpHookText(refusal, declared));
  }

  const headers = httpHookHeaders(entry.handlerDecl, lists.envVars, env);
  if (headers === undefined) {
    return policyFailure("Invalid HTTP hook headers or allowedEnvVars");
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
    let refusal: string | undefined;
    try {
      const generation = runtime.currentGeneration();
      const trusted = runtime.isProjectTrusted(ctx.cwd);
      if (entry.scope === "project" && !trusted) {
        return { kind: "noop" };
      }

      const lists = await (entry.readHttpLists?.() ?? readHttpPolicy(runtime, ctx.cwd));
      if (
        ctx.signal?.aborted ||
        generation !== runtime.currentGeneration() ||
        trusted !== runtime.isProjectTrusted(ctx.cwd)
      ) {
        return { kind: "noop" };
      }

      const target = authorize(entry, lists, ports.proxyEnv);
      if ("kind" in target) {
        return target;
      }

      const { url, headers, declared } = target;
      const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
      const context = buildTranslationContext(ctx, childHookIdentityOf(identity));
      const body = serializeWithTruncation(buildPayload(entry.claudeEvent, event, context));
      const reply = await withHookDeadline(hookBudget(entry), ctx.signal, (signal) =>
        ports.request({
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
            refusal = resolvedAddressRefusal(name, address);
            return refusal;
          },
          collect: collectStreamText,
          limit: ceilingBound("stdout", entry.pluginId).limit,
        }),
      );
      if (reply === "cancelled") {
        return { kind: "noop" };
      }

      if (reply === "timeout") {
        return policyFailure("Hook cancelled");
      }

      if (reply.status < 200 || reply.status >= 300) {
        return policyFailure(redactHttpHookText(`HTTP ${reply.status} from ${declared}`, declared));
      }

      const parsed = responseObject(reply.body);
      return parsed === undefined
        ? policyFailure("Invalid HTTP hook response")
        : normalizeClaudeStdout(parsed, entry.claudeEvent);
    } catch (error: unknown) {
      const cause =
        error instanceof Error && error.message === refusal ? refusal : requestError(error);
      return policyFailure(redactHttpHookText(cause, entry.handlerDecl.url));
    }
  };
}
