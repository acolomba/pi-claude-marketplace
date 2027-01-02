import { terminalSafeHookNotice } from "../../shared/notification-resolve.ts";

import type { ExtensionMode } from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";

/**
 * Returns the first refusal, or asks once when a hook requires confirmation.
 * An explicit allow cannot overrule a refusal or a request to confirm.
 */
export async function modelSwitchRefusal(
  answers: readonly HookExecResult[],
  mode: ExtensionMode,
  target: string,
  confirm: (title: string, reason: string) => Promise<boolean>,
): Promise<string | undefined> {
  const refusal = answers.find((answer) => answer.kind === "block");
  if (refusal !== undefined) {
    return refusal.reason ?? "Blocked by hook";
  }

  const questions = answers.flatMap((answer) =>
    answer.kind === "mutate" && answer.permissionDecision === "ask"
      ? [answer.permissionDecisionReason]
      : [],
  );
  if (questions.length === 0) {
    return undefined;
  }

  const question = questions.find((reason) => reason !== undefined);
  if (mode !== "tui") {
    return question ?? "confirmation required, and this session cannot ask";
  }

  const approved = await confirm(
    terminalSafeHookNotice(`Switch to ${target}?`),
    terminalSafeHookNotice(question ?? "A PreModelSwitch hook asked you to confirm."),
  );
  return approved ? undefined : (question ?? "You declined the switch.");
}
