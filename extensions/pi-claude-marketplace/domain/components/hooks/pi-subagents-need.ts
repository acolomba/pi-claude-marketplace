import { TOOL_EVENTS } from "../hook-events.ts";

import { AGENT_MATCHER_NAMES, exactListMembers, parseMatcher } from "./matcher.ts";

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
 * runs in a pi-subagents child (D-RG6-07). `entries` is undefined when no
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
): boolean {
  return agentCount > 0 || forkCount > 0 || hookEntriesNeedPiSubagents(entries ?? []);
}
