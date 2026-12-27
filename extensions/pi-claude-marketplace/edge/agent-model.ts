// edge/agent-model.ts
//
// D-CPL4-05: the warning for an agent that does not run on the model that its
// value names. A handler of the calls that start agents shows it, and a fork
// shows it for its own agent. The main session shows it once for each agent
// and value, until its next `session_start`.
//
// D-CPL4-09: the same handler writes the real model into a call where the name
// of one of our models would stop the agent. It runs in the children too.
//
// Pi blocks a call whose handler throws, so a failure leaves one debug line, and
// the handler never refuses a call.
// IL-2: the warning goes through the notify chokepoint.

import { cutAtCodePoint } from "../domain/fork-agent.ts";
import { shownValue } from "../domain/invocation-frontmatter.ts";
import { createAgentStarts } from "../orchestrators/agent-models/agent-start.ts";
import { offerAgentStarts } from "../shared/agent-model-slot.ts";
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

const MAX_SHOWN_AGENT_LENGTH = 200;

// A call can name an agent that no plugin installed, in the words of the model.
function shownAgent(agent: string): string {
  return cutAtCodePoint(showHiddenCharacters(agent), MAX_SHOWN_AGENT_LENGTH);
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
          `The agent ${shownAgent(fallback.agent)} runs on this session's model.`,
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

// D-CPL4-05, D-CPL4-09: the handler of the calls that start agents. It writes
// the real model into a call that needs it, which is the only field that it
// changes, and gives `warn` each agent that falls back.
function onAgentStarts(
  pi: ExtensionAPI,
  starts: AgentStarts,
  warn?: AgentModelNotice["warn"],
): void {
  pi.on("tool_call", async (event, ctx) => {
    try {
      for (const { fields, model, fallback } of await starts.read(event, ctx)) {
        if (model !== undefined) {
          fields.model = model;
        }

        if (fallback !== undefined) {
          warn?.(ctx, fallback);
        }
      }
    } catch (error: unknown) {
      hookDebugLog(`the models of a call's agents are not known: ${errorMessage(error)}`, "models");
    }
  });
}

/**
 * Registers the handler in the main session. `childrenKnow` says whether the
 * session's children load the models of agents. A child in Pi's own process
 * gets the handler through `slot`, with the folder and the trust of this
 * session and without a warning. It loads this extension's entry for the
 * children, so the children that it starts do so too.
 */
export function registerAgentStarts(
  pi: ExtensionAPI,
  notice: AgentModelNotice,
  childrenKnow: () => boolean,
  slot: object = globalThis,
  createStarts: typeof createAgentStarts = createAgentStarts,
): void {
  pi.on("session_start", (_event, ctx) => {
    notice.forget();
    const place = { cwd: ctx.cwd, projectTrusted: ctx.isProjectTrusted() };
    offerAgentStarts((childPi) => {
      onAgentStarts(childPi, createStarts(childPi, { childrenKnow: () => true, place }));
    }, slot);
  });
  onAgentStarts(pi, createStarts(pi, { childrenKnow }), notice.warn);
}

/** Registers the handler in a background child, which shows no warning. */
export function registerBackgroundAgentStarts(
  pi: ExtensionAPI,
  createStarts: typeof createAgentStarts = createAgentStarts,
): void {
  onAgentStarts(pi, createStarts(pi, { childrenKnow: () => true }));
}
