import { randomUUID } from "node:crypto";

import {
  fillMcpToolInput,
  isMcpInputTooDeep,
} from "../../domain/components/hooks/mcp-tool-input.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { callMcpTool, type McpToolAnswer } from "../../platform/mcp-tool-call.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { withHookDeadline } from "./abort.ts";
import { capHookContext, type HookContextSource } from "./context-cap.ts";
import { endedResult } from "./ended-result.ts";
import { hookDisplayName } from "./hook-labels.ts";
import { saveHookOutput } from "./hook-output-files.ts";
import { buildPayload } from "./hook-payload.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";
import { parseHookStdout } from "./wire-protocol.ts";

import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

function failed(entry: RoutingEntry, code: string): HookExecResult {
  hookDebugLog(`mcp: ${entry.claudeEvent} ${hookDisplayName(entry.handlerDecl)}: ${code}`);
  return { kind: "noop" };
}

// The owner of a call, read before the first wait. Pi invalidates a context at
// a reload, so a read of it can throw.
function captureOwner(
  entry: RoutingEntry,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  runtime: HooksRuntime,
) {
  const { cwd, signal } = ctx;
  const session = ctx.sessionManager.getSessionId();
  const generation = runtime.currentGeneration();
  return {
    bus: pi.events,
    session,
    cwd,
    signal,
    current(): boolean {
      try {
        return (
          signal?.aborted !== true &&
          generation === runtime.currentGeneration() &&
          session === ctx.sessionManager.getSessionId() &&
          (entry.scope === "user" || (runtime.isProjectTrusted(cwd) && ctx.isProjectTrusted()))
        );
      } catch {
        return false;
      }
    },
  };
}

async function decisionOf(
  entry: RoutingEntry,
  cwd: string,
  { content }: Extract<McpToolAnswer, { kind: "result" }>,
): Promise<HookExecResult> {
  const stdout = content
    .filter(({ type }) => type === "text")
    .map(({ text }) => text)
    .join("\n");
  const facts = { startFailed: false, timedOut: false, exitCode: 0, stdout, stderr: "" };
  const parsed = parseHookStdout(0, stdout, "", entry.claudeEvent);
  const context = parsed.additionalContext;
  if (context === undefined) {
    return endedResult(entry, facts, parsed, undefined);
  }

  const source: HookContextSource = context === stdout.trim() ? "stdout" : "additionalContext";
  const additionalContext = await capHookContext(context, source, async (whole) => {
    try {
      return await saveHookOutput(locationsFor(entry.scope, cwd), randomUUID(), source, whole);
    } catch {
      throw new Error("Cannot save MCP tool hook output");
    }
  });
  return endedResult(entry, facts, { ...parsed, additionalContext }, undefined);
}

/**
 * D-RG14-01: calls the tool that an MCP tool hook names through
 * pi-mcp-adapter and reads the answer as a command hook's output. What a call
 * sent cannot be taken back, so every check stands before it. The session, the
 * generation and the trust are checked again before an answer counts.
 */
export async function dispatchMcpToolHook(
  entry: RoutingEntry,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
): Promise<HookExecResult> {
  const { server, tool, input } = entry.handlerDecl;
  if (!pi || typeof server !== "string" || typeof tool !== "string") {
    return { kind: "noop" };
  }

  let owner: ReturnType<typeof captureOwner>;
  try {
    owner = captureOwner(entry, ctx, pi, runtime);
  } catch {
    return { kind: "noop" };
  }

  if (!owner.current()) {
    return { kind: "noop" };
  }

  const key = runtime.mcpServerKeyFor(server);
  if (key === undefined) {
    return failed(entry, "unknown_server");
  }

  if (isMcpInputTooDeep(input)) {
    return failed(entry, "too_deep");
  }

  let args: unknown;
  try {
    const identity = childHookIdentityOf(runtime.childIdentityFor(owner.session));
    const payload = buildPayload(entry.claudeEvent, event, buildTranslationContext(ctx, identity));
    args = fillMcpToolInput(input ?? {}, payload);
  } catch {
    return failed(entry, "no_payload");
  }

  const seconds = resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    lane: "blocking",
    handlerType: "mcp_tool",
  });
  const answer = await withHookDeadline(seconds, owner.signal, () =>
    callMcpTool(owner.bus, { server: key, tool, args }),
  );
  if (answer === "cancelled" || !owner.current()) {
    return { kind: "noop" };
  }

  if (answer === "timeout") {
    return failed(entry, answer);
  }

  if (answer.kind !== "result") {
    return failed(entry, answer.kind === "failed" ? answer.code : answer.kind);
  }

  const decision = await decisionOf(entry, owner.cwd, answer);
  return owner.current() ? decision : { kind: "noop" };
}
