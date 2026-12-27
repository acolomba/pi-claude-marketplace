// edge/run-model.ts
//
// FMRUN-05 / D-RG7-02: the Pi model that a typed start's `model` value names,
// resolved once at the start from Pi's registry. The registry is in memory, so
// a resolve reads no key and reaches no network (NFR-5).
//
// D-RG7-03: a value that this user cannot run leaves the start on the
// session's model, and one warning diagnostic names the start and the value.
// D-CPL4-09: a value that gives another version of its family writes one debug
// line and shows no notice. The models of the plugin agents are for agents
// only, so a start never runs on one of them, and a session on one of them
// counts with the real model behind it.
// IL-2: the warning goes through the notify chokepoint, in the command-origin
// run that a fork's notice uses.

import { randomUUID } from "node:crypto";

import { physicalModels, realModel } from "../domain/agent-model.ts";
import { resolveClaudeModel } from "../domain/claude-model.ts";
import { shownValue } from "../domain/invocation-frontmatter.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";

import { noticeRunOf } from "./fork-output.ts";

import type { ModelChoice, ModelSnapshot } from "../domain/claude-model.ts";
import type { ExtensionAPI, ExtensionContext, PiModel } from "../platform/pi-api.ts";
import type { ForkSubject } from "./fork-output.ts";

/** Why a value of Pi's registry names no model that this user can run. */
export type UnavailableReason = Extract<ModelChoice<PiModel>, { kind: "unavailable" }>["reason"];

/** D-RG7-03: the line of the warning, which names only the author's value. */
export function unavailableLine(reason: UnavailableReason, raw: string): string {
  return reason === "unknown"
    ? `pi has no model named ${shownValue(raw)}.`
    : `No provider with a key offers the model ${shownValue(raw)}.`;
}

/**
 * D-RG7-02: the model of Pi's registry that `raw` names and that has a key,
 * or `undefined` for no value, for a value that names no model this user can
 * run, and for a registry read that throws. No value reads nothing of the
 * registry. D-RG7-03: a value that names no model this user can run also
 * sends one warning diagnostic about `subject`. NFR-2: the function never
 * throws, because its callers have already run the body's `!` commands; a
 * registry read or a warning that throws writes one debug line, and so does a
 * model of another version than the value asks for (D-CPL4-09).
 */
export function resolveRunModel(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  raw: string | undefined,
  subject: ForkSubject,
  createInvocationId: () => string = randomUUID,
): PiModel | undefined {
  if (raw === undefined) {
    return undefined;
  }

  let choice: ModelChoice<PiModel>;
  try {
    const snapshot: ModelSnapshot<PiModel> = {
      session: realModel(ctx.model, ctx),
      all: physicalModels(ctx.modelRegistry.getAll()),
      available: physicalModels(ctx.modelRegistry.getAvailable()),
    };
    choice = resolveClaudeModel(raw, snapshot);
  } catch (err) {
    const kind = err instanceof Error ? err.name : typeof err;
    hookDebugLog(`model lookup failed: ${kind}`, "run-settings");
    return undefined;
  }

  if (choice.kind === "unavailable") {
    const what = subject.kind === "skill" ? "The skill" : "The command";
    try {
      notifyDiagnostic(
        ctx,
        noticeRunOf(pi, subject, createInvocationId),
        `${what} ${subject.shown} runs on this session's model.`,
        [unavailableLine(choice.reason, raw)],
      );
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`model warning not shown: ${kind}`, "run-settings");
    }
  }

  if (choice.kind !== "model") {
    return undefined;
  }

  const { model, wanted } = choice;
  if (wanted !== undefined) {
    hookDebugLog(
      `model ${shownValue(raw)}: no provider with a key offers ${wanted}, so ${model.provider}/${model.id} runs`,
      "run-settings",
    );
  }

  return model;
}
