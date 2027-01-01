import { translatePostModelSwitch } from "./post-model-switch.ts";

import type { TranslationContext } from "../translation-context.ts";
import type { PostModelSwitchEvent, PostModelSwitchStdin } from "./post-model-switch.ts";

/** Both hooks describe the same selection, including its cache estimate. */
export function translatePreModelSwitch(
  event: PostModelSwitchEvent,
  ctx: TranslationContext,
): Omit<PostModelSwitchStdin, "hook_event_name"> & { readonly hook_event_name: "PreModelSwitch" } {
  return { ...translatePostModelSwitch(event, ctx), hook_event_name: "PreModelSwitch" };
}
