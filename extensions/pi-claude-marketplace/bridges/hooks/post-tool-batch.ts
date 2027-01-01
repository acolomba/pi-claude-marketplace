import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";

import {
  collectBucketOutcomes,
  contextValues,
  showOutcomeNotices,
  TOOL_CONTEXT_CUSTOM_TYPE,
} from "./dispatch.ts";

import type { AgentMessage, ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { HooksRuntime } from "./runtime.ts";

export interface BatchTurn {
  readonly message: AgentMessage;
  readonly toolResults: ReadonlyArray<Extract<AgentMessage, { role: "toolResult" }>>;
}

function blockingMessage(outcomes: readonly BucketOutcome[]): string | undefined {
  const answers = outcomes.map(({ result }) => result);
  const decision =
    answers.find((answer) => answer.kind === "stop") ??
    answers.find((answer) => answer.kind === "block");
  if (!decision) {
    return undefined;
  }

  const reason = decision.kind === "stop" ? decision.stopReason : decision.reason;
  return `PostToolBatch: ${reason ?? "A hook stopped the run."}`;
}

/** Runs the batch once at Pi's turn boundary, before the next model call. */
export async function postToolBatch(
  turn: BatchTurn,
  ctx: ExtensionContext,
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  executor?: HookExecutor,
): Promise<void> {
  const bucket = runtime.getRoutingBucket("PostToolBatch");
  const inputs = runtime.batchInputs;
  const { message } = turn;
  if (
    !bucket.length ||
    ctx.signal?.aborted ||
    runtime.hookStopped ||
    message.role !== "assistant" ||
    !turn.toolResults.length
  ) {
    inputs.clear();
    return;
  }

  // Pi can reject a call before it emits tool_result. The assistant message still holds its input.
  const calls = new Map(
    message.content
      .filter((part) => part.type === "toolCall")
      .map((call) => [call.id, call.arguments]),
  );
  const tool_calls = turn.toolResults.map(({ toolCallId, toolName, content }) => ({
    ...(inputs.get(toolCallId) ?? { toolName, input: calls.get(toolCallId) }),
    toolCallId,
    content,
  }));
  inputs.clear();
  const outcomes = await collectBucketOutcomes(
    runtime,
    bucket,
    { tool_calls },
    ctx,
    pi,
    () => true,
    executor,
  );
  if (ctx.signal?.aborted) {
    return;
  }

  showOutcomeNotices(runtime, ctx, pi, "PostToolBatch", "PostToolBatch", outcomes);
  const warning = blockingMessage(outcomes);
  const context = contextValues(outcomes).join("\n");
  try {
    if (warning !== undefined) {
      const host = runtime.host({ ctx, pi });
      notifyHookNotice(
        host.ctx,
        openNotificationRun(host.pi, { kind: "hook" }),
        warning,
        "warning",
      );
    }

    if (warning !== undefined || context !== "") {
      pi.sendMessage(
        {
          customType: TOOL_CONTEXT_CUSTOM_TYPE,
          content: warning ?? `PostToolBatch hook additional context: ${context}`,
          display: false,
        },
        { triggerTurn: false },
      );
    }
  } catch (error: unknown) {
    hookDebugLog(`PostToolBatch: ${errorMessage(error)}`);
  }

  if (warning !== undefined) {
    runtime.hookStopped = true;
    ctx.abort();
  }
}
