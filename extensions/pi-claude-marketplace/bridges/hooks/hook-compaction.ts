import { compact, SettingsManager } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { CompactionResult, SessionBeforeCompactEvent } from "../../platform/pi-api.ts";
import type { CompactionCancel, HookAdapterContext } from "./event-adapters.ts";
import type { HookExecResult } from "./exec-result.ts";

/** The two answers Pi accepts from an extension before compaction. */
export type HookCompaction = CompactionCancel | { readonly compaction: CompactionResult };

/**
 * Pi accepts a complete summary or a cancellation. Its own compactor combines
 * the usage of both parts of a split turn. Pi records that usage and owns
 * the retry of a turn that ran out of context.
 */
export async function compactWithHooks(
  results: readonly HookExecResult[],
  event: SessionBeforeCompactEvent,
  { ctx, pi }: Pick<HookAdapterContext, "ctx" | "pi">,
): Promise<HookCompaction | undefined> {
  const instructions = results.map((outcome) => outcome.compactionInstructions).filter(Boolean);
  if (instructions.length === 0 || !ctx.model || !pi) {
    return undefined;
  }

  try {
    const settings = SettingsManager.inMemory(pi.getSettings());
    const provider = settings.getProviderRetrySettings();
    const idle = settings.getHttpIdleTimeoutMs();
    const websocketConnectTimeoutMs = settings.getWebSocketConnectTimeoutMs();
    const compaction = await compact(
      event.preparation,
      ctx.model,
      undefined,
      undefined,
      [event.customInstructions, ...instructions].filter(Boolean).join("\n"),
      event.signal,
      ctx.thinkingLevel,
      (model, context, options) =>
        ctx.modelRegistry.streamSimple(model, context, {
          ...options,
          ...provider,
          timeoutMs: provider.timeoutMs ?? (idle || 2_147_483_647),
          ...(websocketConnectTimeoutMs === undefined ? {} : { websocketConnectTimeoutMs }),
        }),
      undefined,
      settings.getRetrySettings(),
    );
    return { compaction };
  } catch {
    // Throwing here lets Pi start another paid request without the instructions.
    hookDebugLog("PreCompact: could not complete the summary with the hook's instructions");
    return { cancel: true };
  }
}
