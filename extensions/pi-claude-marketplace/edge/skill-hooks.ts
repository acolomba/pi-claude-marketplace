import { SKILL_HOOKS_ENTRY_TYPE } from "../orchestrators/skill-hooks-entry.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { SkillHookSession } from "../orchestrators/skill-hooks.ts";
import type { ExtensionAPI } from "../platform/pi-api.ts";

/** NFR-2: a failed replay must let Pi finish starting the session. */
export function registerSkillHookSession(
  pi: ExtensionAPI,
  session: Pick<SkillHookSession, "sessionStart">,
): void {
  pi.on("session_start", async (event, ctx) => {
    try {
      await session.sessionStart(event, ctx);
    } catch {
      hookDebugLog(`${SKILL_HOOKS_ENTRY_TYPE} replay failed`, "skill-hooks");
    }
  });
}
