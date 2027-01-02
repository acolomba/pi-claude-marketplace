// edge/agent-model.ts
//
// D-CPL4-05: the warning for an agent that does not run on the model that its
// value names, and for an agent of a plugin whose value cannot be looked up. A
// handler of the calls that start agents shows it, and a fork shows it for its
// own agent. The main session shows it once for each agent
// and value, until its next `session_start`.
//
// D-CPL-08: the same handler writes the real model of each agent into the call.
// It runs in the children too. It comes after the hooks, and two handlers
// before them show each later event of the call to the hooks as the model
// wrote it.
//
// Pi blocks a call whose handler throws, so a failure leaves one debug line, and
// a call is refused only when an agent names only unknown tools.
// IL-2: the warning goes through the notify chokepoint.

import { SUBAGENT_TOOL_NAME } from "../domain/components/hooks/agent-call.ts";
import { cutAtCodePoint } from "../domain/fork-agent.ts";
import { shownValue } from "../domain/invocation-frontmatter.ts";
import { pluginAgentPrompt } from "../orchestrators/agent-models/agent-discovery.ts";
import {
  createAgentStarts,
  SUBAGENT_MODEL_VARIABLE,
} from "../orchestrators/agent-models/agent-start.ts";
import { createChangedCalls } from "../orchestrators/agent-models/changed-calls.ts";
import { offerAgentStarts } from "../shared/agent-model-slot.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { showHiddenCharacters } from "../shared/hidden-characters.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { redactCredentials } from "../shared/redact-credentials.ts";

import { unavailableLine } from "./run-model.ts";

import type {
  AgentModelFallback,
  AgentModelStart,
  AgentModelStartResult,
  AgentStarts,
  UnreadAgentModel,
} from "../orchestrators/agent-models/agent-start.ts";
import type { ChangedCalls, ChangedEntry } from "../orchestrators/agent-models/changed-calls.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";
import type { Scope } from "../shared/types.ts";
import type { AgentTool } from "./agent-names.ts";

/** The warning about the models of agents in one load of a main Pi. */
export interface AgentModelNotice {
  /**
   * Shows the warning for an agent and a value, or for an agent whose value
   * cannot be looked up, that it has not shown. It never throws.
   */
  readonly warn: (ctx: ExtensionContext, problem: AgentModelFallback | UnreadAgentModel) => void;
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

// What pi-subagents gives such an agent is not known here, because the user's
// settings can name a model for it. A reinstall refuses the agent file that no
// row names (AG-5), so only a reset repairs the record.
function unreadLines(scope: Scope | undefined): string[] {
  const [place, flag] =
    scope === undefined ? ["", ""] : [` in the ${scope} scope`, ` --scope ${scope}`];
  return [
    `The record of the installed agents${place} is damaged, so pi-subagents chooses the model.`,
    `To repair it, run /claude:plugin reset${flag} --keep-data, then /reload.`,
  ];
}

function warningText(problem: AgentModelFallback | UnreadAgentModel): readonly [string, string[]] {
  const agent = shownAgent(problem.agent);
  return problem.reason === "unread"
    ? [
        `The model that the plugin gave the agent ${agent} cannot be read.`,
        unreadLines(problem.scope),
      ]
    : [`The agent ${agent} runs on this session's model.`, fallbackLines(problem)];
}

/** Creates the warning. It reads nothing from Pi. */
export function createAgentModelNotice(pi: ExtensionAPI): AgentModelNotice {
  const shown = new Set<string>();
  return {
    warn: (ctx, problem) => {
      const key = JSON.stringify([
        problem.agent,
        ...(problem.reason === "unread" ? [] : [problem.written]),
      ]);
      if (shown.has(key)) {
        return;
      }

      try {
        const [header, lines] = warningText(problem);
        notifyDiagnostic(ctx, openNotificationRun(pi, { kind: "hook" }), header, lines);
        shown.add(key);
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
async function guarded<T>(act: () => T | Promise<T>): Promise<T | undefined> {
  try {
    return await act();
  } catch (error: unknown) {
    hookDebugLog(`the models of a call's agents are not known: ${errorMessage(error)}`, "models");
    return undefined;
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

function hasModelResult(start: AgentModelStartResult): start is AgentModelStart | UnreadAgentModel {
  return !("refusal" in start);
}

// D-CPL4-05, D-CPL-08: the handler after the hooks. It writes the model into the
// entries of a call, which is the only field that it changes, and gives `warn`
// each agent that falls back.
function writeModels(
  pi: ExtensionAPI,
  starts: AgentStarts,
  calls: ChangedCalls,
  warn?: AgentModelNotice["warn"],
): void {
  pi.on("tool_call", (event, ctx) =>
    guarded(async () => {
      const startsOfCall = await starts.read(event, ctx);
      const refused = startsOfCall.find((start) => "refusal" in start);
      if (refused !== undefined) {
        return { block: true, reason: refused.refusal };
      }

      const read = startsOfCall.filter(hasModelResult);
      const found = read.filter((start) => "model" in start);
      const changed = found.map(({ index, agents, asked, fields, model }): ChangedEntry => ({
        index,
        agents,
        asked,
        own: fields.model,
        task: fields.task,
        model,
      }));
      if (changed.length > 0) {
        calls.remember(event.toolCallId, changed);
      }

      for (const { fields, model } of found) {
        fields.model = model;
      }

      for (const start of read) {
        const problem = "model" in start ? start.fallback : start;
        if (problem !== undefined) {
          warn?.(ctx, problem);
        }
      }

      return undefined;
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

/**
 * Registers the handlers of the main session that come before the hooks, and
 * answers the function that registers the one after them. A child in Pi's own
 * process gets its handlers through `slot`, with the trust of this session and
 * without a warning. The child of a waiting fork gets them twice, from each of
 * its two entries. The second handler finds real models only and leaves them.
 */
export function registerAgentStarts(
  pi: ExtensionAPI,
  notice: AgentModelNotice,
  slot: object = globalThis,
  createStarts: typeof createAgentStarts = createAgentStarts,
): () => void {
  pi.on("session_start", (_event, ctx) => {
    notice.forget();
    const projectTrusted = ctx.isProjectTrusted();
    offerAgentStarts(
      (childPi) => registerAround(childPi, createStarts(childPi, { projectTrusted })),
      slot,
    );
  });
  return registerAround(pi, createStarts(pi), notice.warn);
}

/**
 * Registers the same handlers for a background child, which shows no warning,
 * and answers the function that registers the one after the hooks.
 */
export function registerBackgroundAgentStarts(
  pi: ExtensionAPI,
  createStarts: typeof createAgentStarts = createAgentStarts,
): () => void {
  return registerAround(pi, createStarts(pi));
}

/** Advertises the agents only where the model can call the companion itself. */
export function registerAgentDiscovery(
  pi: ExtensionAPI,
  agentTool: AgentTool,
  discover = pluginAgentPrompt,
): void {
  // Only user input can request delegation. A skill expansion or an idle
  // companion notification can contain an example mention of its own.
  let original = "";
  pi.on("input", (event) => {
    original = event.source === "extension" ? "" : event.text;
  });
  pi.on("before_agent_start", (event, ctx) => {
    const request = event.messageType === "user" ? original : "";
    original = "";
    return guarded(async () => {
      const options = event.systemPromptOptions;
      if (
        !options.selectedTools.includes(SUBAGENT_TOOL_NAME) ||
        !(await agentTool(SUBAGENT_TOOL_NAME))
      ) {
        return undefined;
      }

      const guidance = await discover(request, ctx);
      if (guidance !== undefined) {
        if (options.forceSystemPrompt !== undefined) {
          return { systemPrompt: [event.systemPrompt, guidance].join("\n\n") };
        }

        options.sections.plugin_agents = guidance;
      }

      return undefined;
    });
  });
}
