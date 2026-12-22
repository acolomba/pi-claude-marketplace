import { TOOL_EVENTS } from "../hook-events.ts";

import { AGENT_MATCHER_NAMES, exactListMembers, parseMatcher } from "./matcher.ts";

import type { HooksConfig } from "./schema.ts";

/** Plugin and skill hooks commit independently. Only retained agent hooks count. */
export interface AgentHookFlags {
  readonly agentHook?: true;
  readonly skillAgentHook?: true;
}

function hasAgentHook(config: HooksConfig | undefined): boolean {
  return Object.values(config ?? {})
    .flat()
    .some((group) => group.hooks.some((handler) => handler.type === "agent"));
}

/** Records an agent hook before the event and matcher summary loses the handler type. */
export function recordAgentHook(
  resolution: { agentHookFlags?: AgentHookFlags },
  config: HooksConfig | undefined,
  source: keyof AgentHookFlags = "agentHook",
): void {
  if (hasAgentHook(config)) {
    const flags = resolution.agentHookFlags ?? {};
    resolution.agentHookFlags = { ...flags, [source]: true };
  }
}

const SUBAGENT_EVENTS: ReadonlySet<string> = new Set(["SubagentStart", "SubagentStop"]);
const TOOL_EVENT_NAMES: ReadonlySet<string> = new Set(TOOL_EVENTS);

/**
 * A tool matcher names nothing but the tool that starts a subagent only when
 * it is an exact list of `Agent` and `Task`. A regular expression never
 * counts, even one that matches only `Agent`, because its tool set is not
 * known statically.
 */
function matcherNamesOnlyAgent(matcher: string): boolean {
  return (
    exactListMembers(matcher).every((member) => AGENT_MATCHER_NAMES.includes(member)) &&
    parseMatcher(matcher).kind === "tool-set"
  );
}

/**
 * HMAT-01 / HMAT-02: whether staged hook entries hold a hook that can run only
 * with pi-subagents: a hook on SubagentStart or SubagentStop, or a tool hook
 * whose matcher names nothing but `Agent` and `Task`. An entry that info marks
 * `supported: false` was not staged, so it does not count.
 */
function hookEntriesNeedPiSubagents(
  entries: readonly {
    readonly event: string;
    readonly matcher?: string;
    readonly supported?: boolean;
  }[],
): boolean {
  return entries.some(
    (entry) =>
      entry.supported !== false &&
      (SUBAGENT_EVENTS.has(entry.event) ||
        (TOOL_EVENT_NAMES.has(entry.event) &&
          entry.matcher !== undefined &&
          matcherNamesOnlyAgent(entry.matcher))),
  );
}

/**
 * HMAT-01 / HMAT-02: the `agents` dependency of a plugin, which names
 * pi-subagents: the plugin has an agent, a staged hook that runs only with
 * pi-subagents, or a staged skill or command whose frontmatter forks, which
 * runs in a pi-subagents child (D-RG6-07). The flags also count agent hooks
 * from plugins and skills (D-RG13-04). `entries` is undefined when no
 * hooks commit ran, which staged no hook.
 */
export function needsPiSubagents(
  agentCount: number,
  entries:
    | readonly {
        readonly event: string;
        readonly matcher?: string;
        readonly supported?: boolean;
      }[]
    | undefined,
  forkCount: number,
  flags?: AgentHookFlags,
): boolean {
  return (
    agentCount > 0 ||
    forkCount > 0 ||
    flags?.agentHook === true ||
    flags?.skillAgentHook === true ||
    hookEntriesNeedPiSubagents(entries ?? [])
  );
}
