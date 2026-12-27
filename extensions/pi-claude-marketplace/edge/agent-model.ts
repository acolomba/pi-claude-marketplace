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
// D-CPL4-04: it also writes the model of `CLAUDE_CODE_SUBAGENT_MODEL`. The
// handler comes after the hooks, and two handlers before them show each later
// event of the call to the hooks as the model wrote it.
//
// Pi blocks a call whose handler throws, so a failure leaves one debug line, and
// no handler refuses a call.
// IL-2: the warning goes through the notify chokepoint.

import { cutAtCodePoint } from "../domain/fork-agent.ts";
import { shownValue } from "../domain/invocation-frontmatter.ts";
import { createAgentStarts } from "../orchestrators/agent-models/agent-start.ts";
import { createChangedCalls } from "../orchestrators/agent-models/changed-calls.ts";
import { SUBAGENT_MODEL_VARIABLE } from "../orchestrators/agent-models/subagent-default.ts";
import { offerAgentStarts } from "../shared/agent-model-slot.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { showHiddenCharacters } from "../shared/hidden-characters.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { redactCredentials } from "../shared/redact-credentials.ts";

import { unavailableLine } from "./run-model.ts";

import type { AgentModelFallback, AgentStarts } from "../orchestrators/agent-models/agent-start.ts";
import type { ChangedCalls, ChangedEntry } from "../orchestrators/agent-models/changed-calls.ts";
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
// A credential is replaced before the cut, which would hide its form (D-SG-35).
function shownAgent(agent: string): string {
  return cutAtCodePoint(showHiddenCharacters(redactCredentials(agent)), MAX_SHOWN_AGENT_LENGTH);
}

function fallbackLines({ reason, written, source }: AgentModelFallback): string[] {
  const line =
    reason === "scope"
      ? `The setting subagents.modelScope allows no model for ${shownValue(written)}.`
      : unavailableLine(reason, written);
  return source === "variable" ? [line, `${SUBAGENT_MODEL_VARIABLE} names it.`] : [line];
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
          fallbackLines(fallback),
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

// Runs `act`, and leaves one debug line for a failure.
async function guarded(act: () => void | Promise<void>): Promise<void> {
  try {
    await act();
  } catch (error: unknown) {
    hookDebugLog(`the models of a call's agents are not known: ${errorMessage(error)}`, "models");
  }
}

// D-CPL4-04: the handlers before the hooks. Pi passes one event through all
// handlers, so the hooks see what these put into it. pi-subagents reads only
// the agent and the task of a launch back, so its child keeps the model of the
// call. The result gets a new input, because a tool that still runs in the
// background reads the old one.
function showCallsAsWritten(pi: ExtensionAPI, calls: ChangedCalls): void {
  pi.on("session_start", () => {
    calls.forget();
  });
  pi.on("tool_call", (event) =>
    guarded(() => {
      calls.restoreLaunch(event);
    }),
  );
  pi.on("tool_result", (event) =>
    guarded(() => {
      event.input = calls.asWritten(event.toolCallId, event.input) ?? event.input;
    }),
  );
}

// D-CPL4-05, D-CPL4-09: the handler after the hooks. It writes the model into a
// call that needs one, which is the only field that it changes, and gives
// `warn` each agent that falls back.
function writeModels(
  pi: ExtensionAPI,
  starts: AgentStarts,
  calls: ChangedCalls,
  warn?: AgentModelNotice["warn"],
): void {
  pi.on("tool_call", (event, ctx) =>
    guarded(async () => {
      const found = await starts.read(event, ctx);
      const changed = found.flatMap(({ index, agents, asked, fields, model }): ChangedEntry[] =>
        model === undefined ? [] : [{ index, agents, asked, own: fields.model, model }],
      );
      if (changed.length > 0) {
        calls.remember(event.toolCallId, changed);
      }

      for (const { fields, model, fallback } of found) {
        if (model !== undefined) {
          fields.model = model;
        }

        if (fallback !== undefined) {
          warn?.(ctx, fallback);
        }
      }
    }),
  );
}

// Registers the handlers of `pi` that come before the hooks, and answers the
// function that registers the one after them.
function registerAround(
  pi: ExtensionAPI,
  starts: AgentStarts,
  warn?: AgentModelNotice["warn"],
): () => void {
  const calls = createChangedCalls();
  showCallsAsWritten(pi, calls);
  return () => {
    writeModels(pi, starts, calls, warn);
  };
}

// The child of a waiting fork gets the handlers twice, from each of its two
// entries. Pi gives one event to all handlers of a call, and the call stays as
// the first set left it, so the second set reads nothing.
function readOnce(starts: AgentStarts, calls: WeakSet<object>): AgentStarts {
  return {
    read: async (event, ctx) => {
      if (calls.has(event)) {
        return [];
      }

      calls.add(event);
      return starts.read(event, ctx);
    },
  };
}

/**
 * Registers the handlers of the main session that come before the hooks, and
 * answers the function that registers the one after them. `childrenKnow` says
 * whether the session's children load the models of agents. A child in Pi's own
 * process gets its handlers through `slot`, with the trust of this session and
 * without a warning. It loads this extension's entry for the children, so the
 * children that it starts do so too.
 */
export function registerAgentStarts(
  pi: ExtensionAPI,
  notice: AgentModelNotice,
  childrenKnow: () => boolean,
  slot: object = globalThis,
  createStarts: typeof createAgentStarts = createAgentStarts,
): () => void {
  const calls = new WeakSet();
  pi.on("session_start", (_event, ctx) => {
    notice.forget();
    const projectTrusted = ctx.isProjectTrusted();
    offerAgentStarts(
      (childPi) =>
        registerAround(
          childPi,
          readOnce(createStarts(childPi, { childrenKnow: () => true, projectTrusted }), calls),
        ),
      slot,
    );
  });
  return registerAround(pi, createStarts(pi, { childrenKnow }), notice.warn);
}

/** The same for a background child, which shows no warning. */
export function registerBackgroundAgentStarts(
  pi: ExtensionAPI,
  createStarts: typeof createAgentStarts = createAgentStarts,
): () => void {
  return registerAround(pi, createStarts(pi, { childrenKnow: () => true }));
}
