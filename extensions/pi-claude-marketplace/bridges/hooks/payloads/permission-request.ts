import { translatePreToolUse, type PreToolUseStdin } from "./pre-tool-use.ts";

import type { ToolCallEvent } from "../../../platform/pi-api.ts";
import type { TranslationContext } from "../translation-context.ts";
import type { HookToolFacts } from "./tool-event-facts.ts";

export interface PermissionRequestStdin extends Omit<
  PreToolUseStdin,
  "hook_event_name" | "tool_use_id"
> {
  readonly hook_event_name: "PermissionRequest";
}

/** Claude omits the call id when asking for permission. */
export function translatePermissionRequest(
  event: ToolCallEvent & HookToolFacts,
  ctx: TranslationContext,
): PermissionRequestStdin {
  const input = translatePreToolUse(event, ctx);
  Reflect.deleteProperty(input, "tool_use_id");
  return { ...input, hook_event_name: "PermissionRequest" };
}
