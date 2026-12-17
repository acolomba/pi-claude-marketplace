// fork-child.ts
//
// FMRUN-04 / D-RG6-04: the second entry of this extension, which only the
// child of a waiting fork loads. Each waiting fork's runtime agent names this
// file in `subagentOnlyExtensions`, and `package.json` `pi.extensions` never
// names it, so no main session loads it. It does one thing: it judges each
// tool call of the child with the judge of FMRUN-02, against the launch that
// the main session left under the child's agent name. The fork's limits are
// the child's own run's rules, so a refusal has the main session's text.
//
// T-06-12: a limit must not fail open. The entry refuses every call
// until its `before_agent_start` handler has read a launch, and for good when
// the agent name or the launch cannot be read. A judge that throws refuses
// the call (NFR-2). Once it has read a launch, it marks it, so the main
// session knows that the child judges its calls (D-RG6-04).
//
// D-MB-12: a pi-subagents background child loads the whole extension, which
// judges there, so this entry does nothing under `PI_SUBAGENT_CHILD=1`.
//
// The entry imports nothing of the hooks runtime: a waiting child runs no
// plugin hook.

import { judgedToolCall } from "./edge/run-settings.ts";
import { markForkLaunchLoaded, readForkLaunch } from "./orchestrators/fork/fork-launch.ts";
import { createToolLimitJudge } from "./orchestrators/run-settings/tool-limits.ts";
import { createPluginNamesCache, loadPluginNames } from "./orchestrators/skill-alias-state.ts";
import { activeAgentName, isSubagentChild } from "./platform/subagent-child.ts";

import type { ForkLaunch } from "./orchestrators/fork/fork-launch.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "./platform/pi-api.ts";

const REFUSE_ALL: ToolCallEventResult = {
  block: true,
  reason: "The tool limits of this fork cannot be read, so every tool call is refused.",
};

/**
 * Registers the child's tool limit handlers on `pi`: `tool_call` first and
 * `before_agent_start` second. `slot` holds the launches; Pi's loader passes
 * only `pi`, so production reads `globalThis`.
 */
// fallow-ignore-next-line unused-export -- a waiting fork's agent names this file in `subagentOnlyExtensions`, and pi-subagents loads this default.
export default function forkChild(pi: ExtensionAPI, slot: object = globalThis): void {
  if (isSubagentChild(process.env)) {
    return;
  }

  const judge = createToolLimitJudge(pi, createPluginNamesCache(pi, loadPluginNames), {
    kind: "none",
  });
  const decide = async (
    event: ToolCallEvent,
    ctx: ExtensionContext,
    rules: readonly string[],
  ): Promise<ToolCallEventResult | undefined> =>
    (await judge.early(event, ctx, rules)) ?? judge.late(event, ctx, rules, false);
  let launch: ForkLaunch | undefined;
  pi.on("tool_call", (event, ctx) => {
    const current = launch;
    return current === undefined
      ? Promise.resolve(REFUSE_ALL)
      : judgedToolCall(() => current.rules, judge, decide)(event, ctx);
  });
  pi.on("before_agent_start", (event) => {
    launch = undefined;
    const name = activeAgentName(event.systemPromptOptions);
    const read = typeof name === "string" ? readForkLaunch(name, slot) : undefined;
    if (typeof name === "string" && read?.kind === "launch") {
      launch = read.launch;
      markForkLaunchLoaded(name, slot);
    }
  });
}
