// orchestrators/agent-models/changed-calls.ts
//
// D-CPL4-04: the calls whose `model` this extension wrote, so that the hooks
// see each call as the model wrote it. Two later events hold the written
// model: the result of the call, and the `subagent_launch` call through which
// pi-subagents asks for each child of `tasks` and of a chain.
//
// The children of a call in the background ask after its result, so a result
// does not end the memory of its call.

import { SUBAGENT_LAUNCH_TOOL_NAME } from "../../bridges/hooks/mcp-tool-view.ts";
import { agentEntries, requestedAgent } from "../run-settings/start-limits.ts";

import type { ToolCallEvent } from "../../platform/pi-api.ts";

/** One entry of a call that got a model. */
export interface ChangedEntry {
  /** Its place among the entries of the call. */
  readonly index: number;
  /** The names by which pi-subagents can call its agent. */
  readonly agents: readonly string[];
  /** The `model` of the entry before the change. */
  readonly own: unknown;
  /** The same, or that of the call around it, which a launch would have named. */
  readonly asked: unknown;
  /** The task of the entry, which tells it from another one for the same agent. */
  readonly task: unknown;
  /** The model that the entry got. */
  readonly model: string;
}

/** The changed calls of one session. */
export interface ChangedCalls {
  readonly remember: (toolCallId: string, entries: readonly ChangedEntry[]) => void;
  /**
   * A copy of `input` as the model wrote it, or `undefined` for a call that did
   * not change. A tool that still runs in the background reads `input` itself.
   */
  readonly asWritten: (
    toolCallId: string,
    input: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown> | undefined;
  /**
   * Gives `event`, when it is the launch of a child of a changed call, the
   * model that the child's entry asked for. It leaves a launch alone whose
   * entry it cannot tell from one that asked for another model: one of the same
   * agent with the same task, or with a task that pi-subagents changed.
   */
  readonly restoreLaunch: (
    event: Pick<ToolCallEvent, "toolName" | "parentToolCallId" | "input">,
  ) => void;
  readonly forget: () => void;
}

/** The number of calls that a session keeps. The oldest leaves first. */
const MAX_CALLS = 64;

function setModel(fields: Record<string, unknown>, model: unknown): void {
  if (model === undefined) {
    delete fields.model;
  } else {
    fields.model = model;
  }
}

/** Creates the memory of one session. */
export function createChangedCalls(): ChangedCalls {
  const calls = new Map<string, readonly ChangedEntry[]>();
  return {
    remember: (toolCallId, entries) => {
      calls.set(toolCallId, entries);
      const [oldest] = calls.keys();
      if (calls.size > MAX_CALLS && oldest !== undefined) {
        calls.delete(oldest);
      }
    },
    asWritten: (toolCallId, input) => {
      const entries = calls.get(toolCallId);
      if (entries === undefined) {
        return undefined;
      }

      const copy = structuredClone(input);
      const places = agentEntries(copy);
      for (const { index, model, own } of entries) {
        const fields = places[index]?.fields;
        if (fields?.model === model) {
          setModel(fields, own);
        }
      }

      return copy;
    },
    restoreLaunch: ({ toolName, parentToolCallId, input: launched }) => {
      if (toolName !== SUBAGENT_LAUNCH_TOOL_NAME) {
        return;
      }

      const input: Record<string, unknown> = launched;
      const agent = requestedAgent({ fields: input, model: undefined });
      const matches = (calls.get(parentToolCallId ?? "") ?? []).filter(
        ({ agents, model }) =>
          agent !== undefined && agents.includes(agent) && input.model === model,
      );
      const ofTask = matches.filter(({ task }) => task === input.task);
      const [first, ...others] = ofTask.length > 0 ? ofTask : matches;
      if (first !== undefined && others.every(({ asked }) => asked === first.asked)) {
        setModel(input, first.asked);
      }
    },
    forget: () => {
      calls.clear();
    },
  };
}
