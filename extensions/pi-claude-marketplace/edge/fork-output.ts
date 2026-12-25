// edge/fork-output.ts
//
// FMRUN-04 / HTYP-08: what a typed fork shows. A child's result goes into the
// conversation as one message under the typed line, which the model reads at
// its next call and which starts no turn of its own, as Claude Code's local
// command output does. A fork that runs in the session instead says why in
// one diagnostic. The skill and the command handlers share this one branch.
//
// D-RG6-02: a fork launched in the background posts the line that names its
// run in the same message; pi-subagents' own notice brings the child's
// result when the run ends.
//
// D-RG8-01: the refusal of a typed line that the user may not type takes the
// same message path and renderer, under its own custom type.
//
// IL-2: the message goes through Pi's message path and the notice through the
// notify chokepoint. NFR-2: nothing here throws past a Pi handler.

import { randomUUID } from "node:crypto";

import { Text } from "@earendil-works/pi-tui";

import { forkBackgroundLine } from "../domain/fork-plan.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyDiagnostic, notifyForkResult } from "../shared/notification-dispatch.ts";
import { terminalSafeHookNotice } from "../shared/notification-resolve.ts";
import { openNotificationRun } from "../shared/notification-run.ts";

import { openForkWaitUi } from "./fork-wait-ui.ts";

import type { ForkEnd, ForkRunner, ForkStart } from "../orchestrators/fork/run-fork.ts";
import type { ExtensionAPI, ExtensionContext, InputEventResult } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";

// The custom type of the message that holds a fork's result.
const FORK_RESULT_CUSTOM_TYPE = "claude-fork-result";

/** The typed skill or command that a fork or a notice belongs to, as the user typed it. */
export interface ForkSubject {
  readonly kind: "skill" | "command";
  /** The typed token, such as `/skill:demo-fork`. */
  readonly shown: string;
  /** The command id of the notice's run: `skill`, or the command's name. */
  readonly commandId: string;
}

/** Why a fork ran in the session, for the reasons a notice names. */
type InlineReason = "not-loaded" | "child";

const INLINE_LINES: Readonly<Record<InlineReason, string>> = {
  "not-loaded": "pi-subagents did not answer.",
  child: "This session is a pi-subagents child, and a child starts no child of its own.",
};

/**
 * Puts the message of a typed line into the conversation, under the typed
 * line, in a message of `customType` that starts no turn: a fork's result
 * (D-RG6-02) or a refusal (D-RG8-01). A post that throws gives one debug line.
 */
export function postTypedMessage(
  pi: ExtensionAPI,
  customType: string,
  message: { readonly typed: string; readonly text: string; readonly status: string },
): void {
  try {
    pi.sendMessage(
      {
        customType,
        content: `${message.typed}\n\n${message.text}`,
        display: true,
        details: { status: message.status },
      },
      { triggerTurn: false },
    );
  } catch (error) {
    hookDebugLog(`${customType} message not posted: ${errorMessage(error)}`, "skills");
  }
}

/**
 * The notification run of one notice about the typed start of `subject`: a
 * fork's notice, or the warning of a model that cannot run (D-RG7-03).
 */
export function noticeRunOf(
  pi: ExtensionAPI,
  subject: ForkSubject,
  createInvocationId: () => string,
): NotificationRun {
  return openNotificationRun(pi, {
    kind: "command",
    commandId: subject.commandId,
    invocationId: createInvocationId(),
  });
}

/** HTYP-08: the one notice of a fork that ran in the session. */
export function notifyForkInline(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  subject: ForkSubject,
  reason: "not-loaded" | "child",
  createInvocationId: () => string = randomUUID,
): void {
  const run = noticeRunOf(pi, subject, createInvocationId);
  const what = subject.kind === "skill" ? "The skill" : "The command";
  notifyDiagnostic(ctx, run, `${what} ${subject.shown} ran in this session, not in a child.`, [
    INLINE_LINES[reason],
  ]);
}

// FMRUN-04 / D-RG6-02 / IL-2: Pi's print mode shows no message and gives an
// extension no way to print, so a result there also goes out on the notify
// path, which every notice takes. It starts no turn and writes to no stream.
function notifyPrintResult(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  subject: ForkSubject,
  text: string,
  createInvocationId: () => string,
): void {
  try {
    notifyForkResult(ctx, noticeRunOf(pi, subject, createInvocationId), {
      name: subject.shown,
      text,
    });
  } catch (error) {
    hookDebugLog(`fork result not shown: ${errorMessage(error)}`, "fork");
  }
}

/**
 * FMRUN-04: runs `start` and maps its end onto Pi's input result. A result or
 * a background launch is posted and the line handled; a shutdown ends it with
 * nothing posted; an inline end runs `inline` with a notice of its reason. In
 * print mode, where a fork always waits, a result is also shown as a notice.
 * In the terminal the wait UI is open until the fork ends or throws, and its
 * Escape stops the fork, whose cancelled result is posted as every result is.
 * HTYP-08: a refused end runs `inline` with the child's notice, because a
 * typed line has no tool call to fail, and Claude Code's refusal asks for the
 * body to run directly.
 */
export async function runTypedFork(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  forks: ForkRunner,
  start: ForkStart,
  subject: ForkSubject,
  inline: () => InputEventResult,
  createInvocationId: () => string = randomUUID,
): Promise<InputEventResult> {
  const stop = new AbortController();
  const waitUi = openForkWaitUi(ctx, subject.shown, stop);
  let end: ForkEnd;
  try {
    end = await forks.run({ ...start, stop: stop.signal }, ctx);
  } finally {
    waitUi.close();
  }

  switch (end.kind) {
    case "result":
      postTypedMessage(pi, FORK_RESULT_CUSTOM_TYPE, {
        typed: subject.shown,
        text: end.text,
        status: end.status,
      });
      if (start.mode === "print") {
        notifyPrintResult(pi, ctx, subject, end.text, createInvocationId);
      }

      return { action: "handled" };
    case "launched": {
      const text = forkBackgroundLine(end.asyncId);
      postTypedMessage(pi, FORK_RESULT_CUSTOM_TYPE, {
        typed: subject.shown,
        text,
        status: "launched",
      });
      return { action: "handled" };
    }

    case "shutdown":
      return { action: "handled" };
    case "inline": {
      const result = inline();
      notifyForkInline(pi, ctx, subject, end.reason, createInvocationId);
      return result;
    }

    case "refused": {
      const result = inline();
      notifyForkInline(pi, ctx, subject, "child", createInvocationId);
      return result;
    }
  }
}

// T-06-05 / T-06-07: the text of a typed line's message as the terminal may
// show it, or none for a message of another shape, a throwing getter included.
function shownResult(message: unknown): string {
  if (typeof message !== "object" || message === null) {
    return "";
  }

  try {
    const content: unknown = Reflect.get(message, "content");
    const details: unknown = Reflect.get(message, "details");
    return typeof content === "string" && typeof details === "object" && details !== null
      ? terminalSafeHookNotice(content)
      : "";
  } catch {
    return "";
  }
}

/**
 * Draws the message of a typed line, a fork's result (D-RG6-02) or a refusal
 * (D-RG8-01), as the terminal may show it (T-06-05).
 */
export function typedMessageRenderer(message: unknown): Text {
  return new Text(shownResult(message));
}

/**
 * Shows a fork's result as the terminal may show it (T-06-05), and ends every
 * open fork when the session shuts down (D-RG6-02).
 */
export function registerForkOutput(pi: ExtensionAPI, forks: ForkRunner): void {
  pi.registerMessageRenderer(FORK_RESULT_CUSTOM_TYPE, typedMessageRenderer);
  pi.on("session_shutdown", () => {
    forks.endAll();
  });
}
