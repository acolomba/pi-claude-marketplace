import { homedir } from "node:os";

import { mapPiToClaudeToolName } from "../../../domain/components/hook-tool-names.ts";
import { hookToolInputOf } from "../tool-input-agent.ts";

import type { AgentMessage } from "../../../platform/pi-api.ts";
import type { TranslationContext } from "../translation-context.ts";
import type { HookToolFacts } from "./tool-event-facts.ts";

/** The name and arguments that the individual tool hooks saw. */
export interface BatchInput extends HookToolFacts {
  readonly toolName: string;
  readonly input: unknown;
}

export interface BatchCall extends BatchInput {
  readonly toolCallId: string;
  readonly content: Extract<AgentMessage, { role: "toolResult" }>["content"];
}

export interface BatchStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "PostToolBatch";
  readonly tool_calls: ReadonlyArray<{
    readonly tool_name: string;
    readonly tool_input: unknown;
    readonly tool_use_id: string;
    readonly tool_response: string | BatchCall["content"];
  }>;
  readonly agent_id?: string;
  readonly agent_type?: string;
  readonly effort?: TranslationContext["effort"];
}

function batchToolInput(call: BatchCall, cwd: string): unknown {
  try {
    return hookToolInputOf(call, cwd, homedir());
  } catch {
    // A malformed file URI can fail translation. Keep the other calls in the batch.
    return call.input;
  }
}

/** Sends the final content that Pi gives the model, including any output rewrites. */
export function translatePostToolBatch(
  event: { readonly tool_calls: readonly BatchCall[] },
  ctx: TranslationContext,
): BatchStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "PostToolBatch",
    tool_calls: event.tool_calls.map((call) => ({
      tool_name: mapPiToClaudeToolName(call.toolName),
      tool_input: batchToolInput(call, ctx.cwd),
      tool_use_id: call.toolCallId,
      tool_response:
        call.content.length === 1 && call.content[0]?.type === "text"
          ? call.content[0].text
          : call.content,
    })),
    ...(ctx.childIdentity === undefined
      ? {}
      : { agent_type: ctx.childIdentity.agentType, agent_id: ctx.childIdentity.sessionId }),
    ...(ctx.effort === undefined ? {} : { effort: ctx.effort }),
  };
}
