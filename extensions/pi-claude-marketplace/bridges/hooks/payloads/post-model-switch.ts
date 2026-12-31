// bridges/hooks/payloads/post-model-switch.ts
//
// PostModelSwitch payload translator (HEVT-01, D-RG3-03).

import type { TranslationContext } from "../translation-context.ts";

/**
 * Synthetic event the model-switch handler builds for one switch. Not a Pi
 * event type: each field holds the Pi value with Claude Code's type and
 * meaning, and a field with no such value is absent (D-RG3-03).
 */
export interface PostModelSwitchEvent {
  readonly from_model?: string;
  readonly to_model: string;
  readonly requested_model: string;
  readonly source: "command" | "picker" | "sdk" | "resume";
  readonly context_tokens?: number;
  readonly prompt_cache_warm?: boolean;
  readonly cache_ttl?: "5m" | "1h";
  readonly estimated_cache_write_usd?: number;
  readonly pricing?: "configured" | "catalog";
}

export interface PostModelSwitchStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "PostModelSwitch";
  readonly from_model?: string;
  readonly to_model: string;
  readonly requested_model: string;
  readonly source: PostModelSwitchEvent["source"];
  readonly context_tokens?: number;
  readonly prompt_cache_warm?: boolean;
  readonly cache_ttl?: "5m" | "1h";
  readonly estimated_cache_write_usd?: number;
  readonly pricing?: "configured" | "catalog";
}

/**
 * The stdin of a PostModelSwitch hook: the common fields and each field of
 * the event that is present. A field never holds `null`, and the price source follows its estimate.
 */
export function translatePostModelSwitch(
  event: PostModelSwitchEvent,
  ctx: TranslationContext,
): PostModelSwitchStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "PostModelSwitch",
    ...(event.from_model === undefined ? {} : { from_model: event.from_model }),
    to_model: event.to_model,
    requested_model: event.requested_model,
    source: event.source,
    ...(event.context_tokens === undefined ? {} : { context_tokens: event.context_tokens }),
    ...(event.prompt_cache_warm === undefined
      ? {}
      : { prompt_cache_warm: event.prompt_cache_warm }),
    ...(event.cache_ttl === undefined ? {} : { cache_ttl: event.cache_ttl }),
    ...(event.estimated_cache_write_usd === undefined
      ? {}
      : { estimated_cache_write_usd: event.estimated_cache_write_usd }),
    ...(event.pricing === undefined ? {} : { pricing: event.pricing }),
  };
}
