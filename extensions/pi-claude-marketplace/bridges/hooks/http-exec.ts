import {
  hookDestination,
  resolvedAddressRefusal,
} from "../../domain/components/hooks/http-address.ts";
import { allowsHttpHook } from "../../domain/components/hooks/http-allowlist.ts";
import { loadHttpHookLists } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { buildPayload } from "./hook-payload.ts";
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

function hookSignal(entry: RoutingEntry, ctx: ExtensionContext): AbortSignal {
  const seconds = resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    lane: "blocking",
    handlerType: "http",
  });
  const timeout = AbortSignal.timeout(Math.min(2 ** 31 - 1, Math.ceil(seconds * 1000)));
  return ctx.signal === undefined ? timeout : AbortSignal.any([ctx.signal, timeout]);
}

function responseObject(body: string): object {
  if (body.trim() === "") {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error("Invalid HTTP hook response");
  }

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    ("continue" in parsed && typeof parsed.continue !== "boolean")
  ) {
    throw new Error("Invalid HTTP hook response");
  }

  return parsed;
}

function policyFailure(error: string): HookExecResult {
  hookDebugLog(`http: ${error}`);
  return { kind: "noop", failure: { kind: "http", error } };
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
    // The hook schema requires a string URL for HTTP handlers.
    const declared = entry.handlerDecl.url as string;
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

      if (lists.status === "unreadable") {
        return policyFailure(`HTTP hook blocked: cannot read ${lists.scope} ${lists.file}`);
      }

      const url = new URL(declared);
      if (!allowsHttpHook(url, lists.urls)) {
        const refusal = `HTTP hook blocked: ${declared} does not match any pattern in allowedHttpHookUrls`;
        return policyFailure(redactShownText(refusal, [declared]));
      }

      const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
      const context = buildTranslationContext(ctx, childHookIdentityOf(identity));
      const body = serializeWithTruncation(buildPayload(entry.claudeEvent, event, context));
      const reply = await ports.request({
        url,
        body,
        headers: {},
        signal: hookSignal(entry, ctx),
        proxyEnv: ports.proxyEnv,
        destination: hookDestination,
        resolve: ports.resolve,
        refusal: resolvedAddressRefusal,
        collect: collectStreamText,
        limit: ceilingBound("stdout", entry.pluginId).limit,
      });
      if (reply.status < 200 || reply.status >= 300) {
        throw new Error(`HTTP ${reply.status} from ${declared}`);
      }

      return normalizeClaudeStdout(responseObject(reply.body), entry.claudeEvent);
    } catch (error: unknown) {
      const message = redactShownText(errorMessage(error), [declared]);
      hookDebugLog(`http: ${message}`);
      return { kind: "noop", failure: { kind: "run", error: message } };
    }
  };
}
