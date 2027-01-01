// bridges/hooks/handler-router.ts
//
// HTYP-01: the one place that decides how a hook runs and how it dedupes. Each
// bucket runner of `dispatch.ts` runs every hook through `routeHookHandler`,
// and `dedupeHooks` keys every hook with `hookDedupeKey`.
//
// The spec table is total over `RUNNABLE_HANDLER_TYPES`, so a type that joins
// the set is a compile error here until its executor and its dedupe key exist.
// A `command` hook goes to `dispatchHookExec` with its key unchanged (HTYP-02),
// and its `async` and `asyncRewake` branches stay inside that executor, so only
// a command hook runs in the background, as in Claude Code.
//
// This module must never import `dispatch.ts`: `dispatch.ts` imports it, and
// an edge back, a type-only one included, makes a cycle that `npm run fallow`
// reports. So the executor type is declared here.

import { randomUUID } from "node:crypto";

import { RUNNABLE_HANDLER_TYPES } from "../../domain/components/hooks/handler-types.ts";
import { mcpToolInputKey } from "../../domain/components/hooks/mcp-tool-input.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { requestHttpHook, resolveHttpHost } from "../../platform/http-hook-request.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { terminalSafeHookNotice } from "../../shared/notification-resolve.ts";

import { capHookContext } from "./context-cap.ts";
import { dispatchAgentHook } from "./dispatch-agent.ts";
import { dispatchHookExec } from "./dispatch-exec.ts";
import { dispatchPromptHook } from "./dispatch-prompt.ts";
import { saveHookOutput } from "./hook-output-files.ts";
import { dispatchHttpHook, type HookInvocation, type HttpPorts } from "./http-exec.ts";
import { dispatchMcpToolHook } from "./mcp-tool-exec.ts";

import type { RunnableHandlerType } from "../../domain/components/hooks/handler-types.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/** Runs one matched declaration with the event and current hook runtime. */
export type HandlerExecutor = (
  entry: HookInvocation,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
) => Promise<HookExecResult>;

interface HandlerSpec {
  readonly execute: HandlerExecutor;
  readonly dedupeKey: (entry: RoutingEntry) => string;
}

// D-CF5-10: the key Claude Code dedupes command hooks by (its root, type,
// shell, command, arguments, and `if`), rooted at the plugin root, so the
// same hook in two plugins stays two hooks. A command hook always has a
// command, so an absent one needs no default of its own.
function commandDedupeKey(entry: RoutingEntry): string {
  const decl = entry.handlerDecl;
  return JSON.stringify([
    entry.resolvedSource,
    decl.type,
    decl.shell ?? "bash",
    decl.command,
    decl.args ?? null,
    decl.if ?? "",
  ]);
}

const HTTP_PORTS: HttpPorts = {
  request: requestHttpHook,
  resolve: resolveHttpHost,
  proxyEnv: process.env,
};

function modelDedupeKey({ resolvedSource, handlerDecl }: RoutingEntry): string {
  return JSON.stringify([
    resolvedSource,
    handlerDecl.type,
    handlerDecl.prompt,
    handlerDecl.model ?? null,
    handlerDecl.if ?? "",
  ]);
}

const HANDLER_SPECS: Readonly<Record<RunnableHandlerType, HandlerSpec>> = {
  prompt: { execute: dispatchPromptHook, dedupeKey: modelDedupeKey },
  agent: { execute: dispatchAgentHook, dedupeKey: modelDedupeKey },
  command: { execute: dispatchHookExec, dedupeKey: commandDedupeKey },
  http: {
    execute: dispatchHttpHook(HTTP_PORTS),
    dedupeKey: ({ resolvedSource, handlerDecl }) =>
      JSON.stringify([resolvedSource, handlerDecl.type, handlerDecl.url, handlerDecl.if ?? ""]),
  },
  mcp_tool: {
    execute: dispatchMcpToolHook,
    dedupeKey: ({ resolvedSource, handlerDecl }) =>
      JSON.stringify([
        resolvedSource,
        handlerDecl.type,
        handlerDecl.server,
        handlerDecl.tool,
        mcpToolInputKey(handlerDecl.input),
        handlerDecl.if ?? "",
      ]),
  },
};

// Validate the entire field before emitting even the first bell. Digit-led OSC 9
// commands can control the terminal. Only taskbar progress is allowed there.
function allowedSequence(sequence: string): boolean {
  const operation = /(?:0|1|2|9|99|777);[^\p{Cc}]*/uy;
  let offset = 0;
  while (offset < sequence.length) {
    if (sequence[offset] === "\u0007") {
      offset++;
      continue;
    }

    operation.lastIndex = offset + 2;
    const match = operation.exec(sequence);
    if (!sequence.startsWith("\u001b]", offset) || !match) {
      return false;
    }

    if (/^9;\d/u.test(match[0]) && !/^9;4;[0-4](?:;\d{0,3})?$/u.test(match[0])) {
      return false;
    }

    offset = operation.lastIndex;
    if (sequence.startsWith("\u001b\\", offset)) {
      offset += 2;
    } else if (sequence[offset] === "\u0007") {
      offset++;
    } else {
      return false;
    }
  }

  return true;
}

function showSequence(ctx: ExtensionContext, sequence: string): void {
  if (!allowedSequence(sequence)) {
    return;
  }

  // Pi hands the active terminal to the widget factory. Redraws must never replay the sequence.
  const key = `hook-terminal-${randomUUID()}`;
  try {
    ctx.ui.setWidget(key, (tui) => {
      tui.terminal.write(sequence);
      return { render: () => [], invalidate: () => undefined };
    });
  } catch {
    hookDebugLog("Could not display the hook terminal sequence.");
  } finally {
    ctx.ui.setWidget(key, undefined);
  }
}

function isRunnable(type: string): type is RunnableHandlerType {
  const runnable: readonly string[] = RUNNABLE_HANDLER_TYPES;
  return runnable.includes(type);
}

async function executeHook(
  execute: HandlerExecutor,
  ...args: Parameters<HandlerExecutor>
): Promise<HookExecResult> {
  const [entry, event, ctx, pi, runtime] = args;
  if (runtime.hookSession.state === "new") {
    return execute(...args);
  }

  const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
  const input = await runtime.hookSession.prepare(ctx, event, identity, entry.claudeEvent);
  // Shutdown waits for these writes and then removes the files.
  if (runtime.hookSession.state !== "active" || entry.isCurrentFileEvent?.() === false) {
    return { kind: "noop" };
  }

  return execute({ ...entry, sessionInput: input }, event, ctx, pi, runtime);
}

/**
 * HTYP-01: run `entry` with the executor of its handler type. The partition
 * leaves only runnable types in the routing table, so a hook of another type
 * reaches this function only by a bug: it runs nothing, writes one debug line,
 * and gives the noop result.
 *
 * `executors` stands in for the executor of each runnable type; production
 * passes none.
 */
export async function routeHookHandler(
  entry: HookInvocation,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
  executors?: Readonly<Record<RunnableHandlerType, HandlerExecutor>>,
): Promise<HookExecResult> {
  const type = entry.handlerDecl.type;
  if (!isRunnable(type)) {
    hookDebugLog(
      `routeHookHandler: no executor for handler type ${JSON.stringify(type)} on ` +
        `${entry.pluginId}/${entry.claudeEvent}; skipping`,
    );
    return { kind: "noop" };
  }

  const execute = executors?.[type] ?? HANDLER_SPECS[type].execute;
  const status = entry.handlerDecl.statusMessage;
  const key =
    typeof status === "string" && status && ctx.mode === "tui" ? `hook-${randomUUID()}` : undefined;
  if (key !== undefined) {
    ctx.ui.setStatus(key, terminalSafeHookNotice(String(status)));
  }

  try {
    const result = await executeHook(execute, entry, event, ctx, pi, runtime);
    if (entry.claudeEvent === "InstructionsLoaded") {
      return result;
    }

    if (result.terminalSequence && ctx.mode === "tui") {
      showSequence(ctx, result.terminalSequence);
    }

    if (result.initialUserMessage !== undefined) {
      const initialUserMessage = await capHookContext(
        result.initialUserMessage,
        "initialUserMessage",
        (text) =>
          saveHookOutput(
            locationsFor(entry.scope, ctx.cwd),
            randomUUID(),
            "initialUserMessage",
            text,
          ),
      );
      return { ...result, initialUserMessage };
    }

    if (entry.claudeEvent === "UserPromptSubmit" && result.sessionTitle && pi !== undefined) {
      pi.setSessionName(terminalSafeHookNotice(result.sessionTitle));
    }

    return result;
  } finally {
    if (key !== undefined) {
      ctx.ui.setStatus(key, undefined);
    }
  }
}

/**
 * D-CF5-10: the dedupe key of `entry`, from the spec of its handler type. A
 * type with no spec, which the partition rules out, takes the command-shaped
 * key, which already holds the type, so it never merges with a command hook.
 */
export function hookDedupeKey(entry: RoutingEntry): string {
  const type = entry.handlerDecl.type;
  return isRunnable(type) ? HANDLER_SPECS[type].dedupeKey(entry) : commandDedupeKey(entry);
}
