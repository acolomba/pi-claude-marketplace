// fork-child.ts
//
// FMRUN-04 / D-RG6-04: the second entry of this extension, which only the
// child of a fork loads. Each waiting fork's runtime agent, and each limited
// background fork's, names this file in `subagentOnlyExtensions`, and
// `package.json` `pi.extensions` never names it, so no main session loads it.
// In a waiting fork's child it judges each tool call with the judge of
// FMRUN-02, against the launch that the main session left under the child's
// agent name. The fork's limits are the child's own run's rules, so a refusal
// has the main session's text.
//
// T-06-12: a limit must not fail open. The entry refuses every call
// until its `before_agent_start` handler has read a launch, and for good when
// the agent name or the launch cannot be read. A judge that throws refuses
// the call (NFR-2). Once it has read a launch, it marks it, so the main
// session knows that the child judges its calls (D-RG6-04).
//
// D-RG6-04: under `PI_SUBAGENT_CHILD=1` the entry is in a background fork's
// child, a separate Pi whose agent names this file when the fork has a rule.
// The whole extension judges there when it loads, and marks the child once
// its tool limit handlers are registered. A user who loads the extension only
// with Pi's `--extension` flag gets a child without it, so the entry refuses
// every tool call of a child whose binding holds a rule or cannot be read,
// until the mark is set. Once it is, the entry blocks nothing: it loads before
// the whole extension, so a block of its own would come before the plugin's
// `PreToolUse` hooks. A child with no binding, or one with no rule, gets no
// handler.
//
// The entry imports nothing of the hooks runtime: a waiting child runs no
// plugin hook.

import { judgedToolCall } from "./edge/run-settings.ts";
import {
  forkBindingJudged,
  markForkLaunchLoaded,
  readForkBinding,
  readForkLaunch,
} from "./orchestrators/fork/fork-launch.ts";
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

const NOT_JUDGED: ToolCallEventResult = {
  block: true,
  reason: "This extension did not load in the child of this fork, so every tool call is refused.",
};

// D-RG6-04: the one handler of a background child whose binding needs a judge.
function guardBackgroundChild(pi: ExtensionAPI, slot: object, env: NodeJS.ProcessEnv): void {
  const binding = readForkBinding(env);
  if (binding === undefined || (binding !== "unreadable" && binding.rules.length === 0)) {
    return;
  }

  pi.on("tool_call", () => Promise.resolve(forkBindingJudged(slot) ? undefined : NOT_JUDGED));
}

/**
 * Registers the child's tool limit handlers on `pi`: in a waiting fork's
 * child `tool_call` first and `before_agent_start` second, and in a
 * background child the one guard of a limited binding. `slot` holds the
 * launches and the mark, and `env` is the child's environment; Pi's loader
 * passes only `pi`, so production reads `globalThis` and `process.env`.
 */
// fallow-ignore-next-line unused-export -- a fork's agent names this file in `subagentOnlyExtensions`, and pi-subagents loads this default.
export default function forkChild(
  pi: ExtensionAPI,
  slot: object = globalThis,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (isSubagentChild(env)) {
    guardBackgroundChild(pi, slot, env);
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
