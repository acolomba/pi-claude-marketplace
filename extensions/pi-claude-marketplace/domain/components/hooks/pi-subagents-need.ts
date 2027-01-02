import { TOOL_EVENTS } from "../hook-events.ts";

import { AGENT_MATCHER_NAMES, exactListMembers, parseMatcher } from "./matcher.ts";

import type { HooksConfig } from "./schema.ts";

/** Plugin and skill hooks commit independently. Only retained hooks count. */
export interface AgentHookFlags {
  /** The plugin's own hooks hold a hook of the type `agent`. */
  readonly agentHook?: true;
  /**
   * The hooks of the plugin's skills hold a hook that runs only with
   * pi-subagents: one of the type `agent`, or a tool hook whose matcher names
   * nothing but `Agent` and `Task`.
   */
  readonly skillAgentHook?: true;
}

function hasAgentHook(config: HooksConfig | undefined): boolean {
  // A model hook on this event is a local refusal. It starts no subagent.
  return Object.entries(config ?? {})
    .flatMap(([event, groups]) => (event === "PreSkillShellCommand" ? [] : groups))
    .some((group) => group.hooks.some((handler) => handler.type === "agent"));
}

/**
 * Records an agent hook before the event and matcher summary loses the handler
 * type. The record keeps no summary of a skill's hooks, so a skill's flag also
 * covers its tool matchers (HMAT-01, HMAT-02).
 */
export function recordAgentHook(
  resolution: { agentHookFlags?: AgentHookFlags },
  config: HooksConfig | undefined,
  source: keyof AgentHookFlags = "agentHook",
): void {
  const needed =
    hasAgentHook(config) || (source === "skillAgentHook" && hasAgentToolMatcher(config));
  if (needed) {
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

function toolHookNamesOnlyAgent(event: string, matcher: string | undefined): boolean {
  return TOOL_EVENT_NAMES.has(event) && matcher !== undefined && matcherNamesOnlyAgent(matcher);
}

// SubagentStart and SubagentStop need no test here, because a skill runs
// neither (D-RG10-03).
function hasAgentToolMatcher(config: HooksConfig | undefined): boolean {
  return Object.entries(config ?? {}).some(([event, groups]) =>
    groups.some((group) => toolHookNamesOnlyAgent(event, group.matcher)),
  );
}

/**
 * HMAT-01 / HMAT-02: whether staged hook entries hold a hook that can run only
 * with pi-subagents: a hook on SubagentStart or SubagentStop, or a tool hook
 * whose matcher names nothing but `Agent` and `Task`. A `lenient` entry of info
 * was not staged, so it does not count.
 */
function hookEntriesNeedPiSubagents(
  entries: readonly {
    readonly event: string;
    readonly matcher?: string;
    readonly kind?: "lenient";
  }[],
): boolean {
  return entries.some(
    (entry) =>
      entry.kind === undefined &&
      (SUBAGENT_EVENTS.has(entry.event) || toolHookNamesOnlyAgent(entry.event, entry.matcher)),
  );
}

/**
 * HMAT-01 / HMAT-02: the `agents` dependency of a plugin, which names
 * pi-subagents: the plugin has an agent, a staged hook that runs only with
 * pi-subagents, or a staged skill or command whose frontmatter forks, which
 * runs in a pi-subagents child (D-RG6-07). The flags also count agent hooks
 * from plugins and skills (D-RG13-04) and a skill's hooks on `Agent` and
 * `Task`, because `entries` holds the plugin's own hooks only. `entries` is
 * undefined when no hooks commit ran, which staged no hook.
 */
export function needsPiSubagents(
  agentCount: number,
  entries:
    | readonly {
        readonly event: string;
        readonly matcher?: string;
        readonly kind?: "lenient";
      }[]
    | undefined,
  forkCount: number,
  flags: AgentHookFlags | undefined,
): boolean {
  return (
    agentCount > 0 ||
    forkCount > 0 ||
    flags?.agentHook === true ||
    flags?.skillAgentHook === true ||
    hookEntriesNeedPiSubagents(entries ?? [])
  );
}
