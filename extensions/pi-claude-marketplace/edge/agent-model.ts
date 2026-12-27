// edge/agent-model.ts
//
// D-CPL4-05: the warning for an agent that does not run on the model that its
// value names. A handler of the calls that start agents shows it, and a fork
// shows it for its own agent. The main session shows it once for each agent
// and value, until its next `session_start`.
//
// Pi blocks a call whose handler throws, so a failure leaves one debug line, and
// the handler never refuses a call.
// IL-2: the warning goes through the notify chokepoint.

import { shownValue } from "../domain/invocation-frontmatter.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { showHiddenCharacters } from "../shared/hidden-characters.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";

import { unavailableLine } from "./run-model.ts";

import type { AgentModelFallback, AgentStarts } from "../orchestrators/agent-models/agent-start.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";

/** The warning about the models of agents in one load of a main Pi. */
export interface AgentModelNotice {
  /** Shows the warning for an agent and a value that it has not shown. It never throws. */
  readonly warn: (ctx: ExtensionContext, fallback: AgentModelFallback) => void;
  /** Forgets what it has shown. */
  readonly forget: () => void;
}

function fallbackLine({ reason, written }: AgentModelFallback): string {
  return reason === "scope"
    ? `The setting subagents.modelScope allows no model for ${shownValue(written)}.`
    : unavailableLine(reason, written);
}

/** Creates the warning. It reads nothing from Pi. */
export function createAgentModelNotice(pi: ExtensionAPI): AgentModelNotice {
  const shown = new Set<string>();
  return {
    warn: (ctx, fallback) => {
      const key = JSON.stringify([fallback.agent, fallback.written]);
      if (shown.has(key)) {
        return;
      }

      shown.add(key);
      try {
        notifyDiagnostic(
          ctx,
          openNotificationRun(pi, { kind: "hook" }),
          `The agent ${showHiddenCharacters(fallback.agent)} runs on this session's model.`,
          [fallbackLine(fallback)],
        );
      } catch (error: unknown) {
        hookDebugLog(`agent model warning not shown: ${errorMessage(error)}`, "models");
      }
    },
    forget: () => {
      shown.clear();
    },
  };
}

/** Registers the handler of the calls that start agents, with `notice` for its warnings. */
export function registerAgentStarts(
  pi: ExtensionAPI,
  starts: AgentStarts,
  notice: AgentModelNotice,
): void {
  pi.on("session_start", notice.forget);
  pi.on("tool_call", async (event, ctx) => {
    try {
      for (const fallback of await starts.fallbacks(event, ctx)) {
        notice.warn(ctx, fallback);
      }
    } catch (error: unknown) {
      hookDebugLog(`the models of a call's agents are not known: ${errorMessage(error)}`, "models");
    }
  });
}
