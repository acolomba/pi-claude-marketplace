import { hookDebugLog } from "../shared/debug-log.ts";

import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type { ExtensionAPI, InputEventResult, MessageStartEvent } from "../platform/pi-api.ts";

type UserMessage = Extract<MessageStartEvent["message"], { readonly role: "user" }>;

/**
 * The text of a user message as Pi matches a queued message: the string
 * content, or the text parts joined with no separator.
 */
function messageText(content: UserMessage["content"]): string {
  return typeof content === "string"
    ? content
    : content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

const CONTINUE: InputEventResult = { action: "continue" };

/** The debug line of a handler whose record threw: the event and the error class only. */
function logFailure(event: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`${event} failed: ${kind}`, "run-settings");
}

/**
 * D-RG5-02 / FMRUN-03: a session that starts heals the level that a run of a
 * killed Pi left, before any other handler of the start reads it, and an idle
 * input drops the pending starts of an earlier prompt before the skill and
 * command handlers keep this prompt's start. Register this before the hooks
 * bridge, so its SessionStart hooks read the healed level. Registering reads
 * nothing from Pi, and no throw leaves a handler (NFR-2).
 */
export function registerRunSettingsEarly(pi: ExtensionAPI, record: RunRecord): void {
  pi.on("session_start", (_event, ctx) => {
    try {
      record.sessionStarted(ctx.sessionManager.getBranch());
    } catch (err) {
      logFailure("session_start", err);
    }
  });

  pi.on("input", (event) => {
    try {
      record.inputArrived(event.streamingBehavior !== undefined);
    } catch (err) {
      logFailure("input", err);
    }

    return CONTINUE;
  });
}

/**
 * FMRUN-01 / FMRUN-03: a user message that a typed skill or command became
 * opens the run record, before Pi's first model call of the run reads the
 * level, and the end of the run closes it (D-RG5-01). The start of a run
 * closes a record that a failed run left open, and a model switch updates the
 * level the record set (D-RG5-02). Register this after the hooks bridge, so a
 * StopFailure hook still reads the run's level. No throw leaves a handler
 * (NFR-2).
 */
export function registerRunSettings(pi: ExtensionAPI, record: RunRecord): void {
  pi.on("message_start", (event, ctx) => {
    if (event.message.role !== "user") {
      return;
    }

    try {
      record.messageStarted(messageText(event.message.content), ctx.model);
    } catch (err) {
      logFailure("message_start", err);
    }
  });

  pi.on("agent_settled", () => {
    try {
      record.settle();
    } catch (err) {
      logFailure("agent_settled", err);
    }
  });

  pi.on("before_agent_start", (event, ctx) => {
    try {
      record.runStarting(event.messageType === "user" ? event.prompt : undefined, ctx.model);
    } catch (err) {
      logFailure(event.type, err);
    }
  });

  pi.on("model_select", (event) => {
    try {
      record.modelSelected();
    } catch (err) {
      logFailure(event.type, err);
    }
  });
}
